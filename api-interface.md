# AI 裁判 · C盘版 — IPC 接口文档

## 概述

Electron 主进程与渲染进程通过 IPC (Inter-Process Communication) 通信。渲染进程通过 `contextBridge` 暴露的安全 API 调用主进程功能。

```
渲染进程 (React)  ── invoke ──→  主进程 (Node.js)
                  ←─ result ──
                  ←─ event  ──  (主进程主动推送)
```

---

## 一、渲染进程 → 主进程 (invoke)

### 1.1 扫描

#### `scan:start`

首次扫描 / 重新扫描全部 4 个区域。

```
Renderer.invoke('scan:start')
```

**返回**: 无返回值，主进程通过事件流式推送结果。

#### `scan:single`

扫描单个自定义路径（F10 深层分析用）。

```
Renderer.invoke('scan:single', { path: string })
```

**返回**:
```json
{
  "path": "D:\\SomeFolder\\Deep",
  "size": 524288000,
  "createdAt": "2025-03-10T08:00:00Z",
  "modifiedAt": "2026-05-15T18:30:00Z",
  "accessedAt": "2026-05-16T09:12:00Z",
  "childCount": 42,
  "attributes": "Directory, Hidden"
}
```

---

### 1.2 分析

#### `analyze:single`

分析单个文件夹。

```
Renderer.invoke('analyze:single', { path: string, force: boolean })
```

| 参数 | 类型 | 说明 |
|------|------|------|
| `path` | string | 文件夹完整路径 |
| `force` | boolean | true=跳过缓存强制调 AI |

**返回**:
```json
{
  "path": "C:\\Users\\hammer\\AppData\\Local\\Temp",
  "verdict": "safe",
  "confidence": 0.85,
  "description": "Windows 系统和应用程序的临时文件目录...",
  "reasoning": "该目录中的文件均为临时性质...",
  "risks": "极低。部分正在运行的安装程序可能引用...",
  "analyzedAt": 1715950320000,
  "fromCache": false,
  "tokenUsed": 450
}
```

#### `analyze:all`

触发全部分析。

```
Renderer.invoke('analyze:all')
```

**返回**: 无返回值，主进程通过事件流式推送进度和结果。

#### `analyze:cancel`

取消当前正在进行的分析（单个或批量）。

```
Renderer.invoke('analyze:cancel')
```

**返回**: `void`

---

### 1.3 详情

#### `detail:get`

获取单个文件夹的完整详情（元数据 + AI 结果，优先走缓存）。

```
Renderer.invoke('detail:get', { path: string })
```

**返回**:
```json
{
  "path": "C:\\Users\\hammer\\AppData\\Local\\Temp",
  "metadata": {
    "size": 2469606195,
    "createdAt": "2024-01-15T00:00:00Z",
    "modifiedAt": "2026-05-15T18:30:00Z",
    "accessedAt": "2026-05-17T09:12:00Z",
    "childCount": 156,
    "attributes": "Directory"
  },
  "analysis": {
    "verdict": "safe",
    "confidence": 0.85,
    "description": "...",
    "reasoning": "...",
    "risks": "...",
    "analyzedAt": 1715950320000,
    "fromCache": true,
    "expired": false
  },
  "analyzable": true,
  "unanalyzableReason": null
}
```

`analyzable: false` 时 `analysis` 为 null，`unanalyzableReason` 说明原因。

---

### 1.4 缓存

#### `cache:clear`

清除所有缓存。

```
Renderer.invoke('cache:clear')
```

**返回**: `{ deletedCount: 45 }`

#### `cache:stats`

获取缓存统计。

```
Renderer.invoke('cache:stats')
```

**返回**:
```json
{
  "totalCached": 45,
  "validCount": 40,
  "expiredCount": 5
}
```

---

### 1.5 设置

#### `settings:get`

获取所有设置。

```
Renderer.invoke('settings:get')
```

**返回**:
```json
{
  "endpoint": "https://api.openai.com/v1",
  "apiKey": "sk-••••pXqZ",
  "model": "gpt-4o",
  "cacheDays": 7,
  "showHidden": true,
  "showSystem": true,
  "autoScan": true,
  "theme": "system",
  "apiConfigured": true
}
```

API Key 返回脱敏版本 `sk-开头••••末尾4位`。

#### `settings:save`

保存设置。

```
Renderer.invoke('settings:save', {
  endpoint: string,
  apiKey: string,        // 完整 key，主进程加密存储
  model: string,
  cacheDays: number,
  showHidden: boolean,
  showSystem: boolean,
  autoScan: boolean,
  theme: 'dark' | 'light' | 'system'
})
```

**返回**: `{ success: true }`

#### `settings:test-connection`

测试 AI API 连接。

```
Renderer.invoke('settings:test-connection', {
  endpoint: string,
  apiKey: string,
  model: string
})
```

**返回**:
```json
{
  "success": true
}
```
或
```json
{
  "success": false,
  "error": "401 Unauthorized"
}
```

---

### 1.6 系统

#### `shell:open-explorer`

在资源管理器中打开文件夹。

```
Renderer.invoke('shell:open-explorer', { path: string })
```

**返回**: `void`

#### `clipboard:copy`

复制文本到剪贴板。

```
Renderer.invoke('clipboard:copy', { text: string })
```

**返回**: `void`

---

## 二、主进程 → 渲染进程 (event 推送)

### 2.1 扫描事件

#### `scan:progress`

扫描进度更新。

```json
{
  "current": 12,
  "total": 52,
  "area": "C:\\",
  "phase": "scanning"
}
```

#### `scan:directory`

单个目录元数据到达（重复推送直到扫描完）。

```json
{
  "path": "C:\\Windows",
  "area": "root",
  "metadata": {
    "size": 34359738368,
    "createdAt": "2024-06-15T00:00:00Z",
    "modifiedAt": "2026-05-16T12:00:00Z",
    "accessedAt": "2026-05-17T10:00:00Z",
    "childCount": 89,
    "attributes": "Directory, System, Hidden"
  },
  "analyzable": false,
  "unanalyzableReason": "系统关键目录",
  "cachedVerdict": null
}
```

#### `scan:complete`

扫描完成。

```json
{
  "totalDirectories": 52,
  "scanDuration": 3500
}
```

---

### 2.2 分析事件

#### `analysis:result`

单个分析结果。

```json
{
  "path": "C:\\Users\\hammer\\AppData\\Local\\Temp",
  "verdict": "safe",
  "confidence": 0.85,
  "description": "...",
  "reasoning": "...",
  "risks": "...",
  "analyzedAt": 1715950320000,
  "tokenUsed": 450
}
```

#### `analysis:batch-progress`

全部分析进度。

```json
{
  "total": 30,
  "completed": 12,
  "batchIndex": 3,
  "batchSize": 5
}
```

#### `analysis:batch-results`

一批分析结果。

```json
{
  "results": [
    { "path": "...", "verdict": "safe", ... },
    { "path": "...", "verdict": "caution", ... }
  ]
}
```

#### `analysis:batch-complete`

全部分析完成。

```json
{
  "totalAnalyzed": 30,
  "totalTokenUsed": 12500
}
```

#### `analysis:error`

分析出错。

```json
{
  "path": "C:\\SomeFolder",
  "error": "网络超时，请检查网络连接",
  "type": "network" // network | auth | rate_limit | format | unknown
}
```

---

### 2.3 缓存事件

#### `cache:restored`

启动时从缓存恢复的 verdict 列表。

```json
{
  "results": [
    { "path": "C:\\Windows", "verdict": "danger", "expired": false },
    { "path": "C:\\Temp", "verdict": "safe", "expired": false }
  ]
}
```

---

## 三、类型定义 (共享)

两进程共用 `src/shared/types.ts`：

```typescript
// 判定等级
type Verdict = 'safe' | 'caution' | 'danger' | 'unknown';

// 文件夹元数据
interface DirMetadata {
  path: string;
  size: number | null;        // null 表示未计算（WizTree 待优化）
  createdAt: string;          // ISO 8601
  modifiedAt: string;
  accessedAt: string;
  childCount: number;
  attributes: string;
}

// AI 分析结果
interface AnalysisResult {
  verdict: Verdict;
  confidence: number;         // 0.0 ~ 1.0
  description: string;
  reasoning: string;
  risks: string;
  analyzedAt: number;         // unix ms
  fromCache: boolean;
  expired: boolean;
  tokenUsed?: number;
}

// 扫描区域
type ScanArea = 'root' | 'user' | 'appdata-local' | 'appdata-roaming';

// 设置
interface AppSettings {
  endpoint: string;
  apiKey: string;
  model: string;
  cacheDays: number;
  showHidden: boolean;
  showSystem: boolean;
  autoScan: boolean;
  theme: 'dark' | 'light' | 'system';
  apiConfigured: boolean;
}

// 错误类型
type ErrorType = 'network' | 'auth' | 'rate_limit' | 'format' | 'timeout' | 'unknown';

// IPC 通道名
type IpcChannel =
  | 'scan:start' | 'scan:single' | 'scan:progress' | 'scan:directory' | 'scan:complete'
  | 'analyze:single' | 'analyze:all' | 'analyze:cancel'
  | 'analysis:result' | 'analysis:batch-progress' | 'analysis:batch-results'
  | 'analysis:batch-complete' | 'analysis:error'
  | 'detail:get'
  | 'cache:clear' | 'cache:stats' | 'cache:restored'
  | 'settings:get' | 'settings:save' | 'settings:test-connection'
  | 'shell:open-explorer' | 'clipboard:copy';
```

---

## 四、通信规则

1. **invoke** 是请求-响应模式，渲染进程调用 → 主进程返回
2. **event** 是主进程主动推送，渲染进程监听
3. 渲染进程不能直接访问 `fs`、`child_process`、`electron-store`，必须通过 IPC
4. API Key 在渲染进程中始终为脱敏形式，完整 Key 仅在主进程 safeStorage 中存在
5. 批量操作（扫描、全部分析）通过 event 流式推送进度，不阻塞 UI
