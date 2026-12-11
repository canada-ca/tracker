ARG BASE=mcr.microsoft.com/devcontainers/python:3.14-bookworm

#===============================================================================================
# uv

FROM ghcr.io/astral-sh/uv:0.12.23 AS uv

#===============================================================================================
# Web Scanner CRLite

FROM rust:1-bookworm AS crlite
ARG CRLITE_TAG=v1.0.39
RUN cargo install --git https://github.com/mozilla/crlite rust-query-crlite --tag ${CRLITE_TAG}

#===============================================================================================
# Dev Container

FROM ${BASE}

ARG TARGETARCH
ARG FINDOMAIN_VERSION=10.0.1
ARG NATS_CLI_VERSION=0.5.0

ENV UV_LINK_MODE=copy

COPY --from=uv /uv /uvx /usr/local/bin/
COPY --from=crlite /usr/local/cargo/bin/rust-query-crlite /usr/local/bin/rust-query-crlite

# Domain Discovery findomain
RUN case "${TARGETARCH}" in \
      amd64) findomain_zip=findomain-linux.zip ;; \
      arm64) findomain_zip=findomain-aarch64.zip ;; \
      *) echo "Unsupported architecture: ${TARGETARCH}" && exit 1 ;; \
    esac \
    && curl -fsSL -o /tmp/findomain.zip \
      "https://github.com/findomain/findomain/releases/download/${FINDOMAIN_VERSION}/${findomain_zip}" \
    && unzip -q /tmp/findomain.zip findomain -d /usr/local/bin \
    && chmod +x /usr/local/bin/findomain \
    && rm /tmp/findomain.zip

# NATS CLI
RUN curl -fsSL -o /tmp/nats.zip \
      "https://github.com/nats-io/natscli/releases/download/v${NATS_CLI_VERSION}/nats-${NATS_CLI_VERSION}-linux-${TARGETARCH}.zip" \
    && unzip -q -j /tmp/nats.zip '*/nats' -d /usr/local/bin \
    && rm /tmp/nats.zip
