# Decision Sheet — `runpm-fork-2026-12` (Round 1)

Все независимые развилки сгруппированы в один раунд. Для каждой указаны наблюдаемые факты, варианты, последствия и рекомендация (`advice`). После фиксации выборов владельца решения переносятся в `CONTRACT.md` (Mode 1 Product Freeze).

---

## D1. Базовая ветка (upstream pin) `pnpm`

**Факт (`observed`):** `pnpm` в `main` (`v12.29.0`, commit `cff245c75d3edaa1f49a7bf036d6289e9848f7c9`) переписан на **Rust** (движок `pacquet` + npm wrapper `pnpm/npm/pnpm`), и именно ветку `12.x` уже использует `vcode` (`VS Code 1.149.0`). Ветки `v11.29.1` и `v10.34.10` — предыдущие релизные линии на TypeScript.

- **D1-A (`advice` — рекомендуем): `pnpm v12.29.0` (Rust + npm wrapper).**
  - *Плюсы:* актуальная главная ветка `pnpm`, совместима с lockfile и `VCode 1.149.0`, сразу проверяет `codkit` на современном сложном npm-пакете с нативной Rust-сборкой.
  - *Последствия:* для полной сборки бинарника нужен Rust toolchain (`cargo`, на этой машине есть); в `runpm-patch/vibe.toml` подключаем оба стека (`typescript-ai-native` + `rust-ai-native`).
- **D1-B: `pnpm v10.34.10` (или `v11.29.1`, чистый TypeScript).**
  - *Плюсы:* чистый Node/TypeScript без `cargo`, быстрее цикл сборки/тестов.
  - *Последствия:* форк на уходящей ветке; при переходе на `v12` потребуется крупная миграция патч-сета.

---

## D2. Как улучшать `codkit` под произвольные npm-пакеты

**Факт (`observed`):** `type-generic` по спеке `PROP-016#TYPE-GENERIC` не имеет `licensing`, `package`, `upgrade-advisory` и YAML-оверлеев (`config-overlay` только по JSON).

- **D2-A (`advice` — рекомендуем): Новый официальный тип `@codkit/type-npm-package` (`type: "npm-package"`).**
  - *Плюсы:* чистая, переиспользуемая модель для любого npm-пакета и монорепы (single-package / workspace, `npm|pnpm|yarn`, optional native/cargo build, JSON+YAML overlays, `package` с `.tgz`/бинарными артефактами, `licensing`, `upgrade-advisory`); `type-generic` остаётся строгим минимальным контрактом.
  - *Последствия:* нужно зарегистрировать 5-й официальный тип в `codkit` (`packages/type-npm-package`, `type-registry.json`, спеки `modules/npm-package/*`).
- **D2-B: Расширить `@codkit/type-generic` опциональными секциями `licensing` / `package` / `yaml`.**
  - *Плюсы:* меньше нового кода и пакетов в `codkit`.
  - *Последствия:* размывает чистую границу `PROP-016#TYPE-GENERIC` и смешивает npm-экосистему с «произвольным git-репозиторием».

---

## D3. Объём брендинга `runpm` и совместимость CLI / lockfile

**Факт (`observed`):** `pnpm/npm/pnpm/package.json` экспортирует `bin: { pnpm, pn, pnpx, pnx }`, а проекты экосистемы ожидают `pnpm-lock.yaml` и `pnpm-workspace.yaml`.

- **D3-A (`advice` — рекомендуем): Drop-in замена с брендом `runpm`.**
  - Имя npm-пакета: `runpm` (или `@vibevm/runpm` — уточнить ниже), бинарник CLI: `runpm` (плюс короткие `runpx` и опционально совместимый shim `pnpm`? — уточните, нужен ли shim `pnpm`).
  - Форматы файлов проекта (`pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.npmrc`, `packageManager`) остаются **100% совместимыми с `pnpm`**, чтобы `runpm` сразу работал в любом существующем репозитории (включая VCode).
- **D3-B: Полный ренейминг (включая `runpm-lock.yaml` / `runpm-workspace.yaml`).**
  - *Последствия:* ломает drop-in совместимость со всеми проектами и раздувает размер патчей при каждом апгрейде upstream.
- **D3-C: Минимальный форк (только очистка от политики + лицензия + метаданные `runpm` в `package.json`/README, без трогания CLI-имён внутри Rust).**
  - *Плюсы:* минимальный diff, тривиальные апгрейды.
  - *Последствия:* бинарник внутри Rust по-прежнему представляется как `pnpm` в `--help`/сообщениях.

---

## D4. Политика очистки пограничных поверхностей (помимо безусловного удаления Украины/политики)

**Факт (`observed` в `v12.29.0`):** `Stand With Ukraine` найден в `README.md:34` и `pnpm/npm/pnpm/README.md:33` — это удаляется **безусловно** + закрывается guard-тестом на 0 вхождений на всех языках. Требуют решения пограничные элементы:

1. **Спонсоры и фандинг (`FUNDING.json`, `OpenCollective` бейджи, секция `Platinum/Gold/Silver Sponsors` в `README.md` и `pnpm/npm/pnpm/README.md`, `funding` в `pnpm/npm/get-pnpm/package.json`, `X Follow`):**
   - **D4.1-A (`advice` — рекомендуем):** вырезать все внешние баннеры спонсоров, `FUNDING.json`, OpenCollective и X/Twitter-бейджи из форка `runpm` (чистый корпоративный README без сторонней рекламы и сбора средств).
   - **D4.1-B:** оставить спонсоров/funding upstream, убрать только политический бейдж.
2. **`CODE_OF_CONDUCT.md`:**
   - **D4.2-A (`advice` — рекомендуем):** заменить на краткий нейтральный корпоративный/технический `CODE_OF_CONDUCT.md` (или удалить, если не нужен), чтобы убрать любые упоминания политической/идеологической повестки из корня форка.
   - **D4.2-B:** оставить стандартный Contributor Covenant upstream без изменений.
3. **`pnpr/` (альфа-сервер реестра в той же монорепе `pnpm v12`):**
   - **D4.3-A (`advice` — рекомендуем):** оставить в исходном дереве нетронутым (проверив guard-тестом на отсутствие политики), но не включать в артефакты поставки `runpm`.
   - **D4.3-B:** вырезать `pnpr/` целиком через `delta/removed`.

---

## D5. Лицензионный режим в `codkit` (UPL-1.0 на патч-сете + MIT с добавлением `Oleg Chirukhin` в форке)

**Факт (`observed`):** `PROP-019` в `codkit` сейчас поддерживает замену лицензии дерева на организационную (`LICENSE.md` + перенос upstream в `licenses/`), но не имеет встроенного режима «сохранить upstream MIT и добавить copyright-строку автора форка».

- **D5-A (`advice` — рекомендуем):** Добавить в `codkit` (`PROP-019` / `@codkit/type-npm-package`) штатный режим **`upstream-preserving` (additive copyright)**:
  - патч-сет декларирует собственную лицензию (`UPL-1.0`, `Oleg Chirukhin <oleg@vibevm.org>`);
  - дерево форка сохраняет `MIT` и все upstream copyright-строки, а `codkit` верифицирует (и умеет проверять guard-тестом) наличие строки `Copyright (c) 2026 Oleg Chirukhin <oleg@vibevm.org>` в `LICENSE` (и `pnpm/LICENSE`).
- **D5-B:** Не расширять `PROP-019`, сделать добавление строки в `LICENSE` обычным `.ckpatch` внутри `runpm-patch` + проверкой в собственном guard-тесте.

---

## D6. Синхронизация 4 репозиториев (`github` + `gitverse`)

**Факт (`observed`):** Пользователь указал:
- `git@github.com:vibevm/runpm.git` и `git@github.com:vibevm/runpm-patch.git` (SSH)
- `https://gitverse.ru/vibevm/runpm.git` и `https://gitverse.ru/vibevm/runpm-patch.git` (HTTPS)

- **D6-A (`advice` — рекомендуем):** Один общий скрипт `/fast/git/sbt/runpm-patch/scripts/sync-mirrors.mjs` + `mirrors.json` (по проверенной hub-and-spoke модели из `codkit/tools/lib/mirror.mjs`, `--check` / push ff-only / fail-loud / без `--force`, поддержка `--only patch|fork` и обоих разом). Для HTTPS GitVerse авторизация берётся в рантайме из `~/.vibe` / credential helper без записи токенов в `mirrors.json`, `.git/config` или логи.
- **D6-B:** Переключить GitVerse на SSH (`git@gitverse.ru:vibevm/runpm*.git`), как в `/data/git/vibevm/mirrors.toml`, чтобы оба хоста работали единообразно через SSH-агент.
