"""Consultas de solo lectura para el panel (CQRS parcial): la base de datos agrega, Python solo arma la respuesta."""

from datetime import date, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import Date, cast, func
from sqlmodel import Session, col, select

from app.modules.pagos.models import Pago
from app.modules.pedidos.models import DetallePedido, Pedido
from app.modules.productos.models import MovimientoIngrediente, MovimientoStock, TipoMovimientoEnum as T

# Un pedido "vendido" es el que ya tiene el pago registrado y no se canceló.
ESTADOS_VENDIDOS = ("CONFIRMADO", "EN_PREPARACION", "EN_CAMINO", "ENTREGADO")


def _dia_local(columna: Any, zona: str) -> Any:
    """La fecha de un timestamp en la zona horaria del local (no en UTC del servidor)."""
    return cast(func.timezone(zona, columna), Date)


class MetricasRepository:
    def __init__(self, session: Session):
        self.session = session

    def ingresos_por_dia(self, zona: str, desde: date, hasta: date) -> dict[date, tuple[Decimal, int]]:
        dia = _dia_local(Pago.created_at, zona)
        stmt = (
            select(dia, func.coalesce(func.sum(Pago.monto), 0), func.count(col(Pago.id)))
            .where(Pago.mp_status == "approved", dia >= desde, dia <= hasta)
            .group_by(dia)
        )
        return {d: (Decimal(total), int(n)) for d, total, n in self.session.exec(stmt).all()}

    def pedidos_del_dia(self, zona: str, dia: date) -> int:
        stmt = select(func.count(col(Pedido.id))).where(_dia_local(Pedido.created_at, zona) == dia)
        return int(self.session.exec(stmt).one())

    def pedidos_por_estado(self) -> dict[str, int]:
        stmt = select(Pedido.estado_codigo, func.count(col(Pedido.id))).group_by(Pedido.estado_codigo)
        return {estado: int(n) for estado, n in self.session.exec(stmt).all()}

    def pagos_por_estado(self) -> dict[str, int]:
        stmt = select(Pago.mp_status, func.count(col(Pago.id))).group_by(Pago.mp_status)
        return {estado: int(n) for estado, n in self.session.exec(stmt).all()}

    def cola_preparacion(self, limite: int = 20) -> list[tuple[Pedido, int]]:
        """Pedidos CONFIRMADO y EN_PREPARACION, los más viejos primero, con sus unidades."""
        unidades = (
            select(DetallePedido.pedido_id, func.sum(DetallePedido.cantidad).label("u"))
            .group_by(DetallePedido.pedido_id)
            .subquery()
        )
        stmt = (
            select(Pedido, func.coalesce(unidades.c.u, 0))
            .join(unidades, unidades.c.pedido_id == Pedido.id, isouter=True)  # type: ignore
            .where(col(Pedido.estado_codigo).in_(("CONFIRMADO", "EN_PREPARACION")))
            .order_by(col(Pedido.created_at), col(Pedido.id))
            .limit(limite)
        )
        return [(p, int(u)) for p, u in self.session.exec(stmt).all()]

    def top_productos(self, zona: str, desde: date, hasta: date, limite: int) -> list[tuple[int, str, int, Decimal]]:
        dia = _dia_local(Pedido.created_at, zona)
        unidades = func.sum(DetallePedido.cantidad)
        stmt = (
            select(
                DetallePedido.producto_id,
                func.max(DetallePedido.nombre_snapshot),
                unidades,
                func.sum(DetallePedido.precio_snapshot * DetallePedido.cantidad),
            )
            .join(Pedido, Pedido.id == DetallePedido.pedido_id)  # type: ignore
            .where(col(Pedido.estado_codigo).in_(ESTADOS_VENDIDOS), dia >= desde, dia <= hasta)
            .group_by(DetallePedido.producto_id)
            .order_by(unidades.desc())
            .limit(limite)
        )
        return [(pid, nombre, int(u), Decimal(imp)) for pid, nombre, u, imp in self.session.exec(stmt).all()]

    def mermas(self, zona: str, desde: date, hasta: date) -> dict[str, list[Decimal | int]]:
        """{motivo: [movimientos, cantidad en productos, cantidad en insumos]}"""
        resultado: dict[str, list[Decimal | int]] = {}
        for indice, modelo in ((1, MovimientoStock), (2, MovimientoIngrediente)):
            dia = _dia_local(modelo.fecha_registro, zona)
            motivo = func.coalesce(modelo.motivo, "SIN_MOTIVO")
            stmt = (
                select(motivo, func.count(col(modelo.id)), func.coalesce(func.sum(modelo.cantidad), 0))
                .where(modelo.tipo_movimiento == T.MERMA, dia >= desde, dia <= hasta)
                .group_by(motivo)
            )
            for m, n, cant in self.session.exec(stmt).all():
                fila = resultado.setdefault(m, [0, Decimal("0"), Decimal("0")])
                fila[0] = int(fila[0]) + int(n)
                fila[indice] = Decimal(cant)
        return resultado


def hoy_en(zona: str) -> date:
    from zoneinfo import ZoneInfo

    return datetime.now(ZoneInfo(zona)).date()
