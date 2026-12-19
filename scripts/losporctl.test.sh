#!/bin/sh
set -eu

source_root="$(CDPATH= cd -- "$(dirname "$0")/.." && pwd -P)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT HUP INT TERM
tests=0
ok() { tests=$((tests + 1)); printf 'ok %s - %s\n' "$tests" "$1"; }
fail() { printf 'not ok - %s\n' "$1" >&2; [ ! -f "$work/out" ] || sed 's/^/    /' "$work/out" >&2; exit 1; }

home="$work/appliance"
secret="$(printf 'k%.0s' $(seq 64))"
healthy_signal='{"schemaVersion":2,"signalType":"host-observability","observedAt":"2026-09-13T08:00:00Z","storage":"ok","clock":"synchronized","backup":"fresh","offHostBackup":"acknowledged","keyEscrow":"acknowledged","updateAgent":"healthy","certificate":"valid","services":"healthy","restoreLock":"clear","activationLock":"clear","updateSupply":"connected"}'

fixture() {
  rm -rf "$home" "$work/bin" "$work/calls"
  mkdir -p "$home/scripts" "$home/.data/runtime/update/state" "$home/backups" "$work/bin"
  for script in losporctl.sh installed-release-state.sh operator-locale.sh site-config.sh; do
    cp "$source_root/scripts/$script" "$home/scripts/"
  done
  # Every script losporctl orchestrates is replaced by one that records how it
  # was called, so the test proves the mapping and nothing else.
  for script in doctor.sh backup-now.sh restore-backup.sh offhost-copy.sh check-for-update.sh prepare-verified-release.sh \
      apply-prepared-release.sh load-offline.sh recover-release-activation.sh apply-site-config.sh \
      appliance-operator.sh rotate-operational-secrets.sh host-os-maintenance.sh; do
    printf '#!/bin/sh\necho "${HOSPITAL_SITE_CONFIG_RELOAD_TLS:+reload-tls }%s${*:+ $*}" >> "$CALLS"\nexit "${STUB_EXIT:-0}"\n' "$script" > "$home/scripts/$script"
  done
  printf '#!/bin/sh\nprintf "%%s\\n" "$PROBE_SIGNAL" > "%s"\n' "$home/.data/runtime/update/state/host-observability.v2.json" \
    > "$home/scripts/host-observability-probe.sh"
  cat > "$work/bin/docker" <<'STUB'
#!/bin/sh
printf '%s\n' "$*" >> "${DOCKER_CALLS:-/dev/null}"
case "$*" in
  "version --format {{.Server.Version}}") echo 29.0.1 ;;
  "compose version --short") echo 2.39.1 ;;
  "compose ps -a -q"*) echo "container-$5" ;;
  "inspect -f"*) case "$4" in
    container-api) echo '0|2026-11-10T07:26:30.123456789Z|ghcr.io/example/lospor-hospital-api:1.4.0' ;;
    container-postgres) echo '2|2026-11-10T07:26:12.000000000Z|ghcr.io/example/lospor-hospital-postgres:1.4.0' ;;
  esac ;;
  "compose ps"*) printf 'api|running|healthy\nweb|running on clinical.example.org|\npostgres|running|healthy\n' ;;
esac
STUB
  chmod +x "$work/bin/docker"
  printf 'LOSPOR_DEFAULT_LOCALE=en\nHOSPITAL_CLINICAL_DOMAIN=clinical.example.org\nHOSPITAL_SUPPORT_URL=mailto:it@example.org\n' > "$home/site.env"
  { cat "$home/site.env"; printf 'HOSPITAL_POSTGRES_PASSWORD=%s\n' "$secret"; } > "$home/.env"
  release="$home/.data/releases/1.4.0/lospor-hospital-1.4.0"
  mkdir -p "$release/.release"
  : > "$release/compose.yaml"; : > "$release/compose.release.yaml"
  printf 'release\t1.4.0\n' > "$release/.release/release.lock"
  (cd "$release/.release" && sha256sum release.lock > release.lock.sha256)
  printf 'LOSPOR-HOSPITAL-INSTALLED-RELEASE-V1\t1.4.0\t.data/releases/1.4.0/lospor-hospital-1.4.0\t%s\n' \
    "$(sha256sum "$release/.release/release.lock" | awk '{print $1}')" > "$home/.data/installed-release.tsv"
  : > "$work/calls"
}

ctl() {
  PATH="$work/bin:$PATH" CALLS="$work/calls" PROBE_SIGNAL="${PROBE_SIGNAL:-$healthy_signal}" \
    HOSPITAL_LOSPORCTL_TEST_ONLY="${TEST_ONLY:-1}" LOSPOR_DEFAULT_LOCALE="${LOCALE:-en}" \
    sh "$home/scripts/losporctl.sh" "$@" > "$work/out" 2>&1 < /dev/null
}
called() { grep -qxF "$1" "$work/calls" || fail "expected the call: $1 (got: $(tr '\n' ';' < "$work/calls"))"; }

# 1. Usage names every family in both languages; an unknown family is wrong usage.
fixture
ctl help || fail "help failed"
for family in status check backup support-bundle update config host accounts secrets; do
  grep -q "^  $family" "$work/out" || fail "English usage does not name $family"
done
LOCALE=bg ctl help && grep -q '^Употреба: sudo losporctl' "$work/out" || fail "Bulgarian usage is missing"
set +e; ctl terminology; result=$?; set -e
[ "$result" = 2 ] || fail "an unknown family did not exit 2 (got $result)"
ok "usage names every family in both languages, and an unknown one is refused"

# 2. One root rule: everything but help and version needs sudo, and says so.
if [ "$(id -u)" -ne 0 ]; then
  set +e; TEST_ONLY=0 ctl status; result=$?; set -e
  [ "$result" = 4 ] || fail "a non-root status did not exit 4 (got $result)"
  grep -Fq 'sudo losporctl status' "$work/out" || fail "the root refusal did not give the command to run"
  TEST_ONLY=0 ctl version && grep -qx '1.4.0' "$work/out" || fail "version needed root or did not print the release"
  ok "commands need sudo and say so, except help and version"
fi

# 3. A healthy appliance reads as all good, in plain words.
fixture
ctl status || fail "status failed"
grep -qx 'LOSPOR Hospital 1.4.0' "$work/out" || fail "status did not name the release"
grep -qx 'Overall: all good' "$work/out" || fail "a healthy appliance was not all good"
! grep -q 'Next steps' "$work/out" || fail "a healthy appliance was given next steps"
ok "a healthy appliance reads as all good"

# 4. Each problem is graded and gets its exact next step.
fixture
PROBE_SIGNAL="$(printf '%s' "$healthy_signal" | sed 's/"backup":"fresh"/"backup":"overdue"/; s/"certificate":"valid"/"certificate":"expiring"/')" ctl status \
  || fail "status failed on an unhealthy appliance"
grep -qx 'Overall: action required' "$work/out" || fail "an overdue backup did not require action"
grep -qx 'X Backup on this server: overdue' "$work/out" || fail "the overdue backup was not marked"
grep -qx '! Certificate: expires soon' "$work/out" || fail "the expiring certificate was not marked for attention"
grep -Fq -- '- Run: sudo losporctl backup run' "$work/out" || fail "the overdue backup had no next step"
ok "problems are graded and each gets its next step"

# The installer's temporary certificate is shown as to be replaced, never as valid.
fixture
PROBE_SIGNAL="$(printf '%s' "$healthy_signal" | sed 's/"certificate":"valid"/"certificate":"temporary"/')" ctl status \
  || fail "status failed with a temporary certificate"
grep -qx '! Certificate: temporary: replace it' "$work/out" || fail "the temporary certificate was not marked for attention"
ok "a temporary certificate is marked for attention"

# 5. --json is one object with exactly the documented fields.
fixture
printf 'LOSPOR-HOSPITAL-UPDATE-STATUS-V1\t2026-09-13T07:00:00Z\t1.4.0\t1.4.1\tupdate-available\t-\t-\n' > "$home/.data/update-status.tsv"
ctl status --json || fail "status --json failed"
python3 - "$work/out" <<'PY' || fail "status --json is not the documented object"
import json, sys
value = json.load(open(sys.argv[1]))
assert set(value) == {"schemaVersion", "release", "overall", "observedAt", "checks", "updates"}, value
assert value["overall"] == "attention", value
assert set(value["checks"]) == {"services", "storage", "clock", "backup", "offHostBackup", "keyEscrow", "certificate", "updateAgent", "updateSupply", "restoreLock", "activationLock"}
assert value["updates"] == {"state": "update-available", "latestVersion": "1.4.1", "checkedAt": "2026-09-13T07:00:00Z"}, value
PY
ok "status --json is exactly the documented object, and an available update needs attention"

# 5b. The reading commands take --json and print one object; nothing else does.
fixture
mkdir -p "$home/backups/lospor-20260913T072635Z-W3UVqwGn.backup"
printf 'HOSPITAL_BACKUP_INTERVAL_SECONDS=7200\n' > "$home/advanced.env"
printf 'HOSPITAL_BACKUP_INTERVAL_SECONDS=7200\n' >> "$home/.env"
printf 'HOSPITAL_SUPPORT_URL=mailto:it@example.org?subject=a"b\n' >> "$home/site.env"
printf '{"schemaVersion":1,"signalType":"host-os","securityUpdates":0}\n' > "$home/.data/runtime/update/state/host-os.v1.json"
for command in version "backup list" "config show" "config advanced" "config advanced show" "host state"; do
  # shellcheck disable=SC2086
  ctl $command --json || fail "losporctl $command --json failed"
  cp "$work/out" "$work/$(printf '%s' "$command" | tr ' ' _).json"
done
python3 - "$work" <<'PY' || fail "a --json command did not print its documented object"
import json, sys
from pathlib import Path
work = Path(sys.argv[1])
load = lambda name: json.loads((work / f"{name}.json").read_text())
assert load("version") == {"schemaVersion": 1, "version": "1.4.0"}
backups = load("backup_list")
assert [b["name"] for b in backups["backups"]] == ["lospor-20260913T072635Z-W3UVqwGn.backup"], backups
assert backups["backups"][0]["modifiedAt"].endswith("Z"), backups
settings = load("config_show")["settings"]
assert settings["HOSPITAL_CLINICAL_DOMAIN"] == "clinical.example.org", settings
assert settings["HOSPITAL_SUPPORT_URL"] == 'mailto:it@example.org?subject=a"b', settings
assert settings["ACME_EMAIL"] is None, settings
advanced = load("config_advanced")["settings"]
assert load("config_advanced_show")["settings"] == advanced
interval = advanced["HOSPITAL_BACKUP_INTERVAL_SECONDS"]
assert interval["value"] == 7200 and interval["changed"] is True and interval["min"] <= 7200 <= interval["max"], interval
assert all(isinstance(entry["default"], int) and entry["changed"] in (True, False) for entry in advanced.values()), advanced
assert load("host_state") == {"schemaVersion": 1, "signalType": "host-os", "securityUpdates": 0}
PY
ctl backup offhost state --json || fail "backup offhost state --json failed"
called "offhost-copy.sh state --json"
for command in "backup run" "config apply" "secrets rotate" "host reboot" "update check"; do
  : > "$work/calls"
  set +e; ctl $command --json --yes; result=$?; set -e
  [ "$result" = 2 ] && [ ! -s "$work/calls" ] || fail "--json was accepted by $command (exit $result)"
done
ok "the reading commands take --json and print one object, and no changing command accepts it"

# 6. Every subcommand reaches the script it stands for.
while IFS='|' read -r command expected; do
  fixture
  mkdir -p "$home/backups/lospor-20260913T072635Z-W3UVqwGn.backup"
  printf 'LOSPOR-HOSPITAL-UPDATE-STATUS-V1\t2026-09-13T07:00:00Z\t1.4.0\t1.4.1\tupdate-available\t1.4.1\t%s\n' "$(printf 'a%.0s' $(seq 64))" > "$home/.data/update-status.tsv"
  # shellcheck disable=SC2086
  ctl $command || fail "losporctl $command failed"
  called "$expected"
done <<'TABLE'
check|doctor.sh
check --go-live|doctor.sh --go-live
backup run|backup-now.sh
backup drill|restore-backup.sh --drill backups/lospor-20260913T072635Z-W3UVqwGn.backup
update check|check-for-update.sh
update download|prepare-verified-release.sh 1.4.1 -
update download 1.4.2|prepare-verified-release.sh 1.4.2 -
update apply --yes|apply-prepared-release.sh 1.4.1 -
update recover|recover-release-activation.sh inspect
update recover resume-rollback --confirm|recover-release-activation.sh resume-rollback --confirm
config plan|apply-site-config.sh --plan
config apply --yes|apply-site-config.sh --yes
accounts operator state|appliance-operator.sh state
accounts operator repair|appliance-operator.sh repair-status
secrets state|rotate-operational-secrets.sh state
secrets rotate|rotate-operational-secrets.sh prepare ordinary
secrets commit --yes|rotate-operational-secrets.sh commit
backup offhost|offhost-copy.sh state
backup offhost drill|offhost-copy.sh drill
backup offhost configure sftp backup.hospital.test 22 lospor lospor-backups|offhost-copy.sh configure sftp backup.hospital.test 22 lospor lospor-backups
host state|host-os-maintenance.sh state
host security-update|host-os-maintenance.sh security-update
host reboot --yes|host-os-maintenance.sh reboot
host upgrade --yes|host-os-maintenance.sh upgrade
TABLE
ok "every subcommand reaches the script it stands for"

# 7. A change that restarts services is not made without a yes.
for command in "config apply" "update apply" "secrets commit" "secrets rollback" "host reboot" "host upgrade"; do
  fixture
  printf 'LOSPOR-HOSPITAL-UPDATE-STATUS-V1\t-\t1.4.0\t1.4.1\tupdate-available\t1.4.1\t-\n' > "$home/.data/update-status.tsv"
  set +e; ctl $command; result=$?; set -e
  [ "$result" = 2 ] || fail "losporctl $command without --yes did not exit 2 (got $result)"
  grep -Fq 'Add --yes to confirm.' "$work/out" || fail "losporctl $command did not say how to confirm"
  ! grep -Eq 'apply-site-config.sh --yes|apply-prepared-release|rotate-operational-secrets.sh (commit|rollback)|host-os-maintenance.sh (reboot|upgrade)' "$work/calls" \
    || fail "losporctl $command changed something without a yes"
done
ok "restarting changes need a yes, and say how to give one"

# 8. Offline media is found by its one release.lock, and nothing is guessed.
fixture
mkdir -p "$work/usb"
: > "$work/usb/lospor-hospital-1.4.1-release.lock"
ctl update offline "$work/usb" --yes || fail "offline update failed"
called "load-offline.sh $work/usb/lospor-hospital-1.4.1-release.lock $work/usb/lospor-hospital-1.4.1-release.lock.sha256 $work/usb"
: > "$work/usb/lospor-hospital-1.4.2-release.lock"
set +e; ctl update offline "$work/usb" --yes; result=$?; set -e
[ "$result" = 2 ] || fail "media with two releases was not refused"
ok "offline media must hold exactly one release"

# 9. Nothing to download or apply says what to do instead.
fixture
set +e; ctl update apply --yes; result=$?; set -e
[ "$result" = 1 ] && grep -Fq 'sudo losporctl update download' "$work/out" || fail "apply with nothing downloaded did not point to download"
ok "an update with nothing downloaded points to the step before"

# 10. The support bundle holds only allowlisted, non-identifying tokens.
fixture
ctl support-bundle create || fail "support-bundle create failed"
bundle="$(ls "$home"/.data/support/lospor-support-*.json)"
[ "$(stat -c %a "$bundle")" = 600 ] || fail "the support bundle is not private"
for leak in clinical.example.org it@example.org "$secret" "$home"; do
  ! grep -Fq "$leak" "$bundle" || fail "the support bundle contains $leak"
done
python3 - "$bundle" <<'PY' || fail "the support bundle is not the allowlisted object"
import json, re, sys
bundle = json.load(open(sys.argv[1]))
assert set(bundle) == {"schemaVersion", "bundleType", "createdAt", "release", "releaseLockSha256", "host", "status", "services", "checks",
    "attention", "maintenance", "updater", "capacity", "containers", "backup", "hostOs", "schema", "configuration"}, sorted(bundle)
assert set(bundle["host"]) == {"os", "osVersion", "kernel", "architecture", "docker", "compose"}
assert set(bundle["services"]) == {"api", "web", "pwa", "browser", "status", "caddy", "postgres", "backup", "delivery-worker"}
assert bundle["services"]["web"] == "redacted", bundle["services"]
assert bundle["services"]["api"] == "running:healthy"
def strings(value):
    if isinstance(value, dict):
        for item in value.values(): yield from strings(item)
    elif isinstance(value, list):
        for item in value: yield from strings(item)
    elif isinstance(value, str):
        yield value
for text in strings(bundle):
    assert re.fullmatch(r"[A-Za-z0-9._+:-]{1,64}", text), text
PY
ok "the support bundle holds only allowlisted, non-identifying tokens"

# 10a. The bundle also says what a person needs to find out why: what the host agent is stuck on, which check makes
#      the state "attention", numbers instead of "ok", versions and start times, the backups, Ubuntu. Codes and
#      numbers only: the operator references and request ids in the agent's journal never appear.
fixture
state_dir="$home/.data/runtime/update/state"
maintenance_dir="$home/.data/update-private/maintenance"
mkdir -p "$maintenance_dir/inflight"
operator_ref=status-operator-0123456789abcdef
request_id=11111111111111111111111111111111
printf 'x' > "$maintenance_dir/inflight/maintenance.request.v1.tsv"
printf 'LOSPOR-HOSPITAL-MAINTENANCE-TRANSITION-V1\t1794294828\tFAILED\tos-update\t%s\tMAINTENANCE_OS_UPDATE_FAILED\t%s\nLOSPOR-HOSPITAL-MAINTENANCE-TRANSITION-V1\t1794295804\tNEEDS_OPERATOR\t-\t-\tMAINTENANCE_INFLIGHT_CONFLICT\t-\n' \
  "$request_id" "$operator_ref" > "$maintenance_dir/journal.v1.tsv"
printf '{"schemaVersion":1,"signalType":"maintenance-agent","observedAt":"2026-11-10T07:31:36Z","phase":"needs-operator","resultCode":"MAINTENANCE_INFLIGHT_CONFLICT","lastAction":"os-update","drills":[{"completedAt":"2026-10-30T13:30:10Z","result":"passed","backup":"lospor-20261030T132757Z-LzC13XCS.backup"}]}\n' > "$state_dir/maintenance-agent.v1.json"
printf '{"schemaVersion":2,"signalType":"update-agent","observedAt":"2026-11-10T07:46:43Z","phase":"completed","resultCode":"UPDATE_COMPLETED","targetVersion":"1.4.0"}\n' > "$state_dir/update-agent.v2.json"
printf '{"schemaVersion":1,"signalType":"host-os","observedAt":"2026-11-10T07:45:53Z","release":"24.04","standardSupportEnds":"2029-04-30","securityUpdates":0,"otherUpdates":4,"dockerUpdates":false,"updatesCheckedAt":"2026-11-10T07:13:32Z","automaticUpdates":"enabled","lastAutomaticRunAt":"2026-11-10T04:05:53Z","lastAutomaticResult":"success","rebootRequired":false,"rebootRequiredSince":null,"bootedAt":"2026-11-09T18:55:09Z","rebootPolicy":"manual","lastOperation":{"action":"upgrade","result":"passed","at":"2026-11-10T07:26:37Z"}}\n' > "$state_dir/host-os.v1.json"
printf 'LOSPOR-HOSPITAL-RELEASE-COMPATIBILITY-V1\t1.4.0\t20260530000000_init\t20261109110000_institution_logo\tbackup-required\t-\t0\n' > "$home/release-compatibility.tsv"
mkdir -p "$home/backups/lospor-20260913T072635Z-W3UVqwGn.backup"
PROBE_SIGNAL="$(printf '%s' "$healthy_signal" | sed 's/"offHostBackup":"[a-z-]*"/"offHostBackup":"not-configured"/')" ctl support-bundle create || fail "support-bundle create failed"
bundle="$(ls "$home"/.data/support/lospor-support-*.json)"
for leak in "$operator_ref" "$request_id" "$home"; do
  ! grep -Fq "$leak" "$bundle" || fail "the support bundle contains $leak"
done
python3 - "$bundle" <<'PY' || fail "the support bundle does not describe the agent, the checks, the capacity, the containers, the backups and Ubuntu"
import json, re, sys
bundle = json.load(open(sys.argv[1]))
assert bundle["attention"] == ["offHostBackup:not-configured"], bundle["attention"]
m = bundle["maintenance"]
assert (m["phase"], m["resultCode"], m["lastAction"], m["requestsInInflight"]) == ("needs-operator", "MAINTENANCE_INFLIGHT_CONFLICT", "os-update", 1), m
assert m["journal"] == [
    {"at": 1794294828, "phase": "FAILED", "action": "os-update", "code": "MAINTENANCE_OS_UPDATE_FAILED"},
    {"at": 1794295804, "phase": "NEEDS_OPERATOR", "action": "-", "code": "MAINTENANCE_INFLIGHT_CONFLICT"}], m["journal"]
assert bundle["updater"]["resultCode"] == "UPDATE_COMPLETED" and bundle["updater"]["targetVersion"] == "1.4.0", bundle["updater"]
assert set(bundle["capacity"]) == {"dataDiskUsedPercent", "dataDiskFreeGb", "memoryTotalMb", "memoryAvailableMb", "uptimeSeconds"}
assert all(isinstance(v, int) for v in bundle["capacity"].values()), bundle["capacity"]
assert set(bundle["containers"]) == {"api", "web", "pwa", "browser", "status", "caddy", "postgres", "backup", "delivery-worker"}
assert bundle["containers"]["api"] == {"image": "1.4.0", "restarts": 0, "startedAt": "2026-11-10T07:26:30Z"}, bundle["containers"]["api"]
assert bundle["containers"]["postgres"]["restarts"] == 2, bundle["containers"]["postgres"]
backup = bundle["backup"]
assert backup["count"] == 1 and backup["lastRestoreTestAt"] == "2026-10-30T13:30:10Z" and backup["lastRestoreTestResult"] == "passed", backup
assert re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ", backup["newestAt"]), backup
h = bundle["hostOs"]
assert (h["securityUpdates"], h["otherUpdates"], h["dockerUpdates"], h["rebootRequired"], h["lastOperationAction"], h["lastOperationResult"]) == (0, 4, False, False, "upgrade", "passed"), h
assert bundle["schema"] == {"expectedMax": "20261109110000_institution_logo"}, bundle["schema"]
def strings(value):
    if isinstance(value, dict):
        for item in value.values(): yield from strings(item)
    elif isinstance(value, list):
        for item in value: yield from strings(item)
    elif isinstance(value, str):
        yield value
for text in strings(bundle):
    assert re.fullmatch(r"[A-Za-z0-9._+:-]{1,64}", text), text
PY
ok "the support bundle says what the agent is stuck on, why the state is attention, the capacity, the containers, the backups and Ubuntu, in codes and numbers only"

# 10b. Addresses, certificate and ports each change only their own settings,
#      preview, ask, and leave everything as it was when refused or declined.
fixture
ctl config addresses clinical.new.example research.new.example --yes || fail "config addresses failed"
grep -qx 'HOSPITAL_CLINICAL_DOMAIN=clinical.new.example' "$home/site.env" && grep -qx 'HOSPITAL_RESEARCH_DOMAIN=research.new.example' "$home/site.env"   || fail "the addresses were not written to site.env"
called "apply-site-config.sh --plan"
called "apply-site-config.sh --yes"
fixture
before="$(cat "$home/site.env")"
set +e; ctl config ports 8443 9443; result=$?; set -e
[ "$result" = 2 ] && [ "$(cat "$home/site.env")" = "$before" ] && ! grep -q -- '--yes' "$work/calls"   || fail "ports without a confirmation changed site.env or applied (exit $result)"
fixture
before="$(cat "$home/site.env")"
set +e; STUB_EXIT=1 ctl config ports 8443 9443 --yes; result=$?; set -e
[ "$result" = 1 ] && [ "$(cat "$home/site.env")" = "$before" ] || fail "a refused ports change left site.env edited (exit $result)"
fixture
mkdir -p "$home/secrets/tls" "$work/certs"
printf 'old-chain
' > "$home/secrets/tls/fullchain.pem"; printf 'old-key
' > "$home/secrets/tls/private.key"
printf 'new-chain
' > "$work/certs/chain.pem"; printf 'new-key
' > "$work/certs/key.pem"; printf 'ca
' > "$work/certs/ca.pem"
set +e; ctl config certificate operator certs/chain.pem certs/key.pem certs/ca.pem --yes; result=$?; set -e
[ "$result" = 2 ] || fail "relative certificate paths were accepted"
printf '#!/bin/sh
exit 1
' > "$home/scripts/doctor.sh"
: > "$work/docker.calls"
set +e; DOCKER_CALLS="$work/docker.calls" ctl config certificate operator "$work/certs/chain.pem" "$work/certs/key.pem" "$work/certs/ca.pem" --yes; result=$?; set -e
grep -q 'compose up -d --no-deps --force-recreate caddy' "$work/docker.calls" \
  || fail "the web entry point did not load the certificate put back after a refusal"
[ "$result" = 1 ] && grep -qx old-chain "$home/secrets/tls/fullchain.pem" && grep -qx old-key "$home/secrets/tls/private.key"   && ! grep -q '^HOSPITAL_TLS_MODE=operator' "$home/site.env"   || fail "a certificate that failed the health check was not rolled back (exit $result)"
printf '#!/bin/sh
exit 0
' > "$home/scripts/doctor.sh"
ctl config certificate operator "$work/certs/chain.pem" "$work/certs/key.pem" "$work/certs/ca.pem" --yes || fail "a good certificate was refused"
grep -qx 'reload-tls apply-site-config.sh --yes' "$work/calls" \
  || fail "a new hospital certificate was applied without loading it into the web entry point before doctor"
grep -qx new-chain "$home/secrets/tls/fullchain.pem" && grep -qx 'HOSPITAL_TLS_VERIFY_CA='"$work/certs/ca.pem" "$home/site.env"   || fail "the hospital certificate was not installed"
[ "$(stat -c %a "$home/secrets/tls/private.key")" = 600 ] || fail "the certificate key is not private"
ok "addresses, certificate and ports change only their own settings and put everything back when refused"

# 10c. Advanced settings change only advanced.env, within their limits, and are
#      put back when refused or declined.
fixture
ctl config advanced set HOSPITAL_BACKUP_INTERVAL_SECONDS 7200 --yes || fail "config advanced set failed"
[ "$(cat "$home/advanced.env")" = 'HOSPITAL_BACKUP_INTERVAL_SECONDS=7200' ] || fail "the advanced value was not written"
[ "$(stat -c %a "$home/advanced.env")" = 600 ] || fail "advanced.env is not private"
called "apply-site-config.sh --yes"
ctl config advanced || fail "config advanced show failed"
grep -Eq '^\* HOSPITAL_BACKUP_INTERVAL_SECONDS +[0-9]+ +3600\.\.14400 \(14400\)$' "$work/out" || fail "show did not mark the changed value with its limits"
set +e; ctl config advanced set HOSPITAL_BACKUP_INTERVAL_SECONDS 28800 --yes; result=$?; set -e
[ "$result" = 2 ] && [ "$(cat "$home/advanced.env")" = 'HOSPITAL_BACKUP_INTERVAL_SECONDS=7200' ] || fail "a value past its limit was accepted (exit $result)"
set +e; ctl config advanced set CRON_SECRET 12345678 --yes; result=$?; set -e
[ "$result" = 2 ] || fail "a key that is not an advanced setting was accepted"
set +e; STUB_EXIT=1 ctl config advanced reset all --yes; result=$?; set -e
[ "$result" = 1 ] && [ "$(cat "$home/advanced.env")" = 'HOSPITAL_BACKUP_INTERVAL_SECONDS=7200' ] || fail "a refused reset did not put advanced.env back (exit $result)"
ctl config advanced reset all --yes || fail "config advanced reset all failed"
[ ! -e "$home/advanced.env" ] || fail "reset all left advanced.env behind"
ok "advanced settings change only advanced.env, within their limits, and are put back when refused"

# 11. The installed launcher only ever runs the active verified release.
[ "$(grep -v '^#' "$source_root/infra/losporctl/losporctl")" = 'exec sh /opt/lospor-hospital/current/scripts/losporctl.sh "$@"' ] \
  || fail "the launcher runs something other than the current release's losporctl.sh"
grep -qx '    install -m 0755 ./infra/losporctl/losporctl /usr/local/bin/losporctl' "$source_root/scripts/install.sh" \
  || fail "installation does not install the launcher"
ok "the installed launcher runs only the active verified release"

echo "losporctl tests passed ($tests)"
