"""Endpoints de ingredientes (/ingredientes). Escritura: ADMIN. Lectura: ADMIN y STOCK."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from app.core.deps import require_roles
from app.core.schemas import ErrorResponse, PageParams, Paginated
from app.modules.productos import ingredientes_service as service
from app.modules.productos.deps import get_productos_uow
from app.modules.productos.ingredientes_schemas import (
    IngredienteCreate,
    IngredienteRead,
    IngredienteUpdate,
)
from app.modules.productos.uow import ProductosUnitOfWork
from app.modules.usuarios.models import Usuario

router = APIRouter(prefix="/ingredientes", tags=["ingredientes"])

ProductosUoW = Annotated[ProductosUnitOfWork, Depends(get_productos_uow)]
Admin = Annotated[Usuario, Depends(require_roles("ADMIN"))]
Lectura = Annotated[Usuario, Depends(require_roles("ADMIN", "STOCK"))]
ERRORES = {
    401: {"model": ErrorResponse},
    403: {"model": ErrorResponse},
    404: {"model": ErrorResponse},
    409: {"model": ErrorResponse},
    422: {"model": ErrorResponse},
}


@router.get("", response_model=Paginated[IngredienteRead], responses=ERRORES)  # type: ignore
def listar(
    _: Lectura,
    uow: ProductosUoW,
    page: Annotated[int, Query(ge=1)] = 1,
    size: Annotated[int, Query(ge=1, le=100)] = 10,
    search: str | None = None,
    es_alergeno: bool | None = None,
    incluir_inactivos: bool = False,
    solo_inactivos: bool = False,
) -> Paginated[IngredienteRead]:
    return service.listar(uow, PageParams(page=page, size=size), search, es_alergeno, incluir_inactivos, solo_inactivos)


@router.get("/{ingrediente_id}", response_model=IngredienteRead, responses=ERRORES)  # type: ignore
def obtener(ingrediente_id: int, _: Lectura, uow: ProductosUoW) -> IngredienteRead:
    return service.obtener(uow, ingrediente_id)


@router.post("", status_code=status.HTTP_201_CREATED, response_model=IngredienteRead, responses=ERRORES)  # type: ignore
def crear(body: IngredienteCreate, _: Admin, uow: ProductosUoW) -> IngredienteRead:
    return service.crear(uow, body)


@router.put("/{ingrediente_id}", response_model=IngredienteRead, responses=ERRORES)  # type: ignore
def actualizar(ingrediente_id: int, body: IngredienteUpdate, _: Admin, uow: ProductosUoW) -> IngredienteRead:
    return service.actualizar(uow, ingrediente_id, body)


@router.delete("/{ingrediente_id}", status_code=status.HTTP_204_NO_CONTENT, responses=ERRORES)  # type: ignore
def dar_de_baja(ingrediente_id: int, _: Admin, uow: ProductosUoW) -> None:
    """Baja lógica del ingrediente."""
    service.dar_de_baja(uow, ingrediente_id)


@router.patch("/{ingrediente_id}/reactivar", response_model=IngredienteRead, responses=ERRORES)  # type: ignore
def reactivar(ingrediente_id: int, _: Admin, uow: ProductosUoW) -> IngredienteRead:
    """Deshace la baja lógica (limpia deleted_at)."""
    return service.reactivar(uow, ingrediente_id)
