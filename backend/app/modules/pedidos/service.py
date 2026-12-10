"""Lógica de pedidos: creación idempotente, máquina de estados y cancelación."""

from datetime import date
from decimal import Decimal

from app.core import fsm
from app.core.errors import ConflictError, NotFoundError, ValidationError
from app.core.schemas import PageParams, Paginated
from app.modules.config import service as config_service
from app.modules.pedidos.models import DetallePedido, HistorialEstadoPedido, Pedido
from app.modules.pedidos.schemas import (
    CambioEstado,
    ClienteResumen,
    CotizacionPedido,
    CotizarRequest,
    ExclusionRead,
    HistorialRead,
    LineaRead,
    PagoResumen,
    PedidoCreate,
    PedidoRead,
    PedidoResumen,
)
from app.modules.pedidos.uow import PedidosUnitOfWork
from app.modules.productos import stock_service
from app.modules.usuarios.models import Usuario

ROLES_STAFF = {"ADMIN", "PEDIDOS"}


def es_staff(usuario: Usuario) -> bool:
    return bool(ROLES_STAFF.intersection(usuario.codigos_rol))


# ---------------------------------------------------------------- conversiones
def _cliente(uow: PedidosUnitOfWork, usuario_id: int) -> ClienteResumen:
    u = uow.session.get(Usuario, usuario_id)
    if u is None:  # no debería pasar: la FK lo impide
        raise NotFoundError("Usuario no encontrado")
    return ClienteResumen(id=u.id or 0, nombre=u.nombre, apellido=u.apellido, email=u.email, telefono=u.telefono)


def _a_read(uow: PedidosUnitOfWork, p: Pedido) -> PedidoRead:
    pid = p.id or 0
    detalles = uow.pedidos.detalles_de(pid)
    exclusiones = uow.pedidos.exclusiones_de([d.id or 0 for d in detalles])
    pago = uow.pagos.de_pedido(pid)

    direccion = None
    if p.direccion_id is not None:
        d = uow.direcciones.get_by_id(p.direccion_id)
        if d is not None:
            direccion = ", ".join(x for x in (d.linea1, d.linea2, d.ciudad) if x)

    return PedidoRead(
        id=pid,
        estado=p.estado_codigo,
        forma_pago_codigo=p.forma_pago_codigo,
        es_retiro=p.direccion_id is None,
        direccion=direccion,
        subtotal=p.subtotal,
        descuento=p.descuento,
        costo_envio=p.costo_envio,
        total=p.total,
        notas=p.notas,
        created_at=p.created_at,
        cliente=_cliente(uow, p.usuario_id),
        lineas=[
            LineaRead(
                id=d.id or 0,
                producto_id=d.producto_id,
                nombre=d.nombre_snapshot,
                precio_unitario=d.precio_snapshot,
                cantidad=d.cantidad,
                subtotal=d.precio_snapshot * d.cantidad,
                exclusiones=[ExclusionRead(id=i, nombre=n) for i, n in exclusiones.get(d.id or 0, [])],
            )
            for d in detalles
        ],
        pago=(
            PagoResumen(
                id=pago.id or 0,
                forma_pago_codigo=pago.forma_pago_codigo,
                monto=pago.monto,
                mp_status=pago.mp_status,
                created_at=pago.created_at,
            )
            if pago
            else None
        ),
        historial=[_historial_read(h) for h in uow.historial.de_pedido(pid)],
    )


def _historial_read(h: HistorialEstadoPedido) -> HistorialRead:
    return HistorialRead(
        estado_desde=h.estado_desde,
        estado_hasta=h.estado_hasta,
        usuario_id=h.usuario_id,
        motivo=h.motivo,
        created_at=h.created_at,
    )


def _visible_o_404(uow: PedidosUnitOfWork, pedido_id: int, usuario: Usuario) -> Pedido:
    """El dueño y el personal ven el pedido; para los demás, no existe."""
    pedido = uow.pedidos.get_by_id(pedido_id)
    if pedido is None or (pedido.usuario_id != usuario.id and not es_staff(usuario)):
        raise NotFoundError("Pedido no encontrado", code="PEDIDO_NO_ENCONTRADO")
    return pedido


# ---------------------------------------------------------------- transiciones
def registrar_transicion(
    uow: PedidosUnitOfWork,
    pedido: Pedido,
    hacia: str,
    usuario_id: int | None,
    motivo: str | None = None,
) -> None:
    """Cambia el estado y agrega la fila del historial (RN-01, RN-02, RN-03)."""
    desde = pedido.estado_codigo
    if fsm.es_terminal(desde):
        raise ConflictError(
            f"El pedido ya está {desde} y no admite más cambios",
            code="PEDIDO_TERMINAL",
        )
    if not fsm.puede_pasar(desde, hacia):
        raise ConflictError(f"No se puede pasar de {desde} a {hacia}", code="TRANSICION_INVALIDA")
    uow.pedidos.update(pedido, {"estado_codigo": hacia})
    # Efecto en el stock (sección 9.2), en la misma transacción que el cambio de estado.
    if hacia == "EN_PREPARACION":
        stock_service.consumir_pedido(uow, pedido.id or 0)
    elif hacia == "CANCELADO" and desde in ("PENDIENTE", "CONFIRMADO"):
        stock_service.liberar_pedido(uow, pedido.id or 0)
    # Cancelado desde la cocina o en camino: el producto ya se consumió; si se descarta, STOCK carga una MERMA.
    uow.historial.create(
        HistorialEstadoPedido(
            pedido_id=pedido.id or 0,
            estado_desde=desde,
            estado_hasta=hacia,
            usuario_id=usuario_id,
            motivo=motivo,
        )
    )


# --------------------------------------------------------------------- crear
def crear(uow: PedidosUnitOfWork, usuario: Usuario, datos: PedidoCreate, clave: str) -> PedidoRead:
    """Sección 9.3. Si la clave ya se usó, devuelve ese pedido sin crear otro."""
    with uow:
        existente = uow.pedidos.por_referencia(clave)
        if existente is not None:
            if existente.usuario_id != usuario.id:
                raise ConflictError("La Idempotency-Key ya fue usada", code="IDEMPOTENCY_KEY_EN_USO")
            return _a_read(uow, existente)

        # RN-13: solo con el local abierto.
        estado = config_service.estado_del_local(uow)
        if not estado.abierto:
            cuando = (
                f" Abre el {estado.proxima_apertura:%d/%m a las %H:%M}." if estado.proxima_apertura else ""
            )
            raise ConflictError(f"El local está cerrado.{cuando}", code="LOCAL_CERRADO")

        forma = uow.formas_pago.get_by_id(datos.forma_pago_codigo)
        if forma is None or not forma.habilitado:
            raise ValidationError("Forma de pago no disponible", field="forma_pago_codigo", code="FORMA_PAGO_INVALIDA")

        # Líneas: producto activo y disponible + exclusiones válidas (RN-12).
        subtotal = Decimal("0")
        lineas: list[tuple[DetallePedido, list[int]]] = []
        for item in datos.items:
            producto = uow.productos.get_by_id(item.producto_id)
            if producto is None or producto.deleted_at is not None:
                raise ConflictError(
                    f"El producto {item.producto_id} ya no está en el menú",
                    code="PRODUCTO_NO_DISPONIBLE",
                )
            if not producto.disponible:
                raise ConflictError(f"{producto.nombre} no está disponible por ahora", code="PRODUCTO_NO_DISPONIBLE")

            removibles = {ing.id for rel, ing in uow.productos.receta_de(item.producto_id) if rel.es_removible}
            invalidas = set(item.exclusiones) - removibles
            if invalidas:
                raise ValidationError(
                    f"En {producto.nombre} hay ingredientes que no se pueden quitar",
                    field="exclusiones",
                    code="EXCLUSION_INVALIDA",
                )

            subtotal += producto.precio_base * item.cantidad
            lineas.append(
                (
                    DetallePedido(
                        pedido_id=0,  # se completa cuando exista el pedido
                        producto_id=producto.id or 0,
                        nombre_snapshot=producto.nombre,
                        precio_snapshot=producto.precio_base,
                        cantidad=item.cantidad,
                    ),
                    sorted(set(item.exclusiones)),
                )
            )

        # RN-14: envío a domicilio solo dentro de una zona y sobre el pedido mínimo.
        costo_envio = Decimal("0.00")
        if datos.direccion_id is not None:
            direccion = uow.direcciones.get_propia(datos.direccion_id, usuario.id or 0)
            if direccion is None:
                raise NotFoundError("Dirección no encontrada", code="DIRECCION_NO_ENCONTRADA")
            cot = config_service.cotizar_envio(uow, direccion.lat, direccion.lng, subtotal)
            if not cot.cubierta:
                codigo = "PEDIDO_MINIMO" if cot.costo_envio is not None else "FUERA_DE_COBERTURA"
                raise ValidationError(cot.motivo or "No hacemos envíos a esa dirección", field="direccion_id", code=codigo)
            costo_envio = cot.costo_envio or Decimal("0.00")

        # Snapshot monetario (RN-04): estos importes no cambian nunca más.
        descuento = Decimal("0.00")
        pedido = uow.pedidos.create(
            Pedido(
                usuario_id=usuario.id or 0,
                estado_codigo="PENDIENTE",
                forma_pago_codigo=forma.codigo,
                direccion_id=datos.direccion_id,
                subtotal=subtotal,
                descuento=descuento,
                costo_envio=costo_envio,
                total=subtotal - descuento + costo_envio,
                external_reference=clave,
                notas=datos.notas,
            )
        )
        for detalle, ingredientes in lineas:
            detalle.pedido_id = pedido.id or 0
            uow.pedidos.crear_detalle(detalle, ingredientes)

        # Reserva de stock por FEFO (sección 9.2). Si falta, 409 y se revierte todo el pedido.
        por_producto: dict[int, tuple[str, Decimal]] = {}
        for detalle, _ in lineas:
            nombre, cant = por_producto.get(detalle.producto_id, (detalle.nombre_snapshot, Decimal("0")))
            por_producto[detalle.producto_id] = (nombre, cant + detalle.cantidad)
        stock_service.reservar_pedido(uow, pedido.id or 0, por_producto)

        # RN-02: el primer registro del historial no tiene estado anterior.
        uow.historial.create(
            HistorialEstadoPedido(
                pedido_id=pedido.id or 0,
                estado_desde=None,
                estado_hasta="PENDIENTE",
                usuario_id=usuario.id,
            )
        )
        return _a_read(uow, pedido)


# ------------------------------------------------------------------- cotizar
def cotizar(uow: PedidosUnitOfWork, usuario: Usuario, datos: CotizarRequest) -> CotizacionPedido:
    """Calcula subtotal, envío y estado del local con los precios de hoy. No crea nada."""
    with uow:
        subtotal = Decimal("0")
        for item in datos.items:
            producto = uow.productos.get_by_id(item.producto_id)
            if producto is not None and producto.deleted_at is None:
                subtotal += producto.precio_base * item.cantidad

        envio = None
        if datos.direccion_id is not None:
            direccion = uow.direcciones.get_propia(datos.direccion_id, usuario.id or 0)
            if direccion is None:
                raise NotFoundError("Dirección no encontrada", code="DIRECCION_NO_ENCONTRADA")
            envio = config_service.cotizar_envio(uow, direccion.lat, direccion.lng, subtotal)
        return CotizacionPedido(subtotal=subtotal, envio=envio, local=config_service.estado_del_local(uow))


# ------------------------------------------------------------------- consultas
def listar(
    uow: PedidosUnitOfWork,
    usuario: Usuario,
    params: PageParams,
    estado: str | None,
    desde: date | None,
    hasta: date | None,
) -> Paginated[PedidoResumen]:
    with uow:
        staff = es_staff(usuario)
        pedidos, total = uow.pedidos.listar(params, None if staff else usuario.id, estado, desde, hasta)
        unidades = uow.pedidos.cantidad_de_unidades([p.id or 0 for p in pedidos])
        items = [
            PedidoResumen(
                id=p.id or 0,
                estado=p.estado_codigo,
                forma_pago_codigo=p.forma_pago_codigo,
                total=p.total,
                es_retiro=p.direccion_id is None,
                unidades=unidades.get(p.id or 0, 0),
                created_at=p.created_at,
                cliente=_cliente(uow, p.usuario_id) if staff else None,
            )
            for p in pedidos
        ]
        return Paginated.build(items, total, params)


def obtener(uow: PedidosUnitOfWork, usuario: Usuario, pedido_id: int) -> PedidoRead:
    with uow:
        return _a_read(uow, _visible_o_404(uow, pedido_id, usuario))


def historial(uow: PedidosUnitOfWork, usuario: Usuario, pedido_id: int) -> list[HistorialRead]:
    with uow:
        pedido = _visible_o_404(uow, pedido_id, usuario)
        return [_historial_read(h) for h in uow.historial.de_pedido(pedido.id or 0)]


# --------------------------------------------------------------------- estados
def cambiar_estado(uow: PedidosUnitOfWork, usuario: Usuario, pedido_id: int, datos: CambioEstado) -> PedidoRead:
    """Personal: avanza CONFIRMADO → EN_PREPARACION → EN_CAMINO → ENTREGADO."""
    with uow:
        pedido = uow.pedidos.get_by_id(pedido_id)
        if pedido is None:
            raise NotFoundError("Pedido no encontrado", code="PEDIDO_NO_ENCONTRADO")
        if datos.estado == "CANCELADO":
            raise ValidationError("Para cancelar usá POST /pedidos/{id}/cancelar (pide un motivo)", field="estado")
        if pedido.estado_codigo == "PENDIENTE":
            raise ConflictError("El pedido pasa a CONFIRMADO al registrar su pago", code="PAGO_PENDIENTE")
        registrar_transicion(uow, pedido, datos.estado, usuario.id)
        return _a_read(uow, pedido)


def cancelar(uow: PedidosUnitOfWork, usuario: Usuario, pedido_id: int, motivo: str) -> PedidoRead:
    """RN-05: siempre con motivo. El cliente solo cancela en PENDIENTE o CONFIRMADO."""
    with uow:
        pedido = _visible_o_404(uow, pedido_id, usuario)
        if not es_staff(usuario) and pedido.estado_codigo not in ("PENDIENTE", "CONFIRMADO"):
            if fsm.es_terminal(pedido.estado_codigo):
                raise ConflictError(f"El pedido ya está {pedido.estado_codigo}", code="PEDIDO_TERMINAL")
            raise ConflictError(
                "El pedido ya está en preparación: para cancelarlo comunicate con el local",
                code="CANCELACION_NO_PERMITIDA",
            )
        registrar_transicion(uow, pedido, "CANCELADO", usuario.id, motivo)
        return _a_read(uow, pedido)
