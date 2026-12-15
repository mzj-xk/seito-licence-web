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
- Routes are declared in `src/router/index.ts`: every route is lazy-loaded, has a unique `name`, and sets `meta.title` (used by the `afterEach` hook). Unknown paths fall through to `not-found`.
- Shared state goes in `src/stores/` as Pinia setup stores; component-local state stays in the component.
- Internationalisation is mandatory in three languages: `zh-CN`, `zh-TW` (default) and `en`. Messages live in `src/i18n/messages/`, typed by `MessageSchema` from `zh-CN.ts` so a missing key fails `vue-tsc`. Use `const { t } = useI18n()` and never hardcode user-facing text; switch languages only through `setLocale()` (it persists to `localStorage` and updates `<html lang>`).
- HTTP access must go through `src/api/` (a single axios instance plus one module per domain). Components never import axios directly. The backend returns `{ code, message, data, traceId, timestamp }` with `code === 200000` on success — unwrap that in the interceptor and surface failures as a typed error.
- Environment variables are `VITE_`-prefixed and non-secret only; `VITE_API_BASE_URL` is documented in `.env.example`.
- Repo conventions live in `.devin/skills/vue3-frontend/SKILL.md` (SFC rules, Pinia, routing, request layer, styles, testing, security).
- Commands: `npm run dev`, `npm run build` (includes type-check), `npm run type-check`, `npm run lint`, `npm run format`, `npm run test:unit`. Before handing off a change, `npm run lint`, `npm run type-check` and `npm run test:unit` must pass.
- The backend lives in the sibling repo `../seito-licence-server` (NestJS 12, `/api` prefix, Socket.IO namespace `/ws`).
- This project ships no third-party telemetry or analytics: do not add instrumentation that reports to an external service without asking the user first.
