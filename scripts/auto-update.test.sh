#!/bin/sh
# The automatic-update decision (scripts/auto-update-lib.sh), rule by rule. Pure
# facts in, one decision out, so this needs no root, no Docker and no agent; the
# agent suite (update-agent.test.sh) drives the same rules end to end.
set -eu

root="$(CDPATH= cd -- "$(dirname "$0")/.." && pwd -P)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT HUP INT TERM
tests=0
ok() { tests=$((tests + 1)); printf 'ok %s - %s\n' "$tests" "$1"; }
fail() { echo "FAIL: $1" >&2; exit 1; }

. "$root/scripts/installed-release-state.sh"
. "$root/scripts/auto-update-lib.sh"
update_private_dir="$work/private"
mkdir -p "$update_private_dir"
update_sync_path() { :; }

decide() { auto_update_decide "$@"; }
expect() { got="$(decide $2)"; [ "$got" = "$3" ] || fail "$1: expected '$3', got '$got'"; }

expect "manual does nothing" "manual 1.4.0 1.4.1 - - - -" "none off -"
expect "blank or unknown policy reads as manual" "sometimes 1.4.0 1.4.1 - - - -" "none off -"
ok "nothing happens unless the site chose automatic"

expect "a newer published release is downloaded" "automatic 1.4.0 1.4.1 - - - -" "prepare download 1.4.1"
expect "a newer release than the download is downloaded first" "automatic 1.4.0 1.4.2 PREPARED 1.4.1 1.4.1 service-compatible" "prepare download 1.4.2"
expect "nothing newer, nothing to do" "automatic 1.4.1 - COMPLETED 1.4.1 - -" "none current -"
expect "an older published release is ignored" "automatic 1.4.1 1.4.0 - - - -" "none current -"
ok "the newest published release is downloaded, and only a newer one"

expect "a download that can go back without a restore is installed" "automatic 1.4.0 1.4.1 PREPARED 1.4.1 1.4.1 service-compatible" "apply install 1.4.1"
expect "a download that needs a restore to go back waits for a person" "automatic 1.4.0 1.4.1 PREPARED 1.4.1 1.4.1 backup-required" "none waiting-for-person 1.4.1"
expect "an unknown rollback policy waits for a person" "automatic 1.4.0 1.4.1 PREPARED 1.4.1 1.4.1 -" "none waiting-for-person 1.4.1"
ok "only a release that can go back without restoring the database is installed automatically"

for phase in ACCEPTED PREPARING APPLYING; do
  expect "$phase is left alone" "automatic 1.4.0 1.4.1 $phase 1.4.1 1.4.1 service-compatible" "none busy 1.4.1"
done
expect "a technician's check stops it" "automatic 1.4.0 1.4.1 NEEDS_OPERATOR 1.4.1 1.4.1 service-compatible" "none needs-person 1.4.1"
ok "an operation under way or a technician's check is never overtaken"

expect "a failed download of this release is not retried" "automatic 1.4.0 1.4.1 FAILED 1.4.1 - -" "none already-tried 1.4.1"
expect "a failed install of this release is not retried" "automatic 1.4.0 1.4.1 FAILED 1.4.1 1.4.1 service-compatible" "none already-tried 1.4.1"
expect "a failure of an older release does not block a newer one" "automatic 1.4.0 1.4.2 FAILED 1.4.1 - -" "prepare download 1.4.2"
auto_update_record_try prepare 1.4.3
expect "an automatic download is tried once" "automatic 1.4.0 1.4.3 COMPLETED 1.4.0 - -" "none already-tried 1.4.3"
auto_update_record_try apply 1.4.3
expect "an automatic install is tried once" "automatic 1.4.0 1.4.3 PREPARED 1.4.3 1.4.3 service-compatible" "none already-tried 1.4.3"
[ "$(uname -s)" != Linux ] || [ "$(stat -c %a "$update_private_dir/auto-update-attempts")" = 600 ] || fail "the attempts record is readable by others"
ok "each release and step is tried automatically once; a failure waits for a person"

# The case query names the real tables and columns and excludes nothing else.
printf '%s\n' "$AUTO_UPDATE_CASES_SQL" | grep -q '"IntraoperativeRecord"' || fail "the case query does not read intraoperative records"
printf '%s\n' "$AUTO_UPDATE_CASES_SQL" | grep -q '"endedAt" IS NULL' || fail "the case query does not look for unended records"
printf '%s\n' "$AUTO_UPDATE_CASES_SQL" | grep -q "<> 'CANCELLED'" || fail "the case query is not quoted as SQL"
schema="$root/apps/api/prisma/schema.prisma"
awk '/^model IntraoperativeRecord \{/,/^\}/' "$schema" | grep -Eq '^[[:space:]]+startedAt[[:space:]]+DateTime\?' || fail "IntraoperativeRecord.startedAt is gone"
awk '/^model IntraoperativeRecord \{/,/^\}/' "$schema" | grep -Eq '^[[:space:]]+endedAt[[:space:]]+DateTime\?' || fail "IntraoperativeRecord.endedAt is gone"
grep -Eq '^[[:space:]]+CANCELLED$' "$schema" || fail "CaseStatus.CANCELLED is gone"
ok "the case-in-progress query matches the database schema"

HOSPITAL_UPDATE_TEST_ONLY=1 HOSPITAL_AUTO_UPDATE_TEST_CASES=error
export HOSPITAL_UPDATE_TEST_ONLY HOSPITAL_AUTO_UPDATE_TEST_CASES
! auto_update_cases_in_progress >/dev/null || fail "a database that could not answer read as no case in progress"
ok "a database that cannot answer is never read as no case in progress"

printf '1..%s\n' "$tests"
