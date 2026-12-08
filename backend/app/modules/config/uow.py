from app.core.uow import UnitOfWork
from app.modules.config.repository import (
    DiaBloqueadoRepository,
    HorarioRepository,
    LocalRepository,
    ZonaRepository,
)


class ConfigUnitOfWork(UnitOfWork):
    local: LocalRepository
    horarios: HorarioRepository
    dias: DiaBloqueadoRepository
    zonas: ZonaRepository

    def _init_repositories(self) -> None:
        self.local = LocalRepository(self.session)
        self.horarios = HorarioRepository(self.session)
        self.dias = DiaBloqueadoRepository(self.session)
        self.zonas = ZonaRepository(self.session)
