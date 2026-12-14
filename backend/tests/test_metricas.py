"""Métricas del panel (sección 6.8)."""

from collections.abc import Callable
from decimal import Decimal

from fastapi.testclient import TestClient

from tests.helpers import API, clave, pedido


def test_resumen_ventas_y_top(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    antes = admin.get(f"{API}/admin/metrics/resumen").json()
    prod = crear_producto(precio="4000.00")
    p = cliente.post(f"{API}/pedidos", json=pedido(prod["id"], 3), headers=clave()).json()
    admin.post(f"{API}/pagos/{p['id']}", json={"monto": p["total"]}, headers=clave())

    r = admin.get(f"{API}/admin/metrics/resumen").json()
    assert Decimal(r["ingresos_hoy"]) - Decimal(antes["ingresos_hoy"]) == Decimal("12000.00")
    assert r["pagos_hoy"] == antes["pagos_hoy"] + 1
    assert Decimal(r["ticket_promedio"]) == (Decimal(r["ingresos_hoy"]) / r["pagos_hoy"]).quantize(Decimal("0.01"))

    ventas = admin.get(f"{API}/admin/metrics/ventas").json()
    assert len(ventas) == 30 and Decimal(ventas[-1]["ingresos"]) == Decimal(r["ingresos_hoy"])

    top = admin.get(f"{API}/admin/metrics/top-productos", params={"limit": 50}).json()
    assert any(t["producto_id"] == prod["id"] and t["unidades"] == 3 for t in top)


def test_rango_invertido_422(admin: TestClient) -> None:
    assert admin.get(f"{API}/admin/metrics/ventas", params={"desde": "2026-12-10", "hasta": "2026-12-01"}).status_code == 422


def test_mermas_por_motivo(admin: TestClient, crear_ingrediente: Callable[..., int]) -> None:
    i = crear_ingrediente(stock=10)
    admin.post(f"{API}/ingredientes/{i}/movimientos", json={"tipo": "MERMA", "cantidad": 2, "motivo": "ROTURA"})
    motivos = {m["motivo"]: m for m in admin.get(f"{API}/admin/metrics/mermas").json()}
    assert "ROTURA" in motivos and Decimal(motivos["ROTURA"]["cantidad_insumos"]) >= 2


def test_permisos(cliente: TestClient) -> None:
    assert cliente.get(f"{API}/admin/metrics/resumen").status_code == 403
    assert cliente.get(f"{API}/admin/metrics/stock-bajo").status_code == 403
