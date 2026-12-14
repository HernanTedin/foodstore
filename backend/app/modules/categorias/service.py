"""Lógica de categorías. Lanza excepciones de dominio; no hace commit()."""

from app.core.errors import ConflictError, NotFoundError, ValidationError
from app.core.schemas import PageParams, Paginated
from app.modules.categorias.models import Categoria
from app.modules.categorias.schemas import (
    CategoriaCreate,
    CategoriaNode,
    CategoriaRead,
    CategoriaUpdate,
)
from app.modules.categorias.uow import CategoriasUnitOfWork


def _to_read(uow: CategoriasUnitOfWork, c: Categoria) -> CategoriaRead:
    padre = uow.categorias.get_by_id(c.parent_id) if c.parent_id else None
    return CategoriaRead(
        id=c.id or 0,
        parent_id=c.parent_id,
        parent_nombre=padre.nombre if padre else None,
        nombre=c.nombre,
        descripcion=c.descripcion,
        created_at=c.created_at,
        deleted_at=c.deleted_at,
    )


def _get_or_404(uow: CategoriasUnitOfWork, categoria_id: int) -> Categoria:
    categoria = uow.categorias.get_by_id(categoria_id)
    if categoria is None:
        raise NotFoundError("Categoría no encontrada", code="CATEGORIA_NO_ENCONTRADA")
    return categoria


def _validar_padre(uow: CategoriasUnitOfWork, parent_id: int | None, categoria_id: int | None = None) -> None:
    """El padre tiene que existir, estar activo y no crear un ciclo en el árbol."""
    if parent_id is None:
        return
    padre = uow.categorias.get_by_id(parent_id)
    if padre is None or padre.deleted_at is not None:
        raise ValidationError(
            "La categoría padre no existe o está dada de baja",
            code="PADRE_INVALIDO",
            field="parent_id",
        )
    if categoria_id is not None and (
        parent_id == categoria_id or parent_id in uow.categorias.ids_descendientes(categoria_id)
    ):
        raise ValidationError(
            "Una categoría no puede colgar de sí misma ni de una de sus subcategorías",
            code="CICLO_EN_ARBOL",
            field="parent_id",
        )


def arbol(uow: CategoriasUnitOfWork) -> list[CategoriaNode]:
    """Árbol de categorías activas: cada una con sus hijas adentro."""
    with uow:
        activas = uow.categorias.activas()
        nodos = {
            c.id: CategoriaNode(id=c.id or 0, nombre=c.nombre, descripcion=c.descripcion, hijos=[]) for c in activas
        }
        raices: list[CategoriaNode] = []
        for c in activas:
            nodo = nodos[c.id]
            if c.parent_id in nodos:
                nodos[c.parent_id].hijos.append(nodo)
            else:
                raices.append(nodo)
        return raices


def listar(
    uow: CategoriasUnitOfWork,
    params: PageParams,
    search: str | None,
    incluir_inactivos: bool,
    solo_inactivos: bool,
) -> Paginated[CategoriaRead]:
    with uow:
        filtros = uow.categorias.filtros(search, solo_inactivos)
        incluir = incluir_inactivos or solo_inactivos
        total = uow.categorias.count(filtros, incluir)
        categorias = uow.categorias.list(filtros, params, incluir, order_by=[Categoria.id])
        return Paginated.build([_to_read(uow, c) for c in categorias], total, params)


def crear(uow: CategoriasUnitOfWork, datos: CategoriaCreate) -> CategoriaRead:
    with uow:
        _validar_padre(uow, datos.parent_id)
        categoria = uow.categorias.create(
            Categoria(
                nombre=datos.nombre.strip(),
                descripcion=datos.descripcion,
                parent_id=datos.parent_id,
            )
        )
        return _to_read(uow, categoria)


def actualizar(uow: CategoriasUnitOfWork, categoria_id: int, datos: CategoriaUpdate) -> CategoriaRead:
    with uow:
        categoria = _get_or_404(uow, categoria_id)
        _validar_padre(uow, datos.parent_id, categoria_id)
        uow.categorias.update(
            categoria,
            {
                "nombre": datos.nombre.strip(),
                "descripcion": datos.descripcion,
                "parent_id": datos.parent_id,
            },
        )
        return _to_read(uow, categoria)


def dar_de_baja(uow: CategoriasUnitOfWork, categoria_id: int) -> None:
    with uow:
        categoria = _get_or_404(uow, categoria_id)
        if categoria.deleted_at is not None:
            raise ConflictError("La categoría ya está dada de baja", code="YA_DADA_DE_BAJA")
        if uow.categorias.contar_hijas_activas(categoria_id) > 0:
            raise ConflictError(
                "No se puede dar de baja: tiene subcategorías activas",
                code="CATEGORIA_CON_HIJAS",
            )
        if uow.categorias.contar_productos_activos(categoria_id) > 0:
            raise ConflictError(
                "No se puede dar de baja: tiene productos activos",
                code="CATEGORIA_CON_PRODUCTOS",
            )
        uow.categorias.soft_delete(categoria)


def reactivar(uow: CategoriasUnitOfWork, categoria_id: int) -> CategoriaRead:
    """Deshace la baja lógica (limpia deleted_at). Su categoría padre tiene que estar activa."""
    with uow:
        categoria = _get_or_404(uow, categoria_id)
        if categoria.deleted_at is None:
            raise ConflictError("La categoría ya está activa", code="YA_ACTIVA")
        if categoria.parent_id is not None:
            padre = uow.categorias.get_by_id(categoria.parent_id)
            if padre is None or padre.deleted_at is not None:
                raise ConflictError("Primero reactivá la categoría padre", code="PADRE_INACTIVO")
        uow.categorias.restore(categoria)
        return _to_read(uow, categoria)
