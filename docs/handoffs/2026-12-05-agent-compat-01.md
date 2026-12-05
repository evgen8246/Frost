# Передача настройки кросс-агентной совместимости Frost

5 декабря 2026 г. · ветка `antigravity/agent-compatibility` · база `d085d16` · исполнитель — Antigravity (Gemini 4 Hydrogen). Статус — локальные правки проверены и зафиксированы, ожидается согласование владельца на публикацию ветки и PR.

## Наблюдение и сравнение до/после

- **Навык `graphify` и `AGENTS.md`:** до правки `.agents/skills/graphify/skill.md` имел имя в нижнем регистре, а `AGENTS.md` ссылался на `graphify extract . --code-only` (у установленного `graphify.exe` подкоманда `extract` отсутствует, работает `graphify update .`). После: переименован в `SKILL.md`, в `AGENTS.md` указан `graphify update .`.
- **Конфликт ролей `agents/*.md`:** до правки в `agents/` оставались устаревшие файлы (`planner.md`, `backend.md`, `frontend.md` и др.), прямо запрещённые `AGENTS.md`. После: устаревшие файлы удалены, лишняя оговорка убрана из `AGENTS.md`.
- **Внешние навыки и адаптер Antigravity:** до правки `AGENTS.md` требовал `computer-use` (привязан к внешним оркестраторам вроде `orca` или `pyautogui` при наличии детерминированных `tests/integration/`) и отсутствовал адаптер `GEMINI.md` (по аналогии с `CLAUDE.md`/`QWEN.md`). После: добавлен 1-строчный `GEMINI.md`, в `AGENTS.md` оставлены опциональные кросс-агентные `ponytail` и `ponytail-review` с опорой на `tests/integration/` для GUI; сами `ponytail` и `ponytail-review` установлены глобально на ПК пользователя в `~\.agents\skills\` (`npx skills add dietrichgebert/ponytail --skill ponytail ponytail-review -g -y`).
- **Опыт разработки:** в `docs/experience/README.md` добавлены две проверенные записи по итогам [Issue #6](https://github.com/evgen8246/Frost/issues/6) (PS 5.1 `Start-Process` handle/array и одноразовый `UserDataFolder` WebDriver для `localStorage`).

## Изменённые файлы

- `GEMINI.md` — 1-строчная ссылка на `AGENTS.md` (по аналогии с `CLAUDE.md` и `QWEN.md`).
- `AGENTS.md` — исправлена команда `graphify update .`, убраны ссылки на `agents/` и `computer-use`, уточнено использование `ponytail`/`ponytail-review`.
- `.agents/skills/graphify/SKILL.md` — переименование из `skill.md` по стандарту Agent Skills.
- `agents/{architect,backend,frontend,orchestrator,planner,qa}.md` — удалены устаревшие конфликтующие описания ролей.
- `docs/experience/README.md` — добавлены два подтверждённых приёма из работы над Issue #6.

## Проверки и откат

- Среда: Windows 11 x64 (сборка 26300), Node v24.22.0, `graphify.exe` (`uv`), Git 2.56.0.
- Проверки: `node --test tests/harness/handoff.test.mjs` (1/1 PASS), проверка всех относительных Markdown-ссылок в изменённых файлах (PASS), `git diff --cached --check` (PASS), `graphify query "Settings" --budget 300` (PASS). Код приложения (`src/`, `src-tauri/`) не менялся.
- Откат: создать ветку от актуального `main` и выполнить `git revert <SHA>` для коммита этой ветки.
- Следующий шаг: согласовать с владельцем `git push origin antigravity/agent-compatibility`, создать Issue/PR и проверить `tools/check-handoff.mjs` после публикации.
