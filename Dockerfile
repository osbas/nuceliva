FROM node:24-bookworm-slim AS frontend-build

WORKDIR /workspace

RUN corepack enable && corepack prepare pnpm@12.4.2 --activate
COPY frontend/package.json frontend/pnpm-lock.yaml ./frontend/
RUN cd frontend && pnpm install --frozen-lockfile
COPY frontend ./frontend
RUN cd frontend && pnpm build

FROM python:3.12-slim AS python-runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app
COPY --from=frontend-build /workspace/static ./static

RUN useradd --create-home appuser
USER appuser

EXPOSE 8080
CMD ["python", "-m", "app.main"]

FROM python-runtime AS test

USER root
COPY requirements-dev.txt .
COPY pyproject.toml .
RUN pip install --no-cache-dir -r requirements-dev.txt
COPY tests ./tests
USER appuser

CMD ["python", "-m", "pytest", "-q", "-p", "no:cacheprovider"]

FROM python-runtime AS production
