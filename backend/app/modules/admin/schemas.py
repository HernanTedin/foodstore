from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel

from app.modules.productos.stock_schemas import InventarioItem, LotePorVencer


class Resumen(BaseModel):
    """Lo que el administrador ve al entrar: cómo viene el día."""

    fecha: date
    ingresos_hoy: Decimal
    pedidos_hoy: int
    pagos_hoy: int
    ticket_promedio: Decimal
    # Todos los pedidos según su estado actual (los pendientes y en curso son el trabajo por hacer).
    pedidos_por_estado: dict[str, int]
    productos_bajo_minimo: int
    insumos_bajo_minimo: int
    # Pagos agrupados por estado (vocabulario de MercadoPago: approved, pending, ...).
    pagos_por_estado: dict[str, int]


class PuntoVentas(BaseModel):
    fecha: date
    ingresos: Decimal
    pagos: int


class TopProducto(BaseModel):
    producto_id: int
    nombre: str
    unidades: int
    importe: Decimal


class StockBajo(BaseModel):
    productos: list[InventarioItem]
    insumos: list[InventarioItem]
    por_vencer: list[LotePorVencer]


class MermaPorMotivo(BaseModel):
    motivo: str
    movimientos: int
    # Cantidades sumadas por libro (cada insumo en su propia unidad).
    cantidad_productos: Decimal
    cantidad_insumos: Decimal


class PedidoEnCola(BaseModel):
    id: int
    estado: str
    es_retiro: bool
    unidades: int
    created_at: datetime


class PanelPedidos(BaseModel):
    """Lo que necesita el gestor de pedidos: cuántos hay en cada estado y qué hay que preparar."""

    pedidos_por_estado: dict[str, int]
    # Pagados y en cocina, del más viejo al más nuevo (primero lo que más espera).
    cola_preparacion: list[PedidoEnCola]
