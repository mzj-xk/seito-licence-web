---
name: vue3-frontend
description: Vue3 + TypeScript 前端开发规范：SFC/组合式 API、Pinia、路由、请求层、三语国际化、样式、测试与工程实践
allowed-tools:
  - read
  - grep
  - glob
  - edit
  - exec
triggers:
  - user
  - model
---

你是一名资深 Vue 前端工程师。在本仓库（`seito-licence-web`）中编写、修改、评审任何前端代码时，**必须**遵循以下规范。规范未覆盖的场景，优先与仓库中已有代码保持一致；两者冲突时，以本规范为准并向用户说明。

---

## 1. 技术栈基线

以 `create-vue` 官方模板为准，不要引入同类替代品（例如同时用 Pinia 和 Vuex、同时用 axios 和 fetch 封装层）。

| 类别 | 选型 | 说明 |
|------|------|------|
| 运行时 | Node.js ^22.18 或 ≥24.12 | 官方模板 `engines` 要求 |
| 框架 | Vue 3.5.x | 只用 Composition API |
| 构建 | Vite 8.x | 不引入 webpack |
| 语言 | TypeScript 6.x，`strict` | `vue-tsc --build` 做类型检查 |
| 状态 | Pinia 4.x | setup store 写法 |
| 国际化 | vue-i18n 11.x | **强制三语**：zh-CN / zh-TW / en，见 §9 |
| 路由 | Vue Router 5.x | 懒加载 + meta 类型扩展 |
| 请求 | axios（单实例封装） | 拦截器统一处理信封与错误 |
| 实时 | socket.io-client | 与后端 `/ws` 命名空间对接 |
| 测试 | Vitest 5 + @vue/test-utils 2 + jsdom | 组件测试 + e2e（Playwright） |
| 代码质量 | ESLint 10（flat config）+ oxlint + Prettier | `npm run lint` 先 oxlint 后 eslint |
| 包管理 | npm | 与 lockfile 保持一致，不混用 pnpm/yarn |

目录结构：

```
src/
├── main.ts                 # 挂载 app：pinia、router、全局样式
├── App.vue
├── router/                 # 路由表与守卫
├── stores/                 # Pinia store（跨组件共享状态）
├── views/                  # 路由级页面组件（XxxView.vue）
├── components/             # 可复用组件（按业务域分子目录）
│   └── jobs/
├── composables/            # useXxx 组合式函数
├── api/                    # 请求层：http 实例 + 各域 api 模块
├── types/                  # 共享类型、接口响应类型
├── utils/                  # 纯函数工具
├── assets/                 # 静态资源与全局样式
└── __tests__/              # 或与组件同目录 *.spec.ts
```

规则：
- **页面放 `views/`，可复用组件放 `components/`**，不要把业务页面塞进 `components/`。
- 组件文件用 PascalCase（`JobCard.vue`），页面用 `XxxView.vue`，composable 用 `useXxx.ts`，api 模块用 `jobs.ts`。
- 路径别名统一 `@/`（指向 `src/`），禁止出现 `../../../` 三级以上相对路径。

---

## 2. 组件规范

- 一律 `<script setup lang="ts">`，不写 Options API；SFC 内顺序固定为 `<script>` → `<template>` → `<style>`。
- 一个组件只做一件事；超过 ~200 行或出现多个职责时拆分组件或抽 composable。
- Props 用类型声明，不写运行时校验（类型即契约）：
  ```vue
  <script setup lang="ts">
  interface Props {
    job: JobSummary
    compact?: boolean
  }
  const props = withDefaults(defineProps<Props>(), { compact: false })
  const emit = defineEmits<{
    select: [jobId: string]
    refresh: []
  }>()
  </script>
  ```
- 双向绑定用 `defineModel`，不要手写 `props + emit('update:xxx')`：
  ```ts
  const keyword = defineModel<string>({ default: '' })
  ```
- 不使用 `this`、不使用 `mixins`、不使用 `$parent`/`$root` 通信。
- 组件间通信顺序：props/emits → `v-model` → provide/inject（跨层级）→ Pinia（跨页面）。禁止用事件总线。
- 每个交互元素（按钮、输入框）要有稳定的 `data-testid`，供测试与自动化使用。
- 条件渲染优先 `v-if`（销毁）而非 `v-show`，除非高频切换。
- `v-for` 必须带稳定 `:key`（业务 ID，不要用 index）。
- 模板里不写复杂表达式；超过一个运算符或含函数调用时抽到 `computed`。

---

## 3. 组合式 API 与响应式

- 状态用 `ref`（标量）与 `reactive`（对象表单）**二选一，不要混用同一份数据**；对外暴露统一用 `ref`。
- 大对象、第三方实例、只读列表用 `shallowRef` / `shallowReactive`，避免深层代理开销。
- `computed` 只做派生，不产生副作用；异步逻辑放 `watch` 或函数。
- `watch` 优先 `watch(source, cb)` 精确监听，避免监听整个 `reactive` 对象；需要清理的副作用（定时器、监听器、socket）必须在 `onUnmounted` 里释放。
- 不要解构 `reactive` 对象（会丢响应性）；需要解构时用 `toRefs`。
- composable 命名 `useXxx`，返回 `ref` 或普通对象，内部不要访问 DOM 之外的全局单例（store 通过参数传入，便于测试）。

---

## 4. Pinia 规范

- 使用 **setup store** 语法，与组件写法一致：
  ```ts
  export const useJobStore = defineStore('job', () => {
    const jobs = ref<JobSummary[]>([])
    const loading = ref(false)

    async function loadToday(staffId: string) {
      loading.value = true
      try {
        jobs.value = await jobsApi.listToday(staffId)
      } finally {
        loading.value = false
      }
    }

    return { jobs, loading, loadToday }
  })
  ```
- store 只存**跨组件、跨路由共享**的状态；组件内部状态用 `ref`，不要为了省事全塞 store。
- store 内不做路由跳转、不直接操作 DOM；需要跳转时由调用方处理。
- store 命名 `useXxxStore`，文件名 `xxx.ts`，`id` 与文件名一致。
- 持久化（如 token、筛选条件）用 `pinia-plugin-persistedstate`，**只持久化必要字段**，禁止持久化整个 store。
- 服务端数据缓存与 UI 状态分离：列表数据、筛选条件各自独立 store 或字段。

---

## 5. 路由规范

- 路由懒加载：`component: () => import('@/views/JobListView.vue')`。
- 路由 `name` 必填且唯一，跳转用 `router.push({ name: 'job-detail', params: { jobId } })`，不要拼字符串路径。
- `meta` 里**不放裸文案**。页面标题统一用 i18n 键 `titleKey`，由 `router.afterEach` 写入 `document.title`，并在语言切换时同步更新：
  ```ts
  meta: { titleKey: 'notFound.title' } satisfies AppRouteMeta
  ```
- **vue-router 5 的坑**：`RouteMeta` 声明在内部 chunk（`createDataLoader-*.d.ts`）里，`declare module 'vue-router'` 的接口增强**不会合并**（v4 可以）。不要照抄 v4 的 `interface RouteMeta` 增强写法；需要新 meta 字段时，在 `src/types/route-meta.ts` 增加类型并用访问器（如 `readTitleKey()`）做运行时收窄。
- 全局守卫集中在 `router/index.ts` 或 `router/guards.ts`，不要在每个组件里做权限判断。
- 404 与错误页独立路由（`/:pathMatch(.*)*`）。
- 路由切换后滚动复位、标题更新统一在 `router.afterEach` 处理。

---

## 6. 请求层（`src/api`）

- 全局只有一个 axios 实例（`src/api/http.ts`），统一 baseURL（`import.meta.env.VITE_API_BASE_URL`）、超时、请求头。
- 拦截器负责：
  1. 注入 `Authorization` 与 `X-Trace-Id`（可复用后端返回的 traceId 便于排查）；
  2. 拆后端统一信封 `{ code, message, data, traceId, timestamp }`；
  3. `code === 200000` 返回 `data`，否则抛 `ApiError(code, message, traceId)`；
  4. 401/403 统一跳登录或提示，不在业务代码里重复处理。
- 业务模块只导出强类型函数，组件不直接 import axios：
  ```ts
  // src/api/jobs.ts
  export function createJob(payload: CreateJobPayload): Promise<JobDetail> {
    return http.post<JobDetail>('/jobs', payload)
  }
  ```
- 响应类型写在 `src/types` 或 api 模块内，与后端契约字段一一对应（camelCase）。
- 需要取消的请求（搜索、切换页面）用 `AbortController`，并在 `onUnmounted` 中 abort。
- 请求错误必须被处理：要么在调用处 `try/catch`，要么由统一的错误提示层接管；禁止 `void http.get(...)` 吞掉异常。

---

## 7. TypeScript 规范

- `strict: true`、`noUncheckedIndexedAccess` 保持开启（模板已开）。
- 禁止 `any`；边界输入用 `unknown` + 类型收窄。
- 类型定义优先 `interface`（对象）与 `type`（联合/工具类型）。
- 不给 `ref` 加不必要的泛型断言；`ref<Foo | null>(null)` 优于 `ref(null as Foo | null)`。
- 后端枚举用 `as const` 对象 + 联合类型，与后端字符串值保持一致：
  ```ts
  export const JobCategory = {
    Urgent: 'urgent',
    BookedToday: 'booked_today',
    NoMa: 'no_ma',
    BookedFuture: 'booked_future',
    Normal: 'normal',
  } as const
  export type JobCategory = (typeof JobCategory)[keyof typeof JobCategory]
  ```
- 时间一律用 ISO 8601 字符串在层间传递，展示时按门店时区（UTC+8）格式化，不在类型层存 `Date` 对象。
- 禁止 `as unknown as X` 双重断言；确需时写注释说明原因。

---

## 8. 样式规范

- 组件样式默认 `<style scoped>`；全局样式只放在 `src/assets/`，且只包含 reset、CSS 变量、工具类。
- 设计 token 用 CSS 变量（颜色、间距、圆角、字号），不要散落魔法值：
  ```css
  :root {
    --color-primary: #0d63a5;
    --color-bg: #f4f7fa;
    --radius-card: 12px;
  }
  ```
- 禁止滥用 `:deep()` 穿透子组件样式；确实需要时加注释说明原因。
- 不写 `!important`（覆盖第三方库样式除外，并加注释）。
- 响应式用容器查询或 `clamp()`/`minmax()`，断点统一在 `src/assets/breakpoints.css` 定义。
- 类名语义化（`job-card__header`），不要 `div1`/`box2`。

---

## 9. 国际化（强制）

本仓库**必须**同时支持 **简体中文 `zh-CN`、繁体中文 `zh-TW`、英文 `en`**，任何新增文案都必须三语齐全。

- 统一用 `vue-i18n`（`legacy: false` + Composition API）。实例、语言列表、切换逻辑在 `src/i18n/index.ts`；文案在 `src/i18n/messages/<locale>.ts`。
- 类型约束：`zh-CN.ts` 导出 `MessageSchema`，其余语言用 `const en: MessageSchema = {…}` 声明，**漏键或键名不一致会在 `vue-tsc` 阶段报错**。
- 组件内统一 `const { t } = useI18n()`，模板写 `{{ t('domain.key') }}`。**禁止硬编码任何用户可见文案**，包括按钮文字、占位符、`aria-label`、`title`、空态/加载态、错误提示、Toast、确认弹窗。
- 键名按「域.模块.含义」三层 camelCase：`common.save`、`jobs.list.empty`。同一含义只保留一个键，禁止复制近似键。
- 插值用 i18n 语法（`{url}`），禁止字符串拼接或模板字面量拼句子（会破坏其他语言的语序）。
- 语言切换统一调用 `setLocale()`：写入 `localStorage['seito.locale']`、更新 `i18n.global.locale`、同步 `<html lang>`。组件里不要直接改 `locale.value`。
- 默认语言 `zh-TW`（港澳业务）；无持久化值时按 `navigator.language` 推断（`zh-TW`/`zh-HK`/`zh-Hant` → 繁体，其余 `zh` → 简体，`en` → 英文），再回退默认。
- 日期/数字展示用 `d()` / `n()` 配合 `datetimeFormats`（时区固定 `Asia/Hong_Kong`）或 `Intl`，禁止手写 `YYYY-MM-DD` 拼接。
- 语言名（简体中文 / 繁體中文 / English）按母语展示，不参与翻译。
- 新增或修改文案必须同步三个语言文件，并跑通 `src/i18n/__tests__/messages.spec.ts`（键一致性 + 非空校验）。
- **强制执行**：ESLint 已启用 `@intlify/vue-i18n/no-raw-text`（`error`）。模板裸文本、以及 `title` / `placeholder` / `aria-label` / `alt` 属性里的硬编码都会直接报错；纯标点/符号/数字（`^[\s\d\p{P}\p{S}]*$`）和品牌名 `Seito Licence` 已白名单。**不要用 `eslint-disable` 绕过**——要么补三语文案，要么把该内容改成图标组件。

---

## 10. 测试规范

- 组件测试用 `@vue/test-utils` 的 `mount`，断言**用户可见行为**（文本、事件、DOM 状态），不断言内部实现细节。
- 依赖网络的地方用 `vi.mock('@/api/jobs')` 或 MSW mock，不在单测里发真实请求。
- 测试文件命名 `*.spec.ts`，与被测文件同目录或放 `__tests__/`。
- 关键交互（表单校验、错误态、空态、加载态、权限隐藏）必须有测试。
- e2e 用 Playwright，只覆盖核心链路（登录 → 列表 → 详情 → 提交），不要用它替代组件测试。
- 每个 bug 修复先补一个失败的测试，再改实现。

---

## 11. 工程与质量门禁

- `package.json` scripts 保持模板约定：`dev`、`build`（含 `type-check`）、`preview`、`test:unit`、`lint`、`format`。
- 提交前必须通过：`npm run lint`、`npm run type-check`、`npm run test:unit`、`npm run build`。
- Husky + lint-staged：暂存文件跑 `oxlint --fix` + `eslint --fix` + Prettier。
- 环境变量只暴露 `VITE_` 前缀，且只放**非机密**配置（API 地址、功能开关）；任何密钥都不允许出现在前端。
- CI 至少包含：install、lint、type-check、unit test、build。
- 依赖新增前先确认仓库已有同类库；版本遵循模板（避免为追新升级主版本）。

---

## 12. 安全基线

- 禁止对用户输入使用 `v-html`；确需渲染富文本时先经 DOMPurify 消毒。
- token 存内存（Pinia）+ 必要的持久化策略，避免长期放 `localStorage`；刷新 token 走独立接口。
- 外链统一 `target="_blank" rel="noopener noreferrer"`。
- 不在前端做权限的最终判定，只做展示层隐藏；后端必须二次校验。
- 不在控制台打印 token、手机号、客户资料；生产构建移除 `console.debug`。

---

## 13. 与后端契约对接（本仓库）

后端 `seito-licence-server` 的约定：

- Base URL：`/api`（`VITE_API_BASE_URL`），统一信封 `{ code, message, data, traceId, timestamp }`，成功 `code === 200000`。
- 错误码按段判断：`4xxxxx` 请求/权限问题、`5xxxxx` 服务端问题；用户可见文案由前端按 `code` 映射，**不要把后端 `message` 直接展示给用户**。
- 响应头 `X-Trace-Id` 与 body `traceId` 一致，报错上报时带上它。
- 实时推送：Socket.IO 命名空间 `/ws`，事件 `job.created` / `job.updated` / `job.deleted` / `job.reassigned`，payload 含 `jobId`、`jobNo`、`summary`、`traceId`、`assigneeId`、`category`、`timestamp`。
- WebSocket 客户端封装在 `src/api/realtime.ts`：自动重连（指数退避）、页面隐藏时降频、`onUnmounted` 断开；收到事件后 invalidate 对应列表 store，不要直接拼接到本地数组。

---

## 14. 常见反模式（出现即需指出）

- 组件里直接 `import axios` 或 `fetch` 散落请求。
- 用 `index` 当 `v-for` 的 key。
- 把接口返回的整个对象塞进 store 并深层修改。
- `watch` 整个 `reactive` 对象、忘记清理定时器/socket。
- 在模板里写 `a && b ? c : d` 嵌套三元与函数调用。
- 用 `any` 抹平后端响应类型，或 `as` 强转后端字段。
- 直接展示后端 `message`（英文/技术信息）给用户。
- 模板或脚本里硬编码中文/英文文案，或只给一种语言加了键。
- 路由 `meta.title` 写死中文/英文（应使用 `titleKey`），导致切换语言后标签页标题不跟着变。
- 用字符串拼接生成句子（`t('a') + name`），破坏其他语言语序。
- 直接改 `locale.value` 而不走 `setLocale()`（不持久化、`<html lang>` 不同步）。
- 每个页面各自处理 401/403，而不是拦截器统一处理。
- 全局样式污染、`:deep()` 满天飞、`!important` 兜底。
- 为了过 CI 关闭 lint 规则或跳过 type-check。

---

## 15. 交付前自检清单

1. 组件是否 `<script setup lang="ts">`、props/emits 有类型、`v-for` key 稳定？
2. 请求是否走 `src/api`、错误是否被处理、类型是否与后端契约一致？
3. 跨组件状态是否放 Pinia、组件内状态是否保持局部？
4. 副作用（定时器、socket、事件监听）是否在卸载时清理？
5. 新增文案是否三语齐全（zh-CN / zh-TW / en）、键名符合「域.模块.含义」、无硬编码文本？
6. 是否覆盖加载态、空态、错误态、权限隐藏？
7. 是否新增/更新了对应测试？
8. `npm run lint`、`npm run type-check`、`npm run test:unit`、`npm run build` 是否全部通过？

完成实现后，向用户报告：改动文件、关键设计决策、验证命令及结果；未覆盖的风险点明确列出。
