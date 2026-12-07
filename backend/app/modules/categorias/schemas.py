from datetime import datetime

from pydantic import BaseModel, Field


class CategoriaCreate(BaseModel):
    nombre: str = Field(min_length=1, max_length=100)
    descripcion: str | None = None
    parent_id: int | None = None  # None = categoría raíz


class CategoriaUpdate(CategoriaCreate):
    """Mismos datos que al crear."""


class CategoriaRead(BaseModel):
    """Una categoría suelta (para el ABM del administrador)."""

    id: int
    parent_id: int | None
    parent_nombre: str | None
    nombre: str
    descripcion: str | None
    created_at: datetime
    deleted_at: datetime | None


class CategoriaNode(BaseModel):
    """Una categoría con sus hijas adentro (para el árbol público)."""

    id: int
    nombre: str
    descripcion: str | None
    hijos: list["CategoriaNode"] = []
