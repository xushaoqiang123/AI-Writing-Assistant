# 智能写作助手 — 技术设计文档

> **版本**: v1.0  
> **日期**: 2026-06-23  
> **前置文档**: PRD.md v1.0  

---

## 1. 技术栈选择

### 1.1 技术选型总览

```
┌──────────────────────────────────────────────────────────────────┐
│                        智能写作助手 技术栈                          │
├────────────┬───────────────┬─────────────────┬──────────────────┤
│   前端      │    后端        │    数据层        │    基础设施       │
├────────────┼───────────────┼─────────────────┼──────────────────┤
│ Next.js 15 │ Fastify 5     │ PostgreSQL 16   │ Vercel (前端)    │
│ React 19   │ TypeScript 5  │ Supabase        │ Railway (后端)   │
│ Tiptap 3   │ Vercel AI SDK │ Prisma 6        │ Supabase (DB)    │
│ Tailwind 4 │ Drizzle (备选) │ Redis (Upstash) │ CloudFlare (CDN) │
│ shadcn/ui  │ Zod           │ MinIO (文件)    │ GitHub Actions   │
│ Zustand 5  │ Pino          │                 │                  │
│ next-intl  │               │                 │                  │
└────────────┴───────────────┴─────────────────┴──────────────────┘
```

### 1.2 前端技术详述

#### 1.2.1 框架：Next.js 15 (App Router)

| 维度 | 评价 | 说明 |
|------|------|------|
| **版本** | `next@15.x` | 当前稳定主版本 |
| **路由** | App Router (Server Components 优先) | 页面级 Server Components，交互组件 `"use client"` |
| **渲染策略** | SSR（认证页）+ SSG（落地页）+ ISR（模板库） | 按页面特性选择渲染模式 |
| **API 路由** | Route Handlers | 仅在需要时使用，核心 API 走独立后端 |
| **中间件** | `middleware.ts` | 认证校验 + 国际化路由重定向 |

**选择理由**：Server Components 降低客户端 JS 体积；App Router 原生支持 layouts/loading/error 约定文件，与 PRD 中 ErrorBoundary 和 Loading Skeleton 要求对齐。

#### 1.2.2 编辑器：Tiptap 3 (基于 ProseMirror)

| 维度 | 说明 |
|------|------|
| **版本** | `@tiptap/react@3.x` |
| **核心扩展** | StarterKit + Placeholder + Typography + Highlight + TaskList + CodeBlockLowlight |
| **自定义扩展** | `AIAssistExtension`（选中文本后唤起 AI 菜单）、`MarkdownPasteExtension`（粘贴 Markdown 自动转换） |
| **协同编辑** | `@tiptap/extension-collaboration` + Y.js（P2 阶段启用） |

**选择理由**：与 PRD 中"块式编辑器"需求对齐；ProseMirror 底层给予完全的文档模型控制权，可以实现 Notion 级别的块操作；相比 Slate.js 退出维护风险更低。

#### 1.2.3 样式方案：Tailwind CSS 4 + shadcn/ui

| 维度 | 说明 |
|------|------|
| **设计 Token** | Tailwind 主题配置中定义 `--color-primary`、`--radius` 等 CSS 变量 |
| **组件库** | shadcn/ui 提供 Button、Dialog、DropdownMenu、Toast、Skeleton 等开箱即用组件 |
| **暗色模式** | Tailwind `class` 策略 + `next-themes` |
| **响应式** | Tailwind 断点：`sm(640)` / `md(768)` / `lg(1024)` / `xl(1280)`，对应 PRD 5.4 的三档布局 |

#### 1.2.4 状态管理：Zustand 5 + React Query

| 库 | 用途 |
|----|------|
| **Zustand** | 客户端 UI 状态（侧栏展开、AI 面板开关、编辑器选区） |
| **TanStack Query** | 服务端数据（文档列表、模板列表、对话历史）——自动处理缓存、重新获取、乐观更新 |
| **Y.js** | 编辑器文档内容（支持未来协同） |

**选择理由**：Zustand 无 boilerplate，按需订阅避免不必要的重渲染。TanStack Query 处理服务端数据的 loading/error/data 三态标准化。

#### 1.2.5 AI 交互：Vercel AI SDK

| 维度 | 说明 |
|------|------|
| **版本** | `ai@4.x` |
| **核心 API** | `useChat()` Hook（对话流）、`streamText()`（服务端流式生成） |
| **提供商适配** | `@ai-sdk/anthropic`、`@ai-sdk/openai` |
| **流式协议** | 基于 SSE（Server-Sent Events）的 `text/event-stream` |

#### 1.2.6 国际化：next-intl

| 维度 | 说明 |
|------|------|
| **语言** | `zh-CN`（默认）、`en-US` |
| **路由策略** | `/[locale]/...` 前缀路由，中间件自动检测 |
| **翻译文件** | `messages/zh-CN.json`、`messages/en-US.json` |

### 1.3 后端技术详述

#### 1.3.1 运行时与框架：Node.js 22 + Fastify 5

| 维度 | 说明 |
|------|------|
| **选择** | Fastify 5（TypeScript 优先） |
| **替代方案** | Express 5 — 生态更广但性能弱于 Fastify；NestJS — 过度抽象不适合当前规模 |
| **插件体系** | `@fastify/cors`、`@fastify/rate-limit`、`@fastify/jwt`、`@fastify/multipart` |

**选择 Fastify 的理由**：原生 TypeScript 支持；Schema-based 序列化（通过 TypeBox）与前端 Zod 校验对齐；比 Express 快约 2-4 倍，对于 AI 调用的长连接场景更能承受并发。

#### 1.3.2 Schema 校验：Zod + TypeBox

| 层 | 工具 | 用途 |
|----|------|------|
| 前端 | Zod | 表单校验 + API 响应类型推断 |
| 后端 | TypeBox (Fastify 原生) | 路由 input/output Schema 定义，自动生成 JSON Schema |
| 数据库 | Prisma Schema | 数据模型定义，生成 TypeScript 类型 |

**跨层类型同步**：Prisma → TypeScript 类型 → Zod/TypeBox Schema，保证前后端类型一致。

#### 1.3.3 日志与可观测性

| 维度 | 选型 |
|------|------|
| **结构化日志** | Pino（Fastify 默认） |
| **日志输出** | 开发环境 `pino-pretty`，生产环境 JSON → 集中式日志服务 |
| **脱敏** | Pino `serializers` 配置，自动移除 `content`、`password` 等字段 |

### 1.4 数据层技术详述

#### 1.4.1 主数据库：PostgreSQL 16 + Prisma 6

| 维度 | 说明 |
|------|------|
| **托管** | Supabase Managed PostgreSQL |
| **ORM** | Prisma 6（类型安全、迁移管理、关系查询） |
| **备份策略** | Supabase 每日自动备份 + PITR（Point-in-Time Recovery，生产环境启用） |

**为什么 PostgreSQL 而不是 MongoDB**：文档内容有明确的关联关系（用户→文档→对话→模板），关系型更自然；Prisma 的关联查询和事务支持满足编辑器的原子性更新需求；全文搜索可用 PostgreSQL 内置的 `tsvector` + GIN 索引。

#### 1.4.2 缓存：Redis (Upstash)

| 用途 | Key 设计 | TTL |
|------|----------|-----|
| **AI 响应缓存** | `ai:cache:{prompt_hash}` | 1 小时 |
| **用户会话** | `session:{session_id}` | 7 天 |
| **速率限制计数器** | `ratelimit:{user_id}:{window}` | 1 分钟 |
| **模板列表缓存** | `templates:{locale}` | 30 分钟 |

#### 1.4.3 文件存储

| 环境 | 方案 |
|------|------|
| **开发** | 本地文件系统（`./uploads/`） |
| **生产** | Supabase Storage（PostgreSQL 原生集成） |
| **CDN** | Supabase Storage 自带 CDN（CloudFront 后端） |

### 1.5 AI 层技术详述

#### 1.5.1 模型选择与路由

```
用户请求 → AI Router → 首选: Claude API (Anthropic)
                      → 降级: OpenAI API
                      → 中文专精: DeepSeek API
```

| 模型 | 用途 | 上下文窗口 | 相对成本 |
|------|------|------------|----------|
| `claude-sonnet-4-6` | 默认写作模型（对话+润色+模板生成） | 200k tokens | 中 |
| `claude-haiku-4-5` | 轻量任务（纠错、缩写、翻译） | 200k tokens | 低 |
| `claude-opus-4-8` | 高难度任务（长篇大纲、风格迁移） | 200k tokens | 高 |
| `deepseek-chat` | 中文专精场景 / 成本敏感场景 | 128k tokens | 低 |

#### 1.5.2 Prompt 管理架构

```
prompts/
├── polish.ts          # 润色 Prompt
├── expand.ts          # 扩写 Prompt
├── shorten.ts         # 缩写 Prompt
├── correct.ts         # 纠错 Prompt
├── translate.ts       # 翻译 Prompt
├── continue.ts        # 续写 Prompt
├── chat.ts            # 对话 Prompt
├── outline.ts         # 大纲生成 Prompt
├── template-gen.ts    # 模板生成 Prompt
└── tone/
    ├── formal.ts      # 正式语气
    ├── casual.ts      # 轻松语气
    ├── humorous.ts    # 幽默语气
    └── academic.ts    # 学术语气
```

每个 Prompt 文件结构：
```typescript
// prompts/polish.ts
export const polishSystemPrompt = (tone: string, locale: string) => `
  You are a professional writing assistant. 
  Polish the following text to improve clarity, flow, and expression.
  Tone: ${tone}. Respond in ${locale}.
  Do NOT change the core meaning. Return ONLY the polished text.
`
```

#### 1.5.3 AI 请求队列与成本控制

```
┌──────────┐     ┌─────────────────┐     ┌──────────────┐
│  用户请求  │ ──▶ │  优先级队列(BullMQ)│ ──▶ │  AI Provider  │
│  (max 3)  │     │  Redis 后端       │     │  + 重试逻辑   │
└──────────┘     └─────────────────┘     └──────────────┘
                       │
                       ▼
               ┌──────────────┐
               │  用量统计     │
               │  (按用户/天)  │
               └──────────────┘
```

**限流策略**：
- 免费用户：每天 20 次 AI 调用
- 付费用户：每天 200 次 AI 调用
- 同一用户并发 ≤ 3 个活跃 AI 请求
- 全局并发 ≤ 50（保护 API 预算）

### 1.6 版本要求

| 工具 | 最低版本 | 推荐版本 |
|------|----------|----------|
| Node.js | 20.x LTS | 22.x LTS |
| pnpm | 9.x | 9.x |
| PostgreSQL | 15.x | 16.x |
| Redis | 6.x | 7.x |

---

## 2. 项目结构

### 2.1 仓库结构（Monorepo — pnpm Workspace）

```
ai-writing-assistant/
├── pnpm-workspace.yaml
├── package.json                    # 根 package.json (scripts + 共享配置)
├── turbo.json                      # Turborepo 任务编排（可选）
├── tsconfig.base.json              # 共享 TypeScript 配置
├── .env.example
├── .gitignore
├── PRD.md
├── TECH_DESIGN.md
│
├── apps/
│   ├── web/                        # Next.js 前端应用
│   │   ├── package.json
│   │   ├── next.config.ts
│   │   ├── tailwind.config.ts
│   │   ├── tsconfig.json
│   │   ├── middleware.ts           # 认证 + 国际化中间件
│   │   ├── messages/
│   │   │   ├── zh-CN.json          # 中文翻译
│   │   │   └── en-US.json          # 英文翻译
│   │   ├── public/
│   │   │   ├── fonts/
│   │   │   └── images/
│   │   └── src/
│   │       ├── app/
│   │       │   ├── [locale]/       # 国际化路由
│   │       │   │   ├── layout.tsx          # 根布局（providers + navbar）
│   │       │   │   ├── page.tsx            # 首页/落地页
│   │       │   │   ├── (auth)/             # 认证路由组
│   │       │   │   │   ├── login/page.tsx
│   │       │   │   │   ├── register/page.tsx
│   │       │   │   │   └── layout.tsx
│   │       │   │   └── (main)/             # 主应用路由组（需登录）
│   │       │   │       ├── layout.tsx      # 三栏布局容器
│   │       │   │       ├── editor/[id]/page.tsx
│   │       │   │       ├── documents/page.tsx
│   │       │   │       └── templates/page.tsx
│   │       │   ├── api/
│   │       │   │   └── ai/chat/route.ts    # 仅 AI 流式代理（可选）
│   │       │   └── global.css
│   │       ├── components/
│   │       │   ├── editor/
│   │       │   │   ├── editor-view.tsx          # 编辑器主容器
│   │       │   │   ├── menu-bar.tsx             # 顶部格式工具栏
│   │       │   │   ├── bubble-menu.tsx          # 选中文字浮出菜单
│   │       │   │   ├── ai-inline-menu.tsx       # AI 内联操作菜单
│   │       │   │   ├── slash-command.tsx        # '/' 命令面板
│   │       │   │   └── extensions/              # Tiptap 自定义扩展
│   │       │   │       ├── ai-assist.ts
│   │       │   │       └── markdown-paste.ts
│   │       │   ├── ai-chat/
│   │       │   │   ├── chat-panel.tsx           # 对话面板容器
│   │       │   │   ├── chat-message-list.tsx    # 消息列表
│   │       │   │   ├── chat-message.tsx         # 单条消息
│   │       │   │   ├── chat-input.tsx           # 输入框
│   │       │   │   └── chat-context-indicator.tsx  # 上下文指示器
│   │       │   ├── templates/
│   │       │   │   ├── template-grid.tsx        # 模板网格
│   │       │   │   ├── template-card.tsx        # 模板卡片
│   │       │   │   ├── template-preview.tsx     # 模板预览弹窗
│   │       │   │   └── template-form.tsx        # 模板字段填写
│   │       │   ├── layout/
│   │       │   │   ├── navbar.tsx               # 顶部导航栏
│   │       │   │   ├── sidebar-left.tsx         # 左侧栏（文档列表/模板）
│   │       │   │   ├── sidebar-right.tsx        # 右侧栏（AI 对话）
│   │       │   │   └── mobile-tabs.tsx          # 移动端底部 Tab
│   │       │   └── shared/
│   │       │       ├── ui/                      # shadcn/ui 组件
│   │       │       ├── loading-skeleton.tsx
│   │       │       ├── error-boundary.tsx
│   │       │       └── empty-state.tsx
│   │       ├── hooks/
│   │       │   ├── use-document.ts              # 文档 CRUD Hook
│   │       │   ├── use-ai-chat.ts               # AI 对话 Hook（封装 Vercel AI SDK）
│   │       │   ├── use-ai-inline.ts             # AI 内联操作 Hook
│   │       │   ├── use-editor-sync.ts           # 编辑器同步 Hook
│   │       │   └── use-auth.ts                  # 认证 Hook
│   │       ├── services/
│   │       │   ├── api-client.ts                # HTTP 客户端（fetch 封装 + 错误处理）
│   │       │   ├── document-service.ts          # 文档 API 调用
│   │       │   ├── template-service.ts          # 模板 API 调用
│   │       │   └── auth-service.ts              # 认证 API 调用
│   │       ├── stores/
│   │       │   ├── editor-store.ts              # 编辑器 UI 状态
│   │       │   ├── ui-store.ts                  # 全局 UI（侧栏、面板开关）
│   │       │   └── auth-store.ts                # 认证状态
│   │       ├── lib/
│   │       │   ├── utils.ts                     # 通用工具函数
│   │       │   ├── constants.ts                 # 常量
│   │       │   └── supabase-client.ts           # Supabase 客户端
│   │       ├── types/
│   │       │   ├── document.ts                  # 文档类型
│   │       │   ├── template.ts                  # 模板类型
│   │       │   ├── chat.ts                      # 对话类型
│   │       │   └── api.ts                       # API 通用类型
│   │       └── i18n/
│   │           ├── request.ts                   # next-intl 请求配置
│   │           └── routing.ts                   # 路由配置
│   │
│   └── server/                     # Fastify 后端应用
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── index.ts                    # 入口文件
│           ├── app.ts                      # Fastify 应用工厂
│           ├── config/
│           │   ├── env.ts                  # 环境变量 + Zod 校验
│           │   └── cors.ts                 # CORS 配置
│           ├── plugins/
│           │   ├── auth.ts                 # JWT 认证插件
│           │   ├── db.ts                   # Prisma 客户端插件
│           │   └── redis.ts                # Redis 客户端插件
│           ├── routes/
│           │   ├── auth/
│           │   │   ├── register.ts
│           │   │   ├── login.ts
│           │   │   └── refresh.ts
│           │   ├── documents/
│           │   │   ├── list.ts
│           │   │   ├── create.ts
│           │   │   ├── get.ts
│           │   │   ├── update.ts
│           │   │   └── delete.ts
│           │   ├── ai/
│           │   │   ├── chat.ts             # 对话（流式 SSE）
│           │   │   ├── polish.ts
│           │   │   ├── expand.ts
│           │   │   ├── shorten.ts
│           │   │   ├── translate.ts
│           │   │   └── continue.ts
│           │   └── templates/
│           │       ├── list.ts
│           │       └── generate.ts
│           ├── services/
│           │   ├── auth-service.ts         # 认证业务逻辑
│           │   ├── document-service.ts     # 文档业务逻辑
│           │   ├── ai-service.ts           # AI 调用编排
│           │   ├── template-service.ts     # 模板业务逻辑
│           │   └── quota-service.ts        # 用量配额管理
│           ├── lib/
│           │   ├── prisma.ts               # Prisma 客户端单例
│           │   ├── ai/
│           │   │   ├── providers.ts        # AI Provider 工厂
│           │   │   ├── router.ts           # 模型路由
│           │   │   └── rate-limiter.ts     # AI 速度限制
│           │   ├── prompts/                # Prompt 模板
│           │   │   ├── polish.ts
│           │   │   ├── expand.ts
│           │   │   ├── shorten.ts
│           │   │   ├── translate.ts
│           │   │   ├── continue.ts
│           │   │   ├── chat.ts
│           │   │   └── template-gen.ts
│           │   └── utils.ts
│           └── types/
│               └── fastify.d.ts            # Fastify 类型增强
│
├── packages/
│   └── shared/                     # 前后端共享代码
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── types/
│           │   ├── document.ts             # 文档类型（前后端共用）
│           │   ├── template.ts             # 模板类型
│           │   └── api.ts                  # API 请求/响应类型
│           ├── schemas/
│           │   ├── document-schema.ts      # Zod Schema
│           │   └── template-schema.ts
│           └── constants/
│               ├── ai-actions.ts           # AI 操作枚举
│               └── writing-tones.ts        # 语气枚举
│
├── database/
│   ├── prisma/
│   │   └── schema.prisma          # 数据库模型定义
│   └── migrations/                # Prisma 迁移文件（自动生成）
│
└── docs/
    ├── PRD.md
    ├── TECH_DESIGN.md
    └── architecture/              # 架构图（后续补充）
```

### 2.2 pnpm Workspace 配置

```yaml
# pnpm-workspace.yaml
packages:
  - "apps/*"
  - "packages/*"
```

### 2.3 Monorepo Scripts

```jsonc
// package.json (root)
{
  "scripts": {
    "dev": "turbo dev",
    "dev:web": "pnpm --filter @ai-writer/web dev",
    "dev:server": "pnpm --filter @ai-writer/server dev",
    "build": "turbo build",
    "lint": "turbo lint",
    "typecheck": "turbo typecheck",
    "test": "turbo test",
    "db:migrate": "pnpm --filter @ai-writer/server db:migrate",
    "db:studio": "pnpm --filter @ai-writer/server db:studio"
  }
}
```

---

## 3. 数据模型

### 3.1 实体关系图

```
┌─────────────┐       ┌──────────────────┐       ┌───────────────────┐
│    users     │──1:N──▶    documents      │──1:N──▶  document_versions │
│              │       │                  │       └───────────────────┘
│  id (PK)     │       │  id (PK)         │
│  email       │       │  user_id (FK)    │       ┌───────────────────┐
│  name        │       │  title           │──1:N──▶  chat_conversations│
│  avatar_url  │       │  content (JSONB) │       └───────────────────┘
│  created_at  │       │  status          │               │
└─────────────┘       │  created_at      │               │ 1:N
      │               │  updated_at      │               ▼
      │               └──────────────────┘       ┌───────────────────┐
      │                                          │   chat_messages    │
      │ 1:N       ┌──────────────────┐           └───────────────────┘
      ├──────────▶│ user_templates   │
      │           └──────────────────┘       ┌───────────────────┐
      │                                      │   templates        │
      │ 1:N       ┌──────────────────┐       └───────────────────┘
      ├──────────▶│   ai_quota_logs  │
      │           └──────────────────┘
      │
      │ 1:N       ┌──────────────────┐
      └──────────▶│   export_jobs    │
                  └──────────────────┘
```

### 3.2 Prisma Schema

```prisma
// database/prisma/schema.prisma

generator client {
  provider        = "prisma-client-js"
  previewFeatures = ["fullTextSearch"]
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ============================
// 用户
// ============================
model User {
  id             String    @id @default(cuid())
  email          String    @unique
  passwordHash   String    @map("password_hash")
  name           String?
  avatarUrl      String?   @map("avatar_url")
  locale         String    @default("zh-CN")   // 用户语言偏好
  quotaDaily     Int       @default(20)        // 每日 AI 调用配额
  quotaUsed      Int       @default(0)         // 今日已使用
  quotaResetAt   DateTime? @map("quota_reset_at")
  createdAt      DateTime  @default(now()) @map("created_at")
  updatedAt      DateTime  @updatedAt @map("updated_at")

  documents    Document[]
  conversations ChatConversation[]
  userTemplates UserTemplate[]
  quotaLogs    AiQuotaLog[]
  exportJobs   ExportJob[]

  @@map("users")
}

// ============================
// 文档
// ============================
model Document {
  id        String   @id @default(cuid())
  userId    String   @map("user_id")
  title     String   @default("Untitled")
  content   Json     @default("{}")              // Tiptap JSON 格式
  plainText String?  @map("plain_text")          // 纯文本提取（用于搜索）
  status    String   @default("draft")           // draft | published | archived
  wordCount Int      @default(0) @map("word_count")
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")
  deletedAt DateTime? @map("deleted_at")         // 软删除（回收站）

  user      User               @relation(fields: [userId], references: [id])
  versions  DocumentVersion[]
  conversations ChatConversation[]

  @@index([userId, updatedAt(sort: Desc)])
  @@index([userId, status])
  @@index([userId, deletedAt])                   // 回收站查询
  @@map("documents")
}

// ============================
// 文档版本历史
// ============================
model DocumentVersion {
  id         String   @id @default(cuid())
  documentId String   @map("document_id")
  content    Json                              // 该版本的完整内容快照
  version    Int                               // 版本序号（自增）
  createdAt  DateTime @default(now()) @map("created_at")

  document   Document @relation(fields: [documentId], references: [id], onDelete: Cascade)

  @@index([documentId, version(sort: Desc)])
  @@map("document_versions")
}

// ============================
// AI 对话会话
// ============================
model ChatConversation {
  id         String   @id @default(cuid())
  userId     String   @map("user_id")
  documentId String?  @map("document_id")       // 可选，关联到某篇文档
  title      String   @default("New Chat")
  createdAt  DateTime @default(now()) @map("created_at")
  updatedAt  DateTime @updatedAt @map("updated_at")

  user      User          @relation(fields: [userId], references: [id])
  document  Document?     @relation(fields: [documentId], references: [id], onDelete: SetNull)
  messages  ChatMessage[]

  @@index([userId, updatedAt(sort: Desc)])
  @@map("chat_conversations")
}

// ============================
// 对话消息
// ============================
model ChatMessage {
  id             String   @id @default(cuid())
  conversationId String   @map("conversation_id")
  role           String                          // user | assistant | system
  content        String                          // 消息正文
  tokensUsed     Int?     @map("tokens_used")    // 此条消息消耗的 token
  modelUsed      String?  @map("model_used")     // 使用的模型名称
  createdAt      DateTime @default(now()) @map("created_at")

  conversation   ChatConversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)

  @@index([conversationId, createdAt(sort: Asc)])
  @@map("chat_messages")
}

// ============================
// 模板
// ============================
model Template {
  id          String   @id @default(cuid())
  key         String   @unique                      // 模板唯一标识: "weekly-report"
  category    String                                // 分类: office | creative | academic | social | marketing
  title       String                                // 模板标题
  titleEn     String?  @map("title_en")             // 英文标题
  description String                                // 描述
  descriptionEn String? @map("description_en")      // 英文描述
  icon        String   @default("📄")               // 图标 emoji
  fields      Json                                  // [{key, label, type:text|textarea|select, required, options?}]
  prompt      String                                // 生成用的 System Prompt 模板
  sortOrder   Int      @default(0) @map("sort_order")
  isActive    Boolean  @default(true) @map("is_active")
  createdAt   DateTime @default(now()) @map("created_at")

  userTemplates UserTemplate[]

  @@index([category, sortOrder])
  @@map("templates")
}

// ============================
// 用户模板收藏与自定义
// ============================
model UserTemplate {
  id         String   @id @default(cuid())
  userId     String   @map("user_id")
  templateId String   @map("template_id")
  isFavorite Boolean  @default(false) @map("is_favorite")  // 收藏标记
  isCustom   Boolean  @default(false) @map("is_custom")    // 是否为自定义模板
  customName String?  @map("custom_name")
  customPrompt String? @map("custom_prompt")               // 自定义 Prompt 覆写
  createdAt  DateTime @default(now()) @map("created_at")

  user     User     @relation(fields: [userId], references: [id])
  template Template @relation(fields: [templateId], references: [id], onDelete: Cascade)

  @@unique([userId, templateId])
  @@map("user_templates")
}

// ============================
// AI 配额使用日志
// ============================
model AiQuotaLog {
  id        String   @id @default(cuid())
  userId    String   @map("user_id")
  action    String                                // polish | expand | shorten | translate | chat | template_gen | continue
  tokensIn  Int      @map("tokens_in")
  tokensOut Int      @map("tokens_out")
  modelUsed String   @map("model_used")
  cost      Float    @default(0)                  // 预估费用（美元）
  createdAt DateTime @default(now()) @map("created_at")

  user      User     @relation(fields: [userId], references: [id])

  @@index([userId, createdAt(sort: Desc)])
  @@map("ai_quota_logs")
}

// ============================
// 导出任务
// ============================
model ExportJob {
  id         String    @id @default(cuid())
  userId     String    @map("user_id")
  documentId String    @map("document_id")
  format     String                               // markdown | pdf | docx
  status     String    @default("pending")        // pending | processing | completed | failed
  fileUrl    String?   @map("file_url")
  error      String?
  createdAt  DateTime  @default(now()) @map("created_at")
  completedAt DateTime? @map("completed_at")

  user User @relation(fields: [userId], references: [id])

  @@index([userId, status])
  @@map("export_jobs")
}
```

### 3.3 编辑器文档内容结构（Tiptap JSON）

```typescript
// packages/shared/src/types/document.ts

// Tiptap 文档根节点
interface DocContent {
  type: "doc"
  content: BlockNode[]
}

// 块级节点类型
type BlockNode =
  | ParagraphNode
  | HeadingNode
  | BulletListNode
  | OrderedListNode
  | BlockquoteNode
  | CodeBlockNode
  | ImageNode
  | TaskListNode
  | HorizontalRuleNode

interface ParagraphNode {
  type: "paragraph"
  attrs?: { textAlign?: "left" | "center" | "right" }
  content?: InlineNode[]
}

interface HeadingNode {
  type: "heading"
  attrs: { level: 1 | 2 | 3 | 4 }
  content: InlineNode[]
}

// 内联节点
type InlineNode = TextNode | MentionNode

interface TextNode {
  type: "text"
  text: string
  marks?: Mark[]
}

type Mark =
  | { type: "bold" }
  | { type: "italic" }
  | { type: "underline" }
  | { type: "strike" }
  | { type: "code" }
  | { type: "link"; attrs: { href: string; target?: string } }
  | { type: "highlight"; attrs: { color: string } }
```

### 3.4 关键 API 类型

```typescript
// packages/shared/src/types/api.ts

// ===== 通用响应包装 =====
interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: {
    code: string        // e.g. "QUOTA_EXCEEDED", "DOCUMENT_NOT_FOUND"
    message: string     // 人类可读的错误描述
  }
}

// ===== 文档相关 =====
interface CreateDocumentRequest {
  title?: string
  templateId?: string   // 从模板创建时传入
}

interface UpdateDocumentRequest {
  title?: string
  content?: DocContent
}

interface DocumentListItem {
  id: string
  title: string
  wordCount: number
  status: "draft" | "published" | "archived"
  updatedAt: string     // ISO 8601
}

// ===== AI 内联操作 =====
type AiAction = "polish" | "expand" | "shorten" | "translate" | "correct"

interface AiInlineRequest {
  text: string
  action: AiAction
  tone?: "formal" | "casual" | "humorous" | "academic"
  targetLocale?: "zh-CN" | "en-US"    // 翻译目标语言
  documentContext?: string             // 所在文档的上下文（前后段落）
}

interface AiInlineResponse {
  result: string
  tokensUsed: number
}

// ===== AI 对话 =====
interface ChatRequest {
  conversationId?: string
  message: string
  documentId?: string      // 关联文档 ID（上下文感知）
}

// SSE 流式响应，事件类型：
// - "text-delta" → { delta: string }
// - "tool-call" → { name: string, args: unknown }
// - "finish"    → { conversationId: string, tokensUsed: number }
// - "error"     → { message: string }

// ===== 模板 =====
interface TemplateListItem {
  id: string
  key: string
  category: string
  title: string
  description: string
  icon: string
  isFavorite: boolean
}

interface TemplateGenerateRequest {
  templateId: string
  fieldValues: Record<string, string>   // { "project_name": "Q3 总结", ... }
}
```

---

## 4. 关键技术点

### 4.1 编辑器与 AI 的深度融合

这是整个产品最核心的技术挑战。需要解决的子问题：

#### 4.1.1 选中文本 → AI 操作 → 替换原文

```
用户选中文字 → 浮出 AI 菜单 → 选择操作（如"润色"）→ 
调用 /api/ai/polish → SSE 流式返回 → 编辑器中原位替换选中文字
```

**技术方案**：

```typescript
// apps/web/src/hooks/use-ai-inline.ts
export function useAiInline(editor: Editor | null) {
  const [isProcessing, setIsProcessing] = useState(false)

  const executeAiAction = useCallback(async (action: AiAction, tone?: string) => {
    if (!editor) return

    const { from, to } = editor.state.selection
    const selectedText = editor.state.doc.textBetween(from, to)

    if (!selectedText.trim()) return

    setIsProcessing(true)

    try {
      const response = await fetch('/api/ai/inline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: selectedText,
          action,
          tone,
          documentContext: getDocumentContext(editor, from, to),
        } satisfies AiInlineRequest),
      })

      const reader = response.body!.getReader()
      const decoder = new TextDecoder()
      let result = ''

      // 流式读取，逐步替换选中文字
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        result += decoder.decode(value, { stream: true })
      }

      // 用 AI 结果替换选中文字
      editor.chain().focus().deleteRange({ from, to }).insertContent(result).run()
    } catch (err) {
      toast.error('AI 操作失败，请重试')
    } finally {
      setIsProcessing(false)
    }
  }, [editor])

  return { executeAiAction, isProcessing }
}

// 获取选中文字周围的上下文（前后各 500 字）
function getDocumentContext(editor: Editor, from: number, to: number): string {
  const doc = editor.state.doc
  const contextBefore = doc.textBetween(Math.max(0, from - 500), from, '\n')
  const contextAfter = doc.textBetween(to, Math.min(doc.content.size, to + 500), '\n')
  return `...${contextBefore}[[[选中文字在此]]]${contextAfter}...`
}
```

#### 4.1.2 AI 对话侧的上下文感知

AI 对话面板需要感知当前编辑器内容，提供有针对性的建议：

```typescript
// apps/web/src/hooks/use-ai-chat.ts
import { useChat } from '@ai-sdk/react'

export function useAiChat(conversationId?: string, documentContent?: DocContent) {
  const chat = useChat({
    api: '/api/ai/chat',
    id: conversationId,
    body: {
      // 将当前文档的前 4000 字作为系统上下文注入
      documentContext: extractPlainText(documentContent).slice(0, 4000),
    },
  })

  // ... 返回 chat.messages, chat.input, chat.handleSubmit 等
  return chat
}
```

#### 4.1.3 一键插入编辑器

AI 对话中生成的内容需要插入到编辑器光标位置：

```typescript
// 在 chat-message.tsx 中
function InsertButton({ content, editor }: { content: string; editor: Editor | null }) {
  const handleInsert = () => {
    if (!editor) return
    // 在光标位置插入，如果编辑器为空则直接设置内容
    editor.chain().focus().insertContent(content).run()
    toast.success('已插入到编辑器')
  }

  return <Button onClick={handleInsert} size="sm">📥 插入编辑器</Button>
}
```

### 4.2 AI 服务的分层架构

```
┌─────────────────────────────────────────────────┐
│                 HTTP Route Layer                 │  ← 请求校验 + 认证
├─────────────────────────────────────────────────┤
│                 AI Service Layer                 │  ← 编排：选模型 + 拼 Prompt + 调 Provider
├────────────┬──────────────┬─────────────────────┤
│ Prompt Lib │ Quota Service │ Provider Factory    │  ← 各司其职
│ (模板)      │ (配额检查)     │ (Claude/OpenAI/...)  │
└────────────┴──────────────┴─────────────────────┘
```

```typescript
// apps/server/src/services/ai-service.ts

export class AiService {
  constructor(
    private quota: QuotaService,
    private router: ModelRouter,
    private prompts: PromptLibrary,
  ) {}

  async polish(input: {
    userId: string
    text: string
    tone: string
    locale: string
  }): Promise<ReadableStream> {
    // 1. 配额检查
    const allowed = await this.quota.checkAndReserve(input.userId, 'polish')
    if (!allowed) throw new QuotaExceededError()

    // 2. 选择模型
    const model = this.router.select({
      action: 'polish',
      textLength: input.text.length,
      locale: input.locale,
    })
    // → 短文本 + 中文 → claude-haiku-4-5
    // → 长文本 → claude-sonnet-4-6

    // 3. 获取 Prompt
    const systemPrompt = this.prompts.polish({ tone: input.tone, locale: input.locale })

    // 4. 调用模型（流式）
    const stream = await model.stream(systemPrompt, input.text)

    // 5. 记录用量（异步，不阻塞响应）
    stream.on('finish', (tokens) => {
      this.quota.log(input.userId, 'polish', tokens)
    })

    return stream
  }
}
```

### 4.3 Prompt 管理策略

#### 4.3.1 设计原则

- **分离关注点**：System Prompt（角色设定）+ 任务 Prompt（具体指令）+ 用户输入，三层分离
- **版本可控**：所有 Prompt 存放在代码仓库中，随代码一起版本管理
- **参数化**：语气、语言、长度等通过参数注入，不硬编码
- **中英文适配**：根据用户 locale 自动选择 Prompt 语言，但写作输出语言由用户指定

#### 4.3.2 Prompt 结构模板

```typescript
// apps/server/src/lib/prompts/polish.ts

interface PolishParams {
  tone?: 'formal' | 'casual' | 'humorous' | 'academic'
  locale: 'zh-CN' | 'en-US'
}

export function buildPolishPrompt(params: PolishParams) {
  const toneGuide = {
    formal: 'Use professional, respectful language. Avoid contractions and slang.',
    casual: 'Use conversational, friendly language. Contractions and everyday expressions are fine.',
    humorous: 'Add light humor and wit where appropriate. Keep it tasteful.',
    academic: 'Use scholarly language with precise terminology. Maintain objective tone.',
  }

  return {
    system: `You are an expert writing assistant. Your task is to polish the user's text.
Improve clarity, flow, and expression without changing the core meaning.
${toneGuide[params.tone || 'formal']}
Respond in the SAME language as the user's input. Return ONLY the polished text, no explanations.`,

    // 用户输入直接作为 user message 传入
  }
}
```

### 4.4 数据同步与离线策略

#### 4.4.1 自动保存架构

```
编辑器内容变化 → debounce(2s) → IndexedDB(本地) → API 同步(云端)
                                      │
                                      ▼
                                网络恢复后自动重试队列
```

```typescript
// apps/web/src/hooks/use-editor-sync.ts

const SYNC_DEBOUNCE_MS = 2000

export function useEditorSync(documentId: string, editor: Editor | null) {
  const localDb = useRef<LocalDocumentDB>(new LocalDocumentDB())
  const syncQueue = useRef<SyncQueue>(new SyncQueue())

  // 编辑器内容变化时
  useEffect(() => {
    if (!editor) return

    const handleUpdate = () => {
      const json = editor.getJSON()

      // 1. 立即写入 IndexedDB（不丢数据）
      localDb.current.save(documentId, json)

      // 2. 防抖后同步到云端
      debounce(() => {
        syncQueue.current.enqueue(documentId, json)
      }, SYNC_DEBOUNCE_MS)
    }

    editor.on('update', handleUpdate)
    return () => { editor.off('update', handleUpdate) }
  }, [editor, documentId])

  // 后台同步队列（自动重试 + 冲突处理）
  useEffect(() => {
    syncQueue.current.start({
      onConflict: (local, remote) => {
        // 冲突时保留两个版本
        return { strategy: 'keep-both', local, remote }
      },
      onError: (err, retry) => {
        if (retry < 3) return 'retry'
        return 'skip'  // 超过重试次数跳过，下次编辑时重试
      },
    })
  }, [])
}
```

#### 4.4.2 IndexedDB Schema（本地存储）

```typescript
// 浏览器端 IndexedDB 存储结构
interface LocalDB {
  documents: {
    key: string              // documentId
    value: {
      content: DocContent
      updatedAt: number      // Date.now() — 用于冲突检测
      synced: boolean        // 是否已同步到云端
    }
  }
  drafts: {
    key: string              // auto-generated local ID
    value: {
      content: DocContent
      title: string
      createdAt: number
    }
  }
}
```

### 4.5 内容安全

#### 4.5.1 多层过滤架构

```
用户输入 → 前端敏感词预检(轻量) → 后端内容安全API(深度) → AI模型 → 输出审核(后端) → 返回用户
```

```typescript
// apps/server/src/services/ai-service.ts

async function executeAiAction(input: AiRequest): Promise<AiResponse> {
  // 1. 输入检查
  const inputCheck = await contentSafety.check(input.text)
  if (!inputCheck.safe) {
    throw new ContentSafetyError(inputCheck.reason)
  }

  // 2. 调用 AI
  const result = await model.generate(prompt, input.text)

  // 3. 输出检查
  const outputCheck = await contentSafety.check(result.text)
  if (!outputCheck.safe) {
    // 输出违规时返回安全提示，而非直接拒绝
    return { text: 'AI 生成的内容因安全策略被过滤，请修改输入后重试。' }
  }

  return result
}
```

### 4.6 国际化 (i18n) 路由方案

```
# URL 结构
/                     → 302 重定向到 /zh-CN（默认语言）
/zh-CN                → 首页（中文）
/en-US                → 首页（英文）
/zh-CN/editor/[id]    → 编辑器（中文 UI）
/en-US/editor/[id]    → 编辑器（英文 UI）
/zh-CN/templates      → 模板库（中文 UI）
```

```typescript
// apps/web/src/middleware.ts
import createMiddleware from 'next-intl/middleware'

export default createMiddleware({
  locales: ['zh-CN', 'en-US'],
  defaultLocale: 'zh-CN',
  localeDetection: true,    // 自动检测浏览器语言
  localePrefix: 'always',   // 始终显示 /zh-CN 或 /en-US 前缀
})

export const config = {
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
}
```

### 4.7 安全认证流程

```
┌──────────┐         ┌──────────┐         ┌──────────┐
│  前端     │         │  Fastify │         │  PostgreSQL│
│ Next.js  │         │  Server  │         │  + Prisma  │
└────┬─────┘         └────┬─────┘         └────┬──────┘
     │                     │                    │
     │  POST /api/auth/login                     │
     │  {email, password}  │                    │
     │────────────────────▶│                    │
     │                     │ findUser(email)    │
     │                     │───────────────────▶│
     │                     │                    │
     │                     │ ◀───────────────── │
     │                     │ verify(password)   │
     │                     │                    │
     │ {accessToken,       │                    │
     │  refreshToken}      │                    │
     │ ◀────────────────── │                    │
     │                     │                    │
     │ store accessToken   │                    │
     │ in memory (zustand)  │                    │
     │                     │                    │
     │ 后续请求:            │                    │
     │ Authorization:      │                    │
     │ Bearer <accessToken>│                    │
     │────────────────────▶│                    │
     │                     │ verify JWT         │
     │                     │ extract userId     │
     │                     │                    │
```

- **Access Token**：JWT，有效期 15 分钟，存储在内存中（不存 localStorage，防 XSS）
- **Refresh Token**：HttpOnly Cookie，有效期 7 天，`/api/auth/refresh` 端点换取新 Access Token
- **密码策略**：bcrypt hash，cost factor = 12

### 4.8 性能优化要点

| 优化点 | 方案 | 预期效果 |
|--------|------|----------|
| **编辑器首屏** | Tiptap 动态导入 + Suspense | 减少初始 bundle 约 80KB |
| **文档列表** | TanStack Query `useInfiniteQuery` | 滚动分页加载，首屏 ≤ 20 条 |
| **模板库** | Next.js ISR，`revalidate: 3600` | 静态生成，CDN 缓存，秒开 |
| **AI 响应缓存** | Redis 缓存相同 Prompt 的结果 | 重复请求命中率预计 10-15% |
| **图片懒加载** | `loading="lazy"` + BlurHash 占位 | 减少首屏图片带宽 |
| **字体优化** | `next/font` + subset 中文字体 | 中文字体体积降低 70% |
| **长文档虚拟滚动** | `@tanstack/react-virtual` | 10 万字文档保持 60fps |

### 4.9 监控与告警

| 指标 | 工具 | 告警阈值 |
|------|------|----------|
| **API 错误率** | Pino + 日志聚合 | > 5% 触发告警 |
| **AI 调用延迟 (P95)** | 自定义 metrics | > 15s 触发告警 |
| **AI 调用失败率** | 自定义 metrics | > 10% 触发告警 |
| **用户活跃数** | 数据库查询 | 仅监控，不告警 |
| **AI 日消耗费用** | AiQuotaLog 聚合 | > $50/天 触发告警 |

---

## 附录：关键决策记录

| 决策 | 选项 A | 选项 B | 选择 | 理由 |
|------|--------|--------|------|------|
| Monorepo | Turborepo | pnpm workspace | pnpm workspace | 项目规模初期不需要 Turborepo 的复杂缓存 |
| 编辑器 | Tiptap | Slate.js | Tiptap | Slate.js 维护不稳定，Tiptap 插件生态更好 |
| 后端 | Express | Fastify | Fastify | TypeScript 原生支持更好，性能更优 |
| AI SDK | 直接调用 API | Vercel AI SDK | Vercel AI SDK | 统一流式处理和多模型接口 |
| 状态管理 | Redux | Zustand + TanStack Query | Zustand + TanStack Query | 更少的 boilerplate，服务端数据标准化 |
