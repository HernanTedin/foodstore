from pydantic import BaseModel, Field


class IngredienteCreate(BaseModel):
    nombre: str = Field(min_length=1, max_length=100)
    es_alergeno: bool = False
    es_elaborado: bool = False
    stock_minimo: int = Field(default=0, ge=0)


class IngredienteUpdate(IngredienteCreate):
    """Mismos datos que al crear."""


class IngredienteRead(BaseModel):
    id: int
    nombre: str
    es_alergeno: bool
    es_elaborado: bool
    stock_minimo: int
    deleted_at: str | None
