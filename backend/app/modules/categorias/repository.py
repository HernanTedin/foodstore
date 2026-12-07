from sqlalchemy import ColumnElement, text
from sqlmodel import col, func, select

from app.core.repository import BaseRepository
from app.modules.categorias.models import Categoria
from app.modules.productos.models import Producto, ProductoCategoria


class CategoriaRepository(BaseRepository[Categoria]):
    model = Categoria

    def activas(self) -> list[Categoria]:
        """Todas las categorías activas, ordenadas por nombre (se arma el árbol en el service)."""
        return list(self.list(order_by=[Categoria.nombre]))

    def filtros(self, search: str | None, solo_inactivos: bool = False) -> list[ColumnElement[bool]]:
        condiciones: list[ColumnElement[bool]] = []
        if search and search.strip():
            condiciones.append(col(Categoria.nombre).ilike(f"%{search.strip()}%"))
        if solo_inactivos:
            condiciones.append(col(Categoria.deleted_at).is_not(None))
        return condiciones

    def ids_descendientes(self, categoria_id: int) -> set[int]:
        """Ids de todas las categorías que cuelgan de esta, a cualquier nivel (CTE recursiva)."""
        consulta = text("""
            WITH RECURSIVE sub AS (
                SELECT id FROM categoria WHERE parent_id = :id
                UNION
                SELECT c.id FROM categoria c JOIN sub s ON c.parent_id = s.id
            )
            SELECT id FROM sub
            """)
        filas = self.session.execute(consulta, {"id": categoria_id}).scalars().all()
        return set(filas)

    def contar_hijas_activas(self, categoria_id: int) -> int:
        stmt = (
            select(func.count())
            .select_from(Categoria)
            .where(Categoria.parent_id == categoria_id, col(Categoria.deleted_at).is_(None))
        )
        return self.session.exec(stmt).one()

    def contar_productos_activos(self, categoria_id: int) -> int:
        stmt = (
            select(func.count())
            .select_from(ProductoCategoria)
            .join(Producto, Producto.id == ProductoCategoria.producto_id)  # type: ignore
            .where(ProductoCategoria.cat_id == categoria_id, col(Producto.deleted_at).is_(None))
        )
        return self.session.exec(stmt).one()
