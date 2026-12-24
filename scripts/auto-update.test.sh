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

expect "a backup-required release that ships no migration is installed" "automatic 1.4.0 1.4.1 PREPARED 1.4.1 1.4.1 backup-required same" "apply install 1.4.1"
expect "a backup-required release that migrates waits for a person" "automatic 1.4.0 1.4.1 PREPARED 1.4.1 1.4.1 backup-required -" "none waiting-for-person 1.4.1"
expect "an unknown policy with no migration is still installed" "automatic 1.4.0 1.4.1 PREPARED 1.4.1 1.4.1 - same" "apply install 1.4.1"
expect "a release with no migration that already failed is not retried" "automatic 1.4.0 1.4.1 FAILED 1.4.1 1.4.1 backup-required same" "none already-tried 1.4.1"
ok "a release that ships no migration is installed automatically whatever its rollback policy (1.24.0)"

# The installed release's newest migration, read strictly from its own tree.
update_appliance_home="$work/home"
release_state_read() { state_release_root="$work/tree"; }
mkdir -p "$work/tree"
row='LOSPOR-HOSPITAL-RELEASE-COMPATIBILITY-V1	1.4.0	20260530000000_init	20261214120000_case_activity	backup-required	-	0'
printf '%s\n' "$row" > "$work/tree/release-compatibility.tsv"
[ "$(auto_update_installed_schema_max)" = 20261214120000_case_activity ] || fail "the installed schema was not read"
printf 'LOSPOR-HOSPITAL-RELEASE-COMPATIBILITY-V1\t1.4.0\t20260530000000_init\tnot-a-migration\tbackup-required\t-\t0\n' > "$work/tree/release-compatibility.tsv"
! auto_update_installed_schema_max >/dev/null || fail "a malformed migration name was accepted"
printf 'OTHER-HEADER\t1.4.0\t20260530000000_init\t20261214120000_case_activity\tbackup-required\t-\t0\n' > "$work/tree/release-compatibility.tsv"
! auto_update_installed_schema_max >/dev/null || fail "a foreign header was accepted"
{ printf '%s\n' "$row"; head -c 600 /dev/zero | tr '\0' x; } > "$work/tree/release-compatibility.tsv"
! auto_update_installed_schema_max >/dev/null || fail "an oversized descriptor was accepted"
rm -f "$work/tree/release-compatibility.tsv"
! auto_update_installed_schema_max >/dev/null || fail "a missing descriptor was accepted"
if ln -s "$work/elsewhere.tsv" "$work/tree/release-compatibility.tsv" 2>/dev/null && [ -L "$work/tree/release-compatibility.tsv" ]; then
  printf '%s\n' "$row" > "$work/elsewhere.tsv"
  ! auto_update_installed_schema_max >/dev/null || fail "a symlinked descriptor was accepted"
fi
ok "the installed release's newest migration is read strictly, and any doubt reads as a migration"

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
# A planned end is saved as an endedAt still ahead: that case is running.
printf '%s\n' "$AUTO_UPDATE_CASES_SQL" | grep -Fq '(i."endedAt" IS NULL OR i."endedAt" > now())' || fail "a case with a planned end still ahead reads as ended"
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
