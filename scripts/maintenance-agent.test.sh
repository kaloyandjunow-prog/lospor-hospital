#!/bin/sh
set -eu

# The agent really chowns the request it consumes to root, so like the update
# agent suite this runs as root or through passwordless sudo.
if [ "$(id -u)" != 0 ]; then
  if sudo -n true 2>/dev/null; then
    exec sudo -n -E sh "$0" "$@"
  fi
  if [ "${HOSPITAL_REQUIRE_FULL_UPDATE_TESTS:-0}" = 1 ]; then
    printf 'Bail out! the maintenance agent needs root (or passwordless sudo) and HOSPITAL_REQUIRE_FULL_UPDATE_TESTS=1.\n'
    exit 1
  fi
  printf '1..0 # SKIP the maintenance agent suite needs root or passwordless sudo\n'
  exit 0
fi
command -v flock >/dev/null 2>&1 || { printf '1..0 # SKIP the maintenance agent suite needs flock\n'; exit 0; }

root="$(CDPATH= cd -- "$(dirname "$0")/.." && pwd -P)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT HUP INT TERM
tests=0
ok() { tests=$((tests + 1)); printf 'ok %s - %s\n' "$tests" "$1"; }
fail() { echo "FAIL: $1" >&2; [ ! -f "$work/out" ] || sed 's/^/    /' "$work/out" >&2; exit 1; }

site="$work/site"; home="$site/.lospor-home"; scripts="$site/scripts"
requests="$home/.data/runtime/update/requests"
state="$home/.data/runtime/update/state"
private="$home/.data/update-private"
mkdir -p "$scripts" "$work/zoneinfo/Europe"
: > "$work/zoneinfo/Europe/Sofia"
for name in installed-release-state.sh operator-locale.sh update-pipeline-lib.sh terminology-agent-lib.sh \
    site-config.sh secrets-escrow-lib.sh maintenance-agent-lib.sh auto-update-lib.sh update-agent-loop.sh; do
  cp "$root/scripts/$name" "$scripts/$name"
done
for name in check-for-update.sh terminology-host-operation.sh; do printf '#!/bin/sh\nexit 0\n' > "$scripts/$name"; done
cat > "$scripts/backup-now.sh" <<'STUB'
#!/bin/sh
echo "backup-now${*:+ $*}" >> "$AGENT_CALLS"
exit "${BACKUP_EXIT:-0}"
STUB
cat > "$scripts/restore-backup.sh" <<'STUB'
#!/bin/sh
echo "restore-backup $*" >> "$AGENT_CALLS"
exit "${RESTORE_EXIT:-0}"
STUB
cat > "$scripts/offhost-copy.sh" <<'STUB'
#!/bin/sh
echo "offhost-copy $*" >> "$AGENT_CALLS"
exit "${OFFHOST_EXIT:-0}"
STUB
cat > "$scripts/host-os-maintenance.sh" <<'STUB'
#!/bin/sh
echo "host-os-maintenance $*" >> "$AGENT_CALLS"
case "$1" in
  # The unit is still working for as many asks as the file says, then it has ended.
  unit-active)
    left="$(cat "$AGENT_CALLS.active" 2>/dev/null || echo 0)"
    [ "$left" -gt 0 ] || exit 1
    echo $((left - 1)) > "$AGENT_CALLS.active"
    exit 0 ;;
  recorded-since) printf '%s
' "${HOST_OS_RECORDED:-}"; exit 0 ;;
esac
exit "${HOST_OS_EXIT:-0}"
STUB
cat > "$scripts/losporctl.sh" <<'STUB'
#!/bin/sh
home="$(CDPATH= cd -- "$(dirname "$0")/../.lospor-home" && pwd -P)"
echo "losporctl $*" >> "$AGENT_CALLS"
[ "$1" != config ] || exit "${CERTIFICATE_EXIT:-0}"
[ "${BUNDLE_EXIT:-0}" = 0 ] || exit "$BUNDLE_EXIT"
mkdir -p "$home/.data/support"
printf '{"schemaVersion":1,"bundleType":"lospor-hospital-support","createdAt":"2026-09-13T08:30:00Z","release":"1.4.0"}\n' \
  > "$home/.data/support/lospor-support-20260913T083000Z.json"
STUB
cat > "$scripts/rotate-operational-secrets.sh" <<'ROTATE'
#!/bin/sh
home="$(CDPATH= cd -- "$(dirname "$0")/../.lospor-home" && pwd -P)"
echo "rotate-operational-secrets $*" >> "$AGENT_CALLS"
case "$1" in
  prepare)
    [ "${ROTATE_PREPARE_BUSY:-0}" != 1 ] || { echo UPDATE_MAINTENANCE_BUSY >&2; exit 1; }
    [ "${ROTATE_PREPARE_EXIT:-0}" = 0 ] || exit "$ROTATE_PREPARE_EXIT"
    mkdir -p "$home/secrets/rotation/pending" ;;
  commit)
    # A rotation that rolls back removes the pending transaction itself; one
    # that cannot prove its rollback leaves it for a person.
    [ "${ROTATE_COMMIT_LEAVES_PENDING:-0}" = 1 ] || rm -rf "$home/secrets/rotation/pending"
    exit "${ROTATE_COMMIT_EXIT:-0}" ;;
esac
ROTATE
cat > "$scripts/apply-site-config.sh" <<'STUB'
#!/bin/sh
home="$(CDPATH= cd -- "$(dirname "$0")/../.lospor-home" && pwd -P)"
echo "apply-site-config $*" >> "$AGENT_CALLS"
cp "$home/site.env" "$AGENT_APPLIED"
if [ -f "$home/advanced.env" ]; then cp "$home/advanced.env" "$AGENT_APPLIED.advanced"; else rm -f "$AGENT_APPLIED.advanced"; fi
# A rollback of an advanced change restores the running values itself.
[ "${APPLY_RESTORES_ADVANCED:-0}" != 1 ] || cp "$(ls "$home"/.data/update-private/maintenance/advanced.env.before.*)" "$home/advanced.env"
# A rollback restores the running settings itself before it exits 1.
[ "${APPLY_RESTORES:-0}" != 1 ] || cp "$(ls "$home"/.data/update-private/maintenance/site.env.before.*)" "$home/site.env"
[ "${APPLY_BUSY:-0}" != 1 ] || echo UPDATE_MAINTENANCE_BUSY >&2
exit "${APPLY_EXIT:-0}"
STUB

site_env='LOSPOR_DEFAULT_LOCALE=en
HOSPITAL_CLINICAL_DOMAIN=clinical.example.org
HOSPITAL_TLS_MODE=local
HOSPITAL_RESEARCH_ALLOWED_CIDRS="10.20.30.0/24"
HOSPITAL_STATUS_ALLOWED_CIDRS="10.20.40.0/24"
HOSPITAL_SUPPORT_URL=
AUTH_EMAIL_FROM_NAME=LOSPOR'

reset_state() {
  rm -rf "$home" "$work/calls" "$work/applied"
  mkdir -p "$requests" "$state" "$home/backups"
  printf '%s\n' "$site_env" > "$home/site.env"
  chmod 600 "$home/site.env"
  : > "$work/calls"
}
now() { date -u +%s; }
operator=status-operator-0123456789abcdef
request() {
  printf 'LOSPOR-HOSPITAL-MAINTENANCE-REQUEST-V1\t%s\t%s\t%s\t%s\t%s\n' "$1" "$2" "$3" "${4:-$(now)}" "$operator" \
    > "$requests/maintenance.request.v1.tsv"
}
run_agent() {
  env AGENT_CALLS="$work/calls" AGENT_APPLIED="$work/applied" HOSPITAL_UPDATE_AGENT_ONESHOT=1 \
    HOSPITAL_UPDATE_TEST_ONLY=1 HOSPITAL_UPDATE_TEST_ZONEINFO_ROOT="$work/zoneinfo" \
    HOSPITAL_UPDATE_AGENT_POLL_SECONDS=5 HOSPITAL_UPDATE_CHECK_INTERVAL_SECONDS=999999 \
    HOSPITAL_UPDATE_TIMEZONE=Europe/Sofia "$@" sh "$scripts/update-agent-loop.sh" > "$work/out" 2>&1 || true
}
projection() { cat "$state/maintenance-agent.v1.json"; }
code() { sed -n 's/.*"resultCode":"\([A-Z0-9_]*\)".*/\1/p' "$state/maintenance-agent.v1.json"; }
id1=11111111111111111111111111111111
id2=22222222222222222222222222222222

# 1. A backup request runs the backup once, and a replay of it runs nothing.
reset_state
request backup "$id1" -
run_agent
grep -qx 'backup-now' "$work/calls" || fail "a backup request did not run the backup"
[ "$(code)" = MAINTENANCE_BACKUP_COMPLETED ] || fail "a completed backup was not projected"
[ ! -e "$requests/maintenance.request.v1.tsv" ] || fail "the backup request was not consumed"
: > "$work/calls"
request backup "$id1" -
run_agent
[ ! -s "$work/calls" ] || fail "a replayed backup request ran again"
[ "$(code)" = MAINTENANCE_REQUEST_REPLAYED ] || fail "a replayed request was not refused as such"
ok "a backup request runs once, and its replay is refused"

# 2. A request found long after it was made is refused, not run.
reset_state
request backup "$id1" - "$(( $(now) - 3600 ))"
run_agent
[ ! -s "$work/calls" ] || fail "an hour-old request ran"
[ "$(code)" = MAINTENANCE_REQUEST_EXPIRED ] || fail "an hour-old request was not refused as expired"
ok "a request found an hour later is refused as expired"

# 3. A drill with no backup says so; with backups it drills the newest and keeps evidence.
reset_state
request drill "$id1" -
run_agent
[ "$(code)" = MAINTENANCE_DRILL_NO_BACKUP ] || fail "a drill with no backup was not refused as such"
reset_state
mkdir "$home/backups/lospor-20260912T232632Z-PcfT8hOm.backup" "$home/backups/lospor-20260913T072635Z-W3UVqwGn.backup"
request drill "$id1" -
run_agent
grep -qx 'restore-backup --drill backups/lospor-20260913T072635Z-W3UVqwGn.backup' "$work/calls" \
  || fail "the drill did not restore the newest backup with --drill"
[ "$(code)" = MAINTENANCE_DRILL_PASSED ] || fail "a passed drill was not projected"
request drill "$id2" -
RESTORE_EXIT=1 run_agent
[ "$(code)" = MAINTENANCE_DRILL_FAILED ] || fail "a failed drill was not projected"
python3 - "$state/maintenance-agent.v1.json" <<'PY' || fail "the drill evidence is not in the projection"
import json, sys
drills = json.load(open(sys.argv[1]))["drills"]
assert [d["result"] for d in drills] == ["passed", "failed"], drills
assert all(d["backup"] == "lospor-20260913T072635Z-W3UVqwGn.backup" for d in drills), drills
PY
ok "a drill restores the newest backup and keeps passed and failed evidence"

propose() {
  printf '%s\n' "$1" > "$requests/site-config.proposal.v1.env"
  request config "$2" "${3:-$(sha256sum "$requests/site-config.proposal.v1.env" | awk '{print $1}')}"
}
support_changed="$(printf '%s\n' "$site_env" | sed 's|^HOSPITAL_SUPPORT_URL=$|HOSPITAL_SUPPORT_URL=mailto:it@example.org|')"

# 4. A settings change Status may make is written to site.env and applied.
reset_state
propose "$support_changed" "$id1"
run_agent
grep -qx 'apply-site-config --yes' "$work/calls" || fail "the settings change was not applied"
grep -qx 'HOSPITAL_SUPPORT_URL=mailto:it@example.org' "$work/applied" || fail "apply did not see the proposed settings"
grep -qx 'HOSPITAL_SUPPORT_URL=mailto:it@example.org' "$home/site.env" || fail "the applied change did not stay in site.env"
[ "$(code)" = MAINTENANCE_CONFIG_APPLIED ] || fail "an applied change was not projected"
[ ! -e "$requests/site-config.proposal.v1.env" ] || fail "the proposal was left in the request directory"
ok "a settings change Status may make is applied through apply-site-config"

# 5-7. What Status may not change, a proposal that is not the one confirmed, and a secret are refused untouched.
refused() {
  description="$1"; expected="$2"
  run_agent
  [ ! -s "$work/calls" ] || fail "$description: apply ran"
  [ "$(cat "$home/site.env")" = "$site_env" ] || fail "$description: site.env changed"
  [ "$(code)" = "$expected" ] || fail "$description: expected $expected, got $(code)"
  ok "$description is refused and nothing changes"
}
reset_state
propose "$(printf '%s\n' "$site_env" | sed 's|clinical.example.org|other.example.org|')" "$id1"
refused "a change to the clinical name" MAINTENANCE_CONFIG_CONSOLE_ONLY
reset_state
propose "$support_changed" "$id1" "$(printf 'a%.0s' $(seq 64))"
refused "a proposal that is not the one confirmed" MAINTENANCE_CONFIG_PROPOSAL_MISMATCH
reset_state
propose "$(printf '%s\nHOSPITAL_POSTGRES_PASSWORD=typed\n' "$site_env")" "$id1"
refused "a proposal carrying a secret" MAINTENANCE_CONFIG_INVALID

# 7b. The switch that opens every private network may be turned off from Status, never on.
reset_state
printf '%s\nHOSPITAL_NETWORK_ALLOW_ALL_PRIVATE=confirmed\n' "$site_env" > "$home/site.env"
propose "$(printf '%s\nHOSPITAL_NETWORK_ALLOW_ALL_PRIVATE=\n' "$site_env")" "$id1"
run_agent
[ "$(code)" = MAINTENANCE_CONFIG_APPLIED ] && grep -qx 'HOSPITAL_NETWORK_ALLOW_ALL_PRIVATE=' "$home/site.env" \
  || fail "turning the all-private switch off from Status was not applied"
ok "Status may turn the all-private-networks switch off"
reset_state
propose "$(printf '%s\nHOSPITAL_NETWORK_ALLOW_ALL_PRIVATE=confirmed\n' "$site_env")" "$id1"
refused "turning the all-private-networks switch on" MAINTENANCE_CONFIG_CONSOLE_ONLY

# 8. A refused apply puts the running settings back; a rollback is reported as one.
reset_state
propose "$support_changed" "$id1"
APPLY_EXIT=1 run_agent
[ "$(cat "$home/site.env")" = "$site_env" ] || fail "a refused apply left the proposal in site.env"
[ "$(code)" = MAINTENANCE_CONFIG_REFUSED ] || fail "a refused apply was not projected as refused"
reset_state
propose "$support_changed" "$id1"
APPLY_EXIT=1 APPLY_BUSY=1 run_agent
[ "$(code)" = MAINTENANCE_BUSY ] || fail "a busy maintenance lock was not reported as busy"
reset_state
propose "$support_changed" "$id1"
APPLY_EXIT=1 APPLY_RESTORES=1 run_agent
[ "$(cat "$home/site.env")" = "$site_env" ] || fail "a rolled-back change did not end on the running settings"
[ "$(code)" = MAINTENANCE_CONFIG_ROLLED_BACK ] || fail "a rollback was not projected as one"
reset_state
propose "$support_changed" "$id1"
APPLY_EXIT=3 run_agent
grep -q '"phase":"needs-operator"' "$state/maintenance-agent.v1.json" \
  && [ "$(code)" = MAINTENANCE_CONFIG_RECOVERY_REQUIRED ] || fail "a failed rollback did not need an operator"
ok "refused, busy, rolled-back and unrecoverable applies are each reported truthfully"

# 8b. Off-host copies: a destination Status proposed is configured with exactly
#     its fixed fields, anything else is refused, and a busy lock is reported.
offhost_propose() {
  printf '%s' "$1" > "$requests/offhost.proposal.v1.conf"
  request offhost-config "$2" "$(sha256sum "$requests/offhost.proposal.v1.conf" | awk '{print $1}')"
}
reset_state
offhost_propose 'type=sftp
host=backup.hospital.test
port=2222
user=lospor
directory=lospor-backups
' "$id1"
run_agent
grep -qx 'offhost-copy configure sftp backup.hospital.test 2222 lospor lospor-backups' "$work/calls" \
  || fail "an SFTP destination was not configured with its exact fields"
[ "$(code)" = MAINTENANCE_OFFHOST_CONFIGURED ] || fail "a configured destination was not projected"
reset_state
offhost_propose 'type=mount
path=/mnt/lospor-backups
command=rm -rf /
' "$id1"
run_agent
[ ! -s "$work/calls" ] && [ "$(code)" = MAINTENANCE_CONFIG_PROPOSAL_MISMATCH ] || fail "a proposal with an extra field was acted on"
reset_state
request offhost-test "$id1" -
run_agent
grep -qx 'offhost-copy test' "$work/calls" && [ "$(code)" = MAINTENANCE_OFFHOST_TEST_PASSED ] || fail "a connection test was not run and reported"
reset_state
request offhost-drill "$id1" -
OFFHOST_EXIT=75 run_agent
[ "$(code)" = MAINTENANCE_BUSY ] || fail "a deferred off-host drill was not reported as busy"
reset_state
request offhost-drill "$id1" -
OFFHOST_EXIT=1 run_agent
[ "$(code)" = MAINTENANCE_OFFHOST_DRILL_FAILED ] || fail "a failed off-host drill was not reported"
reset_state
request offhost-disable "$id1" -
run_agent
grep -qx 'offhost-copy disable' "$work/calls" && [ "$(code)" = MAINTENANCE_OFFHOST_DISABLED ] || fail "turning off-host copies off was not run and reported"
reset_state
offhost_propose 'type=mount
path=/mnt/lospor-backups
' "$id1"
OFFHOST_EXIT=3 run_agent
[ "$(code)" = MAINTENANCE_OFFHOST_CUSTOM_HOOK ] || fail "a setup refused beside a custom script was not reported as such"
ok "off-host destinations, tests, drills and turning off requested from Status run with fixed fields only"

# 8c. A hospital certificate proposed from Status: the agent checks it as if
#     Status had checked nothing, and only a good one reaches losporctl.
certs="$work/certs"
rm -rf "$certs"; mkdir -p "$certs"
certificate_authority() {
  openssl req -x509 -newkey rsa:2048 -nodes -days 3650 -subj "/CN=$1" \
    -keyout "$certs/$1.key" -out "$certs/$1.pem" >/dev/null 2>&1
}
certificate_leaf() { # name authority days names...
  leaf="$1"; authority="$2"; days="$3"; shift 3
  san="$(printf 'DNS:%s,' "$@")"; san="${san%,}"
  openssl req -newkey rsa:2048 -nodes -subj "/CN=$1" -keyout "$certs/$leaf.key" -out "$certs/$leaf.csr" >/dev/null 2>&1
  printf 'subjectAltName=%s\n' "$san" > "$certs/$leaf.ext"
  openssl x509 -req -in "$certs/$leaf.csr" -CA "$certs/$authority.pem" -CAkey "$certs/$authority.key" -CAcreateserial \
    -days "$days" -extfile "$certs/$leaf.ext" -out "$certs/$leaf.pem" >/dev/null 2>&1
}
command -v openssl >/dev/null 2>&1 || fail "the certificate tests need openssl"
certificate_authority authority-a
certificate_authority authority-b
certificate_leaf good authority-a 200 clinical.example.org research.example.org
certificate_leaf wildcard authority-a 200 '*.example.org'
certificate_leaf short authority-a 10 clinical.example.org research.example.org
certificate_leaf narrow authority-a 200 clinical.example.org
certificate_propose() { # chain key authority id
  { echo LOSPOR-HOSPITAL-CERTIFICATE-PROPOSAL-V1; echo '#chain'; cat "$1"; echo '#key'; cat "$2"; echo '#authority'; cat "$3"; } \
    > "$requests/certificate.proposal.v1.pem"
  request certificate "$4" "$(sha256sum "$requests/certificate.proposal.v1.pem" | awk '{print $1}')"
}
certificate_reset() {
  reset_state
  printf 'HOSPITAL_RESEARCH_DOMAIN=research.example.org\n' >> "$home/site.env"
}
certificate_reset
certificate_propose "$certs/good.pem" "$certs/good.key" "$certs/authority-a.pem" "$id1"
run_agent
grep -Eq '^losporctl config certificate operator .*/chain\.pem .*/key\.pem .*/secrets/tls/authority-[a-f0-9]{16}\.pem --yes$' "$work/calls" \
  || fail "a good certificate was not installed through losporctl"
[ "$(code)" = MAINTENANCE_CERTIFICATE_INSTALLED ] || fail "an installed certificate was not projected (got $(code))"
cmp -s "$certs/authority-a.pem" "$(ls "$home"/secrets/tls/authority-*.pem)" || fail "the authority was not kept under its digest"
[ -z "$(ls "$private/maintenance" | grep '^certificate\.')" ] || fail "the private key was left in the agent directory"
[ ! -e "$requests/certificate.proposal.v1.pem" ] || fail "the proposal was left where Status can read it"
certificate_reset
certificate_propose "$certs/wildcard.pem" "$certs/wildcard.key" "$certs/authority-a.pem" "$id1"
run_agent
[ "$(code)" = MAINTENANCE_CERTIFICATE_INSTALLED ] || fail "a wildcard certificate covering both names was refused (got $(code))"
certificate_refused() { # description code chain key authority
  certificate_reset
  certificate_propose "$3" "$4" "$5" "$id1"
  run_agent
  ! grep -q '^losporctl' "$work/calls" || fail "$1 reached losporctl"
  [ "$(code)" = "$2" ] || fail "$1 was not refused as $2 (got $(code))"
}
certificate_refused "a key for another certificate" MAINTENANCE_CERTIFICATE_KEY_MISMATCH "$certs/good.pem" "$certs/short.key" "$certs/authority-a.pem"
certificate_refused "a certificate from another authority than the one named" MAINTENANCE_CERTIFICATE_UNTRUSTED "$certs/good.pem" "$certs/good.key" "$certs/authority-b.pem"
certificate_refused "a certificate ending within 30 days" MAINTENANCE_CERTIFICATE_EXPIRING "$certs/short.pem" "$certs/short.key" "$certs/authority-a.pem"
certificate_refused "a certificate missing the research name" MAINTENANCE_CERTIFICATE_NAMES "$certs/narrow.pem" "$certs/narrow.key" "$certs/authority-a.pem"
printf 'not a certificate\n' > "$certs/junk.pem"
certificate_refused "a file that is not a certificate" MAINTENANCE_CERTIFICATE_MALFORMED "$certs/junk.pem" "$certs/good.key" "$certs/authority-a.pem"
certificate_reset
certificate_propose "$certs/good.pem" "$certs/good.key" "$certs/authority-a.pem" "$id1"
printf '\n' >> "$requests/certificate.proposal.v1.pem"
run_agent
[ "$(code)" = MAINTENANCE_CONFIG_PROPOSAL_MISMATCH ] && ! grep -q '^losporctl' "$work/calls" \
  || fail "a proposal changed after its request was acted on"
certificate_reset
certificate_propose "$certs/good.pem" "$certs/good.key" "$certs/authority-a.pem" "$id1"
CERTIFICATE_EXIT=1 run_agent
[ "$(code)" = MAINTENANCE_CERTIFICATE_ROLLED_BACK ] || fail "a certificate doctor refused was not reported as rolled back"
certificate_reset
certificate_propose "$certs/good.pem" "$certs/good.key" "$certs/authority-a.pem" "$id1"
CERTIFICATE_EXIT=3 run_agent
[ "$(code)" = MAINTENANCE_CONFIG_RECOVERY_REQUIRED ] || fail "a certificate that left the appliance unhealthy did not ask for a person"
ok "a hospital certificate from Status is checked on the host, and only a good one is installed"

# 8d. Status is shown the public facts of the certificate in use, never the key.
certificate_reset
sed -i 's/^HOSPITAL_TLS_MODE=.*/HOSPITAL_TLS_MODE=operator/' "$home/site.env"
mkdir -p "$home/secrets/tls"
cp "$certs/good.pem" "$home/secrets/tls/fullchain.pem"
cp "$certs/good.key" "$home/secrets/tls/private.key"
run_agent
grep -q '"mode":"operator","names":\["clinical.example.org","research.example.org"\],"issuer":"authority-a","notAfter":"20[0-9-]*T[0-9:]*Z"' "$state/certificate.v1.json" \
  || fail "the certificate facts were not projected: $(cat "$state/certificate.v1.json" 2>/dev/null)"
! grep -q PRIVATE "$state/certificate.v1.json" || fail "the projection carried key material"
certificate_reset
run_agent
grep -q '"mode":"local","names":\[\],"issuer":null,"notAfter":null' "$state/certificate.v1.json" \
  || fail "a temporary certificate was not projected as such"
ok "Status is shown the kind, names, issuer and end of the certificate in use"


# 9. Status sees every site setting and which ones it may change.
reset_state
run_agent
python3 - "$state/site-config.v1.json" <<'PY' || fail "the site-settings projection is wrong"
import json, sys
settings = json.load(open(sys.argv[1]))["settings"]
assert settings["HOSPITAL_STATUS_ALLOWED_CIDRS"] == {"value": "10.20.40.0/24", "editable": True}, settings
assert settings["HOSPITAL_CLINICAL_DOMAIN"] == {"value": "clinical.example.org", "editable": False}, settings
assert settings["HOSPITAL_SUPPORT_URL"] == {"value": "", "editable": True}, settings
PY
ok "Status is shown every site setting and which it may change"

# 10. A settings change interrupted part way needs a person; a backup does not.
reset_state
mkdir -p "$private/maintenance"
printf 'LOSPOR-HOSPITAL-MAINTENANCE-TRANSITION-V1\t%s\tRUNNING\tconfig\t%s\tMAINTENANCE_RUNNING\t%s\n' "$(now)" "$id1" "$operator" \
  > "$private/maintenance/transition.v1.tsv"
run_agent
[ "$(code)" = MAINTENANCE_CONFIG_INTERRUPTED ] && grep -q '"phase":"needs-operator"' "$state/maintenance-agent.v1.json" \
  || fail "an interrupted settings change did not need an operator"
reset_state
mkdir -p "$private/maintenance"
printf 'LOSPOR-HOSPITAL-MAINTENANCE-TRANSITION-V1\t%s\tRUNNING\tbackup\t%s\tMAINTENANCE_RUNNING\t%s\n' "$(now)" "$id1" "$operator" \
  > "$private/maintenance/transition.v1.tsv"
run_agent
[ "$(code)" = MAINTENANCE_INTERRUPTED ] && grep -q '"phase":"failed"' "$state/maintenance-agent.v1.json" \
  || fail "an interrupted backup was not simply reported as failed"
ok "an interrupted settings change needs a person, an interrupted backup does not"

# 11. The update window comes from the appliance's settings, and a change restarts the agent.
reset_state
printf 'HOSPITAL_UPDATE_WINDOW_START=01:00\nHOSPITAL_UPDATE_WINDOW_END=02:00\n' > "$home/.env"
env AGENT_CALLS="$work/calls" HOSPITAL_UPDATE_TEST_ONLY=1 HOSPITAL_UPDATE_TEST_ZONEINFO_ROOT="$work/zoneinfo" \
  HOSPITAL_UPDATE_AGENT_POLL_SECONDS=5 HOSPITAL_UPDATE_CHECK_INTERVAL_SECONDS=999999 \
  HOSPITAL_UPDATE_TIMEZONE=Europe/Sofia HOSPITAL_UPDATE_WINDOW_START=20:00 HOSPITAL_UPDATE_WINDOW_END=06:00 \
  sh "$scripts/update-agent-loop.sh" > "$work/out" 2>&1 &
agent_pid=$!
sleep 2
printf 'HOSPITAL_UPDATE_WINDOW_START=03:00\nHOSPITAL_UPDATE_WINDOW_END=04:00\n' > "$home/.env"
waited=0
while kill -0 "$agent_pid" 2>/dev/null && [ "$waited" -lt 20 ]; do sleep 1; waited=$((waited + 1)); done
if kill -0 "$agent_pid" 2>/dev/null; then kill "$agent_pid"; fail "the agent kept running with an outdated update window"; fi
wait "$agent_pid" || fail "the agent did not exit cleanly for a restart after the window changed"
ok "a changed update window makes the agent exit so systemd starts it with the new window"

# 12. Advanced settings: only advanced keys inside their limits are written and
#     applied; an empty proposal returns every value to its default; a refused
#     apply puts the running values back.
advanced_propose() {
  printf '%s' "$1" > "$requests/advanced.proposal.v1.env"
  request advanced "$2" "$(sha256sum "$requests/advanced.proposal.v1.env" | awk '{print $1}')"
}
reset_state
advanced_propose '# Advanced settings proposed from Status.
HOSPITAL_BACKUP_INTERVAL_SECONDS=7200
' "$id1"
run_agent
grep -qx 'apply-site-config --yes' "$work/calls" || fail "an advanced change was not applied"
[ "$(cat "$work/applied.advanced")" = 'HOSPITAL_BACKUP_INTERVAL_SECONDS=7200' ] || fail "apply did not see exactly the advanced values"
[ "$(code)" = MAINTENANCE_ADVANCED_APPLIED ] || fail "an applied advanced change was not projected"
advanced_propose '# Advanced settings proposed from Status.
' "$id2"
run_agent
[ ! -e "$home/advanced.env" ] && [ ! -e "$work/applied.advanced" ] || fail "an empty proposal did not return every value to its default"
reset_state
advanced_propose 'HOSPITAL_BACKUP_INTERVAL_SECONDS=86400
' "$id1"
run_agent
[ ! -s "$work/calls" ] && [ ! -e "$home/advanced.env" ] && [ "$(code)" = MAINTENANCE_ADVANCED_INVALID ] || fail "a value past its limit was acted on"
reset_state
advanced_propose 'CRON_SECRET=1234567890
' "$id1"
run_agent
[ ! -s "$work/calls" ] && [ "$(code)" = MAINTENANCE_ADVANCED_INVALID ] || fail "a secret in an advanced proposal was acted on"
reset_state
printf 'HOSPITAL_BACKUP_DAILY_POINTS=21\n' > "$home/advanced.env"
advanced_propose 'HOSPITAL_BACKUP_DAILY_POINTS=30
' "$id1"
APPLY_EXIT=1 run_agent
[ "$(cat "$home/advanced.env")" = 'HOSPITAL_BACKUP_DAILY_POINTS=21' ] && [ "$(code)" = MAINTENANCE_CONFIG_REFUSED ] || fail "a refused advanced apply did not put the running values back"
reset_state
printf 'HOSPITAL_BACKUP_DAILY_POINTS=21\n' > "$home/advanced.env"
advanced_propose 'HOSPITAL_BACKUP_DAILY_POINTS=30
' "$id1"
APPLY_EXIT=1 APPLY_RESTORES_ADVANCED=1 run_agent
[ "$(cat "$home/advanced.env")" = 'HOSPITAL_BACKUP_DAILY_POINTS=21' ] && [ "$(code)" = MAINTENANCE_CONFIG_ROLLED_BACK ] || fail "a rolled-back advanced change was not reported as one"
ok "advanced settings are applied only inside their limits, and put back when refused"

# 13. Status sees each advanced value with its limits and default.
reset_state
printf 'HOSPITAL_BACKUP_INTERVAL_SECONDS=7200\n' > "$home/.env"
printf 'HOSPITAL_BACKUP_INTERVAL_SECONDS=7200\n' > "$home/advanced.env"
run_agent
python3 - "$state/site-config.v1.json" <<'PY' || fail "the advanced projection is wrong"
import json, sys
advanced = json.load(open(sys.argv[1]))["advanced"]
assert advanced["HOSPITAL_BACKUP_INTERVAL_SECONDS"] == {"value": 7200, "minimum": 3600, "maximum": 14400, "default": 14400, "overridden": True}, advanced
assert advanced["HOSPITAL_BACKUP_DAILY_POINTS"] == {"value": 14, "minimum": 14, "maximum": 90, "default": 14, "overridden": False}, advanced
assert len(advanced) == 10, advanced
PY
ok "Status is shown each advanced value with its limits, default and whether it is changed"

# 14. Ubuntu: security updates run through their unit; a restart takes a backup
#     first, is recorded, and only then is started.
reset_state
request os-update "$id1" -
run_agent
grep -qx 'host-os-maintenance run-unit security-update' "$work/calls" && [ "$(code)" = MAINTENANCE_OS_UPDATED ] || fail "security updates were not run and reported"
reset_state
request os-update "$id1" -
HOST_OS_EXIT=75 run_agent
[ "$(code)" = MAINTENANCE_BUSY ] || fail "busy security updates were not reported as busy"
reset_state
request os-update "$id1" -
HOST_OS_EXIT=1 run_agent
[ "$(code)" = MAINTENANCE_OS_UPDATE_FAILED ] || fail "failed security updates were not reported"
reset_state
request os-reboot "$id1" -
run_agent
[ "$(tr '\n' ';' < "$work/calls")" = 'backup-now;host-os-maintenance run-unit reboot-now;' ] \
  || fail "a restart did not back up first and then restart (got: $(tr '\n' ';' < "$work/calls"))"
[ "$(code)" = MAINTENANCE_OS_REBOOT_STARTED ] || fail "a started restart was not recorded before it began"
reset_state
request os-reboot "$id1" -
BACKUP_EXIT=1 run_agent
! grep -q 'reboot-now' "$work/calls" && [ "$(code)" = MAINTENANCE_OS_REBOOT_BACKUP_FAILED ] || fail "the server restarted after its backup failed"
ok "Ubuntu updates run through their unit, and a restart happens only after a backup"

# 14a. A check and a full server update from the Updates page run through their units (1.11.0).
reset_state
request os-check "$id1" -
run_agent
grep -qx 'host-os-maintenance run-unit check' "$work/calls" && [ "$(code)" = MAINTENANCE_OS_CHECKED ] || fail "a check was not run and reported"
reset_state
request os-check "$id1" -
HOST_OS_EXIT=1 run_agent
[ "$(code)" = MAINTENANCE_OS_CHECK_FAILED ] || fail "a failed check was not reported"
reset_state
request os-upgrade "$id1" -
run_agent
grep -qx 'host-os-maintenance run-unit upgrade' "$work/calls" && [ "$(code)" = MAINTENANCE_OS_UPGRADED ] || fail "a server update was not run and reported"
reset_state
request os-upgrade "$id1" -
HOST_OS_EXIT=75 run_agent
[ "$(code)" = MAINTENANCE_BUSY ] || fail "a busy server update was not reported as busy"
reset_state
request os-upgrade "$id1" -
HOST_OS_EXIT=1 run_agent
[ "$(code)" = MAINTENANCE_OS_UPGRADE_FAILED ] || fail "a failed server update was not reported"
ok "a check and a server update run through their units and are reported"

# 14b. The Ubuntu update restarts this agent while it works. That is not an interruption: the agent reports what
#      the update's unit recorded, after the unit has ended. And a request left in inflight after its result was
#      written (the stop came between the two) no longer blocks every later request.
interrupted_os_update() {
  reset_state
  mkdir -p "$private/maintenance/inflight" "$private/maintenance/terminal"
  printf 'LOSPOR-HOSPITAL-MAINTENANCE-REQUEST-V1	os-update	%s	-	%s	%s
' "$id1" "$(now)" "$operator"     > "$private/maintenance/inflight/maintenance.request.v1.tsv"
  printf 'LOSPOR-HOSPITAL-MAINTENANCE-TRANSITION-V1	%s	RUNNING	os-update	%s	MAINTENANCE_RUNNING	%s
' "$(now)" "$id1" "$operator"     > "$private/maintenance/transition.v1.tsv"
}
interrupted_os_update
HOST_OS_RECORDED=passed run_agent MAINTENANCE_OS_UPDATE_WAIT_SECONDS=0
grep -q '"phase":"completed"' "$state/maintenance-agent.v1.json"   && [ ! -e "$private/maintenance/inflight/maintenance.request.v1.tsv" ]   && grep -q 'host-os-maintenance recorded-since security-update' "$work/calls"   || fail "a restarted agent did not complete the request, clear inflight and read the unit's record"
[ "$(code)" = MAINTENANCE_OS_UPDATED ] || fail "an update the unit recorded as passed was not reported as updated (got: $(code))"
interrupted_os_update
HOST_OS_RECORDED=failed run_agent MAINTENANCE_OS_UPDATE_WAIT_SECONDS=0
[ "$(code)" = MAINTENANCE_OS_UPDATE_FAILED ] || fail "an update the unit recorded as failed was not reported as failed (got: $(code))"
interrupted_os_update
HOST_OS_RECORDED=busy run_agent MAINTENANCE_OS_UPDATE_WAIT_SECONDS=0
[ "$(code)" = MAINTENANCE_BUSY ] || fail "an update the unit recorded as busy was not reported as busy (got: $(code))"
interrupted_os_update
HOST_OS_RECORDED= run_agent MAINTENANCE_OS_UPDATE_WAIT_SECONDS=0
[ "$(code)" = MAINTENANCE_INTERRUPTED ] || fail "an update that recorded nothing was not reported as interrupted (got: $(code))"
# The unit is still working when the agent comes back: the agent waits for it and reads the result after.
interrupted_os_update
echo 2 > "$work/calls.active"
HOST_OS_RECORDED=passed run_agent MAINTENANCE_OS_UPDATE_WAIT_SECONDS=0
[ "$(grep -c 'host-os-maintenance unit-active security-update' "$work/calls")" = 3 ] && [ "$(code)" = MAINTENANCE_OS_UPDATED ]   || fail "the agent did not wait for the unit that was still working (asked $(grep -c 'unit-active' "$work/calls") times, got $(code))"
rm -f "$work/calls.active"
# The same holds for a server update (1.11.0), read from the upgrade unit's record.
reset_state
mkdir -p "$private/maintenance/inflight" "$private/maintenance/terminal"
printf 'LOSPOR-HOSPITAL-MAINTENANCE-REQUEST-V1\tos-upgrade\t%s\t-\t%s\t%s\n' "$id1" "$(now)" "$operator" > "$private/maintenance/inflight/maintenance.request.v1.tsv"
printf 'LOSPOR-HOSPITAL-MAINTENANCE-TRANSITION-V1\t%s\tRUNNING\tos-upgrade\t%s\tMAINTENANCE_RUNNING\t%s\n' "$(now)" "$id1" "$operator" > "$private/maintenance/transition.v1.tsv"
HOST_OS_RECORDED=passed run_agent MAINTENANCE_OS_UPDATE_WAIT_SECONDS=0
grep -q 'host-os-maintenance recorded-since upgrade' "$work/calls" && [ "$(code)" = MAINTENANCE_OS_UPGRADED ] \
  || fail "a restarted agent did not read the upgrade unit's record (got: $(code))"
# A request whose result is recorded but whose file stayed in inflight is cleared, and the next request runs.
reset_state
mkdir -p "$private/maintenance/inflight" "$private/maintenance/terminal"
old_epoch=$(( $(now) - 99999 ))
printf 'LOSPOR-HOSPITAL-MAINTENANCE-REQUEST-V1	os-update	%s	-	%s	%s
' "$id1" "$old_epoch" "$operator"   > "$private/maintenance/inflight/maintenance.request.v1.tsv"
printf 'LOSPOR-HOSPITAL-MAINTENANCE-TRANSITION-V1	%s	FAILED	os-update	%s	MAINTENANCE_OS_UPDATE_FAILED	%s
' "$(now)" "$id1" "$operator"   > "$private/maintenance/transition.v1.tsv"
cp "$private/maintenance/transition.v1.tsv" "$private/maintenance/terminal/$id1.tsv"
request backup "$id2" -
run_agent
grep -qx 'backup-now' "$work/calls" && [ "$(code)" = MAINTENANCE_BACKUP_COMPLETED ]   && [ ! -e "$private/maintenance/inflight/maintenance.request.v1.tsv" ]   || fail "a request left in inflight after its result still blocked the next one (got: $(code))"
# One that never began (moved to inflight, no RUNNING record, no result) is closed as interrupted and does not block either.
reset_state
mkdir -p "$private/maintenance/inflight" "$private/maintenance/terminal"
printf 'LOSPOR-HOSPITAL-MAINTENANCE-REQUEST-V1	backup	%s	-	%s	%s
' "$id1" "$(now)" "$operator"   > "$private/maintenance/inflight/maintenance.request.v1.tsv"
request backup "$id2" -
run_agent
[ -s "$private/maintenance/terminal/$id1.tsv" ] && grep -q MAINTENANCE_INTERRUPTED "$private/maintenance/terminal/$id1.tsv"   && [ "$(code)" = MAINTENANCE_BACKUP_COMPLETED ]   || fail "a request that never began was not closed as interrupted before the next one ran (got: $(code))"
ok "an Ubuntu update that restarts the agent is reported by its record, and a leftover inflight request never blocks the next"

# 15. With the window policy the agent restarts by itself when Ubuntu asks, in
#     the window, at most once in 20 hours, and never under the manual policy.
reboot_agent() {
  run_agent HOSPITAL_UPDATE_WINDOW_START=00:00 HOSPITAL_UPDATE_WINDOW_END=23:59 HOSPITAL_HOST_REBOOT_MARKER="$work/reboot-required" "$@"
}
reset_state
: > "$work/reboot-required"
reboot_agent
! grep -q 'reboot-now' "$work/calls" || fail "the manual policy restarted the server"
printf 'HOSPITAL_HOST_REBOOT_POLICY=window\n' >> "$home/site.env"
reboot_agent
grep -qx 'host-os-maintenance run-unit reboot-now' "$work/calls" && grep -qx 'backup-now' "$work/calls" || fail "the window policy did not back up and restart"
[ "$(code)" = MAINTENANCE_OS_REBOOT_SCHEDULED_STARTED ] || fail "the scheduled restart was not recorded"
: > "$work/calls"
reboot_agent
[ ! -s "$work/calls" ] || fail "a second restart ran within 20 hours"
rm -f "$work/reboot-required" "$private/maintenance/last-scheduled-reboot"
reboot_agent
[ ! -s "$work/calls" ] || fail "the server restarted without Ubuntu asking"
ok "the window policy restarts once when Ubuntu asks, and the manual policy never does"

# 16. A support bundle requested from Status is written by losporctl and copied
#     beside the projections for Status to offer; a failure is reported.
reset_state
request support-bundle "$id1" -
run_agent
grep -qx 'losporctl support-bundle create' "$work/calls" || fail "the support bundle was not written through losporctl"
grep -q '"bundleType":"lospor-hospital-support"' "$state/support-bundle.v1.json" || fail "the support bundle was not offered to Status"
[ "$(stat -c %a "$state/support-bundle.v1.json")" = 644 ] || fail "Status cannot read the offered support bundle"
[ "$(code)" = MAINTENANCE_SUPPORT_BUNDLE_CREATED ] || fail "a written support bundle was not reported"
reset_state
request support-bundle "$id1" -
BUNDLE_EXIT=1 run_agent
[ ! -e "$state/support-bundle.v1.json" ] && [ "$(code)" = MAINTENANCE_SUPPORT_BUNDLE_FAILED ] || fail "a failed support bundle was not reported"
ok "a support bundle requested from Status is written and offered, and a failure is reported"

# 17. Ordinary credential rotation requested from Status prepares and commits
#     through the protected rotation script, and every way it can end is reported.
reset_state
request rotate-credentials "$id1" -
run_agent
[ "$(sed -n 1,2p "$work/calls" | tr '\n' ';')" = 'rotate-operational-secrets prepare ordinary;rotate-operational-secrets commit;' ] \
  || fail "the rotation did not prepare the ordinary scope and commit it"
[ "$(code)" = MAINTENANCE_ROTATION_COMMITTED ] || fail "a committed rotation was not reported"
reset_state
mkdir -p "$home/secrets/rotation/pending"
request rotate-credentials "$id1" -
run_agent
[ ! -s "$work/calls" ] && [ "$(code)" = MAINTENANCE_ROTATION_ALREADY_PENDING ] \
  && grep -q '"phase":"needs-operator"' "$state/maintenance-agent.v1.json" || fail "a console rotation already pending was not left to a person"
reset_state
request rotate-credentials "$id1" -
ROTATE_PREPARE_EXIT=1 run_agent
[ "$(code)" = MAINTENANCE_ROTATION_REFUSED ] && ! grep -q commit "$work/calls" || fail "a refused rotation was committed or not reported"
reset_state
request rotate-credentials "$id1" -
ROTATE_PREPARE_BUSY=1 run_agent
[ "$(code)" = MAINTENANCE_BUSY ] || fail "a rotation refused by busy maintenance was not reported as busy"
reset_state
request rotate-credentials "$id1" -
ROTATE_COMMIT_EXIT=1 run_agent
[ "$(code)" = MAINTENANCE_ROTATION_ROLLED_BACK ] && grep -q '"phase":"failed"' "$state/maintenance-agent.v1.json" \
  || fail "a rolled-back rotation was not reported"
reset_state
request rotate-credentials "$id1" -
ROTATE_COMMIT_EXIT=1 ROTATE_COMMIT_LEAVES_PENDING=1 run_agent
[ "$(code)" = MAINTENANCE_ROTATION_RECOVERY_REQUIRED ] && grep -q '"phase":"needs-operator"' "$state/maintenance-agent.v1.json" \
  || fail "a rotation left pending did not need a person"
reset_state
mkdir -p "$private/maintenance"
printf 'LOSPOR-HOSPITAL-MAINTENANCE-TRANSITION-V1\t%s\tRUNNING\trotate-credentials\t%s\tMAINTENANCE_RUNNING\t%s\n' "$(now)" "$id1" "$operator" \
  > "$private/maintenance/transition.v1.tsv"
run_agent
[ "$(code)" = MAINTENANCE_ROTATION_INTERRUPTED ] && grep -q '"phase":"needs-operator"' "$state/maintenance-agent.v1.json" \
  || fail "an interrupted rotation did not need a person"
ok "a rotation from Status commits, and a refusal, rollback, pending or interrupted rotation is reported"

# 18. A secrets escrow copy requested from Status is written with the passphrase
#     Status generated, opens to exactly the secrets, is readable by the Status
#     user only, and is recorded as escrowed when Status reports the download.
escrow_home() {
  printf 'HOSPITAL_PATIENT_HMAC_KEY=hmac-key\nHOSPITAL_PATIENT_ENCRYPTION_KEY=enc-key\n' > "$home/.env"
  mkdir -p "$home/secrets/tls"
  printf 'secret\n' > "$home/secrets/tls/key.pem"
}
escrow_passphrase=abcde-fghjk-mnpqr-stuvw-xyz23-45678
escrow_request() {
  printf '%s\n' "$1" > "$requests/secrets-escrow.passphrase.v1"
  request secrets-escrow "$2" "$(sha256sum "$requests/secrets-escrow.passphrase.v1" | awk '{print $1}')"
}
reset_state
escrow_home
escrow_request "$escrow_passphrase" "$id1"
run_agent
[ "$(code)" = MAINTENANCE_ESCROW_READY ] || fail "a written escrow copy was not reported"
[ ! -e "$requests/secrets-escrow.passphrase.v1" ] || fail "the passphrase proposal was left in the requests directory"
[ "$(stat -c '%a %u' "$state/secrets-escrow.v1.enc")" = "600 1001" ] || fail "the escrow copy is not readable by the Status user only"
grep -q '"signalType":"secrets-escrow"' "$state/secrets-escrow.v1.json" || fail "the escrow copy was not offered to Status"
grep -Fq "\"sha256\":\"$(sha256sum "$state/secrets-escrow.v1.enc" | awk '{print $1}')\"" "$state/secrets-escrow.v1.json" \
  || fail "the offer does not name the copy's digest"
mkdir "$work/opened"
printf '%s' "$escrow_passphrase" > "$work/pass"
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -md sha256 -pass "file:$work/pass" -in "$state/secrets-escrow.v1.enc" \
  | tar -xz -C "$work/opened" || fail "the escrow copy does not open with the passphrase Status generated"
cmp -s "$work/opened/.env" "$home/.env" && cmp -s "$work/opened/secrets/tls/key.pem" "$home/secrets/tls/key.pem" \
  || fail "the escrow copy does not hold the secrets in use"
rm -rf "$work/opened" "$work/pass"
ls "$home"/.escrow-work.* >/dev/null 2>&1 && fail "the plaintext work directory was left behind"
[ ! -e "$home/.secrets-escrowed.v1" ] || fail "escrow was recorded before the copy was downloaded"
bundle_sha="$(sha256sum "$state/secrets-escrow.v1.enc" | awk '{print $1}')"
request secrets-escrow-delivered "$id2" "$bundle_sha"
run_agent
[ "$(code)" = MAINTENANCE_ESCROW_RECORDED ] || fail "a downloaded escrow copy was not recorded"
grep -qx 'method=status-download' "$home/.secrets-escrowed.v1" && grep -qx "escrowBundleSha256=$bundle_sha" "$home/.secrets-escrowed.v1" \
  && grep -qx "acknowledgedBy=$operator" "$home/.secrets-escrowed.v1" || fail "the acknowledgement does not describe the downloaded copy"
[ ! -e "$state/secrets-escrow.v1.enc" ] && [ ! -e "$state/secrets-escrow.v1.json" ] || fail "the downloaded copy stayed on offer"
ok "an escrow copy from Status opens to the secrets, is Status-only, and is recorded when downloaded"

# 19. A wrong digest or passphrase is refused, a download report for another copy
#     records nothing, a copy nobody downloads expires, and a fourth copy in a
#     day is refused.
reset_state
escrow_home
printf '%s\n' "$escrow_passphrase" > "$requests/secrets-escrow.passphrase.v1"
request secrets-escrow "$id1" "$(printf '0%.0s' $(seq 1 64))"
run_agent
[ "$(code)" = MAINTENANCE_CONFIG_PROPOSAL_MISMATCH ] && [ ! -e "$state/secrets-escrow.v1.enc" ] || fail "a passphrase with the wrong digest was used"
reset_state
escrow_home
escrow_request "short" "$id1"
run_agent
[ "$(code)" = MAINTENANCE_CONFIG_PROPOSAL_MISMATCH ] && [ ! -e "$state/secrets-escrow.v1.enc" ] || fail "a weak passphrase was used"
reset_state
escrow_home
escrow_request "$escrow_passphrase" "$id1"
run_agent
request secrets-escrow-delivered "$id2" "$(printf 'a%.0s' $(seq 1 64))"
run_agent
[ "$(code)" = MAINTENANCE_ESCROW_NOT_OFFERED ] && [ ! -e "$home/.secrets-escrowed.v1" ] || fail "a report for another copy recorded escrow"
touch -d '-31 minutes' "$state/secrets-escrow.v1.json"
run_agent
[ ! -e "$state/secrets-escrow.v1.enc" ] && [ ! -e "$state/secrets-escrow.v1.json" ] || fail "a copy nobody downloaded stayed on offer"
reset_state
escrow_home
mkdir -p "$private/maintenance"
for escrow_old in 1 2 3; do
  printf 'LOSPOR-HOSPITAL-MAINTENANCE-TRANSITION-V1\t%s\tCOMPLETED\tsecrets-escrow\t%s\tMAINTENANCE_ESCROW_READY\t%s\n' \
    "$(( $(now) - 3600 ))" "$(printf '%032d' "$escrow_old")" "$operator" >> "$private/maintenance/journal.v1.tsv"
done
escrow_request "$escrow_passphrase" "$id1"
run_agent
[ "$(code)" = MAINTENANCE_ESCROW_DAILY_LIMIT ] && [ ! -e "$state/secrets-escrow.v1.enc" ] || fail "a fourth escrow copy in a day was written"
ok "a wrong passphrase, a report for another copy, an expired offer and a fourth copy a day are refused"


# The projection has to keep advancing while the agent is idle, not only when
# it starts. Status treats a projection older than ten minutes as a dead agent
# and withdraws every browser control that needs one, so an idle agent that has
# stopped writing looks exactly like one that died. This runs the loop for real,
# without ONESHOT, so a single long-lived process has to refresh it more than
# once: a startup-only write satisfies any single-iteration check, which is why
# the gap survived the rest of this suite.
reset_state
env AGENT_CALLS="$work/calls" AGENT_APPLIED="$work/applied" \
  HOSPITAL_UPDATE_TEST_ONLY=1 HOSPITAL_UPDATE_TEST_ZONEINFO_ROOT="$work/zoneinfo" \
  HOSPITAL_UPDATE_AGENT_POLL_SECONDS=5 HOSPITAL_UPDATE_CHECK_INTERVAL_SECONDS=999999 \
  HOSPITAL_UPDATE_TIMEZONE=Europe/Sofia sh "$scripts/update-agent-loop.sh" > "$work/idle.out" 2>&1 &
idle_agent=$!
observed_at() {
  sed -n 's/.*"observedAt":"\([^"]*\)".*/\1/p' "$state/maintenance-agent.v1.json" 2>/dev/null
}
idle_first=""
idle_waited=0
while [ -z "$idle_first" ] && [ "$idle_waited" -lt 20 ]; do
  sleep 1
  idle_waited=$((idle_waited + 1))
  idle_first="$(observed_at)"
done
if [ -z "$idle_first" ]; then
  kill "$idle_agent" 2>/dev/null || true
  fail "the idle agent never wrote a maintenance projection"
fi
idle_second="$idle_first"
idle_waited=0
while [ "$idle_second" = "$idle_first" ] && [ "$idle_waited" -lt 25 ]; do
  sleep 1
  idle_waited=$((idle_waited + 1))
  idle_second="$(observed_at)"
done
kill "$idle_agent" 2>/dev/null || true
wait "$idle_agent" 2>/dev/null || true
[ "$idle_second" != "$idle_first" ] \
  || fail "the maintenance projection never advanced past $idle_first while the agent idled"
ok "an idle agent keeps refreshing the maintenance projection, not only at startup"

echo "maintenance agent tests passed ($tests)"
