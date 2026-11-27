# syntax=docker/dockerfile:1
# Imagem do ORBIS em 3 estágios:
#   1) frontend  -> compila o React (Vite) em frontend/dist
#   2) deps      -> instala as dependências Python num virtualenv
#   3) runtime   -> imagem final enxuta, só com o necessário para rodar

# ---------- 1) Build do frontend ----------
FROM node:20-alpine AS frontend
WORKDIR /build/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# ---------- 2) Dependências Python ----------
FROM python:3.12-slim AS deps
RUN apt-get update \
    && apt-get install -y --no-install-recommends build-essential \
    && rm -rf /var/lib/apt/lists/*
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt

# ---------- 3) Runtime ----------
FROM python:3.12-slim AS runtime
ENV PATH="/opt/venv/bin:$PATH" \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN useradd --create-home --uid 1000 orbis
WORKDIR /app

COPY --from=deps /opt/venv /opt/venv
COPY backend/ ./backend/
COPY frontend/templates/ ./frontend/templates/
COPY --from=frontend /build/frontend/dist ./frontend/dist
COPY wsgi.py run.py ./

USER orbis
EXPOSE 5000

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=3 \
    CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:5000/health', timeout=4).status == 200 else 1)"

# 1 worker + threads: as métricas do prometheus_client ficam num único
# processo por container. Para escalar, aumente as réplicas no Kubernetes.
CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--workers", "1", "--threads", "4", "--timeout", "60", "--access-logfile", "-", "wsgi:app"]
