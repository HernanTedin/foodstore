"""Métricas del panel (sección 6.8). Todo se calcula en la zona horaria del local."""

from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal

from app.core.errors import ValidationError
from app.modules.admin.repository import hoy_en
from app.modules.admin.schemas import (
    MermaPorMotivo,
    PanelPedidos,
    PedidoEnCola,
    PuntoVentas,
    Resumen,
    StockBajo,
    TopProducto,
)
from app.modules.admin.uow import MetricasUnitOfWork
from app.modules.productos import stock_service

ZONA_POR_DEFECTO = "America/Argentina/Buenos_Aires"
MAX_DIAS = 366


def _zona(uow: MetricasUnitOfWork) -> str:
    local = uow.local.obtener()
    return local.zona_horaria if local else ZONA_POR_DEFECTO


def _rango(uow: MetricasUnitOfWork, desde: date | None, hasta: date | None, dias_por_defecto: int) -> tuple[date, date]:
    """Por defecto, los últimos N días hasta hoy. Valida el orden y el largo del período."""
    hasta = hasta or hoy_en(_zona(uow))
    desde = desde or hasta - timedelta(days=dias_por_defecto - 1)
    if desde > hasta:
        raise ValidationError("'desde' no puede ser posterior a 'hasta'", field="desde")
    if (hasta - desde).days >= MAX_DIAS:
        raise ValidationError("El período no puede superar un año", field="desde")
    return desde, hasta


def resumen(uow: MetricasUnitOfWork) -> Resumen:
    with uow:
        zona = _zona(uow)
        hoy = hoy_en(zona)
        ingresos, pagos = uow.metricas.ingresos_por_dia(zona, hoy, hoy).get(hoy, (Decimal("0"), 0))
        ticket = (ingresos / pagos).quantize(Decimal("0.01"), ROUND_HALF_UP) if pagos else Decimal("0.00")
        productos = list(uow.productos.list())
        ingredientes = list(uow.ingredientes.list())
        bajos_p = stock_service.filas_inventario(productos, uow.movimientos.stock_de_muchos([p.id or 0 for p in productos]), True)
        bajos_i = stock_service.filas_inventario(
            ingredientes, uow.movimientos_ing.stock_de_muchos([i.id or 0 for i in ingredientes]), True
        )
        return Resumen(
            fecha=hoy,
            ingresos_hoy=ingresos,
            pedidos_hoy=uow.metricas.pedidos_del_dia(zona, hoy),
            pagos_hoy=pagos,
            ticket_promedio=ticket,
            pedidos_por_estado=uow.metricas.pedidos_por_estado(),
            productos_bajo_minimo=len(bajos_p),
            insumos_bajo_minimo=len(bajos_i),
            pagos_por_estado=uow.metricas.pagos_por_estado(),
        )


def panel_pedidos(uow: MetricasUnitOfWork) -> PanelPedidos:
    with uow:
        return PanelPedidos(
            pedidos_por_estado=uow.metricas.pedidos_por_estado(),
            cola_preparacion=[
                PedidoEnCola(id=p.id or 0, estado=p.estado_codigo, es_retiro=p.direccion_id is None, unidades=u, created_at=p.created_at)
                for p, u in uow.metricas.cola_preparacion()
            ],
        )


def ventas(uow: MetricasUnitOfWork, desde: date | None, hasta: date | None) -> list[PuntoVentas]:
    """Ingresos por día (pagos aprobados). Los días sin ventas aparecen en 0 para que el gráfico no tenga huecos."""
    with uow:
        desde, hasta = _rango(uow, desde, hasta, 30)
        datos = uow.metricas.ingresos_por_dia(_zona(uow), desde, hasta)
        serie = []
        dia = desde
        while dia <= hasta:
            ingresos, pagos = datos.get(dia, (Decimal("0"), 0))
            serie.append(PuntoVentas(fecha=dia, ingresos=ingresos, pagos=pagos))
            dia += timedelta(days=1)
        return serie


def top_productos(uow: MetricasUnitOfWork, limite: int, desde: date | None, hasta: date | None) -> list[TopProducto]:
    with uow:
        desde, hasta = _rango(uow, desde, hasta, 30)
        return [
            TopProducto(producto_id=pid, nombre=nombre, unidades=u, importe=imp)
            for pid, nombre, u, imp in uow.metricas.top_productos(_zona(uow), desde, hasta, limite)
        ]


def stock_bajo(uow: MetricasUnitOfWork, dias: int) -> StockBajo:
    # Reutiliza las consultas de inventario: cada una abre y cierra su propia transacción de lectura.
    return StockBajo(
        productos=stock_service.inventario_productos(uow, None, True),
        insumos=stock_service.inventario_ingredientes(uow, None, True),
        por_vencer=stock_service.por_vencer(uow, dias),
    )


def mermas(uow: MetricasUnitOfWork, desde: date | None, hasta: date | None) -> list[MermaPorMotivo]:
    with uow:
        desde, hasta = _rango(uow, desde, hasta, 30)
        filas = uow.metricas.mermas(_zona(uow), desde, hasta)
        return sorted(
            (
                MermaPorMotivo(motivo=m, movimientos=int(v[0]), cantidad_productos=Decimal(v[1]), cantidad_insumos=Decimal(v[2]))
                for m, v in filas.items()
            ),
            key=lambda x: -x.movimientos,
        )
