#!/bin/sh
# Automatic updates (Hospital 1.23.0). Sourced by update-agent-loop.sh.
#
# With HOSPITAL_UPDATE_POLICY=automatic in site.env, the update agent downloads,
# verifies and installs a newer signed release by itself, under four rules the
# site agreed to when it turned this on:
#
#   - Only inside the update window, the same window a person's scheduled
#     install waits for.
#   - Only a release that can go back without restoring the database: rollback
#     policy service-compatible, or (1.24.0) a release that ships no migration,
#     whose newest migration is the installed release's own. Both trees declare
#     it in their authenticated release-compatibility.tsv, and the release check
#     refuses a new migration older than the previous release's newest, so equal
#     means the database is not touched. Activation already rolls such a release
#     back without a restore. Any other release is downloaded, and then waits
#     for a person to press Apply in Status.
#   - Never while a case is in progress: an intraoperative record started in
#     the last 48 hours and not ended. A planned end is saved as an end still
#     ahead, so that case is running too. The install waits for a later poll in
#     the window. When the database cannot answer, a case is assumed to be in
#     progress: an update is never worth guessing about a running anaesthetic.
#   - One automatic try per release and step. A download or install that failed
#     is not retried by itself; a person reads Status first.
#
# The default is manual: nothing here acts unless the site chose automatic.
# Everything else is the ordinary path. The agent writes the same request a
# person's click writes, and the same prepare and apply scripts run, with the
# same verification, pre-update backup and rollback.

AUTO_UPDATE_CASES_SQL='SELECT count(*) FROM "IntraoperativeRecord" i JOIN "Case" c ON c.id = i."caseId" WHERE i."startedAt" IS NOT NULL AND (i."endedAt" IS NULL OR i."endedAt" > now()) AND i."startedAt" > now() - make_interval(hours => 48) AND c.status::text <> '"'"'CANCELLED'"'"''

auto_update_policy() {
  auto_policy_value="$(site_config_value "$update_appliance_home/site.env" HOSPITAL_UPDATE_POLICY 2>/dev/null || true)"
  case "$auto_policy_value" in automatic) printf '%s\n' automatic ;; *) printf '%s\n' manual ;; esac
}

auto_update_attempts_file() { printf '%s\n' "$update_private_dir/auto-update-attempts"; }

auto_update_tried() {
  grep -Fxq "$1 $2" "$(auto_update_attempts_file)" 2>/dev/null
}

auto_update_record_try() {
  auto_attempts="$(auto_update_attempts_file)"
  (umask 077; printf '%s %s\n' "$1" "$2" >> "$auto_attempts")
  update_sync_path "$auto_attempts" 2>/dev/null || true
}

# auto_update_newer A B: true when version A is newer than version B ("-" is
# older than anything).
auto_update_newer() {
  [ "$1" != - ] || return 1
  [ "$2" != - ] || return 0
  [ "$(release_version_compare "$1" "$2")" -eq 1 ]
}

# The decision, from plain facts, so every rule is testable without a server:
#   auto_update_decide POLICY INSTALLED LATEST PHASE TARGET PREPARED ROLLBACK [SCHEMA]
# PHASE is the update transition phase or "-"; TARGET its version or "-";
# PREPARED/ROLLBACK the verified prepared release or "-"; SCHEMA is "same" when
# the prepared release ships no migration, else "-". Prints
# "ACTION STATE VERSION": ACTION is none, prepare or apply; STATE is what Status
# shows (off, current, busy, needs-person, failed, waiting-for-person,
# already-tried, download, install).
auto_update_decide() {
  d_policy="$1"; d_installed="$2"; d_latest="$3"; d_phase="$4"; d_target="$5"
  d_prepared="$6"; d_rollback="$7"; d_schema="${8:--}"
  if [ "$d_policy" != automatic ]; then echo "none off -"; return 0; fi
  case "$d_phase" in
    ACCEPTED|PREPARING|APPLYING) echo "none busy ${d_target}"; return 0 ;;
    NEEDS_OPERATOR) echo "none needs-person ${d_target}"; return 0 ;;
  esac
  # A newer release than any already downloaded: download it first. Status
  # offers Apply only for the newest release, so installing an older download
  # would also be the wrong release.
  if auto_update_newer "$d_latest" "$d_installed" && auto_update_newer "$d_latest" "$d_prepared"; then
    if auto_update_tried prepare "$d_latest" \
      || { [ "$d_phase" = FAILED ] && [ "$d_target" = "$d_latest" ]; }; then
      echo "none already-tried $d_latest"; return 0
    fi
    echo "prepare download $d_latest"; return 0
  fi
  if auto_update_newer "$d_prepared" "$d_installed"; then
    if [ "$d_rollback" != service-compatible ] && [ "$d_schema" != same ]; then
      echo "none waiting-for-person $d_prepared"; return 0
    fi
    if auto_update_tried apply "$d_prepared" \
      || { [ "$d_phase" = FAILED ] && [ "$d_target" = "$d_prepared" ]; }; then
      echo "none already-tried $d_prepared"; return 0
    fi
    echo "apply install $d_prepared"; return 0
  fi
  echo "none current -"
}

# How many cases are in progress. Exit 0 with a number, or non-zero when the
# database could not say.
auto_update_cases_in_progress() {
  if [ "${HOSPITAL_UPDATE_TEST_ONLY:-0}" = 1 ] && [ -n "${HOSPITAL_AUTO_UPDATE_TEST_CASES:-}" ]; then
    [ "$HOSPITAL_AUTO_UPDATE_TEST_CASES" != error ] || return 1
    printf '%s\n' "$HOSPITAL_AUTO_UPDATE_TEST_CASES"
    return 0
  fi
  auto_cases="$(cd "$update_root" && timeout 60 docker compose exec -T postgres \
    psql --username=lospor --dbname=lospor --tuples-only --no-align --set=ON_ERROR_STOP=1 \
      --command="$AUTO_UPDATE_CASES_SQL" 2>/dev/null)" || return 1
  auto_cases="$(printf '%s' "$auto_cases" | tr -d '[:space:]')"
  case "$auto_cases" in ''|*[!0-9]*) return 1 ;; esac
  printf '%s\n' "$auto_cases"
}

# What Status shows: the policy, and what automatic updating is doing or
# waiting for. Written every poll, like the agent's own projection, so Status
# can tell a fresh answer from a stale one.
auto_update_projection_write() {
  p_policy="$1"; p_state="$2"; p_version="${3:--}"
  case "$p_state" in
    off|current|busy|needs-person|failed|waiting-for-person|already-tried|download|install|waiting-for-window|waiting-for-case|case-check-failed) ;;
    *) return 1 ;;
  esac
  [ "$p_version" = - ] || update_valid_version "$p_version" || return 1
  p_file="$update_projection_dir/auto-update.v1.json"
  p_tmp="$p_file.tmp.$$"
  p_prior_umask="$(umask)"
  umask 022
  {
    printf '{"schemaVersion":1,"signalType":"auto-update","observedAt":"%s","policy":"%s","state":"%s"' \
      "$(update_now_iso)" "$p_policy" "$p_state"
    [ "$p_version" = - ] || printf ',"version":"%s"' "$p_version"
    printf '}\n'
  } > "$p_tmp" || { umask "$p_prior_umask"; return 1; }
  umask "$p_prior_umask"
  chmod 0644 "$p_tmp" || return 1
  update_durable_replace "$p_tmp" "$p_file"
}

# The newest migration the installed release declares, from its own
# release-compatibility.tsv (authenticated by its release lock). Anything
# missing, oversized, malformed or symlinked fails, and the caller then treats
# the release as one that migrates.
auto_update_installed_schema_max() {
  release_state_read "$update_appliance_home" 2>/dev/null || return 1
  i_descriptor="$state_release_root/release-compatibility.tsv"
  [ -f "$i_descriptor" ] && [ ! -L "$i_descriptor" ] || return 1
  [ "$(wc -c < "$i_descriptor" | tr -d '[:space:]')" -le 512 ] || return 1
  i_schema="$(awk -F '\t' \
    'NR == 1 && NF == 7 && $1 == "LOSPOR-HOSPITAL-RELEASE-COMPATIBILITY-V1" { print $4 }' "$i_descriptor")"
  printf '%s\n' "$i_schema" | grep -Eq '^[0-9]{14}_[a-z0-9_]{1,80}$' || return 1
  printf '%s\n' "$i_schema"
}

# The facts the decision needs, read from the agent's own records.
auto_update_facts() {
  f_installed=-
  if release_state_read "$update_appliance_home" 2>/dev/null; then f_installed="$state_version"; fi
  f_latest="$(awk -F '\t' 'NR == 1 && $1 == "LOSPOR-HOSPITAL-UPDATE-STATUS-V1" && $5 == "update-available" { print $4 }' \
    "$update_appliance_home/.data/update-status.tsv" 2>/dev/null || true)"
  update_valid_version "${f_latest:-x}" 2>/dev/null || f_latest=-
  f_phase=-; f_target=-
  if update_transition_read 2>/dev/null; then f_phase="$transition_phase"; f_target="${transition_target:--}"; fi
  f_prepared=-; f_rollback=-; f_schema=-
  if [ "${HOSPITAL_UPDATE_TEST_ONLY:-0}" = 1 ] && [ -n "${HOSPITAL_AUTO_UPDATE_TEST_PREPARED:-}" ]; then
    # "VERSION POLICY [same]"
    # shellcheck disable=SC2086
    set -- $HOSPITAL_AUTO_UPDATE_TEST_PREPARED
    f_prepared="$1"; f_rollback="$2"; f_schema="${3:--}"
  elif update_latest_descriptor 2>/dev/null; then
    f_prepared="$descriptor_version"; f_rollback="$descriptor_rollback_policy"
    if f_installed_schema="$(auto_update_installed_schema_max)" \
      && [ "$f_installed_schema" = "$descriptor_schema_max" ]; then
      f_schema=same
    fi
  fi
}

# One step, called by the agent every poll while it holds the request lock and
# nothing else was handled. Writes the request a person's click would write
# and hands it to process_consumed, the same path a click takes. Returns 0 when
# it started an operation.
auto_update_step() {
  s_policy="$(auto_update_policy)"
  auto_update_facts
  s_decision="$(auto_update_decide "$s_policy" "$f_installed" "$f_latest" "$f_phase" "$f_target" "$f_prepared" "$f_rollback" "$f_schema")"
  s_action="${s_decision%% *}"; s_rest="${s_decision#* }"
  s_state="${s_rest%% *}"; s_version="${s_rest#* }"
  if [ "$s_action" = none ]; then
    auto_update_projection_write "$s_policy" "$s_state" "$s_version" || true
    return 1
  fi
  if ! inside_window; then
    auto_update_projection_write "$s_policy" waiting-for-window "$s_version" || true
    return 1
  fi
  s_window=none
  if [ "$s_action" = apply ]; then
    s_window=scheduled
    if ! s_cases="$(auto_update_cases_in_progress)"; then
      auto_update_projection_write "$s_policy" case-check-failed "$s_version" || true
      return 1
    fi
    if [ "$s_cases" -gt 0 ]; then
      auto_update_projection_write "$s_policy" waiting-for-case "$s_version" || true
      return 1
    fi
  fi
  s_id="$(od -An -N16 -tx1 /dev/urandom | tr -d ' \n')"
  s_inflight="$update_inflight_dir/$s_action.request.v2.tsv"
  [ ! -e "$s_inflight" ] || return 1
  auto_update_record_try "$s_action" "$s_version"
  auto_update_projection_write "$s_policy" "$s_state" "$s_version" || true
  (umask 077; printf 'LOSPOR-HOSPITAL-UPDATE-REQUEST-V2\t%s\t%s\t%s\t%s\t%s\n' \
    "$s_action" "$s_id" "$s_version" "$(update_now_epoch)" "$s_window" > "$s_inflight")
  process_consumed "$s_inflight" "$s_action"
  return 0
}
