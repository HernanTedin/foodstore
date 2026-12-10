from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field

# RN-07: solo estos se cargan a mano. SALIDA, RESERVA y LIBERACION los genera el sistema.
TipoManual = Literal["ENTRADA", "MERMA", "AJUSTE_POSITIVO", "AJUSTE_NEGATIVO"]
# RN-08: una MERMA exige uno de estos motivos.
MOTIVOS_MERMA = ("VENCIMIENTO", "ROTURA", "CONSUMO_INTERNO", "ERROR_PRODUCCION")


class StockRead(BaseModel):
    stock_real: Decimal
    stock_disponible: Decimal
    stock_minimo: int
    bajo_minimo: bool


class MovimientoManual(BaseModel):
    tipo: TipoManual
    cantidad: Decimal = Field(gt=0, max_digits=12, decimal_places=3)
    motivo: str | None = Field(default=None, max_length=120)
    # Solo productos, en ENTRADA: crea un lote nuevo.
    codigo_lote: str | None = Field(default=None, max_length=50)
    fecha_vencimiento: date | None = None
    # Solo productos: aplicar el movimiento a un lote existente (ajustes y mermas).
    lote_id: int | None = None


class MovimientoRead(BaseModel):
    id: int
    tipo: str
    cantidad: Decimal
    motivo: str | None
    lote_id: int | None = None
    codigo_lote: str | None = None
    pedido_id: int | None = None
    orden_produccion_id: int | None = None
    fecha_registro: datetime


class LoteRead(BaseModel):
    id: int
    codigo_lote: str
    fecha_vencimiento: datetime
    fecha_ingreso: datetime
    cantidad_inicial: Decimal
    stock_real: Decimal
    stock_disponible: Decimal
    vencido: bool


class LotePorVencer(LoteRead):
    producto_id: int
    producto_nombre: str


class InventarioItem(BaseModel):
    """Una fila del inventario: producto o insumo con su stock calculado."""

    id: int
    nombre: str
    stock_minimo: int
    stock_real: Decimal
    stock_disponible: Decimal
    bajo_minimo: bool
    es_elaborado: bool = False


class RecetaElaboradoItem(BaseModel):
    componente_id: int
    nombre: str | None = None
    cantidad_requerida: Decimal = Field(gt=0, max_digits=10, decimal_places=3)
    unidad_medida: str = Field(default="UN", min_length=1, max_length=10)


class RecetaElaboradoUpdate(BaseModel):
    items: list[RecetaElaboradoItem]
