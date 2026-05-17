# AI 裁判 · C盘版 — 代码结构文档

## 目录结构

```
AiJudegeForDriveC/
├── package.json
├── electron-builder.yml
├── tsconfig.json
├── tsconfig.main.json
├── tsconfig.renderer.json
├── vite.config.ts
├── tailwind.config.ts
├── postcss.config.js
├── resources/                    ← 图标资源
│   └── icon.png
├── src/
│   ├── main/                     ← 主进程 (Node.js)
│   │   ├── index.ts              ← 入口：窗口创建、生命周期
│   │   ├── scanner.ts            ← 目录扫描 + 元数据采集
│   │   ├── ai-client.ts          ← AI HTTP 客户端
│   │   ├── cache.ts              ← SQLite 缓存管理
│   │   ├── settings.ts           ← 设置管理 (electron-store)
│   │   ├── ipc-handlers.ts       ← IPC 处理器注册
│   │   └── paths.ts              ← 扫描路径常量
│   ├── preload/
│   │   └── index.ts              ← contextBridge 安全 API
│   ├── renderer/                 ← 渲染进程 (React)
│   │   ├── index.html
│   │   ├── main.tsx              ← React 入口
│   │   ├── App.tsx               ← 根组件
│   │   ├── globals.css           ← Tailwind 样式
│   │   ├── api.ts                ← IPC 调用封装
│   │   ├── store.ts              ← Zustand 全局状态
│   │   ├── types.ts              ← 渲染进程类型
│   │   ├── hooks/
│   │   │   ├── useIpcEvents.ts   ← IPC 事件监听 hook
│   │   │   └── useAnalysis.ts    ← 分析相关逻辑 hook
│   │   └── components/
│   │       ├── DirectoryTree.tsx      ← 左侧目录树
│   │       ├── DirectoryNode.tsx      ← 单个树节点
│   │       ├── StatusBadge.tsx        ← verdict 状态圆点
│   │       ├── ScanProgress.tsx       ← 扫描进度条
│   │       ├── OverviewPanel.tsx      ← 概览面板
│   │       ├── DetailPanel.tsx        ← 右侧详情容器
│   │       ├── MetadataCard.tsx       ← 文件夹元数据卡片
│   │       ├── AnalysisCard.tsx       ← AI 分析结果卡片
│   │       ├── AnalysisPlaceholder.tsx ← 未分析占位
│   │       ├── AnalysisLoading.tsx    ← 分析中动画
│   │       ├── AnalysisError.tsx      ← 分析出错
│   │       ├── SettingsDialog.tsx     ← 设置弹窗
│   │       ├── ContextMenu.tsx        ← 右键菜单
│   │       ├── StatusBar.tsx          ← 底部状态栏
│   │       └── TitleBar.tsx           ← 自定义标题栏
│   └── shared/
│       └── types.ts              ← 两进程共享类型
```

---

## 主进程类图

```mermaid
classDiagram
    class App {
        -BrowserWindow mainWindow
        +init() void
        +createWindow() void
        +onReady() void
        +onAllWindowsClosed() void
    }

    class Scanner {
        -Set~string~ scannedPaths
        -AbortController abortController
        +scanAll() void
        +scanSingle(path: string) Promise~DirMetadata~
        +rescan() void
        +cancel() void
        -scanArea(rootPath: string) Promise~DirMetadata[]~
        -getMetadata(path: string) Promise~DirMetadata~
        -isReadable(path: string) Promise~boolean~
        -getAttributes(path: string) Promise~string~
    }

    class AIClient {
        -string endpoint
        -string apiKey
        -string model
        -AbortController abortController
        +analyze(metadata: DirMetadata) Promise~AnalysisResult~
        +analyzeBatch(metadatas: DirMetadata[], batchSize: number) void
        +cancel() void
        +testConnection(endpoint: string, key: string, model: string) Promise~TestResult~
        -buildPrompt(metadata: DirMetadata) ChatMessage[]
        -parseResponse(raw: string) AnalysisResult
        -validateResult(parsed: any) boolean
    }

    class CacheManager {
        -Database db
        +init() void
        +get(path: string) Promise~CacheEntry | null~
        +getBulk(paths: string[]) Promise~CacheEntry[]~
        +set(path: string, result: AnalysisResult, size: number) void
        +delete(paths: string[]) void
        +clear() number
        +stats() Promise~CacheStats~
        +isValid(entry: CacheEntry, currentSize: number) CacheStatus
        -migrate() void
    }

    class SettingsManager {
        -Store store
        +get() AppSettings
        +save(settings: Partial~AppSettings~) void
        +getApiKey() string
        +saveApiKey(key: string) void
        +isConfigured() boolean
    }

    class IPCHandler {
        -Scanner scanner
        -AIClient aiClient
        -CacheManager cache
        -SettingsManager settings
        +register(ipcMain) void
        -handleScanStart() void
        -handleScanSingle(event, args) void
        -handleAnalyzeSingle(event, args) void
        -handleAnalyzeAll() void
        -handleAnalyzeCancel() void
        -handleGetDetail(event, args) void
        -handleCacheClear() void
        -handleCacheStats() void
        -handleSettingsGet() void
        -handleSettingsSave(event, args) void
        -handleTestConnection(event, args) void
        -handleOpenExplorer(event, args) void
        -handleCopyClipboard(event, args) void
    }

    class Paths {
        +ROOT: string = "$C:\\"
        +USER: string = "$C:\\Users\\%USERNAME%"
        +APPDATA_LOCAL: string
        +APPDATA_ROAMING: string
        -WHITELIST: string[]
        +getScanAreas() ScanAreaConfig[]
        +isWhitelisted(path: string) boolean
    }

    App --> Scanner
    App --> IPCHandler
    App --> SettingsManager
    IPCHandler --> Scanner
    IPCHandler --> AIClient
    IPCHandler --> CacheManager
    IPCHandler --> SettingsManager
    Scanner --> Paths
    CacheManager --> SettingsManager: 获取缓存天数
    AIClient --> SettingsManager: 获取 API 配置
```

### 职责说明

| 类 | 职责 |
|----|------|
| **App** | Electron 生命周期管理，窗口创建，单例锁 |
| **Scanner** | 遍历 4 个区域第一层目录，采集元数据，判断可分析性 |
| **AIClient** | 封装 HTTP 请求，构建 prompt，解析 AI 返回，支持单次和批量 |
| **CacheManager** | SQLite CRUD，缓存有效性校验，过期判断 |
| **SettingsManager** | electron-store 读写，API Key safeStorage 加解密 |
| **IPCHandler** | 注册所有 IPC 通道，连接渲染进程请求和主进程服务 |
| **Paths** | 扫描路径常量，白名单配置，用户目录解析 |

---

## 渲染进程组件树

```
App
├── TitleBar                    ← 自定义标题栏
├── DirectoryTree              ← 左侧 40%
│   ├── ScanProgress            ← 扫描进度条（扫描时显示）
│   ├── [ScanButton]            ← 🔄 重新扫描 按钮
│   ├── [AnalyzeAllButton]      ← 🤖 全部分析 按钮
│   └── DirectoryNode[]         ← 递归树节点（可展开/收起）
│       └── StatusBadge         ← verdict 状态圆点
│
├── MainContent                ← 右侧 60%
│   ├── DetailPanel            ← 上半部分（固定）/ 概览面板
│   │   ├── OverviewPanel       ← 未选中目录时
│   │   ├── MetadataCard        ← 选中目录时，元数据展示
│   │   └── [OpenInExplorer]    ← 在资源管理器中打开
│   │
│   └── AnalysisPanel          ← 下半部分
│       ├── AnalysisPlaceholder ← 未分析状态
│       ├── AnalysisLoading     ← 分析中
│       ├── AnalysisCard        ← 分析完成
│       │   ├── VerdictHeader   ← 判定等级 + 色标
│       │   ├── ConfidenceBar   ← 置信度进度条
│       │   ├── DescriptionBlock
│       │   ├── ReasoningBlock
│       │   ├── RisksBlock
│       │   └── [CopyResult]    ← 复制结果
│       └── AnalysisError       ← 分析出错
│
├── StatusBar                  ← 底部状态栏
├── ContextMenu                ← 右键菜单（全局）
└── SettingsDialog             ← 设置弹窗（模态）
```

## 渲染进程组件依赖图

```mermaid
graph TB
    subgraph Entry
        App
    end

    subgraph Layout
        TitleBar
        StatusBar
        ContextMenu
        SettingsDialog
    end

    subgraph LeftPanel["左侧 40%"]
        DirectoryTree
        ScanProgress
        DirectoryNode
        StatusBadge
    end

    subgraph RightPanel["右侧 60%"]
        DetailPanel
        OverviewPanel
        MetadataCard
        AnalysisPanel
    end

    subgraph AnalysisStates["AI分析子组件"]
        AnalysisPlaceholder
        AnalysisLoading
        AnalysisCard
        AnalysisError
    end

    App --> TitleBar
    App --> DirectoryTree
    App --> DetailPanel
    App --> StatusBar
    App --> ContextMenu
    App --> SettingsDialog

    DirectoryTree --> ScanProgress
    DirectoryTree --> DirectoryNode
    DirectoryNode --> StatusBadge

    DetailPanel --> OverviewPanel
    DetailPanel --> MetadataCard
    DetailPanel --> AnalysisPanel

    AnalysisPanel --> AnalysisPlaceholder
    AnalysisPanel --> AnalysisLoading
    AnalysisPanel --> AnalysisCard
    AnalysisPanel --> AnalysisError

    App -.->|Zustand Store| DirectoryTree
    App -.->|Zustand Store| DetailPanel
    App -.->|Zustand Store| StatusBar
    App -.->|Zustand Store| SettingsDialog
```

---

## Zustand Store 状态结构

```typescript
interface AppState {
  // === 扫描状态 ===
  scanStatus: 'idle' | 'scanning' | 'done';
  scanProgress: { current: number; total: number } | null;
  directories: Map<string, DirEntry>;     // path → entry
  scanAreas: ScanAreaStatus[];            // 4 个区域的展开/收起

  // === 选中状态 ===
  selectedPath: string | null;

  // === 分析状态 ===
  analysisStatus: 'idle' | 'analyzing' | 'batch-analyzing';
  analyzingPath: string | null;           // 当前正在分析的单目录
  batchProgress: { total: number; completed: number } | null;

  // === Actions ===
  setScanStatus: (status) => void;
  setScanProgress: (progress) => void;
  addDirectories: (entries: DirEntry[]) => void;
  setSelectedPath: (path: string | null) => void;
  updateAnalysisResult: (path: string, result: AnalysisResult) => void;
  updateAnalysisResults: (results: AnalysisResult[]) => void;
  setAnalysisStatus: (status) => void;
  setBatchProgress: (progress) => void;
  clearAllResults: () => void;

  // === 缓存/设置相关 ===
  applyCachedResults: (results: CachedVerdict[]) => void;
}

interface DirEntry {
  path: string;
  area: ScanArea;
  metadata: DirMetadata;
  analyzable: boolean;
  unanalyzableReason?: string;
  analysis: AnalysisResult | null;  // null = 未分析
  cacheStatus: 'none' | 'valid' | 'expired' | 'invalid';
}
```

---

## 数据流图

```mermaid
flowchart TB
    subgraph Renderer["渲染进程"]
        Store[(Zustand Store)]
        UI[React Components]
        API[api.ts IPC 封装]
    end

    subgraph Main["主进程"]
        IPC[IPCHandler]
        SCN[Scanner]
        AI[AIClient]
        CM[CacheManager]
        SM[SettingsManager]
    end

    subgraph External["外部"]
        FS[(文件系统)]
        DB[(SQLite)]
        Config[(electron-store)]
        LLM[AI API]
    end

    UI <-->|订阅/更新| Store
    UI -->|调用| API
    API <-->|invoke/event| IPC

    IPC --> SCN
    IPC --> AI
    IPC --> CM
    IPC --> SM

    SCN --> FS
    AI --> LLM
    CM --> DB
    SM --> Config

    SCN -.->|stream| IPC
    AI -.->|result| IPC
    CM -.->|cache| IPC
```

---

## 主进程启动时序

```mermaid
sequenceDiagram
    participant OS
    participant Electron
    participant App
    participant SM as SettingsManager
    participant CM as CacheManager
    participant SCN as Scanner
    participant IPC as IPCHandler
    participant Win as BrowserWindow

    OS->>Electron: 启动应用
    Electron->>App: app.ready
    App->>SM: 加载设置
    SM-->>App: settings
    alt 未配置
        App->>Win: 创建窗口 + 触发显示设置弹窗
    else 已配置
        App->>CM: 初始化数据库
        CM-->>App: ready
        App->>SCN: 创建 Scanner
        App->>IPC: 创建 IPCHandler (注入 SCN, AI, CM, SM)
        App->>IPC: register()
        App->>Win: 创建窗口，加载 renderer
        Win-->>App: 'ready-to-show'
        App->>SCN: scanAll()
        Note over SCN: 流式推送扫描结果到渲染进程
    end
```
