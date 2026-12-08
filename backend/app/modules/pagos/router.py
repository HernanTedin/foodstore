"""Endpoints de pagos (/pagos)."""

from typing import Annotated

from fastapi import APIRouter, Depends, Header, status

from app.core.deps import CurrentUser, require_roles
from app.core.schemas import ErrorResponse
from app.modules.pagos import service
from app.modules.pagos.schemas import FormaPagoRead, PagoCreate, PagoRead
from app.modules.pedidos.deps import get_pedidos_uow
from app.modules.pedidos.uow import PedidosUnitOfWork
from app.modules.usuarios.models import Usuario

router = APIRouter(prefix="/pagos", tags=["pagos"])

PedidosUoW = Annotated[PedidosUnitOfWork, Depends(get_pedidos_uow)]
Personal = Annotated[Usuario, Depends(require_roles("ADMIN", "PEDIDOS"))]
ERRORES = {
    401: {"model": ErrorResponse},
    403: {"model": ErrorResponse},
    404: {"model": ErrorResponse},
    409: {"model": ErrorResponse},
    422: {"model": ErrorResponse},
}


@router.get("/formas", response_model=list[FormaPagoRead], responses=ERRORES)  # type: ignore
def formas(_: CurrentUser, uow: PedidosUoW) -> list[FormaPagoRead]:
    """Formas de pago habilitadas, para elegir en el checkout."""
    return service.formas_habilitadas(uow)


@router.post("/{pedido_id}", status_code=status.HTTP_201_CREATED, response_model=PagoRead, responses=ERRORES)  # type: ignore
def registrar(
    pedido_id: int,
    body: PagoCreate,
    usuario: Personal,
    uow: PedidosUoW,
    idempotency_key: Annotated[str, Header(alias="Idempotency-Key", min_length=8, max_length=100)],
) -> PagoRead:
    """Registra el cobro (efectivo o transferencia) y confirma el pedido."""
    return service.registrar(uow, usuario, pedido_id, body, idempotency_key)


@router.get("/{pedido_id}", response_model=PagoRead, responses=ERRORES)  # type: ignore
def obtener(pedido_id: int, usuario: CurrentUser, uow: PedidosUoW) -> PagoRead:
    return service.obtener(uow, usuario, pedido_id)
