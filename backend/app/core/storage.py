"""Almacenamiento de imágenes en disco. En la base solo se guarda la URL."""
import uuid
from pathlib import Path

from app.core.config import settings

MEDIA_DIR = settings.MEDIA_DIR
PRODUCTOS_DIR = MEDIA_DIR / "productos"
MEDIA_URL = "/media"

MAX_IMAGEN_BYTES = 2 * 1024 * 1024  # 2 MB


def detectar_extension(contenido: bytes) -> str | None:
    """Mira los primeros bytes del archivo (no el nombre ni el tipo que declara el cliente)."""
    if contenido.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if contenido.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if contenido[:4] == b"RIFF" and contenido[8:12] == b"WEBP":
        return "webp"
    return None


def guardar_imagen_producto(contenido: bytes, extension: str) -> str:
    """Guarda la imagen con un nombre aleatorio (UUID) y devuelve su URL pública."""
    PRODUCTOS_DIR.mkdir(parents=True, exist_ok=True)
    nombre = f"{uuid.uuid4().hex}.{extension}"
    (PRODUCTOS_DIR / nombre).write_bytes(contenido)
    return f"{MEDIA_URL}/productos/{nombre}"


def borrar_imagen(url: str | None) -> None:
    """Borra el archivo de una URL propia (si existe). Ignora cualquier otra ruta."""
    if not url or not url.startswith(f"{MEDIA_URL}/productos/"):
        return
    archivo = PRODUCTOS_DIR / Path(url).name
    archivo.unlink(missing_ok=True)
