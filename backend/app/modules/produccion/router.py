"""Endpoints de producción (/produccion). ADMIN y STOCK."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from app.core.deps import require_roles
from app.core.schemas import ErrorResponse, PageParams, Paginated
from app.modules.produccion import service
from app.modules.produccion.deps import get_produccion_uow
from app.modules.produccion.models import EstadoOrdenEnum
from app.modules.produccion.schemas import Cancelar, Completar, OrdenCreate, OrdenRead
from app.modules.produccion.uow import ProduccionUnitOfWork
from app.modules.usuarios.models import Usuario

router = APIRouter(prefix="/produccion", tags=["produccion"])

ProduccionUoW = Annotated[ProduccionUnitOfWork, Depends(get_produccion_uow)]
Stock = Annotated[Usuario, Depends(require_roles("ADMIN", "STOCK"))]
ERRORES = {
    401: {"model": ErrorResponse},
    403: {"model": ErrorResponse},
    404: {"model": ErrorResponse},
    409: {"model": ErrorResponse},
    422: {"model": ErrorResponse},
}


@router.get("", response_model=Paginated[OrdenRead], responses=ERRORES)  # type: ignore
def listar(
    _: Stock,
    uow: ProduccionUoW,
    page: Annotated[int, Query(ge=1)] = 1,
    size: Annotated[int, Query(ge=1, le=100)] = 10,
    estado: EstadoOrdenEnum | None = None,
) -> Paginated[OrdenRead]:
    return service.listar(uow, PageParams(page=page, size=size), estado)


@router.post("", status_code=status.HTTP_201_CREATED, response_model=OrdenRead, responses=ERRORES)  # type: ignore
def planificar(body: OrdenCreate, _: Stock, uow: ProduccionUoW) -> OrdenRead:
    """Crea la orden PLANIFICADA y reserva los insumos de la receta × cantidad."""
    return service.planificar(uow, body)


@router.get("/{orden_id}", response_model=OrdenRead, responses=ERRORES)  # type: ignore
def obtener(orden_id: int, _: Stock, uow: ProduccionUoW) -> OrdenRead:
    return service.obtener(uow, orden_id)


@router.patch("/{orden_id}/iniciar", response_model=OrdenRead, responses=ERRORES)  # type: ignore
def iniciar(orden_id: int, _: Stock, uow: ProduccionUoW) -> OrdenRead:
    return service.iniciar(uow, orden_id)


@router.patch("/{orden_id}/completar", response_model=OrdenRead, responses=ERRORES)  # type: ignore
def completar(orden_id: int, _: Stock, uow: ProduccionUoW, body: Completar | None = None) -> OrdenRead:
    """Consume los insumos y da de alta lo producido (con lote opcional si es un producto)."""
    return service.completar(uow, orden_id, body or Completar())


@router.patch("/{orden_id}/cancelar", response_model=OrdenRead, responses=ERRORES)  # type: ignore
def cancelar(orden_id: int, body: Cancelar, _: Stock, uow: ProduccionUoW) -> OrdenRead:
    return service.cancelar(uow, orden_id, body)
