#!/bin/sh
# Proves, by running it, that the PREVIOUS release's services work on a NEW database schema.
#
#   sh scripts/prove-rollback-compatibility.sh --previous X.Y.Z --release X.Y.Z [--scenario additive|breaking]
#        [--migrations <directory of <migration-name>/migration.sql>] --out <directory>
#
# Why. A release that changes the schema can be rolled back at the service level (without restoring a backup)
# only if the old application keeps working on the new schema. Nobody had shown that for any release, so every
# release declared backup-required. This script is the experiment: install the previous release, give it a
# synthetic clinician and case, apply the new schema, put the old services back, and check seven gates. If all
# pass it writes rollback-compatibility-proof.json (scripts/rollback-proof-lib.mjs); if any fails it writes
# nothing.
#
# Everything here is synthetic. The installation is the isolated test appliance of test-install.sh (its own
# compose project, a .localhost name, a local certificate), the clinician and the case are made up, and the
# default "new schema" is a migration invented for this test. No real data exists or is used, and the
# synthetic proof is never shipped.
#
# Scenarios.
#   additive   (default) a nullable column, a NOT NULL column with a default, and a new table: what a
#              compatible migration looks like. All gates must pass; the proof is written.
#   breaking   a NOT NULL column with no default: an old INSERT cannot satisfy it. This is the control that
#              shows the experiment can fail: clinical-write MUST fail, and the script exits 0 only if it did.
#              No proof is written.
#   --migrations <dir>  the real migrations of a release: each <name>/migration.sql is applied in name order.
#
# Needs: Linux, Docker with Compose, sudo, curl, gh (logged in), node. Stops everything it started on exit.
set -eu

root="$(CDPATH= cd -- "$(dirname "$0")/.." && pwd -P)"

previous=""
release=""
scenario="additive"
migrations_directory=""
out=""
while [ "$#" -gt 0 ]; do
  case "$1" in
    --previous) previous="${2:-}"; shift 2 ;;
    --release) release="${2:-}"; shift 2 ;;
    --scenario) scenario="${2:-}"; shift 2 ;;
    --migrations) migrations_directory="${2:-}"; shift 2 ;;
    --out) out="${2:-}"; shift 2 ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
done
version_pattern='^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$'
printf '%s\n' "$previous" | grep -Eq "$version_pattern" || { echo "--previous must be X.Y.Z" >&2; exit 2; }
printf '%s\n' "$release" | grep -Eq "$version_pattern" || { echo "--release must be X.Y.Z" >&2; exit 2; }
case "$scenario" in additive|breaking) ;; *) echo "--scenario must be additive or breaking" >&2; exit 2 ;; esac
[ -n "$out" ] || { echo "--out is required" >&2; exit 2; }
if [ -n "$migrations_directory" ]; then
  [ -d "$migrations_directory" ] || { echo "--migrations is not a directory: $migrations_directory" >&2; exit 2; }
  scenario="real"
fi
for command in docker curl gh node sudo; do
  command -v "$command" >/dev/null 2>&1 || { echo "$command is required" >&2; exit 2; }
done

REPOSITORY="kaloyandjunow-prog/lospor-hospital"
PROJECT="lospor-install-test"          # the project test-install.sh uses; its teardown only touches that
CLINICAL="lospor-test.localhost"
CLINICIAN_USERNAME="Member-A-E2E"      # created by apps/api/scripts/seed-e2e-user.ts (synthetic)
CLINICIAN_PASSWORD="E2e-Test-Pass!234" # the e2e password; a test constant in the repository, not a secret

mkdir -p "$out"
out="$(CDPATH= cd -- "$out" && pwd -P)"
work="$(mktemp -d)"
home="$work/home"
bootstrap="$work/bootstrap"
assets="$work/assets"
mkdir -p "$home" "$bootstrap/scripts" "$assets"
release_directory=""

log() { printf '==> %s\n' "$*"; }

cleanup() {
  status=$?
  log "tearing down"
  if [ -n "$release_directory" ] && [ -d "$release_directory" ]; then
    (cd "$release_directory" && sudo -E env COMPOSE_PROJECT_NAME="$PROJECT" docker compose down -v --remove-orphans >/dev/null 2>&1) || true
  fi
  sudo rm -rf "$work" 2>/dev/null || true
  exit "$status"
}
trap cleanup EXIT INT TERM

# The images the launcher chose, as it names them for compose (activate-verified-release.sh): without these
# compose does not find the pulled images and tries to build them from source.
registry="ghcr.io/${REPOSITORY%%/*}/lospor-hospital"
# Runs a command in the previous release's directory with the environment its installation had: the compose
# project, the release, the pulled images, the appliance home and the test-host switch test-install.sh sets.
release_run() {
  (cd "$release_directory" && sudo -E env COMPOSE_PROJECT_NAME="$PROJECT" HOSPITAL_RELEASE="$previous" \
    POSTGRES_IMAGE="$registry-postgres:$previous" CADDY_IMAGE="$registry-caddy:$previous" \
    CURL_WORKER_IMAGE="$registry-curl-worker:$previous" LOSPOR_APPLIANCE_HOME="$home" \
    HOSPITAL_ALLOW_UNSUPPORTED_TEST_HOST=1 "$@")
}
dc() { release_run docker compose "$@"; }

# ── 1. The previous release, exactly as published ───────────────────────────────────────────
log "downloading the published release hospital-$previous"
# Everything but the multi-gigabyte offline image bundle: the online launcher pulls the images by digest.
gh release download "hospital-$previous" --repo "$REPOSITORY" --dir "$assets" \
  --pattern "*-release.lock" --pattern "*-release.lock.sha256" --pattern "*-deployment.tar.gz" \
  --pattern "*-manifest.json" --pattern "*-security-evidence.tar.gz"
lock="$assets/lospor-hospital-$previous-release.lock"
[ -f "$lock" ] && [ -f "$lock.sha256" ] || { echo "The release $previous has no lock to install from." >&2; exit 1; }
previous_lock_sha256="$(sha256sum "$lock" | awk '{print $1}')"

# The launcher's own scripts come from this checkout; the release is installed from its published lock.
for script in activate-verified-release.sh installed-release-state.sh operator-locale.sh run-online-release.sh \
  update-pipeline-lib.sh verify-loaded-release-images.sh verify-release.sh; do
  cp "$root/scripts/$script" "$bootstrap/scripts/$script"
done
ln -s "$home" "$bootstrap/.lospor-home"

log "installing hospital-$previous in the isolated test appliance"
HOSPITAL_ALLOW_UNSUPPORTED_TEST_HOST=1 HOSPITAL_RELEASE_TEST_ONLY=1 HOSPITAL_TEST_RETAIN_ON_SUCCESS=1 \
  sh "$bootstrap/scripts/run-online-release.sh" "$lock" "$lock.sha256" "$assets" -- \
  sh -c 'set -e; sudo -E sh scripts/test-install.sh; [ -e .env ] || ln -s "$LOSPOR_APPLIANCE_HOME/.env" .env'
test -L "$home/current" || { echo "The previous release did not install." >&2; exit 1; }
release_directory="$(cd "$home/current" && pwd -P)"

# ── 2. A synthetic clinician and the checks, which must pass BEFORE the new schema (the control) ─
# Where the operator-credential check of doctor starts to fail, if it does (exit 14: the two stores disagree).
operator_check() {
  if release_run sh scripts/appliance-operator.sh verify >/dev/null 2>&1; then log "operator-credential check $1: ok"; else log "operator-credential check $1: FAILS (exit $?)"; fi
}
operator_check "right after the installation"
log "creating the synthetic clinician"
# The test seed also rewrites the installation's operator (the seeded administrator, generation 1). On this installation the
# operator is the one the installer created, and Status holds its generation: the two stores would disagree and doctor would
# fail for a reason that has nothing to do with the schema. The installation row is put back as it was.
installation_sql() { dc exec -T postgres psql -v ON_ERROR_STOP=1 -U lospor -d lospor "$@"; }
saved_operator="$(installation_sql -tA -F '|' -c "select \"applianceOperatorUserId\", \"operatorCredentialGeneration\" from \"HospitalInstallation\" where id = 'local'" | tr -d '\r')"
dc --profile tools run --rm -T tools ./node_modules/.bin/tsx scripts/seed-e2e-user.ts 2>&1 | tail -n 12
if [ -n "$saved_operator" ]; then
  operator_user="${saved_operator%%|*}"; operator_generation="${saved_operator##*|}"
  if [ -n "$operator_user" ]; then
    installation_sql -c "update \"HospitalInstallation\" set \"applianceOperatorUserId\" = '$operator_user', \"operatorCredentialGeneration\" = $operator_generation where id = 'local'" >/dev/null
  else
    installation_sql -c "update \"HospitalInstallation\" set \"applianceOperatorUserId\" = null, \"operatorCredentialGeneration\" = $operator_generation where id = 'local'" >/dev/null
  fi
fi
operator_check "after the synthetic clinician was created"

token_of() { sed -n 's/.*"access_token" *: *"\([^"]*\)".*/\1/p'; }
# The case's own id is the first "id" of the body; a nested patient reference has an "id" of its own after it.
id_of() { sed -n 's/^{ *"id" *: *"\([^"]*\)".*/\1/p' | head -n 1; }
http_status() { curl -sk -o /dev/null -w '%{http_code}' --max-time 30 "$@" 2>/dev/null || echo 000; }

login() {
  printf '{"username":"%s","password":"%s"}' "$CLINICIAN_USERNAME" "$CLINICIAN_PASSWORD" \
    | curl -sk --max-time 30 -H 'Content-Type: application/json' --data-binary @- "https://$CLINICAL/v1/auth/token" | token_of
}

doctor_run() { release_run sh $doctor_flags scripts/doctor.sh 2>&1; }
doctor_flags=""

# What to look at when a gate fails: the sign-in answer and the end of doctor's output. The clinician's
# password is a test constant of the repository, so printing the answer is safe.
diagnose() {
  log "diagnosis"
  body="$work/login.body"
  code="$(printf '{"username":"%s","password":"%s"}' "$CLINICIAN_USERNAME" "$CLINICIAN_PASSWORD"     | curl -sk -o "$body" -w '%{http_code}' --max-time 30 -H 'Content-Type: application/json' --data-binary @- "https://$CLINICAL/v1/auth/token" 2>/dev/null || echo 000)"
  log "sign-in as the synthetic clinician: http $code: $(cut -c1-300 "$body" 2>/dev/null)"
  log "the synthetic clinician in the database:"
  dc exec -T postgres psql -U lospor -d lospor -tAc "select \"usernameCanonical\", role, \"accountKind\", \"activatedAt\" is not null as activated from \"User\" where \"usernameCanonical\" ilike '%member-a%';" 2>&1 | head -5 || true
  log "creating a case as the synthetic clinician:"
  token="$(login)"
  create_body="$work/create.body"
  create_code="$(printf '{"patientNumber":"ROLLBACK-PROOF-%s-D","preop":{"ageYears":40,"sex":"MALE","heightCm":176,"weightKg":70}}' "$(date +%s)" | curl -sk -o "$create_body" -w '%{http_code}' --max-time 30 -H "Authorization: Bearer $token" -H 'Content-Type: application/json' --data-binary @- "https://$CLINICAL/v1/cases" 2>/dev/null || echo 000)"
  log "POST /v1/cases: http $create_code: $(cut -c1-500 "$create_body" 2>/dev/null)"
  log "the end of doctor's trace:"
  doctor_flags="-x"
  doctor_run | tail -n 25 || true
  doctor_flags=""
  log "the operator-credential check, traced:"
  release_run sh -x scripts/appliance-operator.sh verify 2>&1 | tail -n 30 || true
}

gates="$work/gates"
case_id=""

# Sets one line per gate in $gates: <name>=true|false. Reads and writes through the previous release's own HTTP API.
run_gates() {
  : > "$gates"
  gate() { printf '%s=%s\n' "$1" "$2" >> "$gates"; log "gate $1: $2"; }
  [ "$(http_status "https://$CLINICAL/health/live")" = 200 ] && gate previous-api-live true || gate previous-api-live false
  [ "$(http_status "https://$CLINICAL/health/ready")" = 200 ] && gate previous-api-ready true || gate previous-api-ready false
  [ "$(http_status "https://$CLINICAL/login")" = 200 ] && gate previous-web-smoke true || gate previous-web-smoke false
  [ "$(http_status "https://$CLINICAL/app/")" = 200 ] && gate previous-pwa-smoke true || gate previous-pwa-smoke false

  token="$(login)"
  read_ok=false
  if [ -n "$token" ]; then
    if [ -z "$case_id" ]; then
      case_id="$(printf '{"patientNumber":"ROLLBACK-PROOF-%s-1","preop":{"ageYears":40,"sex":"MALE","heightCm":176,"weightKg":70}}' "$(date +%s)" \
        | curl -sk --max-time 30 -H "Authorization: Bearer $token" -H 'Content-Type: application/json' --data-binary @- "https://$CLINICAL/v1/cases" | id_of)"
    fi
    [ -n "$case_id" ] && [ "$(http_status -H "Authorization: Bearer $token" "https://$CLINICAL/v1/cases/$case_id")" = 200 ] && read_ok=true
  fi
  gate clinical-read "$read_ok"

  write_ok=false
  if [ -n "$token" ]; then
    new_id="$(printf '{"patientNumber":"ROLLBACK-PROOF-%s-2","preop":{"ageYears":52,"sex":"FEMALE","heightCm":165,"weightKg":64}}' "$(date +%s)" \
      | curl -sk --max-time 30 -H "Authorization: Bearer $token" -H 'Content-Type: application/json' --data-binary @- "https://$CLINICAL/v1/cases" | id_of)"
    if [ -n "$new_id" ]; then
      patched="$(printf '{"intraop":{"ecg":true,"timezone":"Europe/Sofia"}}' \
        | curl -sk -o /dev/null -w '%{http_code}' --max-time 30 -X PATCH -H "Authorization: Bearer $token" -H 'Content-Type: application/json' --data-binary @- "https://$CLINICAL/v1/cases/$new_id" 2>/dev/null || echo 000)"
      [ "$patched" = 200 ] && [ "$(http_status -H "Authorization: Bearer $token" "https://$CLINICAL/v1/cases/$new_id")" = 200 ] && write_ok=true
    fi
  fi
  gate clinical-write "$write_ok"

  if doctor_run >/dev/null; then gate doctor true; else gate doctor false; fi
}

log "control: the previous release on its own schema"
run_gates
if grep -q '=false' "$gates"; then
  echo "The control failed: the previous release does not pass its own gates on its own schema, so nothing below would mean anything." >&2
  cat "$gates" >&2
  diagnose
  exit 1
fi

# ── 3. The new schema ───────────────────────────────────────────────────────────────────────
psql_run() { dc exec -T postgres psql -v ON_ERROR_STOP=1 -U lospor -d lospor "$@"; }
record_migration() {
  psql_run -c "INSERT INTO \"_prisma_migrations\" (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count) VALUES (gen_random_uuid()::text, repeat('0', 64), now(), '$1', NULL, NULL, now(), 1);" >/dev/null
}

case "$scenario" in
  additive)
    new_migration="20991231000000_synthetic_proof_additive"
    log "applying the synthetic additive migration $new_migration"
    psql_run >/dev/null <<'SQL'
ALTER TABLE "Case" ADD COLUMN "syntheticNullable" TEXT;
ALTER TABLE "Case" ADD COLUMN "syntheticWithDefault" TEXT NOT NULL DEFAULT 'none';
CREATE TABLE "SyntheticProofTable" ("id" TEXT PRIMARY KEY, "note" TEXT NOT NULL DEFAULT '', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
SQL
    record_migration "$new_migration"
    ;;
  breaking)
    new_migration="20991231000001_synthetic_proof_breaking"
    log "applying the synthetic BREAKING migration $new_migration (a NOT NULL column with no default)"
    psql_run >/dev/null <<'SQL'
ALTER TABLE "Case" ADD COLUMN "syntheticRequired" TEXT NOT NULL DEFAULT 'x';
ALTER TABLE "Case" ALTER COLUMN "syntheticRequired" DROP DEFAULT;
SQL
    record_migration "$new_migration"
    ;;
  real)
    new_migration=""
    for migration in $(ls "$migrations_directory" | sort); do
      [ -f "$migrations_directory/$migration/migration.sql" ] || continue
      log "applying the migration $migration"
      psql_run < "$migrations_directory/$migration/migration.sql" >/dev/null
      record_migration "$migration"
      new_migration="$migration"
    done
    [ -n "$new_migration" ] || { echo "No migrations in $migrations_directory." >&2; exit 2; }
    ;;
esac

# ── 4. The previous services, started fresh on the new schema ───────────────────────────────
log "restarting the previous services on the new schema"
dc restart api web pwa >/dev/null
sleep 5
attempts=0
while [ "$attempts" -lt 60 ]; do
  [ "$(http_status "https://$CLINICAL/health/ready")" = 200 ] && break
  attempts=$((attempts + 1)); sleep 2
done

log "the previous release on the new schema"
# case_id is kept: the case made before the migration is read back on the new schema, and a new one is written.
run_gates

# ── 5. The verdict ──────────────────────────────────────────────────────────────────────────
results_json="$out/gates.json"
{
  printf '{'
  sep=''
  while IFS='=' read -r name value; do printf '%s"%s": %s' "$sep" "$name" "$value"; sep=', '; done < "$gates"
  printf '}\n'
} > "$results_json"
log "gate results: $(cat "$results_json")"

if [ "$scenario" = breaking ]; then
  if grep -q '^clinical-write=false$' "$gates"; then
    log "the breaking migration was caught: clinical-write failed, as it must. No proof is written."
    exit 0
  fi
  echo "The breaking migration was NOT caught: clinical-write passed. The experiment cannot tell compatible from incompatible." >&2
  exit 1
fi

if grep -q '=false' "$gates"; then
  echo "A gate failed on the new schema: the previous release is not service-compatible with it. No proof is written." >&2
  diagnose
  exit 1
fi
proof="$out/rollback-compatibility-proof.json"
digest="$(node "$root/scripts/rollback-proof-cli.mjs" build --release "$release" --previous "$previous" \
  --previous-lock-sha256 "$previous_lock_sha256" --migration "$new_migration" --results "$results_json" --out "$proof")"
log "proof written: $proof (sha256 $digest)"
