"""Endpoints de productos (/productos). Lectura pública; escritura ADMIN."""

from typing import Annotated

from fastapi import APIRouter, Depends, File, Query, Request, UploadFile, status

from app.core.deps import SessionDep, get_current_user, require_roles
from app.core.errors import AuthenticationError
from app.core.schemas import ErrorResponse, PageParams, Paginated
from app.core.storage import MAX_IMAGEN_BYTES
from app.modules.productos import service
from app.modules.productos.deps import get_productos_uow
from app.modules.productos.schemas import (
    DisponibilidadUpdate,
    ProductoCreate,
    ProductoDetalle,
    ProductoRead,
    ProductoUpdate,
    RecetaItem,
    RecetaUpdate,
)
from app.modules.productos.uow import ProductosUnitOfWork
from app.modules.usuarios.models import Usuario

router = APIRouter(prefix="/productos", tags=["productos"])

ProductosUoW = Annotated[ProductosUnitOfWork, Depends(get_productos_uow)]
Admin = Annotated[Usuario, Depends(require_roles("ADMIN"))]
AdminOStock = Annotated[Usuario, Depends(require_roles("ADMIN", "STOCK"))]
ERRORES = {
    401: {"model": ErrorResponse},
    403: {"model": ErrorResponse},
    404: {"model": ErrorResponse},
    409: {"model": ErrorResponse},
    422: {"model": ErrorResponse},
}


def usuario_opcional(request: Request, session: SessionDep) -> Usuario | None:
    """El usuario logueado, o None si es un visitante (los endpoints públicos lo aceptan)."""
    try:
        return get_current_user(request, session)
    except AuthenticationError:
        return None


Visitante = Annotated[Usuario | None, Depends(usuario_opcional)]


def _es_staff(usuario: Usuario | None) -> bool:
    return usuario is not None and bool({"ADMIN", "STOCK"} & set(usuario.codigos_rol))


@router.get("", response_model=Paginated[ProductoRead])
def listar(
    usuario: Visitante,
    uow: ProductosUoW,
    page: Annotated[int, Query(ge=1)] = 1,
    size: Annotated[int, Query(ge=1, le=100)] = 10,
    search: str | None = None,
    categoria_id: int | None = None,
    disponible: bool | None = None,
    incluir_inactivos: bool = False,
    solo_inactivos: bool = False,
) -> Paginated[ProductoRead]:
    """Público. Los productos dados de baja solo los ven ADMIN y STOCK."""
    return service.listar(
        uow,
        PageParams(page=page, size=size),
        search,
        categoria_id,
        disponible,
        incluir_inactivos,
        solo_inactivos,
        _es_staff(usuario),
    )


@router.get("/{producto_id}", response_model=ProductoDetalle, responses=ERRORES)  # type: ignore
def obtener(producto_id: int, usuario: Visitante, uow: ProductosUoW) -> ProductoDetalle:
    """Detalle con categorías, receta y alérgenos. Público."""
    return service.obtener(uow, producto_id, _es_staff(usuario))


@router.post("", status_code=status.HTTP_201_CREATED, response_model=ProductoDetalle, responses=ERRORES)  # type: ignore
def crear(body: ProductoCreate, _: Admin, uow: ProductosUoW) -> ProductoDetalle:
    return service.crear(uow, body)


@router.put("/{producto_id}", response_model=ProductoDetalle, responses=ERRORES)  # type: ignore
def actualizar(producto_id: int, body: ProductoUpdate, _: Admin, uow: ProductosUoW) -> ProductoDetalle:
    return service.actualizar(uow, producto_id, body)


@router.patch("/{producto_id}/disponibilidad", response_model=ProductoDetalle, responses=ERRORES)  # type: ignore
def cambiar_disponibilidad(
    producto_id: int, body: DisponibilidadUpdate, _: AdminOStock, uow: ProductosUoW
) -> ProductoDetalle:
    """Cambia la visibilidad comercial del producto. ADMIN y STOCK."""
    return service.cambiar_disponibilidad(uow, producto_id, body.disponible)


@router.delete("/{producto_id}", status_code=status.HTTP_204_NO_CONTENT, responses=ERRORES)  # type: ignore
def dar_de_baja(producto_id: int, _: Admin, uow: ProductosUoW) -> None:
    """Baja lógica: asigna deleted_at y deja el producto no disponible."""
    service.dar_de_baja(uow, producto_id)


@router.post("/{producto_id}/imagen", response_model=ProductoDetalle, responses=ERRORES)  # type: ignore
def subir_imagen(producto_id: int, _: Admin, uow: ProductosUoW, file: Annotated[UploadFile, File()]) -> ProductoDetalle:
    """Sube la imagen: valida el tipo real y hasta 2 MB, la renombra con UUID y guarda solo la URL."""
    # Se lee un byte de más para detectar archivos que superan el límite sin cargarlos enteros.
    contenido = file.file.read(MAX_IMAGEN_BYTES + 1)
    return service.subir_imagen(uow, producto_id, contenido)


@router.get("/{producto_id}/ingredientes", response_model=list[RecetaItem], responses=ERRORES)  # type: ignore
def obtener_receta(producto_id: int, usuario: Visitante, uow: ProductosUoW) -> list[RecetaItem]:
    """Receta de venta del producto. Pública."""
    return service.obtener_receta(uow, producto_id, _es_staff(usuario))


@router.put("/{producto_id}/ingredientes", response_model=list[RecetaItem], responses=ERRORES)  # type: ignore
def reemplazar_receta(producto_id: int, body: RecetaUpdate, _: Admin, uow: ProductosUoW) -> list[RecetaItem]:
    """Reemplaza la receta completa del producto."""
    return service.reemplazar_receta(uow, producto_id, body)


@router.patch("/{producto_id}/reactivar", response_model=ProductoDetalle, responses=ERRORES)  # type: ignore
def reactivar(producto_id: int, _: Admin, uow: ProductosUoW) -> ProductoDetalle:
    """Deshace la baja lógica (limpia deleted_at). El producto queda no disponible."""
    return service.reactivar(uow, producto_id)
