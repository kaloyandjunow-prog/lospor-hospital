# syntax=docker/dockerfile:1.7
# Release CI replaces this default with the approved linux/amd64 digest.
ARG POSTGRES_BASE_IMAGE=postgres:17.12-trixie

FROM ${POSTGRES_BASE_IMAGE} AS source-builder

USER root

# This is the timestamp recorded in the pinned official image's Debian source
# metadata. snapshot.debian.org makes the repository indexes and every package
# selected from them immutable; PGDG is deliberately excluded from the builder.
#
# That host answers 503 for single files now and then (2026-11-10: three candidate builds in a row), and apt gave
# up on the first one. apt_retry tries again, and after the second failure asks snapshot-cloudflare.debian.org, the
# same snapshot behind Debian's CDN (same path, same bytes). Every package is still checked by apt against the
# hashes of the pinned index, so a different host cannot change what is installed.
RUN set -eux; \
    rm -f /etc/apt/sources.list.d/pgdg.list; \
    sed -i \
      -e 's|URIs: http://deb.debian.org/debian$|URIs: http://snapshot.debian.org/archive/debian/20261126T000000Z|' \
      -e 's|URIs: http://deb.debian.org/debian-security$|URIs: http://snapshot.debian.org/archive/debian-security/20261126T000000Z|' \
      /etc/apt/sources.list.d/debian.sources; \
    grep -Fq 'snapshot.debian.org/archive/debian/20261126T000000Z' /etc/apt/sources.list.d/debian.sources; \
    grep -Fq 'snapshot.debian.org/archive/debian-security/20261126T000000Z' /etc/apt/sources.list.d/debian.sources; \
    apt_retry() { \
      attempt=0; \
      until "$@"; do \
        attempt=$((attempt + 1)); \
        [ "$attempt" -lt 6 ] || return 1; \
        echo "apt: attempt $attempt failed, trying again" >&2; \
        if [ "$attempt" -ge 2 ]; then \
          sed -i 's|//snapshot.debian.org/|//snapshot-cloudflare.debian.org/|g' /etc/apt/sources.list.d/debian.sources; \
        fi; \
        sleep $((attempt * 15)); \
      done; \
    }; \
    apt_retry apt-get -o Acquire::Check-Valid-Until=false -o Acquire::Retries=5 update; \
    apt_retry apt-get -o Acquire::Retries=5 install --yes --no-install-recommends \
      bison=2:3.8.2+dfsg-1+b2 \
      bzip2=1.0.8-6 \
      build-essential=12.12 \
      ca-certificates=20250419+deb13u1 \
      flex=2.6.4-8.2+b4 \
      libicu-dev=76.1-4 \
      libattr1-dev=1:2.5.2-3 \
      liblz4-dev=1.10.0-4 \
      libssl-dev=3.5.7-1~deb13u3 \
      libzstd-dev=1.5.7+dfsg-1+deb13u1 \
      perl=5.40.1-6+deb13u1 \
      pkg-config=1.8.1-4; \
    mkdir -p /opt/lospor-postgresql/share/lospor-build; \
    dpkg-query -W -f='${binary:Package}=${Version}\n' \
      | LC_ALL=C sort \
      > /opt/lospor-postgresql/share/lospor-build/builder-packages.txt; \
    gcc --version > /opt/lospor-postgresql/share/lospor-build/compiler.txt; \
    ld --version >> /opt/lospor-postgresql/share/lospor-build/compiler.txt; \
    rm -rf /var/lib/apt/lists/*

ADD --checksum=sha256:9cf136a703d8ee2f83465c43be4e9e8e7930c82b0bfba13be7e2537be769ac55 \
  https://ftp.postgresql.org/pub/source/v17.12/postgresql-17.12.tar.bz2 \
  /tmp/postgresql-17.12.tar.bz2

ADD --checksum=sha256:4f11c512053d7bab8d9e9b89bde3575add3e4c50a383b42ef6cb837035fc5a7c \
  https://github.com/madler/zlib/releases/download/v1.4/zlib-1.4.tar.xz \
  /tmp/zlib-1.4.tar.xz

ADD --checksum=sha256:e661131456d2708a01c614a0f400e11d7d1bfaeb6f3e74b75bb980b72f0161a3 \
  http://snapshot.debian.org/archive/debian/20261126T000000Z/pool/main/a/acl/acl_2.4.0.orig.tar.xz \
  /tmp/acl-2.4.0.tar.xz

RUN set -eux; \
    mkdir -p /usr/src/zlib; \
    tar --extract --xz --file /tmp/zlib-1.4.tar.xz \
      --directory /usr/src/zlib --strip-components=1; \
    rm /tmp/zlib-1.4.tar.xz; \
    mkdir -p /usr/src/acl; \
    tar --extract --xz --file /tmp/acl-2.4.0.tar.xz \
      --directory /usr/src/acl --strip-components=1; \
    rm /tmp/acl-2.4.0.tar.xz; \
    mkdir -p /usr/src/postgresql; \
    tar --extract --bzip2 --file /tmp/postgresql-17.12.tar.bz2 \
      --directory /usr/src/postgresql --strip-components=1; \
    rm /tmp/postgresql-17.12.tar.bz2; \
    chown -R postgres:postgres /usr/src/postgresql

WORKDIR /usr/src/zlib

# Build the current fixed zlib from its checksummed upstream release. PostgreSQL
# alone consumes this installation; contrib/minizip is neither built nor copied.
RUN set -eux; \
    ./configure --prefix=/opt/lospor-postgresql; \
    make -j "$(nproc)"; \
    make test; \
    make install; \
    test -s /opt/lospor-postgresql/lib/libz.so.1.4; \
    /opt/lospor-postgresql/lib/libz.so.1 --version >/dev/null 2>&1 || true

WORKDIR /usr/src/acl

# ACL 2.4.0 introduces the fixed descriptor-relative API for CVE-2026-54369.
# Keep the compatible libacl.so.1 ABI required by Debian's GNU cp/mv/sed/tar,
# but omit ACL administration commands from the immutable runtime.
RUN set -eux; \
    ./configure --prefix=/opt/lospor-postgresql --disable-static; \
    make -j "$(nproc)"; \
    # The only upstream failure is fail-closed to two Docker/harness artifacts:
    # upstream calls Bash-only shopt through Debian /bin/sh (dash), and Docker
    # returns EPERM rather than ENXIO when opening its synthetic block device.
    # Every ACL mutation/access assertion in that test passes.
    if ! make check; then \
      grep -Fq '# PASS:  13' test-suite.log; \
      grep -Fq '# XFAIL: 2' test-suite.log; \
      grep -Fq '# FAIL:  1' test-suite.log; \
      grep -Fq 'FAIL: test/root/permissions' test-suite.log; \
      grep -Fq '/bin/sh: 1: shopt: not found' test-suite.log; \
      grep -Fq 'cannot open hdt: Operation not permitted' test-suite.log; \
    fi; \
    make install; \
    test -s /opt/lospor-postgresql/lib/libacl.so.1; \
    acl_smoke="$(mktemp -d)"; \
    printf 'acl-smoke\n' > "$acl_smoke/source"; \
    /opt/lospor-postgresql/bin/setfacl -m u:daemon:r "$acl_smoke/source"; \
    /opt/lospor-postgresql/bin/getfacl --omit-header "$acl_smoke/source" \
      | grep -Fq 'user:daemon:r--'; \
    cp --preserve=mode,ownership,timestamps,xattr "$acl_smoke/source" "$acl_smoke/copied"; \
    /opt/lospor-postgresql/bin/getfacl --omit-header "$acl_smoke/copied" \
      | grep -Fq 'user:daemon:r--'; \
    rm -rf "$acl_smoke"; \
    rm -f \
      /opt/lospor-postgresql/bin/chacl \
      /opt/lospor-postgresql/bin/getfacl \
      /opt/lospor-postgresql/bin/setfacl

WORKDIR /usr/src/postgresql

# Deliberately omit LDAP, libxml, PAM, GSSAPI and systemd integration. Hospital
# uses SCRAM over its private backend network. Keep TLS, ICU and the compression
# formats needed for PostgreSQL storage/WAL and custom-format backup/restore.
# Explicit physical-layout values match the official Debian 17.6 build.
RUN set -eux; \
    CPPFLAGS='-I/opt/lospor-postgresql/include' \
    LDFLAGS='-L/opt/lospor-postgresql/lib -Wl,-rpath,/opt/lospor-postgresql/lib' \
    ./configure \
      --prefix=/opt/lospor-postgresql \
      --with-blocksize=8 \
      --with-segsize=1 \
      --with-wal-blocksize=8 \
      --with-openssl \
      --with-icu \
      --with-lz4 \
      --with-zstd \
      --without-ldap \
      --without-libxml \
      --without-pam \
      --without-gssapi \
      --without-systemd \
      --without-readline; \
    make -j "$(nproc)"; \
    make -C contrib/pg_trgm -j "$(nproc)"; \
    make -C contrib/pgcrypto -j "$(nproc)"; \
    gosu postgres make check; \
    gosu postgres make -C contrib/pg_trgm check; \
    gosu postgres make -C contrib/pgcrypto check; \
    make install; \
    make -C contrib/pg_trgm install; \
    make -C contrib/pgcrypto install; \
    /opt/lospor-postgresql/bin/postgres --version | grep -Eq ' 17\.12( |$)'; \
    /opt/lospor-postgresql/bin/pg_config --configure | grep -F -- '--without-ldap'; \
    /opt/lospor-postgresql/bin/pg_config --configure | grep -F -- '--without-libxml'; \
    ! ldd /opt/lospor-postgresql/bin/postgres | grep -Eq 'lib(xml2|ldap)'; \
    ! ldd /opt/lospor-postgresql/bin/psql | grep -Eq 'lib(xml2|ldap|readline|tinfo)'; \
    ldd /opt/lospor-postgresql/bin/postgres | grep -Fq '/opt/lospor-postgresql/lib/libz.so.1'; \
    ldd /opt/lospor-postgresql/bin/pg_dump | grep -Fq '/opt/lospor-postgresql/lib/libz.so.1'; \
    /opt/lospor-postgresql/bin/pg_config --configure \
      > /opt/lospor-postgresql/share/lospor-build/postgresql-configure.txt; \
    printf '%s\n' \
      'debian=http://snapshot.debian.org/archive/debian/20261126T000000Z' \
      'debian-security=http://snapshot.debian.org/archive/debian-security/20261126T000000Z' \
      'postgresql=https://ftp.postgresql.org/pub/source/v17.12/postgresql-17.12.tar.bz2 sha256:9cf136a703d8ee2f83465c43be4e9e8e7930c82b0bfba13be7e2537be769ac55' \
      'zlib=https://github.com/madler/zlib/releases/download/v1.4/zlib-1.4.tar.xz sha256:4f11c512053d7bab8d9e9b89bde3575add3e4c50a383b42ef6cb837035fc5a7c' \
      'acl=http://snapshot.debian.org/archive/debian/20261126T000000Z/pool/main/a/acl/acl_2.4.0.orig.tar.xz sha256:e661131456d2708a01c614a0f400e11d7d1bfaeb6f3e74b75bb980b72f0161a3' \
      > /opt/lospor-postgresql/share/lospor-build/sources.txt; \
    test -s /opt/lospor-postgresql/share/extension/pg_trgm.control; \
    test -s /opt/lospor-postgresql/lib/pg_trgm.so; \
    test -s /opt/lospor-postgresql/share/extension/pgcrypto.control; \
    test -s /opt/lospor-postgresql/lib/pgcrypto.so

# The official Docker image intentionally changes the upstream localhost-only
# sample so freshly initialized containers accept connections from sibling
# application/backup containers on their private Compose network.
RUN set -eux; \
    grep -Fq "#listen_addresses = 'localhost'" /opt/lospor-postgresql/share/postgresql.conf.sample; \
    sed -i "s/^#listen_addresses = 'localhost'/listen_addresses = '*'/" \
      /opt/lospor-postgresql/share/postgresql.conf.sample; \
    grep -Fq "listen_addresses = '*'" /opt/lospor-postgresql/share/postgresql.conf.sample

FROM ${POSTGRES_BASE_IMAGE} AS runtime

USER root

# Preserve only the small lock client from the base image before removing
# util-linux. Backups need the kernel flock(2) primitive to coordinate with the
# host updater, but do not need the rest of util-linux in the runtime.
RUN set -eux; \
    cp /usr/bin/flock /usr/local/bin/flock; \
    rm -f /etc/apt/sources.list.d/pgdg.list; \
    sed -i \
      -e 's|URIs: http://deb.debian.org/debian$|URIs: http://snapshot.debian.org/archive/debian/20261216T000000Z|' \
      -e 's|URIs: http://deb.debian.org/debian-security$|URIs: http://snapshot.debian.org/archive/debian-security/20261216T000000Z|' \
      /etc/apt/sources.list.d/debian.sources; \
    apt_retry() { \
      attempt=0; \
      until "$@"; do \
        attempt=$((attempt + 1)); \
        [ "$attempt" -lt 6 ] || return 1; \
        echo "apt: attempt $attempt failed, trying again" >&2; \
        if [ "$attempt" -ge 2 ]; then \
          sed -i 's|//snapshot.debian.org/|//snapshot-cloudflare.debian.org/|g' /etc/apt/sources.list.d/debian.sources; \
        fi; \
        sleep $((attempt * 15)); \
      done; \
    }; \
    apt_retry apt-get -o Acquire::Check-Valid-Until=false -o Acquire::Retries=5 update; \
    apt_retry apt-get -o Acquire::Retries=5 install --yes --no-install-recommends \
      bash-static=5.2.37-2+b10 \
      libc-bin=2.41-12+deb13u6 \
      libc-l10n=2.41-12+deb13u6 \
      libc6=2.41-12+deb13u6 \
      locales=2.41-12+deb13u6 \
      libpcre2-8-0=10.46-1~deb13u3 \
      libssl3t64=3.5.10-1~deb13u1 \
      libzstd1=1.5.7+dfsg-1+deb13u1 \
      login.defs=1:4.17.5-0+deb13u1 \
      passwd=1:4.17.5-0+deb13u1 \
      openssl=3.5.10-1~deb13u1 \
      openssl-provider-legacy=3.5.10-1~deb13u1; \
    grep -Fq 'exec gosu postgres "$BASH_SOURCE" "$@"' /usr/local/bin/docker-entrypoint.sh; \
    sed -i 's|exec gosu postgres|exec chroot --userspec=postgres:postgres --groups=postgres /|' /usr/local/bin/docker-entrypoint.sh; \
    ! grep -Fq 'gosu' /usr/local/bin/docker-entrypoint.sh; \
    rm -f /usr/local/bin/gosu; \
    dpkg --remove --force-depends --force-remove-essential --force-remove-protected \
      postgresql-17 postgresql-client-17 libpq5 \
      postgresql-common postgresql-client-common libjson-perl \
      perl libperl5.40 perl-modules-5.40 perl-base \
      gnupg gpg gpg-agent gpg-wks-client gpg-wks-server gpgconf gpgsm dirmngr pinentry-curses \
      gnupg-utils gnupg-l10n gpgv sqv apt libapt-pkg7.0 less zstd libllvm19 libedit2 \
      libsqlite3-0 \
      bash libreadline8t64 readline-common libtinfo6 ncurses-base libncursesw6 ncurses-bin \
      e2fsprogs mount util-linux login liblastlog2-2 libblkid1 libmount1 libsmartcols1 libuuid1 \
      libxml2 libxslt1.1 libldap2 \
      libgnutls30t64 ssl-cert \
      libgssapi-krb5-2 libkrb5-3 libk5crypto3 libkrb5support0 \
      systemd libsystemd-shared libsystemd0 libudev1 procps libproc2-0 \
      gzip bsdutils; \
    # The postgres 17.12 base image carries the systemd package (postgresql-common, removed above, depends on it): the init
    # system, its tools and its shared library. A container uses none of them, and their tools need the util-linux
    # libraries removed here, so they go too (1.14.0).
    # Debian 13 coreutils links libsystemd only for these three login-session
    # reporters. Nothing here has login sessions, so they go with libsystemd.
    # PAM's pam_issue/pam_limits/pam_timestamp also link it but are loaded
    # only by an interactive sign-in, which this container never performs.
    rm -f /usr/bin/pinky /usr/bin/users /usr/bin/who; \
    # GnuTLS was left behind as an unused library once LDAP, gnupg and apt went:
    # PostgreSQL uses OpenSSL. Removing it clears CVE-2026-88647 and
    # CVE-2026-88648, which Debian 13 has no fix for (1.6.0).
    ! dpkg-query -W libgnutls30t64 >/dev/null 2>&1; \
    test -z "$(find / -xdev -name 'libgnutls.so*' 2>/dev/null)"; \
    # Kerberos goes the same way (1.9.0). This PostgreSQL is built
    # --without-gssapi, and the base image's libpq5 that linked it is removed
    # above, so the four MIT Kerberos libraries were left unused -- and carried
    # 14 HIGH CVEs Debian 13 has no fix for. Nothing left may link them.
    for package in libgssapi-krb5-2 libkrb5-3 libk5crypto3 libkrb5support0; do \
      ! dpkg-query -W "$package" >/dev/null 2>&1; \
    done; \
    test -z "$(find / -xdev \( -name 'libkrb5*.so*' -o -name 'libgssapi_krb5.so*' -o -name 'libk5crypto.so*' \) 2>/dev/null)"; \
    test -z "$(find /opt/lospor-postgresql /usr/bin /usr/sbin /usr/local/bin /usr/lib /lib -xdev -type f \( -perm -u+x -o -name '*.so*' \) \
      -exec sh -c 'ldd "$1" 2>/dev/null | grep -Eq "lib(gssapi_krb5|krb5|k5crypto|krb5support)\." && echo "$1"' _ {} \; 2>/dev/null)"; \
    # The base image's throwaway "snakeoil" key and certificate, generated by
    # ssl-cert and not owned by it, so removing the package leaves them. Nothing
    # here configures TLS with them; the database is reachable only on the
    # internal networks (1.6.0).
    rm -f /etc/ssl/private/ssl-cert-snakeoil.key /etc/ssl/certs/ssl-cert-snakeoil.pem; \
    test -z "$(find / -xdev -name '*snakeoil*' 2>/dev/null)"; \
    ln -s /bin/bash-static /usr/local/bin/bash; \
    ln -s /bin/bash-static /bin/bash; \
    ! command -v postgres; \
    ! command -v psql; \
    ! command -v perl; \
    ! command -v busctl; \
    ! dpkg-query -W systemd >/dev/null 2>&1; \
    ! command -v setpriv; \
    ! command -v gzip; \
    ! command -v infocmp; \
    ! ldd /usr/local/bin/bash 2>&1 | grep -Fq 'libtinfo'; \
    chroot --userspec=postgres:postgres --groups=postgres / true

COPY --from=source-builder /opt/lospor-postgresql /opt/lospor-postgresql

ENV PATH=/opt/lospor-postgresql/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin \
    LANG=en_US.utf8 \
    PG_MAJOR=17 \
    PG_VERSION=17.12 \
    PGDATA=/var/lib/postgresql/data

RUN set -eux; \
    LD_LIBRARY_PATH=/opt/lospor-postgresql/lib \
      dpkg --remove --force-depends libacl1 zlib1g; \
    ln -s /opt/lospor-postgresql/lib/libacl.so.1 /lib/x86_64-linux-gnu/libacl.so.1; \
    # Debian 13's OpenSSL 3.5 links zlib for certificate compression. Resolve
    # it to the same checksummed zlib 1.4 PostgreSQL uses, exactly as libacl
    # is resolved above, rather than reinstalling Debian's zlib.
    ln -s /opt/lospor-postgresql/lib/libz.so.1 /lib/x86_64-linux-gnu/libz.so.1; \
    rm -f /usr/bin/dpkg-deb; \
    rm -rf /var/lib/apt/lists/* /var/cache/apt/*; \
    postgres --version | grep -Eq ' 17\.12( |$)'; \
    psql --version | grep -Eq ' 17\.12( |$)'; \
    pg_dump --version | grep -Eq ' 17\.12( |$)'; \
    pg_restore --version | grep -Eq ' 17\.12( |$)'; \
    ! ldd "$(command -v postgres)" | grep -Eq 'lib(xml2|ldap)'; \
    ! ldd "$(command -v psql)" | grep -Eq 'lib(xml2|ldap|readline|tinfo)'; \
    ldd "$(command -v postgres)" | grep -Fq '/opt/lospor-postgresql/lib/libz.so.1'; \
    ldd "$(command -v pg_dump)" | grep -Fq '/opt/lospor-postgresql/lib/libz.so.1'; \
    test ! -e /lib/x86_64-linux-gnu/libxml2.so.2; \
    test ! -e /lib/x86_64-linux-gnu/libldap.so.2; \
    test "$(readlink -f /lib/x86_64-linux-gnu/libz.so.1)" = "$(readlink -f /opt/lospor-postgresql/lib/libz.so.1)"; \
    ! dpkg-query -W zlib1g >/dev/null 2>&1; \
    ldd /usr/lib/x86_64-linux-gnu/libcrypto.so.3 | grep -Fq 'libz.so.1 => /lib/x86_64-linux-gnu/libz.so.1'; \
    test ! -e /lib/x86_64-linux-gnu/libtinfo.so.6; \
    test "$(readlink -f /lib/x86_64-linux-gnu/libacl.so.1)" = "$(readlink -f /opt/lospor-postgresql/lib/libacl.so.1)"; \
    ldd /usr/bin/cp | grep -Fq 'libacl.so.1'; \
    ldd /usr/bin/mv | grep -Fq 'libacl.so.1'; \
    ldd /usr/bin/sed | grep -Fq 'libacl.so.1'; \
    ldd /usr/bin/tar | grep -Fq 'libacl.so.1'; \
    test -s /opt/lospor-postgresql/lib/libz.so.1.4; \
    test -s /opt/lospor-postgresql/share/lospor-build/builder-packages.txt; \
    test -s /opt/lospor-postgresql/share/lospor-build/sources.txt; \
    test -s /opt/lospor-postgresql/share/extension/pg_trgm.control; \
    test -s /opt/lospor-postgresql/share/extension/pgcrypto.control; \
    test -s /var/lib/dpkg/status; \
    for command_name in bash sh awk cat chmod chown cp cut date df dirname find flock grep head id ln ls mkdir mktemp mv openssl rm rmdir sed sha256sum sleep sort sync tail tr true wc chroot; do \
      command -v "$command_name" >/dev/null; \
    done; \
    flock -n /tmp/lospor-flock-smoke.lock true; \
    date -u -d '@0' +%Y-%m-%dT%H:%M:%SZ | grep -Fxq 1970-01-01T00:00:00Z; \
    smoke_dir="$(mktemp -d)"; \
    printf 'alpha\n' > "$smoke_dir/source"; \
    cp "$smoke_dir/source" "$smoke_dir/copied"; \
    mv "$smoke_dir/copied" "$smoke_dir/moved"; \
    test "$(sed 's/alpha/beta/' "$smoke_dir/moved")" = beta; \
    test "$(awk '{ print $1 }' "$smoke_dir/moved")" = alpha; \
    test "$(find "$smoke_dir" -name moved -type f)" = "$smoke_dir/moved"; \
    test "$(sha256sum "$smoke_dir/moved" | awk '{ print length($1) }')" = 64; \
    tar -cf "$smoke_dir/archive.tar" -C "$smoke_dir" moved; \
    mkdir "$smoke_dir/extracted"; \
    tar -xf "$smoke_dir/archive.tar" -C "$smoke_dir/extracted"; \
    grep -Fxq alpha "$smoke_dir/extracted/moved"; \
    openssl dgst -sha256 -hmac fixture "$smoke_dir/moved" | grep -Eq '[0-9a-f]{64}$'; \
    df -Pk "$smoke_dir" | awk 'NR == 2 { exit ($4 ~ /^[0-9]+$/ ? 0 : 1) }'; \
    sync -f "$smoke_dir/moved"; \
    rmdir "$smoke_dir/extracted" 2>/dev/null || true; \
    rm -rf "$smoke_dir"; \
    for library in $(find /lib /usr/lib /opt/lospor-postgresql/lib -xdev -name '*.so*' -type f 2>/dev/null); do \
      if ldd "$library" 2>&1 | grep -Fq 'libgnutls'; then \
        echo "$library still needs GnuTLS" >&2; \
        exit 1; \
      fi; \
    done; \
    for executable in /bin/* /usr/bin/* /usr/local/bin/* /opt/lospor-postgresql/bin/*; do \
      test -f "$executable" || continue; \
      if ldd "$executable" 2>&1 | grep -Fq 'not found'; then \
        echo "Missing shared library for $executable" >&2; \
        ldd "$executable" >&2 || true; \
        exit 1; \
      fi; \
    done

FROM scratch
COPY --from=runtime / /

LABEL org.opencontainers.image.base.name="docker.io/library/postgres:17.12-trixie" \
      org.lospor.build.debian-snapshot="20261126T000000Z" \
      org.lospor.build.runtime-debian-snapshot="20261216T000000Z" \
      org.lospor.build.postgresql-source-sha256="9cf136a703d8ee2f83465c43be4e9e8e7930c82b0bfba13be7e2537be769ac55" \
      org.lospor.build.zlib-source-sha256="4f11c512053d7bab8d9e9b89bde3575add3e4c50a383b42ef6cb837035fc5a7c" \
      org.lospor.build.acl-source-sha256="e661131456d2708a01c614a0f400e11d7d1bfaeb6f3e74b75bb980b72f0161a3"

ENV PATH=/opt/lospor-postgresql/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin \
    LANG=en_US.utf8 \
    PG_MAJOR=17 \
    PG_VERSION=17.12 \
    PGDATA=/var/lib/postgresql/data

VOLUME /var/lib/postgresql/data
EXPOSE 5432
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["postgres"]
STOPSIGNAL SIGINT
