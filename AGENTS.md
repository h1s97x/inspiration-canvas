# AGENTS.md

## 项目概览

灵感画布 — AI 图像生成 Web 应用。用户输入文本 prompt，后端调用 coze-coding-dev-sdk 的 ImageGenerationClient 生成图像，前端展示结果、支持预览和下载。支持文生图、图生图、连续生成等多种模式，提供模型选择、分辨率、水印、Prompt 优化等配置选项。

## 版本技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI 组件**: shadcn/ui (Radix UI)
- **Styling**: Tailwind CSS 4
- **AI SDK**: coze-coding-dev-sdk (ImageGenerationClient + S3Storage)

## 目录结构

```
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── generate/route.ts   # 后端图像生成 API (POST)
│   │   │   └── upload/route.ts      # 参考图片上传 API (POST)
│   │   ├── page.tsx                # 主页面（输入、配置面板、展示、历史）
│   │   ├── layout.tsx              # 根布局
│   │   ├── globals.css             # 全局样式 + 自定义动画
│   │   └── robots.ts
│   ├── components/ui/              # shadcn/ui 组件库
│   ├── hooks/
│   ├── lib/utils.ts
│   └── server.ts
├── DESIGN.md                       # 设计规范
└── package.json
```

## 构建与运行命令

- 开发：`pnpm dev`（端口由 DEPLOY_RUN_PORT 环境变量决定）
- 构建：`pnpm build`
- 生产启动：`pnpm start`
- 类型检查：`pnpm ts-check`
- Lint：`pnpm lint`

## API 接口

### POST /api/generate

- 请求体：`{ "prompt": string, "model?": string, "size?": string, "watermark?": boolean, "optimizePromptMode?": string, "image?": string | string[], "sequentialImageGeneration?": "auto" | "disabled", "sequentialImageGenerationMaxImages?": number }`
- 成功响应：`{ "success": true, "imageUrls": string[] }`
- 失败响应：`{ "success": false, "error": string }` 或 `{ "error": string }`
- 后端使用 `HeaderUtils.extractForwardHeaders` 转发请求头
- 支持自定义尺寸格式 `WIDTHxHEIGHT`（2560x1440 ~ 4096x4096）

### POST /api/upload

- 请求体：FormData，字段 `file` 为图片文件
- 支持格式：JPG、PNG、WebP、GIF，最大 10MB
- 成功响应：`{ "success": true, "url": string, "key": string }`
- 使用 S3Storage 上传到对象存储，返回签名 URL（1小时有效期）

## 核心功能说明

1. **输入区域**：Textarea 自适应高度，Enter 快速生成，Shift+Enter 换行
2. **配置面板**：可展开/收起，默认收起显示配置摘要
   - 模型选择：SeeDream v5.0 / v4.5
   - 分辨率：2K / 4K
   - 去除水印开关
   - Prompt 优化开关（optimizePromptMode: "standard"）
   - 连续生成模式（sequentialImageGeneration: "auto"，2-15 张）
   - 参考图片上传（图生图，最多 3 张）
3. **图像生成**：调用 `/api/generate`，展示加载骨架屏动画
4. **结果展示**：单图居中大图，多图网格布局；hover 浮层提示可预览
5. **图片预览**：Dialog 弹窗大图预览，含 prompt 回显、配置信息和下载按钮
6. **历史记录**：grid 布局展示已生成图片缩略图，hover 显示 prompt
7. **下载**：fetch + blob 模式，避免跨域 download 属性失效

## 编码规范

- TypeScript strict 模式，禁止隐式 any
- 后端 SDK 调用必须在 server-only 代码中，禁止客户端暴露
- Next.js Image 组件使用 `unoptimized` 处理外部图片 URL
- 错误处理：try-catch 包裹 API 调用，前端展示用户友好错误信息
- 参考图片上传使用 S3Storage，返回的 key 用于后续访问
