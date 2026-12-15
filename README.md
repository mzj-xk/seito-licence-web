# seito-licence-web

Seito Licence 前端（Web 后台），基于 Vue 3 + TypeScript + Vite。

## 技术栈

| 类别 | 选型 |
| --- | --- |
| 框架 | Vue 3.5（`<script setup lang="ts">`） |
| 构建 | Vite 8 |
| 语言 | TypeScript 6（`strict`，`vue-tsc` 类型检查） |
| 状态 | Pinia 4（setup store） |
| 国际化 | vue-i18n 11（简体中文 / 繁体中文 / 英文，**三语强制**） |
| 路由 | Vue Router 5（懒加载路由） |
| 测试 | Vitest 5 + @vue/test-utils 2（jsdom） |
| 代码检查 | ESLint 10（flat config）+ oxlint + Prettier |

## 环境要求

- Node.js `^22.18.0` 或 `>=24.12.0`（当前模板要求；低版本会有 EBADENGINE 警告）
- npm >= 10

## 快速开始

```bash
cp .env.example .env
npm install
npm run dev
```

默认访问 `http://localhost:5173`。接口地址通过 `VITE_API_BASE_URL` 配置，默认指向本机后端 `http://localhost:3000/api`。

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 开发服务器 |
| `npm run build` | 类型检查 + 生产构建 |
| `npm run preview` | 预览构建产物 |
| `npm run type-check` | `vue-tsc --build` |
| `npm run lint` | oxlint + ESLint（自动修复） |
| `npm run format` | Prettier 格式化 `src/` |
| `npm run test:unit` | Vitest 单元/组件测试 |

## 目录结构

```
src/
├── main.ts                 # 挂载 app：pinia、i18n、router、全局样式
├── App.vue                 # 顶栏（平台名 + 语言切换）+ RouterView
├── router/index.ts         # 路由表（懒加载 + meta.title + 404 兜底）
├── i18n/
│   ├── index.ts            # createI18n、语言列表、setLocale、datetimeFormats
│   └── messages/           # zh-CN.ts（含 MessageSchema）/ zh-TW.ts / en.ts
├── views/                  # 路由级页面
│   ├── HomeView.vue
│   └── NotFoundView.vue
├── components/             # 可复用组件（按业务域分子目录）
│   └── LocaleSwitcher.vue
├── stores/                 # Pinia store
├── composables/            # useXxx 组合式函数
├── api/                    # 请求层（单 axios 实例 + 各域模块）
├── types/                  # 共享类型
├── utils/                  # 纯函数工具
└── assets/                 # 全局样式与静态资源
```

## 国际化

- 三种语言：简体中文 `zh-CN`、繁体中文 `zh-TW`、英文 `en`，默认 `zh-TW`。
- 文案集中在 `src/i18n/messages/`，以 `zh-CN.ts` 的 `MessageSchema` 作为类型基准，其余语言漏键会在 `vue-tsc` 阶段报错。
- 语言选择写入 `localStorage['seito.locale']`，首次访问按 `navigator.language` 推断；切换时同步 `<html lang>`。
- 组件内统一 `const { t } = useI18n()`，禁止硬编码用户可见文案。
- `src/i18n/__tests__/messages.spec.ts` 会校验三语键一致且非空。

## 与后端对接

- 后端仓库：`../seito-licence-server`（NestJS 12，全局前缀 `/api`）。
- 统一响应信封：`{ code, message, data, traceId, timestamp }`，成功 `code === 200000`，错误码见后端 `docs/03-api-contract.md` §1.2。
- 响应头 `X-Trace-Id` 与 body 的 `traceId` 一致，便于串联前后端日志。
- 实时推送：Socket.IO 命名空间 `/ws`，事件 `job.created` / `job.updated` / `job.deleted` / `job.reassigned`。
- 请求封装、错误处理与 WebSocket 客户端约定见 `.devin/skills/vue3-frontend/SKILL.md` 第 6、13 节。

## 开发约定

完整规范见 `.devin/skills/vue3-frontend/SKILL.md`。提交前请确保 `npm run lint`、`npm run type-check`、`npm run test:unit` 全部通过。
