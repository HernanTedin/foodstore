"""Lógica de productos. Lanza excepciones de dominio; no hace commit()."""

from datetime import UTC, datetime
from decimal import Decimal

from app.core.errors import ConflictError, NotFoundError, ValidationError
from app.core.schemas import PageParams, Paginated
from app.core.storage import (
    MAX_IMAGEN_BYTES,
    borrar_imagen,
    detectar_extension,
    guardar_imagen_producto,
)
from app.modules.productos.models import Producto
from app.modules.productos.schemas import (
    CategoriaResumen,
    ProductoCreate,
    ProductoDetalle,
    ProductoRead,
    ProductoUpdate,
    RecetaItem,
    RecetaUpdate,
)
from app.modules.productos.stock_repository import SIGNO_DISPONIBLE
from app.modules.productos.uow import ProductosUnitOfWork


def _to_read(p: Producto, categorias: list[tuple[int, str, bool]], stock_disponible: Decimal = Decimal("0")) -> ProductoRead:
    return ProductoRead(
        id=p.id or 0,
        nombre=p.nombre,
        descripcion=p.descripcion,
        imagen_url=p.imagen_url,
        precio_base=p.precio_base,
        disponible=p.disponible,
        stock_minimo=p.stock_minimo,
        categorias=[CategoriaResumen(id=i, nombre=n, es_principal=e) for i, n, e in categorias],
        stock_disponible=stock_disponible,
        created_at=p.created_at,
        deleted_at=p.deleted_at,
    )


def _receta_items(uow: ProductosUnitOfWork, producto_id: int) -> list[RecetaItem]:
    return [
        RecetaItem(
            ingrediente_id=ing.id or 0,
            nombre=ing.nombre,
            es_alergeno=ing.es_alergeno,
            cantidad_requerida=pi.cantidad_requerida,
            unidad_medida=pi.unidad_medida,
            es_removible=pi.es_removible,
        )
        for pi, ing in uow.productos.receta_de(producto_id)
    ]


def _detalle(uow: ProductosUnitOfWork, p: Producto) -> ProductoDetalle:
    base = _to_read(
        p,
        uow.productos.categorias_por_producto([p.id or 0]).get(p.id or 0, []),
        uow.movimientos.stock(p.id or 0, SIGNO_DISPONIBLE),
    )
    receta = _receta_items(uow, p.id or 0)
    alergenos = sorted({r.nombre for r in receta if r.es_alergeno})
    return ProductoDetalle(**base.model_dump(), receta=receta, alergenos=alergenos)


def _get_or_404(uow: ProductosUnitOfWork, producto_id: int, es_staff: bool = True) -> Producto:
    producto = uow.productos.get_by_id(producto_id)
    if producto is None or (producto.deleted_at is not None and not es_staff):
        raise NotFoundError("Producto no encontrado", code="PRODUCTO_NO_ENCONTRADO")
    return producto


def _exigir_activo(producto: Producto) -> None:
    if producto.deleted_at is not None:
        raise ConflictError("El producto está dado de baja", code="PRODUCTO_DADO_DE_BAJA")


def _validar_categorias(uow: ProductosUnitOfWork, ids: list[int], principal_id: int | None) -> tuple[list[int], int]:
    """Quita repetidas, comprueba que existan y estén activas, y define la principal."""
    unicas = list(dict.fromkeys(ids))
    for cat_id in unicas:
        categoria = uow.categorias.get_by_id(cat_id)
        if categoria is None or categoria.deleted_at is not None:
            raise ValidationError(
                f"La categoría {cat_id} no existe o está dada de baja",
                code="CATEGORIA_INVALIDA",
                field="categoria_ids",
            )
    principal = principal_id if principal_id is not None else unicas[0]
    if principal not in unicas:
        raise ValidationError(
            "La categoría principal tiene que estar entre las categorías del producto",
            code="PRINCIPAL_INVALIDA",
            field="categoria_principal_id",
        )
    return unicas, principal


def listar(
    uow: ProductosUnitOfWork,
    params: PageParams,
    search: str | None,
    categoria_id: int | None,
    disponible: bool | None,
    incluir_inactivos: bool,
    solo_inactivos: bool,
    es_staff: bool,
) -> Paginated[ProductoRead]:
    # El público nunca ve productos dados de baja.
    if not es_staff:
        incluir_inactivos = solo_inactivos = False
    with uow:
        categoria_ids = None
        if categoria_id is not None:
            # Filtrar por una categoría incluye también sus subcategorías.
            categoria_ids = {categoria_id} | uow.categorias.ids_descendientes(categoria_id)
        filtros = uow.productos.filtros(search, categoria_ids, disponible, solo_inactivos)
        incluir = incluir_inactivos or solo_inactivos
        total = uow.productos.count(filtros, incluir)
        productos = uow.productos.list(filtros, params, incluir, order_by=[Producto.nombre])
        cats = uow.productos.categorias_por_producto([p.id or 0 for p in productos])
        stock = uow.movimientos.stock_de_muchos([p.id or 0 for p in productos])
        items = [_to_read(p, cats.get(p.id or 0, []), stock.get(p.id or 0, (Decimal("0"), Decimal("0")))[1]) for p in productos]
        return Paginated.build(items, total, params)


def obtener(uow: ProductosUnitOfWork, producto_id: int, es_staff: bool) -> ProductoDetalle:
    with uow:
        return _detalle(uow, _get_or_404(uow, producto_id, es_staff))


def crear(uow: ProductosUnitOfWork, datos: ProductoCreate) -> ProductoDetalle:
    with uow:
        ids, principal = _validar_categorias(uow, datos.categoria_ids, datos.categoria_principal_id)
        producto = uow.productos.create(
            Producto(
                nombre=datos.nombre.strip(),
                descripcion=datos.descripcion,
                precio_base=datos.precio_base,
                stock_minimo=datos.stock_minimo,
                disponible=datos.disponible,
            )
        )
        uow.productos.reemplazar_categorias(producto.id or 0, ids, principal)
        return _detalle(uow, producto)


def actualizar(uow: ProductosUnitOfWork, producto_id: int, datos: ProductoUpdate) -> ProductoDetalle:
    with uow:
        producto = _get_or_404(uow, producto_id)
        _exigir_activo(producto)
        ids, principal = _validar_categorias(uow, datos.categoria_ids, datos.categoria_principal_id)
        uow.productos.update(
            producto,
            {
                "nombre": datos.nombre.strip(),
                "descripcion": datos.descripcion,
                "precio_base": datos.precio_base,
                "stock_minimo": datos.stock_minimo,
                "disponible": datos.disponible,
            },
        )
        uow.productos.reemplazar_categorias(producto_id, ids, principal)
        return _detalle(uow, producto)


def cambiar_disponibilidad(uow: ProductosUnitOfWork, producto_id: int, disponible: bool) -> ProductoDetalle:
    with uow:
        producto = _get_or_404(uow, producto_id)
        _exigir_activo(producto)
        uow.productos.update(producto, {"disponible": disponible})
        return _detalle(uow, producto)


def dar_de_baja(uow: ProductosUnitOfWork, producto_id: int) -> None:
    with uow:
        producto = _get_or_404(uow, producto_id)
        _exigir_activo(producto)
        # La baja lógica también lo deja no disponible (así lo pide la consigna).
        uow.productos.update(producto, {"deleted_at": datetime.now(UTC), "disponible": False})


def obtener_receta(uow: ProductosUnitOfWork, producto_id: int, es_staff: bool) -> list[RecetaItem]:
    with uow:
        _get_or_404(uow, producto_id, es_staff)
        return _receta_items(uow, producto_id)


def reemplazar_receta(
    uow: ProductosUnitOfWork, producto_id: int, datos: RecetaUpdate
) -> list[RecetaItem]:
    with uow:
        producto = _get_or_404(uow, producto_id)
        _exigir_activo(producto)
        vistos: set[int] = set()
        for item in datos.items:
            if item.ingrediente_id in vistos:
                raise ValidationError(
                    "Un ingrediente no puede repetirse en la receta",
                    code="INGREDIENTE_REPETIDO",
                    field="items",
                )
            vistos.add(item.ingrediente_id)
            ingrediente = uow.ingredientes.get_by_id(item.ingrediente_id)
            if ingrediente is None or ingrediente.deleted_at is not None:
                raise ValidationError(
                    f"El ingrediente {item.ingrediente_id} no existe o está dado de baja",
                    code="INGREDIENTE_INVALIDO",
                    field="items",
                )
            unidad = item.unidad_medida.strip().upper()
            en_uso = uow.productos.unidad_en_uso(item.ingrediente_id, producto_id)
            if en_uso is not None and en_uso != unidad:
                # RN-10: cada ingrediente se mide siempre en la misma unidad.
                raise ValidationError(
                    f"'{ingrediente.nombre}' ya se usa en otras recetas con la unidad {en_uso}",
                    code="UNIDAD_INCONSISTENTE",
                    field="items",
                )
        uow.productos.reemplazar_receta(
            producto_id,
            [
                (i.ingrediente_id, i.cantidad_requerida, i.unidad_medida.strip().upper(), i.es_removible)
                for i in datos.items
            ],
        )
        return _receta_items(uow, producto_id)


def subir_imagen(uow: ProductosUnitOfWork, producto_id: int, contenido: bytes) -> ProductoDetalle:
    """Valida que sea una imagen real (no solo por el nombre) y de hasta 2 MB."""
    if len(contenido) > MAX_IMAGEN_BYTES:
        raise ValidationError(
            "La imagen no puede pesar más de 2 MB", code="IMAGEN_MUY_GRANDE", field="file"
        )
    extension = detectar_extension(contenido)
    if extension is None:
        raise ValidationError(
            "El archivo tiene que ser una imagen JPG, PNG o WEBP",
            code="IMAGEN_TIPO_INVALIDO",
            field="file",
        )
    with uow:
        producto = _get_or_404(uow, producto_id)
        _exigir_activo(producto)
        anterior = producto.imagen_url
        url = guardar_imagen_producto(contenido, extension)
        uow.productos.update(producto, {"imagen_url": url})
        detalle = _detalle(uow, producto)
    borrar_imagen(anterior)  # solo después de confirmar el cambio
    return detalle


def reactivar(uow: ProductosUnitOfWork, producto_id: int) -> ProductoDetalle:
    """Deshace la baja lógica. Queda NO disponible: se habilita a mano cuando esté listo para vender."""
    with uow:
        producto = _get_or_404(uow, producto_id)
        if producto.deleted_at is None:
            raise ConflictError("El producto ya está activo", code="YA_ACTIVO")
        uow.productos.restore(producto)
        return _detalle(uow, producto)
