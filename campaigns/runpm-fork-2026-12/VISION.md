# Architecture Vision — `runpm`: корпоративный форк `pnpm` на базе `codkit` (новый класс задач: произвольные npm-пакеты)

- **Campaign:** `runpm-fork-2026-12` (Phase 0 Vision -> Process Neon Mode 1–3)
- **Date:** `2026-12-11`
- **Owner:** Oleg Chirukhin `<oleg@vibevm.org>`
- **Rule Owner:** `flow:org.vibevm.sdd/vibesdd@1.0.15` + `flow:org.vibevm.sdd/bounded@1.0.15`
- **Target Workspaces:**
  - Codkit engine & project types: `/fast/git/sbt/codkit` (baseline `main` @ `f0b82ef1fb4bca18c7177ea0eddf6e14d8644485`)
  - Patch-set repository (`vibevm` + `vibesdd` + `codkit`): `/fast/git/sbt/runpm-patch`
  - Managed fork working tree: `/fast/git/sbt/runpm`
- **Synchronization Targets (Hub-and-Spoke Fan-Out):**
  - `runpm` (fork tree): `git@github.com:vibevm/runpm.git` + `https://gitverse.ru/vibevm/runpm.git`
  - `runpm-patch` (patch-set): `git@github.com:vibevm/runpm-patch.git` + `https://gitverse.ru/vibevm/runpm-patch.git`

---

## 1. Executive Vision & Dual Mandate

Эта кампания решает две взаимосвязанные цели одновременно:

1. **Продуктовая цель (`runpm`):** создать поддерживаемый, воспроизводимый корпоративный форк `pnpm` под названием **`runpm`**, который:
   - гарантирует **нулевое присутствие упоминаний Украины** (на любом языке, в коде, документации, README, метаданных, баннерах и пакетах поставки);
   - гарантирует **отсутствие любой политической позиции, политического активизма и связанных внешних ссылок/баннеров** в исходном коде и артефактах поставки;
   - подтверждает это **автоматическим fail-closed guard-тестом**, проходящим в `codkit verify` и `codkit ci` при каждом обновлении upstream-пина;
   - ведётся не как одноразовый «ручной форк», а как **Codkit patch-set** (`/fast/git/sbt/runpm-patch`), позволяющий детерминированно переезжать на новые релизы `pnpm` через `codkit cycle` и публиковать чистое дерево форка (`/fast/git/sbt/runpm`) одновременно на GitHub и GitVerse.
2. **Платформенная цель (`codkit`):** проверить и довести возможности `codkit` на новом классе задач — **форки произвольных npm-пакетов и npm/workspace-монореп** (включая гибридные TypeScript/Rust пакеты с native binary wrapper'ами, как современный `pnpm v12`). Всё, что окажется неудобным, недостающим или неидиоматичным при применении `codkit` к `pnpm -> runpm`, должно быть спроектировано и реализовано в `codkit` как переиспользуемое, продуктово-слепое (clean-room) решение, а не как разовая подпорка в `runpm-patch`.

---

## 2. Observed Baseline Facts (Epistemic Provenance)

Все ключевые факты ниже проверены непосредственно по репозиториям (`observed`), без догадок:

### 2.1 Upstream `pnpm` (проверено по `https://github.com/pnpm/pnpm.git`, 2026-12-11)

- **`observed` — Актуальные релизные линии:**
  - `HEAD` (`main`): ветка `v12.x`, последний стабильный тег — **`v12.29.0`** (commit `cff245c75d3edaa1f49a7bf036d6289e9848f7c9`, tag object `0157fce6f924ec71a1e861daed7c2632ab435e53`).
  - Maintenance-ветки: `v11.29.1` (`964460952697ea893ff5896586aca23e3e9b6ec8`) и `v10.34.10` (`3c7c66db13eccc7f2bc1938de484dcd9adda66a8`).
- **`observed` — Архитектура `pnpm v12.29.0`:**
  - Это **гибридная Rust + TypeScript монорепа** (`Cargo.toml` + `Cargo.lock` + `package.json` + `pnpm-workspace.yaml` + `justfile`).
  - Сам CLI (`build:pnpm: cargo build --release --bin pnpm`) написан на Rust (движок `pacquet`, `pnpm/crates/*`).
  - Публикуемые npm-обёртки находятся в:
    - `pnpm/npm/pnpm/` (`package.json`, `version: 12.29.0`, `bin: { pnpm, pn, pnpx, pnx }`, `install.js`, `native-binary.mjs`, `README.md`, `scripts/generate-packages.mjs`, `scripts/bundle-node-gyp.mjs`);
    - `pnpm/npm/get-pnpm/` (`version: 0.1.1`, TypeScript);
    - `pnpm/npm/napi/` (`@pnpm/napi`, `version: 12.29.0`);
    - `pnpm/wasm/` (WASM-сборка);
    - `pnpr/` (экспериментальный registry server, alpha lane).
- **`observed` — Найденные политические и пограничные вхождения в `pnpm v12.29.0`:**
  1. **Прямые упоминания Украины / политический баннер (2 файла):**
     - `README.md:34`: `[![Stand With Ukraine](https://raw.githubusercontent.com/vshymanskyy/StandWithUkraine/main/badges/StandWithUkraine.svg)](https://stand-with-ukraine.pp.ua)`
     - `pnpm/npm/pnpm/README.md:33`: `[![Stand With Ukraine](https://raw.githubusercontent.com/vshymanskyy/StandWithUkraine/main/badges/StandWithUkraine.svg)](https://stand-with-ukraine.pp.ua)`
  2. **Спонсорские / фандинговые поверхности (требуют решения владельца — см. D4):**
     - `FUNDING.json` (Ethereum Drips адрес upstream);
     - `README.md` и `pnpm/npm/pnpm/README.md`: бейджи `OpenCollective` (backers/sponsors), блок `<!-- sponsors -->` (`Platinum/Gold/Silver Sponsors`), `X Follow` (`@pnpmjs`);
     - `pnpm/npm/get-pnpm/package.json:12`: `"funding": "https://opencollective.com/pnpm"`.
  3. **Другие совпадения в коде (`observed`, технический шум / не политическая агитация):**
     - `CODE_OF_CONDUCT.md:20`: стандартный Contributor Covenant (`personal or political attacks` в запрете травли);
     - `pnpr/crates/pnpr/src/server/maven/responses.rs:117`: расширение `.war` (Java Web Archive);
     - `pnpm/crates/cli/src/cli_args/fund/*`: штатная команда `pnpm fund` для чтения поля `funding` из сторонних `package.json`.
  4. **`unknown` (будет проверено в Mode 1 Audit):**
     - наличие политических вхождений в `pnpm v10.34.10` / `v11.29.1` (если владелец выберет TS-ветку вместо `v12`), а также полный аудит `.svg` / `pnpm/docs/**` / `.changeset/**` / `vendor/**` / `.github/**` и ссылок `pnpm.io` / `github.com/pnpm/pnpm` в рантайм-выводе CLI (`self-update`, `update_notifier`, help-строки).
- **`observed` — Лицензии в `pnpm v12.29.0`:**
  - Корневой `LICENSE`: MIT (`Copyright (c) 2015-2016 Rico Sta. Cruz and other contributors`, `Copyright (c) 2016-2026 Zoltan Kochan and other contributors`).
  - `pnpm/LICENSE`: MIT (те же строки + `Copyright (c) 2023 Yagiz Nizipli`).

### 2.2 Текущие возможности и пробелы `codkit` для произвольных npm-пакетов

Проверено по `/fast/git/sbt/codkit/packages/` (`f0b82ef`):

| Область `type-api` | `type-generic` (сейчас) | `type-vscode-extension` (сейчас) | Что нужно для произвольного npm-пакета (`pnpm -> runpm`) |
|---|---|---|---|
| `identity` | `manifest.path` + `nameField` | `package.json` + `extensionRoot` + `packageManager` | Произвольный root или workspace subpackage (`packageRoot`), `packageManager` (`npm\|pnpm\|yarn`), опционально `cargo` |
| `layers` (`config-overlay`) | Только JSON-файлы, `devChannel: null`, без `pnpmLockfile`/`yaml` | `package.json` + `package.nls*.json` | JSON **и** YAML overlay-таргеты (`package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, др. манифесты монорепы) |
| `build` & `package` | `install`, `lint`, `compile` (watch), `test`; **`packageBuild/packageDistributable/packageOutputs` пустые** | `package` через `vsce`/скрипт -> `.vsix` | Сборка + упаковка npm tarball (`npm pack` / `pnpm pack` / custom build+pack scripts, поддержка нативных Rust/WASM шагов) и проверка `packageOutputs` |
| `licensing` | **Отсутствует (`undefined`)** | `PROP-019` (замена лицензии продукта + перенос upstream в `licenses/`) | **Dual-license модель**: патч-сет под `UPL-1.0` (`Oleg Chirukhin <oleg@vibevm.org>`), рабочее дерево форка сохраняет upstream `MIT` + additive copyright (`Oleg Chirukhin`) без разрушения upstream `LICENSE` |
| `upgrade-advisory` | Пустой (`readers: []`) | `package.json`, lockfile, engines | Чтение `package.json` (version, engines, packageManager, bin, deps), lockfiles, опционально `Cargo.toml` / `rust-toolchain.toml` |
| Content / Depoliticization Guard | Только через кастомный `own` тест | `brand.leftovers.test.ts` (`gen-brand`) | Первый-классный или генераторный **content/policy guard** (запрещённые слова/паттерны, регулярки, белый список технических исключений вроде `.war`), интегрированный в `codkit ci` / `verify` |
| Multi-remote Sync | `tools/lib/mirror.mjs` есть внутри самого репозитория `codkit`, не в патч-сетах | Нет | Воспроизводимый скрипт (и/или шаблон) одновременной синхронизации **обоих** репозиториев (`runpm-patch` и `runpm`) в GitHub + GitVerse (`mirrors.json`, ff-only, fail-loud, без секретов в git) |

---

## 3. Architectural Direction (Proposed Design)

### 3.1 Новый проектный тип `@codkit/type-npm-package` в `/fast/git/sbt/codkit`

Вместо перегрузки `type-generic` (который по `PROP-016#TYPE-GENERIC` намеренно остаётся минимальной моделью «простой git-репозиторий без знания экосистемы») предлагается ввести новый официальный проектный тип **`@codkit/type-npm-package`** (`type: "npm-package"`):

- **Product-blind & clean-room:** ноль упоминаний `runpm` или `pnpm`-специфичной политики внутри `codkit`. Тип моделирует **любой** npm-пакет (одиночный или пакет внутри npm/pnpm/yarn монорепы, включая пакеты с нативной Rust/NAPI/C++ сборкой).
- **Capabilities:**
  - `config-overlay` (JSON и YAML манифесты, с опциональным `packageRoot` и дополнительными `overlayTargets`);
  - `build-channels` (декларируемые скрипты сборки/типов, в т.ч. non-watch one-shot build + optional watch channels);
  - `upgrade-advisory` (отслеживание `package.json`, lockfile, `engines`, `packageManager`, `rust-toolchain.toml` / `Cargo.toml` при наличии);
  - `licensing` (поддержка **как** стандартного режима замены лицензии из `PROP-019`, **так и** нового режима `preserve-upstream-additive` — сохранение лицензии upstream, например `MIT`, с обязательным добавлением copyright-строки автора форка в `LICENSE`-файлы дерева, при независимой лицензии `UPL-1.0` на самом репозитории патч-сета);
  - `package` (декларируемые шаги сборки и упаковки `.tgz` / бинарных артефактов через `npm pack` / `pnpm pack` / custom scripts + контроль `packageOutputs` и `packageScratch`).
- **Что попутно проверяем и улучшаем в ядре `codkit`:**
  1. Проверка работы `codkit load / save / verify / ci / package / publish / cycle` на реальном npm-пакете / гибридной монорепе (включая симлинки, `.gitattributes`, не-TS файлы, удаление файлов через `delta/removed`, текстовые патчи на `README.md` / `LICENSE` / Rust / JS).
  2. Проверка и (при необходимости) расширение `codkit license` / `PROP-019` для режима «лицензия патч-сета ≠ лицензия рабочего дерева форка» (`UPL-1.0` для патч-сета + `MIT` с добавленным copyright-держателем для форка).
  3. Проверка `codkit publish` в связке с hub-and-spoke синхронизацией двух remote-целей (GitHub + GitVerse).

### 3.2 Структура `/fast/git/sbt/runpm-patch` (`vibevm` + `vibesdd` + `codkit`)

Патч-сет `/fast/git/sbt/runpm-patch` строится как полноценный проект `vibevm` с процессом `vibesdd` (по образцу `/data/git/vibevm/vibe.toml`, очищенному от bootstrap-частей самого `vibevm`):

- **`vibe.toml`:**
  - `process = "vibesdd"`, `name = "runpm-patch"`, `group = "org.vibevm.tools"` (или `org.vibevm.runpm`), `spec_format = "xml"`, `authors = ["Oleg Chirukhin <oleg@vibevm.org>"]`;
  - `[requires.packages]`:
    - `flow:org.vibevm.world/omnichannel`
    - `flow:org.vibevm.sdd/bounded = "=1.0.15"`
    - `flow:org.vibevm.sdd/vibesdd = "=1.0.15"`
    - `flow:org.vibevm.sdd/quickplan = "=1.0.15"` (`link = "static-transitive"`)
    - `org.vibevm.world/redbook` (`link = "static-transitive"`, `exclude = ["org.vibevm.world/wal", "org.vibevm.world/wal-specspaces"]`)
    - `stack:org.vibevm.ai-native/typescript-ai-native` (и `rust-ai-native`, если выбрана ветка `pnpm v12`)
  - Реестры `vibespecs` (GitHub) и `vibespecs-gitverse` (GitVerse); без `org.vibevm.doc/web` и внутренних `[[command]]`/`[[extension]]` самого `vibevm`.
- **Лицензирование:**
  - `/fast/git/sbt/runpm-patch/LICENSE.md` — полный текст **Universal Permissive License 1.0 (UPL-1.0)**, `Copyright (c) 2026 Oleg Chirukhin <oleg@vibevm.org>`.
  - В рабочем дереве `/fast/git/sbt/runpm` через дельту патч-сета: сохраняется оригинальная лицензия **MIT** (`LICENSE`, `pnpm/LICENSE`) с сохранением всех upstream copyright-строк и добавлением `Copyright (c) 2026 Oleg Chirukhin <oleg@vibevm.org>`.
- **Слои вмешательства в `runpm-patch/delta/` (принцип минимального вмешательства):**
  1. **Деполитизация (Removal / Patch):**
     - удаление бейджа и ссылок `Stand With Ukraine` из `README.md` и `pnpm/npm/pnpm/README.md` (и любых иных политических вхождений, выявленных полным аудитом Mode 1);
     - обработка пограничных файлов (`FUNDING.json`, блоки спонсоров, `CODE_OF_CONDUCT.md`) строго по решению владельца (D4).
  2. **Лицензирование форка (Patch):**
     - добавление `Copyright (c) 2026 Oleg Chirukhin <oleg@vibevm.org>` в `LICENSE` и `pnpm/LICENSE` (сохраняя MIT и upstream-авторов).
  3. **Брендинг `runpm` (Overlay / Patch — объём по решению D3):**
     - декларативные оверлеи на `pnpm/npm/pnpm/package.json` (имя пакета, описание, `repository`/`homepage`/`bugs`, `bin` согласно D3) + обновление метаданных поставки.
  4. **Автоматический Policy / Cleanliness Guard (`delta/own/`):**
     - собственный guard-тест, сканирующий **всё** дерево форка (тексты, исходники, README, манифесты, docs, скрипты, конфиги, и при наличии — SVG/ассеты) на:
       - **0 вхождений** слова Украина / Ukraine на любом языке и вариантах написания (`ukrain`, `украин`, `україн`, `standwithukraine`, `stand-with-ukraine`, `vshymanskyy`, `.pp.ua`, `🇺🇦` и др.);
       - отсутствие политических баннеров, политических призывов и запрещённых ссылок (с явным, минимальным и ревьюируемым allowlist для чисто технических омонимов вроде `.war` для Java WAR-архивов);
       - проверку наличия авторской строки `Oleg Chirukhin` в MIT-лицензии рабочего дерева и `UPL-1.0` в патч-сете.

### 3.3 Одновременная синхронизация 4 репозиториев (GitHub + GitVerse)

Используем проверенную в `vibevm` и `codkit` hub-and-spoke модель (`mirrors.json` + скрипт синхронизации):
- Единый скрипт `/fast/git/sbt/runpm-patch/scripts/sync-mirrors.mjs` (без внешних зависимостей, чистый Node.js >= 22, с unit-тестом на локальных bare-репозиториях — как `codkit/tools/test/mirror.test.mjs`).
- Конфигурация `mirrors.json` (коммитится в `runpm-patch`, **ноль секретов в файле**):
  - группа `patch` (`/fast/git/sbt/runpm-patch`):
    - `github`: `git@github.com:vibevm/runpm-patch.git`
    - `gitverse`: `https://gitverse.ru/vibevm/runpm-patch.git`
  - группа `fork` (`/fast/git/sbt/runpm`):
    - `github`: `git@github.com:vibevm/runpm.git`
    - `gitverse`: `https://gitverse.ru/vibevm/runpm.git`
- Режимы работы:
  - `node scripts/sync-mirrors.mjs --check` — read-only проверка рассинхронизации всех 4 remote-целей;
  - `node scripts/sync-mirrors.mjs` (или `--only patch|fork`) — fast-forward-only fan-out объявленных веток и тегов одновременно на GitHub и GitVerse, никогда не `--force`, fail-loud с отдельной диагностикой по каждому таргету.
  - Безопасная авторизация для HTTPS GitVerse — только через локальный git credential helper / env из `~/.vibe` во время запуска (секреты никогда не пишутся в URL, логи, `mirrors.json` или Git).

---

## 4. Process Neon Execution Roadmap

Работа идёт строго по стадиям **Process Neon** (`flow:org.vibevm.sdd/bounded@1.0.15`):

1. **Phase 0 (текущий шаг — Vision):**
   - Сформировать `VISION.md`, `audit/SCOPE.md`, `audit/DECISION-SHEET.md`.
   - Получить подтверждение направления и ответы владельца по развилкам `D1–D6`.
2. **Mode 1 — Audit & Contract Freeze:**
   - Глубокий read-only аудит выбранной ветки `pnpm` (полное сканирование всех файлов, ассетов, `.github`, `docs`, CLI-сообщений, сборки, упаковки и тестов) -> `audit/BASELINE.md`, `audit/TRIAGE.md`.
   - Аудит всех точек расширения в `/fast/git/sbt/codkit` для `@codkit/type-npm-package` и dual-licensing.
   - Фиксация всех решений владельца в `CONTRACT.md` и прохождение `architectural` gate (Product Freeze).
3. **Mode 2 — Decompose:**
   - Спецификация нового типа `@codkit/type-npm-package` (и обновлений `PROP-016` / `PROP-019` в `codkit`) и спецификации `runpm-patch` в формате `vibesdd`.
   - Декомпозиция на атомарные, проверяемые entries с чёткими границами записи и одной командой проверки на каждый entry -> `PLAN.md` + cold review (Gate F).
4. **Mode 3 — Bounded Implementation & Verification:**
   - Волна 1: реализация и верификация улучшений `codkit` (`@codkit/type-npm-package`, additive MIT licensing support, тесты, все 9 ворот `codkit`).
   - Волна 2: инициализация `/fast/git/sbt/runpm-patch` (`vibe.toml` + `vibe install` + `LICENSE.md` UPL-1.0 + `codkit.json` + дельты деполитизации, MIT+author и брендинга + policy guard тест) и материализация `/fast/git/sbt/runpm` через `codkit load` / `verify` / `ci` / `package`.
   - Волна 3: скрипт синхронизации 4 репозиториев (`sync-mirrors.mjs` + offline bare-repo тест) и финальная end-to-end приёмка (`codkit verify`, `codkit ci`, `codkit package`, проверка `runpm --version` / smoke install, `--check` по зеркалам).

---

## 5. Open Decisions Required Before Mode 2

Все открытые развилки собраны в одном раунде в [DECISION-SHEET.md](audit/DECISION-SHEET.md) (`D1`–`D6`). Ни один продуктовый код в `/fast/git/sbt/codkit` и `/fast/git/sbt/runpm` не меняется до закрытия Phase 0 / Mode 1.
