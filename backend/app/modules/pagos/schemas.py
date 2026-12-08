from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field


class PagoCreate(BaseModel):
    # Tiene que coincidir con el total del pedido.
    monto: Decimal = Field(gt=0, max_digits=10, decimal_places=2)


class PagoRead(BaseModel):
    id: int
    pedido_id: int
    forma_pago_codigo: str
    monto: Decimal
    mp_status: str
    created_at: datetime


class FormaPagoRead(BaseModel):
    codigo: str
    nombre: str
