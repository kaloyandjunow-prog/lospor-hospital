# Проверка на Hospital версия

**Български** | [English](release-validation.md)

Hospital release е приемлив само след успешни automated quality workflow и
Linux appliance drill. Serverless демонстрацията не е част от упражнението.

За клиничния кандидат 1.32.0 координираният набор е Core 10.22.0, а API, Web и
PWA 10.23.0; Browser е 0.11.6. Прегледайте и внесете промените в този ред: Core,
Web, PWA, Browser, API. API е нарочно последен, защото маршрутите за
финализиране използват общия Core договор. Локалните Hospital package overlay-и
се запазват, а `UPSTREAM_VERSIONS.json` записва точните commit-и и commit-натите
tree ID стойности.

Доказателствата за тази промяна са изпълними, а не списък от тестове, които
могат да останат зелени, без да стигнат до дефекта:

```sh
npm run verify:provenance
npm --prefix apps/api run test -- src/__tests__/finalize.test.ts src/__tests__/submit-for-review.test.ts src/lib/case-finalization.test.ts src/lib/pending-close.test.ts
npm --prefix apps/api run test -- src/lib/hospital/ehr-import.test.ts src/lib/hospital/ehr-fhir-discovery.test.ts src/lib/hospital/ehr-fhir-read.test.ts
npm --prefix apps/web run test -- src/components/case-summary/finalize-error.test.ts
npm --prefix apps/pwa run test -- src/lib/finalize-error.test.ts src/lib/use-case-finalize.test.tsx
npm run e2e:hospital-pediatric
```

Тестът за педиатричния жизнен цикъл трябва да се провали, ако
`Case.clinicalMode` престане да стига до общия валидатор: pre-op фикстурата
има педиатрични стойност и единица за възрастта, но няма клиничен режим в
pre-op реда, след което случаят трябва да мине през submit-for-review и
finalize. Пълните Playwright набори за Web, PWA и Browser, синтетичният
Central full story и Status fixture/contract/smoke проверките остават задължителни;
фокусираните команди са допълнително доказателство, не заместител.

Quality workflow трябва задължително да извика пълната проверка
`npm run test:update-pipeline`. Тя обхваща update compatibility, общото
заключване за backup/update, ограниченията за capacity и retention,
възстановяването при прекъсната activation, договорите за root agent и systemd,
update credentials, координацията с terminology, host observability и анализа
на подписаните release metadata. Собствените contract tests отхвърлят release
workflow, който пропуска тази команда.

CI трябва да изпълнява и именувания gate
`npm run test:central-full-story` срещу същата прясно мигрирана disposable
PostgreSQL услуга. Той използва истинските Hospital worker и crypto path с
contract-only синтетичен Central fixture. Проверката обхваща отказ при
configured-but-unapproved export, автоматичен UPSERT на всеки подходящ
финализиран случай, подписана receipt и checkpoint, withdrawal, повторно
изпращане, отказ на невалидни receipt и checkpoint, текущата и предишната
поддържана exchange версия и PII-free доказателства за wire/UI/log/artifact.
Пропуснат PostgreSQL тест не е успех: package командата изрично включва двата
integration flags и се проваля, ако disposable базата не е достъпна.

Синтетичният fixture не доказва mTLS договаряне, deployed Central база, replay
между два независимо deployed продукта или възстановяване на мрежата. Те
остават задължителни в Linux appliance acceptance drill по-долу.

CI изпълнява и `npm run test:operator-localization`. Проверката обхваща
сдвоените български и английски operator guides, пълната структура и
technical tokens на installation guide, договорите за network и terminology,
командите с български по подразбиране, изричния избор на английски и появата на
нови prompts само на английски. Release-workflow contract отхвърля и
пропускането на тази проверка.

Clinical job инсталира Chromium за трите клиента и изпълнява пълните Hospital
Web, PWA и Research Browser Playwright suites. Избрани smoke journeys не
заместват пълните suites; release-workflow contract изисква и трите aggregate
commands. Всеки suite създава наново или seed-ва своето disposable E2E
състояние преди употреба.

### Проверка при import на локализацията в клиентите

Този import е **завършен**. И четирите owner pins — API, Web, PWA и Browser —
са напреднали спрямо своите pre-localization baselines и
`npm run verify:client-localization-release` докладва:

```
Client localization owner import and Hospital E2E evidence are complete.
```

Проверката не се удовлетворява само от pins. След като установи, че даден pin е
напреднал, тя изисква и source capabilities, и изпълнимите Playwright
доказателства по-долу, така че състоянието `ready` е твърдение за работещо
поведение, а не за номера на версии.

Изискваните owner-source capabilities са:

- Web: `src/i18n/locales.ts`, `src/lib/account-locale.ts` и
  `src/components/AccountLocaleSync.tsx`.
- PWA: `src/lib/appliance-locale.ts` и `src/lib/account-locale.ts`, с избор на
  език в `app/(auth)/login.tsx`.
- Research Browser: `src/lib/locale.ts` и `src/lib/server-locale.ts`.
- API: `src/app/v1/locale/route.ts`, `src/app/v1/user/route.ts`,
  `src/app/v1/auth/session/route.ts` и `src/app/v1/auth/token/route.ts`, които
  носят contract за installation default и четене/запис на
  `preferences.ui.locale`, нужен на трите клиента.

Изискваните Hospital E2E доказателства са във Web `e2e/smoke.spec.ts` и
`e2e/smoke-authed.spec.ts`, PWA `e2e/sign-in.pwa.spec.ts`, и Browser
`e2e/login.spec.ts` плюс `e2e/authenticated.spec.ts`. Всеки приложим suite
доказва, че за устройство без предишен избор езикът по подразбиране е български,
че `Български` и `English` се виждат едновременно при вход и че след
authentication account locale поема управлението. Suites означават тези
доказателства с `HOSPITAL_LOCALE_E2E_DEFAULT_BG`,
`HOSPITAL_LOCALE_E2E_VISIBLE_CHOICES` и
`HOSPITAL_LOCALE_E2E_ACCOUNT_TAKEOVER`; проверката контролира и markers, и
конкретните локализирани assertions.

**Какво трябва да докаже отново бъдеща промяна на pin.** Tag-triggered candidate
workflow изпълнява строгата форма
`node scripts/client-localization-import-gate.mjs --require-ready` в своя
metadata job преди всяка работа по candidate. Затова промяна на който и да е
API, Web, PWA или Browser pin влиза отново в същата проверка: четирите трябва да
се движат като един общ provenance-preserving import, а capabilities и E2E
markers по-горе трябва да присъстват и в новоимпортираните sources. Връщането на
четирите към pre-localization baselines би върнало проверката в състояние
`pending`, което обикновената development quality допуска, но никой candidate не
може да публикува.

Status няма Playwright browser harness, затова тази проверка не измисля такъв.
Съществуващите unit/integration доказателства обхващат complete и MFA login с
български по подразбиране, ясно избиране на английски, locale cookies/redirects,
control-plane copy, account surfaces и terminology в
`apps/status/src/app.test.ts`, `app.control-plane.test.ts`,
`app.accounts.test.ts`, `app.terminology.test.ts` и `ui.locale.test.ts`.

## Какво се доставя

Hospital release се изгражда еднократно за `linux/amd64`. Десетте Hospital
images са API, Web, PWA, Browser, Status, migrator, tools, PostgreSQL, Caddy и
curl delivery worker. Всеки се изгражда като специфичен за run candidate от
одобрените digest-pinned bases; PostgreSQL, Caddy и curl са защитени Hospital
images, а не непроменени third-party release payloads. `Core` е компилиран в
приложенията; не е отделен container.

Всеки GitHub Release съдържа:

- `lospor-hospital-<version>-deployment.tar.gz`;
- един или повече подредени файла `images.tar.gz.part-NNN`, всеки не по-голям
  от 1.9 GiB;
- ориентирания към одита JSON manifest;
- каноничния line-oriented `lospor-hospital-<version>-release.lock`, неговия
  `.sha256` sidecar и необработения 64-byte Ed25519 `release.lock.sig`; и
- security-evidence archive, покрит с контролна сума, който съдържа SBOMs,
  vulnerability reports, одобрените build inputs, image lock и точния
  risk-exception file, използван от policy.

PostgreSQL 17.12, zlib 1.4 и ACL 2.4.0 се компилират от точни release tarballs
с фиксиран SHA-256 срещу timestamped Debian Trixie snapshots. Evidence
archive допълва package-manager SBOM на Trivy с обвързан с candidate image
CycloneDX component list и вградените source URLs/hashes, PostgreSQL configure
flags, compiler identity и пълен сортиран builder package manifest. Trivy не
vulnerability-map-ва тези три custom `/opt` компонента, затова допълнението
документира само provenance и не трябва да се тълкува като Trivy vulnerability
coverage. Committed release inputs в момента блокират публикацията, докато
reviewer не предостави тясно, специфично за версията решение с датирани
evidence URLs (или не бъде добавено поддържано automated vulnerability
coverage); workflow никога не извежда такова приемане от чист OS-package scan.

Release lock записва size и SHA-256 на всеки публикуван payload, а за всичките
десет images — top-level registry digest, избрания `linux/amd64` manifest
digest, configuration digest и подредените root-filesystem diff IDs. Тези
portable identities умишлено са независими от локалния Docker `.Id`, който
може да е различен при classic и containerd-backed image stores. Каноничният
sidecar съдържа точно lowercase SHA-256 на lock, два интервала, точния му
basename и newline. Веригата открива случайна повреда и всяка промяна спрямо
sidecar. Тя не идентифицира независимо publisher: всеки, който може да замени
едновременно lock и sidecar, може да създаде нова вътрешно последователна
двойка.

Actions candidate съдържа и standalone
`lospor-hospital-<version>-images.json`, както и обвързания с run
`lospor-hospital-<version>-publication-request.tsv`. Това са вътрешни
provenance inputs и отсъстват от final GitHub Release.

Line-oriented format позволява на болницата да проверява версия с `sha256sum`,
OpenSSL и обичайните Ubuntu tools. Node.js, npm, Git, Prisma, `jq` и database
clients не са host prerequisites.

## Доверие при разпространение и настройка на GitHub

Trust chain е:

1. публично GitHub repository, чийто release и GHCR images всеки може да чете;
2. GitHub акаунтът на поддържащия, защитен с MFA;
3. точен tag-triggered candidate build и automated gates;
4. отделен manual publication run, обвързан с прегледаните candidate run,
   attempt, version, release-lock SHA-256 и raw-signature SHA-256;
5. repository-level Immutable Releases;
6. физическият контрол на поддържащия върху USB и on-site installation; и
7. Ed25519 signature върху `release.lock`, създаден извън GitHub и проверен
   спрямо ключ, който сайтът е фиксирал еднократно.

Първите шест осигуряват силен provenance в GitHub account и силни integrity
checks в доставения bundle. Само седмият е независим от GitHub и независимостта
му зависи изцяло от мястото, където се пази ключът. Публичността не добавя и не
отнема доверие: всеки може да изтегли версия, а само подписът решава дали сайтът
я приема.

Изисквайте MFA за maintainer account, защитавайте неговите recovery methods,
преглеждайте active sessions и access tokens и ограничете write access до
maintainer. Всичките десет LOSPOR GHCR packages са публични, затова свързаната
болница не пази registry credential. Offline route не изисква registry или
internet access.

### Ключът за подписване на версия

Ключът е Ed25519, генериран и пазен от поддържащия, и **никога не се предоставя
на GitHub Actions**. Това е смисълът му. Ключ, който workflow може да използва,
се намира в същия trust domain като registry, към който workflow публикува:
тогава всеки, който може да публикува images, може и да ги подпише, а signature
не доказва нищо повече от registry. `release-workflow-contract-lib.mjs` налага
това, като оставя candidate workflow напълно unsigned и отказва private signing
material, signing commands или signing secrets в publication workflow.

Затова подписването е локална стъпка:

    printf '%s' "$(cat /path/to/maintainer.key)" | sh scripts/sign-release-lock.sh release.lock

Ключът се чете от standard input и никога от path argument, така че не попада в
process table или shell history. Script проверява собствения си резултат преди
изход; signature, който не може сам да провери, не се записва.

Полученият `release.lock.sig` е public authentication data, не тайна.
Прегледаните raw bytes се кодират като canonical base64 и се подават към manual
publication dispatch заедно с отделно записан SHA-256. И двата publication jobs
независимо декодират точно 64 bytes, проверяват този SHA-256, signature върху
точния candidate lock с прегледания public key и че candidate и publication
commits съдържат същия public key. След това write job добавя точно тези raw
bytes към final asset allowlist, преди да промени image или Release. Candidates
остават unsigned; изоставените candidates никога не изглеждат като публикувани
версии.

### Какво и кога получава сайтът

Еднократно при инсталиране, по канал, който **не е** download: кратък
fingerprint, еднакъв за всеки сайт и всяка версия.

    SHA256:<43 base64 characters>

Installer го изисква, сравнява го с ключа във версията и при съвпадение фиксира
ключа към appliance. Това еднократно потвърждение замества 64-знаковия SHA-256
на `release.lock` за всяка версия, който иначе operator трябва да получава ръчно
преди всеки update — и прави unattended download безопасен, защото appliance
може да удостовери release без човешка намеса.

Копието на public key във версията **никога** не се приема без проверка.
Нападател, който може да замени release, предоставя свой ключ с него, а всеки
следващ update се проверява успешно срещу този ключ; appliance би бил
криптографски уверен, че го обновява лицето, което го е компрометирало. Затова:

- ако няма фиксиран ключ и fingerprint не е предоставен, ключът се игнорира и
  сайтът продължава с per-release digest — това не е грешка;
- ако е предоставен fingerprint, той се сравнява, а несъвпадение спира install,
  преди да се изтегли каквото и да е;
- ако вече има фиксиран ключ, release с различен ключ се **отказва** както от
  `install.sh`, така и от `update.sh`, преди backup и migration.

След фиксиране на ключ signature е **задължителен**, не настройка. Липсващ
`.sig` се отказва точно като невалиден. Ако премахнат signature просто
пропускаше проверката, всеки, който може да обслужи променен release, би могъл
да изтрие signature и appliance би се върнал към digest-only verification:
по-слабият режим, който pinning замества, би се включил тихо по избор на
нападателя. `HOSPITAL_REQUIRE_RELEASE_SIGNATURE=1` остава и означава друго —
отказва изобщо инсталиране, докато няма фиксиран ключ.

Pinning е незадължително и се отменя само ръчно: фиксираният ключ се намира в
`<appliance-home>/secrets/release-signing-public.pem`.

### Какво не осигурява подписването

То не превръща процеса във версия с двама души. Поддържащият изгражда и
одобрява release и държи signing key, затова компрометиране на неговата машина
може да създаде валиден signature върху злонамерен release. Signature добавя
защита срещу компрометиране само на *GitHub* — repository, account, packages
или release assets — което вече не е достатъчно, защото нападателят не може да
създаде signature, приемлив за фиксирания ключ.

Няма revocation и expiry. Rotation означава всеки сайт да получи новия
fingerprint по същия out-of-band канал като при инсталиране и умишлено да
фиксира нов ключ; appliance няма и не трябва сам да приема нов ключ. Пазете
private key offline и запазете копие на място, чиято загуба няма да остави
всеки appliance завинаги на per-release digests.

### Двата привилегировани workflows

Те умишлено имат различни права:

- `.github/workflows/release.yml` започва само от точен tag
  `hospital-MAJOR.MINOR.PATCH`. Изгражда, сканира, инсталира и пакетира
  candidate. Не може да публикува GitHub Release.
- `.github/workflows/publish-release.yml` започва само чрез manual dispatch.
  Приема три входа: ID на candidate run, подписа на поддържащия върху release
  lock на този run и literal publication confirmation. Извежда версията,
  attempt и digests от run и неговите bytes, повишава само вече тестваните
  image identities и публикува без повторно изграждане.

Одобрените `linux/amd64` build, runtime и scanner identities се намират във
versioned `release-inputs.json`. Всяка reference съдържа очакваните name,
version и immutable SHA-256 digest. Не обновявайте digest само за да мине run:
resolve-нете го за `linux/amd64`, прегледайте upstream identity, commit-нете го
и оставете обичайният quality gate да тества прегледания commit. Candidate
workflow отказва mutable, incorrectly named или wrong-platform input, преди да
изгради нещо.

Използвайте manual dispatch на `quality.yml` за source rehearsal без
публикуване. Неговите name и summary не твърдят, че са проверили image
promotion, offline archive или release publication.

## Процедура за версия с един поддържащ

### Къде се намира версията и колко дълго

Версията преминава през две различни хранилища с различен срок на живот, а
смесването им е най-лесният начин да се измисли несъществуващ краен срок.

| Етап | Хранилище | Срок |
| --- | --- | --- |
| candidate build output | GitHub Actions artifact | **изтича след 14 дни** |
| container images | GHCR package | докато бъдат изтрити |
| публикувани release assets | GitHub Release | докато бъдат изтрити |

Candidate artifact е междинна конструкция между две стъпки от процеса на
поддържащия. **Неговите 14 дни са прозорецът за публикуване, не за
разпространение.** След като стъпка 3 повиши candidate до immutable GitHub
Release, offline bundle, deployment archive, manifest, lock и evidence остават
в този release без срок: могат да се изтеглят след месец или година и да се
занесат в болница, когато е планирана инсталацията.

В GHCR също нищо не изтича. Container registries нямат retention window; image
остава, докато някой не го изтрие.

Следователно единственият истински краен срок е между изграждането на candidate
и неговото публикуване. Candidate, останал непубликуван повече от 14 дни,
просто се изгражда отново — не е изгубен release, защото непубликуваният
candidate никога не е бил release.

Бързото публикуване поддържа и Actions storage billing незначителен: bundle
заема платено artifact storage само през дните между build и publication и не
заема такова след това. Имайте предвид, че free GitHub account по подразбиране
има zero spending limit, който отказва всяко надвишаване, вместо да начисли
малка сума; увеличаването на този limit — не намаляването на bundle —
разблокира candidate build, неуспешен заради artifact storage.

### 1. Еднократно включване на Immutable Releases

Преди първата production версия administrator включва repository-level
Immutable Releases. `scripts/publish-release.mjs` прочита тази настройка с
GitHub login на поддържащия преди всеки dispatch и отказва, докато тя е
изключена; workflow не използва administrator token, за да я прочита или
променя. Workflow създава run-bound draft (или безопасно
възобновява точно него след прекъсване), качва точен asset list без замяна,
изтегля и сравнява remote assets, публикува draft и изисква GitHub да отчете
самия release като immutable.

След като release бъде публикуван, не се опитвайте да
заменяте неговите assets или да местите tag. Поправете проблема в source и
издайте нова версия.

### 2. Изграждане на candidate

От 1.5.0 release commit се подготвя с три команди, изпълнени от Hospital
repository, до който са upstream clones:

```powershell
npm run release:train -- core=9.14.0 api=9.14.0 web=9.14.0 pwa=9.14.0   # планът; добавете --yes, за да се изпълни
npm run release:vendor -- core=9.14.0 api=9.14.0 web=9.14.0 pwa=9.14.0
npm run release:version -- 1.5.0 --justification "<защо е тази rollback policy>"
```

- `release:train` издава upstream repositories по ред (Core, Web, PWA, API,
  docs): фиксира merged commit на Core в Web, PWA и API, push-ва, отваря всеки
  всеки PR, който може да е отворен наведнъж (CI върви паралелно; Web, PWA и API следват веднага щом Core е tag-нат), изчаква всички проверки да са
  зелени и всяка проверка, която branch protection изисква, да се е появила, merge-ва (docs: вие merge-вате в браузъра, а той чака) и слага tag на
  merged commit в `main`. API е последен: tag-ът му пуска cross-repository gate. Преходна грешка на GitHub се повтаря. Издават се само
  назованите хранилища, всяко със своя версия, на една стъпка от собственото му последно издание (X.Y.Z+1, X.Y+1.0 или X+1.0.0); прескочен номер се отказва. Без `core=` приложенията запазват Core, който ползват. Без `--yes` само показва плана. Спрян run продължава оттам, където е спрял.
- `release:vendor` проверява всеки source, преди да промени който и да е,
  първо stamp-ва Hospital промените във vendored пътищата и разрешава само
  конфликтите, които правилата му покриват (`scripts/vendor-conflict-rules.mjs`:
  package identity и Core link, changelog sections, lockfiles, generated
  OpenAPI). Всеки друг конфликтен файл го спира без промени и го назовава;
  разрешете него ръчно с `vendor-upstream.mjs --stage`. След това опреснява
  lockfiles, stamp-ва и изпълнява `verify:upstream` и
  `verify:hospital-overlays`. `--check` не променя нищо.
- `release:version` записва версията навсякъде, където се води, compatibility
  row с най-новата migration като `schema_max`, rollback justification,
  изречението с client pins в тази страница (на двата езика) и CHANGELOG
  draft, съставен от upstream changelogs. Пренапишете draft за операторите и
  изтрийте маркера му: `release.yml` изпълнява `release-version.mjs check`
  преди изграждането и отказва draft или част, която назовава друго издание.

Завършете и прегледайте release commit локално, потвърдете, че `package.json`
съдържа желаната версия, и прегледайте всеки entry в `release-inputs.json`.
Преди tag измерете представителен compressed offline bundle за точните десет
images. Потвърдете, че GitHub Actions artifact storage и billing могат да
поемат един пълен bundle плюс deployment archive, evidence и малките metadata
файлове за candidate retention window. Разделянето на 1.9 GiB не намалява общия
storage requirement; то съществува, защото един GitHub Release asset не може
да надхвърля 2 GiB, а offline bundle трябва да остане като release assets за
изтегляне дълго след publication. Осигурете и достатъчно свободен runner disk
едновременно за десетте loaded images, compressed parts, deployment archive и
security evidence. Workflow умишлено записва всяка pre-push local и portable
image identity, преди да почисти избрания Buildx cache и да премахне точно този
builder container; изтрива Trivy database и scanner image само след трайно
качване на scan evidence; и премахва само local images извън проверения набор
от десет. Никога не заменяйте тези насочени операции с `docker system prune`
или `docker image prune --all`: те могат да премахнат точните images, които
трябва да бъдат пакетирани.

След успех на обичайните quality checks и capacity check създайте и push-нете
точния release tag. Например:

```powershell
$Version = "1.4.20"
git tag --annotate "hospital-$Version" --message "LOSPOR Hospital $Version"
git push origin "hospital-$Version"
```

Не местете и не използвайте повторно този tag. Ако commit или inputs са грешни,
поправете source и използвайте нова версия.

Има едно изключение и то е тясно. Candidate, който **никога не е публикуван**,
може да бъде издаден отново със същата версия, защото нищо надолу по веригата не
може да го е използвало: болница вижда release само през публикуван GitHub
Release, а `X.Y.Z` image tags се създават при публикуване, не от `release.yml`.
Затова изключението важи само когато и двете са верни — няма GitHub Release за
този tag и няма `ghcr.io/…-<image>:X.Y.Z` tag. Изтрийте tag-а, качете поправения
commit и маркирайте отново. Изоставеният candidate става непубликуем от само
себе си: `publish-release.yml` обвързва `head_sha` на candidate run с това, към
което tag-ът сочи в момента, и го проверява три пъти.

След като release е публикуван, това изключение отпада и повторното издаване не
е просто нежелателно, а се отказва: инсталация, на която се предлага същата
версия с различен `release.lock` digest, спира с „Release X.Y.Z is already
installed with a different release identity“ вместо да я инсталира.

Изчакайте всички jobs в `release.yml` да преминат и запишете ID на run: числото в
неговия URL. Нищо друго не е нужно да се записва; помощният скрипт прочита
версията, attempt и commit от run.

На свързаната review workstation, влезли с `gh auth login` като поддържащ,
подгответе candidate:

```powershell
node .\scripts\publish-release.mjs prepare 12345678901
```

`prepare` отказва run, който не е успешен, не е изграден от `release.yml` от tag
`hospital-X.Y.Z` или чийто tag междувременно е преместен. След това изтегля
файловете за одобрение на този run в нова директория
`candidate-<version>-<run>-<attempt>` (отказва директория с нещо друго, за да не
се смесват файлове от различни runs): lock, неговия checksum, manifest и image
lock, които той фиксира, publication request и security evidence -- мегабайти, не
многогигабайтовия offline bundle. Run отпреди 1.5.0 няма approval artifact и
тогава се изтегля целият candidate. Изпълнява candidate verifier (върху
evidence, фиксиран от lock) и handoff verifier върху тях и показва SHA-256 на
lock и точната команда за подписването му. Candidate verifier проверява canonical
manifest и lock, lock sidecar, пълния member set, sizes, hashes и image
identities; handoff verifier обвързва lock с official repository, candidate
workflow, run ID и attempt, version, tag и commit. Candidate се пази само за
настроения период на workflow; завършете publication в този прозорец и никога
не възстановявайте липсващ файл.

На offline signing workstation подпишете точно този lock. Оставете private key
извън GitHub и не го добавяйте в environment, repository secret или Actions
input:

```sh
printf '%s' "$(cat /secure/offline/maintainer.key)" \
  | sh scripts/sign-release-lock.sh lospor-hospital-1.4.20-release.lock
```

Върнете само публичния `lospor-hospital-<version>-release.lock.sig` в
директорията на candidate на review workstation.

### 3. Публикуване на прегледания candidate

```powershell
node .\scripts\publish-release.mjs publish 12345678901
```

`publish` прочита run отново, проверява lock спрямо неговия sidecar, изисква
подписът да е точно 64 bytes и да се проверява върху този lock с
`infra/release-signing/release-signing-public.pem`, изисква Immutable Releases да
е включено и спира, ако версията вече е публикувана. Показва версията, commit,
run и SHA-256 на lock и иска literal confirmation `PUBLISH hospital-<version>`.
Едва тогава стартира `publish-release.yml` с трите му входа:
`candidate_run_id`, `release_signature_base64` и `confirm_publication`. Същите
три полета могат да се въведат ръчно във формуляра GitHub Actions. Подписът е
публичен; private key никога не се въвежда никъде.

На собствената машина на maintainer трите стъпки могат да се пуснат като една:

```powershell
node .scriptspublish-release.mjs release 12345678901 --key D:offlinemaintainer.key
```

`release` пуска `prepare`, подписва lock със `sign-release-lock.sh` (ключът
му се подава на standard input и никъде не се копира; ключ вътре в repository
се отказва), пуска `publish` със същото въведено потвърждение, чака release да
е публикуван и immutable и после изтрива candidate директорията. Всички
проверки на `prepare` и `publish` важат без промяна.

Rerun на candidate workflow е
отделен candidate и изисква собствен `prepare`.

Publication workflow извежда версията от tag на candidate run, attempt от run, а
digests на lock и подписа от изтеглените bytes, и write job ги извежда отново и
изисква съвпадение. Спира, освен ако candidate run е успешен за точните tag и
commit в това публично repository, потвърждението назовава тази версия, handoff
и artifact identity съвпадат и dispatch се изпълнява от разрешения branch. Преди да извлече нещо, проверява
API-reported ZIP SHA-256 на Actions artifact и приема само точния flat candidate
member set: обикновени файлове, contiguous offline parts, без duplicates,
directories, links, traversal, missing files или extras.

Отказва и missing, empty, malformed, noncanonical, wrong-length,
digest-mismatched, forged, wrong-key или altered-lock signatures. Точният
signature digest е част от resumable/immutable release transaction marker, така
че draft или replay с различни signature bytes се отказва.

Read-only stage изпълнява online и registry-independent offline installation
proofs. Write-enabled stage независимо проверява отново candidate provenance и
непроменените artifact ID/digest, преди да повиши final image tags и да създаде
release. Publication използва tested images и payload byte-for-byte и никога не
ги изгражда повторно.

Наблюдавайте целия workflow. Потвърдете всички final image digests, точния
release asset list и immutable status на GitHub. Запазете run URL, tag, commit,
candidate identity, lock SHA-256, signature SHA-256, release URL и timestamp
като release record.

### Досие на изданието и атестация на изграждането от GitHub

Всяко издание носи досие, `release-evidence/release-dossier.json`, в архива с
доказателства за сигурност. Lock покрива този архив, затова подписът на
поддържащия покрива досието заедно с всичко останало. То записва:

- изданието, неговия commit и candidate run и attempt, които са го изградили;
- правилото за съвместимост при обновяване до него;
- десетте образа и техните digests;
- броя критични и високи уязвимости и всяко прието изключение със срока му;
- SHA-256 на всеки доклад за уязвимости и SBOM, и колко компонента изброява
  всеки SBOM;
- инсталационния архив и offline частите;
- версиите, от които е изградено.

Candidate workflow записва досието и го проверява спрямо lock и собствения си
run. И двата publication jobs го проверяват спрямо lock, всеки файл с
доказателства, който назовава, и стартирания run. `publish-release.mjs prepare`
го показва на поддържащия. На системата инсталаторът го показва, преди да започне
водената инсталация, а подготовката на обновяване отказва издание, чието досие
не съвпада; Status го показва на страницата **Обновявания** за инсталираната и
изтеглената версия.

Candidate workflow също иска от GitHub атестация за lock, manifest,
инсталационния архив, доказателствата за сигурност и offline частите. Този запис
стои до подписа на поддържащия и никога не го заменя. Read-only publication job
и `prepare` го изискват. Всеки може да провери изтеглен файл:

```sh
gh attestation verify lospor-hospital-1.4.20-release.lock \
  --repo kaloyandjunow-prog/lospor-hospital \
  --signer-workflow kaloyandjunow-prog/lospor-hospital/.github/workflows/release.yml
```

Атестациите са безплатни за публични repositories и добавят няколко килобайта на
издание. Изданията, публикувани преди 1.4.0, нямат нито досие, нито атестация;
инсталаторът казва това и продължава.

### 4. Подготовка и пренасяне на USB за инсталиране

Използвайте чист криптиран USB под контрола на поддържащия. Изтеглете само assets на прегледания immutable
release в нова празна директория. Не копирайте Actions candidate или локално
възстановен bundle.

Тази стъпка няма краен срок и може да се повтаря. Release assets не изтичат,
затова същият проверен bundle може да се изтегли отново за втори сайт,
reinstall или replacement USB месеци след публикацията и всеки download се
проверява със същия lock. Подгответе носителя, когато инсталацията действително
е планирана, вместо да складирате устройства за несъществуващ краен срок.

Преди да откачите USB:

1. сканирайте workstation и USB според endpoint policy на поддържащия;
2. проверете точния syntax на sidecar, преизчислете SHA-256 на release lock и
   проверете съседния raw `.sig` срещу фиксирания/прегледания public key;
3. от trusted checkout на прегледания publication code изпълнете
   `scripts/verify-release.sh <lock> <sidecar> <asset-directory> all` върху
   manifest, deployment archive, security evidence и всяка offline part;
4. сравнете lock SHA-256 с независимо пазените successful-candidate и
   publication records; и
5. запишете USB identifier, release version, lock SHA-256, download time и
   custody transfer.

Поддържащият запазва физически контрол върху USB до инсталацията и я извършва
на място. Ако болничният ИТ екип трябва да свърже или mount-не носителя,
поддържащият остава на място и контролира избора на release. Не използвайте
устройството за несвързани файлове. След installation и acceptance го изтрийте
или архивирайте според release-retention policy.

### Patch release на едно приложение

Поправка на едно приложение (например телефонното) излиза като patch release:
същата процедура, но се мести само това приложение и се преизграждат само
неговите образи.

1. Upstream пуснете само това repository:
   `node scripts/upstream-train.mjs pwa=10.9.2 --yes`.
   Core запазва своя pin; API и Web запазват версията си. Вендорираните api,
   web и pwa трябва само да са от една линия (същия MAJOR.MINOR).
2. Вендорирайте само това приложение (`npm run release:vendor -- pwa=10.9.2`),
   после `release-version.mjs apply 1.15.1` и `check 1.15.1 --lane patch`.
   Проверката отказва release, който мести миграция, договора на API
   (`apps/api/src/generated/openapi.json`), exchange договора или линия спрямо
   последния публикуван release: това е нова minor версия. Tag workflow пуска
   същата проверка (`--lane auto`) за всеки release на линията на предишния.
3. Quality и пълният клиничен end-to-end комплект се пускат както за всеки
   release. Candidate преизползва по digest всеки образ, чиито входове не са
   се променили спрямо предишния release, докато той е по-млад от
   `maxAgeDays` в `release-image-reuse.json`; всеки образ се сканира отново
   същия ден.
4. Unfixed High, приета за линията (`"release": "1.15.x"` в
   `release-risk-exceptions.json`), не изисква ново приемане; приета за точна
   версия изисква. Fixable находка никога не се приема.
5. Одобрете и публикувайте с една команда:
   `node scripts/publish-release.mjs release <run-id> --key <ключ извън repository>`.

Нощният workflow `security-watch` сканира образите на последния публикуван
release и датите на exceptions и пада (с известие от GitHub) при всичко, на
което би паднал следващият release, така че се знае преди деня на release.

## Автоматизиран gate

Repository workflow трябва да премине:

- clean installs за API, Web, PWA, Browser, Status, Core и exchange contract;
- pinned-source и exchange-contract verification;
- typecheck, strict lint, unit tests и production builds;
- PostgreSQL migrations и всички PostgreSQL concurrency tests;
- Status producer/consumer contracts и dependency-free fixture tests;
- safe-runtime-log и no-external-telemetry checks;
- dependency audit при high severity;
- и трите resolved Docker Compose models, всички application image builds и
  точния resilience smoke test на Status с два контейнера.

Release Compose contract се проверява спрямо `docker compose config --format
json`, а не чрез четене на YAML текст. Той доказва, че:

- `compose.yaml` дава controlled build definition на всичките десет Hospital
  release images;
- `compose.yaml` плюс `compose.publish.yaml` запазва тези builds и добавя
  точните versioned GHCR names;
- `compose.yaml` плюс `compose.release.yaml` има тези image names и няма local
  builds; и
- никой model не използва `latest`, не публикува PostgreSQL и не мести Status
  fallback от `127.0.0.1:3443`.

Изпълнете истинския contract и неговите destructive negative controls с:

```sh
node scripts/verify-release-compose.mjs
node --test scripts/verify-release-compose.test.mjs
```

Candidate workflow извиква обичайния quality workflow -- освен ако tagged commit
вече го е преминал при push, и тогава използва този резултат (същият commit е
същото дърво и същите тестове) -- след което изпълнява пълния disposable
installation test.

Image, чиито build inputs не са се променили от предишното издание, не се
изгражда отново (1.5.0). Всеки image носи fingerprint на това, което build чете
-- Dockerfile, target, build arguments, `.dockerignore` и всеки копиран файл --
и когато той съвпада с label на image, публикуван от предишното immutable
издание, candidate взема точно този image по digest от lock на това издание,
чийто build provenance трябва да се потвърди като `release.yml` на това
repository. Той минава през всяка стъпка по-долу като изграден image. Тъй като
fingerprint не вижда security updates на Alpine и Debian, които нов build би
изтеглил, повторната употреба спира, когато предишното издание стане на 14
дни, а увеличаването на `rebuildEpoch` в `release-image-reuse.json` изгражда
всичко наново. Повторно използваният image запазва digest, затова online
обновяването не го изтегля отново. Изгражда десет commit-specific candidates
с digest-pinned base и source-tarball inputs от `release-inputs.json` и сканира
всичките десет images. PostgreSQL evidence gate извлича embedded build records
от точния candidate, съпоставя ги с тези inputs и обвързва provenance hash с
configuration и ordered root filesystem на candidate. Всяка Critical и всяка
fixable High vulnerability блокира candidate. Unfixed High се допуска само от
точен entry в `release-risk-exceptions.json`, който посочва requested release,
logical image, vulnerability, package, смислена justification и бъдеща expiry
date. Release е точна версия ("1.15.0") или линия ("1.15.x"): entry за линия
покрива нейните patch releases до expiry date, така че поправка на едно
приложение не изисква находката да се приема отново; нова minor версия изисква.
Entry никога не покрива fixable находка. Stale, duplicate, inexact и unused
exceptions водят до failure.

Всяко външно GitHub Action в quality, candidate и publication workflows е
фиксирано към прегледан full commit SHA с human-readable version до него.
Static negative gate отказва mutable tag или undocumented pin, преди да може да
се създаде candidate.

Едва след успех на тази policy се push-ват липсващите run-specific
image candidates. Retried workflow run използва повторно candidate само когато
commit, run и build-input hash съвпадат. Всеки reused или newly built image се
сканира отново и обвързва с evidence ledger. CI премахва local images, изтегля
обратно registry digests, тества migrations и стартира цял clean appliance от
точно тези identities. След това създава deployment archive, offline parts,
evidence, standalone image lock, canonical manifest, release lock, lock
sidecar и run-bound publication request. Offline archive се stream-ва направо
от `docker save` през gzip и part splitter; CI не записва допълнително
uncompressed image tar. Всички parts остават във temporary directory, докато
concatenation премине gzip integrity validation. След това се rename-ват към
`dist` на същата filesystem, а failed или interrupted run премахва всички
новопоказани final parts. Candidate workflow качва точния завършен set и спира.
Не може да push-не final version tags или да създаде GitHub Release.

Publication workflow независимо проверява candidate преди и по време на своя
write-enabled stage. Възобновява само собствения exact run-bound draft (същите
version, commit, candidate run/attempt, lock SHA-256, tag target, title, notes и
byte-identical subset от approved assets); всеки друг draft или mutable release
се отказва. Interrupted upload може да остави един или повече празни `starter`
asset records; само тези точни zero-byte, digest-free records се изтриват по
numeric asset ID след проверка на draft identity, след което одобрените им
файлове се качват отново. Всяко partial или ambiguous asset state спира
publication. Assets се качват без wildcards, replacement или `--clobber`;
целият нов draft се изтегля и сравнява преди publication. Вече immutable
release е idempotent no-op само когато пълният му asset set е byte-for-byte
идентичен. Всеки друг existing release спира run.

Изпълнете supply-chain negative controls с:

```sh
npm run verify:release-inputs
npm run verify:release-workflow
npm run test:release-workflow
npm run test:release-artifacts
```

Те покриват altered locks, sidecars и payloads; wrong repositories; `latest`;
missing и duplicate images; `linux/arm64`; Docker Hub digest-name
normalisation; oversized parts; unsafe или inexact Actions ZIP members; path
traversal; publication-handoff tampering; Critical/fixable High findings;
missing, malformed, forged, wrong-key, altered-lock и wrong-digest release
signatures; expired или unused exceptions; и възстановяване на prior services,
когато failed candidate е преместил versioned release tag към различен digest.

## Проверка и инсталиране при клиента

Първата инсталация не изисква digest, отпечатък, данни за достъп или ръчно
въведена проверка. `losporctl-install.sh` носи в себе си публичния ключ, с който
поддържащият подписва версиите. Той проверява версията спрямо подписания release
lock, фиксира ключа и стартира водената инсталация.

### Онлайн

На Ubuntu 24.04 сървър с достъп до lospor.org, GitHub и ghcr.io:

```sh
curl -fsSLo losporctl-install.sh https://lospor.org/install/losporctl-install.sh
sudo sh losporctl-install.sh
```

Добавете `--version X.Y.Z`, за да инсталирате конкретна версия вместо
последната. Скриптът първо потвърждава, че вграденият ключ съвпада с отпечатъка,
публикуван на `https://lospor.org/.well-known/lospor-release-key.txt`, който се
обслужва от Cloudflare, а не от GitHub. Ако lospor.org е недостъпен или
публикува друг отпечатък, скриптът спира преди да изтегли каквото и да е. Той
никога не се доверява само на GitHub.

### Офлайн (USB)

Поддържащият копира `losporctl-install.sh` от lospor.org на чист криптиран USB,
до пълния окончателен набор файлове на една версия: manifest, deployment
archive, security evidence, lock, sidecar, raw `release.lock.sig` и всяка
подредена offline част. На място:

```sh
sudo sh /media/lospor-usb/losporctl-install.sh
```

Скриптът използва файловете на версията до себе си или тези в
`--media ДИРЕКТОРИЯ`. Офлайн вторият канал е физическият контрол на поддържащия
върху USB. Отпечатъкът на ключа се извежда за запис и нищо не се пита.

### Какво проверява скриптът, преди да се изпълни код от версията

- raw 64-байтовия Ed25519 `release.lock.sig` спрямо вградения ключ;
- каноничния придружаващ файл `release.lock.sha256`;
- че lock описва точно тази версия и точно един deployment archive, чиито
  размер и SHA-256 съвпадат;
- че всеки запис в архива е под `lospor-hospital-X.Y.Z/`, без сегмент `.` или
  `..`, връзка или специален файл;
- че ключът в самата версия е довереният ключ, преди да го фиксира в
  `/opt/lospor-hospital/secrets/release-signing-public.pem`; и
- всеки payload спрямо lock чрез `verify-release.sh`: всички офлайн и
  deployment payloads онлайн, където образите се изтеглят по digest по-късно.

Скриптът отказва да пипне съществуваща инсталация. Той заменя bootstrap
директория, оставена от прекъснат опит, така че повторен опит не изисква
почистване.

### Когато първа инсталация не е завършила

Изпълнете същата команда отново. Ако опитът е оставил настройки, тайни,
заключване от активиране, контейнери, бази данни или системни услуги, скриптът
ги изброява, нищо не променя и предлага два пътя:

```sh
sudo sh losporctl-install.sh --resume
sudo sh losporctl-install.sh --discard-unfinished
```

`--resume` продължава с настройките и базите данни на опита: водената
инсталация не пита отново за настройките на обекта, а собственото възстановяване
на версията изчиства заключването, оставено от недовършено активиране. Отказва
опит, спрял докато създава тайните си, защото базите му данни не биха могли да
бъдат отворени. `--discard-unfinished` премахва оставеното от опита (контейнери,
томове, услугите на LOSPOR, конзолната команда и всичко под
`/opt/lospor-hospital` без проверените изтеглени файлове), след като напишете
DISCARD или с `--yes`. Нито едното не се изпълнява, докато върви друга
инсталация, и нито едното никога не докосва инсталирана система.

### Откъде идва скриптът

Виртуална машина, създадена със скрипта за Hyper-V, носи скрипта от папката на
версията, с която е дошъл комплектът, в
`/usr/local/lib/lospor/losporctl-install.sh`, проверен там спрямо SHA-256 на
копието, което комплектът е прочел. Нищо не се изтегля и изпълнява, така че
доверието започва с едно изтегляне на папката на версията.

Ако вместо това се изтегли ръчно, скриптът идва през HTTPS, преди нещо да го
провери — същият модел като при повечето инсталатори на производители. Той е
достатъчно кратък, за да бъде прочетен, а неговият SHA-256 е публикуван на
`https://lospor.org/install/losporctl-install.sh.sha256` за всеки, който иска да
го провери ръчно. Проверката не е задължителна.

### Проверка на версията в Hyper-V

Преди публикуване поддържащият изпълнява `scripts/hyperv-install-gate.ps1` на
Hyper-V хост (с администраторски права). Той създава виртуална машина със
скрипта точно както болница би го направила, проверява през SSH, че ключът
работи без влизане в конзолата, еднократната парола не е изтекла, пренесеният
инсталатор съвпада байт по байт, Docker и системните услуги работят и не са
останали инсталационни носители, а с `-ReleaseMedia` инсталира кандидата офлайн
и изисква `losporctl check` да премине. Всяка стъпка се измерва; `-EvidencePath`
записва резултата, а машината се премахва, освен ако не е зададен `-Keep`.

```powershell
.\scripts\hyperv-install-gate.ps1 -IsoPath D:\iso\ubuntu-24.04.5-live-server-amd64.iso -SshKeyPath $HOME\.ssh\lospor_gate -ReleaseMedia D:\media\lospor-hospital-1.4.20 -EvidencePath .\gate.json
```

**Всички launcher команди на тази страница се изпълняват като root.**
Инсталацията завършва със записване и стартиране на systemd units на системата,
а `install-update-agent.sh` и `install-host-observability.sh` отказват да се
изпълнят от друг потребител.

### Водената инсталация

След като ключът е фиксиран, водената инсталация сама проверява подписа на lock
и не пита за digest. Тя пита откъде да бъдат взети образите. Предложението е
според наличните файлове: offline, когато всички части на образите, изброени в
lock, са налични, иначе connected. Никога не избира мълчаливо и спира, вместо да
премине към другия път: избор на offline без частите спира инсталацията.
Задайте `HOSPITAL_INSTALL_SUPPLY_MODE` на `connected` или `offline`, за да
отговорите без interactive prompt.

Ако `HOSPITAL_UPDATE_SUPPLY_MODE` не е зададен изрично, водената инсталация
използва същия режим за бъдещите обновявания преди проверката за готовност.
Затова първа offline инсталация не изисква мрежов достъп само за да завърши.
Задайте update променливата отделно, ако например инсталирате от USB сега, но
по-късно ще използвате connected updates.

Launcher командите могат да се изпълнят и директно от проверената bootstrap
директория, което водената инсталация прави последно и което всяка
non-interactive инсталация трябва да използва:

```sh
sudo sh /opt/lospor-hospital/bootstrap-X.Y.Z/lospor-hospital-X.Y.Z/scripts/run-online-release.sh \
  "$LOCK" "$SIDECAR" "$MEDIA"
sudo sh /opt/lospor-hospital/bootstrap-X.Y.Z/lospor-hospital-X.Y.Z/scripts/load-offline.sh \
  "$LOCK" "$SIDECAR" "$MEDIA"
```

При всяко следващо update не извличайте ръчно новия deployment archive.
Използвайте launcher от active, previously verified installation; той сам
проверява и stage-ва новото deployment. При зададени `VERSION`, `MEDIA`, `LOCK`
и `SIDECAR` за новата версия изпълнете точно една от:

```sh
sudo sh /opt/lospor-hospital/current/scripts/run-online-release.sh \
  "$LOCK" "$SIDECAR" "$MEDIA"
sudo sh /opt/lospor-hospital/current/scripts/load-offline.sh \
  "$LOCK" "$SIDECAR" "$MEDIA"
```

Първата команда е online alternative и изтегля анонимно от публичния release,
без Docker login. Тя проверява
използвания deployment payload; запазването на complete asset set върху
контролирания носител поддържа един последователен handoff. Втората е offline
alternative, задава `HOSPITAL_UPDATE_SUPPLY_MODE=offline`, не изисква мрежов
достъп и строго изисква complete final asset set. Не изпълнявайте и двете
при един installation attempt.

И двата launchers проверяват lock sidecar и избраните payloads, преди да
докоснат работещата инсталация, след което проверяват portable configuration,
root-filesystem и `linux/amd64` platform identities. Те извличат candidate в
нова versioned directory, свързват site configuration, secrets, backups и
runtime data на болницата и извикват собствените installer/updater на candidate.
Само успешен run атомарно променя installed-release state. Downgrades и
различен lock digest за същата version се отказват.

Еднократната verification authorization никога не се записва в `.env`; само
non-secret release version, path и lock digest се запазват за fresh-shell
operator commands. Release Compose overlay използва `pull_policy: never`, така
че Docker не може тихо да замени verified image при стартиране на appliance.

Бързият Status test е:

```sh
./scripts/test-status-dev.sh
```

Той изпълнява истинския Status image срещу synthetic fixture в точно два
persistent containers. Това е development contract/resilience check, а не
заместител на истинския appliance drill.

Преди release изпълнете full disposable appliance test на чист host:

```sh
sh ./scripts/test-install.sh
```

Той отказва съществуващ `.env` и заети ports 80/443, защото унищожава
създадените от него disposable Compose project и volumes. Никога не го
насочвайте към инсталиран болничен appliance.

## Упражнение с disposable инсталация

1. Инсталирайте върху disposable encrypted Linux host с production-like DNS.
2. Изпълнете `scripts/install.sh`, импортирайте одобрените reference data и
   създайте двама потребители без административни права.
3. Създайте два случая за един и същ local patient number и един за различен
   пациент. Потвърдете, че raw number се вижда само в оторизираните local
   identity views и никога в logs, clinical JSON, audit details или exports.
4. Прекъснете Central и интернет. Завършете случай от PWA, свържете отново и
   проверете един последователен local case без duplicate events или изгубени
   fields.
5. Включете общата политика за клинично изпращане. Проверете, че всеки подходящ
   финализиран случай автоматично се поставя за изпращане, а черновите и
   незавършените случаи остават локални.
6. Прекъснете upload, рестартирайте worker и потвърдете, че същият batch
   продължава без втора publication.
7. Получете и проверете подписаната receipt на Central. Потвърдете, че local
   checkpoint напредва само след receipt verification.
8. Replay-нете accepted batch и потвърдете, че Central връща prior result без
   duplicate OMOP rows.
9. Подайте withdrawal, проверете подписаната receipt и local state, след това
   изпратете случая отново и проверете нов приет UPSERT.
10. Изпълнете `scripts/backup-now.sh`, възстановете на disposable host и
    сравнете case, audit, export-policy, delivery и checkpoint records.
11. Влезте в clinical и Status с едни и същи appliance credentials, сменете ги
    с `scripts/appliance-operator.sh rotate` и докажете, че старата парола се
    отказва и от двата независими verifiers.
12. Спрете едновременно API и PostgreSQL. Потвърдете, че Status login, saved
    history и internal liveness продължават да работят през loopback HTTPS
    fallback.
13. Спрете последователно Web, PWA, Browser, Caddy, backup и delivery-worker.
    Потвърдете, че Status остава достъпен през loopback listener и отчита всеки
    очакван failure, без да показва raw logs или identifiers.
14. Възстановете по-стар PostgreSQL dump, като запазите Status volume. Изпълнете
    поисканото credential reconciliation и докажете, че двете generations
    съвпадат.

Запишете software versions, contract version, database migration, timestamps,
checksums и operators, извършили упражнението.

## Задължителни тестове за отказ

- двама concurrent editors и finalization срещу clinical write;
- invalid или expired client certificate;
- altered manifest, ciphertext, release lock, lock sidecar, receipt или chunk
  checksum;
- липсваща Central connectivity;
- full disk и unavailable backup destination;
- едновременно unavailable clinical API и PostgreSQL;
- unavailable Caddy при оставащ достъпен loopback Status fallback;
- missing/stale backup и delivery-worker signals;
- Status restart със запазен SQLite volume;
- unsupported exchange version и out-of-order sequence;
- release, чийто `release.lock.sig` е създаден от различен ключ;
- release, чийто `release.lock` е променен след подписването; и
- release, който предлага signing key, различен от фиксирания в appliance, и
  срещу `install.sh`, и срещу `update.sh`.

Не създавайте tag на release, когато някой задължителен тест е пропуснат.
