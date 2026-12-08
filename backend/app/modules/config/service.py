"""Reglas del local: horarios, días bloqueados y zonas de cobertura (secciones 10.1 y 10.2).

Las funciones `estado_del_local` y `cotizar_envio` se llaman también desde el
módulo de pedidos, dentro de su propia transacción: reciben los repositorios
ya abiertos, no abren una transacción nueva.
"""

from datetime import UTC, date, datetime, time, timedelta
from decimal import ROUND_HALF_UP, Decimal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from app.core.errors import NotFoundError, ValidationError
from app.modules.config.cobertura import CoberturaRepository
from app.modules.config.models import (
    ConfiguracionLocal,
    DiaBloqueado,
    HorarioOperativo,
    ZonaCobertura,
)
from app.modules.config.schemas import (
    CotizacionEnvio,
    DiaBloqueadoCreate,
    DiaBloqueadoRead,
    EstadoLocal,
    Franja,
    LocalRead,
    LocalUpdate,
    ZonaCreate,
    ZonaRead,
    ZonaUpdate,
)
from app.modules.config.uow import ConfigUnitOfWork

CENTAVOS = Decimal("0.01")


# ---------------------------------------------------------------- conversiones
def _local_read(c: ConfiguracionLocal) -> LocalRead:
    return LocalRead(
        nombre=c.nombre,
        zona_horaria=c.zona_horaria,
        direccion_origen=c.direccion_origen,
        lat_origen=c.lat_origen,
        lng_origen=c.lng_origen,
    )


def _franja(h: HorarioOperativo) -> Franja:
    return Franja(
        dia_semana=h.dia_semana,
        hora_apertura=h.hora_apertura,
        hora_cierre=h.hora_cierre,
        activo=h.activo,
    )


def _dia_read(d: DiaBloqueado, zona: ZoneInfo) -> DiaBloqueadoRead:
    return DiaBloqueadoRead(
        id=d.id or 0,
        fecha=d.fecha.astimezone(zona).date(),
        motivo=d.motivo,
        todo_el_dia=d.todo_el_dia,
        hora_desde=d.hora_desde,
        hora_hasta=d.hora_hasta,
    )


def _zona_read(z: ZonaCobertura) -> ZonaRead:
    return ZonaRead(
        id=z.id or 0,
        nombre=z.nombre,
        poligono=z.poligono,
        tarifa_base=z.tarifa_base,
        tarifa_por_km=z.tarifa_por_km,
        pedido_minimo=z.pedido_minimo,
        activo=z.activo,
    )


def _zona_horaria(nombre: str) -> ZoneInfo:
    try:
        return ZoneInfo(nombre)
    except ZoneInfoNotFoundError as e:
        raise ValidationError(f"Zona horaria desconocida: {nombre}", field="zona_horaria") from e


def _local_o_error(uow: ConfigUnitOfWork) -> ConfiguracionLocal:
    local = uow.local.obtener()
    if local is None:
        raise NotFoundError("El local todavía no está configurado", code="LOCAL_SIN_CONFIGURAR")
    return local


# ------------------------------------------------------------ horarios y estado
def _bloqueado_en(dias: list[DiaBloqueado], zona: ZoneInfo, momento: datetime) -> str | None:
    """Devuelve el motivo si ese momento cae en un cierre (total o parcial), o None."""
    for d in dias:
        if d.fecha.astimezone(zona).date() != momento.date():
            continue
        if d.todo_el_dia:
            return d.motivo or "El local permanece cerrado ese día"
        if d.hora_desde and d.hora_hasta and d.hora_desde <= momento.time() < d.hora_hasta:
            return d.motivo or "El local permanece cerrado en este horario"
    return None


def estado_del_local(uow: ConfigUnitOfWork, ahora: datetime | None = None) -> EstadoLocal:
    """¿Está abierto ahora? La hora se evalúa en la zona horaria del local, no en la del servidor."""
    local = _local_o_error(uow)
    zona = _zona_horaria(local.zona_horaria)
    publico = {"nombre": local.nombre, "direccion": local.direccion_origen}
    ahora_local = (ahora or datetime.now(UTC)).astimezone(zona)
    franjas = [h for h in uow.horarios.todos() if h.activo]
    dias = uow.dias.todos()

    motivo = _bloqueado_en(dias, zona, ahora_local)
    abierto = motivo is None and any(
        h.dia_semana == ahora_local.weekday() and h.hora_apertura <= ahora_local.time() < h.hora_cierre
        for h in franjas
    )
    if abierto:
        return EstadoLocal(abierto=True, proxima_apertura=None, **publico)

    # Próxima apertura: miramos hoy y los 7 días siguientes.
    for desplazamiento in range(8):
        dia: date = ahora_local.date() + timedelta(days=desplazamiento)
        for h in franjas:
            if h.dia_semana != dia.weekday():
                continue
            inicio = datetime.combine(dia, h.hora_apertura, tzinfo=zona)
            if inicio > ahora_local and _bloqueado_en(dias, zona, inicio) is None:
                return EstadoLocal(abierto=False, proxima_apertura=inicio, motivo=motivo, **publico)
    return EstadoLocal(abierto=False, proxima_apertura=None, motivo=motivo, **publico)


# ------------------------------------------------------------------- cobertura
def cotizar_envio(uow: ConfigUnitOfWork, lat: float | None, lng: float | None, subtotal: Decimal) -> CotizacionEnvio:
    """Zona que contiene el punto + costo = tarifa_base + km × tarifa_por_km (sección 10.2)."""
    if lat is None or lng is None:
        return CotizacionEnvio(
            cubierta=False,
            motivo="La dirección no tiene ubicación: no se puede calcular el envío",
        )
    local = _local_o_error(uow)
    if local.lat_origen is None or local.lng_origen is None:
        return CotizacionEnvio(cubierta=False, motivo="El local no tiene punto de origen configurado")

    zona = next(
        (z for z in uow.zonas.activas() if CoberturaRepository.contiene(z.poligono, (lat, lng))),
        None,
    )
    if zona is None:
        return CotizacionEnvio(cubierta=False, motivo="Tu dirección está fuera de la zona de entrega")

    km = CoberturaRepository.distancia_km((local.lat_origen, local.lng_origen), (lat, lng))
    costo = (zona.tarifa_base + Decimal(str(km)) * zona.tarifa_por_km).quantize(CENTAVOS, ROUND_HALF_UP)
    motivo = None
    if subtotal < zona.pedido_minimo:
        motivo = f"El pedido mínimo para tu zona es ${zona.pedido_minimo}"
    return CotizacionEnvio(
        cubierta=motivo is None,
        zona=zona.nombre,
        distancia_km=round(km, 2),
        costo_envio=costo,
        pedido_minimo=zona.pedido_minimo,
        motivo=motivo,
    )


# --------------------------------------------------- casos de uso del router
def obtener_estado(uow: ConfigUnitOfWork) -> EstadoLocal:
    with uow:
        return estado_del_local(uow)


def obtener_local(uow: ConfigUnitOfWork) -> LocalRead:
    with uow:
        return _local_read(_local_o_error(uow))


def actualizar_local(uow: ConfigUnitOfWork, datos: LocalUpdate) -> LocalRead:
    _zona_horaria(datos.zona_horaria)  # valida el nombre antes de guardar
    with uow:
        local = uow.local.obtener()
        if local is None:
            local = uow.local.create(ConfiguracionLocal(**datos.model_dump()))
        else:
            uow.local.update(local, datos.model_dump())
        return _local_read(local)


def listar_horarios(uow: ConfigUnitOfWork) -> list[Franja]:
    with uow:
        return [_franja(h) for h in uow.horarios.todos()]


def reemplazar_horarios(uow: ConfigUnitOfWork, franjas: list[Franja]) -> list[Franja]:
    with uow:
        nuevas = [HorarioOperativo(**f.model_dump()) for f in franjas]
        return [_franja(h) for h in uow.horarios.reemplazar(nuevas)]


def listar_dias(uow: ConfigUnitOfWork) -> list[DiaBloqueadoRead]:
    with uow:
        zona = _zona_horaria(_local_o_error(uow).zona_horaria)
        hoy = datetime.now(UTC).astimezone(zona).date()
        return [_dia_read(d, zona) for d in uow.dias.desde(hoy)]


def bloquear_dia(uow: ConfigUnitOfWork, datos: DiaBloqueadoCreate) -> DiaBloqueadoRead:
    with uow:
        zona = _zona_horaria(_local_o_error(uow).zona_horaria)
        # Se guarda como la medianoche del día, en la hora del local.
        medianoche = datetime.combine(datos.fecha, time(0), tzinfo=zona)
        campos = datos.model_dump(exclude={"fecha"})
        if datos.todo_el_dia:
            campos["hora_desde"] = campos["hora_hasta"] = None
        dia = uow.dias.create(DiaBloqueado(fecha=medianoche, **campos))
        return _dia_read(dia, zona)


def desbloquear_dia(uow: ConfigUnitOfWork, dia_id: int) -> None:
    with uow:
        dia = uow.dias.get_by_id(dia_id)
        if dia is None:
            raise NotFoundError("Día bloqueado no encontrado", code="DIA_NO_ENCONTRADO")
        uow.dias.hard_delete(dia)


def listar_zonas(uow: ConfigUnitOfWork) -> list[ZonaRead]:
    with uow:
        return [_zona_read(z) for z in uow.zonas.todas()]


def crear_zona(uow: ConfigUnitOfWork, datos: ZonaCreate) -> ZonaRead:
    with uow:
        return _zona_read(uow.zonas.create(ZonaCobertura(**datos.model_dump())))


def actualizar_zona(uow: ConfigUnitOfWork, zona_id: int, datos: ZonaUpdate) -> ZonaRead:
    with uow:
        zona = uow.zonas.get_by_id(zona_id)
        if zona is None:
            raise NotFoundError("Zona no encontrada", code="ZONA_NO_ENCONTRADA")
        uow.zonas.update(zona, datos.model_dump())
        return _zona_read(zona)
