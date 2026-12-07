from app.core.uow import UnitOfWork
from app.modules.categorias.repository import CategoriaRepository
from app.modules.productos.repository import IngredienteRepository, ProductoRepository


class ProductosUnitOfWork(UnitOfWork):
    productos: ProductoRepository
    ingredientes: IngredienteRepository
    categorias: CategoriaRepository

    def _init_repositories(self) -> None:
        self.productos = ProductoRepository(self.session)
        self.ingredientes = IngredienteRepository(self.session)
        self.categorias = CategoriaRepository(self.session)
