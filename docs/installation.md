# Installation

[Български](installation.bg.md) | **English**

## Supported host and prerequisites

The reference deployment is an amd64 Ubuntu appliance. On the
hospital's Windows Server 2019, 2022, or 2025, IT enables Hyper-V and creates a
Generation 2 Ubuntu Server 24.04 LTS virtual machine. LOSPOR does not use
Windows containers. The appliance does not ship a prebuilt VHDX; IT installs
and patches the ordinary Ubuntu VM under the hospital's server policy.
[Preparing the host](host-preparation.md) supplies an autoinstall seed that sets
up everything listed below, and a Hyper-V script that builds the VM from it.

Install on the Ubuntu VM:

- Docker Engine and the `docker compose` plugin 2.19.0 or newer. Both the
  classic (overlay2) and containerd image stores are supported — including a
  fresh Ubuntu Docker install, which now defaults to the containerd store;
- OpenSSL, curl, and Python 3 (used for exact IPv4/IPv6 CIDR and optional
  support-destination validation);
- gzip and tar for verified offline-release handling;
- standard Ubuntu text utilities including `awk`, `basename`, `cmp`, `flock`,
  `grep`, `sed`, `sha256sum`, `tail`, `tr`, and `wc`;
- OpenSSH Server for the loopback-only Status recovery tunnel; and
- the ordinary Ubuntu utilities checked by the readiness script (`getent`,
  `ss`, and `timedatectl`).

Hospital IT does **not** install Node.js, npm, Git, Prisma, PostgreSQL, Caddy,
nginx, or development tools. PostgreSQL, Caddy, nginx, the Node runtimes, and
all LOSPOR applications arrive in the checksum-verified container release. The
supplied tools container performs credential and database administration
without putting Node.js on the server.

The VM also requires:

- two DNS records for the server — one clinical, one research. Internal
  (split-horizon) records are fine, and usual, for a site that is not published
  to the internet;
- a certificate, by one of the three routes in *Certificates* below. Only the
  first needs inbound port 80 from the internet;
- the clinical HTTPS port reachable from the wards, with the loopback Status
  port free for the outage path. These default to 443 and 3443 and can be moved
  with `HOSPITAL_HTTPS_PORT` and `HOSPITAL_STATUS_PORT` in `site.env`;
- the Research/VPN and IT-management networks for the Research Browser and
  the Status page, set in Status after installation;
- encrypted host storage, NTP, monitored free space, and UPS protection; and
- a separate encrypted destination for copied backups.

See [Network and TLS boundaries](network-boundaries.md) for the exact two-name,
CIDR, certificate-mode, validation, and safe-change contract.

Start with at least 8 virtual CPU cores, 16 GiB RAM, and 200 GiB free on
expandable encrypted storage. The Docker storage location needs the same free-
space capacity if it is on a separate filesystem. Size from measured case,
image, and backup volume before wider rollout.

The guided installer runs the non-mutating readiness report before it creates
anything, and stops on any failure. Run it again at any time after installation:

```sh
sudo sh /opt/lospor-hospital/current/scripts/readiness-check.sh --strict
```

It checks Ubuntu/architecture, Docker/Compose, CPU, RAM, disk, synchronized
time, DNS, the configured HTTP/HTTPS/Status ports, and backup settings. It does
not install packages, change firewall rules, reserve ports, alter Docker, or
write configuration.

## Install a client release

The release comes from the public GitHub repository and carries a raw Ed25519
signature over its release lock. The maintainer downloads the reviewed
Immutable Release, verifies `release.lock.sig`, checks the versioned
`release.lock.sha256` sidecar and every payload against the release lock, copies
the complete final asset set to a clean encrypted USB,
retains physical custody, and performs the installation on site. Exact online
and offline commands are documented in [Hospital release
validation](release-validation.md#client-verification-and-installation).

For the first installation, run `losporctl-install.sh`, downloaded from
lospor.org or carried on the maintainer's USB. It verifies the lock's signature
against the key it carries, verifies the deployment archive from that lock,
extracts it into a new bootstrap directory under `/opt/lospor-hospital`, pins
the key, and starts the guided installer. Nothing has to be typed or compared.
A VM built with the Hyper-V kit already carries the script, at
`/usr/local/lib/lospor/losporctl-install.sh`, and offers it at the first
console login; one built with the Windows wizard runs it by itself at first
boot, from the answers given there (see [Preparing the host](host-preparation.md)). If a first installation stops part-way, run the same command
again: it lists what the attempt left and offers `--resume` or
`--discard-unfinished` (see [When a first installation did not
finish](release-validation.md#when-a-first-installation-did-not-finish)).
For later updates, run
`run-online-release.sh` or `load-offline.sh` from
`/opt/lospor-hospital/current/scripts`; the active trusted launcher verifies
and stages the new deployment archive itself.

**Standard or advanced.** Both the guided installer at the console and the
Windows wizard begin by offering a *Standard* path (the hospital, the address
and the administrator; the machine's size and the files' source take safe
defaults, and the certificate is one plain question: *do you have the
hospital's certificate files?* Yes takes the hospital's own; no starts with a
temporary certificate that every device warns about, which **Go-live** and
**Needs attention** keep showing as still to replace) or an *Advanced* path with
every question. Wrong answers are asked again at the console instead of
stopping the install, answers (never the password) are kept for the next run,
and a review comes before anything is created. The installation ends with three
states, **installed**, **configured** and **ready for clinicians**, and lists
what keeps it from the last: a temporary certificate, an IP address that is to
become a name, and the Go-live page for the rest. An unattended install, with
its answers in the environment or in an answers file, asks nothing and changes
nothing.

Both launchers take the release lock, its canonical `.sha256` sidecar, and the
directory containing the release assets, and automatically choose install
versus update. Offline installation requires the complete final set: manifest,
deployment archive, security evidence, lock, sidecar, raw 64-byte
`release.lock.sig`, and every image part. Do
not extract over an existing release, pass a custom command, or set
`HOSPITAL_IMAGES_VERIFIED` manually. It is a short-lived assertion passed only
by those verifiers and is never written to `.env`.

The checksum chain detects changed bytes relative to the lock and sidecar. The
signature identifies the maintainer because the key comes from a second
channel: online, `losporctl-install.sh` accepts it only when it also matches the
fingerprint published at lospor.org; offline, it comes from the maintainer's
USB. A key merely carried by a release download is never trusted on sight.

The guided installer starts with a bilingual language screen. Bulgarian is
preselected; English remains an obvious choice for a foreign operator. The
selection changes the rest of the installer immediately and is persisted as
`LOSPOR_DEFAULT_LOCALE=bg|en`. It controls only the first unauthenticated view:
an explicit login choice is saved to the account and then becomes authoritative
across applications.

On a fresh installation the bundled pre-calculated guidance for faster adult and
pediatric data entry is enabled by default; the installer does not ask. These
are bootstrap defaults, not a statement of clinical suitability. Pediatric
charting itself is a fixed enabled Hospital capability; these settings control
only calculated entry assistance and never whether a child can be documented.
Status can later disable or re-enable each population independently with fresh
operator authentication and an audit reason. Disabling guidance removes only
prospective drug/infusion/fluid suggestions; manual charting, safety/allergy
functions, calculators, pediatric documentation, historical records, and
retrospective totals remain available. An update preserves the stored runtime
choices and never reapplies the installer defaults.

Those two settings are policy only; they do not decide whether release content
is clinically suitable. After migrations and Hospital bootstrap, the installer
runs the owner API's release provisioner exactly once with explicit `--apply`.
That provisioner atomically publishes and selects the separately reviewed adult
and pediatric bundled baselines under a release-owned technical principal. It
refuses collisions, partial state, conflicting selections, or changed content.
The installer then requires the same read-only exact-v2 assessment used by
runtime and Status to print **Ready** for both populations before service start,
doctor, or success. These content checks do not couple the two policy settings,
and manual charting remains available even when a policy is off. In Status,
preset identity, publication state, exact rule/profile counts, and SHA-256 must
continue to match the bundled v2 snapshot before calculated guidance is shown.
See
[calculation-guidance policy](clinical-guidance-policy.md).

Optional external AI for the pre-operative advisor, laboratory-image
extraction, and monitor OCR is enabled by policy by default, separately from the
local guidance settings, and stays visibly unavailable until Hospital IT adds
the hospital's own Mistral credential in Status. The installer never asks for
or carries it. In Status the credential is immediately sealed with an API-only
appliance key and is never written to `.env`, argv, Compose metadata, logs, or
a browser response. A password-authenticated Status operator can enable or
disable external AI and replace or remove the credential, with an audit reason.
Each hospital uses its own Mistral account and must opt out of Mistral using its
API data for model training. See
[External AI control](external-ai-control.md).

An optional local support destination is not asked during installation. It is
either an internal HTTPS help/ticket URL without embedded credentials or one
bare `mailto:` mailbox, set later as `HOSPITAL_SUPPORT_URL` in Status
**Maintenance → Site settings** or in `site.env`. Blank, the
default, means clinicians are directed to their
local administrator without a clickable destination. Mobile/PWA includes
version-matched offline help and exposes this configured contact through the
public, non-secret capability response. Its problem-report screen shows the
clinician a privacy-safe diagnostic preview first and never includes patient,
case, clinical, account, institution, token, or free-text content. Nothing is
sent automatically; `mailto:` subject/body content is added only after the
clinician deliberately opens the reviewed mail draft.

The installer does not ask for an off-host backup destination. A new installation
starts with the truthful deferred hook, which leaves a critical Status warning until Hospital IT sets up
encrypted copies to a network share or SFTP server in **Maintenance → Copies
kept elsewhere**, or its own external transfer. See [Backup and restore](backup-restore.md).

## Source installation for development

```sh
chmod +x scripts/*.sh infra/postgres/*.sh
./scripts/install.sh
```

The installer:

1. creates unique local secrets and certificate material;
2. uses integrity-verified release images, or builds vendored images only in
   explicitly detected source/development mode;
3. migrates the local PostgreSQL database;
4. creates the restricted database probe used only for `SELECT 1`;
5. creates one institution and initial appliance administrator;
6. initializes separate clinical and Status password verifiers from the same
   one-time password prompt;
7. seeds the bundled Core option catalog;
8. seals the optional external-AI provider credential without persisting its
   plaintext;
9. provisions both exact reviewed adult and pediatric release baselines once,
   then requires their database-backed readiness report to pass;
10. starts the clinical, research, worker, backup, Status, and TLS services;
11. waits up to five minutes for health, creates a real authenticated recovery
   object, and runs the configured-domain appliance doctor before reporting
   success.

For a client release, the supported online/offline launcher verifies the lock
sidecar, manifest, payload hashes, and exact image identities first. The
installer then refuses to pull or rebuild those images. Omitting that
verification step fails closed. Building from the vendored source remains a
development workflow, not the hospital release-installation path.

The administrator password is passed only over standard input to the one-time
initializers; it is not written to `.env`, command-line arguments, Compose
metadata, or either container image. The same email/password works in the
clinical application and Status, but each stores its own independent hash.
The first Status login then requires enrollment of a TOTP authenticator and
shows ten one-use recovery codes. Hospital IT must save those codes offline
before continuing. The installer creates a separate Status MFA encryption key;
it never reuses the clinical administrator MFA key or the rate-limit key.

The optional external-AI credential uses a separate third input line and is
consumed only by its sealing initializer. It is not an environment setting and
is unset immediately after that one-shot operation.

Nothing else reads that stream. The site configuration -- domains, the sender
address for account email, and the optional non-secret support destination --
is taken from the environment only, and a value
missing from it stops the install by name rather than being filled from the
next line of standard input. That line is the administrator's password.

An installation with no Central credentials in `secrets/` is a supported state,
not a degraded one: the installer says so, and the site runs standalone.
Clinical data stays local and research export begins only once the site enrols.

## What each address serves

Clinicians are given one name. On a desktop it opens the web app; on a phone,
`/app` installs to the home screen.

Hospital serves the anaesthesia protocol as authorized printable HTML.
It does not run Chromium or another server-side PDF renderer and does not
offer a PDF-download API. On web, select **Print / Save as PDF** to open the
browser's print dialog. On the phone app, **Open printable protocol** obtains a
five-minute, case-scoped link and opens that same page in the device browser.
"Save as PDF" is available only when the browser/operating system provides it.
Patient identity fields remain blank and are filled by hand after printing.
The print link does not weaken institution access: it is issued only after the
normal case authorization check and expires after five minutes.

| URL | Serves |
|---|---|
| `https://<clinical>/` | Web app |
| `https://<clinical>/app` | Installable phone app (PWA) |
| `https://<clinical>/v1/…` | API, for both clients |
| `https://<clinical>/status/` | Appliance Status, restricted to `HOSPITAL_STATUS_ALLOWED_CIDRS` and an independent login |
| `https://<research>/` | Research Browser, restricted to `HOSPITAL_RESEARCH_ALLOWED_CIDRS` |

If Caddy is unavailable, Hospital IT can reach the same Status container at
`https://localhost:3443/status/` through an SSH tunnel — or whatever
`HOSPITAL_STATUS_PORT` is set to. The port is bound only
to loopback and uses a self-signed `localhost` certificate. See
[Status monitor](status-monitor.md) for the tunnel command and limitations.

## Certificates

Every browser demands proof that this server is the name it claims. Three ways
to get it, and they differ mainly in **who does what**.

| | who does what | inbound internet | browser warnings |
|---|---|---|---|
| **Public authority** (`acme`) | The appliance obtains it automatically, but a public authority must connect **in** on port 80 to verify the name | **required** | none |
| **Hospital's own authority** (`operator`) | Hospital IT issues a certificate and hands over two files; the appliance serves them | not needed | none — managed devices already trust that authority |
| **Caddy's own** (`local`) | The appliance invents one, trusted by nothing | not needed | on every device, unless IT distributes the root |

Most hospitals with a Windows domain already run an authority every managed
device trusts, and `operator` is the usual choice for a system that is not
published to the internet.

### Using the hospital's own authority

Ask IT for a certificate covering both names — the clinical one and the
research one — then give the certificate, its key and the hospital's authority
to one command, which installs them, applies the setting and checks the result
(see [Addresses, certificate and ports](operations.md#addresses-certificate-and-ports)):

```sh
sudo losporctl config certificate operator /root/fullchain.pem /root/private.key /etc/ssl/certs/hospital-ca.crt
```

`scripts/readiness-check.sh` verifies the key mode and match, both clinical and
Research SANs, the configured CA and complete chain, validity dates, server EKU,
and at least 30 days of remaining validity. The installer then parses the exact
mode-expanded Caddyfile before any service binds a port. `HOSPITAL_TLS_MODE` is
the only normal selector; raw Caddy directives are not accepted.

`HOSPITAL_TLS_VERIFY_CA` is what the appliance trusts when it checks **itself**.
Setting it matters more than it looks: `scripts/doctor.sh` is the health gate
for applying a release *and* for verifying the rollback afterwards, so an
appliance that cannot verify its own certificate installs an update, fails the
check, rolls back, fails it again, and leaves an activation lock for an
operator to clear.


The same file is what the appliance trusts when it connects **outwards**, to
the hospital's EHR. Hospitals sign their internal servers with their own
authority, so without it a connection is refused for want of recognising a
certificate rather than for any failure of encryption — which reads from the
outside as "LOSPOR cannot do HTTPS" and ends with the integration document
specifying the plaintext address. Nothing extra is collected: the answer given
here serves both directions.

`HOSPITAL_EHR_TLS_CA` overrides it for the uncommon site whose EHR sits behind
a different authority. `scripts/readiness-check.sh` reports which is in use, so
a refused connection points at trust rather than at the network.

Plaintext EHR endpoints are refused. `HOSPITAL_EHR_ALLOW_INSECURE_ENDPOINT=true`
permits one, and only to a private address — the OAuth client secret is posted
to the token URL, so an unencrypted address puts the hospital's own integration
password on the wire on every token request. Try the same host on `https://`
first, then the certificate authority above; that is usually the whole problem.

NHIS publishes no FHIR address for its code lists, so each hospital system
names them its own way. An address that names its list (`…/CL013`,
`urn:…:ksmp`, `…/МКБ-10`) is recognised as it is. Any other address is listed
in Status under **Hospital controls → Code-list addresses** once a code arrives
from it, and can be entered there beforehand from the vendor's documentation.
Say once which list it is: ICD-10, ICD-10-PCS operations, КСМП procedures, the
CL013 or CL046 routes, or CL024 laboratory tests. ICD-10-PCS under its published
address (`http://www.cms.gov/Medicare/Coding/ICD10`) needs no answer. Nothing waits for an answer; until then the codes
arrive as the hospital labelled them.

### A note on `local`

Caddy's own authority issues **twelve-hour** certificates. That is fine for a
bench, where it renews continuously, and poor for an appliance switched off
overnight: it returns serving an expired certificate, and browsers refuse an
expired certificate outright rather than offering to continue.

Host port 80 is published only by `COMPOSE_PROFILES=tls-acme`, which the
installer derives from `HOSPITAL_TLS_MODE=acme`. Operator and local TLS do not
occupy it.

The guided installer does not ask for the network lists. Until Hospital IT sets
them in **Status → Maintenance → Site settings**, Status answers every private
network (`10.0.0.0/8 172.16.0.0/12 192.168.0.0/16`, with
`HOSPITAL_NETWORK_ALLOW_ALL_PRIVATE=confirmed`; signing in still needs the
password and MFA) and the Research Browser answers nobody (`127.0.0.1/32`).
**Needs attention today** and **Go-live** say so until both are set; the change that
narrows them turns the all-private switch off. Lists given to the installer in
`HOSPITAL_STATUS_ALLOWED_CIDRS` and `HOSPITAL_RESEARCH_ALLOWED_CIDRS` are used as
they are. Malformed, world-wide, and all-RFC1918 lists without the switch are
rejected. At the console the lists change with:

```sh
sudo sh /opt/lospor-hospital/current/scripts/configure-network-boundaries.sh \
  --research "10.24.30.0/24" --status "10.24.40.0/24"
```

The command validates a candidate Caddy configuration before replacement and
retains the last-known-good boundary. The direct Status fallback remains bound
to loopback.

## Reaching the server by IP address

Where the hospital cannot add DNS records (a network segment with no name
service, or a server reached only by address), LOSPOR can be installed with a
fixed IPv4 address instead of names. Nothing else changes: the same web app,
phone app, Status and Research Browser.

| | Names (the default) | IP address |
|---|---|---|
| Clinical | `https://lospor.hospital.bg/` | `https://192.168.1.50/` |
| Research | `https://lospor-research.hospital.bg/` | `https://192.168.1.50:8443/` |
| Status | `https://lospor.hospital.bg/status/` | `https://192.168.1.50/status/` |
| DNS records | two | none |
| Certificate | operator, Let's Encrypt or local | **operator or local** (a public authority issues nothing for a private address) |

Research is the same address on port 8443, because without a second name the
port is what keeps its network boundary apart from the clinical site. The server
publishes that port, so the firewall must allow it from the research network
only.

**With the Windows wizard**, choose **A fixed IP address, no DNS names** on
**The hospital** page and give the address, the prefix (24 for 255.255.255.0),
the gateway and one or two DNS servers. The kit gives the new server that
address itself, so no DHCP reservation is needed, and the address has to belong
to the network of the virtual switch you chose. The first installation then
waits only until the server has the address.

**Installing by hand**, answer the clinical question with the IPv4 address. The
installer proposes `ADDRESS:8443` for Research. The server must already have
the address (the readiness check says so if it does not), and it needs a fixed
address of its own: set it with netplan, or reserve it in DHCP.

**The certificate** must name the address as an IP address, not as a DNS name.
With the hospital's authority, ask for a certificate with the subject
alternative name `IP:192.168.1.50`; the wizard and the readiness check refuse
one that does not carry it. A `local` certificate works the same way and warns
on every device.

**What it does not change.** Phones and computers trust the certificate only if
they trust the authority that issued it, so a personal phone without the
hospital's authority installed will warn, and cannot install the phone app (a
browser installs a phone app only from a trusted HTTPS address). Changing the
address later is `sudo losporctl config addresses 192.168.1.50 192.168.1.50:8443`
and needs a new certificate.

## Reaching the internet through a proxy

If the server goes out only through the hospital's proxy, give it in the wizard
(**The hospital → Proxy**) or as `-Proxy http://proxy.hospital.bg:8080` to the
kit. Ubuntu's installer, apt, Docker, the first installation and the update
agent then use it, and the clinical and research names stay direct. Without the
kit, or on a server installed before 1.11.1, set it by hand (as root), then
`sudo systemctl daemon-reload`:

| What | Where |
|---|---|
| Ubuntu updates, including **Update the server** in Status | `/etc/apt/apt.conf.d/95lospor-proxy`: `Acquire::http::Proxy "http://proxy:8080";` and the same for `https` |
| The release images | `sudo systemctl edit docker`: `[Service]` `Environment="HTTPS_PROXY=http://proxy:8080" "NO_PROXY=localhost,127.0.0.1,CLINICAL-NAME,RESEARCH-NAME"` |
| The check for new LOSPOR versions | the same for `lospor-update-agent` (lowercase `https_proxy` and `no_proxy` too) |
| What is typed at the console | `/etc/environment`, and a `/etc/sudoers.d/` file with `Defaults env_keep += "http_proxy https_proxy no_proxy"`, because `sudo` clears them |

The proxy takes no user name or password here. The containers are not given the
proxy: their traffic stays inside the hospital, so sending to Central or to an
external AI provider outside the hospital does not go through it. Without a
proxy, an offline installation and USB updates still work.

## Terminology data

The release carries what clinical use needs: ICD-10 with its Bulgarian names
(NHIS 1.5.27), the procedure groups and ICD-10-PCS operations, the Bulgarian
drug list, English ICD-10-CM diagnosis synonyms, and the OMOP research numbers
of the diagnoses, operations, labs and drugs. The install seeds them.

An Athena terminology package is **optional**. Import one from `reference-data/`
when research needs a newer vocabulary release or the full OMOP vocabularies on
the server; see `reference-data/README.md` and
[Terminology import](terminology-import.md). Once a package has been imported,
`scripts/doctor.sh --go-live` requires its manifest/checksum evidence to stay
valid and repeats the relationship/count gate; without one it only reports that
the bundled codes are in use.

## First acceptance checks

```sh
sudo sh /opt/lospor-hospital/current/scripts/backup-now.sh
sudo sh /opt/lospor-hospital/current/scripts/doctor.sh
```

`doctor.sh` checks both Status paths, Status internal liveness, credential
generation synchronization, and the safe backup/worker markers in addition to
the clinical routes.

Then perform one manual case using web and PWA, interrupt the network during
an intraoperative edit, reconnect, verify recovery, finalize the case, and
verify that the local Browser can inspect it. Open the printable protocol from
both web and PWA, confirm that the browser print dialog opens, and confirm that
there is no LOSPOR "Download PDF" action or server-generated PDF response.

## Ready for clinical use

An installation ends **installed, not yet approved for clinical use**. The
Status **Go-live** page (`/status/go-live`) turns what remains into one
checklist and one verdict. The appliance checks some items itself: a valid
HTTPS certificate, healthy services, a synchronized clock, current local
backups, escrowed installation secrets, a working update route. Two steps are
optional and never block go-live: an imported terminology package (though one
that was imported and then needs the operator does), and off-host copies made
by LOSPOR, which a hospital that backs up the whole VM does not need.

People confirm the rest:

- a test restore: a restore drill, a drill from the off-host copy, or a restore of the VM backup (valid for 92 days);
- the network allowlists, verified from representative computers;
- administrator MFA recovery codes stored in the IT password vault;
- a recorded host security-update policy; and
- clinical acceptance of the web app, phone app, printed record and offline use.

The page is also the way through. It orders the thirteen required items and the two optional steps in five stages
(reach the appliance safely, protect the data, keep it maintained, clinical
content, accepted by people), counts how many are done, and leads with the next
one: why it matters, who owns it (the appliance, Hospital IT or the clinical
lead), and a link to the Status page that does it, or the console command for
the few things Status deliberately cannot do (escrowing the secrets, a
certificate from the hospital's own authority). A password sign-in opens it
while the appliance is not yet approved. It adds no requirement and stores
nothing new, so leaving and coming back resumes from what the appliance reports.

Recording or withdrawing a confirmation requires the administrator password
and a short note, and is logged with a pseudonymous operator reference. The
verdict is recomputed from current observations every time the page opens, so
a lapsed check makes the appliance not ready again. While a restore or
terminology operation runs it shows **maintenance**. An interrupted release
activation shows **recovery required** until Hospital IT reviews the console.
