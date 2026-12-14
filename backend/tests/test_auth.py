"""Autenticación: registro, login, cookies, refresh, logout, roles y límite de intentos."""

import uuid

from fastapi.testclient import TestClient

from app.core.config import settings
from app.core.security import ACCESS_COOKIE, REFRESH_COOKIE
from app.db.seed import ADMIN_EMAIL, ADMIN_PASSWORD
from app.main import app
from tests.helpers import API, PASSWORD


def _registrar(c: TestClient, **extra: str) -> dict:
    datos = {"nombre": "Ana", "apellido": "Prueba", "email": f"a-{uuid.uuid4().hex[:8]}@test.com", "password": PASSWORD, **extra}
    return c.post(f"{API}/auth/register", json=datos)


def test_registro_asigna_siempre_cliente() -> None:
    """RN-15: el registro público siempre da el rol CLIENT, aunque se pida otro."""
    r = _registrar(TestClient(app), roles=["ADMIN"])
    assert r.status_code == 201
    assert r.json()["roles"] == ["CLIENT"]


def test_registro_email_duplicado_409() -> None:
    c = TestClient(app)
    email = f"dup-{uuid.uuid4().hex[:8]}@test.com"
    assert _registrar(c, email=email).status_code == 201
    r = _registrar(c, email=email.upper())
    assert r.status_code == 409
    assert r.json()["code"] == "EMAIL_EN_USO"


def test_registro_contrasena_debil_422() -> None:
    r = _registrar(TestClient(app), password="corta")
    assert r.status_code == 422
    assert r.json()["field"] == "password"


def test_login_correcto_pone_cookies_httponly() -> None:
    c = TestClient(app)
    r = c.post(f"{API}/auth/token", data={"username": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200
    assert "ADMIN" in r.json()["roles"]
    cookies = r.headers.get_list("set-cookie")
    assert any(x.startswith(ACCESS_COOKIE) and "HttpOnly" in x for x in cookies)
    assert any(x.startswith(REFRESH_COOKIE) and "HttpOnly" in x for x in cookies)
    # El token nunca viaja en el cuerpo de la respuesta.
    assert "access_token" not in r.text


def test_login_incorrecto_401_con_www_authenticate() -> None:
    r = TestClient(app).post(f"{API}/auth/token", data={"username": ADMIN_EMAIL, "password": "mal"})
    assert r.status_code == 401
    assert r.headers["www-authenticate"] == "Bearer"
    assert r.json()["code"] == "INVALID_CREDENTIALS"


def test_email_inexistente_mismo_mensaje_que_clave_mala() -> None:
    """No se revela si el email existe."""
    c = TestClient(app)
    a = c.post(f"{API}/auth/token", data={"username": "nadie@test.com", "password": "x"}).json()
    b = c.post(f"{API}/auth/token", data={"username": ADMIN_EMAIL, "password": "x"}).json()
    assert a == b


def test_me_sin_sesion_401_y_con_sesion_200(cliente: TestClient) -> None:
    assert TestClient(app).get(f"{API}/auth/me").status_code == 401
    r = cliente.get(f"{API}/auth/me")
    assert r.status_code == 200
    assert r.json()["email"] == cliente.email  # type: ignore[attr-defined]


def test_refresh_rota_el_token_y_el_viejo_no_sirve(cliente: TestClient) -> None:
    viejo = cliente.cookies.get(REFRESH_COOKIE)
    assert cliente.post(f"{API}/auth/refresh").status_code == 204
    assert cliente.cookies.get(REFRESH_COOKIE) != viejo
    otro = TestClient(app)
    otro.cookies.set(REFRESH_COOKIE, viejo)
    assert otro.post(f"{API}/auth/refresh").status_code == 401


def test_logout_borra_la_sesion(cliente: TestClient) -> None:
    refresh = cliente.cookies.get(REFRESH_COOKIE)
    assert cliente.post(f"{API}/auth/logout").status_code == 204
    assert cliente.get(f"{API}/auth/me").status_code == 401
    otro = TestClient(app)
    otro.cookies.set(REFRESH_COOKIE, refresh)
    assert otro.post(f"{API}/auth/refresh").status_code == 401


def test_cuenta_bloqueada_400_y_no_suma_intentos(admin: TestClient, cliente: TestClient) -> None:
    yo = cliente.get(f"{API}/auth/me").json()
    assert admin.patch(f"{API}/usuarios/{yo['id']}/estado", json={"disabled": True}).status_code == 200
    c = TestClient(app)
    for _ in range(6):
        r = c.post(f"{API}/auth/token", data={"username": cliente.email, "password": PASSWORD})  # type: ignore[attr-defined]
        assert r.status_code == 400
    # Una sesión abierta también deja de valer: el rol y el estado se leen de la base en cada pedido.
    assert cliente.get(f"{API}/auth/me").status_code == 401


def test_rol_insuficiente_403(cliente: TestClient) -> None:
    assert cliente.get(f"{API}/usuarios").status_code == 403
    assert cliente.post(f"{API}/pagos/1", json={"monto": "1"}, headers={"Idempotency-Key": "x" * 10}).status_code == 403


def test_mas_de_5_fallos_por_ip_429_con_retry_after() -> None:
    c = TestClient(app)
    mal = {"username": ADMIN_EMAIL, "password": "incorrecta"}
    assert [c.post(f"{API}/auth/token", data=mal).status_code for _ in range(5)] == [401] * 5
    r = c.post(f"{API}/auth/token", data={"username": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 429  # bloqueado aunque ahora la clave sea correcta
    assert int(r.headers["retry-after"]) > 0
    assert r.json()["code"] == "TOO_MANY_ATTEMPTS"


def test_logins_correctos_no_suman_al_limite() -> None:
    c = TestClient(app)
    ok = {"username": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
    assert all(c.post(f"{API}/auth/token", data=ok).status_code == 200 for _ in range(8))


def test_cambio_de_contrasena(cliente: TestClient) -> None:
    r = cliente.put(f"{API}/auth/password", json={"password_actual": "mala", "password_nueva": "Otra-Clave-2026!"})
    assert r.status_code == 422
    assert r.json()["code"] == "PASSWORD_INCORRECTA"
    r = cliente.put(f"{API}/auth/password", json={"password_actual": PASSWORD, "password_nueva": "Otra-Clave-2026!"})
    assert r.status_code == 204
    # Cierra todas las sesiones: el refresh anterior ya no sirve.
    assert cliente.post(f"{API}/auth/refresh").status_code == 401
    c = TestClient(app)
    assert c.post(f"{API}/auth/token", data={"username": cliente.email, "password": "Otra-Clave-2026!"}).status_code == 200  # type: ignore[attr-defined]


def test_cookie_no_es_secure_fuera_de_produccion() -> None:
    assert settings.cookie_secure is False


def test_editar_mi_perfil(cliente: TestClient) -> None:
    r = cliente.put(f"{API}/auth/me", json={"nombre": " Lucía ", "apellido": "Gómez", "telefono": "261 555-0000"})
    assert r.status_code == 200
    assert (r.json()["nombre"], r.json()["apellido"], r.json()["telefono"]) == ("Lucía", "Gómez", "261 555-0000")
    assert r.json()["roles"] == ["CLIENT"]  # el perfil no toca los roles
    assert cliente.put(f"{API}/auth/me", json={"nombre": "", "apellido": "X"}).status_code == 422
    assert TestClient(app).put(f"{API}/auth/me", json={"nombre": "A", "apellido": "B"}).status_code == 401
