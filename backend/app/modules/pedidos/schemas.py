from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field

from app.modules.config.schemas import CotizacionEnvio, EstadoLocal


class ItemPedido(BaseModel):
    producto_id: int
    cantidad: int = Field(ge=1, le=20)
    # Ingredientes que el cliente pide sacar (solo los removibles de la receta, RN-12).
    exclusiones: list[int] = Field(default_factory=list)


class PedidoCreate(BaseModel):
    items: list[ItemPedido] = Field(min_length=1, max_length=50)
    forma_pago_codigo: str = Field(examples=["EFECTIVO"])
    # null = retiro en el local.
    direccion_id: int | None = None
    notas: str | None = Field(default=None, max_length=500)


class CambioEstado(BaseModel):
    estado: str = Field(examples=["EN_PREPARACION"])


class Cancelacion(BaseModel):
    motivo: str = Field(min_length=3, max_length=300)  # RN-05


class ExclusionRead(BaseModel):
    id: int
    nombre: str


class LineaRead(BaseModel):
    id: int
    producto_id: int
    nombre: str
    precio_unitario: Decimal
    cantidad: int
    subtotal: Decimal
    exclusiones: list[ExclusionRead]


class PagoResumen(BaseModel):
    id: int
    forma_pago_codigo: str
    monto: Decimal
    mp_status: str
    created_at: datetime


class HistorialRead(BaseModel):
    estado_desde: str | None
    estado_hasta: str
    usuario_id: int | None
    motivo: str | None
    created_at: datetime


class ClienteResumen(BaseModel):
    id: int
    nombre: str
    apellido: str
    email: str
    # Para que el local pueda comunicarse (por ejemplo, para pasar los datos de transferencia).
    telefono: str | None = None


class PedidoResumen(BaseModel):
    """Una fila de la lista de pedidos."""

    id: int
    estado: str
    forma_pago_codigo: str
    total: Decimal
    es_retiro: bool
    unidades: int
    created_at: datetime
    cliente: ClienteResumen | None = None


class PedidoRead(BaseModel):
    id: int
    estado: str
    forma_pago_codigo: str
    es_retiro: bool
    direccion: str | None
    subtotal: Decimal
    descuento: Decimal
    costo_envio: Decimal
    total: Decimal
    notas: str | None
    created_at: datetime
    cliente: ClienteResumen
    lineas: list[LineaRead]
    pago: PagoResumen | None
    historial: list[HistorialRead]


class CotizarRequest(BaseModel):
    """Lo mínimo para calcular el total antes de confirmar."""

    items: list[ItemPedido] = Field(min_length=1, max_length=50)
    direccion_id: int | None = None


class CotizacionPedido(BaseModel):
    subtotal: Decimal
    # null = retiro en el local (no hay envío que calcular).
    envio: CotizacionEnvio | None
    local: EstadoLocal
