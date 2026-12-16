# AGENTS.md

## Vue 3 + TypeScript (Vite)

This project is a Vue 3 single-page app built with Vite. The framework and tooling versions are newer than what you may know by default — check `package.json` before assuming an API exists:

- Vue 3.5 with `<script setup lang="ts">` only (no Options API).
- Vite 8, TypeScript 6 (`strict`, `noUncheckedIndexedAccess`), type checking through `vue-tsc --build`.
- Pinia 4 setup stores, Vue Router 5 (lazy routes).
- Vitest 5 + `@vue/test-utils` 2 with jsdom; tests are `*.spec.ts` next to the code or under `__tests__/`.
- Linting is two-stage: `oxlint . --fix` then `eslint . --fix`; formatting is Prettier.

When a task says how to test, follow it. When it says nothing, cover the behaviour you change with focused component tests rather than adding broad e2e suites.

## This project

- `src/App.vue` only renders `<RouterView />`; pages live in `src/views/`, reusable components in `src/components/<domain>/`.
- Routes are declared in `src/router/index.ts`: every route is lazy-loaded, has a unique `name`, and sets `meta.titleKey` (an i18n key, resolved into `document.title` by the `afterEach` hook and re-applied when the locale changes). Unknown paths fall through to `not-found`. Do not put literal titles in `meta`.
- vue-router 5 declares `RouteMeta` in an internal chunk, so `declare module 'vue-router'` augmentation does **not** merge (it did in v4). Add meta fields in `src/types/route-meta.ts` and read them through the typed accessor.
- Shared state goes in `src/stores/` as Pinia setup stores; component-local state stays in the component.
- Internationalisation is mandatory in three languages: `zh-CN`, `zh-TW` (default) and `en`. Messages live in `src/i18n/messages/`, typed by `MessageSchema` from `zh-CN.ts` so a missing key fails `vue-tsc`. Use `const { t } = useI18n()` and never hardcode user-facing text; switch languages only through `setLocale()` (it persists to `localStorage` and updates `<html lang>`). ESLint enforces this with `@intlify/vue-i18n/no-raw-text`: raw template text and hardcoded `title` / `placeholder` / `aria-label` / `alt` fail `npm run lint`. Do not silence it with `eslint-disable` — add the three translations instead.
- HTTP access must go through `src/api/` (a single axios instance plus one module per domain). Components never import axios directly. The backend returns `{ code, message, data, traceId, timestamp }` with `code === 200000` on success — `src/api/http.ts` unwraps it and throws `ApiError(code, message, traceId)`; stores keep only the numeric code, and views render localised copy instead of the backend message.
- Job state lives in `src/stores/jobs.ts` (Pinia setup store): `load()` for `GET /jobs/today`, `create()` for `POST /jobs`, `changeStatus()` for `PATCH /jobs/{jobId}/status`, `applyEvent()` for realtime. `job.deleted` removes locally; `created` / `updated` / `reassigned` refetch the list (events are not persisted, so a refetch is the source of truth). `changeStatus()` keeps `OPEN` jobs in the list and removes the rest, since the list only shows open jobs.
- Parts (PRD §4.4): `src/stores/parts.ts` holds the list plus the filter state (`keyword`, `modelCode`, `sort`); `PartListView` debounces filter changes (300ms) and defaults to `sort=min_stock_desc`, which the `el-table` header maps from `sort-change` (`code` ascending / `minStock` descending — the only two the backend supports, so each column renders a single caret). `PartFormView` handles both create (`/parts/new`) and edit (`/parts/:code/edit`), where the code field is read-only. Image upload goes through `uploadsApi.upload()` → `POST /uploads`, and only the returned URL is stored.
- Forms (`JobCreateView`, `PartFormView`, `JobDetailView` edit mode) use `el-form` + `el-form-item` with a computed `rules` object whose messages come from the `validation.*` i18n keys; submit calls `formRef.validate()` before hitting the API. `el-select` keeps Element Plus' default teleporting, so its listbox lives in `document.body` — component tests locate it through the select input's `aria-controls` instead of `wrapper.find`.
- `vitest.config.ts` inlines `element-plus` (`test.server.deps.inline`). Externalized, Node resolves its `async-validator` import to the CJS build, the default export interops to a non-constructor, and `el-form` rules silently pass in tests.
- UI is Element Plus end to end: `el-tabs` for page tabs (panes stay in the DOM; inactive ones are marked `aria-hidden` + `display:none`, so tests assert `aria-hidden` rather than existence), `el-segmented` for two-way switches, `el-dropdown` for the job actions menu, `el-descriptions` for detail field grids, `el-table` for tabular data, `el-alert` / `el-empty` / `el-result` / `el-tag` for feedback, status and metadata, and `el-button tag="router-link"` for anything that looks like a button but navigates. Two deliberate exceptions: the header nav pills (`App.vue`) and the job category filter chips (`JobListView`), which carry per-category colours and live counts and must wrap on narrow viewports — `el-segmented` does neither.
- Backend asset paths are relative (`/static/...`, `/uploads/...`); always pass them through `assetUrl()` (`src/utils/asset.ts`) before binding to `src`, because the dev frontend (5173) and backend (3000) are different origins. Part icons render at 72px in the list and 96px in the form so the part type is recognisable.
- Money is rendered with `Intl.NumberFormat(locale, { style: 'currency', currency })` — never hand-format prices. Destructive actions (delete, status change) always go through `ConfirmDialog` (`src/components/ConfirmDialog.vue`) and its `confirm-*` test ids.
- Realtime: `src/api/realtime.ts` wraps `socket.io-client` against `VITE_WS_URL` (namespace `/ws`). Events are CloudEvents 1.0 with structured `data` only — never expect display text in the payload; compose copy from `type` + `data.jobNo`. The list page connects on mount and disconnects on unmount; reconnects refetch.
- Environment variables are `VITE_`-prefixed and non-secret only; `VITE_API_BASE_URL` is documented in `.env.example`.
- Repo conventions live in `.devin/skills/vue3-frontend/SKILL.md` (SFC rules, Pinia, routing, request layer, styles, testing, security).
- Commands: `npm run dev`, `npm run build` (includes type-check), `npm run type-check`, `npm run lint`, `npm run format`, `npm run test:unit`. Before handing off a change, `npm run lint`, `npm run type-check` and `npm run test:unit` must pass.
- The backend lives in the sibling repo `../seito-licence-server` (NestJS 12, `/api` prefix, Socket.IO namespace `/ws`).
- This project ships no third-party telemetry or analytics: do not add instrumentation that reports to an external service without asking the user first.
