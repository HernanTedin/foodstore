"""Órdenes de producción (secciones 8.3 y 8.4).

Planificar reserva los insumos; completar los consume y da de alta lo producido.
Cada acción registra todos sus movimientos en una sola transacción, con el orden_produccion_id.
"""

from datetime import UTC, datetime, time
from decimal import Decimal

from app.core import fsm
from app.core.errors import ConflictError, NotFoundError, ValidationError
from app.core.schemas import PageParams, Paginated
from app.modules.produccion.models import EstadoOrdenEnum as E, OrdenProduccion
from app.modules.produccion.schemas import Cancelar, Completar, InsumoOrden, OrdenCreate, OrdenRead
from app.modules.produccion.uow import ProduccionUnitOfWork
from app.modules.productos.models import Lote, MovimientoIngrediente, MovimientoStock, TipoMovimientoEnum as T
from app.modules.productos.stock_repository import SIGNO_DISPONIBLE


def _a_read(uow: ProduccionUnitOfWork, o: OrdenProduccion) -> OrdenRead:
    if o.producto_id is not None:
        p = uow.productos.get_by_id(o.producto_id)
        nombre = p.nombre if p else f"Producto {o.producto_id}"
    else:
        i = uow.ingredientes.get_by_id(o.ingrediente_id or 0)
        nombre = i.nombre if i else f"Ingrediente {o.ingrediente_id}"
    insumos = []
    for r in uow.movimientos_ing.de_orden(o.id or 0, T.RESERVA):
        ing = uow.ingredientes.get_by_id(r.ingrediente_id)
        insumos.append(InsumoOrden(ingrediente_id=r.ingrediente_id, nombre=ing.nombre if ing else "?", cantidad=r.cantidad))
    return OrdenRead(
        id=o.id or 0,
        producto_id=o.producto_id,
        ingrediente_id=o.ingrediente_id,
        nombre=nombre,
        es_producto=o.producto_id is not None,
        cantidad_a_producir=o.cantidad_a_producir,
        estado=str(o.estado),
        motivo_cancelacion=o.motivo_cancelacion,
        created_at=o.created_at,
        updated_at=o.updated_at,
        insumos=insumos,
    )


def _orden_o_404(uow: ProduccionUnitOfWork, orden_id: int) -> OrdenProduccion:
    o = uow.ordenes.get_by_id(orden_id)
    if o is None:
        raise NotFoundError("Orden de producción no encontrada", code="ORDEN_NO_ENCONTRADA")
    return o


def _exigir_transicion(o: OrdenProduccion, hacia: E) -> None:
    """Consulta el mapa de core/fsm.py antes de cada cambio de estado."""
    if not fsm.orden_puede_pasar(str(o.estado), str(hacia)):
        raise ConflictError(f"La orden está {o.estado} y no puede pasar a {hacia}", code="TRANSICION_INVALIDA")


def _explosion(uow: ProduccionUnitOfWork, datos: OrdenCreate) -> tuple[str, list[tuple[int, str, Decimal]]]:
    """Receta × cantidad: [(ingrediente_id, nombre, cantidad necesaria)]."""
    if datos.producto_id is not None:
        p = uow.productos.get_by_id(datos.producto_id)
        if p is None or p.deleted_at is not None:
            raise NotFoundError("Producto no encontrado", code="PRODUCTO_NO_ENCONTRADO", field="producto_id")
        receta = [(ing.id or 0, ing.nombre, rel.cantidad_requerida) for rel, ing in uow.productos.receta_de(p.id or 0)]
        nombre = p.nombre
    else:
        i = uow.ingredientes.get_by_id(datos.ingrediente_id or 0)
        if i is None or i.deleted_at is not None:
            raise NotFoundError("Ingrediente no encontrado", code="INGREDIENTE_NO_ENCONTRADO", field="ingrediente_id")
        if not i.es_elaborado:
            raise ValidationError(f"{i.nombre} no es elaborado: se compra, no se produce", code="NO_ES_ELABORADO")
        receta = []
        for r in uow.recetas_ing.de(i.id or 0):
            comp = uow.ingredientes.get_by_id(r.componente_id)
            receta.append((r.componente_id, comp.nombre if comp else "?", r.cantidad_requerida))
        nombre = i.nombre
    if not receta:
        raise ValidationError(f"{nombre} no tiene receta cargada: no se puede producir", code="SIN_RECETA")
    return nombre, [(iid, n, cant * datos.cantidad_a_producir) for iid, n, cant in receta]


# ---------------------------------------------------------------- casos de uso
def listar(uow: ProduccionUnitOfWork, params: PageParams, estado: E | None) -> Paginated[OrdenRead]:
    with uow:
        ordenes, total = uow.ordenes.listar(params, estado)
        return Paginated.build([_a_read(uow, o) for o in ordenes], total, params)


def obtener(uow: ProduccionUnitOfWork, orden_id: int) -> OrdenRead:
    with uow:
        return _a_read(uow, _orden_o_404(uow, orden_id))


def planificar(uow: ProduccionUnitOfWork, datos: OrdenCreate) -> OrdenRead:
    """PLANIFICADA: RESERVA por componente. Si algún insumo no alcanza, 409 con el detalle."""
    with uow:
        _, necesarios = _explosion(uow, datos)
        faltantes = []
        for iid, nombre, cant in necesarios:
            hay = uow.movimientos_ing.stock(iid, SIGNO_DISPONIBLE)
            if hay < cant:
                faltantes.append(f"{nombre} (necesita {cant.normalize():f}, hay {hay.normalize():f})")
        if faltantes:
            raise ConflictError("Faltan insumos: " + "; ".join(faltantes), code="STOCK_INSUFICIENTE")

        orden = uow.ordenes.create(
            OrdenProduccion(
                producto_id=datos.producto_id, ingrediente_id=datos.ingrediente_id, cantidad_a_producir=datos.cantidad_a_producir
            )
        )
        for iid, _, cant in necesarios:
            uow.movimientos_ing.create(
                MovimientoIngrediente(ingrediente_id=iid, orden_produccion_id=orden.id, tipo_movimiento=T.RESERVA, cantidad=cant)
            )
        return _a_read(uow, orden)


def iniciar(uow: ProduccionUnitOfWork, orden_id: int) -> OrdenRead:
    """PLANIFICADA → EN_PROCESO. No mueve stock."""
    with uow:
        o = _orden_o_404(uow, orden_id)
        _exigir_transicion(o, E.EN_PROCESO)
        uow.ordenes.update(o, {"estado": E.EN_PROCESO})
        return _a_read(uow, o)


def completar(uow: ProduccionUnitOfWork, orden_id: int, datos: Completar) -> OrdenRead:
    """EN_PROCESO → COMPLETADA: por insumo LIBERACION_RESERVA + SALIDA; del resultado, ENTRADA."""
    with uow:
        o = _orden_o_404(uow, orden_id)
        _exigir_transicion(o, E.COMPLETADA)
        oid = o.id or 0
        for r in uow.movimientos_ing.de_orden(oid, T.RESERVA):
            for tipo in (T.LIBERACION_RESERVA, T.SALIDA):
                uow.movimientos_ing.create(
                    MovimientoIngrediente(ingrediente_id=r.ingrediente_id, orden_produccion_id=oid, tipo_movimiento=tipo, cantidad=r.cantidad)
                )

        if o.producto_id is not None:
            lote_id = None
            if datos.codigo_lote or datos.fecha_vencimiento:
                if not (datos.codigo_lote and datos.fecha_vencimiento):
                    raise ValidationError("Un lote necesita código y fecha de vencimiento", field="codigo_lote")
                if uow.lotes.por_codigo(o.producto_id, datos.codigo_lote.strip()):
                    raise ConflictError("Ya existe un lote con ese código", code="LOTE_DUPLICADO", field="codigo_lote")
                lote = uow.lotes.create(
                    Lote(
                        producto_id=o.producto_id,
                        codigo_lote=datos.codigo_lote.strip(),
                        fecha_vencimiento=datetime.combine(datos.fecha_vencimiento, time(23, 59, 59), tzinfo=UTC),
                        cantidad_inicial=o.cantidad_a_producir,
                    )
                )
                lote_id = lote.id
            uow.movimientos.create(
                MovimientoStock(
                    producto_id=o.producto_id, lote_id=lote_id, orden_produccion_id=oid, tipo_movimiento=T.ENTRADA, cantidad=o.cantidad_a_producir
                )
            )
        else:
            if datos.codigo_lote or datos.fecha_vencimiento:
                raise ValidationError("Los insumos elaborados no se manejan por lote", field="codigo_lote")
            uow.movimientos_ing.create(
                MovimientoIngrediente(
                    ingrediente_id=o.ingrediente_id or 0, orden_produccion_id=oid, tipo_movimiento=T.ENTRADA, cantidad=o.cantidad_a_producir
                )
            )
        uow.ordenes.update(o, {"estado": E.COMPLETADA})
        return _a_read(uow, o)


def cancelar(uow: ProduccionUnitOfWork, orden_id: int, datos: Cancelar) -> OrdenRead:
    """PLANIFICADA o EN_PROCESO → CANCELADA: LIBERACION_RESERVA por insumo. El stock real no se tocó."""
    with uow:
        o = _orden_o_404(uow, orden_id)
        _exigir_transicion(o, E.CANCELADA)
        oid = o.id or 0
        for r in uow.movimientos_ing.de_orden(oid, T.RESERVA):
            uow.movimientos_ing.create(
                MovimientoIngrediente(
                    ingrediente_id=r.ingrediente_id,
                    orden_produccion_id=oid,
                    tipo_movimiento=T.LIBERACION_RESERVA,
                    cantidad=r.cantidad,
                    motivo="Orden cancelada",
                )
            )
        uow.ordenes.update(o, {"estado": E.CANCELADA, "motivo_cancelacion": datos.motivo.strip()})
        return _a_read(uow, o)
