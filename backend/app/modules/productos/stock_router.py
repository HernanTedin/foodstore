"""Endpoints de inventario (sección 6.4). Todo es ADMIN o STOCK, salvo la receta de elaborados (ADMIN escribe)."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from app.core.deps import require_roles
from app.core.schemas import ErrorResponse, PageParams, Paginated
from app.modules.productos import stock_service as service
from app.modules.productos.deps import get_productos_uow
from app.modules.productos.stock_schemas import (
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
from app.modules.usuarios.models import Usuario

ProductosUoW = Annotated[ProductosUnitOfWork, Depends(get_productos_uow)]
Stock = Annotated[Usuario, Depends(require_roles("ADMIN", "STOCK"))]
Admin = Annotated[Usuario, Depends(require_roles("ADMIN"))]
ERRORES = {
    401: {"model": ErrorResponse},
    403: {"model": ErrorResponse},
    404: {"model": ErrorResponse},
    409: {"model": ErrorResponse},
    422: {"model": ErrorResponse},
}
Pagina = Annotated[int, Query(ge=1)]
Tamano = Annotated[int, Query(ge=1, le=100)]

productos_router = APIRouter(prefix="/productos", tags=["inventario"])
ingredientes_router = APIRouter(prefix="/ingredientes", tags=["inventario"])
inventario_router = APIRouter(prefix="/inventario", tags=["inventario"])


# ------------------------------------------------------------------ productos
@productos_router.get("/{producto_id}/stock", response_model=StockRead, responses=ERRORES)  # type: ignore
def stock_producto(producto_id: int, _: Stock, uow: ProductosUoW) -> StockRead:
    """stock_real y stock_disponible calculados desde el libro de movimientos."""
    return service.stock_producto(uow, producto_id)


@productos_router.get("/{producto_id}/movimientos", response_model=Paginated[MovimientoRead], responses=ERRORES)  # type: ignore
def movimientos_producto(producto_id: int, _: Stock, uow: ProductosUoW, page: Pagina = 1, size: Tamano = 20) -> Paginated[MovimientoRead]:
    return service.movimientos_producto(uow, producto_id, PageParams(page=page, size=size))


@productos_router.post(
    "/{producto_id}/movimientos", status_code=status.HTTP_201_CREATED, response_model=list[MovimientoRead], responses=ERRORES
)  # type: ignore
def registrar_movimiento_producto(producto_id: int, body: MovimientoManual, _: Stock, uow: ProductosUoW) -> list[MovimientoRead]:
    """Alta manual (RN-07): ENTRADA (con lote opcional), MERMA (con motivo, RN-08) y AJUSTES.

    Devuelve una lista porque una merma o un ajuste pueden repartirse entre varios lotes (FEFO).
    """
    return service.registrar_movimiento_producto(uow, producto_id, body)


@productos_router.get("/{producto_id}/lotes", response_model=list[LoteRead], responses=ERRORES)  # type: ignore
def lotes_producto(producto_id: int, _: Stock, uow: ProductosUoW) -> list[LoteRead]:
    return service.lotes_producto(uow, producto_id)


# --------------------------------------------------------------- ingredientes
@ingredientes_router.get("/{ingrediente_id}/stock", response_model=StockRead, responses=ERRORES)  # type: ignore
def stock_ingrediente(ingrediente_id: int, _: Stock, uow: ProductosUoW) -> StockRead:
    return service.stock_ingrediente(uow, ingrediente_id)


@ingredientes_router.get("/{ingrediente_id}/movimientos", response_model=Paginated[MovimientoRead], responses=ERRORES)  # type: ignore
def movimientos_ingrediente(
    ingrediente_id: int, _: Stock, uow: ProductosUoW, page: Pagina = 1, size: Tamano = 20
) -> Paginated[MovimientoRead]:
    return service.movimientos_ingrediente(uow, ingrediente_id, PageParams(page=page, size=size))


@ingredientes_router.post(
    "/{ingrediente_id}/movimientos", status_code=status.HTTP_201_CREATED, response_model=list[MovimientoRead], responses=ERRORES
)  # type: ignore
def registrar_movimiento_ingrediente(
    ingrediente_id: int, body: MovimientoManual, _: Stock, uow: ProductosUoW
) -> list[MovimientoRead]:
    return service.registrar_movimiento_ingrediente(uow, ingrediente_id, body)


@ingredientes_router.get("/{ingrediente_id}/receta", response_model=list[RecetaElaboradoItem], responses=ERRORES)  # type: ignore
def receta_elaborado(ingrediente_id: int, _: Stock, uow: ProductosUoW) -> list[RecetaElaboradoItem]:
    return service.obtener_receta_elaborado(uow, ingrediente_id)


@ingredientes_router.put("/{ingrediente_id}/receta", response_model=list[RecetaElaboradoItem], responses=ERRORES)  # type: ignore
def reemplazar_receta_elaborado(
    ingrediente_id: int, body: RecetaElaboradoUpdate, _: Admin, uow: ProductosUoW
) -> list[RecetaElaboradoItem]:
    """Receta de un ingrediente elaborado (RN-11: el padre es elaborado y no hay ciclos)."""
    return service.reemplazar_receta_elaborado(uow, ingrediente_id, body)


# ------------------------------------------------------------------ inventario
@inventario_router.get("/por-vencer", response_model=list[LotePorVencer], responses=ERRORES)  # type: ignore
def por_vencer(_: Stock, uow: ProductosUoW, dias: Annotated[int, Query(ge=0, le=365)] = 7) -> list[LotePorVencer]:
    """Lotes con stock que vencen en los próximos `dias` (y los ya vencidos)."""
    return service.por_vencer(uow, dias)


@inventario_router.get("/productos", response_model=list[InventarioItem], responses=ERRORES)  # type: ignore
def inventario_productos(_: Stock, uow: ProductosUoW, search: str | None = None, solo_bajo_minimo: bool = False) -> list[InventarioItem]:
    return service.inventario_productos(uow, search, solo_bajo_minimo)


@inventario_router.get("/ingredientes", response_model=list[InventarioItem], responses=ERRORES)  # type: ignore
def inventario_ingredientes(
    _: Stock, uow: ProductosUoW, search: str | None = None, solo_bajo_minimo: bool = False
) -> list[InventarioItem]:
    return service.inventario_ingredientes(uow, search, solo_bajo_minimo)
