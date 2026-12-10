"""Libros de stock (event sourcing, sección 8). Solo se agregan filas: nunca UPDATE ni DELETE.

El stock no se guarda: se calcula sumando los movimientos con su signo.
"""

from collections.abc import Sequence
from datetime import datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import case, func
from sqlmodel import col, select

from app.core.repository import AppendOnlyRepository, BaseRepository
from app.core.schemas import PageParams
from app.modules.productos.models import (
    Lote,
    MovimientoIngrediente,
    MovimientoStock,
    RecetaIngrediente,
    TipoMovimientoEnum as T,
)

# Fórmulas de la sección 8.1: cada tipo suma o resta su cantidad.
SIGNO_REAL: dict[T, int] = {
    T.ENTRADA: 1,
    T.AJUSTE_POSITIVO: 1,
    T.SALIDA: -1,
    T.MERMA: -1,
    T.AJUSTE_NEGATIVO: -1,
}
SIGNO_DISPONIBLE: dict[T, int] = {**SIGNO_REAL, T.RESERVA: -1, T.LIBERACION_RESERVA: 1}


def _suma(modelo: Any, signos: dict[T, int]) -> Any:
    """SUM(cantidad × signo) hecho por la base de datos (CASE por tipo de movimiento)."""
    signo = case(*[(modelo.tipo_movimiento == t, s) for t, s in signos.items()], else_=0)
    return func.coalesce(func.sum(modelo.cantidad * signo), 0)


class MovimientoStockRepository(AppendOnlyRepository[MovimientoStock]):
    """Libro del producto terminado."""

    model = MovimientoStock

    def stock(self, producto_id: int, signos: dict[T, int], lote_id: int | None | bool = False) -> Decimal:
        """lote_id=False: todo el producto. None: solo lo que no tiene lote. Un id: ese lote."""
        stmt = select(_suma(MovimientoStock, signos)).where(MovimientoStock.producto_id == producto_id)
        if lote_id is None:
            stmt = stmt.where(col(MovimientoStock.lote_id).is_(None))
        elif lote_id is not False:
            stmt = stmt.where(MovimientoStock.lote_id == lote_id)
        return Decimal(self.session.exec(stmt).one())

    def stock_de_muchos(self, producto_ids: Sequence[int]) -> dict[int, tuple[Decimal, Decimal]]:
        """{producto_id: (real, disponible)} en una sola consulta (para listados)."""
        if not producto_ids:
            return {}
        stmt = (
            select(
                MovimientoStock.producto_id,
                _suma(MovimientoStock, SIGNO_REAL),
                _suma(MovimientoStock, SIGNO_DISPONIBLE),
            )
            .where(col(MovimientoStock.producto_id).in_(producto_ids))
            .group_by(MovimientoStock.producto_id)
        )
        return {pid: (Decimal(r), Decimal(d)) for pid, r, d in self.session.exec(stmt).all()}

    def disponible_por_lote(self, producto_id: int) -> dict[int | None, Decimal]:
        """Disponible de cada lote del producto (None = stock cargado sin lote)."""
        stmt = (
            select(MovimientoStock.lote_id, _suma(MovimientoStock, SIGNO_DISPONIBLE))
            .where(MovimientoStock.producto_id == producto_id)
            .group_by(MovimientoStock.lote_id)
        )
        return {lote_id: Decimal(d) for lote_id, d in self.session.exec(stmt).all()}

    def real_por_lote(self, producto_id: int) -> dict[int | None, Decimal]:
        stmt = (
            select(MovimientoStock.lote_id, _suma(MovimientoStock, SIGNO_REAL))
            .where(MovimientoStock.producto_id == producto_id)
            .group_by(MovimientoStock.lote_id)
        )
        return {lote_id: Decimal(r) for lote_id, r in self.session.exec(stmt).all()}

    def de_pedido(self, pedido_id: int, tipo: T) -> list[MovimientoStock]:
        stmt = select(MovimientoStock).where(
            MovimientoStock.pedido_id == pedido_id, MovimientoStock.tipo_movimiento == tipo
        )
        return list(self.session.exec(stmt).all())

    def historial(self, producto_id: int, params: PageParams) -> tuple[list[MovimientoStock], int]:
        filtros = [MovimientoStock.producto_id == producto_id]
        items = self.list(filtros, params, order_by=[col(MovimientoStock.fecha_registro).desc(), col(MovimientoStock.id).desc()])  # type: ignore
        return list(items), self.count(filtros)  # type: ignore


class MovimientoIngredienteRepository(AppendOnlyRepository[MovimientoIngrediente]):
    """Libro de insumos."""

    model = MovimientoIngrediente

    def stock(self, ingrediente_id: int, signos: dict[T, int]) -> Decimal:
        stmt = select(_suma(MovimientoIngrediente, signos)).where(
            MovimientoIngrediente.ingrediente_id == ingrediente_id
        )
        return Decimal(self.session.exec(stmt).one())

    def stock_de_muchos(self, ingrediente_ids: Sequence[int]) -> dict[int, tuple[Decimal, Decimal]]:
        if not ingrediente_ids:
            return {}
        stmt = (
            select(
                MovimientoIngrediente.ingrediente_id,
                _suma(MovimientoIngrediente, SIGNO_REAL),
                _suma(MovimientoIngrediente, SIGNO_DISPONIBLE),
            )
            .where(col(MovimientoIngrediente.ingrediente_id).in_(ingrediente_ids))
            .group_by(MovimientoIngrediente.ingrediente_id)
        )
        return {iid: (Decimal(r), Decimal(d)) for iid, r, d in self.session.exec(stmt).all()}

    def de_orden(self, orden_id: int, tipo: T) -> list[MovimientoIngrediente]:
        stmt = select(MovimientoIngrediente).where(
            MovimientoIngrediente.orden_produccion_id == orden_id,
            MovimientoIngrediente.tipo_movimiento == tipo,
        )
        return list(self.session.exec(stmt).all())

    def historial(self, ingrediente_id: int, params: PageParams) -> tuple[list[MovimientoIngrediente], int]:
        filtros = [MovimientoIngrediente.ingrediente_id == ingrediente_id]
        items = self.list(filtros, params, order_by=[col(MovimientoIngrediente.fecha_registro).desc(), col(MovimientoIngrediente.id).desc()])  # type: ignore
        return list(items), self.count(filtros)  # type: ignore


class LoteRepository(BaseRepository[Lote]):
    model = Lote

    def de_producto(self, producto_id: int) -> list[Lote]:
        stmt = select(Lote).where(Lote.producto_id == producto_id).order_by(col(Lote.fecha_vencimiento), col(Lote.id))
        return list(self.session.exec(stmt).all())

    def por_codigo(self, producto_id: int, codigo: str) -> Lote | None:
        stmt = select(Lote).where(Lote.producto_id == producto_id, func.lower(Lote.codigo_lote) == codigo.lower())
        return self.session.exec(stmt).first()

    def que_vencen_antes(self, limite: datetime) -> list[Lote]:
        stmt = select(Lote).where(Lote.fecha_vencimiento <= limite).order_by(col(Lote.fecha_vencimiento))
        return list(self.session.exec(stmt).all())


class RecetaIngredienteRepository(BaseRepository[RecetaIngrediente]):
    """Receta de un ingrediente elaborado (sub-ensamble)."""

    model = RecetaIngrediente

    def de(self, padre_id: int) -> list[RecetaIngrediente]:
        stmt = select(RecetaIngrediente).where(RecetaIngrediente.ingrediente_padre_id == padre_id)
        return list(self.session.exec(stmt).all())

    def reemplazar(self, padre_id: int, items: list[tuple[int, Decimal, str]]) -> None:
        for actual in self.de(padre_id):
            self.session.delete(actual)
        self.session.flush()
        for comp_id, cantidad, unidad in items:
            self.session.add(
                RecetaIngrediente(
                    ingrediente_padre_id=padre_id, componente_id=comp_id, cantidad_requerida=cantidad, unidad_medida=unidad
                )
            )
        self.session.flush()
