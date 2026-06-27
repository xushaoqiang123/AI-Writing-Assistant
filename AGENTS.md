# AGENTS.md — 智能写作助手 AI 开发指南

> **项目类型**: Web 全栈应用 (Monorepo)  
> **技术栈**: Next.js 15 + Fastify 5 + PostgreSQL + Prisma + Tailwind CSS + shadcn/ui  
> **语言**: TypeScript (strict)  
> **包管理**: pnpm 9.x  
> **设计文档**: [PRD.md](PRD.md) · [TECH_DESIGN.md](TECH_DESIGN.md)

---

## 1. 项目概述

### 1.1 这是什么

智能写作助手是一款**以编辑器为中心、融合 AI 对话与模板系统的全场景写作 Web 应用**。用户登录后进入三栏布局界面：左侧文档/模板管理、中间块式富文本编辑器、右侧 AI 对话助手。

### 1.2 核心模块

| 模块 | 职责 | 关键文件位置 |
|------|------|-------------|
| **编辑器** | Tiptap 富文本编辑器，支持 Markdown 快捷输入、选中文字 AI 内联操作 | `apps/web/src/components/editor/` |
| **AI 对话** | 侧边栏对话面板，上下文感知编辑器内容 | `apps/web/src/components/ai-chat/` |
| **模板系统** | 分类模板库，填字段 → AI 生成初稿 → 载入编辑器 | `apps/web/src/components/templates/` |
| **认证** | 邮箱+微信登录，JWT + Refresh Token | `apps/server/src/routes/auth/` |
| **文档管理** | 文档 CRUD、云端同步、版本历史、回收站 | `apps/server/src/routes/documents/` |

### 1.3 仓库结构

```
ai-writing-assistant/
├── apps/web/          # Next.js 15 前端 (App Router + [locale] 路由)
├── apps/server/       # Fastify 5 后端 (REST + SSE 流式)
├── packages/shared/   # 前后端共享类型和 Zod Schema
├── database/          # Prisma Schema + 迁移文件
└── docs/              # PRD、技术设计、架构文档
```

### 1.4 MVP 范围（P0）

见 [PRD.md §4.2](PRD.md)。当前阶段仅实现 P0 功能：
1. 用户注册/登录
2. 块式富文本编辑器 + Markdown 快捷输入
3. AI 内联辅助菜单（润色、扩写、缩写、纠错）
4. 侧边栏 AI 对话（上下文感知）
5. 模板浏览 → 填写字段 → 一键生成
6. 文档列表（创建、编辑、删除、搜索）
7. 文档云端自动同步
8. 导出 Markdown

---

## 2. 开发规范

### 2.1 环境要求

| 工具 | 版本 | 检查命令 |
|------|------|----------|
| Node.js | ≥ 22.x LTS | `node -v` |
| pnpm | ≥ 9.x | `pnpm -v` |
| PostgreSQL | ≥ 16.x | `psql --version` |
| Redis | ≥ 7.x (开发可选) | `redis-cli ping` |

### 2.2 项目初始化

```bash
# 1. 克隆仓库后安装依赖
pnpm install

# 2. 复制环境变量模板并填写
cp .env.example apps/server/.env

# 3. 启动数据库（本地 PostgreSQL）并执行迁移
pnpm db:migrate

# 4. 同时启动前后端开发服务器
pnpm dev
# → web:    http://localhost:3000
# → server: http://localhost:3001
```

### 2.3 Git 提交规范

```
格式: <type>(<scope>): <subject>

类型:  feat     → 新功能
       fix      → Bug 修复
       refactor → 重构（不改变功能）
       chore    → 构建/工具/依赖变更
       docs     → 文档变更
       test     → 测试变更
       style    → 代码格式变更

示例:  feat(editor): add AI inline polish action
       fix(auth): handle token expiry during document save
       chore(deps): upgrade tailwindcss to v4
```

### 2.4 分支策略

```
main          ← 生产就绪代码（禁止直接推送）
├── feat/*    ← 新功能分支，从 main 拉出
├── fix/*     ← Bug 修复分支
└── chore/*   ← 工程化分支
```

### 2.5 开发流程

1. **从 `main` 拉新分支** → `git checkout -b feat/my-feature main`
2. **TDD（测试驱动）** → 先写失败测试 → 写最简实现 → 测试通过 → 提交
3. **类型检查通过** → `pnpm typecheck` 零错误
4. **代码检查通过** → `pnpm lint` 零警告
5. **所有测试通过** → `pnpm test` 全绿
6. **提交** → 一个功能点一个 commit
7. **创建 PR** → 目标分支 `main`

---

## 3. 代码风格

### 3.1 TypeScript

```yaml
原则:
  - strict mode 强制开启，不允许 `strictNullChecks: false`
  - 禁止 `any`，必须使用 `unknown` 并在使用前做类型收窄
  - 优先使用 interface 定义对象类型，type 用于联合/交叉类型
  - 函数参数超过 3 个必须用对象参数 + 解构
```

```typescript
// ✅ 正确
interface CreateDocumentParams {
  title?: string
  templateId?: string
}

async function createDocument(params: CreateDocumentParams): Promise<Document> { ... }

// ❌ 错误
async function createDocument(title?: string, templateId?: string): Promise<any> { ... }
```

### 3.2 React 组件

```yaml
规则:
  - 文件用 kebab-case，组件用 PascalCase
  - 组件超过 200 行必须拆分
  - Props 类型以 Props 后缀命名: `interface EditorViewProps { ... }`
  - 所有异步组件必须有 loading 和 error 状态
  - 使用 'use client' 指令标注客户端组件（Server Component 是默认）
```

```typescript
// ✅ 组件结构模板
'use client'

interface EditorViewProps {
  documentId: string
  onSave?: (content: DocContent) => void
}

export function EditorView({ documentId, onSave }: EditorViewProps) {
  const { data, isLoading, error } = useDocument(documentId)

  if (isLoading) return <EditorSkeleton />
  if (error) return <ErrorState message={error.message} />

  return <div className="flex-1">{/* editor content */}</div>
}
```

### 3.3 样式规范

```yaml
原则:
  - 使用 Tailwind CSS class，禁止内联 style={{}}（动画值除外）
  - 复杂样式抽取为 Tailwind 组件类: @apply
  - 使用 shadcn/ui 组件，不自行实现已有组件
  - 响应式: 默认移动端优先，用 sm:/md:/lg:/xl: 断点向上覆盖
  - 暗色模式: 使用 Tailwind dark: 变体
  - 颜色: 使用 Tailwind 主题变量 (bg-primary, text-foreground 等)，禁止硬编码颜色
```

```tsx
// ✅ 正确
<button className="rounded-lg bg-primary px-4 py-2 text-primary-foreground hover:bg-primary/90">
  {label}
</button>

// ❌ 错误
<button style={{ borderRadius: '8px', backgroundColor: '#3B82F6' }}>{label}</button>
```

### 3.4 命名规范速查

| 类型 | 规范 | 示例 |
|------|------|------|
| 文件 | kebab-case | `ai-inline-menu.tsx` |
| React 组件 | PascalCase | `AiInlineMenu` |
| 函数/变量 | camelCase | `executeAiAction` |
| 自定义 Hook | use + PascalCase | `useDocument` |
| Zustand Store | `use` + PascalCase + `Store` | `useEditorStore` |
| 常量 | UPPER_SNAKE_CASE | `MAX_CONTEXT_LENGTH` |
| 数据库表 | snake_case 复数 | `user_documents` |
| API 路径 | kebab-case | `/api/ai/polish` |

### 3.5 导入顺序

每个文件的 import 分四组，组间空行分隔：

```typescript
// 1. React / Next.js 核心库
import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'

// 2. 第三方库
import { useEditor, EditorContent } from '@tiptap/react'
import { useChat } from '@ai-sdk/react'

// 3. 项目内模块（@ 别名）
import { useDocument } from '@/hooks/use-document'
import { type DocContent } from '@shared/types/document'

// 4. 相对路径组件
import { EditorSkeleton } from './editor-skeleton'
```

### 3.6 错误处理

```yaml
原则:
  - 不允许吞异常：catch 块必须处理或显式记录日志
  - API 层: 统一返回 ApiResponse<T> 格式 { success, data?, error? }
  - 组件层: 使用 ErrorBoundary 包裹关键模块
  - AI 调用: 自动重试 2 次（指数退避），超时 30s
```

```typescript
// ✅ API 错误处理
try {
  const doc = await documentService.get(id)
  return { success: true, data: doc }
} catch (err) {
  logger.error({ err, documentId: id }, 'Failed to fetch document')
  return { success: false, error: { code: 'FETCH_FAILED', message: '文档加载失败' } }
}

// ❌ 吞异常
try { ... } catch (e) {}  // 禁止
```

---

## 4. 测试要求

### 4.1 测试金字塔

```
        ┌──────┐
        │ E2E  │  Playwright — 核心用户流程
        ├──────┤
        │ 组件  │  React Testing Library — 关键交互
        ├──────┤
        │ 单元  │  Vitest — 工具函数 / Hooks / Services
        └──────┘
```

### 4.2 测试工具

| 层 | 工具 | 配置文件 |
|------|------|----------|
| 单元测试 | Vitest | `vitest.config.ts` |
| 组件测试 | React Testing Library + Vitest | 同上 |
| E2E | Playwright | `playwright.config.ts` |

### 4.3 必须测试的情况

- [ ] **每个新增的 service 函数必须有单元测试**
- [ ] **每个新增的 React Hook 必须有测试**（使用 `@testing-library/react` 的 `renderHook`）
- [ ] **每个共享组件至少有一个基础渲染测试**
- [ ] **每个新的 API 路由必须有一个集成测试**（通过 Fastify 的 `inject()` 方法）
- [ ] **E2E 覆盖 MVP 的 5 个核心流程**：注册 → 创建文档 → AI 对话 → 使用模板 → 导出

### 4.4 测试命名与组织

```yaml
文件位置:
  - 单元测试: 与源文件同级，*.test.ts / *.test.tsx
  - E2E: tests/e2e/
  - 测试辅助: tests/helpers/

命名规范:
  - test('should <expected behavior> when <condition>', ...)
```

```typescript
// ✅ 正确的测试
describe('useDocument', () => {
  test('should return document when given a valid id', async () => {
    const { result } = renderHook(() => useDocument('doc-123'))
    await waitFor(() => expect(result.current.data?.title).toBe('Test Doc'))
  })

  test('should return error state when document does not exist', async () => {
    const { result } = renderHook(() => useDocument('non-existent'))
    await waitFor(() => expect(result.current.error).toBeDefined())
  })
})
```

### 4.5 提交前检查清单

```bash
pnpm typecheck     # 零错误
pnpm lint          # 零警告
pnpm test          # 全绿
pnpm test:e2e      # E2E 全绿（至少 PR 时需要）
```

---

## 5. 功能要求

### 5.1 按优先级实现顺序

**绝对规则：严格按照 P0 → P1 → P2 顺序实现。P0 未完成前，不得开始 P1 的任何代码。**

#### P0（当前阶段 — MVP）

| # | 功能 | 验收标准 |
|---|------|----------|
| F01 | 用户注册 | 邮箱+密码注册成功 → 自动跳转主界面 |
| F02 | 用户登录 | 邮箱+密码登录 → 获取 accessToken + refreshToken |
| F03 | 路由守卫 | 未登录访问 `/documents` → 重定向到 `/login` |
| F04 | 块式富文本编辑器 | 支持标题(H1-H4)、段落、列表、引用、代码块、加粗/斜体/下划线/链接 |
| F05 | Markdown 快捷输入 | `#` → 标题、`-` → 无序列表、`>` → 引用、粘贴 Markdown 自动转换 |
| F06 | AI 内联菜单 | 选中文字 → 浮出菜单 → 选择操作 → 编辑器中原位替换结果 |
| F07 | AI 润色 | 选中文字 → 润色 → 流式返回 → 替换原文，语意不变 |
| F08 | AI 扩写 | 选中文字 → 扩写 → 内容合理展开，不偏离主题 |
| F09 | AI 缩写 | 选中文字 → 缩写 → 保留核心信息，精简表达 |
| F10 | AI 纠错 | 选中文字 → 纠错 → 修正语法/拼写/标点错误 |
| F11 | AI 对话面板 | 右侧栏 → 输入消息 → 流式返回 → 多轮对话保持上下文 |
| F12 | AI 对话感知编辑器 | 对话消息中自动包含当前文档前 4000 字作为上下文 |
| F13 | 模板浏览 | 按分类（职场/创意/学术/生活/营销）浏览模板 |
| F14 | 模板使用 | 选择模板 → 填写关键字段 → 生成 → 内容载入编辑器 |
| F15 | 文档列表 | 展示用户所有文档，按更新时间倒序，支持搜索标题 |
| F16 | 文档创建 | 新建空白文档 → 标题"Untitled" → 自动跳转编辑器 |
| F17 | 文档编辑 | 编辑器修改 → 自动保存（本地 IndexedDB + 云端 2s 防抖） |
| F18 | 文档删除 | 删除 → 移入回收站（软删除） |
| F19 | 导出 Markdown | 文档 → 导出 → 下载 .md 文件 |

#### P1（第二迭代）

| # | 功能 |
|---|------|
| F20 | AI 续写（光标处触发） |
| F21 | 中英文对照左右分栏视图 |
| F22 | 对话内容一键插入编辑器 |
| F23 | AI 选题讨论（头脑风暴） |
| F24 | 常用模板收藏 |
| F25 | 版本历史查看与回退 |
| F26 | 对话历史管理 |
| F27 | 导出 PDF |

#### P2（后续迭代）

| # | 功能 |
|---|------|
| F28 | 写作统计面板 |
| F29 | AI 写作风格自定义（正式/轻松/幽默/学术） |
| F30 | 自定义模板创建 |
| F31 | 导出 Word (.docx) |
| F32 | 只读分享链接 |
| F33 | 回收站恢复/彻底删除 |
| F34 | 设备会话管理 |

### 5.2 跨功能通用要求

- **双击一致性**：所有 AI 操作的体验一致——选中文字 → 浮出菜单 → 流式返回 → 替换/显示
- **容错降级**：AI 服务不可用时，编辑器核心功能（打字、格式化、保存、导出）完全不受影响
- **中英双语**：所有 UI 文案必须有 `zh-CN` 和 `en-US` 翻译
- **空状态设计**：每个列表、每个面板在没有数据时都必须展示 EmptyState（图标 + 引导文字 + CTA 按钮）
- **加载骨架**：每个异步内容区必须有 Loading Skeleton，不得出现空白闪烁

---

## 6. 注意事项

### 6.1 安全红线

| # | 规则 | 违规后果 |
|---|------|----------|
| **S1** | **前端代码中绝对禁止硬编码 API Key**，所有密钥通过后端环境变量注入 | 安全事故，立即回滚 |
| **S2** | **AI Prompt 中不得拼接用户输入后再作为系统指令执行**，必须用参数化注入 | Prompt 注入攻击 |
| **S3** | **用户密码必须 bcrypt(cost≥12) 哈希存储**，严禁明文或弱哈希 | 数据泄露 |
| **S4** | **Access Token 只存在内存中**（Zustand），禁止存 localStorage/sessionStorage | XSS 凭证窃取 |
| **S5** | **数据库查询必须通过参数化或 Prisma ORM**，严禁拼接 SQL 字符串 | SQL 注入 |
| **S6** | **日志中不得记录用户文档原文、密码、Token**，使用 Pino serializer 自动脱敏 | 隐私泄露 |
| **S7** | **AI 输入/输出必须通过内容安全审核**（敏感词过滤）后再存储或展示给用户 | 合规风险 |

### 6.2 AI 调用约束

| # | 规则 |
|---|------|
| **A1** | 同一用户并发 AI 请求 ≤ 3（服务端硬限制，非前端判断） |
| **A2** | 每次 AI 调用前必须做配额检查（免费用户 20 次/天），API `QUOTA_EXCEEDED` 错误码前端必须友好提示 |
| **A3** | AI 调用超时 30s，超时后终止请求并返回友好错误，不阻塞后续操作 |
| **A4** | 流式响应中断时（用户关闭页面/网络断开），服务端必须感知并终止 AI Provider 调用以节省费用 |
| **A5** | 每个 AI 操作独立记录到 `ai_quota_logs` 表（包括 token 数、费用、使用的模型） |

### 6.3 编辑器约束

| # | 规则 |
|---|------|
| **E1** | 编辑器内容序列化为 Tiptap JSON 格式存入数据库，不允许存 HTML 字符串 |
| **E2** | 保存时同步提取 `plainText` 到数据库，用于全文搜索（不允许在运行时代替 JSON 解析） |
| **E3** | 异步编辑触发 2s debounce 后同步云端，deounce 期间本地 IndexedDB 必须已持久化 |
| **E4** | 编辑器中粘贴外部 HTML/Markdown 时必须经过 MarkdownPasteExtension 清洗，不允许直接 `dangerouslySetInnerHTML` |

### 6.4 数据库约束

| # | 规则 |
|---|------|
| **D1** | 所有迁移通过 `pnpm db:migrate` 生成，不得手动改数据库 Schema |
| **D2** | 文档删除为软删除（`deletedAt` 设值），30 天后再物理删除（定时任务处理） |
| **D3** | JSONB 字段（`content`、`fields`）必须配合 Prisma 的类型定义使用，不允许存无类型的 `any` JSON |
| **D4** | 索引必须与查询模式对齐——每个 `WHERE`/`ORDER BY` 组合至少有一个覆盖索引 |

### 6.5 性能约束

| # | 规则 |
|---|------|
| **P1** | Tiptap editor 通过 `dynamic(() => import(...), { ssr: false })` 动态导入，不得在 Server Component 中直接渲染 |
| **P2** | 文档列表使用 `useInfiniteQuery` 分页加载，不得一次加载全部文档 |
| **P3** | AI 对话消息列表使用虚拟滚动（超过 100 条时），避免 DOM 节点爆炸 |
| **P4** | 图片上传必须压缩 + 限制尺寸（最大 5MB、1920px 宽），不允许原图直传 |
| **P5** | 中文字体文件使用 `next/font` 加载并配置 `subsets`，不允许直接引入完整 TTF/OTF |

### 6.6 国际化约束

| # | 规则 |
|---|------|
| **I1** | 所有面向用户的文案必须从 `messages/{locale}.json` 中引用，使用 `useTranslations()` Hook |
| **I2** | 文案的 key 命名：`<模块>.<组件>.<含义>`，如 `editor.toolbar.bold`、`aiChat.error.quotaExceeded` |
| **I3** | 新增翻译 key 必须同时在 `zh-CN.json` 和 `en-US.json` 中添加 |

### 6.7 依赖管理

| # | 规则 |
|---|------|
| **M1** | 新增依赖前检查是否已有同类库（如已有 `zod` 就不要加 `yup`） |
| **M2** | 生产依赖添加到具体 app/packages 的 `package.json`，不要加到根 `package.json` |
| **M3** | 新增依赖必须评估 bundle 体积影响（可用 `pnpm why <pkg>` 检查） |

### 6.8 通用禁忌

- ❌ 不要绕过 PRD 定义的优先级顺序实现功能
- ❌ 不要在组件中直接调用 AI API（必须通过 service 层）
- ❌ 不要在编辑器扩展中操作 DOM 直接（必须用 Tiptap 的 `editor.chain()` API）
- ❌ 不要硬编码路由路径（使用 `@/i18n/routing` 的工具函数）
- ❌ 不要自行实现 shadcn/ui 已有的组件
- ❌ 不要在测试中使用固定 sleep/wait（使用 `waitFor` 或 Playwright 的 auto-waiting）
