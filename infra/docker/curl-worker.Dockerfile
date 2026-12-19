# syntax=docker/dockerfile:1.7
# Release CI replaces this default with the approved linux/amd64 digest.
#
# Rebuilt for 1.16.0 (changing this file changes the image's build fingerprint, so the release
# builds it instead of reusing the 1.15.1 image): Alpine published openssl 3.5.9-r2 for
# CVE-2026-124709 after that image was built. The `apk upgrade` below takes it.
ARG CURL_BASE_IMAGE=curlimages/curl:8.23.0
FROM ${CURL_BASE_IMAGE}

# Keep the upstream entrypoint and unprivileged default user. The Hospital
# compose file explicitly selects root only for its read-only worker process.
USER root
RUN apk upgrade --no-cache && apk add --no-cache "krb5-libs>=1.22.4" "krb5>=1.22.4" "busybox>=1.37.0-r35" "busybox-binsh>=1.37.0-r35" "ssl_client>=1.37.0-r35"
USER curl_user
# security-watch rebuild: 2026-12-19 for CVE-2026-124747
# security-watch rebuild: 2026-12-17 for CVE-2026-137717 (krb5 1.22.4-r0)
# security-watch rebuild: 2026-12-19 for CVE-2026-124747 (busybox 1.37.0-r35)
