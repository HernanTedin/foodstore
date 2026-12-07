from collections.abc import Sequence
from decimal import Decimal

from sqlalchemy import ColumnElement
from sqlmodel import col, func, select

from app.core.repository import BaseRepository
from app.modules.categorias.models import Categoria
from app.modules.productos.models import (
    Ingrediente,
    Producto,
    ProductoCategoria,
    ProductoIngrediente,
)


class IngredienteRepository(BaseRepository[Ingrediente]):
    model = Ingrediente

    def get_by_nombre(self, nombre: str) -> Ingrediente | None:
        """Busca por nombre sin distinguir mayúsculas, incluso entre los dados de baja."""
        stmt = select(Ingrediente).where(func.lower(Ingrediente.nombre) == nombre.lower())
        return self.session.exec(stmt).first()

    def filtros(
        self,
        search: str | None,
        es_alergeno: bool | None,
        solo_inactivos: bool = False,
    ) -> list[ColumnElement[bool]]:
        condiciones: list[ColumnElement[bool]] = []
        if search and search.strip():
            condiciones.append(col(Ingrediente.nombre).ilike(f"%{search.strip()}%"))
        if es_alergeno is not None:
            condiciones.append(Ingrediente.es_alergeno == es_alergeno)  # type: ignore
        if solo_inactivos:
            condiciones.append(col(Ingrediente.deleted_at).is_not(None))
        return condiciones


class ProductoRepository(BaseRepository[Producto]):
    model = Producto

    def filtros(
        self,
        search: str | None,
        categoria_ids: set[int] | None,
        disponible: bool | None,
        solo_inactivos: bool = False,
    ) -> list[ColumnElement[bool]]:
        condiciones: list[ColumnElement[bool]] = []
        if search and search.strip():
            condiciones.append(col(Producto.nombre).ilike(f"%{search.strip()}%"))
        if categoria_ids is not None:
            condiciones.append(
                col(Producto.id).in_(
                    select(ProductoCategoria.producto_id).where(col(ProductoCategoria.cat_id).in_(categoria_ids))
                )
            )
        if disponible is not None:
            condiciones.append(Producto.disponible == disponible)  # type: ignore
        if solo_inactivos:
            condiciones.append(col(Producto.deleted_at).is_not(None))
        return condiciones

    def categorias_por_producto(self, producto_ids: Sequence[int]) -> dict[int, list[tuple[int, str, bool]]]:
        """Categorías de varios productos en una sola consulta: {producto_id: [(id, nombre, principal)]}."""
        stmt = (
            select(
                ProductoCategoria.producto_id,
                Categoria.id,
                Categoria.nombre,
                ProductoCategoria.es_principal,
            )
            .join(Categoria, Categoria.id == ProductoCategoria.cat_id)  # type: ignore
            .where(col(ProductoCategoria.producto_id).in_(producto_ids))
            .order_by(col(ProductoCategoria.es_principal).desc(), Categoria.nombre)
        )
        resultado: dict[int, list[tuple[int, str, bool]]] = {}
        for producto_id, cat_id, nombre, es_principal in self.session.exec(stmt).all():
            resultado.setdefault(producto_id, []).append((cat_id, nombre, es_principal))  # type: ignore
        return resultado

    def reemplazar_categorias(self, producto_id: int, categoria_ids: list[int], principal_id: int) -> None:
        """Deja al producto con exactamente esas categorías y una sola principal."""
        stmt = select(ProductoCategoria).where(ProductoCategoria.producto_id == producto_id)
        actuales = {pc.cat_id: pc for pc in self.session.exec(stmt).all()}
        for cat_id, relacion in actuales.items():
            if cat_id not in categoria_ids:
                self.session.delete(relacion)
        for cat_id in categoria_ids:
            es_principal = cat_id == principal_id
            relacion = actuales.get(cat_id)
            if relacion is None:
                self.session.add(ProductoCategoria(producto_id=producto_id, cat_id=cat_id, es_principal=es_principal))
            elif relacion.es_principal != es_principal:
                relacion.es_principal = es_principal
                self.session.add(relacion)
        self.session.flush()

    def receta_de(self, producto_id: int) -> list[tuple[ProductoIngrediente, Ingrediente]]:
        stmt = (
            select(ProductoIngrediente, Ingrediente)
            .join(Ingrediente, Ingrediente.id == ProductoIngrediente.ingrediente_id)  # type: ignore
            .where(ProductoIngrediente.producto_id == producto_id)
            .order_by(Ingrediente.nombre)
        )
        return [(pi, ing) for pi, ing in self.session.exec(stmt).all()]

    def unidad_en_uso(self, ingrediente_id: int, excluir_producto_id: int) -> str | None:
        """Unidad con la que otro producto ya usa este ingrediente (RN-10), si existe."""
        stmt = (
            select(ProductoIngrediente.unidad_medida)
            .where(
                ProductoIngrediente.ingrediente_id == ingrediente_id,
                ProductoIngrediente.producto_id != excluir_producto_id,
            )
            .limit(1)
        )
        return self.session.exec(stmt).first()

    def reemplazar_receta(
        self, producto_id: int, items: list[tuple[int, Decimal, str, bool]]
    ) -> None:
        """Deja la receta con exactamente estos ingredientes: (id, cantidad, unidad, removible)."""
        stmt = select(ProductoIngrediente).where(ProductoIngrediente.producto_id == producto_id)
        actuales = {pi.ingrediente_id: pi for pi in self.session.exec(stmt).all()}
        nuevos = {i[0] for i in items}
        for ing_id, relacion in actuales.items():
            if ing_id not in nuevos:
                self.session.delete(relacion)
        for ing_id, cantidad, unidad, removible in items:
            relacion = actuales.get(ing_id)
            if relacion is None:
                self.session.add(
                    ProductoIngrediente(
                        producto_id=producto_id,
                        ingrediente_id=ing_id,
                        cantidad_requerida=cantidad,
                        unidad_medida=unidad,
                        es_removible=removible,
                    )
                )
            else:
                relacion.cantidad_requerida = cantidad
                relacion.unidad_medida = unidad
                relacion.es_removible = removible
                self.session.add(relacion)
        self.session.flush()
