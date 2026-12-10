from app.modules.config.uow import ConfigUnitOfWork
from app.modules.direcciones.repository import DireccionRepository
from app.modules.pagos.repository import FormaPagoRepository, PagoRepository
from app.modules.pedidos.repository import HistorialRepository, PedidoRepository
from app.modules.productos.repository import ProductoRepository
from app.modules.productos.stock_repository import LoteRepository, MovimientoStockRepository


class PedidosUnitOfWork(ConfigUnitOfWork):
    """Crear un pedido toca varias tablas a la vez: todo se confirma o todo se revierte.

    Hereda los repositorios de config (horarios, días, zonas) porque las reglas
    RN-13 y RN-14 se validan dentro de la misma transacción.
    """

    pedidos: PedidoRepository
    historial: HistorialRepository
    productos: ProductoRepository
    direcciones: DireccionRepository
    formas_pago: FormaPagoRepository
    pagos: PagoRepository
    movimientos: MovimientoStockRepository
    lotes: LoteRepository

    def _init_repositories(self) -> None:
        super()._init_repositories()
        self.pedidos = PedidoRepository(self.session)
        self.historial = HistorialRepository(self.session)
        self.productos = ProductoRepository(self.session)
        self.direcciones = DireccionRepository(self.session)
        self.formas_pago = FormaPagoRepository(self.session)
        self.pagos = PagoRepository(self.session)
        self.movimientos = MovimientoStockRepository(self.session)
        self.lotes = LoteRepository(self.session)
