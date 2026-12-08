from datetime import date

from sqlmodel import select

from app.core.repository import BaseRepository
from app.modules.config.models import (
    ConfiguracionLocal,
    DiaBloqueado,
    HorarioOperativo,
    ZonaCobertura,
)


class LocalRepository(BaseRepository[ConfiguracionLocal]):
    model = ConfiguracionLocal

    def obtener(self) -> ConfiguracionLocal | None:
        """Es un registro único: tomamos el primero."""
        return self.session.exec(select(ConfiguracionLocal)).first()


class HorarioRepository(BaseRepository[HorarioOperativo]):
    model = HorarioOperativo

    def todos(self) -> list[HorarioOperativo]:
        return list(
            self.list(order_by=[HorarioOperativo.dia_semana, HorarioOperativo.hora_apertura])  # type: ignore
        )

    def reemplazar(self, franjas: list[HorarioOperativo]) -> list[HorarioOperativo]:
        """Borra las franjas actuales y carga las nuevas (se guardan todas juntas)."""
        for actual in self.todos():
            self.hard_delete(actual)
        for franja in franjas:
            self.create(franja)
        return self.todos()


class DiaBloqueadoRepository(BaseRepository[DiaBloqueado]):
    model = DiaBloqueado

    def todos(self) -> list[DiaBloqueado]:
        return list(self.list(order_by=[DiaBloqueado.fecha]))  # type: ignore

    def desde(self, fecha: date) -> list[DiaBloqueado]:
        return [d for d in self.todos() if d.fecha.date() >= fecha]


class ZonaRepository(BaseRepository[ZonaCobertura]):
    model = ZonaCobertura

    def todas(self) -> list[ZonaCobertura]:
        return list(self.list(order_by=[ZonaCobertura.id]))  # type: ignore

    def activas(self) -> list[ZonaCobertura]:
        return list(self.list([ZonaCobertura.activo.is_(True)], order_by=[ZonaCobertura.id]))  # type: ignore
