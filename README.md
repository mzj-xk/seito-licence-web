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
├── router/index.ts         # 路由表（懒加载 + meta.titleKey + 404 兜底）
├── i18n/
│   ├── index.ts            # createI18n、语言列表、setLocale、datetimeFormats
│   └── messages/           # zh-CN.ts（含 MessageSchema）/ zh-TW.ts / en.ts
├── api/
│   ├── http.ts             # axios 单实例、信封拆解、ApiError
│   ├── jobs.ts             # 工单接口
│   ├── parts.ts            # 零件接口（CRUD + 合用型号）
│   ├── models.ts           # 型号接口
│   ├── uploads.ts          # 图片上传
│   ├── shops.ts            # 店铺接口
│   ├── staff.ts            # 员工接口
│   └── realtime.ts         # Socket.IO 客户端（/ws）
├── stores/
│   ├── jobs.ts             # 工单列表状态 + 实时事件处理
│   └── parts.ts            # 零件列表状态 + 筛选条件
├── views/
│   ├── JobListView.vue     # 今日工单（5 色分类、空/错/加载态）
│   ├── JobCreateView.vue   # 新建工单
│   ├── JobDetailView.vue   # 工单详情
│   ├── PartListView.vue    # 零件管理
│   ├── PartFormView.vue    # 零件新建/编辑
│   └── NotFoundView.vue
├── components/             # 可复用组件
│   ├── LocaleSwitcher.vue
│   └── ConfirmDialog.vue   # 二次确认弹窗（状态变更、删除）
├── types/                  # 领域类型与路由 meta 类型
├── utils/                  # 纯函数工具
└── assets/                 # 全局样式与静态资源
```

## 功能

| 页面 | 路由 | 说明 |
| --- | --- | --- |
| 今日工单 | `/jobs` | 拉取 `GET /api/jobs/today`，按 5 色分类展示；打开页面即连接 WebSocket |
| 新建工单 | `/jobs/new` | 店铺/负责人下拉来自 `GET /api/shops`、`GET /api/staff`，创建后跳转详情 |
| 工单详情 | `/jobs/:jobId` | `GET /api/jobs/{jobId}`，只读展示 + 状态操作（标记完成 / 取消 / 重新开启） |
| 零件管理 | `/parts` | `GET /api/parts`，型号筛选、中英名搜索、按最少存量排序、软删除 |
| 新建零件 | `/parts/new` | `POST /api/parts`，含图片上传（`POST /api/uploads`）与合用型号勾选 |
| 编辑零件 | `/parts/:code/edit` | `GET` + `PATCH /api/parts/{code}`，编号不可修改 |

实时更新：订阅后端 Socket.IO 命名空间 `/ws` 的 `job.created` / `job.updated` / `job.deleted` / `job.reassigned`（CloudEvents 1.0，纯结构化数据）。收到事件后按 `jobId` 重新拉取列表（事件不落库，断线重连也会重拉），文案由前端按 `type` + `jobNo` 用三语资源组装。

## 国际化

- 三种语言：简体中文 `zh-CN`、繁体中文 `zh-TW`、英文 `en`，默认 `zh-TW`。
- 文案集中在 `src/i18n/messages/`，以 `zh-CN.ts` 的 `MessageSchema` 作为类型基准，其余语言漏键会在 `vue-tsc` 阶段报错。
- 语言选择写入 `localStorage['seito.locale']`，首次访问按 `navigator.language` 推断；切换时同步 `<html lang>`。
- 组件内统一 `const { t } = useI18n()`，禁止硬编码用户可见文案。
- `src/i18n/__tests__/messages.spec.ts` 会校验三语键一致且非空。
- `npm run lint` 通过 `@intlify/vue-i18n/no-raw-text` 拦截硬编码文案：模板裸文本与 `title` / `placeholder` / `aria-label` / `alt` 属性都会报错（纯符号/数字与品牌名已白名单）。

## 与后端对接

- 后端仓库：`../seito-licence-server`（NestJS 12，全局前缀 `/api`）。
- 统一响应信封：`{ code, message, data, traceId, timestamp }`，成功 `code === 200000`，错误码见后端 `docs/03-api-contract.md` §1.2。
- 响应头 `X-Trace-Id` 与 body 的 `traceId` 一致，便于串联前后端日志。
- 实时推送：Socket.IO 命名空间 `/ws`，事件 `job.created` / `job.updated` / `job.deleted` / `job.reassigned`，payload 为 **CloudEvents 1.0**（`data` 只有 `jobId`/`jobNo`/`assigneeId`/`category`，不含任何文案）。
- 后端错误只用于排查，**不直接展示给用户**；界面统一显示本地化的通用错误文案，由用户决定是否重试。
- 请求封装、错误处理与 WebSocket 客户端约定见 `.devin/skills/vue3-frontend/SKILL.md` 第 6、13 节。

## 错误码

后端响应信封的 `code` 是唯一判断依据（`200000` 成功）。前端在 `src/api/http.ts` 中把它转成 `ApiError(code, message, traceId)`，**只把 `code` 交给视图**，不直接展示后端 `message`。

| 段 | 含义 |
| --- | --- |
| 200xxx | 成功 |
| 400xxx | 请求错误（参数、格式） |
| 401xxx | 认证与会话 |
| 403xxx | 权限与业务禁止 |
| 404xxx | 资源不存在 |
| 409xxx | 冲突 |
| 413xxx / 415xxx | 上传体积 / 类型 |
| 500xxx | 服务端错误 |

### 完整码表

| 业务码 | HTTP | 含义 | 前端场景 |
| --- | --- | --- | --- |
| `200000` | 200 | 成功 | 正常返回 `data` |
| `400100` | 400 | 参数校验失败 | 表单字段不合法、上传缺少文件或类型不符 |
| `400101` | 400 | `opId` 格式非法 | 离线同步（未实现） |
| `401100` | 401 | 未认证 / token 无效 | 登录接入后统一跳转 |
| `401101` | 401 | `SESSION_REVOKED`（他机登入互踢） | 登录接入后清 session |
| `401102` | 401 | `SESSION_EXPIRED`（02:00 强制登出） | 登录接入后清 session |
| `403100` | 403 | 无权限 / 业务禁止 | 提示无权限 |
| `403101` | 403 | `GEOFENCE_REJECT`（距店 >100m） | 提示返回 100m 内重试 |
| `403102` | 403 | 工单状态不允许该操作 | 详情页状态操作冲突提示 |
| `404000` | 404 | 资源不存在（通用） | 接口路径错误时提示内容不存在 |
| `404100` | 404 | 工单不存在 | 详情页显示空态 |
| `404101` | 404 | 硬件 SN 不存在 | 扫 SN（未实现） |
| `404102` | 404 | 维修单不存在 | 维修单（未实现） |
| `404103` | 404 | 店铺不存在 | 建单表单 |
| `404104` | 404 | 员工不存在 | 建单表单 |
| `404105` | 404 | 零件不存在 | 零件编辑页 |
| `404106` | 404 | 型号不存在 | 零件合用型号 |
| `409000` | 409 | 通用冲突 | 并发写冲突，提示刷新重试 |
| `409100` | 409 | 幂等冲突 | 离线同步（未实现） |
| `409101` | 409 | 零件编号已存在 | 新建零件表单提示「编号已存在」 |
| `413100` | 413 | 上传文件过大 | 上传时提示压缩后重试 |
| `415100` | 415 | 不支持的文件类型 | 上传时提示仅支持图片 |
| `429100` | 429 | 请求过于频繁 | 提示稍后再试 |
| `500100` | 500 | 服务端错误 | 通用失败提示 + 重试 |

### 前端约定

- `ApiError.code` 为 `0` 表示**网络错误或未知异常**（没有拿到后端业务码）。
- `errorCodeOf(error)` 把异常转成 `number | null`；store / 视图统一存 `errorCode`。
- 用户可见文案按 `code` 映射到 i18n（`errors.*`），**禁止展示后端 `message`**：
  `src/utils/error-message.ts` 的 `errorMessageKey(code)` 负责映射，未知码与 `null` 回退到 `errors.unknown`。
- 视图统一写法：`{{ t(errorMessageKey(errorCode)) }}`，不要再写死通用错误文案。
- 已覆盖：参数校验、编号冲突、零件/型号/工单/店铺/员工不存在、文件过大、类型不支持、状态不允许、网络异常、服务端错误。
- 后端新增码时，同步在 `error-message.ts` 与三语 `errors.*` 中登记，并补 `error-message.spec.ts` 用例。

## 环境变量

| 变量 | 示例 | 说明 |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `http://localhost:3000/api` | 后端 HTTP 基地址 |
| `VITE_WS_URL` | `http://localhost:3000/ws` | Socket.IO 连接地址（含命名空间） |

本地开发先 `cp .env.example .env`，再启动后端（见 `../seito-licence-server/README.md`）。

## 开发约定

完整规范见 `.devin/skills/vue3-frontend/SKILL.md`。提交前请确保 `npm run lint`、`npm run type-check`、`npm run test:unit` 全部通过。
