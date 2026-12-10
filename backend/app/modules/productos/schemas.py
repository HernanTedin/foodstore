from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field


class ProductoBase(BaseModel):
    nombre: str = Field(min_length=1, max_length=200)
    descripcion: str | None = None
    precio_base: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    stock_minimo: int = Field(default=0, ge=0)
    disponible: bool = True
    categoria_ids: list[int] = Field(min_length=1)
    categoria_principal_id: int | None = None  # si no viene, es la primera de la lista


class ProductoCreate(ProductoBase):
    """Datos para crear un producto."""


class ProductoUpdate(ProductoBase):
    """Datos para editar un producto."""


class DisponibilidadUpdate(BaseModel):
    disponible: bool


class CategoriaResumen(BaseModel):
    id: int
    nombre: str
    es_principal: bool


class ProductoRead(BaseModel):
    id: int
    nombre: str
    descripcion: str | None
    imagen_url: str | None
    precio_base: Decimal
    disponible: bool
    stock_minimo: int
    categorias: list[CategoriaResumen]
    # Derivado del libro de movimientos (no se guarda).
    stock_disponible: Decimal = Decimal("0")
    created_at: datetime
    deleted_at: datetime | None


class RecetaItem(BaseModel):
    ingrediente_id: int
    nombre: str
    es_alergeno: bool
    cantidad_requerida: Decimal
    unidad_medida: str
    es_removible: bool


class ProductoDetalle(ProductoRead):
    receta: list[RecetaItem]
    alergenos: list[str]


class RecetaItemInput(BaseModel):
    ingrediente_id: int
    cantidad_requerida: Decimal = Field(gt=0, max_digits=10, decimal_places=3)
    unidad_medida: str = Field(default="UN", min_length=1, max_length=10)
    es_removible: bool = True


class RecetaUpdate(BaseModel):
    """Reemplaza toda la receta del producto por esta lista."""

    items: list[RecetaItemInput]
