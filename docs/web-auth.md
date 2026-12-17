# Web 端路由鉴权开发文档

> 状态：实施中（P1–P5 已完成；P5 处于 `AUTH_ENFORCE=false` 灰度阶段）
> 范围：`seito-licence-web`（Vue 3 SPA）
> 前置提交：`3056263 feat: 登录页改为 OTP 两步流程`

---

## 1. 背景与现状

上一次提交已经完成了登录链路：工号 → 邮件验证码 → `POST /auth/otp/verify` 返回 `token`（24h）+ 员工信息，前端把会话存进 `localStorage['seito.session']`（`src/stores/auth.ts`）。

但**登录成功后没有任何东西保护路由**：

| 现状 | 问题 | 状态 |
|---|---|---|
| `src/router/index.ts` 没有 `beforeEach` | 未登录直接访问 `/jobs` 可以正常打开，页面再去请求接口 | ✅ P3 |
| `src/api/http.ts` 没有注入 `Authorization` | `token` 存了但从未被使用 | ✅ P2 |
| `src/stores/auth.ts` 只在启动时校验 `expiresAt` | 长开标签页超过 24h 后，前端仍认为已登录 | ✅ P1 增加 `expired`；✅ P3 导航时清理 |
| 顶栏没有登出入口 | 无法换账号，只能手清 localStorage | ✅ P1 |
| 后端 `AuthController` 明确不校验 token | 接口目前完全裸奔，见 §8 | 未排期（P5） |

本阶段只解决 **Web 端的路由可见性**：未登录看不到业务页面，登录后可以访问全部页面。**没有员工角色与权限之分**，因此不引入 RBAC。

---

## 2. 目标与非目标

### 2.1 目标

1. 未登录访问任何业务路由 → 跳登录页，并记住原目标，登录后自动回跳。
2. 已登录访问登录页 → 自动回到业务页，不出现「登录后按返回键又回到登录页」。
3. 会话过期（`expiresAt` 已过）在导航时被识别，自动清除会话并跳登录。
4. 所有 API 请求自动携带 `Authorization: Bearer <token>`。
5. 收到**会话失效**类业务码时，统一清除会话并跳登录（不在各页面重复处理）。
6. 顶栏提供退出登录入口。
7. 以上行为有单元测试覆盖。

### 2.2 非目标（本次不做）

- 角色 / 权限矩阵（`meta.roles`、403 页、菜单按权限隐藏）。
- 后端 `SessionGuard`（`seito-licence-server`）。
- WebSocket 握手鉴权（`src/api/realtime.ts`）。
- refresh token、token 轮换。
- HttpOnly Cookie 方案。
- 多标签页会话同步（见 §9 P2）。

---

## 3. 鉴权模型

登录态是**二元的**：

```
未登录 ──(登录成功)──▶ 已登录 ──(过期 / 401 / 主动登出)──▶ 未登录
```

- 唯一事实来源：Pinia `useAuthStore`（`token` / `staff` / `expiresAt`）。
- 持久化：`localStorage['seito.session']`，启动时读取并校验过期时间（已有逻辑）。
- 路由分两类，由 `meta.public` 声明：

| 类型 | 路由 | 判定 |
|---|---|---|
| 公开页 | `login`、`not-found` | `meta.public: true` |
| 受保护页 | 其余全部 | 缺省，无需显式声明 |

> **默认受保护**：新增路由忘记加 `meta` 时，安全的一侧是「要求登录」，而不是「默认放行」。

### 3.1 token 存在哪里

| 位置 | 内容 | 生命周期 |
|---|---|---|
| Pinia `useAuthStore().token` | 内存中的响应式副本 | 刷新即丢，启动时从 localStorage 读回 |
| `localStorage['seito.session']` | `{ token, expiresAt, staff }` JSON | `signIn()` 写入；`signOut()`、过期、JSON 解析失败时删除 |
| 后端 `AuthStore` 进程内存 | `Map<token, { staffId, expiresAt }>` | 24h，或后端进程重启 |

- token 是**随机不透明字符串**，不是 JWT，前端解不出任何信息。
- 请求时由 `src/api/http.ts` 的拦截器读出并写入 `Authorization: Bearer <token>`。
- 后端重启会让所有 token 失效，前端收到 `401100` 后按会话失效处理（P4）。
- `localStorage` 对同源 JS 完全可读，存在 XSS 窃取风险，取舍见 §8。

---

## 4. 关键设计决策

### 4.1 守卫放在哪里

集中在 `src/router/guards.ts`，通过 `installGuards(router)` 在 `src/router/index.ts` 注册，不在页面或组件里判断。

理由：与仓库现有约定一致（全局守卫集中在 router 层），避免每个 view 重复写 `if (!auth.signedIn)`。

### 4.2 用 `meta` 声明而不是路由白名单

`src/types/route-meta.ts` 增加 `public?: boolean` 与 `readPublic(meta)` 访问器。

> 注意：vue-router 5 的 `RouteMeta` 声明在内部 chunk，`declare module 'vue-router'` 不会合并，所以沿用现有 `readTitleKey` / `readChrome` 的访问器写法，不做接口增强。

### 4.3 守卫用返回式，不用 `next()`

```ts
router.beforeEach((to) => {
  // 返回 true / undefined 放行；返回路由地址则重定向
})
```

返回式是 vue-router 4/5 的推荐写法，`next()` 已标记为历史 API，且返回式更容易写成纯函数、便于测试。

### 4.4 Pinia 的调用时机

守卫内部才调用 `useAuthStore()`，不在模块顶层调用。`main.ts` 中 `app.use(createPinia())` 必须早于 `app.use(router)`（当前已满足），否则首次导航时没有 active pinia。

### 4.5 过期判定：惰性校验 + 401 兜底

不设定时器，两条路径叠加：

1. **导航时**：守卫比较 `expiresAt` 与 `Date.now()`，过期则 `signOut()` 并按未登录处理。
2. **请求时**：后端返回会话失效码 → 清会话并跳登录。

不设定时器的原因：需要处理系统休眠、后台标签页节流、多标签页各自计时，复杂度远高于收益。

### 4.6 401 必须按业务码区分（重要）

后端 401 段混着两种语义：

| 业务码 | 含义 | 处理 |
|---|---|---|
| `401100` | token 失效 | 清会话 → 跳登录 |
| `401101` | `SESSION_REVOKED`（他机登录互踢） | 清会话 → 跳登录 |
| `401102` | `SESSION_EXPIRED` | 清会话 → 跳登录 |
| `401103` | 验证码错误 | **留在登录页显示错误** |
| `401104` | 验证码过期 / 未申请 | **留在登录页显示错误** |
| `401105` | 验证码错误次数超限 | **留在登录页显示错误** |

拦截器只能对**会话失效码集合**（`401100 / 401101 / 401102`）做登出跳转，**不能按 HTTP status 401 判断**。否则用户在登录页输错验证码会被当成掉线：表单被清空、可能触发重定向循环。

### 4.7 请求层如何拿到 router（避免循环依赖）

`src/api/http.ts` 需要跳转到登录页，但直接 `import router` 会让请求层依赖路由层。

采用**回调注入**：

```ts
// src/api/http.ts
export function setUnauthorizedHandler(handler: () => void): void

// src/api/session.ts
export function installUnauthorizedHandler(router: Router): void

// src/main.ts（pinia、router 都安装之后）
installUnauthorizedHandler(router)
```

- `http.ts` 只依赖 `useAuthStore`（用于读 token），不依赖 router。
- 登出、提示与跳转集中在 `src/api/session.ts` 的 `handleSessionInvalid(router)`，可以用 memory router 直接测试。

### 4.8 并发 401 去重

多个并行请求同时 401 时，只需跳一次登录页：

```ts
if (!auth.signedIn) return   // 第一个 401 已清会话，后续直接忽略
```

依赖「清会话」这个动作天然去重，不需要额外的 flag。

### 4.9 回跳参数防开放重定向

`?redirect=` 来自 URL，用户可控。只接受**以单个 `/` 开头的站内路径**：

- 接受：`/jobs/J2026-0001?tab=history`
- 拒绝：`//evil.com`（协议相对 URL）、`http://evil.com`、空串
- 拒绝后回落到 `{ name: 'job-list' }`

校验函数与守卫共用，放在 `src/router/guards.ts` 导出。

---

## 5. 守卫逻辑（伪代码）

```
beforeEach(to):
  auth = useAuthStore()

  if auth.signedIn && auth.expired:
      auth.signOut()

  if readPublic(to.meta):
      if to.name === 'login' && auth.signedIn:
          return safeRedirect(to.query.redirect) ?? { name: 'job-list' }
      return true

  if !auth.signedIn:
      return { name: 'login', query: { redirect: to.fullPath } }

  return true
```

对应行为矩阵：

| 当前状态 | 目标路由 | 结果 |
|---|---|---|
| 未登录 | `/jobs` | 302 → `/` + `?redirect=/jobs` |
| 未登录 | `/`（登录页） | 放行 |
| 未登录 | 不存在的路径 | 404 页（公开） |
| 已登录 | `/jobs` | 放行 |
| 已登录 | `/`（登录页） | → `redirect` 或 `/jobs` |
| 已登录但 `expiresAt` 已过 | `/jobs` | 清会话 → `/` + `?redirect=/jobs` |

> 404 选择公开：避免未登录用户输错路径被弹回登录页，登录后再看到 404；路由表本身打包在前端 bundle，公开不泄露额外信息。

---

## 6. 改动清单

### 6.1 新增文件

| 文件 | 内容 | 状态 |
|---|---|---|
| `src/api/session.ts` | `handleSessionInvalid(router)`：清会话、提示并跳登录；`installUnauthorizedHandler(router)` | ✅ P4 |
| `src/router/guards.ts` | `installGuards(router)`、`safeRedirect(value)` | ✅ P3 |
| `src/router/__tests__/guards.spec.ts` | 守卫行为测试（见 §7） | ✅ P3 |
| `src/api/__tests__/http.spec.ts` | `applyAuthHeader` 注入测试（§7.2 用例 1–2） | ✅ P2 |
| `src/api/__tests__/http-session.spec.ts` | 会话失效码触发 / 不触发 handler（§7.2 用例 3–4） | ✅ P4 |
| `src/api/__tests__/session.spec.ts` | 登出、提示、回跳与重复 401 去重 | ✅ P4 |
| `src/api/__tests__/realtime.spec.ts` | 握手 token 透传与断开清理 | ✅ P5 |
| `src/stores/__tests__/auth.spec.ts` | 会话持久化、过期判定、登出、启动清理 | ✅ P1 |
| `src/__tests__/App.spec.ts` | 顶栏账号菜单与退出登录 | ✅ P1 |
| `docs/web-auth.md` | 本文档 | ✅ |

### 6.2 修改文件

| 文件 | 改动 | 状态 |
|---|---|---|
| `src/types/route-meta.ts` | `AppRouteMeta` 增加 `public?: boolean`；新增 `readPublic(meta)` | ✅ P3 |
| `src/router/index.ts` | `login` / `not-found` 增加 `meta.public: true`；调用 `installGuards(router)` | ✅ P3 |
| `src/stores/auth.ts` | 新增 `expired` computed（`expiresAt` 为空或已过期）；`signIn` / `signOut` 行为不变 | ✅ P1 |
| `src/views/LoginView.vue` | 登录成功后读取 `route.query.redirect`，经 `safeRedirect` 校验后回跳，否则进工单列表 | ✅ P3 |
| `src/api/http.ts` | 请求拦截器注入 `Authorization: Bearer <token>`；响应处理中识别会话失效码并调用注入的 handler；新增 `setUnauthorizedHandler()` | ✅ P2 / P4 |
| `src/main.ts` | 安装 pinia/router 后调用 `installUnauthorizedHandler(router)` | ✅ P4 |
| `src/App.vue` | 顶栏右侧增加账号菜单（`el-dropdown`）：显示 `staff.name` + 工号，菜单项「退出登录」→ `signOut()` + 跳登录页 | ✅ P1 |
| `src/i18n/messages/{zh-CN,zh-TW,en}.ts` | 新增 `auth.signOut` 与 `auth.sessionExpired`（三语齐全） | ✅ P1 / P4 |
| `src/views/__tests__/LoginView.spec.ts` | 补「带 `redirect` 时回跳原页面」「非法 `redirect` 被忽略」两例 | ✅ P3 |
| `src/api/realtime.ts` | `connectRealtime()` 增加 token 参数，握手带 `auth.token`；未登录时不带 | ✅ P5 |
| `src/stores/jobs.ts` | `connect()` 把当前 token 传给 `connectRealtime()` | ✅ P5 |

### 6.3 新增 i18n 键（三语）

| key | zh-TW | zh-CN | en |
|---|---|---|---|
| `auth.signOut` | 登出 | 退出登录 | Sign out |
| `auth.sessionExpired` | 登入已失效，請重新登入 | 登录已失效，请重新登录 | Your session has expired. Please sign in again. |

> 员工姓名、工号是数据不是文案，直接插值渲染，不参与翻译。

---

## 7. 测试计划

### 7.1 守卫（`src/router/__tests__/guards.spec.ts`）

用 `createRouter({ history: createMemoryHistory() })` 构造独立实例，避免污染 `src/router/index.ts` 的单例；每个用例 `setActivePinia(createPinia())` 并 `localStorage.clear()`。

| # | 用例 | 期望 |
|---|---|---|
| 1 | 未登录访问 `/jobs` | 落在 `login`，`query.redirect === '/jobs'` |
| 2 | 未登录访问 `/` | 放行 |
| 3 | 已登录访问 `/`，无 `redirect` | 落在 `job-list` |
| 4 | 已登录访问 `/`，`?redirect=/parts` | 落在 `part-list` |
| 5 | 已登录访问 `/`，`?redirect=//evil.com` | 落在 `job-list`（丢弃非法值） |
| 6 | token 存在但 `expiresAt` 已过，访问 `/jobs` | 会话被清除，落在 `login` |
| 7 | 已登录访问 `/jobs` | 放行 |
| 8 | 未登录访问不存在的路径 | 落在 `not-found` |

### 7.2 请求层

用例 1–2 在 `src/api/__tests__/http.spec.ts`，3–4 在 `src/api/__tests__/http-session.spec.ts`（后者把 `axios.create` 换成假实例，不发真实请求）。

| # | 用例 | 期望 |
|---|---|---|
| 1 | 已登录发请求 | 请求头带 `Authorization: Bearer <token>` |
| 2 | 未登录发请求 | 不带 `Authorization` |
| 3 | 响应 `code = 401102` | 调用注入的 unauthorized handler，会话被清除 |
| 4 | 响应 `code = 401103`（验证码错误） | **不**触发 handler，正常抛 `ApiError` |

> 用 `vi.mock('axios')` 或给 axios 实例注入 adapter，避免真实网络。

### 7.3 登录页回跳

在 `LoginView.spec.ts` 增加：挂载时路由为 `/?redirect=/parts`，登录成功后 `router.currentRoute.value.name === 'part-list'`；`?redirect=//evil.com` 时回落到 `job-list`。

### 7.4 WebSocket 握手（P5）

`src/api/__tests__/realtime.spec.ts`：有 token 时 `io()` 收到 `auth: { token }`；未登录时 `auth` 为 `undefined`；`disconnect()` 会移除监听并关闭连接。

---

## 8. 安全边界（必须明确）

**前端守卫不是安全边界。**

- 路由守卫只决定「页面是否渲染」，不保护数据。任何人都能打开 devtools 拿到 `token`，或直接 `curl` 打接口。
- 真正的校验必须在 `seito-licence-server`：基于 `AuthStore.findSession(token)` 实现 `SessionGuard`，并用 `@Public()` 放行 `POST /auth/otp/send`、`POST /auth/otp/verify`、静态资源与健康检查。
- 在此之前，本次改动只解决「未登录用户看不到界面」，接口仍然无鉴权。**这一点需要在验收时向业务方说明。**
- `token` 存在 `localStorage`，XSS 可直接窃取。当前可接受（无第三方脚本、无 `v-html`），若后续要过安全审计，再评估 HttpOnly + `SameSite=Lax` Cookie 方案。

---

## 9. 后续工作（不在本次范围）

| 优先级 | 事项 | 说明 |
|---|---|---|
| P0 | 后端 `SessionGuard` | ✅ 已实现（`AUTH_ENFORCE` 默认 `false`，灰度观察中） |
| P0 | WebSocket 握手鉴权 | ✅ 已实现：服务端校验 `auth.token`，前端 `connectRealtime()` 第三参传入 |
| P2 | 多标签页同步 | 监听 `storage` 事件，发现 `seito.session` 被删则同步 `signOut()` |
| P2 | 会话持久化 | 后端 `AuthStore` 目前是进程内存，重启即失效；多实例部署需换 Redis / 数据库 |

---

## 10. 实施步骤与进度

### 10.1 进度

| 阶段 | 内容 | 状态 |
|---|---|---|
| P1 | 会话语义（`expired`）+ 顶栏退出 | ✅ 已完成 |
| P2 | 请求注入 `Authorization` | ✅ 已完成 |
| P3 | 路由守卫 + 回跳 | ✅ 已完成 |
| P4 | 会话失效码统一处理 | ✅ 已完成 |
| P5 | 后端 `SessionGuard` + WS 鉴权 | ✅ 已实现（灰度中，`AUTH_ENFORCE=false`）；后端另已支持单设备登录：`409200` + `force: true`，旧设备收到 `401101`，并通过 WS `session.revoked` 实时提示 |

P4 的验证结果：`npm run lint`、`npm run type-check`、`npm run test:unit`（21 个文件 / 112 例）、`npm run build` 全部通过。

### 10.2 步骤

1. ✅ `src/types/route-meta.ts`：加 `public` 与 `readPublic`。
2. ✅ `src/stores/auth.ts`：加 `expired` computed。
3. ✅ `src/router/guards.ts`：实现守卫 + `safeRedirect`。
4. ✅ `src/router/index.ts`：标记公开路由，注册守卫。
5. ✅ `src/views/LoginView.vue`：登录成功后按 `redirect` 回跳。
6. ✅ `src/api/http.ts`：注入 `Authorization`，识别会话失效码并调用 handler。
7. ✅ `src/api/session.ts` + `src/main.ts`：注册 unauthorized handler（登出、提示、跳登录）。
8. ✅ `src/App.vue` + 三语：顶栏账号菜单与退出登录。
9. ✅ 测试：`guards.spec.ts`、`auth.spec.ts`、`http.spec.ts`、`http-session.spec.ts`、`session.spec.ts`、`App.spec.ts`、`LoginView.spec.ts`。
10. 门禁：`npm run lint`、`npm run type-check`、`npm run test:unit`、`npm run build` 全部通过。

---

## 11. 验收标准

### 11.1 已完成（P1–P4）

- [x] 登录后打开网络面板，任意业务请求都带 `Authorization: Bearer ...`。
- [x] 未登录时（登录页的发码 / 验码请求）不带该头。
- [x] 顶栏显示「头像 + 姓名」，下拉显示工号与「退出登录」。
- [x] 退出登录清除 `seito.session` 并回到登录页。
- [x] 清空 localStorage 后直接访问 `/jobs`，被重定向到登录页，URL 带 `?redirect=/jobs`。
- [x] 在该页面完成 OTP 登录，自动回到 `/jobs`。
- [x] 已登录状态下访问 `/`，自动进入工单列表。
- [x] 手动把 `seito.session` 的 `expiresAt` 改成过去时间，刷新后访问任意业务页，会话被清除并回到登录页。
- [x] 退出登录后再次访问业务页仍需登录。
- [x] 后端返回 `401102` 时被踢回登录页并提示会话失效；返回 `401103` 时停留在登录页并显示错误文案。
- [x] `?redirect=//evil.com` 不会跳转到站外。
- [x] 四个门禁命令通过。

---

## 12. 风险与开放问题

| 风险 | 影响 | 缓解 |
|---|---|---|
| 后端暂不校验 token | 本次改动只是 UI 层，接口仍裸奔 | 把后端 `SessionGuard` 排进下一迭代，验收时明确告知 |
| `token` 存 localStorage | XSS 可窃取 | 当前无第三方脚本、无 `v-html`；后续评估 Cookie 方案 |
| 守卫依赖 pinia 安装顺序 | 顺序错误时首次导航报错 | `main.ts` 保持 `pinia` 在 `router` 之前；守卫测试显式 `setActivePinia` |
| 后端重启导致内存会话丢失 | 用户被踢回登录页（后端返回 401100） | 属于已知设计（`AuthStore` 注释已说明），前端按会话失效处理即可 |
