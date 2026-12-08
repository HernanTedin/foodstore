from datetime import date, datetime, time, timedelta
from typing import Any

from sqlalchemy import func
from sqlmodel import col, select

from app.core.repository import AppendOnlyRepository, BaseRepository
from app.core.schemas import PageParams
from app.modules.pedidos.models import (
    DetallePedido,
    DetallePedidoExclusion,
    HistorialEstadoPedido,
    Pedido,
)
from app.modules.productos.models import Ingrediente


class PedidoRepository(BaseRepository[Pedido]):
    model = Pedido

    def por_referencia(self, external_reference: str) -> Pedido | None:
        return self.session.exec(select(Pedido).where(Pedido.external_reference == external_reference)).first()

    def listar(
        self,
        params: PageParams,
        usuario_id: int | None = None,
        estado: str | None = None,
        desde: date | None = None,
        hasta: date | None = None,
    ) -> tuple[list[Pedido], int]:
        """Pedidos paginados, los más nuevos primero. usuario_id = None trae los de todos."""
        filtros: list[Any] = []
        if usuario_id is not None:
            filtros.append(Pedido.usuario_id == usuario_id)
        if estado:
            filtros.append(Pedido.estado_codigo == estado)
        if desde:
            filtros.append(Pedido.created_at >= datetime.combine(desde, time(0)))
        if hasta:
            # "hasta" incluye el día completo.
            filtros.append(Pedido.created_at < datetime.combine(hasta + timedelta(days=1), time(0)))
        items = self.list(filtros, params, order_by=[col(Pedido.created_at).desc(), col(Pedido.id).desc()])
        return list(items), self.count(filtros)

    def cantidad_de_unidades(self, pedido_ids: list[int]) -> dict[int, int]:
        """Unidades totales por pedido, en una sola consulta."""
        if not pedido_ids:
            return {}
        stmt = (
            select(DetallePedido.pedido_id, func.sum(DetallePedido.cantidad))
            .where(col(DetallePedido.pedido_id).in_(pedido_ids))
            .group_by(DetallePedido.pedido_id)
        )
        return {pid: int(total) for pid, total in self.session.exec(stmt).all()}

    def detalles_de(self, pedido_id: int) -> list[DetallePedido]:
        stmt = select(DetallePedido).where(DetallePedido.pedido_id == pedido_id).order_by(col(DetallePedido.id))
        return list(self.session.exec(stmt).all())

    def exclusiones_de(self, detalle_ids: list[int]) -> dict[int, list[tuple[int, str]]]:
        """Ingredientes quitados por línea: {detalle_id: [(ingrediente_id, nombre)]}."""
        if not detalle_ids:
            return {}
        stmt = (
            select(DetallePedidoExclusion.detalle_pedido_id, Ingrediente.id, Ingrediente.nombre)
            .join(Ingrediente, Ingrediente.id == DetallePedidoExclusion.ingrediente_id)  # type: ignore
            .where(col(DetallePedidoExclusion.detalle_pedido_id).in_(detalle_ids))
            .order_by(Ingrediente.nombre)
        )
        resultado: dict[int, list[tuple[int, str]]] = {}
        for detalle_id, ing_id, nombre in self.session.exec(stmt).all():
            resultado.setdefault(detalle_id, []).append((ing_id, nombre))
        return resultado

    def crear_detalle(self, detalle: DetallePedido, ingrediente_ids: list[int]) -> DetallePedido:
        self.session.add(detalle)
        self.session.flush()
        for ing_id in ingrediente_ids:
            self.session.add(DetallePedidoExclusion(detalle_pedido_id=detalle.id, ingrediente_id=ing_id))  # type: ignore
        self.session.flush()
        return detalle


class HistorialRepository(AppendOnlyRepository[HistorialEstadoPedido]):
    """Solo agrega y lee: el historial nunca se modifica (RN-03)."""

    model = HistorialEstadoPedido

    def de_pedido(self, pedido_id: int) -> list[HistorialEstadoPedido]:
        stmt = (
            select(HistorialEstadoPedido)
            .where(HistorialEstadoPedido.pedido_id == pedido_id)
            .order_by(col(HistorialEstadoPedido.created_at), col(HistorialEstadoPedido.id))
        )
        return list(self.session.exec(stmt).all())
