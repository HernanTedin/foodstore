"""Métricas del panel (/admin/metrics). Consultas de solo lectura."""

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.core.deps import require_roles
from app.core.schemas import ErrorResponse
from app.modules.admin import service
from app.modules.admin.deps import get_metricas_uow
from app.modules.admin.schemas import MermaPorMotivo, PanelPedidos, PuntoVentas, Resumen, StockBajo, TopProducto
from app.modules.admin.uow import MetricasUnitOfWork
from app.modules.usuarios.models import Usuario

router = APIRouter(prefix="/admin/metrics", tags=["métricas"])

MetricasUoW = Annotated[MetricasUnitOfWork, Depends(get_metricas_uow)]
Admin = Annotated[Usuario, Depends(require_roles("ADMIN"))]
AdminOPedidos = Annotated[Usuario, Depends(require_roles("ADMIN", "PEDIDOS"))]
AdminOStock = Annotated[Usuario, Depends(require_roles("ADMIN", "STOCK"))]
ERRORES = {401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}, 422: {"model": ErrorResponse}}


@router.get("/resumen", response_model=Resumen, responses=ERRORES)  # type: ignore
def resumen(_: Admin, uow: MetricasUoW) -> Resumen:
    """Ventas y pedidos del día, ticket promedio, pedidos por estado y cantidad bajo el mínimo."""
    return service.resumen(uow)


@router.get("/pedidos", response_model=PanelPedidos, responses=ERRORES)  # type: ignore
def panel_pedidos(_: AdminOPedidos, uow: MetricasUoW) -> PanelPedidos:
    """Pedidos por estado y cola de preparación (para el gestor de pedidos)."""
    return service.panel_pedidos(uow)


@router.get("/ventas", response_model=list[PuntoVentas], responses=ERRORES)  # type: ignore
def ventas(_: Admin, uow: MetricasUoW, desde: date | None = None, hasta: date | None = None) -> list[PuntoVentas]:
    """Ingresos por día. Por defecto, los últimos 30 días."""
    return service.ventas(uow, desde, hasta)


@router.get("/top-productos", response_model=list[TopProducto], responses=ERRORES)  # type: ignore
def top_productos(
    _: Admin,
    uow: MetricasUoW,
    limit: Annotated[int, Query(ge=1, le=50)] = 5,
    desde: date | None = None,
    hasta: date | None = None,
) -> list[TopProducto]:
    """Productos más vendidos (pedidos pagados y no cancelados)."""
    return service.top_productos(uow, limit, desde, hasta)


@router.get("/stock-bajo", response_model=StockBajo, responses=ERRORES)  # type: ignore
def stock_bajo(_: AdminOStock, uow: MetricasUoW, dias: Annotated[int, Query(ge=0, le=365)] = 7) -> StockBajo:
    """Productos e insumos bajo el mínimo y lotes que vencen en los próximos `dias`."""
    return service.stock_bajo(uow, dias)


@router.get("/mermas", response_model=list[MermaPorMotivo], responses=ERRORES)  # type: ignore
def mermas(_: AdminOStock, uow: MetricasUoW, desde: date | None = None, hasta: date | None = None) -> list[MermaPorMotivo]:
    """Mermas por motivo en el período (por defecto, los últimos 30 días)."""
    return service.mermas(uow, desde, hasta)
