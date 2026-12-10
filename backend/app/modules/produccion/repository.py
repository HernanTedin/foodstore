from sqlmodel import col

from app.core.repository import BaseRepository
from app.core.schemas import PageParams
from app.modules.produccion.models import EstadoOrdenEnum, OrdenProduccion


class OrdenRepository(BaseRepository[OrdenProduccion]):
    model = OrdenProduccion

    def listar(self, params: PageParams, estado: EstadoOrdenEnum | None) -> tuple[list[OrdenProduccion], int]:
        filtros = [OrdenProduccion.estado == estado] if estado else []
        items = self.list(filtros, params, order_by=[col(OrdenProduccion.created_at).desc(), col(OrdenProduccion.id).desc()])  # type: ignore
        return list(items), self.count(filtros)  # type: ignore
