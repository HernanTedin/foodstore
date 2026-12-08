"""Endpoints de pedidos (/pedidos)."""

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Header, Query, status

from app.core.deps import CurrentUser, require_roles
from app.core.schemas import ErrorResponse, PageParams, Paginated
from app.modules.pedidos import service
from app.modules.pedidos.deps import get_pedidos_uow
from app.modules.pedidos.schemas import (
    Cancelacion,
    CambioEstado,
    CotizacionPedido,
    CotizarRequest,
    HistorialRead,
    PedidoCreate,
    PedidoRead,
    PedidoResumen,
)
from app.modules.pedidos.uow import PedidosUnitOfWork
from app.modules.usuarios.models import Usuario

router = APIRouter(prefix="/pedidos", tags=["pedidos"])

PedidosUoW = Annotated[PedidosUnitOfWork, Depends(get_pedidos_uow)]
Cliente = Annotated[Usuario, Depends(require_roles("CLIENT"))]
Personal = Annotated[Usuario, Depends(require_roles("ADMIN", "PEDIDOS"))]
ERRORES = {
    401: {"model": ErrorResponse},
    403: {"model": ErrorResponse},
    404: {"model": ErrorResponse},
    409: {"model": ErrorResponse},
    422: {"model": ErrorResponse},
}


@router.get("", response_model=Paginated[PedidoResumen], responses=ERRORES)  # type: ignore
def listar(
    usuario: CurrentUser,
    uow: PedidosUoW,
    page: Annotated[int, Query(ge=1)] = 1,
    size: Annotated[int, Query(ge=1, le=100)] = 10,
    estado: str | None = None,
    desde: date | None = None,
    hasta: date | None = None,
) -> Paginated[PedidoResumen]:
    """Un cliente ve los suyos; ADMIN y PEDIDOS ven todos."""
    return service.listar(uow, usuario, PageParams(page=page, size=size), estado, desde, hasta)


@router.post("", status_code=status.HTTP_201_CREATED, response_model=PedidoRead, responses=ERRORES)  # type: ignore
def crear(
    body: PedidoCreate,
    usuario: Cliente,
    uow: PedidosUoW,
    idempotency_key: Annotated[str, Header(alias="Idempotency-Key", min_length=8, max_length=100)],
) -> PedidoRead:
    """Crea el pedido desde el carrito. Repetir la misma Idempotency-Key devuelve el mismo pedido."""
    return service.crear(uow, usuario, body, idempotency_key)


@router.post("/cotizar", response_model=CotizacionPedido, responses=ERRORES)  # type: ignore
def cotizar(body: CotizarRequest, usuario: Cliente, uow: PedidosUoW) -> CotizacionPedido:
    """Subtotal, costo de envío y si el local está abierto, para mostrar en el checkout."""
    return service.cotizar(uow, usuario, body)


@router.get("/{pedido_id}", response_model=PedidoRead, responses=ERRORES)  # type: ignore
def obtener(pedido_id: int, usuario: CurrentUser, uow: PedidosUoW) -> PedidoRead:
    return service.obtener(uow, usuario, pedido_id)


@router.patch("/{pedido_id}/estado", response_model=PedidoRead, responses=ERRORES)  # type: ignore
def cambiar_estado(pedido_id: int, body: CambioEstado, usuario: Personal, uow: PedidosUoW) -> PedidoRead:
    """Avanza el pedido según la máquina de estados."""
    return service.cambiar_estado(uow, usuario, pedido_id, body)


@router.post("/{pedido_id}/cancelar", response_model=PedidoRead, responses=ERRORES)  # type: ignore
def cancelar(pedido_id: int, body: Cancelacion, usuario: CurrentUser, uow: PedidosUoW) -> PedidoRead:
    return service.cancelar(uow, usuario, pedido_id, body.motivo)


@router.get("/{pedido_id}/historial", response_model=list[HistorialRead], responses=ERRORES)  # type: ignore
def historial(pedido_id: int, usuario: CurrentUser, uow: PedidosUoW) -> list[HistorialRead]:
    return service.historial(uow, usuario, pedido_id)
