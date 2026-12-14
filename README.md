# Food Store

Trabajo Final Integrador · **Programación 3** + **Arquitectura y Diseño de Interfaces**
Tecnicatura Superior en Desarrollo de Software · Proyecto individual.

Tienda de comidas con catálogo público, carrito, checkout, seguimiento de pedidos, pagos,
inventario con lotes, producción y panel de métricas. Funciona en celular y en PC.

---

## Índice

1. [Funcionalidades](#funcionalidades)
2. [Stack](#stack)
3. [Requisitos](#requisitos)
4. [Instalación paso a paso](#instalación-paso-a-paso)
5. [Variables de entorno](#variables-de-entorno)
6. [Usuarios y datos de prueba](#usuarios-y-datos-de-prueba)
7. [Tests](#tests)
8. [Arquitectura](#arquitectura)
9. [Reglas de negocio](#reglas-de-negocio)
10. [Decisiones de diseño](#decisiones-de-diseño)
11. [Estructura de carpetas](#estructura-de-carpetas)
12. [Solución de problemas](#solución-de-problemas)
13. [Checklist de entrega](#checklist-de-entrega)

---

## Funcionalidades

| Rol | Qué puede hacer |
|---|---|
| **Visitante** | Ver el catálogo (búsqueda, filtro por categoría, paginación), el detalle con ingredientes y alérgenos, y armar el carrito. |
| **Cliente** (`CLIENT`) | Todo lo anterior + personalizar productos ("sin cebolla"), cargar direcciones con su ubicación, hacer el checkout (retiro o envío, efectivo o transferencia), seguir el estado de sus pedidos y cancelarlos con motivo. |
| **Gestor de pedidos** (`PEDIDOS`) | Ver todos los pedidos con filtros, registrar pagos, avanzar estados (en preparación → en camino → entregado), cancelar con motivo y contactar al cliente por WhatsApp. |
| **Gestor de stock** (`STOCK`) | Inventario de productos e insumos (stock real y disponible), cargar entradas, mermas y ajustes, lotes con vencimiento, órdenes de producción y alertas de stock bajo y vencimientos. |
| **Administrador** (`ADMIN`) | Todo lo anterior + ABM de usuarios, categorías, ingredientes y productos (con foto y receta), configuración del local (horarios, días cerrados, zonas de entrega) y panel de métricas con gráficos. |

---

## Stack

- **Backend:** Python 3.12+, FastAPI, SQLModel/SQLAlchemy 2, Alembic, PostgreSQL 16, bcrypt, JWT en cookies HttpOnly, slowapi/limits.
- **Frontend:** React 19, TypeScript (strict), Vite, Tailwind CSS 4, TanStack Query, Zustand, React Router 7, Axios, Recharts.
- **Infraestructura:** Docker (PostgreSQL).
- **Tests:** pytest + pytest-cov contra una base PostgreSQL de prueba.

---

## Requisitos

- **Python 3.12 o superior** (probado con 3.14)
- **Node.js 20 o superior**
- **Docker Desktop** abierto y corriendo
- **Git**

---

## Instalación paso a paso

Los comandos son para **Windows (PowerShell)**. Para Linux o macOS, abajo está la [equivalencia](#linux-o-macos).
Todos se ejecutan desde la carpeta raíz del proyecto, salvo que se indique otra.

### 1. Clonar el repositorio

```powershell
git clone https://github.com/HernanTedin/foodstore.git
cd foodstore
```

### 2. Base de datos (Docker)

```powershell
docker compose up -d
```

Levanta PostgreSQL 16 en `127.0.0.1:5432` (usuario, clave y base: `foodstore`).

### 3. Backend

```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r backend\requirements.txt
cd backend
copy .env.example .env
alembic upgrade head
python -m app.db.seed
uvicorn app.main:app --reload
```

- `alembic upgrade head` crea las tablas.
- `python -m app.db.seed` carga los datos iniciales: roles, estados de pedido, formas de pago, el administrador y un local de ejemplo con horarios y una zona de entrega. Se puede correr varias veces sin duplicar nada.
- Antes de usarlo en serio, reemplazá `SECRET_KEY` en `backend\.env` (el archivo explica cómo generar una).

### 4. Frontend (en otra terminal, desde la raíz)

```powershell
cd frontend
npm install
npm run dev
```

### 5. Abrir la aplicación

| Qué | URL |
|---|---|
| Aplicación | http://localhost:5173 |
| API (Swagger, todos los endpoints documentados) | http://localhost:8000/docs |
| Estado del servidor | http://localhost:8000/api/v1/health |

### Linux o macOS

```bash
docker compose up -d
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
cd backend && cp .env.example .env
alembic upgrade head && python -m app.db.seed
uvicorn app.main:app --reload
# en otra terminal:
cd frontend && npm install && npm run dev
```

---

## Variables de entorno

### Backend (`backend/.env`, copiado de `backend/.env.example`)

| Variable | Para qué sirve | Valor de ejemplo |
|---|---|---|
| `DATABASE_URL` | Conexión a PostgreSQL | `postgresql://foodstore:foodstore@127.0.0.1:5432/foodstore` |
| `SECRET_KEY` | Firma de los JWT. **Obligatoria**, mínimo 32 caracteres, sin valor por defecto | — |
| `ALGORITHM` | Algoritmo de firma | `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Vigencia del access token | `30` |
| `REFRESH_TOKEN_EXPIRE_DAYS` | Vigencia del refresh token | `7` |
| `CORS_ORIGINS` | Orígenes permitidos (lista JSON) | `["http://localhost:5173"]` |
| `ENVIRONMENT` | `development`, `production` o `test`. En `production` las cookies son `Secure` | `development` |
| `MEDIA_DIR` | Carpeta de las imágenes de productos (vacía = `backend/media`) | `/app/media` |

### Frontend (`frontend/.env`, opcional, copiado de `frontend/.env.example`)

| Variable | Para qué sirve | Valor |
|---|---|---|
| `VITE_API_URL` | URL base de la API. **En desarrollo se deja vacía**: Vite redirige `/api` y `/media` al backend, así comparten origen y la cookie viaja sola | vacía |

---

## Usuarios y datos de prueba

### Administrador

El seed crea: **`admin@foodstore.com`** / **`FoodStore2026!`** (solo para desarrollo; cambiar en producción).

### Otros roles

1. Registrá una cuenta desde **Crear cuenta**: siempre nace como **cliente** (regla RN-15).
2. Con el administrador, en **Usuarios → Editar**, marcale el rol `STOCK` o `PEDIDOS`.

### Datos para probar un pedido de punta a punta

1. **Categorías → Nueva**, **Ingredientes → Nuevo** y **Productos → Nuevo** (con foto y receta).
2. **Inventario → el producto → Cargar movimiento → Entrada** (sin stock no se puede pedir).
3. Como cliente, desde el **Catálogo**: agregar al carrito → **Continuar con el pedido**.
4. Como administrador, en **Pedidos**: **Registrar pago** y avanzar hasta **Entregado**.

Para probar el **envío a domicilio**, la ubicación de la dirección tiene que caer dentro de la zona del seed (centro de Tunuyán, Mendoza). Desde la PC se puede simular con Chrome: **F12 → ⋮ → More tools → Sensors → Location**, latitud `-33.570`, longitud `-69.015`, y después **Usar mi ubicación** en el formulario de la dirección. Las zonas, los horarios y el punto de origen del local se editan en **Configuración**.

---

## Tests

Corren contra una base PostgreSQL **de prueba** (`foodstore_test`, en el mismo Docker), separada de la de desarrollo: se borra y se recrea en cada corrida, se migra y se carga el seed. Los datos de desarrollo no se tocan.

Desde la carpeta `backend`, con el entorno virtual activado y Docker corriendo:

```powershell
pytest
pytest --cov=app.modules.pedidos --cov=app.modules.pagos --cov=app.modules.auth --cov-report=term-missing
```

**76 tests.** Cobertura: **98 %** en pedidos, pagos y autenticación, 88 % en toda la app. Cubren autenticación, límite de intentos, pedidos (idempotencia, atomicidad, reglas, máquina de estados, historial), pagos, stock (ejemplo 8.4 de la consigna, FEFO, lotes vencidos), producción, elaborados y métricas.

Para usar otro servidor de prueba: variable `TEST_DATABASE_URL`.

---

## Arquitectura

### Backend: capas por módulo

```
Router  →  Service  →  Unit of Work  →  Repository  →  Model
(HTTP)     (reglas)    (transacción)    (consultas)    (tablas)
```

- **Router:** recibe el pedido HTTP, valida con schemas de Pydantic y verifica el rol.
- **Service:** funciones sin estado con las reglas de negocio. **Nunca hacen `commit()`.**
- **Unit of Work:** `with uow:` abre la transacción; confirma al salir sin errores y revierte todo si algo falla.
- **Repository:** acceso a datos. `BaseRepository` (con baja lógica) y `AppendOnlyRepository` (ledgers e historial: solo `INSERT`).
- **Errores:** excepciones de dominio que se traducen a `{detail, code, field}` con el código HTTP correcto.

Módulos: `auth`, `usuarios`, `direcciones`, `categorias`, `productos` (incluye ingredientes, stock y lotes), `produccion`, `pedidos`, `pagos`, `config` (local, horarios, cobertura) y `admin` (métricas).

### Frontend: Feature-Sliced Design

Cada funcionalidad vive en `src/features/<nombre>/` con sus `types`, `api`, `hooks`, `components` y `pages`. Lo reutilizable está en `src/shared/`.

| Store (Zustand) | Qué guarda | ¿Persiste? |
|---|---|---|
| `authStore` | Usuario y estado de la sesión | No: `GET /auth/me` la reconstruye al recargar |
| `cartStore` | Líneas del carrito (producto, cantidad, exclusiones) | Sí, en `localStorage` |
| `paymentStore` | Forma de entrega, dirección, forma de pago y clave de idempotencia del checkout | No |
| `uiStore` | Modal de confirmación | No |

Los datos del servidor se manejan con **TanStack Query** (`useQuery`/`useMutation`, invalidación después de cada cambio). Axios reintenta una vez con `/auth/refresh` ante un 401.

### Modelo de datos

Diagrama entidad-relación en [`docs/food_store_erd.puml`](docs/food_store_erd.puml) y [`docs/food_store_erd.svg`](docs/food_store_erd.svg).

---

## Reglas de negocio

| Regla | Dónde se valida |
|---|---|
| RN-01 Un estado terminal no admite cambios | `core/fsm.py` + `pedidos/service.py` |
| RN-02 El primer registro del historial no tiene estado anterior | `pedidos/service.py` (`crear`) |
| RN-03 Historial solo de agregado | `HistorialRepository` (append-only) |
| RN-04 Snapshot de nombres, precios, envío y totales | `pedidos/service.py` + columnas `*_snapshot` |
| RN-05 Cancelar exige motivo | `pedidos/schemas.py` (`Cancelacion`) |
| RN-06 Stock derivado de ledgers append-only | `productos/stock_repository.py` |
| RN-07 Solo ENTRADA, MERMA y AJUSTES se cargan a mano | `productos/stock_schemas.py` |
| RN-08 La merma exige motivo de una lista | `productos/stock_service.py` |
| RN-09 Salidas, reservas y mermas por FEFO | `stock_service.asignar_fefo` |
| RN-10 Mismo ingrediente, misma unidad | `productos/service.py` y `stock_service.py` |
| RN-11 Receta de elaborados sin ciclos | `stock_service.reemplazar_receta_elaborado` + `CHECK` en la base |
| RN-12 Solo se excluyen ingredientes removibles | `pedidos/service.py` (`crear`) |
| RN-13 Pedidos solo con el local abierto (zona horaria del local) | `config/service.py` (`estado_del_local`) |
| RN-14 Envío dentro de una zona y sobre el pedido mínimo | `config/service.py` + `config/cobertura.py` |
| RN-15 El registro siempre asigna CLIENT | `auth/service.py` (`registrar`) |
| RN-16 Maestros con baja lógica | `BaseRepository.soft_delete` |
| RN-17 Una sola dirección principal | `direcciones/service.py` + índice único parcial |

---

## Decisiones de diseño

- **Sesión en cookies HttpOnly.** El frontend nunca ve el token, así un script inyectado no lo puede robar. El rol se lee de la base en cada pedido, no del token: si se le quita un rol a alguien, el cambio aplica en el acto.
- **Límite de intentos de login por IP** (5 fallidos en 15 minutos → 429 con `Retry-After`). Se cuentan solo los fallidos, usando `limits`, el motor de slowapi. Es por IP, como pide la consigna, para frenar a quien prueba contraseñas en muchas cuentas; la contra es que una red compartida comparte el límite.
- **Stock por event sourcing.** El stock nunca se edita: se calcula sumando movimientos. Queda la historia completa (qué, cuándo, por qué y por qué pedido u orden) y se evita pisar un mismo número desde dos lugares.
- **Reserva al crear el pedido.** El disponible baja al pedir y el real baja recién al entrar a la cocina. Si el pedido se cancela antes, la reserva se libera.
- **Idempotencia.** Crear pedidos y registrar pagos exige la cabecera `Idempotency-Key`: un doble clic o un reintento de red no duplican nada.
- **El efectivo se paga antes de preparar.** La máquina de estados de la consigna solo deja preparar un pedido CONFIRMADO, y confirmarlo exige el pago registrado.
- **Ubicación sin escribir coordenadas.** El cliente toca "Usar mi ubicación"; la lógica geográfica (ray casting y Haversine) está aislada en `config/cobertura.py` para poder migrar a PostGIS sin tocar el resto.
- **Feedback por rutas.** Los resultados van a `/success` o `/error` en lugar de avisos flotantes, y las acciones destructivas piden confirmación en un modal propio.
- **Mobile-first.** En el celular las tablas pasan a tarjetas, el menú lateral es un panel deslizable y los botones tienen tamaño para el dedo.

---

## Estructura de carpetas

```
foodstore/
├── docker-compose.yml        # PostgreSQL 16
├── docs/                     # Diagrama entidad-relación (.puml y .svg)
├── PRODUCT.md                # Descripción del producto
├── backend/
│   ├── .env.example
│   ├── alembic/              # Migraciones
│   ├── app/
│   │   ├── core/             # Config, base de datos, seguridad, errores, UoW, repositorios base, FSM, rate limit
│   │   ├── db/               # Registro de modelos y seed
│   │   ├── modules/          # Un módulo por dominio (router, service, uow, repository, schemas, models)
│   │   └── main.py
│   ├── media/                # Imágenes subidas (no se versionan)
│   └── tests/                # pytest
└── frontend/
    ├── .env.example
    └── src/
        ├── features/         # Una carpeta por funcionalidad
        ├── shared/           # api, componentes, layout, ui, utilidades
        ├── store/            # Stores de Zustand
        ├── routes/           # Rutas y guards por rol
        ├── pages/            # Inicio y páginas de resultado
        └── styles/           # Tailwind y colores
```

---

## Solución de problemas

| Problema | Solución |
|---|---|
| `.venv\Scripts\activate` no se puede ejecutar | En PowerShell: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` y volver a intentar. |
| Error de conexión a la base | Verificar que Docker Desktop esté abierto y que `docker compose ps` muestre la base `healthy`. |
| El puerto 5432 está ocupado | Hay otro PostgreSQL instalado. Detenerlo o cambiar el puerto en `docker-compose.yml` y en `DATABASE_URL`. |
| `ZoneInfoNotFoundError` | Falta la base de zonas horarias en Windows: `pip install -r backend\requirements.txt` (incluye `tzdata`). |
| "Demasiados intentos fallidos" en el login | Esperar el tiempo indicado o reiniciar el backend (los contadores están en memoria). |
| "Usar mi ubicación" falla en la PC | Activar la ubicación de Windows (Configuración → Privacidad y seguridad → Ubicación) o simularla con Chrome (ver [datos de prueba](#datos-para-probar-un-pedido-de-punta-a-punta)). Solo funciona en `localhost` o con HTTPS. |
| "No hay stock suficiente" al pedir | Cargar una entrada desde Inventario: los pedidos reservan stock. |
| La sesión no queda abierta | Entrar por `http://localhost:5173`, no por la IP de la PC. |

---

## Checklist de entrega

| Ítem | Estado |
|---|---|
| CE-01 Repositorio público en GitHub | ✅ |
| CE-02 README con instrucciones para una máquina limpia | ✅ este archivo |
| CE-03 `.env.example` completo y documentado | ✅ `backend/.env.example` y `frontend/.env.example` |
| CE-04 `alembic upgrade head` sin errores | ✅ |
| CE-05 `python -m app.db.seed` carga los datos iniciales | ✅ |
| CE-06 `npm install` y `npm run dev` sin errores | ✅ |
| CE-07 `pip install -r requirements.txt` y `uvicorn app.main:app` sin errores | ✅ |
| CE-08 `/docs` con todos los endpoints | ✅ |
| CE-09 Diagrama entidad-relación en el repositorio | ✅ `docs/` |
| CE-10 Unit of Work: ningún service hace `commit()` | ✅ |
| CE-11 Cuatro stores de Zustand tipados | ✅ |
| CE-12 ABM de productos, ingredientes, categorías y usuarios | ✅ |
| CE-13 Carga y visualización de imágenes de producto | ✅ |
| CE-14 Stock calculado por agregación | ✅ |
| CE-15 Reserva al crear el pedido y liberación al cancelar | ✅ |
| CE-16 Exclusive arcs y exclusiones de pedido | ✅ |
| CE-17 Horario, cobertura, merma con motivo y FEFO | ✅ |
| CE-18 Flujo completo de pedido con historial | ✅ |
