# syntax=docker/dockerfile:1.7
ARG CADDY_BUILD_BASE_IMAGE=golang:1.26.12-alpine3.24
ARG CADDY_RUNTIME_BASE_IMAGE=caddy:2.11.9-alpine

FROM ${CADDY_BUILD_BASE_IMAGE} AS builder
ARG TARGETOS=linux
ARG TARGETARCH=amd64
WORKDIR /src
COPY infra/caddy-build/go.mod infra/caddy-build/go.sum ./
RUN go mod download
COPY infra/caddy-build/main.go ./
RUN CGO_ENABLED=0 GOOS="${TARGETOS}" GOARCH="${TARGETARCH}" \
    go build -mod=readonly -trimpath -ldflags='-s -w' -o /out/caddy .

FROM ${CADDY_RUNTIME_BASE_IMAGE}
USER root
RUN apk upgrade --no-cache && apk add --no-cache "busybox>=1.37.0-r35" "busybox-binsh>=1.37.0-r35" "ssl_client>=1.37.0-r35"
COPY --from=builder /out/caddy /usr/bin/caddy
RUN caddy version \
    && caddy list-modules --packages | grep -Fq 'http.handlers.reverse_proxy' \
    && caddy list-modules --packages | grep -Fq 'http.encoders.zstd'
# security-watch rebuild: 2026-12-11 for CVE-2026-116591 (klauspost/compress 1.20.5)
# security-watch rebuild: 2026-12-19 for CVE-2026-124747 (busybox 1.37.0-r35)
