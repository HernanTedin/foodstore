"""Endpoints de categorías (/categorias). El árbol es público; el ABM, solo ADMIN."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from app.core.deps import require_roles
from app.core.schemas import ErrorResponse, PageParams, Paginated
from app.modules.categorias import service
from app.modules.categorias.deps import get_categorias_uow
from app.modules.categorias.schemas import (
    CategoriaCreate,
    CategoriaNode,
    CategoriaRead,
    CategoriaUpdate,
)
from app.modules.categorias.uow import CategoriasUnitOfWork
from app.modules.usuarios.models import Usuario

router = APIRouter(prefix="/categorias", tags=["categorias"])

CategoriasUoW = Annotated[CategoriasUnitOfWork, Depends(get_categorias_uow)]
Admin = Annotated[Usuario, Depends(require_roles("ADMIN"))]
ERRORES = {
    401: {"model": ErrorResponse},
    403: {"model": ErrorResponse},
    404: {"model": ErrorResponse},
    409: {"model": ErrorResponse},
    422: {"model": ErrorResponse},
}


@router.get("", response_model=list[CategoriaNode])
def arbol(uow: CategoriasUoW) -> list[CategoriaNode]:
    """Árbol de categorías activas. Público."""
    return service.arbol(uow)


@router.get("/listado", response_model=Paginated[CategoriaRead], responses=ERRORES)  # type: ignore
def listar(
    _: Admin,
    uow: CategoriasUoW,
    page: Annotated[int, Query(ge=1)] = 1,
    size: Annotated[int, Query(ge=1, le=100)] = 10,
    search: str | None = None,
    incluir_inactivos: bool = False,
    solo_inactivos: bool = False,
) -> Paginated[CategoriaRead]:
    """Lista plana y paginada para el ABM del administrador."""
    return service.listar(uow, PageParams(page=page, size=size), search, incluir_inactivos, solo_inactivos)


@router.post("", status_code=status.HTTP_201_CREATED, response_model=CategoriaRead, responses=ERRORES)  # type: ignore
def crear(body: CategoriaCreate, _: Admin, uow: CategoriasUoW) -> CategoriaRead:
    return service.crear(uow, body)


@router.put("/{categoria_id}", response_model=CategoriaRead, responses=ERRORES)  # type: ignore
def actualizar(categoria_id: int, body: CategoriaUpdate, _: Admin, uow: CategoriasUoW) -> CategoriaRead:
    return service.actualizar(uow, categoria_id, body)


@router.delete("/{categoria_id}", status_code=status.HTTP_204_NO_CONTENT, responses=ERRORES)  # type: ignore
def dar_de_baja(categoria_id: int, _: Admin, uow: CategoriasUoW) -> None:
    """Baja lógica. Falla con 409 si tiene subcategorías o productos activos."""
    service.dar_de_baja(uow, categoria_id)


@router.patch("/{categoria_id}/reactivar", response_model=CategoriaRead, responses=ERRORES)  # type: ignore
def reactivar(categoria_id: int, _: Admin, uow: CategoriasUoW) -> CategoriaRead:
    """Deshace la baja lógica (limpia deleted_at)."""
    return service.reactivar(uow, categoria_id)
