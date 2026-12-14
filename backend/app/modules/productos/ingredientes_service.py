"""Lógica de ingredientes. Lanza excepciones de dominio; no hace commit()."""

from app.core.errors import ConflictError, NotFoundError
from app.core.schemas import PageParams, Paginated
from app.modules.productos.ingredientes_schemas import (
    IngredienteCreate,
    IngredienteRead,
    IngredienteUpdate,
)
from app.modules.productos.models import Ingrediente
from app.modules.productos.uow import ProductosUnitOfWork


def to_read(i: Ingrediente) -> IngredienteRead:
    return IngredienteRead(
        id=i.id or 0,
        nombre=i.nombre,
        es_alergeno=i.es_alergeno,
        es_elaborado=i.es_elaborado,
        stock_minimo=i.stock_minimo,
        deleted_at=i.deleted_at.isoformat() if i.deleted_at else None,
    )


def _get_or_404(uow: ProductosUnitOfWork, ingrediente_id: int) -> Ingrediente:
    ingrediente = uow.ingredientes.get_by_id(ingrediente_id)
    if ingrediente is None:
        raise NotFoundError("Ingrediente no encontrado", code="INGREDIENTE_NO_ENCONTRADO")
    return ingrediente


def _validar_nombre_libre(uow: ProductosUnitOfWork, nombre: str, ingrediente_id: int | None = None) -> None:
    existente = uow.ingredientes.get_by_nombre(nombre)
    if existente is not None and existente.id != ingrediente_id:
        raise ConflictError("Ya existe un ingrediente con ese nombre", code="NOMBRE_DUPLICADO", field="nombre")


def listar(
    uow: ProductosUnitOfWork,
    params: PageParams,
    search: str | None,
    es_alergeno: bool | None,
    incluir_inactivos: bool,
    solo_inactivos: bool,
) -> Paginated[IngredienteRead]:
    with uow:
        filtros = uow.ingredientes.filtros(search, es_alergeno, solo_inactivos)
        incluir = incluir_inactivos or solo_inactivos
        total = uow.ingredientes.count(filtros, incluir)
        items = uow.ingredientes.list(filtros, params, incluir, order_by=[Ingrediente.nombre])
        return Paginated.build([to_read(i) for i in items], total, params)


def obtener(uow: ProductosUnitOfWork, ingrediente_id: int) -> IngredienteRead:
    with uow:
        return to_read(_get_or_404(uow, ingrediente_id))


def crear(uow: ProductosUnitOfWork, datos: IngredienteCreate) -> IngredienteRead:
    with uow:
        nombre = datos.nombre.strip()
        _validar_nombre_libre(uow, nombre)
        ingrediente = uow.ingredientes.create(
            Ingrediente(
                nombre=nombre,
                es_alergeno=datos.es_alergeno,
                es_elaborado=datos.es_elaborado,
                stock_minimo=datos.stock_minimo,
            )
        )
        return to_read(ingrediente)


def actualizar(uow: ProductosUnitOfWork, ingrediente_id: int, datos: IngredienteUpdate) -> IngredienteRead:
    with uow:
        ingrediente = _get_or_404(uow, ingrediente_id)
        nombre = datos.nombre.strip()
        _validar_nombre_libre(uow, nombre, ingrediente_id)
        uow.ingredientes.update(
            ingrediente,
            {
                "nombre": nombre,
                "es_alergeno": datos.es_alergeno,
                "es_elaborado": datos.es_elaborado,
                "stock_minimo": datos.stock_minimo,
            },
        )
        return to_read(ingrediente)


def dar_de_baja(uow: ProductosUnitOfWork, ingrediente_id: int) -> None:
    with uow:
        ingrediente = _get_or_404(uow, ingrediente_id)
        if ingrediente.deleted_at is not None:
            raise ConflictError("El ingrediente ya está dado de baja", code="YA_DADO_DE_BAJA")
        uow.ingredientes.soft_delete(ingrediente)


def reactivar(uow: ProductosUnitOfWork, ingrediente_id: int) -> IngredienteRead:
    with uow:
        ingrediente = _get_or_404(uow, ingrediente_id)
        if ingrediente.deleted_at is None:
            raise ConflictError("El ingrediente ya está activo", code="YA_ACTIVO")
        uow.ingredientes.restore(ingrediente)
        return to_read(ingrediente)
