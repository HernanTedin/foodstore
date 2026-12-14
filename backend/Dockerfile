# Imagen de la API (sección 12.3).
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

COPY requirements.txt .
RUN pip install -r requirements.txt

COPY . .

# Al iniciar: migraciones, datos iniciales (idempotente) y servidor.
# --proxy-headers: detrás de Nginx, la IP real del cliente llega en X-Forwarded-For
# (la usa el límite de intentos de login). El backend no publica puertos: solo Nginx le habla.
CMD ["sh", "-c", "alembic upgrade head && python -m app.db.seed && uvicorn app.main:app --host 0.0.0.0 --port 8000 --proxy-headers --forwarded-allow-ips='*'"]
