from app.modules.produccion.repository import OrdenRepository
from app.modules.productos.uow import ProductosUnitOfWork


class ProduccionUnitOfWork(ProductosUnitOfWork):
    """Productos, insumos, recetas y ambos libros de stock, más las órdenes."""

    ordenes: OrdenRepository

    def _init_repositories(self) -> None:
        super()._init_repositories()
        self.ordenes = OrdenRepository(self.session)
