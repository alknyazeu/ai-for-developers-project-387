# AGENTS.md

Сервис бронирования звонков (см. README.md): Spring Boot бекенд, React + Vite фронтенд, контракт API на TypeSpec.

## Команды

Все инструменты и задачи описаны в `mise.toml`, версии зафиксированы в `mise.lock`. Если mise не активирован в shell, запускайте команды через `mise exec --`.

- `mise install && mise run setup`: инструменты, затем npm-зависимости и git-хуки
- `mise run check`: все проверки, кроме Docker-образа (lint, typecheck, test). Эту же команду запускает CI
- `mise run dev`: бекенд (:8080) и фронтенд (:5173) как фоновые демоны. Управление: `mise daemons status|stop|logs`
- `mise run build`: один `calendar.jar` с бекендом и фронтендом в `backend/build/libs/`
- `mise run docker:check`: проверить Docker-образ, нужен запущенный Docker. В `check` не входит: запускайте после правки `Dockerfile`, `.dockerignore` или сборки
- `mise run gen`: перегенерировать OpenAPI и клиент после правки `api/main.tsp`
- `mise run format`: автоисправление форматирования (Spotless, oxfmt)
- Один тест бекенда: `cd backend && ./gradlew test --tests 'io.hexlet.calendar.CalendarApplicationTests.pingRespondsOk'`
- `mise run test:e2e`: собрать jar и запустить только браузерные сценарии. Отчёт об упавших: `cd e2e && npx playwright show-report`
- Тесты фронтенда (Vitest + Testing Library): `cd frontend && npx vitest run src/App.test.tsx -t 'renders the home page'`

## Устройство

- `api/main.tsp` — единственный источник правды для API. `mise run gen` строит OpenAPI-спецификацию в `api/generated/` и TS-клиент в `frontend/src/api/generated/`
- Бекенд: Gradle-задача `openApiGenerate` генерирует из этой спецификации интерфейсы `io.hexlet.calendar.api.*Api` и модели в `build/generated/`. Контроллеры в `io.hexlet.calendar.controller` реализуют эти интерфейсы
- Фронтенд: Mantine, React Router (`/`, `/booking`, `/booking/:eventTypeId`, `/owner`, 404), см. `docs/adr/`, страницы в `src/pages/`; dev-сервер Vite проксирует `/api` на бекенд (`BACKEND_URL`, по умолчанию `http://localhost:8080`)
- Ошибки API: `application/problem+json`, клиент ветвится только по полю `code`. Все ответы собирает `ApiErrors`, тексты проверок лежат в `messages.properties`; простые проверки с теми же текстами повторяет форма во фронтенде
- `Bookings` — единственное место, где решается, свободно ли время: проверки и вставка записи идут под одной блокировкой. `BookingWindow` знает, когда слоты могут начинаться, но не знает о записях
- Шаги страницы записи после выбора слота (данные гостя, подтверждение) живут в `history.state` вкладки, адреса у них нет, см. `useBookingSteps.ts`
- Текущее время бекенд берёт только из бина `Clock`. Настройки владельца (`OwnerSettings`) читаются из переменных окружения, список в README.md
- Время во фронтенде не пересчитывается: сервер отдаёт его в часовом поясе владельца, `ownerTime.ts` только вырезает и форматирует (ADR-0006)
- API-тесты наследуют `ApiTest`: всё приложение на случайном порту, перед каждым тестом данные очищаются, время задаёт `clock.moveTo(...)`. Новое хранилище нужно добавить в эту очистку
- Тесты фронтенда рендерят всё приложение через `renderApp(path)` (или `renderInTab(path)`, если нужны история браузера и перезагрузка), ответы сервера подменяет MSW (`src/test/`). Запрос без описанного ответа завершается ошибкой
- В jar фронтенд раздаёт `FrontendServing`; какие адреса получают `index.html`, а какие 404, решает ADR-0004. Тесты раздачи берут заглушку из `src/test/resources/static/`
- Браузерные сценарии (Playwright, пакет `e2e/`): границы в ADR-0005. Сервер один на прогон, поэтому у каждого сценария свои id **Типов встреч**. Часы настоящие, поэтому **Слот** берётся через `firstSlotFromTomorrow`
- Данные хранятся только в памяти процесса, БД нет
- `.github/workflows/opencode.yml` запускает агента OpenCode по команде `/oc` или `/opencode` от владельца репозитория, см. «Агент в GitHub» в README.md. На его раннере уже есть mise, инструменты и зависимости: генерация и тесты работают как локально. Хук `pre-push` там отключён, поэтому перед последним push запустите `mise run check` сами
- `.github/workflows/opencode-triage.yml` разбирает новые issue владельца: один комментарий и метка `needs-info` или `needs-triage`. Issue с меткой `ready-for-agent` или `ready-for-human` пропускает, поэтому готовые тикеты создавайте сразу с меткой: `gh issue create --label ready-for-agent`
- `.github/workflows/opencode-review.yml` проверяет PR владельца по критериям из `REVIEW.md`. `.github/workflows/pr-version.yml` прогоняет браузерные сценарии на точном последнем коммите PR и сохраняет артефакт с его SHA
- `.github/workflows/opencode-audit.yml` каждый день проверяет работающее приложение через Lighthouse. Сводку строит `audit/summary.jq`, прежние находки ищет `audit/known.sh`, учебные данные лежат в `audit/training-report.json`. Маркеры `<!-- audit-finding: ... -->` и `<!-- audit-result: ... -->` в issue защищают от дублей, не удаляйте их

## Правила

- Сгенерированный код (`api/generated/`, `frontend/src/api/generated/`, `backend/build/generated/`) не правится вручную и не коммитится. Меняется `main.tsp`, затем `mise run gen`
- Клиент генерируется в `api/`, а не во `frontend/`: генератору нужен TypeScript 6, а фронтенд на TypeScript 7
- Бекенд компилируется с Error Prone + NullAway и `-Werror`: предупреждения ломают сборку
- Коммиты по [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`, `ci:`, `build:`. Проверяется хуком `commit-msg` (hk) и в CI
- Коммит реализации ссылается на тикет, который он закрывает: номер в заголовке, например `feat: запись на свободный слот (#N)`. Тикеты первого проекта указываются полной ссылкой, например https://github.com/alknyazeu/ai-for-developers-project-386/issues/25: номера `#N` здесь относятся к этому репозиторию
- Заголовок PR тоже в формате Conventional Commits и с номером тикета: PR сливаются через squash, заголовок становится коммитом и строкой changelog
- Описание PR заполняется по `.github/pull_request_template.md`: ссылки на issue, спецификацию, тикеты и согласование обязательны. Перед PR проверьте diff по `REVIEW.md`
- Версию, `CHANGELOG.md` и `.release-please-manifest.json` ведёт release-please, вручную их не менять. Релизный PR сливает только человек
- Не менять `.github/workflows/hexlet-check.yml`: его генерирует Хекслет

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues (`alknyazeu/ai-for-developers-project-387`) via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
