from app.modules.admin.repository import MetricasRepository
from app.modules.config.repository import LocalRepository
from app.modules.productos.uow import ProductosUnitOfWork


class MetricasUnitOfWork(ProductosUnitOfWork):
    """Solo lectura: inventario (para stock bajo), consultas agregadas y la zona horaria del local."""

    metricas: MetricasRepository
    local: LocalRepository

    def _init_repositories(self) -> None:
        super()._init_repositories()
        self.metricas = MetricasRepository(self.session)
        self.local = LocalRepository(self.session)
