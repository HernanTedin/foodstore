from sqlmodel import select

from app.core.repository import BaseRepository
from app.modules.pagos.models import FormaPago, Pago


class FormaPagoRepository(BaseRepository[FormaPago]):
    model = FormaPago


class PagoRepository(BaseRepository[Pago]):
    model = Pago

    def de_pedido(self, pedido_id: int) -> Pago | None:
        return self.session.exec(select(Pago).where(Pago.pedido_id == pedido_id)).first()

    def por_clave(self, idempotency_key: str) -> Pago | None:
        return self.session.exec(select(Pago).where(Pago.idempotency_key == idempotency_key)).first()
