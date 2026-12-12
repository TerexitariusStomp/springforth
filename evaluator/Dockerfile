# syntax=docker/dockerfile:1
# Reproducible evaluator-service image. Base images are pinned by digest;
# Python dependencies are pinned by uv.lock. EVALUATOR_TOKEN is intentionally
# not build-time configuration — inject it only as a runtime secret.
FROM ghcr.io/astral-sh/uv:0.13.10@sha256:a3ea1357342c1a4bf9a0c53a3deb1b55379aefa037338d8113d5771efa01774f AS uvbin

FROM python:3.12-slim-bookworm@sha256:44cf1793efa7c7a476bb0f2cff81443f4a072c90c1cb127e2924933daa3e8c64

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_LINK_MODE=copy \
    UV_PROJECT_ENVIRONMENT=/opt/venv

WORKDIR /srv/springforth-eval
COPY --from=uvbin /uv /uvx /usr/local/bin/

# Dependency layer first: the lockfile is the reproducibility boundary.
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

# Runtime source only. Tests and local virtualenvs stay out of the image.
COPY springforth_eval ./springforth_eval
COPY vendor ./vendor
RUN uv sync --frozen --no-dev \
    && groupadd --system springforth-eval \
    && useradd --system --gid springforth-eval --home /srv/springforth-eval springforth-eval

USER springforth-eval
EXPOSE 8789
CMD ["/opt/venv/bin/uvicorn", "springforth_eval.api:app", "--host", "0.0.0.0", "--port", "8789"]
