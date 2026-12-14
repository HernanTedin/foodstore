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


def test_panel_pedidos_y_pagos_por_estado(admin: TestClient, cliente: TestClient, crear_producto: Callable[..., dict]) -> None:
    p = cliente.post(f"{API}/pedidos", json=pedido(crear_producto()["id"], 2), headers=clave()).json()
    admin.post(f"{API}/pagos/{p['id']}", json={"monto": p["total"]}, headers=clave())
    panel = admin.get(f"{API}/admin/metrics/pedidos").json()
    assert panel["pedidos_por_estado"]["CONFIRMADO"] >= 1
    cola = panel["cola_preparacion"]
    assert any(x["id"] == p["id"] and x["unidades"] == 2 for x in cola)
    assert [x["created_at"] for x in cola] == sorted(x["created_at"] for x in cola)  # el más viejo primero
    assert admin.get(f"{API}/admin/metrics/resumen").json()["pagos_por_estado"]["approved"] >= 1


def test_gestor_de_pedidos_ve_su_panel(admin: TestClient, cliente: TestClient) -> None:
    yo = cliente.get(f"{API}/auth/me").json()
    assert admin.put(f"{API}/usuarios/{yo['id']}/roles", json={"roles": ["PEDIDOS"]}).status_code == 200
    assert cliente.get(f"{API}/admin/metrics/pedidos").status_code == 200
    assert cliente.get(f"{API}/admin/metrics/resumen").status_code == 403
