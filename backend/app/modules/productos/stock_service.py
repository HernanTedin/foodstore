"""Stock derivado de los libros (sección 8): consultas, movimientos manuales, lotes y FEFO.

Las funciones `reservar_pedido`, `consumir_pedido` y `liberar_pedido` las usa el módulo de
pedidos dentro de SU transacción: reciben su Unit of Work ya abierto (sección 9.2).
"""

from collections import defaultdict
from datetime import UTC, datetime, time, timedelta
from decimal import Decimal
from typing import Any, Protocol

from app.core.errors import ConflictError, NotFoundError, ValidationError
from app.core.schemas import PageParams, Paginated
from app.modules.productos.models import (
    Ingrediente,
    Lote,
    MovimientoIngrediente,
    MovimientoStock,
    Producto,
    TipoMovimientoEnum as T,
)
from app.modules.productos.stock_repository import (
    SIGNO_DISPONIBLE,
    SIGNO_REAL,
    LoteRepository,
    MovimientoStockRepository,
)
from app.modules.productos.stock_schemas import (
    MOTIVOS_MERMA,
    InventarioItem,
    LotePorVencer,
    LoteRead,
    MovimientoManual,
    MovimientoRead,
    RecetaElaboradoItem,
    RecetaElaboradoUpdate,
    StockRead,
)
from app.modules.productos.uow import ProductosUnitOfWork

CERO = Decimal("0")


class ConLibroDeStock(Protocol):
    """Cualquier Unit of Work que tenga el libro de productos y los lotes."""

    movimientos: MovimientoStockRepository
    lotes: LoteRepository


# ------------------------------------------------------------------- FEFO
def asignar_fefo(
    uow: ConLibroDeStock, producto_id: int, cantidad: Decimal, nombre: str, incluir_vencidos: bool = False
) -> list[tuple[int | None, Decimal]]:
    """Reparte la cantidad entre lotes, primero los que vencen antes (sección 8.5, RN-09).

    Lo cargado sin lote se usa al final. Si no alcanza, 409.
    """
    disponible = uow.movimientos.disponible_por_lote(producto_id)
    ahora = datetime.now(UTC)
    lotes = [
        lote
        for lote in uow.lotes.de_producto(producto_id)  # ya vienen ordenados por vencimiento
        if incluir_vencidos or lote.fecha_vencimiento > ahora
    ]
    plan: list[tuple[int | None, Decimal]] = []
    falta = cantidad
    for lote_id in [lote.id for lote in lotes] + [None]:
        if falta <= 0:
            break
        toma = min(disponible.get(lote_id, CERO), falta)
        if toma > 0:
            plan.append((lote_id, toma))
            falta -= toma
    if falta > 0:
        hay = cantidad - falta
        raise ConflictError(
            f"No hay stock suficiente de {nombre}: pediste {cantidad.normalize():f}, hay {hay.normalize():f}",
            code="STOCK_INSUFICIENTE",
        )
    return plan


# -------------------------------------------------------- pedidos (sección 9.2)
def reservar_pedido(uow: ConLibroDeStock, pedido_id: int, pedido: dict[int, tuple[str, Decimal]]) -> None:
    """Al crear el pedido: RESERVA por producto y por lote. pedido = {producto_id: (nombre, cantidad)}."""
    for producto_id, (nombre, cantidad) in pedido.items():
        for lote_id, toma in asignar_fefo(uow, producto_id, cantidad, nombre):
            uow.movimientos.create(
                MovimientoStock(
                    producto_id=producto_id,
                    lote_id=lote_id,
                    pedido_id=pedido_id,
                    tipo_movimiento=T.RESERVA,
                    cantidad=toma,
                )
            )


def consumir_pedido(uow: ConLibroDeStock, pedido_id: int) -> None:
    """Al pasar a EN_PREPARACION: por cada reserva, LIBERACION_RESERVA y SALIDA del mismo lote.

    La liberación va primero para no descontar dos veces el disponible (sección 8.3).
    """
    for r in uow.movimientos.de_pedido(pedido_id, T.RESERVA):
        for tipo in (T.LIBERACION_RESERVA, T.SALIDA):
            uow.movimientos.create(
                MovimientoStock(
                    producto_id=r.producto_id, lote_id=r.lote_id, pedido_id=pedido_id, tipo_movimiento=tipo, cantidad=r.cantidad
                )
            )


def liberar_pedido(uow: ConLibroDeStock, pedido_id: int) -> None:
    """Al cancelar antes de la cocina: LIBERACION_RESERVA. El stock real nunca cambió."""
    for r in uow.movimientos.de_pedido(pedido_id, T.RESERVA):
        uow.movimientos.create(
            MovimientoStock(
                producto_id=r.producto_id,
                lote_id=r.lote_id,
                pedido_id=pedido_id,
                tipo_movimiento=T.LIBERACION_RESERVA,
                cantidad=r.cantidad,
                motivo="Pedido cancelado",
            )
        )


# --------------------------------------------------------------- conversiones
def _mov_read(m: MovimientoStock | MovimientoIngrediente, codigos: dict[int, str] | None = None) -> MovimientoRead:
    lote_id = getattr(m, "lote_id", None)
    return MovimientoRead(
        id=m.id or 0,
        tipo=str(m.tipo_movimiento),
        cantidad=m.cantidad,
        motivo=m.motivo,
        lote_id=lote_id,
        codigo_lote=(codigos or {}).get(lote_id) if lote_id else None,
        pedido_id=getattr(m, "pedido_id", None),
        orden_produccion_id=m.orden_produccion_id,
        fecha_registro=m.fecha_registro,
    )


def _stock_read(real: Decimal, disponible: Decimal, minimo: int) -> StockRead:
    return StockRead(stock_real=real, stock_disponible=disponible, stock_minimo=minimo, bajo_minimo=disponible <= minimo)


def _producto(uow: ProductosUnitOfWork, producto_id: int) -> Producto:
    p = uow.productos.get_by_id(producto_id)
    if p is None:
        raise NotFoundError("Producto no encontrado", code="PRODUCTO_NO_ENCONTRADO")
    return p


def _ingrediente(uow: ProductosUnitOfWork, ingrediente_id: int) -> Ingrediente:
    i = uow.ingredientes.get_by_id(ingrediente_id)
    if i is None:
        raise NotFoundError("Ingrediente no encontrado", code="INGREDIENTE_NO_ENCONTRADO")
    return i


def _validar_motivo(datos: MovimientoManual) -> str | None:
    """RN-08: la MERMA exige un motivo de la lista."""
    if datos.tipo == "MERMA":
        motivo = (datos.motivo or "").strip().upper()
        if motivo not in MOTIVOS_MERMA:
            raise ValidationError(
                f"Una merma necesita motivo: {', '.join(MOTIVOS_MERMA)}", field="motivo", code="MOTIVO_MERMA_INVALIDO"
            )
        return motivo
    return (datos.motivo or "").strip() or None


# ------------------------------------------------------------------ productos
def stock_producto(uow: ProductosUnitOfWork, producto_id: int) -> StockRead:
    with uow:
        p = _producto(uow, producto_id)
        return _stock_read(
            uow.movimientos.stock(producto_id, SIGNO_REAL), uow.movimientos.stock(producto_id, SIGNO_DISPONIBLE), p.stock_minimo
        )


def movimientos_producto(uow: ProductosUnitOfWork, producto_id: int, params: PageParams) -> Paginated[MovimientoRead]:
    with uow:
        _producto(uow, producto_id)
        items, total = uow.movimientos.historial(producto_id, params)
        codigos = {lote.id or 0: lote.codigo_lote for lote in uow.lotes.de_producto(producto_id)}
        return Paginated.build([_mov_read(m, codigos) for m in items], total, params)


def registrar_movimiento_producto(uow: ProductosUnitOfWork, producto_id: int, datos: MovimientoManual) -> list[MovimientoRead]:
    with uow:
        p = _producto(uow, producto_id)
        if p.deleted_at is not None:
            raise ConflictError("El producto está dado de baja", code="PRODUCTO_DADO_DE_BAJA")
        motivo = _validar_motivo(datos)
        tipo = T(datos.tipo)

        lote: Lote | None = None
        if datos.lote_id is not None:
            lote = uow.lotes.get_by_id(datos.lote_id)
            if lote is None or lote.producto_id != producto_id:
                raise NotFoundError("Lote no encontrado para este producto", code="LOTE_NO_ENCONTRADO", field="lote_id")

        if datos.codigo_lote or datos.fecha_vencimiento:
            if tipo != T.ENTRADA or lote is not None:
                raise ValidationError("Código y vencimiento solo se cargan al ingresar un lote nuevo", field="codigo_lote")
            if not (datos.codigo_lote and datos.fecha_vencimiento):
                raise ValidationError("Un lote nuevo necesita código y fecha de vencimiento", field="codigo_lote")
            if uow.lotes.por_codigo(producto_id, datos.codigo_lote.strip()):
                raise ConflictError("Ya existe un lote con ese código", code="LOTE_DUPLICADO", field="codigo_lote")
            # Vence al final de ese día.
            vence = datetime.combine(datos.fecha_vencimiento, time(23, 59, 59), tzinfo=UTC)
            lote = uow.lotes.create(
                Lote(producto_id=producto_id, codigo_lote=datos.codigo_lote.strip(), fecha_vencimiento=vence, cantidad_inicial=datos.cantidad)
            )

        if tipo in (T.ENTRADA, T.AJUSTE_POSITIVO):
            plan: list[tuple[int | None, Decimal]] = [(lote.id if lote else None, datos.cantidad)]
        elif lote is not None:
            # Merma o ajuste sobre un lote puntual (por ejemplo, un lote vencido).
            hay = uow.movimientos.disponible_por_lote(producto_id).get(lote.id, CERO)
            if hay < datos.cantidad:
                raise ConflictError(f"El lote {lote.codigo_lote} solo tiene {hay.normalize():f} disponibles", code="STOCK_INSUFICIENTE")
            plan = [(lote.id, datos.cantidad)]
        else:
            # Sin lote indicado: primero lo que vence antes, incluidos los vencidos (RN-09).
            plan = asignar_fefo(uow, producto_id, datos.cantidad, p.nombre, incluir_vencidos=True)

        creados = [
            uow.movimientos.create(MovimientoStock(producto_id=producto_id, lote_id=lote_id, tipo_movimiento=tipo, cantidad=cant, motivo=motivo))
            for lote_id, cant in plan
        ]
        codigos = {x.id or 0: x.codigo_lote for x in uow.lotes.de_producto(producto_id)}
        return [_mov_read(m, codigos) for m in creados]


def lotes_producto(uow: ProductosUnitOfWork, producto_id: int) -> list[LoteRead]:
    with uow:
        _producto(uow, producto_id)
        return _lotes_read(uow, producto_id, uow.lotes.de_producto(producto_id))


def _lotes_read(uow: ProductosUnitOfWork, producto_id: int, lotes: list[Lote]) -> list[LoteRead]:
    real = uow.movimientos.real_por_lote(producto_id)
    disp = uow.movimientos.disponible_por_lote(producto_id)
    ahora = datetime.now(UTC)
    return [
        LoteRead(
            id=x.id or 0,
            codigo_lote=x.codigo_lote,
            fecha_vencimiento=x.fecha_vencimiento,
            fecha_ingreso=x.fecha_ingreso,
            cantidad_inicial=x.cantidad_inicial,
            stock_real=real.get(x.id, CERO),
            stock_disponible=disp.get(x.id, CERO),
            vencido=x.fecha_vencimiento <= ahora,
        )
        for x in lotes
    ]


def por_vencer(uow: ProductosUnitOfWork, dias: int) -> list[LotePorVencer]:
    """Lotes con stock que vencen dentro de `dias` (incluye los ya vencidos sin dar de baja)."""
    with uow:
        limite = datetime.now(UTC) + timedelta(days=dias)
        por_producto: dict[int, list[Lote]] = defaultdict(list)
        for lote in uow.lotes.que_vencen_antes(limite):
            por_producto[lote.producto_id].append(lote)
        resultado: list[LotePorVencer] = []
        for producto_id, lotes in por_producto.items():
            p = _producto(uow, producto_id)
            for lr in _lotes_read(uow, producto_id, lotes):
                if lr.stock_real > 0:
                    resultado.append(LotePorVencer(**lr.model_dump(), producto_id=producto_id, producto_nombre=p.nombre))
        return sorted(resultado, key=lambda x: x.fecha_vencimiento)


# --------------------------------------------------------------- ingredientes
def stock_ingrediente(uow: ProductosUnitOfWork, ingrediente_id: int) -> StockRead:
    with uow:
        i = _ingrediente(uow, ingrediente_id)
        return _stock_read(
            uow.movimientos_ing.stock(ingrediente_id, SIGNO_REAL),
            uow.movimientos_ing.stock(ingrediente_id, SIGNO_DISPONIBLE),
            i.stock_minimo,
        )


def movimientos_ingrediente(uow: ProductosUnitOfWork, ingrediente_id: int, params: PageParams) -> Paginated[MovimientoRead]:
    with uow:
        _ingrediente(uow, ingrediente_id)
        items, total = uow.movimientos_ing.historial(ingrediente_id, params)
        return Paginated.build([_mov_read(m) for m in items], total, params)


def registrar_movimiento_ingrediente(
    uow: ProductosUnitOfWork, ingrediente_id: int, datos: MovimientoManual
) -> list[MovimientoRead]:
    with uow:
        i = _ingrediente(uow, ingrediente_id)
        if i.deleted_at is not None:
            raise ConflictError("El ingrediente está dado de baja", code="INGREDIENTE_DADO_DE_BAJA")
        if datos.codigo_lote or datos.fecha_vencimiento or datos.lote_id:
            raise ValidationError("Los insumos no se manejan por lote", field="codigo_lote")
        motivo = _validar_motivo(datos)
        tipo = T(datos.tipo)
        if tipo in (T.MERMA, T.AJUSTE_NEGATIVO):
            hay = uow.movimientos_ing.stock(ingrediente_id, SIGNO_DISPONIBLE)
            if hay < datos.cantidad:
                raise ConflictError(
                    f"No hay stock suficiente de {i.nombre}: hay {hay.normalize():f} disponibles", code="STOCK_INSUFICIENTE"
                )
        m = uow.movimientos_ing.create(
            MovimientoIngrediente(ingrediente_id=ingrediente_id, tipo_movimiento=tipo, cantidad=datos.cantidad, motivo=motivo)
        )
        return [_mov_read(m)]


# ------------------------------------------------------------------ inventario
def filas_inventario(items: list[Any], stock: dict[int, tuple[Decimal, Decimal]], solo_bajo_minimo: bool) -> list[InventarioItem]:
    """Arma las filas del inventario con el stock ya calculado (también lo usan las métricas)."""
    filas = []
    for x in items:
        real, disp = stock.get(x.id or 0, (CERO, CERO))
        fila = InventarioItem(
            id=x.id or 0,
            nombre=x.nombre,
            stock_minimo=x.stock_minimo,
            stock_real=real,
            stock_disponible=disp,
            bajo_minimo=disp <= x.stock_minimo,  # 11.6: disponible ≤ mínimo
            es_elaborado=getattr(x, "es_elaborado", False),
        )
        if not solo_bajo_minimo or fila.bajo_minimo:
            filas.append(fila)
    return filas


def inventario_productos(uow: ProductosUnitOfWork, search: str | None, solo_bajo_minimo: bool) -> list[InventarioItem]:
    with uow:
        productos = list(uow.productos.list(uow.productos.filtros(search, None, None, False), order_by=[Producto.nombre]))
        stock = uow.movimientos.stock_de_muchos([p.id or 0 for p in productos])
        return filas_inventario(productos, stock, solo_bajo_minimo)


def inventario_ingredientes(uow: ProductosUnitOfWork, search: str | None, solo_bajo_minimo: bool) -> list[InventarioItem]:
    with uow:
        ingredientes = list(uow.ingredientes.list(uow.ingredientes.filtros(search, None), order_by=[Ingrediente.nombre]))
        stock = uow.movimientos_ing.stock_de_muchos([i.id or 0 for i in ingredientes])
        return filas_inventario(ingredientes, stock, solo_bajo_minimo)


# --------------------------------------------- receta de un elaborado (RN-11)
def obtener_receta_elaborado(uow: ProductosUnitOfWork, ingrediente_id: int) -> list[RecetaElaboradoItem]:
    with uow:
        _ingrediente(uow, ingrediente_id)
        return _receta_elaborado(uow, ingrediente_id)


def _receta_elaborado(uow: ProductosUnitOfWork, ingrediente_id: int) -> list[RecetaElaboradoItem]:
    return [
        RecetaElaboradoItem(
            componente_id=r.componente_id,
            nombre=_ingrediente(uow, r.componente_id).nombre,
            cantidad_requerida=r.cantidad_requerida,
            unidad_medida=r.unidad_medida,
        )
        for r in uow.recetas_ing.de(ingrediente_id)
    ]


def _genera_ciclo(uow: ProductosUnitOfWork, padre_id: int, componente_id: int) -> bool:
    """¿El componente (o algo que lo compone) usa al padre? Recorre la receta hacia abajo."""
    pendientes, vistos = [componente_id], set()
    while pendientes:
        actual = pendientes.pop()
        if actual == padre_id:
            return True
        if actual in vistos:
            continue
        vistos.add(actual)
        pendientes.extend(r.componente_id for r in uow.recetas_ing.de(actual))
    return False


def reemplazar_receta_elaborado(
    uow: ProductosUnitOfWork, ingrediente_id: int, datos: RecetaElaboradoUpdate
) -> list[RecetaElaboradoItem]:
    with uow:
        padre = _ingrediente(uow, ingrediente_id)
        if not padre.es_elaborado:
            raise ValidationError("Solo un ingrediente elaborado tiene receta", code="NO_ES_ELABORADO")
        ids = [x.componente_id for x in datos.items]
        if len(ids) != len(set(ids)):
            raise ValidationError("Hay componentes repetidos", field="items")
        items: list[tuple[int, Decimal, str]] = []
        for x in datos.items:
            comp = uow.ingredientes.get_by_id(x.componente_id)
            if comp is None or comp.deleted_at is not None:
                raise ValidationError(f"El ingrediente {x.componente_id} no existe o está dado de baja", field="items")
            if x.componente_id == ingrediente_id or _genera_ciclo(uow, ingrediente_id, x.componente_id):
                raise ValidationError(f"{comp.nombre} generaría un ciclo en la receta", code="CICLO_EN_RECETA", field="items")
            unidad = x.unidad_medida.strip().upper()
            # RN-10: el mismo ingrediente siempre en la misma unidad.
            en_uso = uow.productos.unidad_en_uso(x.componente_id, excluir_producto_id=-1)
            if en_uso and en_uso != unidad:
                raise ValidationError(f"{comp.nombre} ya se usa en {en_uso}: usá la misma unidad", code="UNIDAD_INCONSISTENTE", field="items")
            items.append((x.componente_id, x.cantidad_requerida, unidad))
        uow.recetas_ing.reemplazar(ingrediente_id, items)
        return _receta_elaborado(uow, ingrediente_id)

