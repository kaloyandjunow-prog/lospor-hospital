#!/bin/sh
set -eu

# The PeriOp Laboratories mark, plain ASCII. Printed once, unconditionally,
# before the language prompt below -- it is brand identity, not a message,
# so it does not need a bg/en translation and should not wait on choosing one.
cat <<'BANNER' >&2

######  ####### ######  #######  #####  ######
##   ## ##      ##   ##   ###   ##   ## ##   ##
##   ## ##      ##   ##   ###   ##   ## ##   ##
######  ######  ######    ###   ##   ## ######
##      ##      ## ##     ###   ##   ## ##
##      ##      ##  ##    ###   ##   ## ##
##      ##      ##   ##   ###   ##   ## ##
##      ####### ##   ## #######  #####  ##

            L A B O R A T O R I E S

BANNER

# A guided front end for the supported install. It collects what the install
# needs, shows what the checks found, and then runs the ordinary scripts.
#
# It is a front end and nothing more. run-online-release.sh still verifies the
# lock, still pulls every image by digest, still refuses a mismatch; install.sh
# still creates the secrets and the first administrator. Nothing here can
# approve anything on the operator's behalf, and every failure below ends the
# run rather than offering to continue -- an installer whose checks can be
# clicked past is worse than no installer, because it looks like assurance.
#
# whiptail ships with Ubuntu Server. Without it, or without a terminal, this
# falls back to the plain prompts rather than requiring anything to be
# installed on a clinical host.

root="$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)"
cd "$root"
. "$root/scripts/installed-release-state.sh"

usage() {
  echo "Употреба / Usage: sh scripts/install-guided.sh <release.lock> <release.lock.sha256> <artifact-directory>" >&2
  exit 2
}
lock="${1:-}"; sidecar="${2:-}"; media="${3:-}"
[ -n "$lock" ] && [ -n "$sidecar" ] && [ -n "$media" ] || usage

have_ui=0
if [ -z "${HOSPITAL_INSTALL_PLAIN:-}" ] && command -v whiptail >/dev/null 2>&1 && [ -t 0 ] && [ -t 2 ]; then have_ui=1; fi
# A person at a terminal (with or without whiptail), as opposed to answers piped in or presets from the environment.
# Only a person is offered the standard path, asked again after a wrong answer, and shown a review: a pipe cannot be
# asked twice, and an unattended install must do exactly what its presets say.
interactive=0
if [ "$have_ui" -eq 1 ] || { [ -t 0 ] && [ -t 2 ]; }; then interactive=1; fi

# The answers given so far, without any password, kept so that a run stopped by a failed check or a wrong answer does
# not make the person type everything again. Read back as defaults, never as silent answers.
answers_file=""
[ "$interactive" -eq 1 ] && answers_file="$PWD/.lospor-guided-answers"
remembered() {
  [ -n "$answers_file" ] && [ -f "$answers_file" ] || return 0
  sed -n "s/^$1=//p" "$answers_file" | tail -n 1
}
remember() {
  [ -n "$answers_file" ] || return 0
  eval "remember_value=\${$1:-}"
  ( umask 077
    { [ ! -f "$answers_file" ] || grep -v "^$1=" "$answers_file" || true; printf '%s=%s\n' "$1" "$remember_value"; } > "$answers_file.new" \
      && mv "$answers_file.new" "$answers_file" ) 2>/dev/null || true
}

# A first installation continued with losporctl-install.sh --resume keeps the
# settings it already wrote. Asking for them again would only collect answers
# that are then ignored, because its secrets and databases were made for those.
resumed_site=""
if [ ! -f .env ] && [ -f .lospor-home/site.env ]; then resumed_site=.lospor-home/site.env; fi
configured_locale=""
if [ -f .env ]; then
  configured_locale="$(sed -n 's/^LOSPOR_DEFAULT_LOCALE=//p' .env | tail -n 1 | tr -d '\r"')"
elif [ -n "$resumed_site" ]; then
  configured_locale="$(sed -n 's/^LOSPOR_DEFAULT_LOCALE=//p' "$resumed_site" | tail -n 1 | tr -d '\r"')"
fi
requested_locale="${LOSPOR_DEFAULT_LOCALE:-$configured_locale}"
if [ -n "$requested_locale" ]; then
  case "$requested_locale" in
    bg|en) LOSPOR_DEFAULT_LOCALE="$requested_locale" ;;
    *) echo "LOSPOR_DEFAULT_LOCALE трябва да бъде bg или en / must be bg or en." >&2; exit 1 ;;
  esac
elif [ "$have_ui" -eq 1 ]; then
  LOSPOR_DEFAULT_LOCALE="$(whiptail --title "Език / Language" \
    --radiolist "Изберете език за инсталацията и приложенията.\nChoose the installation and application default language." \
    14 78 2 \
    bg "Български (по подразбиране / default)" ON \
    en "English" OFF \
    3>&1 1>&2 2>&3)" || {
      echo "Инсталирането е отменено. / Installation cancelled." >&2
      exit 1
    }
else
  printf '\nЕзик за инсталацията и приложенията / Installation and application language\n' >&2
  printf '  1) Български [по подразбиране / default]\n  2) English\n' >&2
  printf 'Избор / Choice [1]: ' >&2
  read -r language_choice || language_choice=""
  case "$language_choice" in
    ""|1|bg|BG|бг|БГ) LOSPOR_DEFAULT_LOCALE=bg ;;
    2|en|EN) LOSPOR_DEFAULT_LOCALE=en ;;
    *) echo "Невалиден избор. Въведете 1/bg или 2/en. / Invalid choice. Enter 1/bg or 2/en." >&2; exit 1 ;;
  esac
fi
export LOSPOR_DEFAULT_LOCALE

msg() {
  key="$1"
  case "$LOSPOR_DEFAULT_LOCALE:$key" in
    bg:title) printf '%s' "Инсталиране на LOSPOR Hospital" ;;
    bg:stopped) printf '%s' "прекратено" ;;
    bg:cancelled) printf '%s' "Инсталирането е отменено." ;;
    bg:password_empty) printf '%s' "Паролата на администратора не може да бъде празна." ;;
    bg:password_mismatch) printf '%s' "Паролите на администратора не съвпадат. Нищо не е променено." ;;
    bg:expected_digest) printf '%s' "Контролен код на изданието: 64 знака, получени отделно от файловете (SHA-256 на release.lock)" ;;
    bg:invalid_digest) printf '%s' "Това не е SHA-256. Очакват се 64 шестнадесетични знака." ;;
    bg:signature_invalid) printf '%s' "ПОДПИСЪТ НА ИЗДАНИЕТО НЕ СЪВПАДА С ДОВЕРЕНИЯ КЛЮЧ. Не инсталирайте тези файлове." ;;
    bg:fingerprint) printf '%s' "Отпечатък на ключа за подписване (от известието за инсталация; оставете празно, за да пропуснете)" ;;
    bg:acme_email) printf '%s' "Адрес за известия за сертификата" ;;
    bg:clinical_domain) printf '%s' "Адрес на LOSPOR за лекарите: име на сървъра (напр. lospor.bolnica.bg) или IP адрес (напр. 192.168.1.50)" ;;
    bg:research_domain) printf '%s' "Адрес на сайта за изследвания: второ име (напр. lospor-research.bolnica.bg); при IP адрес — същият адрес с порт, напр. 192.168.1.50:8443" ;;
    bg:supply_mode) printf '%s' "Откъде да се вземат файловете на системата: от интернет или от носителя?" ;;
    bg:resumed_settings) printf '%s' "Недовършената инсталация продължава с настройките, които вече е записала. За други настройки спрете и стартирайте инсталатора с --discard-unfinished. Клиничен адрес:" ;;
    bg:supply_offline_missing) printf '%s' "Избрано е инсталиране без мрежа, но носителят не съдържа всички offline части, изброени в lock." ;;
    bg:tls_mode) printf '%s' "Какъв сертификат за защитена връзка (HTTPS) да се ползва?" ;;
    bg:tls_ca) printf '%s' "Път до доверения CA сертификат на болницата" ;;
    bg:research_cidrs) printf '%s' "Мрежите за Research (HOSPITAL_RESEARCH_ALLOWED_CIDRS) не са точен и безопасен списък" ;;
    bg:status_cidrs) printf '%s' "Мрежите за Status (HOSPITAL_STATUS_ALLOWED_CIDRS) не са точен и безопасен списък" ;;
    bg:support_url) printf '%s' "Вътрешен HTTPS адрес или mailto: имейл за поддръжка (по избор; празно = местният администратор)" ;;
    bg:hospital_name) printf '%s' "Име на болницата" ;;
    bg:city) printf '%s' "Град" ;;
    bg:admin_email) printf '%s' "Имейл на администратора: с него се влиза в управлението „Status“" ;;
    bg:admin_username) printf '%s' "Потребителско име на първия администратор: 3–64 знака, започва с латинска буква; после латински букви, цифри, точка, долна черта или тире; без интервали" ;;
    bg:admin_first) printf '%s' "Собствено име на администратора" ;;
    bg:admin_last) printf '%s' "Фамилия на администратора" ;;
    bg:admin_password) printf '%s' "Парола на администратора" ;;
    bg:admin_password_confirm) printf '%s' "Потвърдете паролата на администратора" ;;
    bg:readiness) printf '%s' "готовност на сървъра" ;;
    bg:python_required) printf '%s' "Необходим е Python 3 за безопасна проверка на мрежовите CIDR граници." ;;
    en:title) printf '%s' "LOSPOR Hospital installation" ;;
    en:stopped) printf '%s' "stopped" ;;
    en:cancelled) printf '%s' "Installation cancelled." ;;
    en:password_empty) printf '%s' "The administrator password cannot be empty." ;;
    en:password_mismatch) printf '%s' "The administrator passwords did not match. Nothing was changed." ;;
    en:expected_digest) printf '%s' "Release check code: 64 characters you received separately from the files (the SHA-256 of release.lock)" ;;
    en:invalid_digest) printf '%s' "That is not a SHA-256 digest. Expected 64 hexadecimal characters." ;;
    en:signature_invalid) printf '%s' "THE RELEASE SIGNATURE DOES NOT MATCH THE TRUSTED KEY. Do not install these files." ;;
    en:fingerprint) printf '%s' "Release signing key fingerprint (from your install notice; leave empty to skip)" ;;
    en:acme_email) printf '%s' "Address for certificate notices" ;;
    en:clinical_domain) printf '%s' "LOSPOR address for the clinicians: a server name (e.g. lospor.hospital.org) or an IP address (e.g. 192.168.1.50)" ;;
    en:research_domain) printf '%s' "Research site address: a second name (e.g. lospor-research.hospital.org); for an IP address, the same address with a port, e.g. 192.168.1.50:8443" ;;
    en:supply_mode) printf '%s' "Where should the system files come from: the internet or this media?" ;;
    en:resumed_settings) printf '%s' "The unfinished installation continues with the settings it already wrote. For other settings, stop and run the installer with --discard-unfinished. Clinical name:" ;;
    en:supply_offline_missing) printf '%s' "Installing without a network was chosen, but the media does not contain every offline part the lock lists." ;;
    en:tls_mode) printf '%s' "Which certificate should secure the connection (HTTPS)?" ;;
    en:tls_ca) printf '%s' "Path to the hospital's trusted CA certificate" ;;
    en:research_cidrs) printf '%s' "The Research networks (HOSPITAL_RESEARCH_ALLOWED_CIDRS) are not an exact, safe list" ;;
    en:status_cidrs) printf '%s' "The Status networks (HOSPITAL_STATUS_ALLOWED_CIDRS) are not an exact, safe list" ;;
    en:support_url) printf '%s' "Internal HTTPS support URL or mailto: email (optional; blank = local administrator)" ;;
    en:hospital_name) printf '%s' "Hospital name" ;;
    en:city) printf '%s' "City" ;;
    en:admin_email) printf '%s' "Administrator email: used to sign in to the Status management page" ;;
    en:admin_username) printf '%s' "Administrator username for the first account: 3–64 characters, starts with a Latin letter, then Latin letters, numbers, . _ or -; no spaces" ;;
    en:admin_first) printf '%s' "Administrator's first name" ;;
    en:admin_last) printf '%s' "Administrator's last name" ;;
    en:admin_password) printf '%s' "Administrator password" ;;
    en:admin_password_confirm) printf '%s' "Confirm administrator password" ;;
    en:readiness) printf '%s' "host readiness" ;;
    en:python_required) printf '%s' "Python 3 is required to validate network CIDR boundaries safely." ;;
    bg:install_path) printf '%s' "Как да мине инсталирането?" ;;
    bg:path_standard) printf '%s' "Стандартно: само няколко въпроса, останалото е безопасно по подразбиране (препоръчително)" ;;
    bg:path_advanced) printf '%s' "Разширено: питат се още сертификатът, откъде се вземат файловете и др." ;;
    bg:hint_clinical) printf '%s' "Ако изберете IP адрес, по-късно може да се смени с име (команда на сървъра: losporctl config addresses), но тогава трябва и нов сертификат." ;;
    bg:invalid_address) printf '%s' "Това не е валиден адрес. Използвайте име на сървъра (напр. lospor.bolnica.bg) или IP адрес (напр. 192.168.1.50)." ;;
    bg:invalid_research_address) printf '%s' "Това не е валиден адрес за изследванията. Използвайте име или IP адрес с порт (напр. 192.168.1.50:8443)." ;;
    bg:invalid_email) printf '%s' "Това не е валиден имейл адрес (напр. ime@bolnica.bg)." ;;
    bg:invalid_required) printf '%s' "Това поле не може да остане празно." ;;
    bg:standard_certificate) printf '%s' "Получили ли сте от ИТ екипа на болницата файловете на сертификата за HTTPS (сертификат, ключ и CA)? Ако да, поставете ги на този сървър в secrets/tls (fullchain.pem и private.key), преди да продължите. Ако не, отговорете „не“." ;;
    bg:standard_certificate_temporary) printf '%s' "Системата ще стартира с временен сертификат: всяко устройство ще предупреждава, а телефоните няма да могат да инсталират приложението, докато не се сложи сертификатът на болницата. «Пускане в работа» и «Нуждае се от внимание» ще го напомнят." ;;
    bg:review_title) printf '%s' "Проверете отговорите" ;;
    bg:review_confirm) printf '%s' "Да започне ли инсталирането с тези отговори?" ;;
    bg:review_declined) printf '%s' "Нищо не е променено. Отговорите (без паролата) са запазени; стартирайте инсталатора отново, за да ги поправите." ;;
    bg:review_hospital) printf '%s' "Болница" ;;
    bg:review_clinical) printf '%s' "Адрес за лекарите" ;;
    bg:review_research) printf '%s' "Адрес за изследванията" ;;
    bg:review_certificate) printf '%s' "Сертификат" ;;
    bg:review_files) printf '%s' "Файлове на системата" ;;
    bg:review_admin) printf '%s' "Администратор" ;;
    bg:review_password) printf '%s' "Парола" ;;
    bg:review_password_set) printf '%s' "зададена (не се показва)" ;;
    bg:tls_operator) printf '%s' "от болничния ИТ екип" ;;
    bg:tls_acme) printf '%s' "публичен (Let's Encrypt)" ;;
    bg:tls_local) printf '%s' "временен, само за начало" ;;
    bg:files_connected) printf '%s' "от интернет" ;;
    bg:files_offline) printf '%s' "от носителя" ;;
    en:install_path) printf '%s' "How should the installation go?" ;;
    en:path_standard) printf '%s' "Standard: a few questions; everything else uses safe defaults (recommended)" ;;
    en:path_advanced) printf '%s' "Advanced: also asks for the certificate, where the files come from, and more" ;;
    en:hint_clinical) printf '%s' "If you choose an IP address, it can be changed to a name later (a server command: losporctl config addresses), but then a new certificate is needed too." ;;
    en:invalid_address) printf '%s' "That is not a valid address. Use a server name (e.g. lospor.hospital.org) or an IP address (e.g. 192.168.1.50)." ;;
    en:invalid_research_address) printf '%s' "That is not a valid research address. Use a name, or an IP address with a port (e.g. 192.168.1.50:8443)." ;;
    en:invalid_email) printf '%s' "That is not a valid email address (e.g. name@hospital.org)." ;;
    en:invalid_required) printf '%s' "This cannot be left empty." ;;
    en:standard_certificate) printf '%s' "Has hospital IT given you the HTTPS certificate files (certificate, key and CA)? If so, place them on this server in secrets/tls (fullchain.pem and private.key) before you continue. If not, answer no." ;;
    en:standard_certificate_temporary) printf '%s' "The system will start with a temporary certificate: every device will warn, and phones cannot install the app until the hospital's certificate is installed. Go-live and Needs attention will keep reminding you." ;;
    en:review_title) printf '%s' "Check your answers" ;;
    en:review_confirm) printf '%s' "Start the installation with these answers?" ;;
    en:review_declined) printf '%s' "Nothing has been changed. Your answers (without the password) were kept; run the installer again to correct them." ;;
    en:review_hospital) printf '%s' "Hospital" ;;
    en:review_clinical) printf '%s' "Address for clinicians" ;;
    en:review_research) printf '%s' "Address for research" ;;
    en:review_certificate) printf '%s' "Certificate" ;;
    en:review_files) printf '%s' "System files" ;;
    en:review_admin) printf '%s' "Administrator" ;;
    en:review_password) printf '%s' "Password" ;;
    en:review_password_set) printf '%s' "set (not shown)" ;;
    en:tls_operator) printf '%s' "from hospital IT" ;;
    en:tls_acme) printf '%s' "public (Let's Encrypt)" ;;
    en:tls_local) printf '%s' "temporary, to get started" ;;
    en:files_connected) printf '%s' "from the internet" ;;
    en:files_offline) printf '%s' "from the media" ;;
    *) echo "Missing installer translation: $key ($LOSPOR_DEFAULT_LOCALE)" >&2; exit 1 ;;
  esac
}

TITLE="$(msg title)"

command -v python3 >/dev/null 2>&1 || {
  printf '%s\n' "$(msg python_required)" >&2
  exit 1
}

say() {
  if [ "$have_ui" -eq 1 ]; then
    whiptail --title "$TITLE" --msgbox "$1" 16 74
  else
    printf '\n%s\n\n' "$1"
  fi
}

die() {
  if [ "$have_ui" -eq 1 ]; then
    whiptail --title "$TITLE — $(msg stopped)" --msgbox "$1" 16 74
  fi
  printf '%s\n' "$1" >&2
  exit 1
}

ask_value() {
  # variable label default [hint]
  eval "current=\${$1:-}"
  if [ -n "${current:-}" ]; then return 0; fi
  # A person who gave an answer in an earlier run sees it as the default; the placeholder is only for a first time.
  saved_answer="$(remembered "$1")"
  default_value="${saved_answer:-$3}"
  question="$2"
  if [ -n "${4:-}" ]; then question="$2

$4"; fi
  if [ "$have_ui" -eq 1 ]; then
    if [ -n "${4:-}" ]; then box_height=16; else box_height=10; fi
    value="$(whiptail --title "$TITLE" --inputbox "$question" "$box_height" 74 "$default_value" 3>&1 1>&2 2>&3)" \
      || die "$(msg cancelled)"
  else
    if [ -n "${4:-}" ]; then printf '\n%s\n' "$4" >&2; fi
    printf "%s [%s]: " "$2" "$default_value" >&2
    read -r value || value=""
  fi
  # The default is expanded inside eval, never pasted into its text: the research address defaults to the clinical one
  # typed a moment earlier, and a quote or a $( ) in it would otherwise be run as shell code or break the line.
  eval "$1=\${value:-\$default_value}"
  eval "export $1"
}

# The answers a person can get wrong are checked as they are given (10.10). A person is told what is wrong and asked
# again; answers piped in or taken from the environment cannot be asked twice, so they stop the install with the same
# plain sentence, before anything has been changed.
valid_required() { [ -n "$1" ] && ! printf '%s' "$1" | LC_ALL=C grep -q '[[:cntrl:]]'; }
valid_ipv4() {
  printf '%s\n' "$1" | grep -Eq '^[0-9]{1,3}(\.[0-9]{1,3}){3}$' \
    && printf '%s\n' "$1" | awk -F. '{ for (i = 1; i <= 4; i++) if ($i > 255) exit 1 }'
}
valid_dns_name() { printf '%s\n' "$1" | LC_ALL=C grep -Eq '^([A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$'; }
valid_clinical_address() { valid_ipv4 "$1" || valid_dns_name "$1"; }
valid_research_address() {
  valid_dns_name "$1" && return 0
  address_part="${1%%:*}"
  port_part="${1#*:}"
  valid_ipv4 "$address_part" || return 1
  [ "$1" = "$address_part" ] && return 0
  printf '%s\n' "$port_part" | grep -Eq '^[0-9]{1,5}$' && [ "$port_part" -ge 1 ] && [ "$port_part" -le 65535 ]
}
valid_email() { printf '%s\n' "$1" | LC_ALL=C grep -Eq '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'; }
valid_username() {
  [ "${#1}" -ge 3 ] && [ "${#1}" -le 64 ] && printf '%s\n' "$1" | LC_ALL=C grep -Eq '^[A-Za-z][A-Za-z0-9._-]*$'
}

# variable label-key default validator error-key [hint-key]
ask_checked() {
  checked_hint=""
  if [ -n "${6:-}" ]; then checked_hint="$(msg "$6")"; fi
  eval "preset=\${$1:-}"
  if [ -n "${preset:-}" ]; then
    "$4" "$preset" || die "$(msg "$5")"
    return 0
  fi
  while :; do
    ask_value "$1" "$(msg "$2")" "$3" "$checked_hint"
    eval "answer=\${$1:-}"
    if "$4" "$answer"; then break; fi
    [ "$interactive" -eq 1 ] || die "$(msg "$5")"
    eval "$1="
    say "$(msg "$5")"
  done
  remember "$1"
}



ask_secret() {
  # Two entries, compared. Never echoed, never exported, never written to .env:
  # install.sh takes it on standard input alone.
  #
  # An unattended first installation (the Hyper-V wizard's first boot) gives it
  # as a root-only file instead, typed twice and compared on Windows. It is read
  # once and removed before anything else happens.
  if [ -n "${HOSPITAL_BOOTSTRAP_ADMIN_PASSWORD_FILE:-}" ]; then
    password_file="$HOSPITAL_BOOTSTRAP_ADMIN_PASSWORD_FILE"
    unset HOSPITAL_BOOTSTRAP_ADMIN_PASSWORD_FILE
    [ -f "$password_file" ] && [ ! -L "$password_file" ] || die "$(msg password_empty)"
    first="$(head -n 1 "$password_file" | tr -d '\r')"
    rm -f "$password_file"
    second="$first"
  else
    # A person is asked again after an empty or mismatching password; answers piped in cannot be asked twice.
    while :; do
      if [ "$have_ui" -eq 1 ]; then
        first="$(whiptail --title "$TITLE" --passwordbox "$1" 10 74 3>&1 1>&2 2>&3)" \
          || die "$(msg cancelled)"
        second="$(whiptail --title "$TITLE" --passwordbox "$2" 10 74 3>&1 1>&2 2>&3)" \
          || die "$(msg cancelled)"
      else
        printf "%s: " "$1" >&2; stty -echo 2>/dev/null || true; read -r first;  stty echo 2>/dev/null || true; printf '\n' >&2
        printf "%s: " "$2" >&2; stty -echo 2>/dev/null || true; read -r second; stty echo 2>/dev/null || true; printf '\n' >&2
      fi
      if [ -z "$first" ]; then
        [ "$interactive" -eq 1 ] || die "$(msg password_empty)"
        say "$(msg password_empty)"; continue
      fi
      if [ "$first" != "$second" ]; then
        [ "$interactive" -eq 1 ] || die "$(msg password_mismatch)"
        say "$(msg password_mismatch)"; continue
      fi
      break
    done
    return 0
  fi
  [ -n "$first" ] || die "$(msg password_empty)"
  [ "$first" = "$second" ] || die "$(msg password_mismatch)"
}


# Is every offline image part the lock names actually on the media? The lock's
# artifact filenames are validated as [A-Za-z0-9][A-Za-z0-9._-]* before this
# runs, so they never contain whitespace and word splitting here is safe.
offline_media_complete() {
  offline_parts="$(awk -F'\t' '$1 == "artifact" && $2 == "offline-part" { print $4 }' "$lock")"
  [ -n "$offline_parts" ] || return 1
  for offline_part in $offline_parts; do
    [ -f "$media/$offline_part" ] || return 1
  done
  return 0
}

# Which launcher finishes the install. Both verify the same lock digest and the
# same signature -- those checks happen above, before either is chosen, and are
# not what distinguishes them. This only decides whether the images are pulled
# from GHCR or loaded from the media already in the room.
ask_supply_mode() {
  if [ -n "${HOSPITAL_INSTALL_SUPPLY_MODE:-}" ]; then
    case "$HOSPITAL_INSTALL_SUPPLY_MODE" in
      connected|offline) ;;
      *) die "$(msg supply_mode): connected or offline" ;;
    esac
  else
    # Suggest what the media supports, but never choose silently.
    if offline_media_complete; then supply_default=offline; else supply_default=connected; fi
    if [ "${HOSPITAL_INSTALL_PATH:-advanced}" = standard ]; then
      # The standard path takes what the media in the room supports, and says so in the review before anything runs.
      HOSPITAL_INSTALL_SUPPLY_MODE="$supply_default"
    elif [ "$have_ui" -eq 1 ]; then
      if [ "$supply_default" = offline ]; then connected_on=OFF; offline_on=ON
      else connected_on=ON; offline_on=OFF; fi
      if [ "$LOSPOR_DEFAULT_LOCALE" = bg ]; then
        HOSPITAL_INSTALL_SUPPLY_MODE="$(whiptail --title "$TITLE" --radiolist \
          "$(msg supply_mode)" 16 78 2 \
          connected "Изтегляне от интернет; изисква мрежа" "$connected_on" \
          offline "Зареждане от носителя; не изисква мрежа" "$offline_on" \
          3>&1 1>&2 2>&3)" || die "$(msg cancelled)"
      else
        HOSPITAL_INSTALL_SUPPLY_MODE="$(whiptail --title "$TITLE" --radiolist \
          "$(msg supply_mode)" 16 78 2 \
          connected "Download from the internet; needs a network" "$connected_on" \
          offline "Load from the media; needs no network" "$offline_on" \
          3>&1 1>&2 2>&3)" || die "$(msg cancelled)"
      fi
    else
      if [ "$LOSPOR_DEFAULT_LOCALE" = bg ]; then
        printf '\n%s\n  1) connected — изтегляне от интернет; изисква мрежа\n  2) offline — зареждане от носителя; не изисква мрежа\nИзбор [%s]: ' "$(msg supply_mode)" "$supply_default" >&2
      else
        printf '\n%s\n  1) connected — download from the internet; needs a network\n  2) offline — load from the media; needs no network\nChoice [%s]: ' "$(msg supply_mode)" "$supply_default" >&2
      fi
      read -r supply_choice || supply_choice=""
      case "$supply_choice" in
        "") HOSPITAL_INSTALL_SUPPLY_MODE="$supply_default" ;;
        1|connected) HOSPITAL_INSTALL_SUPPLY_MODE=connected ;;
        2|offline) HOSPITAL_INSTALL_SUPPLY_MODE=offline ;;
        *) die "$(msg supply_mode): connected or offline" ;;
      esac
    fi
  fi

  # Fail closed on the chosen path rather than quietly falling back to the
  # other one. Falling back would install from a source the operator did not
  # agree to, which is exactly the decision this prompt exists to record.
  if [ "$HOSPITAL_INSTALL_SUPPLY_MODE" = offline ]; then
    offline_media_complete || die "$(msg supply_offline_missing)"
  fi

  case "${HOSPITAL_UPDATE_SUPPLY_MODE:-$HOSPITAL_INSTALL_SUPPLY_MODE}" in
    connected|offline) ;;
    *) die "HOSPITAL_UPDATE_SUPPLY_MODE: connected or offline" ;;
  esac
  HOSPITAL_UPDATE_SUPPLY_MODE="${HOSPITAL_UPDATE_SUPPLY_MODE:-$HOSPITAL_INSTALL_SUPPLY_MODE}"
  export HOSPITAL_INSTALL_SUPPLY_MODE HOSPITAL_UPDATE_SUPPLY_MODE
}

# Standard or advanced (10.10). Only a person at a terminal choosing a first installation is offered it; an install
# with presets or piped answers is always the full list, exactly as before.
ask_install_path() {
  if [ -n "${HOSPITAL_INSTALL_PATH:-}" ]; then
    case "$HOSPITAL_INSTALL_PATH" in
      standard|advanced) ;;
      *) die "$(msg install_path): standard or advanced" ;;
    esac
  elif [ "$interactive" -eq 1 ] && [ ! -f .env ] && [ -z "$resumed_site" ]; then
    if [ "$have_ui" -eq 1 ]; then
      HOSPITAL_INSTALL_PATH="$(whiptail --title "$TITLE" --radiolist "$(msg install_path)" 14 78 2 \
        standard "$(msg path_standard)" ON \
        advanced "$(msg path_advanced)" OFF \
        3>&1 1>&2 2>&3)" || die "$(msg cancelled)"
    else
      printf '\n%s\n  1) %s\n  2) %s\n[1]: ' "$(msg install_path)" "$(msg path_standard)" "$(msg path_advanced)" >&2
      read -r path_choice || path_choice=""
      case "$path_choice" in
        ""|1|standard) HOSPITAL_INSTALL_PATH=standard ;;
        2|advanced) HOSPITAL_INSTALL_PATH=advanced ;;
        *) die "$(msg install_path): 1 or 2" ;;
      esac
    fi
  else
    HOSPITAL_INSTALL_PATH=advanced
  fi
  export HOSPITAL_INSTALL_PATH
}

# The standard path asks one plain question instead of the list of certificate types (10.10): are the hospital's own
# certificate files already to hand? Yes: the hospital's authority, as the advanced path's first choice. No: the
# temporary certificate, which lets the system start; it is named in the final summary, shown by Go-live and Needs
# attention as still to replace, and replaced with `losporctl config certificate`. Nobody to ask: the temporary one.
ask_standard_certificate() {
  HOSPITAL_TLS_MODE=local
  if [ "$interactive" -eq 1 ]; then
    if [ "$have_ui" -eq 1 ]; then
      if whiptail --title "$TITLE" --defaultno --yesno "$(msg standard_certificate)" 18 78; then HOSPITAL_TLS_MODE=operator; fi
    else
      printf '\n%s\n[y/N]: ' "$(msg standard_certificate)" >&2
      read -r certificate_answer || certificate_answer=""
      case "$certificate_answer" in y|Y|д|Д|да|Да|yes) HOSPITAL_TLS_MODE=operator ;; esac
    fi
    if [ "$HOSPITAL_TLS_MODE" = local ]; then say "$(msg standard_certificate_temporary)"; fi
  fi
  export HOSPITAL_TLS_MODE
}

ask_tls_mode() {
  if [ -n "${HOSPITAL_TLS_MODE:-}" ]; then
    case "$HOSPITAL_TLS_MODE" in acme|local|operator) return 0 ;; esac
    die "$(msg tls_mode): operator, acme or local"
  fi
  if [ "$have_ui" -eq 1 ]; then
    if [ "$LOSPOR_DEFAULT_LOCALE" = bg ]; then
      HOSPITAL_TLS_MODE="$(whiptail --title "$TITLE" --radiolist \
        "$(msg tls_mode)" 16 78 3 \
        operator "Сертификат от болничния ИТ екип (препоръчително)" ON \
        acme "Публичен сертификат; изисква входящ порт 80" OFF \
        local "Самоподписан сертификат само за тест" OFF \
        3>&1 1>&2 2>&3)" || die "$(msg cancelled)"
    else
      HOSPITAL_TLS_MODE="$(whiptail --title "$TITLE" --radiolist \
        "$(msg tls_mode)" 16 78 3 \
        operator "Certificate from hospital IT (recommended)" ON \
        acme "Public certificate; requires inbound port 80" OFF \
        local "Self-signed certificate for testing only" OFF \
        3>&1 1>&2 2>&3)" || die "$(msg cancelled)"
    fi
  else
    if [ "$LOSPOR_DEFAULT_LOCALE" = bg ]; then
      printf '\n%s\n  1) operator — сертификат от болничния ИТ екип [по подразбиране]\n  2) acme — публичен сертификат и входящ порт 80\n  3) local — самоподписан сертификат само за тест\nИзбор [1]: ' "$(msg tls_mode)" >&2
    else
      printf '\n%s\n  1) operator — certificate from hospital IT [default]\n  2) acme — public certificate and inbound port 80\n  3) local — self-signed certificate for testing only\nChoice [1]: ' "$(msg tls_mode)" >&2
    fi
    read -r tls_choice || tls_choice=""
    case "$tls_choice" in
      ""|1|operator) HOSPITAL_TLS_MODE=operator ;;
      2|acme) HOSPITAL_TLS_MODE=acme ;;
      3|local) HOSPITAL_TLS_MODE=local ;;
      *) die "$(msg tls_mode): operator, acme or local" ;;
    esac
  fi
  export HOSPITAL_TLS_MODE
}

# ── 1. Welcome ───────────────────────────────────────────────────────────────
# A pinned key means losporctl-install.sh (or an earlier install) already chose
# the trusted key, so the signature over the lock replaces a typed digest.
pinned_signing_key="$(release_state_appliance_home "$root")/secrets/release-signing-public.pem"
if [ -s "$pinned_signing_key" ]; then
  if [ "$LOSPOR_DEFAULT_LOCALE" = bg ]; then
    say "Това инсталира LOSPOR Hospital от издание, проверено по подпис.

Ще бъдете попитани само за данните на болницата и администратора;
контейнери и клинични данни ще бъдат създадени едва след проверката за готовност."
  else
    say "This installs the LOSPOR Hospital appliance from a signature-verified release.

You are asked only for the hospital and administrator details; containers and
clinical data are created only after the readiness check."
  fi
elif [ "$LOSPOR_DEFAULT_LOCALE" = bg ]; then
  say "Това инсталира LOSPOR Hospital от проверено издание.

Преди да продължите, са необходими:
  * файловете на изданието на този сървър
  * SHA-256 на release.lock, получен отделно
  * мрежов достъп до ghcr.io, само ако образите няма да се зареждат от носителя

Преди проверките може да бъде запазен само потвърденият ключ за подписване;
контейнери и клинични данни няма да бъдат създадени."
else
  say "This installs the LOSPOR Hospital appliance from a verified release.

Before continuing you need:
  * the release files on this host
  * the release.lock SHA-256, sent to you separately
  * network access to ghcr.io, only if images are not loaded from the media

Before the checks, only the signing key you explicitly confirm may be saved;
no containers or clinical data are created."
fi

# ── 2. The lock hash, compared against a separately carried value ────────────
# This is the root of trust. It is asked for rather than displayed, so the
# operator has to bring a value from somewhere other than the media -- a hash
# read off the same USB it is checking proves nothing.
#
# With a pinned key the signature is that separate value: it could only have
# been made with the maintainer's offline private key.
expected=""
if [ -s "$pinned_signing_key" ]; then
  sh scripts/verify-release-signature.sh "$lock" "$lock.sig" "$pinned_signing_key" >/dev/null \
    || die "$(msg signature_invalid)"
  expected="$(sha256sum "$lock" | awk '{print $1}')"
fi
ask_value expected "$(msg expected_digest)" ""
printf '%s\n' "$expected" | grep -Eq '^[a-f0-9]{64}$' \
  || die "$(msg invalid_digest)"
actual="$(sha256sum "$lock" | awk '{print $1}')"
if [ "$actual" != "$expected" ]; then
  if [ "$LOSPOR_DEFAULT_LOCALE" = bg ]; then
    die "RELEASE LOCK НЕ СЪВПАДА.

  очакван  $expected
  намерен  $actual

Не инсталирайте това издание. Получете файловете отново от доверено копие и
потвърдете отпечатъка с издателя."
  else
    die "RELEASE LOCK DOES NOT MATCH.

  expected  $expected
  found     $actual

Do not install this release. Obtain the assets again from a trusted copy and
check the digest with whoever published it."
  fi
fi
if [ "$LOSPOR_DEFAULT_LOCALE" = bg ]; then
  say "Release lock е проверен.

  $actual

Всеки останал файл сега се проверява спрямо този lock."
else
  say "Release lock verified.

  $actual

Every other file is now checked against this lock."
fi

# ── 2b. The signing key, pinned once so the digest above is the last one ─────
#
# Asked here, immediately after the digest, because it is the same act of trust
# and the operator has their install notice open. Confirming this fingerprint
# once is what stops them being sent a fresh digest before every future update.
#
# The key travels with the release, which is why it is confirmed rather than
# accepted: a release able to install its own key could authenticate every
# release after it. Declining is a supported answer -- the site simply keeps
# using a per-release digest.
release_signing_key="infra/release-signing/release-signing-public.pem"
if [ -s "$release_signing_key" ]; then
  offered="SHA256:$(openssl pkey -pubin -in "$release_signing_key" -outform DER 2>/dev/null \
    | openssl dgst -sha256 -binary | openssl base64 | tr -d '\r\n=')"
  appliance_home="$(release_state_appliance_home "$root")"
  pinned_key="$appliance_home/secrets/release-signing-public.pem"
  if [ -s "$pinned_key" ]; then
    # Already pinned. Compared, never re-asked: a prompt here would invite an
    # operator to approve a key change, which is the one thing they must not be
    # able to do from a screen the release itself produced.
    if ! sh scripts/pin-release-signing-key.sh "$release_signing_key"; then
      if [ "$LOSPOR_DEFAULT_LOCALE" = bg ]; then
        die "Това издание предлага ключ за подписване, различен от доверения от
тази система. Не го инсталирайте. Свържете се с издателя."
      else
        die "This release offers a different signing key than the one this
appliance trusts. Do not install it. Contact whoever published it."
      fi
    fi
  else
    # Asked through ask_value, so it can equally be supplied in the environment
    # like every other value here. A prompt that can only be answered by typing
    # is what made an unattended install feed answers positionally into standard
    # input, and get them out of step the moment the list changed.
    ask_value HOSPITAL_RELEASE_SIGNING_FINGERPRINT "$(msg fingerprint)" ""
    if [ -n "${HOSPITAL_RELEASE_SIGNING_FINGERPRINT:-}" ]; then
      pin_status=0
      sh scripts/pin-release-signing-key.sh "$release_signing_key" || pin_status=$?
      # Status 1 is the refusal this screen exists for: the key carried by the
      # release is not the one the operator was promised. Every other non-zero
      # status is an operational fault -- a directory it cannot write, a missing
      # openssl -- and printing the mismatch text for those sent an operator
      # hunting a tampered release over a permission bit, which is both wrong
      # and the fastest way to teach people that this warning means nothing.
      if [ "$pin_status" -eq 1 ]; then
        if [ "$LOSPOR_DEFAULT_LOCALE" = bg ]; then
          die "КЛЮЧЪТ ЗА ПОДПИСВАНЕ НЕ СЪВПАДА С ВЪВЕДЕНИЯ ОТПЕЧАТЪК.

  въведен от вас  $HOSPITAL_RELEASE_SIGNING_FINGERPRINT
  в това издание  $offered

Спрете. Получете файловете отново от доверено копие и потвърдете с издателя."
        else
          die "THE SIGNING KEY DOES NOT MATCH THE FINGERPRINT YOU ENTERED.

  you entered  $HOSPITAL_RELEASE_SIGNING_FINGERPRINT
  this release $offered

Stop. Obtain the assets again from a trusted copy and check with whoever
published them."
        fi
      elif [ "$pin_status" -ne 0 ]; then
        if [ "$LOSPOR_DEFAULT_LOCALE" = bg ]; then
          die "Ключът за подписване не можа да бъде записан (код $pin_status).

Отпечатъкът съвпадна: това не е проблем с изданието. Причината е отпечатана
по-горе."
        else
          die "The signing key could not be stored (status $pin_status).

The fingerprint matched: this is not a problem with the release. The reason
is printed above."
        fi
      fi
      if [ "$LOSPOR_DEFAULT_LOCALE" = bg ]; then
        say "Ключът за подписване е запазен като доверен.

  $offered

Бъдещите издания ще се проверяват автоматично с този ключ. Няма да е необходим
отделен SHA-256 за всяка актуализация."
      else
        say "Signing key pinned.

  $offered

Future releases verify against this key on their own. You will not be sent a
SHA-256 for each update."
      fi
    else
      if [ "$LOSPOR_DEFAULT_LOCALE" = bg ]; then
        say "Не е запазен доверен ключ за подписване.

Системата ще продължи да проверява всяко издание спрямо отделно предоставен
SHA-256. Ключът може да бъде запазен по-късно."
      else
        say "No signing key pinned.

This appliance will keep verifying each release against a SHA-256 you are given
with it, which is how it has always worked. You can pin the key later."
      fi
    fi
  fi
fi

# ── 2c. Where the images come from ───────────────────────────────────────────
# Asked before any site configuration so that a hospital with no network is
# turned away here, in the guided flow and in its own language, rather than
# several screens later inside a launcher that assumed a registry.
ask_install_path
ask_supply_mode

# ── 3. Site configuration ────────────────────────────────────────────────────
# Every value generate-secrets.sh asks for is collected here, because it is
# generate-secrets.sh that writes .env and it will not read from a pipe. A
# value missing from this list stops the install with that variable's name
# rather than being filled from whatever is next on standard input -- which,
# since install.sh reads the administrator's password from that same stream, was
# the password.
# Only what is needed to start safely is asked. Everything else takes the safe
# default it always offered and is changed later: guidance and external AI (and
# its key) in Status, where the credential is sealed; the support contact,
# e-mail sender and off-host backup hook through the configuration commands.
# Each default is exported explicitly, because generate-secrets.sh refuses to
# prompt through a pipe for anything left unset.
if [ ! -f .env ] && [ -z "$resumed_site" ]; then
  asked_site=1
  ask_checked HOSPITAL_CLINICAL_DOMAIN clinical_domain "lospor.example-hospital.org" valid_clinical_address invalid_address hint_clinical
  # An IPv4 address instead of a name is IP mode: there is no second name for
  # Research, so it takes the same address on its own port.
  if printf '%s' "$HOSPITAL_CLINICAL_DOMAIN" | grep -Eq '^[0-9]{1,3}(\.[0-9]{1,3}){3}$'; then
    if [ "$HOSPITAL_INSTALL_PATH" = standard ] && [ -z "${HOSPITAL_RESEARCH_DOMAIN:-}" ]; then
      # The standard path does not ask for what has only one sensible answer.
      HOSPITAL_RESEARCH_DOMAIN="$HOSPITAL_CLINICAL_DOMAIN:8443"
      export HOSPITAL_RESEARCH_DOMAIN
    else
      ask_checked HOSPITAL_RESEARCH_DOMAIN research_domain "$HOSPITAL_CLINICAL_DOMAIN:8443" valid_research_address invalid_research_address
    fi
  else
    ask_checked HOSPITAL_RESEARCH_DOMAIN research_domain "lospor-research.example-hospital.org" valid_research_address invalid_research_address
  fi
  if [ "$HOSPITAL_INSTALL_PATH" = standard ] && [ -z "${HOSPITAL_TLS_MODE:-}" ]; then
    ask_standard_certificate
  else
    ask_tls_mode
  fi
  if [ "$HOSPITAL_TLS_MODE" = operator ]; then
    ask_value HOSPITAL_TLS_VERIFY_CA "$(msg tls_ca)" "/etc/ssl/certs/hospital-ca.crt"
  fi
  if [ "$HOSPITAL_TLS_MODE" = acme ]; then
    ask_value ACME_EMAIL "$(msg acme_email)" "it@example-hospital.org"
  fi
  # Mail addresses cannot end in an IP address; in IP mode the placeholder
  # domain keeps them valid. Nothing is sent to it.
  mail_domain="$HOSPITAL_CLINICAL_DOMAIN"
  if printf '%s' "$mail_domain" | grep -Eq '^[0-9]{1,3}(\.[0-9]{1,3}){3}$'; then mail_domain="lospor.local"; fi
  : "${ACME_EMAIL:=it@$mail_domain}"
  export ACME_EMAIL
  # The network lists are chosen in Status after installation, not guessed
  # here. Until Hospital IT narrows it, Status answers every private network
  # (signing in still needs the password and MFA) and the Research website
  # answers nobody; Status says so under "Needs attention" and on Go-live.
  # Lists given in the environment are used as they are.
  [ -n "${HOSPITAL_STATUS_ALLOWED_CIDRS:-}" ] || HOSPITAL_NETWORK_ALLOW_ALL_PRIVATE=confirmed
  : "${HOSPITAL_STATUS_ALLOWED_CIDRS:=10.0.0.0/8 172.16.0.0/12 192.168.0.0/16}"
  : "${HOSPITAL_RESEARCH_ALLOWED_CIDRS:=127.0.0.1/32}"
  : "${HOSPITAL_NETWORK_ALLOW_ALL_PRIVATE:=}"
  network_override=""
  [ "$HOSPITAL_NETWORK_ALLOW_ALL_PRIVATE" != confirmed ] || network_override="--allow-all-rfc1918"
  HOSPITAL_RESEARCH_ALLOWED_CIDRS="$(python3 scripts/network-boundaries.py --locale "$LOSPOR_DEFAULT_LOCALE" $network_override "$HOSPITAL_RESEARCH_ALLOWED_CIDRS")" \
    || die "$(msg research_cidrs)"
  HOSPITAL_STATUS_ALLOWED_CIDRS="$(python3 scripts/network-boundaries.py --locale "$LOSPOR_DEFAULT_LOCALE" $network_override "$HOSPITAL_STATUS_ALLOWED_CIDRS")" \
    || die "$(msg status_cidrs)"
  export HOSPITAL_RESEARCH_ALLOWED_CIDRS HOSPITAL_STATUS_ALLOWED_CIDRS HOSPITAL_NETWORK_ALLOW_ALL_PRIVATE HOSPITAL_TLS_VERIFY_CA
  : "${AUTH_EMAIL_FROM:=no-reply@$mail_domain}"
  HOSPITAL_SUPPORT_URL="$(python3 scripts/support-url.py --locale "$LOSPOR_DEFAULT_LOCALE" "${HOSPITAL_SUPPORT_URL:-}")" \
    || die "$(msg support_url)"
  : "${HOSPITAL_ADULT_GUIDANCE_DEFAULT:=true}"
  : "${HOSPITAL_PEDIATRIC_GUIDANCE_DEFAULT:=true}"
  : "${HOSPITAL_EXTERNAL_AI_DEFAULT:=true}"
  for guidance_answer in "$HOSPITAL_ADULT_GUIDANCE_DEFAULT" "$HOSPITAL_PEDIATRIC_GUIDANCE_DEFAULT" "$HOSPITAL_EXTERNAL_AI_DEFAULT"; do
    case "$guidance_answer" in true|false) ;; *) die "guidance and external AI defaults: true/false" ;; esac
  done
  HOSPITAL_BACKUP_OFFHOST_HOOK_SOURCE="${HOSPITAL_BACKUP_OFFHOST_HOOK_SOURCE:-}"
  export AUTH_EMAIL_FROM HOSPITAL_SUPPORT_URL HOSPITAL_BACKUP_OFFHOST_HOOK_SOURCE
  export HOSPITAL_ADULT_GUIDANCE_DEFAULT HOSPITAL_PEDIATRIC_GUIDANCE_DEFAULT HOSPITAL_EXTERNAL_AI_DEFAULT
  # The provider key is added in Status, where it is sealed; the installer no
  # longer carries it through standard input.
  external_ai_provider_key=""
elif [ -n "$resumed_site" ]; then
  say "$(msg resumed_settings) $(sed -n 's/^HOSPITAL_CLINICAL_DOMAIN=//p' "$resumed_site" | tail -n 1 | tr -d '\r"')"
fi

ask_checked HOSPITAL_INSTITUTION_NAME hospital_name "" valid_required invalid_required
ask_checked HOSPITAL_INSTITUTION_CITY city "" valid_required invalid_required
if [ "$LOSPOR_DEFAULT_LOCALE" = bg ]; then default_country="България"; else default_country="Bulgaria"; fi
: "${HOSPITAL_INSTITUTION_COUNTRY:=$default_country}"
export HOSPITAL_INSTITUTION_COUNTRY
ask_checked HOSPITAL_BOOTSTRAP_ADMIN_EMAIL admin_email "" valid_email invalid_email
ask_checked HOSPITAL_BOOTSTRAP_ADMIN_USERNAME admin_username "" valid_username admin_username
HOSPITAL_BOOTSTRAP_ADMIN_CONTACT_EMAIL="${HOSPITAL_BOOTSTRAP_ADMIN_CONTACT_EMAIL:-}"
export HOSPITAL_BOOTSTRAP_ADMIN_CONTACT_EMAIL
ask_checked HOSPITAL_BOOTSTRAP_ADMIN_FIRST_NAME admin_first "" valid_required invalid_required
ask_checked HOSPITAL_BOOTSTRAP_ADMIN_LAST_NAME admin_last "" valid_required invalid_required
ask_secret "$(msg admin_password)" "$(msg admin_password_confirm)"

# ── 3b. Review (a person only) ───────────────────────────────────────────────
# Everything asked, in plain words, before any check runs or anything is created. The password is never shown.
if [ "$interactive" -eq 1 ] && [ "${asked_site:-0}" -eq 1 ]; then
  case "$HOSPITAL_TLS_MODE" in operator) review_tls="$(msg tls_operator)" ;; acme) review_tls="$(msg tls_acme)" ;; *) review_tls="$(msg tls_local)" ;; esac
  case "$HOSPITAL_INSTALL_SUPPLY_MODE" in offline) review_files="$(msg files_offline)" ;; *) review_files="$(msg files_connected)" ;; esac
  review="$(msg review_hospital): $HOSPITAL_INSTITUTION_NAME, $HOSPITAL_INSTITUTION_CITY
$(msg review_clinical): $HOSPITAL_CLINICAL_DOMAIN
$(msg review_research): $HOSPITAL_RESEARCH_DOMAIN
$(msg review_certificate): $review_tls
$(msg review_files): $review_files
$(msg review_admin): $HOSPITAL_BOOTSTRAP_ADMIN_FIRST_NAME $HOSPITAL_BOOTSTRAP_ADMIN_LAST_NAME, $HOSPITAL_BOOTSTRAP_ADMIN_USERNAME, $HOSPITAL_BOOTSTRAP_ADMIN_EMAIL
$(msg review_password): $(msg review_password_set)"
  if [ "$have_ui" -eq 1 ]; then
    whiptail --title "$TITLE — $(msg review_title)" --yesno "$review

$(msg review_confirm)" 18 78 || die "$(msg review_declined)"
  else
    printf '\n%s\n\n%s\n' "$(msg review_title)" "$review" >&2
    printf '%s [y/N]: ' "$(msg review_confirm)" >&2
    read -r review_answer || review_answer=""
    case "$review_answer" in y|Y|д|Д|да|Да|yes) ;; *) die "$(msg review_declined)" ;; esac
  fi
fi

# ── 4. Readiness, reported in full ───────────────────────────────────────────
# The report is shown whether it passes or fails. A host that scrapes through
# with warnings is worth seeing before ten containers start, not afterwards.
report="$(mktemp)"
trap 'rm -f "$report"' EXIT HUP INT TERM
set +e
sh scripts/readiness-check.sh --preinstall --strict >"$report" 2>&1
readiness=$?
set -e
if [ "$have_ui" -eq 1 ]; then
  whiptail --title "$TITLE — $(msg readiness)" --scrolltext --textbox "$report" 24 78
else
  cat "$report"
fi
if [ "$readiness" -ne 0 ]; then
  if [ "$LOSPOR_DEFAULT_LOCALE" = bg ]; then
    die "Сървърът не е готов. Отстранете показаните проблеми и стартирайте инсталатора отново.

Нищо не е инсталирано."
  else
    die "This host is not ready. Correct the failures above and run the installer again.

Nothing has been installed."
  fi
fi

# ── 5. Install ───────────────────────────────────────────────────────────────

# The step reached, for the Windows kit's progress window: "N/8 what", written to
# LOSPOR_PROGRESS_FILE only when the first boot sets it (lospor-firstboot.sh), so
# an installation at the console is unchanged. The eight steps are numbered
# across losporctl-install.sh, install-guided.sh and install.sh.
lospor_progress() {
  [ -n "${LOSPOR_PROGRESS_FILE:-}" ] || return 0
  printf '%s/8 %s\n' "$1" "$2" > "$LOSPOR_PROGRESS_FILE" 2>/dev/null || true
}

lospor_progress 3 "Loading the application images"
if [ "$HOSPITAL_INSTALL_SUPPLY_MODE" = offline ]; then
  if [ "$LOSPOR_DEFAULT_LOCALE" = bg ]; then
    say "Инсталиране. Образите се зареждат от носителя и се проверяват спрямо
lock, след което се създава системата. Това отнема няколко минути. Изходът се
показва в реално време."
  else
    say "Installing. The images are loaded from the media and checked against the
lock, then the appliance is created. This takes several minutes and the output
is shown as it happens."
  fi
else
  if [ "$LOSPOR_DEFAULT_LOCALE" = bg ]; then
    say "Инсталиране. Образите се изтеглят и проверяват спрямо lock, след което
се създава системата. Това отнема няколко минути. Изходът се показва в реално
време."
  else
    say "Installing. The images are downloaded and checked against the lock, then
the appliance is created. This takes several minutes and the output is shown
as it happens."
  fi
fi

# Both launchers verify the lock and the signature themselves and both end by
# handing the same stdin to activate-verified-release.sh, so the only difference
# here is where the images come from.
if [ "$HOSPITAL_INSTALL_SUPPLY_MODE" = offline ]; then
  printf '%s\n%s\n%s\n' "$first" "$first" "${external_ai_provider_key:-}" \
    | sh scripts/load-offline.sh "$lock" "$sidecar" "$media"
else
  printf '%s\n%s\n%s\n' "$first" "$first" "${external_ai_provider_key:-}" \
    | sh scripts/run-online-release.sh "$lock" "$sidecar" "$media"
fi
unset external_ai_provider_key

completion_home="$(release_state_appliance_home "$root")"
completion_env="$completion_home/.env"
clinical="$(sed -n 's/^HOSPITAL_CLINICAL_DOMAIN=//p' "$completion_env" | tail -n 1 | tr -d '\r' | sed 's/^"//; s/"$//')"
status_port="$(sed -n 's/^HOSPITAL_STATUS_PORT=//p' "$completion_env" | tail -n 1 | tr -d '\r' | sed 's/^"//; s/"$//')"
[ -n "$clinical" ] || die "$(msg clinical_domain)"
status_port="${status_port:-3443}"
# The answers kept for a stopped run are of no use once the install is done.
[ -z "$answers_file" ] || rm -f "$answers_file" "$answers_file.new"

# What is still to do before clinicians use it, from what this install actually chose.
installed_tls="$(sed -n 's/^HOSPITAL_TLS_MODE=//p' "$completion_env" | tail -n 1 | tr -d '\r' | sed 's/^"//; s/"$//')"
installed_tls="${installed_tls:-${HOSPITAL_TLS_MODE:-}}"
todo_bg=""; todo_en=""
if [ "$installed_tls" = local ]; then
  todo_bg="$todo_bg
  * Сертификатът е временен: всяко устройство ще предупреждава. Поискайте сертификат
    от ИТ екипа и го сложете с: sudo losporctl config certificate operator <файлове>"
  todo_en="$todo_en
  * The certificate is temporary: every device will warn. Ask hospital IT for one
    and install it with: sudo losporctl config certificate operator <files>"
fi
if printf '%s' "$clinical" | grep -Eq '^[0-9]{1,3}(\.[0-9]{1,3}){3}$'; then
  todo_bg="$todo_bg
  * Адресът е IP. По-късно може да стане име: sudo losporctl config addresses <име>
    <име за изследванията> (и нов сертификат за него)."
  todo_en="$todo_en
  * The address is an IP. It can become a name later: sudo losporctl config addresses
    <name> <research name> (and a new certificate for it)."
fi
# The launcher has just printed its own completion and addresses. This is the
# one summary a person should act on, so it says what is still missing rather
# than repeating that installation finished.
if [ "$LOSPOR_DEFAULT_LOCALE" = bg ]; then
  say "LOSPOR Hospital е инсталиран.

  Инсталирано            да: системата работи
  Настроено              да: ${HOSPITAL_INSTITUTION_NAME:-болницата}, адрес ${clinical}
  Готово за лекарите     НЕ още: остава това, което показва „Пускане в работа“

  Следваща стъпка     https://${clinical}/status/go-live
  Клиницисти          https://${clinical}/
  Мобилно приложение https://${clinical}/app
${todo_bg}
  * Страницата „Пускане в работа“ показва и останалото: външно архивиране, съхранени
    тайни, терминология и потвържденията, които правят хора.

  Резервен достъп при прекъсване чрез SSH тунел:
    ssh -L ${status_port}:127.0.0.1:${status_port} <admin>@this-host
    https://localhost:${status_port}/status/"
else
  say "LOSPOR Hospital is installed.

  Installed              yes: the system is running
  Configured             yes: ${HOSPITAL_INSTITUTION_NAME:-the hospital}, address ${clinical}
  Ready for clinicians   NOT yet: what remains is what Go-live shows

  Next step       https://${clinical}/status/go-live
  Clinicians      https://${clinical}/
  Phone app       https://${clinical}/app
${todo_en}
  * The Go-live page lists the rest: off-host backup, escrowed secrets,
    terminology, and the sign-offs people make.

  Outage fallback, through an SSH tunnel:
    ssh -L ${status_port}:127.0.0.1:${status_port} <admin>@this-host
    https://localhost:${status_port}/status/"
fi
