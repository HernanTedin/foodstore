from app.core.uow import UnitOfWork
from app.modules.categorias.repository import CategoriaRepository
from app.modules.productos.repository import IngredienteRepository, ProductoRepository
from app.modules.productos.stock_repository import (
    LoteRepository,
    MovimientoIngredienteRepository,
    MovimientoStockRepository,
    RecetaIngredienteRepository,
)


class ProductosUnitOfWork(UnitOfWork):
    productos: ProductoRepository
    ingredientes: IngredienteRepository
    categorias: CategoriaRepository
    movimientos: MovimientoStockRepository
    movimientos_ing: MovimientoIngredienteRepository
    lotes: LoteRepository
    recetas_ing: RecetaIngredienteRepository

    def _init_repositories(self) -> None:
        self.productos = ProductoRepository(self.session)
        self.ingredientes = IngredienteRepository(self.session)
        self.categorias = CategoriaRepository(self.session)
        self.movimientos = MovimientoStockRepository(self.session)
        self.movimientos_ing = MovimientoIngredienteRepository(self.session)
        self.lotes = LoteRepository(self.session)
        self.recetas_ing = RecetaIngredienteRepository(self.session)
