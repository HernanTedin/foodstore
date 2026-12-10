from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, Field, model_validator


class OrdenCreate(BaseModel):
    """Produce un producto O un ingrediente elaborado: exactamente uno de los dos."""

    producto_id: int | None = None
    ingrediente_id: int | None = None
    cantidad_a_producir: Decimal = Field(gt=0, max_digits=12, decimal_places=3)

    @model_validator(mode="after")
    def exactamente_uno(self) -> "OrdenCreate":
        if (self.producto_id is None) == (self.ingrediente_id is None):
            raise ValueError("Indicá producto_id o ingrediente_id (uno solo)")
        return self


class Completar(BaseModel):
    # Opcional, solo para productos: el resultado entra como un lote nuevo.
    codigo_lote: str | None = Field(default=None, max_length=50)
    fecha_vencimiento: date | None = None


class Cancelar(BaseModel):
    motivo: str = Field(min_length=3, max_length=200)


class InsumoOrden(BaseModel):
    ingrediente_id: int
    nombre: str
    cantidad: Decimal


class OrdenRead(BaseModel):
    id: int
    producto_id: int | None
    ingrediente_id: int | None
    nombre: str
    es_producto: bool
    cantidad_a_producir: Decimal
    estado: str
    motivo_cancelacion: str | None
    created_at: datetime
    updated_at: datetime
    # Lo que la orden reservó al planificarse (explosión de la receta × cantidad).
    insumos: list[InsumoOrden]
