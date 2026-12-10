from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

from app.core.config import settings
from app.core.database import engine
from app.core.errors import NotFoundError, register_exception_handlers
from app.core.storage import MEDIA_DIR
from app.modules.admin.router import router as metricas_router
from app.modules.auth.router import router as auth_router
from app.modules.categorias.router import router as categorias_router
from app.modules.config.router import router as config_router
from app.modules.direcciones.router import router as direcciones_router
from app.modules.pagos.router import router as pagos_router
from app.modules.pedidos.router import router as pedidos_router
from app.modules.produccion.router import router as produccion_router
from app.modules.productos.ingredientes_router import router as ingredientes_router
from app.modules.productos.router import router as productos_router
from app.modules.productos.stock_router import (
    ingredientes_router as stock_ingredientes_router,
    inventario_router,
    productos_router as stock_productos_router,
)
from app.modules.usuarios.router import router as usuarios_router

app = FastAPI(title="Food Store API", version="0.1.0")
register_exception_handlers(app)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,  # necesario para la cookie HttpOnly
    allow_methods=["*"],
    allow_headers=["*"],
)

api = APIRouter(prefix="/api/v1")
api.include_router(auth_router)
api.include_router(usuarios_router)
api.include_router(direcciones_router)
api.include_router(categorias_router)
api.include_router(ingredientes_router)
api.include_router(productos_router)
api.include_router(stock_productos_router)
api.include_router(stock_ingredientes_router)
api.include_router(inventario_router)
api.include_router(produccion_router)
api.include_router(metricas_router)
api.include_router(config_router)
api.include_router(pedidos_router)
api.include_router(pagos_router)


@api.get("/health", tags=["sistema"])
def health() -> dict[str, str]:
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    return {"status": "ok", "database": "ok"}


@api.get("/boom")
def boom():
    raise NotFoundError("Producto no encontrado", field="product_id")


app.include_router(api)

# Las imágenes subidas se sirven desde /media (en desarrollo, Vite lo redirige acá).
MEDIA_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/media", StaticFiles(directory=MEDIA_DIR), name="media")
