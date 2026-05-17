# AI 裁判 · C盘版 (AiJudegeForDriveC) 设计文档

## 概述

一个 Windows 本地客户端工具，扫描 C 盘指定范围的目录，采集元数据后调用 AI 判断每个文件夹是否可以安全删除，给出结论和理由。

## 扫描范围（4 个区域，仅第一层目录）

| 区域 | 路径 | 说明 |
|------|------|------|
| C 盘根目录 | `C:\` | 如 Windows、Program Files、Program Files (x86)、Users、Temp 等 |
| 用户目录 | `C:\Users\<当前用户>\` | 如 Desktop、Documents、Downloads、AppData、.vscode 等 |
| AppData\Local | `C:\Users\<当前用户>\AppData\Local\` | 如 Microsoft、Google、Temp、pip、npm 等 |
| AppData\Roaming | `C:\Users\<当前用户>\AppData\Roaming\` | 如 Code、Discord、npm、pip 等 |

**不递归分析**，只取每个区域的第一层子目录。

## 元数据采集

每个文件夹采集以下信息：

| 字段 | 说明 | 获取方式 |
|------|------|---------|
| 完整路径 | 文件夹绝对路径 | `fs.readdir` |
| 文件夹大小 | 递归计算总大小 | PowerShell 或 `fs` 递归 |
| 创建时间 | 文件夹创建时间 | `fs.stat` → `birthtime` |
| 最后修改时间 | 最近修改时间 | `fs.stat` → `mtime` |
| 最后访问时间 | 最近访问时间 | `fs.stat` → `atime` |
| 直接子项数量 | 仅第一层的文件+文件夹数 | `fs.readdir` → `.length` |
| 文件属性 | System/Hidden/ReadOnly 等 | PowerShell `Get-Item -Force` |

## AI 调用

### 通信方式

直接 HTTP 请求，使用 OpenAI Chat Completions API 格式（兼容大多数 API 服务商）。

### 用户配置项

- API Endpoint URL（如 `https://api.openai.com/v1`）
- API Key
- Model 名称（如 `gpt-4o`、`claude-sonnet-4-6`、`deepseek-chat`）

### Prompt 设计

系统提示词将 AI 定位为 Windows 系统清理专家。每个文件夹发送一条消息，包含全部元数据，要求返回结构化 JSON：

```json
{
  "verdict": "safe" | "caution" | "danger" | "unknown",
  "confidence": 0.0 ~ 1.0,
  "reason": "一句话说明理由"
}
```

判断等级说明：

| 等级 | 含义 | 示例 |
|------|------|------|
| `safe` | 可以安全删除 | 临时文件、缓存目录 |
| `caution` | 删除前建议确认 | 某软件的数据目录，软件已卸载 |
| `danger` | 不建议删除 | 系统目录、正在使用的软件目录 |
| `unknown` | 信息不足无法判断 | 无法识别的文件夹名 |

### AI 调用时机

- 打开软件时自动扫描一次元数据，AI 结论走缓存
- 用户点击某个文件夹的"分析"按钮时触发 AI 调用
- 用户点击"全部刷新"时批量重新分析

## 缓存策略

### 存储

使用 SQLite（`better-sqlite3`）本地存储。

### 表结构

| 字段 | 类型 | 说明 |
|------|------|------|
| `folder_path` | TEXT PRIMARY KEY | 文件夹完整路径 |
| `folder_size` | INTEGER | 缓存时的文件夹大小（用于检测变化） |
| `verdict` | TEXT | safe / caution / danger / unknown |
| `confidence` | REAL | 0.0 ~ 1.0 |
| `reason` | TEXT | AI 给出的理由 |
| `analyzed_at` | INTEGER | 分析时间戳 (Unix ms) |

### 缓存逻辑

1. 启动时：扫描元数据 → 查缓存
2. 命中 + 未过期(7天) + 大小未变 → 直接展示缓存结论
3. 命中 + 已过期 或 大小变化 → 标记"已过期"，等用户手动刷新
4. 未命中 → 不自动调 AI，用户点"分析"后触发
5. 手动刷新 → 清该条目缓存 + 重新调 AI
6. 全部刷新 → 清所有缓存 + 重新分析

## 技术栈

| 层 | 技术 | 用途 |
|----|------|------|
| 框架 | Electron 30+ | 桌面应用框架 |
| UI | React 18 + TypeScript | 渲染进程 UI |
| CSS | Tailwind CSS + shadcn/ui | 样式和组件 |
| 状态 | Zustand | 轻量状态管理 |
| 构建 | Vite + Electron Builder | 前端构建 + .exe 打包 |
| 后端 | Node.js (Electron 主进程) + TypeScript | 扫描、AI 调用、缓存 |
| 数据库 | better-sqlite3 | 缓存持久化 |
| 存储 | electron-store | 用户设置、API Key |
| 安全 | safeStorage | API Key 加密存储 |

## 架构图

```
┌─────────────────────────────────────────────────┐
│                 Electron App                     │
│                                                 │
│  ┌─ 渲染进程 (React) ────────────────────────┐  │
│  │                                            │  │
│  │  Dashboard │ 目录树 │ 详情面板 │ 设置     │  │
│  │                                            │  │
│  └──────────── IPC ───────────────────────────┘  │
│                     │                            │
│  ┌─ 主进程 (Node.js) ────────────────────────┐  │
│  │                                            │  │
│  │  Scanner  →  SQLite Cache  →  AI HTTP      │  │
│  │                                            │  │
│  └────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────┘
```

## UI 布局

```
┌──────────────────────────────────────────────────┐
│  AI 裁判 · C盘版                    ⚙ 设置      │
├──────────────┬───────────────────────────────────┤
│              │                                   │
│  目录列表     │           详情面板                │
│              │                                   │
│  C:\         │  📁 C:\Windows                    │
│  ├ Windows   │  ─────────────────────────       │
│  ├ Program…  │  大小: 32 GB                      │
│  ├ Users     │  创建: 2024-06-15                 │
│  ├ Temp      │  修改: 2026-05-16                 │
│  │            │                                   │
│  Users\hmmer │  🔴 不建议删除                    │
│  ├ Desktop   │  这是 Windows 系统目录，          │
│  ├ Documen…  │  删除会导致系统无法启动。         │
│  ├ AppData   │  置信度: 0.98                     │
│  │            │  [刷新分析]                       │
│  AppData     │                                   │
│  ├ Local\..  │                                   │
│  └ Roaming\..│                                   │
│              │                                   │
└──────────────┴───────────────────────────────────┘
```

- 左侧：树形目录列表，verdict 颜色标记（绿/黄/红）
- 右侧：选中文件夹的元数据 + AI 结论
- 顶部栏：标题 + 设置入口

## 项目文件结构

```
AiJudegeForDriveC/
├── package.json
├── electron-builder.yml
├── tsconfig.json
├── vite.config.ts
├── src/
│   ├── main/                     ← 主进程
│   │   ├── index.ts              ← 入口，窗口创建
│   │   ├── scanner.ts            ← 目录扫描 + 元数据采集
│   │   ├── ai-client.ts          ← HTTP 调用 AI API
│   │   ├── cache.ts              ← SQLite 缓存管理
│   │   ├── ipc-handlers.ts       ← IPC 处理函数注册
│   │   └── paths.ts              ← 扫描目标路径常量
│   ├── preload/
│   │   └── index.ts              ← contextBridge 暴露 API
│   ├── renderer/                 ← 渲染进程
│   │   ├── index.html
│   │   ├── main.tsx              ← React 入口
│   │   ├── App.tsx
│   │   ├── globals.css           ← Tailwind 入口
│   │   ├── components/
│   │   │   ├── DirectoryTree.tsx  ← 左侧目录树
│   │   │   ├── DetailPanel.tsx   ← 右侧详情面板
│   │   │   ├── StatusBadge.tsx   ← 安全/谨慎/危险 标记
│   │   │   └── SettingsDialog.tsx ← 设置弹窗
│   │   ├── store.ts              ← Zustand 状态
│   │   └── types.ts              ← 渲染进程类型
│   └── shared/
│       └── types.ts              ← 两端共享类型定义
```
