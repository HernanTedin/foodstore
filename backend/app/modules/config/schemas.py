from datetime import date, datetime, time
from decimal import Decimal

from pydantic import BaseModel, Field, model_validator


class LocalRead(BaseModel):
    nombre: str
    zona_horaria: str
    direccion_origen: str | None
    lat_origen: float | None
    lng_origen: float | None


class LocalUpdate(BaseModel):
    nombre: str = Field(min_length=1, max_length=120)
    zona_horaria: str = Field(min_length=1, max_length=60, examples=["America/Argentina/Buenos_Aires"])
    direccion_origen: str | None = None
    lat_origen: float | None = Field(default=None, ge=-90, le=90)
    lng_origen: float | None = Field(default=None, ge=-180, le=180)


class Franja(BaseModel):
    """Una franja horaria de un día. dia_semana: 0 = lunes … 6 = domingo."""

    dia_semana: int = Field(ge=0, le=6)
    hora_apertura: time
    hora_cierre: time
    activo: bool = True

    @model_validator(mode="after")
    def cierre_despues_de_apertura(self) -> "Franja":
        if self.hora_cierre <= self.hora_apertura:
            raise ValueError("La hora de cierre debe ser posterior a la de apertura")
        return self


class EstadoLocal(BaseModel):
    abierto: bool
    proxima_apertura: datetime | None
    motivo: str | None = None
    # Datos públicos del local, para mostrar dónde retirar el pedido.
    nombre: str | None = None
    direccion: str | None = None


class DiaBloqueadoCreate(BaseModel):
    fecha: date
    motivo: str | None = Field(default=None, max_length=120)
    todo_el_dia: bool = True
    hora_desde: time | None = None
    hora_hasta: time | None = None

    @model_validator(mode="after")
    def horas_si_es_parcial(self) -> "DiaBloqueadoCreate":
        if not self.todo_el_dia:
            if self.hora_desde is None or self.hora_hasta is None:
                raise ValueError("Un cierre parcial necesita hora_desde y hora_hasta")
            if self.hora_hasta <= self.hora_desde:
                raise ValueError("hora_hasta debe ser posterior a hora_desde")
        return self


class DiaBloqueadoRead(BaseModel):
    id: int
    fecha: date
    motivo: str | None
    todo_el_dia: bool
    hora_desde: time | None
    hora_hasta: time | None


class ZonaBase(BaseModel):
    nombre: str = Field(min_length=1, max_length=120)
    # Lista de puntos [lat, lng]. Mínimo 3 para formar un área.
    poligono: list[list[float]] = Field(min_length=3)
    tarifa_base: Decimal = Field(default=Decimal("0"), ge=0, max_digits=10, decimal_places=2)
    tarifa_por_km: Decimal = Field(default=Decimal("0"), ge=0, max_digits=10, decimal_places=2)
    pedido_minimo: Decimal = Field(default=Decimal("0"), ge=0, max_digits=10, decimal_places=2)

    @model_validator(mode="after")
    def puntos_validos(self) -> "ZonaBase":
        for punto in self.poligono:
            if len(punto) != 2 or not (-90 <= punto[0] <= 90) or not (-180 <= punto[1] <= 180):
                raise ValueError("Cada punto del polígono es [lat, lng] con coordenadas válidas")
        return self


class ZonaCreate(ZonaBase):
    activo: bool = True


class ZonaUpdate(ZonaBase):
    activo: bool = True


class ZonaRead(ZonaBase):
    id: int
    activo: bool


class CotizacionEnvio(BaseModel):
    """Resultado de cotizar el envío de una dirección."""

    cubierta: bool
    zona: str | None = None
    distancia_km: float | None = None
    costo_envio: Decimal | None = None
    pedido_minimo: Decimal | None = None
    # Explica por qué no se puede enviar (sin coordenadas, fuera de zona, etc.).
    motivo: str | None = None
