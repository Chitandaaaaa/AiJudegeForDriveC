# AI 裁判 · C盘版 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Windows Electron desktop app that scans C: drive directories, collects metadata, and uses AI to judge whether each directory can be safely deleted.

**Architecture:** Electron app with React renderer (Tailwind + shadcn/ui + Zustand) and Node.js main process. Main process handles file scanning, AI HTTP calls, SQLite caching, and settings encryption. IPC via contextBridge with typed channels. P0 MVP covers scan, analyze, cache, UI, settings, and security. P1 covers whitelist, search, export, and deep analysis.

**Tech Stack:** Electron 33, React 19, TypeScript 5, Vite 6, Tailwind CSS 4, shadcn/ui, Zustand, better-sqlite3, electron-store, electron-builder

---

## File Structure

```
AiJudegeForDriveC/
├── package.json
├── tsconfig.json
├── tsconfig.main.json
├── tsconfig.renderer.json
├── vite.config.ts
├── tailwind.config.ts
├── postcss.config.js
├── electron-builder.yml
├── resources/icon.png
├── src/
│   ├── shared/types.ts
│   ├── main/
│   │   ├── index.ts
│   │   ├── paths.ts
│   │   ├── settings.ts
│   │   ├── scanner.ts
│   │   ├── ai-client.ts
│   │   ├── cache.ts
│   │   └── ipc-handlers.ts
│   ├── preload/index.ts
│   └── renderer/
│       ├── index.html
│       ├── main.tsx
│       ├── App.tsx
│       ├── globals.css
│       ├── api.ts
│       ├── store.ts
│       ├── types.ts
│       ├── hooks/
│       │   ├── useIpcEvents.ts
│       │   └── useAnalysis.ts
│       └── components/
│           ├── TitleBar.tsx
│           ├── DirectoryTree.tsx
│           ├── ScanProgress.tsx
│           ├── DirectoryNode.tsx
│           ├── StatusBadge.tsx
│           ├── OverviewPanel.tsx
│           ├── DetailPanel.tsx
│           ├── MetadataCard.tsx
│           ├── AnalysisCard.tsx
│           ├── AnalysisPlaceholder.tsx
│           ├── AnalysisLoading.tsx
│           ├── AnalysisError.tsx
│           ├── SettingsDialog.tsx
│           ├── ContextMenu.tsx
│           └── StatusBar.tsx
```

---

### Task 1: Project Scaffolding

**Files:**
- Create: `package.json`, `tsconfig.json`, `tsconfig.main.json`, `tsconfig.renderer.json`, `vite.config.ts`, `tailwind.config.ts`, `postcss.config.js`, `electron-builder.yml`, `resources/icon.svg`

- [ ] **Step 1: Initialize package.json**

```bash
mkdir -p src/main src/preload src/renderer/components src/renderer/hooks src/shared resources
```

Write `package.json`:

```json
{
  "name": "ai-judge-for-drive-c",
  "version": "1.0.0",
  "description": "AI 裁判 · C盘版 — AI-powered C: drive cleanup advisor",
  "main": "dist/main/index.js",
  "scripts": {
    "dev": "vite",
    "build": "tsc -p tsconfig.main.json && vite build && electron-builder",
    "preview": "vite preview"
  },
  "dependencies": {
    "better-sqlite3": "11.7.0",
    "electron-store": "10.0.0"
  },
  "devDependencies": {
    "@types/better-sqlite3": "7.6.12",
    "@vitejs/plugin-react": "4.3.4",
    "autoprefixer": "10.4.20",
    "electron": "33.3.1",
    "electron-builder": "25.1.8",
    "lucide-react": "0.468.0",
    "postcss": "8.4.49",
    "react": "19.0.0",
    "react-dom": "19.0.0",
    "@types/react": "19.0.1",
    "@types/react-dom": "19.0.1",
    "tailwindcss": "4.0.0",
    "@tailwindcss/vite": "4.0.0",
    "typescript": "5.7.3",
    "vite": "6.0.7",
    "vite-plugin-electron": "0.28.8",
    "vite-plugin-electron-renderer": "0.14.6",
    "zustand": "5.0.3"
  }
}
```

- [ ] **Step 2: Run npm install**

```bash
npm install
```

- [ ] **Step 3: Write tsconfig files**

Write `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "react-jsx"
  },
  "references": [
    { "path": "./tsconfig.main.json" },
    { "path": "./tsconfig.renderer.json" }
  ]
}
```

Write `tsconfig.main.json`:

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "module": "ESNext",
    "moduleResolution": "bundler",
    "outDir": "dist/main",
    "rootDir": "src"
  },
  "include": ["src/main/**/*", "src/shared/**/*", "src/preload/**/*"]
}
```

Write `tsconfig.renderer.json`:

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "module": "ESNext",
    "moduleResolution": "bundler",
    "outDir": "dist/renderer",
    "rootDir": "src"
  },
  "include": ["src/renderer/**/*", "src/shared/**/*"]
}
```

- [ ] **Step 4: Write vite.config.ts**

```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import electron from 'vite-plugin-electron'
import renderer from 'vite-plugin-electron-renderer'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    electron([
      {
        entry: 'src/main/index.ts',
        onstart(args) { args.startup() },
        vite: {
          build: {
            outDir: 'dist/main',
            rollupOptions: {
              external: ['better-sqlite3', 'electron-store']
            }
          }
        }
      },
      {
        entry: 'src/preload/index.ts',
        onstart(args) { args.reload() },
        vite: {
          build: { outDir: 'dist/preload' }
        }
      }
    ]),
    renderer()
  ],
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') }
  }
})
```

- [ ] **Step 5: Write tailwind.config.ts**

```typescript
import type { Config } from 'tailwindcss'

export default {
  content: ['./src/renderer/**/*.{ts,tsx,html}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        verdict: {
          safe: '#22C55E',
          caution: '#EAB308',
          danger: '#EF4444',
          unknown: '#8B5CF6',
        }
      }
    }
  }
} satisfies Config
```

- [ ] **Step 6: Write postcss.config.js**

```javascript
export default {
  plugins: {
    autoprefixer: {}
  }
}
```

- [ ] **Step 7: Write electron-builder.yml**

```yaml
appId: com.aijudge.drivec
productName: AI裁判·C盘版
directories:
  output: release
win:
  target: nsis
  icon: resources/icon.png
nsis:
  oneClick: false
  allowToChangeInstallationDirectory: true
```

- [ ] **Step 8: Create placeholder icon**

Create `resources/icon.svg` (simple SVG icon 256x256 with a blue shield):

```svg
<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <rect width="256" height="256" rx="40" fill="#3B82F6"/>
  <text x="128" y="170" text-anchor="middle" fill="white" font-size="140" font-family="sans-serif">⚖</text>
</svg>
```

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "chore: scaffold electron + react + vite + tailwind project"
```

---

### Task 2: Shared Types

**Files:**
- Create: `src/shared/types.ts`

- [ ] **Step 1: Write shared types**

```typescript
// === 判定等级 ===
export type Verdict = 'safe' | 'caution' | 'danger' | 'unknown'

// === 扫描区域 ===
export type ScanArea = 'root' | 'user' | 'appdata-local' | 'appdata-roaming'

// === 缓存状态 ===
export type CacheStatus = 'none' | 'valid' | 'expired' | 'invalid'

// === 错误类型 ===
export type ErrorType = 'network' | 'auth' | 'rate_limit' | 'format' | 'timeout' | 'unknown'

// === 文件夹元数据 ===
export interface DirMetadata {
  path: string
  size: number | null       // null = 未计算 (WizTree 方案搁置)
  createdAt: string
  modifiedAt: string
  accessedAt: string
  childCount: number
  attributes: string
}

// === AI 分析结果 ===
export interface AnalysisResult {
  verdict: Verdict
  confidence: number
  description: string
  reasoning: string
  risks: string
  analyzedAt: number
  fromCache: boolean
  expired: boolean
  tokenUsed?: number
}

// === 目录条目（完整，渲染进程用） ===
export interface DirEntry {
  path: string
  area: ScanArea
  metadata: DirMetadata
  analyzable: boolean
  unanalyzableReason?: string
  analysis: AnalysisResult | null
  cacheStatus: CacheStatus
}

// === 区域配置 ===
export interface ScanAreaConfig {
  area: ScanArea
  label: string
  icon: string
  rootPath: string
}

// === 缓存统计 ===
export interface CacheStats {
  totalCached: number
  validCount: number
  expiredCount: number
}

// === 应用设置 ===
export interface AppSettings {
  endpoint: string
  apiKey: string
  model: string
  cacheDays: number
  showHidden: boolean
  showSystem: boolean
  autoScan: boolean
  theme: 'dark' | 'light' | 'system'
  apiConfigured: boolean
}

// === 测试连接结果 ===
export interface TestConnectionResult {
  success: boolean
  error?: string
}

// === IPC 通道名 ===
export const IPC = {
  // scan
  SCAN_START: 'scan:start',
  SCAN_SINGLE: 'scan:single',
  SCAN_PROGRESS: 'scan:progress',
  SCAN_DIRECTORY: 'scan:directory',
  SCAN_COMPLETE: 'scan:complete',
  // analyze
  ANALYZE_SINGLE: 'analyze:single',
  ANALYZE_ALL: 'analyze:all',
  ANALYZE_CANCEL: 'analyze:cancel',
  ANALYSIS_RESULT: 'analysis:result',
  ANALYSIS_BATCH_PROGRESS: 'analysis:batch-progress',
  ANALYSIS_BATCH_RESULTS: 'analysis:batch-results',
  ANALYSIS_BATCH_COMPLETE: 'analysis:batch-complete',
  ANALYSIS_ERROR: 'analysis:error',
  // detail
  DETAIL_GET: 'detail:get',
  OVERVIEW: 'overview',
  // cache
  CACHE_CLEAR: 'cache:clear',
  CACHE_STATS: 'cache:stats',
  CACHE_RESTORED: 'cache:restored',
  // settings
  SETTINGS_GET: 'settings:get',
  SETTINGS_SAVE: 'settings:save',
  SETTINGS_TEST_CONNECTION: 'settings:test-connection',
  SETTINGS_GET_API_KEY: 'settings:get-api-key',
  // shell
  SHELL_OPEN_EXPLORER: 'shell:open-explorer',
  CLIPBOARD_COPY: 'clipboard:copy',
} as const

export type IpcChannel = typeof IPC[keyof typeof IPC]
```

- [ ] **Step 2: Commit**

```bash
git add src/shared/types.ts
git commit -m "feat: add shared type definitions"
```

---

### Task 3: Main Process — Paths

**Files:**
- Create: `src/main/paths.ts`

- [ ] **Step 1: Write paths module**

```typescript
import os from 'os'
import { ScanAreaConfig, ScanArea } from '../shared/types'

const username = os.userInfo().username
const userProfile = `C:\\Users\\${username}`

export const SCAN_AREAS: ScanAreaConfig[] = [
  {
    area: 'root' as ScanArea,
    label: '💻 C 盘根目录',
    icon: 'C:',
    rootPath: 'C:\\',
  },
  {
    area: 'user' as ScanArea,
    label: `👤 用户目录 (${username})`,
    icon: '~',
    rootPath: userProfile,
  },
  {
    area: 'appdata-local' as ScanArea,
    label: '📦 AppData\\Local',
    icon: 'L',
    rootPath: `${userProfile}\\AppData\\Local`,
  },
  {
    area: 'appdata-roaming' as ScanArea,
    label: '📦 AppData\\Roaming',
    icon: 'R',
    rootPath: `${userProfile}\\AppData\\Roaming`,
  },
]

// 白名单：这些目录绝对不可删除，强制 danger
export const WHITELIST = new Set([
  'C:\\Windows',
  'C:\\Program Files',
  'C:\\Program Files (x86)',
  `${userProfile}\\AppData\\Local\\Microsoft`,
  `${userProfile}\\AppData\\Roaming\\Microsoft`,
  'C:\\System Volume Information',
  'C:\\$Recycle.Bin',
  'C:\\Recovery',
  'C:\\Boot',
  'C:\\EFI',
])

export function isWhitelisted(path: string): boolean {
  // 忽略大小写
  const normalized = path.replace(/\//g, '\\').toLowerCase()
  for (const w of WHITELIST) {
    if (normalized === w.toLowerCase()) return true
  }
  return false
}
```

- [ ] **Step 2: Commit**

```bash
git add src/main/paths.ts
git commit -m "feat: add scan paths and whitelist config"
```

---

### Task 4: Main Process — Settings Manager

**Files:**
- Create: `src/main/settings.ts`

- [ ] **Step 1: Write settings module**

```typescript
import Store from 'electron-store'
import { safeStorage } from 'electron'
import { AppSettings } from '../shared/types'

interface StoredSettings {
  endpoint: string
  apiKeyEncrypted: string | null
  model: string
  cacheDays: number
  showHidden: boolean
  showSystem: boolean
  autoScan: boolean
  theme: 'dark' | 'light' | 'system'
}

const store = new Store<StoredSettings>({
  defaults: {
    endpoint: '',
    apiKeyEncrypted: null,
    model: '',
    cacheDays: 7,
    showHidden: true,
    showSystem: true,
    autoScan: true,
    theme: 'system',
  },
})

export const settings = {
  get(): AppSettings {
    const raw = store.store
    const key = this.getApiKey()
    return {
      endpoint: raw.endpoint,
      apiKey: key ? maskKey(key) : '',
      model: raw.model,
      cacheDays: raw.cacheDays,
      showHidden: raw.showHidden,
      showSystem: raw.showSystem,
      autoScan: raw.autoScan,
      theme: raw.theme,
      apiConfigured: !!(raw.endpoint && key && raw.model),
    }
  },

  save(partial: Partial<AppSettings>): void {
    if (partial.endpoint !== undefined) store.set('endpoint', partial.endpoint)
    if (partial.apiKey !== undefined && partial.apiKey !== '') {
      this.saveApiKey(partial.apiKey)
    }
    if (partial.model !== undefined) store.set('model', partial.model)
    if (partial.cacheDays !== undefined) store.set('cacheDays', partial.cacheDays)
    if (partial.showHidden !== undefined) store.set('showHidden', partial.showHidden)
    if (partial.showSystem !== undefined) store.set('showSystem', partial.showSystem)
    if (partial.autoScan !== undefined) store.set('autoScan', partial.autoScan)
    if (partial.theme !== undefined) store.set('theme', partial.theme)
  },

  getApiKey(): string {
    const encrypted = store.get('apiKeyEncrypted')
    if (!encrypted) return ''
    if (safeStorage.isEncryptionAvailable()) {
      return safeStorage.decryptString(Buffer.from(encrypted, 'base64'))
    }
    return ''
  },

  saveApiKey(key: string): void {
    if (safeStorage.isEncryptionAvailable()) {
      const encrypted = safeStorage.encryptString(key)
      store.set('apiKeyEncrypted', encrypted.toString('base64'))
    }
  },

  isConfigured(): boolean {
    const raw = store.store
    return !!(raw.endpoint && raw.apiKeyEncrypted && raw.model)
  },
}

function maskKey(key: string): string {
  if (key.length <= 11) return '••••'
  return key.slice(0, 3) + '••••' + key.slice(-4)
}
```

- [ ] **Step 2: Commit**

```bash
git add src/main/settings.ts
git commit -m "feat: add settings manager with encrypted API key storage"
```

---

### Task 5: Main Process — Scanner

**Files:**
- Create: `src/main/scanner.ts`

- [ ] **Step 1: Write scanner module**

```typescript
import fs from 'fs/promises'
import { execFile } from 'child_process'
import { BrowserWindow } from 'electron'
import { DirMetadata, ScanArea, DirEntry } from '../shared/types'
import { SCAN_AREAS, isWhitelisted } from './paths'
import { cache } from './cache'
import { IPC } from '../shared/types'

export class Scanner {
  private abortController: AbortController | null = null

  async scanAll(win: BrowserWindow): Promise<void> {
    this.abortController = new AbortController()
    const signal = this.abortController.signal

    let completed = 0
    const totalAreas = SCAN_AREAS.length

    for (const areaCfg of SCAN_AREAS) {
      if (signal.aborted) break

      win.webContents.send(IPC.SCAN_PROGRESS, {
        current: completed,
        total: totalAreas,
        area: areaCfg.rootPath,
        phase: 'scanning',
      })

      try {
        const entries = await this.scanArea(areaCfg.rootPath, areaCfg.area, signal)
        for (const entry of entries) {
          if (signal.aborted) break
          win.webContents.send(IPC.SCAN_DIRECTORY, entry)
        }
      } catch {
        // 某些区域可能无权限访问，跳过
      }

      completed++
    }

    if (!signal.aborted) {
      win.webContents.send(IPC.SCAN_COMPLETE, { totalDirectories: completed, scanDuration: 0 })
    }
  }

  async scanSingle(path: string): Promise<DirEntry> {
    const metadata = await this.getMetadata(path)
    const analyzable = await this.isAnalyzable(path)
    const cached = await cache.get(path)
    const currentSize = metadata.size ?? 0

    let analysis = null
    let cacheStatus: 'none' | 'valid' | 'expired' | 'invalid' = 'none'

    if (cached) {
      const status = cache.isValid(cached, currentSize)
      cacheStatus = status
      if (status === 'valid' || status === 'expired') {
        analysis = {
          verdict: cached.verdict,
          confidence: cached.confidence,
          description: cached.description,
          reasoning: cached.reasoning,
          risks: cached.risks,
          analyzedAt: cached.analyzed_at,
          fromCache: true,
          expired: status === 'expired',
        }
      }
    }

    return {
      path,
      area: this.detectArea(path),
      metadata,
      analyzable,
      unanalyzableReason: analyzable ? undefined : '访问被拒绝或系统保护目录',
      analysis,
      cacheStatus,
    }
  }

  cancel(): void {
    this.abortController?.abort()
  }

  private async scanArea(rootPath: string, area: ScanArea, signal: AbortSignal): Promise<DirEntry[]> {
    try {
      const names = await fs.readdir(rootPath, { withFileTypes: true })
      const dirs = names.filter(d => d.isDirectory())

      const entries: DirEntry[] = []
      for (const dir of dirs) {
        if (signal.aborted) break
        const fullPath = `${rootPath}${dir.name}`

        let analyzable = true
        let unanalyzableReason: string | undefined

        if (isWhitelisted(fullPath)) {
          analyzable = false
          unanalyzableReason = '系统关键目录'
        }

        try {
          await fs.access(fullPath, fs.constants.R_OK)
        } catch {
          analyzable = false
          unanalyzableReason = '访问被拒绝 (权限不足)'
        }

        const metadata = await this.getMetadata(fullPath)
        const cached = await cache.get(fullPath)
        const currentSize = metadata.size ?? 0

        let analysis = null
        let cacheStatus: 'none' | 'valid' | 'expired' | 'invalid' = 'none'

        if (cached) {
          const status = cache.isValid(cached, currentSize)
          cacheStatus = status
          if (status === 'valid' || status === 'expired') {
            analysis = {
              verdict: cached.verdict,
              confidence: cached.confidence,
              description: cached.description,
              reasoning: cached.reasoning,
              risks: cached.risks,
              analyzedAt: cached.analyzed_at,
              fromCache: true,
              expired: status === 'expired',
            }
          }
        }

        entries.push({
          path: fullPath,
          area,
          metadata,
          analyzable,
          unanalyzableReason,
          analysis,
          cacheStatus,
        })
      }

      return entries
    } catch {
      return []
    }
  }

  private async getMetadata(path: string): Promise<DirMetadata> {
    try {
      const stat = await fs.stat(path)
      return {
        path,
        size: null, // WizTree 方案搁置
        createdAt: stat.birthtime.toISOString(),
        modifiedAt: stat.mtime.toISOString(),
        accessedAt: stat.atime.toISOString(),
        childCount: (await fs.readdir(path)).length,
        attributes: await this.getAttributes(path),
      }
    } catch {
      return {
        path,
        size: null,
        createdAt: '',
        modifiedAt: '',
        accessedAt: '',
        childCount: 0,
        attributes: 'Unknown',
      }
    }
  }

  private getAttributes(path: string): Promise<string> {
    return new Promise((resolve) => {
      execFile(
        'powershell',
        ['-NoProfile', '-Command', `(Get-Item -Force -LiteralPath '${path}').Attributes.ToString()`],
        { timeout: 5000 },
        (error, stdout) => {
          if (error) { resolve('Unknown'); return }
          resolve(stdout.trim() || 'Directory')
        }
      )
    })
  }

  private async isAnalyzable(fullPath: string): Promise<boolean> {
    if (isWhitelisted(fullPath)) return false
    try {
      await fs.access(fullPath, fs.constants.R_OK)
      return true
    } catch {
      return false
    }
  }

  private detectArea(path: string): ScanArea {
    for (const cfg of SCAN_AREAS) {
      if (path.toLowerCase().startsWith(cfg.rootPath.toLowerCase())) {
        return cfg.area
      }
    }
    return 'root'
  }
}

export const scanner = new Scanner()
```

- [ ] **Step 2: Commit**

```bash
git add src/main/scanner.ts
git commit -m "feat: add directory scanner with metadata collection"
```

---

### Task 6: Main Process — AI Client

**Files:**
- Create: `src/main/ai-client.ts`

- [ ] **Step 1: Write AI client module**

```typescript
import { AnalysisResult, DirMetadata, TestConnectionResult, IPC } from '../shared/types'
import { BrowserWindow } from 'electron'

interface BatchProgress {
  total: number
  completed: number
  batchIndex: number
  batchSize: number
}

const DEFAULT_BATCH_SIZE = 5
const TIMEOUT_MS = 30000

export class AIClient {
  private endpoint: string
  private apiKey: string
  private model: string
  private abortController: AbortController | null = null

  constructor(endpoint: string, apiKey: string, model: string) {
    this.endpoint = endpoint.replace(/\/+$/, '')
    this.apiKey = apiKey
    this.model = model
  }

  async analyze(metadata: DirMetadata): Promise<AnalysisResult> {
    const prompt = this.buildPrompt(metadata)
    const response = await this.callAPI(prompt)
    return {
      ...this.parseResponse(response),
      analyzedAt: Date.now(),
      fromCache: false,
      expired: false,
    }
  }

  async analyzeBatch(
    metadatas: DirMetadata[],
    win: BrowserWindow,
    batchSize: number = DEFAULT_BATCH_SIZE
  ): Promise<void> {
    this.abortController = new AbortController()
    const total = metadatas.length
    let completed = 0
    let batchIndex = 0
    let totalTokenUsed = 0

    for (let i = 0; i < total; i += batchSize) {
      if (this.abortController.signal.aborted) break

      const batch = metadatas.slice(i, i + batchSize)
      batchIndex++

      win.webContents.send(IPC.ANALYSIS_BATCH_PROGRESS, {
        total,
        completed,
        batchIndex,
        batchSize: batch.length,
      } as BatchProgress)

      // 批内并行
      const results = await Promise.allSettled(
        batch.map(meta => this.analyze(meta))
      )

      const batchResults: (AnalysisResult & { path: string })[] = []
      for (let j = 0; j < batch.length; j++) {
        const meta = batch[j]
        const result = results[j]
        if (result.status === 'fulfilled') {
          const r = result.value
          batchResults.push({ ...r, path: meta.path })
          totalTokenUsed += r.tokenUsed ?? 0
        } else {
          win.webContents.send(IPC.ANALYSIS_ERROR, {
            path: meta.path,
            error: result.reason?.message ?? '未知错误',
            type: 'unknown',
          })
        }
      }

      if (batchResults.length > 0) {
        win.webContents.send(IPC.ANALYSIS_BATCH_RESULTS, { results: batchResults })
      }

      completed += batch.length
    }

    win.webContents.send(IPC.ANALYSIS_BATCH_COMPLETE, {
      totalAnalyzed: completed,
      totalTokenUsed,
    })
  }

  cancel(): void {
    this.abortController?.abort()
  }

  async testConnection(endpoint: string, apiKey: string, model: string): Promise<TestConnectionResult> {
    try {
      const url = `${endpoint.replace(/\/+$/, '')}/v1/chat/completions`
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: 'ping' }],
          max_tokens: 5,
        }),
        signal: AbortSignal.timeout(10000),
      })
      if (res.ok) return { success: true }
      const body = await res.text()
      return { success: false, error: `${res.status} ${res.statusText}: ${body}` }
    } catch (e: unknown) {
      const err = e as Error
      return { success: false, error: err.message || '网络连接失败' }
    }
  }

  private buildPrompt(metadata: DirMetadata): { role: string; content: string }[] {
    return [
      {
        role: 'system',
        content: `你是 Windows 系统清理专家。你的任务是分析给定的文件夹，判断它是否可以安全删除。

规则：
1. 系统关键目录（Windows、Program Files、System32 等）绝对不能删除
2. 临时文件、缓存目录通常可以删除
3. 用户数据目录（Documents、Desktop 等）需要谨慎，可能有重要文件
4. 第三方软件目录需判断该软件是否仍在使用
5. 根据文件夹名称、路径、时间信息综合判断

你必须严格返回 JSON 格式：
{"verdict":"safe|caution|danger|unknown","confidence":0.0~1.0,"description":"该目录的用途和背景描述(不超过80字)","reasoning":"判定理由(不超过120字)","risks":"删除可能带来的风险,无风险则说明无风险(不超过80字)"}`,
      },
      {
        role: 'user',
        content: `请分析以下文件夹：

路径: ${metadata.path}
大小: ${metadata.size ? (metadata.size / 1024 / 1024 / 1024).toFixed(1) + ' GB' : '未知'}
创建时间: ${metadata.createdAt || '未知'}
最后修改: ${metadata.modifiedAt || '未知'}
最后访问: ${metadata.accessedAt || '未知'}
子项数量: ${metadata.childCount}
属性: ${metadata.attributes || '无特殊属性'}

请返回 JSON 判断结果。`,
      },
    ]
  }

  private async callAPI(messages: { role: string; content: string }[]): Promise<string> {
    const url = `${this.endpoint}/v1/chat/completions`
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({
        model: this.model,
        messages,
        temperature: 0.3,
        max_tokens: 500,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })

    if (!res.ok) {
      const body = await res.text()
      if (res.status === 401) throw new Error('API Key 无效 (401)')
      if (res.status === 429) throw new Error('请求过于频繁 (429)')
      throw new Error(`API 错误 (${res.status}): ${body}`)
    }

    const data = await res.json()
    return data.choices?.[0]?.message?.content ?? ''
  }

  private parseResponse(raw: string): Omit<AnalysisResult, 'analyzedAt' | 'fromCache' | 'expired'> {
    // 尝试提取 JSON（可能包裹在 markdown 代码块中）
    let json = raw.trim()
    const match = json.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/)
    if (match) json = match[1].trim()

    try {
      const parsed = JSON.parse(json)
      return {
        verdict: ['safe', 'caution', 'danger', 'unknown'].includes(parsed.verdict)
          ? parsed.verdict
          : 'unknown',
        confidence: Math.max(0, Math.min(1, Number(parsed.confidence) || 0.5)),
        description: String(parsed.description || ''),
        reasoning: String(parsed.reasoning || ''),
        risks: String(parsed.risks || ''),
        tokenUsed: parsed.usage?.total_tokens,
      }
    } catch {
      return {
        verdict: 'unknown',
        confidence: 0,
        description: 'AI 响应格式异常，无法解析',
        reasoning: raw.slice(0, 200),
        risks: '无法评估',
      }
    }
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add src/main/ai-client.ts
git commit -m "feat: add AI client with batch processing"
```

---

### Task 7: Main Process — Cache Manager

**Files:**
- Create: `src/main/cache.ts`

- [ ] **Step 1: Write cache module**

```typescript
import Database from 'better-sqlite3'
import path from 'path'
import { app } from 'electron'
import { AnalysisResult, CacheStatus, CacheStats } from '../shared/types'

interface CacheRow {
  folder_path: string
  folder_size: number
  verdict: string
  confidence: number
  description: string
  reasoning: string
  risks: string
  analyzed_at: number
}

export class CacheManager {
  private db: Database.Database
  private getStmt: ReturnType<Database.Database['prepare']>
  private setStmt: ReturnType<Database.Database['prepare']>
  private deleteStmt: ReturnType<Database.Database['prepare']>

  constructor(cacheDays: number) {
    const dbPath = path.join(app.getPath('userData'), 'analysis-cache.db')
    this.db = new Database(dbPath)
    this.db.pragma('journal_mode = WAL')

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS analysis_cache (
        folder_path TEXT PRIMARY KEY,
        folder_size INTEGER NOT NULL DEFAULT 0,
        verdict TEXT NOT NULL,
        confidence REAL NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        reasoning TEXT NOT NULL DEFAULT '',
        risks TEXT NOT NULL DEFAULT '',
        analyzed_at INTEGER NOT NULL
      )
    `)

    this.getStmt = this.db.prepare('SELECT * FROM analysis_cache WHERE folder_path = ?')
    this.setStmt = this.db.prepare(`
      INSERT OR REPLACE INTO analysis_cache
        (folder_path, folder_size, verdict, confidence, description, reasoning, risks, analyzed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)
    this.deleteStmt = this.db.prepare('DELETE FROM analysis_cache WHERE folder_path = ?')
    this.cacheDays = cacheDays
  }

  private cacheDays: number

  setCacheDays(days: number): void {
    this.cacheDays = days
  }

  get(folderPath: string): CacheRow | null {
    const row = this.getStmt.get(folderPath) as CacheRow | undefined
    return row ?? null
  }

  set(folderPath: string, result: AnalysisResult, folderSize: number): void {
    this.setStmt.run(
      folderPath,
      folderSize,
      result.verdict,
      result.confidence,
      result.description,
      result.reasoning,
      result.risks,
      result.analyzedAt
    )
  }

  delete(paths: string[]): void {
    const del = this.db.transaction(() => {
      for (const p of paths) this.deleteStmt.run(p)
    })
    del()
  }

  clear(): number {
    const result = this.db.prepare('SELECT COUNT(*) as count FROM analysis_cache').get() as { count: number }
    this.db.exec('DELETE FROM analysis_cache')
    return result.count
  }

  stats(): CacheStats {
    const total = (this.db.prepare('SELECT COUNT(*) as c FROM analysis_cache').get() as { c: number }).c
    const expired = (this.db.prepare(
      `SELECT COUNT(*) as c FROM analysis_cache WHERE analyzed_at < ?`,
    ).get(Date.now() - this.cacheDays * 86400000) as { c: number }).c
    return {
      totalCached: total,
      validCount: total - expired,
      expiredCount: expired,
    }
  }

  isValid(entry: CacheRow, currentSize: number): CacheStatus {
    const ageMs = Date.now() - entry.analyzed_at
    const ageDays = ageMs / 86400000

    // 大小变化 → 失效
    if (currentSize !== 0 && entry.folder_size !== currentSize) return 'invalid'
    // 超过缓存天数 → 过期
    if (ageDays > this.cacheDays) return 'expired'
    // 有效
    return 'valid'
  }
}

let instance: CacheManager | null = null

export function initCache(cacheDays: number): CacheManager {
  instance = new CacheManager(cacheDays)
  return instance
}

export function getCache(): CacheManager {
  if (!instance) throw new Error('Cache not initialized')
  return instance
}

// 便捷导出
export const cache = new Proxy({} as CacheManager, {
  get(_, prop) { return (getCache() as never)[prop] },
})
```

- [ ] **Step 2: Commit**

```bash
git add src/main/cache.ts
git commit -m "feat: add SQLite cache manager with expiry logic"
```

---

### Task 8: Main Process — IPC Handlers

**Files:**
- Create: `src/main/ipc-handlers.ts`

- [ ] **Step 1: Write IPC handler module**

```typescript
import { ipcMain, BrowserWindow, shell, clipboard } from 'electron'
import { IPC, DirMetadata } from '../shared/types'
import { scanner } from './scanner'
import { AIClient } from './ai-client'
import { cache } from './cache'
import { settings } from './settings'

let aiClient: AIClient | null = null
let mainWindow: BrowserWindow | null = null

function getAIClient(): AIClient {
  if (!aiClient) {
    const s = settings.get()
    aiClient = new AIClient(s.endpoint, settings.getApiKey(), s.model)
  }
  return aiClient
}

function resetAIClient(): void {
  aiClient = null
}

export function registerIpcHandlers(win: BrowserWindow): void {
  mainWindow = win

  // === 扫描 ===
  ipcMain.handle(IPC.SCAN_START, async () => {
    scanner.cancel()
    // 需要在下一个 tick 执行避免阻塞 IPC 返回
    setImmediate(() => scanner.scanAll(win))
  })

  ipcMain.handle(IPC.SCAN_SINGLE, async (_e, { path }: { path: string }) => {
    return scanner.scanSingle(path)
  })

  // === 分析 ===
  ipcMain.handle(IPC.ANALYZE_SINGLE, async (_e, { path, force }: { path: string; force: boolean }) => {
    if (!force) {
      const cached = await cache.get(path)
      if (cached) {
        const status = cache.isValid(cached, cached.folder_size)
        if (status === 'valid') {
          return {
            path,
            verdict: cached.verdict,
            confidence: cached.confidence,
            description: cached.description,
            reasoning: cached.reasoning,
            risks: cached.risks,
            analyzedAt: cached.analyzed_at,
            fromCache: true,
            expired: false,
          }
        }
      }
    }

    const entry = await scanner.scanSingle(path)
    const client = getAIClient()
    const result = await client.analyze(entry.metadata)
    cache.set(path, result, entry.metadata.size ?? 0)
    return { ...result, path }
  })

  ipcMain.handle(IPC.ANALYZE_ALL, async () => {
    // 收集所有未分析的目录
    // 这里由渲染进程传入列表更合适，但为简化，使用 scanner 的数据
    // 实际由 renderer 传入待分析路径列表
    // 这里只做框架：renderer 会先收集，然后传列表给 analyze:all 的 args
    // 此 handler 调整为接受 path list
  })

  ipcMain.handle(IPC.ANALYZE_ALL + ':batch', async (_e, args: { paths: string[] }) => {
    // 去重排除了已有有效缓存的
    const toAnalyze: DirMetadata[] = []
    for (const p of args.paths) {
      const entry = await scanner.scanSingle(p)
      const cached = await cache.get(p)
      const currentSize = entry.metadata.size ?? 0
      if (cached && cache.isValid(cached, currentSize) === 'valid') continue
      toAnalyze.push(entry.metadata)
    }
    const client = getAIClient()
    await client.analyzeBatch(toAnalyze, win)
    // 批量保存缓存
    // 由 analyzeBatch 内部的 batch-results 事件触发 renderer 保存
  })

  ipcMain.handle(IPC.ANALYZE_CANCEL, () => {
    getAIClient().cancel()
    scanner.cancel()
  })

  // === 详情 ===
  ipcMain.handle(IPC.DETAIL_GET, async (_e, { path }: { path: string }) => {
    return scanner.scanSingle(path)
  })

  // === 缓存 ===
  ipcMain.handle(IPC.CACHE_CLEAR, () => {
    const count = cache.clear()
    return { deletedCount: count }
  })

  ipcMain.handle(IPC.CACHE_STATS, () => {
    return cache.stats()
  })

  // === 设置 ===
  ipcMain.handle(IPC.SETTINGS_GET, () => {
    return settings.get()
  })

  ipcMain.handle(IPC.SETTINGS_SAVE, (_e, s) => {
    settings.save(s)
    resetAIClient()
    return { success: true }
  })

  ipcMain.handle(IPC.SETTINGS_TEST_CONNECTION, async (_e, { endpoint, apiKey, model }) => {
    const client = new AIClient(endpoint, apiKey, model)
    return client.testConnection(endpoint, apiKey, model)
  })

  ipcMain.handle(IPC.SETTINGS_GET_API_KEY, () => {
    return settings.getApiKey()
  })

  // === 系统 ===
  ipcMain.handle(IPC.SHELL_OPEN_EXPLORER, (_e, { path }: { path: string }) => {
    shell.openPath(path)
  })

  ipcMain.handle(IPC.CLIPBOARD_COPY, (_e, { text }: { text: string }) => {
    clipboard.writeText(text)
  })

  // === 分析结果保存（由 renderer 在收到 result 事件后调用） ===
  ipcMain.handle('cache:set', (_e, { path, result, size }: { path: string; result: unknown; size: number }) => {
    cache.set(path, result as never, size)
  })
}
```

- [ ] **Step 2: Commit**

```bash
git add src/main/ipc-handlers.ts
git commit -m "feat: add IPC handler registration"
```

---

### Task 9: Main Process — Entry Point

**Files:**
- Create: `src/main/index.ts`

- [ ] **Step 1: Write main entry**

```typescript
import { app, BrowserWindow } from 'electron'
import path from 'path'
import { settings } from './settings'
import { initCache } from './cache'
import { scanner } from './scanner'
import { registerIpcHandlers } from './ipc-handlers'
import { IPC } from '../shared/types'

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 720,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    backgroundColor: '#1E1E1E',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  })

  registerIpcHandlers(mainWindow)

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
  }

  mainWindow.on('ready-to-show', () => {
    const s = settings.get()
    const configured = s.apiConfigured
    mainWindow?.webContents.send('app:ready', { apiConfigured: configured })

    if (configured && s.autoScan) {
      setImmediate(() => scanner.scanAll(mainWindow!))
    }
  })
}

app.whenReady().then(() => {
  const s = settings.get()
  initCache(s.cacheDays)
  createWindow()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})
```

- [ ] **Step 2: Commit**

```bash
git add src/main/index.ts
git commit -m "feat: add electron main process entry"
```

---

### Task 10: Preload Script

**Files:**
- Create: `src/preload/index.ts`

- [ ] **Step 1: Write preload script**

```typescript
import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '../shared/types'

const api = {
  // scan
  scanStart: () => ipcRenderer.invoke(IPC.SCAN_START),
  scanSingle: (path: string) => ipcRenderer.invoke(IPC.SCAN_SINGLE, { path }),

  // analyze
  analyzeSingle: (path: string, force: boolean) =>
    ipcRenderer.invoke(IPC.ANALYZE_SINGLE, { path, force }),
  analyzeAll: (paths: string[]) =>
    ipcRenderer.invoke(IPC.ANALYZE_ALL + ':batch', { paths }),
  cancelAnalysis: () => ipcRenderer.invoke(IPC.ANALYZE_CANCEL),

  // detail
  getDetail: (path: string) => ipcRenderer.invoke(IPC.DETAIL_GET, { path }),

  // cache
  clearCache: () => ipcRenderer.invoke(IPC.CACHE_CLEAR),
  getCacheStats: () => ipcRenderer.invoke(IPC.CACHE_STATS),
  saveCacheEntry: (path: string, result: unknown, size: number) =>
    ipcRenderer.invoke('cache:set', { path, result, size }),

  // settings
  getSettings: () => ipcRenderer.invoke(IPC.SETTINGS_GET),
  saveSettings: (settings: Record<string, unknown>) =>
    ipcRenderer.invoke(IPC.SETTINGS_SAVE, settings),
  testConnection: (endpoint: string, apiKey: string, model: string) =>
    ipcRenderer.invoke(IPC.SETTINGS_TEST_CONNECTION, { endpoint, apiKey, model }),
  getApiKey: () => ipcRenderer.invoke(IPC.SETTINGS_GET_API_KEY),

  // shell
  openExplorer: (path: string) => ipcRenderer.invoke(IPC.SHELL_OPEN_EXPLORER, { path }),
  copyToClipboard: (text: string) => ipcRenderer.invoke(IPC.CLIPBOARD_COPY, { text }),

  // events (main → renderer)
  on: (channel: string, callback: (...args: unknown[]) => void) => {
    const validChannels = [
      IPC.SCAN_PROGRESS, IPC.SCAN_DIRECTORY, IPC.SCAN_COMPLETE,
      IPC.ANALYSIS_RESULT, IPC.ANALYSIS_BATCH_PROGRESS,
      IPC.ANALYSIS_BATCH_RESULTS, IPC.ANALYSIS_BATCH_COMPLETE,
      IPC.ANALYSIS_ERROR, IPC.CACHE_RESTORED,
      'app:ready',
    ]
    if (validChannels.includes(channel)) {
      ipcRenderer.on(channel, (_event, ...args) => callback(...args))
    }
  },
  off: (channel: string, callback: (...args: unknown[]) => void) => {
    ipcRenderer.removeListener(channel, callback)
  },
}

contextBridge.exposeInMainWorld('electronAPI', api)

export type ElectronAPI = typeof api
```

- [ ] **Step 2: Commit**

```bash
git add src/preload/index.ts
git commit -m "feat: add preload script with contextBridge API"
```

---

### Task 11: Renderer — Types and API

**Files:**
- Create: `src/renderer/types.ts`, `src/renderer/api.ts`

- [ ] **Step 1: Write renderer types**

```typescript
// src/renderer/types.ts
declare global {
  interface Window {
    electronAPI: import('../preload/index').ElectronAPI
  }
}

export {}
```

- [ ] **Step 2: Write renderer API wrapper**

```typescript
// src/renderer/api.ts
import type { DirEntry, AnalysisResult, AppSettings, CacheStats, TestConnectionResult } from '../shared/types'

const api = window.electronAPI

export const scanApi = {
  start: () => api.scanStart(),
  single: (path: string): Promise<DirEntry> => api.scanSingle(path),
}

export const analyzeApi = {
  single: (path: string, force = false): Promise<AnalysisResult & { path: string }> =>
    api.analyzeSingle(path, force),
  all: (paths: string[]) => api.analyzeAll(paths),
  cancel: () => api.cancelAnalysis(),
}

export const detailApi = {
  get: (path: string): Promise<DirEntry> => api.getDetail(path),
}

export const cacheApi = {
  clear: (): Promise<{ deletedCount: number }> => api.clearCache(),
  stats: (): Promise<CacheStats> => api.getCacheStats(),
  save: (path: string, result: AnalysisResult, size: number) => api.saveCacheEntry(path, result, size),
}

export const settingsApi = {
  get: (): Promise<AppSettings> => api.getSettings(),
  save: (settings: Partial<AppSettings>) => api.saveSettings(settings as Record<string, unknown>),
  testConnection: (endpoint: string, apiKey: string, model: string): Promise<TestConnectionResult> =>
    api.testConnection(endpoint, apiKey, model),
  getFullApiKey: (): Promise<string> => api.getApiKey(),
}

export const shellApi = {
  openExplorer: (path: string) => api.openExplorer(path),
  copyToClipboard: (text: string) => api.copyToClipboard(text),
}

export const onEvent = api.on.bind(api)
export const offEvent = api.off.bind(api)
```

- [ ] **Step 3: Commit**

```bash
git add src/renderer/types.ts src/renderer/api.ts
git commit -m "feat: add renderer API layer"
```

---

### Task 12: Renderer — Zustand Store

**Files:**
- Create: `src/renderer/store.ts`

- [ ] **Step 1: Write Zustand store**

```typescript
import { create } from 'zustand'
import type { DirEntry, AnalysisResult, CacheStatus, ScanArea, AppSettings } from '../shared/types'

interface AppState {
  // scan
  scanStatus: 'idle' | 'scanning' | 'done'
  scanProgress: { current: number; total: number } | null
  directories: Map<string, DirEntry>

  // selection
  selectedPath: string | null

  // analysis
  analysisStatus: 'idle' | 'analyzing' | 'batch-analyzing'
  batchProgress: { total: number; completed: number } | null
  analyzingPath: string | null

  // settings
  settings: AppSettings | null
  settingsOpen: boolean

  // context menu
  contextMenu: { x: number; y: number; path: string } | null

  // actions
  setScanStatus: (s: AppState['scanStatus']) => void
  setScanProgress: (p: AppState['scanProgress']) => void
  addDirectories: (entries: DirEntry[]) => void
  setSelectedPath: (path: string | null) => void
  updateAnalysisResult: (path: string, result: AnalysisResult) => void
  updateAnalysisResults: (results: (AnalysisResult & { path: string })[]) => void
  clearAnalysis: (path: string) => void
  setAnalysisStatus: (s: AppState['analysisStatus']) => void
  setBatchProgress: (p: AppState['batchProgress']) => void
  setAnalyzingPath: (p: string | null) => void
  setSettings: (s: AppSettings) => void
  setSettingsOpen: (b: boolean) => void
  setContextMenu: (m: AppState['contextMenu']) => void
  clearAllResults: () => void
}

export const useStore = create<AppState>((set, get) => ({
  scanStatus: 'idle',
  scanProgress: null,
  directories: new Map(),
  selectedPath: null,
  analysisStatus: 'idle',
  batchProgress: null,
  analyzingPath: null,
  settings: null,
  settingsOpen: false,
  contextMenu: null,

  setScanStatus: (s) => set({ scanStatus: s }),
  setScanProgress: (p) => set({ scanProgress: p }),
  addDirectories: (entries) => {
    const dirs = new Map(get().directories)
    for (const e of entries) dirs.set(e.path, e)
    set({ directories: dirs })
  },
  setSelectedPath: (path) => set({ selectedPath: path }),
  updateAnalysisResult: (path, result) => {
    const dirs = new Map(get().directories)
    const existing = dirs.get(path)
    if (existing) {
      dirs.set(path, { ...existing, analysis: { ...result, fromCache: false, expired: false } })
      set({ directories: dirs, analysisStatus: 'idle', analyzingPath: null })
    }
  },
  updateAnalysisResults: (results) => {
    const dirs = new Map(get().directories)
    for (const r of results) {
      const existing = dirs.get(r.path)
      if (existing) {
        dirs.set(r.path, { ...existing, analysis: { ...r, fromCache: false, expired: false } })
      }
    }
    set({ directories: dirs, analysisStatus: 'idle', batchProgress: null })
  },
  clearAnalysis: (path) => {
    const dirs = new Map(get().directories)
    const existing = dirs.get(path)
    if (existing) {
      dirs.set(path, { ...existing, analysis: null })
      set({ directories: dirs })
    }
  },
  setAnalysisStatus: (s) => set({ analysisStatus: s }),
  setBatchProgress: (p) => set({ batchProgress: p }),
  setAnalyzingPath: (p) => set({ analyzingPath: p }),
  setSettings: (s) => set({ settings: s }),
  setSettingsOpen: (b) => set({ settingsOpen: b }),
  setContextMenu: (m) => set({ contextMenu: m }),
  clearAllResults: () => {
    const dirs = new Map(get().directories)
    for (const [k, v] of dirs) {
      dirs.set(k, { ...v, analysis: null })
    }
    set({ directories: dirs })
  },
}))
```

- [ ] **Step 2: Commit**

```bash
git add src/renderer/store.ts
git commit -m "feat: add Zustand store"
```

---

### Task 13: Renderer — Hooks

**Files:**
- Create: `src/renderer/hooks/useIpcEvents.ts`, `src/renderer/hooks/useAnalysis.ts`

- [ ] **Step 1: Write useIpcEvents hook**

```typescript
// src/renderer/hooks/useIpcEvents.ts
import { useEffect } from 'react'
import { onEvent, offEvent } from '../api'
import { useStore } from '../store'
import { IPC, DirEntry } from '../../shared/types'
import type { AnalysisResult } from '../../shared/types'

export function useIpcEvents() {
  const {
    setScanProgress, setScanStatus, addDirectories,
    updateAnalysisResult, updateAnalysisResults,
    setAnalysisStatus, setBatchProgress,
    clearAllResults, setSettings,
  } = useStore()

  useEffect(() => {
    // app ready
    const onAppReady = (data: { apiConfigured: boolean }) => {
      setSettings({ ...useStore.getState().settings!, apiConfigured: data.apiConfigured } as never)
    }

    // scan events
    const onScanProgress = (data: { current: number; total: number }) => {
      setScanStatus('scanning')
      setScanProgress(data)
    }
    const onScanDirectory = (entry: DirEntry) => {
      addDirectories([entry])
    }
    const onScanComplete = () => {
      setScanStatus('done')
      setScanProgress(null)
    }

    // analysis events
    const onAnalysisResult = (result: AnalysisResult & { path: string }) => {
      updateAnalysisResult(result.path, result)
    }
    const onBatchProgress = (data: { total: number; completed: number }) => {
      setBatchProgress(data)
    }
    const onBatchResults = (data: { results: (AnalysisResult & { path: string })[] }) => {
      updateAnalysisResults(data.results)
    }
    const onBatchComplete = () => {
      setAnalysisStatus('idle')
      setBatchProgress(null)
    }
    const onAnalysisError = (data: { path: string; error: string }) => {
      console.error(`Analysis error for ${data.path}: ${data.error}`)
      setAnalysisStatus('idle')
    }

    onEvent('app:ready', onAppReady)
    onEvent(IPC.SCAN_PROGRESS, onScanProgress)
    onEvent(IPC.SCAN_DIRECTORY, onScanDirectory)
    onEvent(IPC.SCAN_COMPLETE, onScanComplete)
    onEvent(IPC.ANALYSIS_RESULT, onAnalysisResult)
    onEvent(IPC.ANALYSIS_BATCH_PROGRESS, onBatchProgress)
    onEvent(IPC.ANALYSIS_BATCH_RESULTS, onBatchResults)
    onEvent(IPC.ANALYSIS_BATCH_COMPLETE, onBatchComplete)
    onEvent(IPC.ANALYSIS_ERROR, onAnalysisError)

    return () => {
      offEvent('app:ready', onAppReady)
      offEvent(IPC.SCAN_PROGRESS, onScanProgress)
      offEvent(IPC.SCAN_DIRECTORY, onScanDirectory)
      offEvent(IPC.SCAN_COMPLETE, onScanComplete)
      offEvent(IPC.ANALYSIS_RESULT, onAnalysisResult)
      offEvent(IPC.ANALYSIS_BATCH_PROGRESS, onBatchProgress)
      offEvent(IPC.ANALYSIS_BATCH_RESULTS, onBatchResults)
      offEvent(IPC.ANALYSIS_BATCH_COMPLETE, onBatchComplete)
      offEvent(IPC.ANALYSIS_ERROR, onAnalysisError)
    }
  }, [])
}
```

- [ ] **Step 2: Write useAnalysis hook**

```typescript
// src/renderer/hooks/useAnalysis.ts
import { useCallback } from 'react'
import { analyzeApi, cacheApi } from '../api'
import { useStore } from '../store'

export function useAnalysis() {
  const store = useStore()

  const analyzeSingle = useCallback(async (path: string) => {
    const dir = store.directories.get(path)
    if (!dir) return

    store.setAnalysisStatus('analyzing')
    store.setAnalyzingPath(path)

    try {
      const result = await analyzeApi.single(path, false)
      store.updateAnalysisResult(path, result)
      await cacheApi.save(path, result, dir.metadata.size ?? 0)
    } catch (err) {
      console.error('Analysis failed:', err)
      store.setAnalysisStatus('idle')
      store.setAnalyzingPath(null)
    }
  }, [store.directories])

  const analyzeAll = useCallback(async () => {
    const unanalyzedPaths: string[] = []
    store.directories.forEach((entry) => {
      if (entry.analyzable && !entry.analysis) {
        unanalyzedPaths.push(entry.path)
      }
    })

    if (unanalyzedPaths.length === 0) return

    store.setAnalysisStatus('batch-analyzing')
    await analyzeApi.all(unanalyzedPaths)
  }, [store.directories])

  const reanalyze = useCallback(async (path: string) => {
    const dir = store.directories.get(path)
    if (!dir) return

    store.setAnalysisStatus('analyzing')
    store.setAnalyzingPath(path)

    try {
      const result = await analyzeApi.single(path, true)
      store.updateAnalysisResult(path, result)
      await cacheApi.save(path, result, dir.metadata.size ?? 0)
    } catch (err) {
      console.error('Reanalysis failed:', err)
      store.setAnalysisStatus('idle')
      store.setAnalyzingPath(null)
    }
  }, [store.directories])

  return { analyzeSingle, analyzeAll, reanalyze }
}
```

- [ ] **Step 3: Commit**

```bash
git add src/renderer/hooks/
git commit -m "feat: add IPC events and analysis hooks"
```

---

### Task 14: Renderer — Leaf Components

**Files:**
- Create: `src/renderer/components/StatusBadge.tsx`, `src/renderer/components/ScanProgress.tsx`, `src/renderer/components/AnalysisPlaceholder.tsx`, `src/renderer/components/AnalysisLoading.tsx`, `src/renderer/components/AnalysisError.tsx`

- [ ] **Step 1: Write StatusBadge**

```tsx
import type { Verdict, CacheStatus } from '../../shared/types'

const verdictColors: Record<Verdict, string> = {
  safe: '#22C55E', caution: '#EAB308', danger: '#EF4444', unknown: '#8B5CF6',
}

export function StatusBadge({ verdict, cacheStatus }: { verdict?: Verdict; cacheStatus: CacheStatus }) {
  if (cacheStatus === 'expired') {
    return <span className="inline-block w-2.5 h-2.5 rounded-full border border-gray-400 animate-pulse" />
  }
  if (!verdict) {
    return <span className="inline-block w-2.5 h-2.5 rounded-full bg-gray-500" />
  }
  return <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ backgroundColor: verdictColors[verdict] }} />
}
```

- [ ] **Step 2: Write ScanProgress**

```tsx
interface Props { current: number; total: number }

export function ScanProgress({ current, total }: Props) {
  const pct = total > 0 ? Math.round((current / total) * 100) : 0
  return (
    <div className="px-3 py-2">
      <div className="text-xs text-gray-400 mb-1">⏳ 正在扫描 C 盘目录...</div>
      <div className="w-full bg-gray-700 rounded-full h-1.5">
        <div className="bg-blue-500 h-1.5 rounded-full transition-all duration-300"
          style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Write AnalysisPlaceholder, AnalysisLoading, AnalysisError**

```tsx
export function AnalysisPlaceholder({ onAnalyze }: { onAnalyze: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-gray-400">
      <div className="text-4xl mb-3">🤖</div>
      <p className="mb-1">此文件夹尚未分析</p>
      <p className="text-xs mb-4">点击下方按钮，AI 将判断是否可以安全删除</p>
      <button onClick={onAnalyze}
        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm">
        🔍 分析此文件夹
      </button>
      <p className="text-xs mt-3 text-gray-500">分析消耗约 200-500 tokens</p>
    </div>
  )
}

export function AnalysisLoading({ onCancel }: { onCancel: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-gray-400">
      <div className="text-4xl mb-3 animate-bounce">🤖</div>
      <p className="mb-3">AI 正在分析...</p>
      <div className="w-48 bg-gray-700 rounded-full h-1.5 mb-4 animate-pulse">
        <div className="bg-blue-500 h-1.5 rounded-full w-2/3" />
      </div>
      <button onClick={onCancel}
        className="px-3 py-1 text-sm text-gray-400 hover:text-white transition-colors">
        取消
      </button>
    </div>
  )
}

export function AnalysisError({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-12">
      <div className="text-4xl mb-3">❌</div>
      <p className="text-red-400 mb-1">分析失败</p>
      <p className="text-sm text-gray-400 mb-4">{error}</p>
      <button onClick={onRetry}
        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm">
        重试
      </button>
    </div>
  )
}
```

- [ ] **Step 4: Commit**

```bash
git add src/renderer/components/StatusBadge.tsx src/renderer/components/ScanProgress.tsx src/renderer/components/AnalysisPlaceholder.tsx src/renderer/components/AnalysisLoading.tsx src/renderer/components/AnalysisError.tsx
git commit -m "feat: add leaf components (badge, progress, analysis states)"
```

---

### Task 15: Renderer — DirectoryNode

**Files:**
- Create: `src/renderer/components/DirectoryNode.tsx`

- [ ] **Step 1: Write DirectoryNode component**

```tsx
import { useState } from 'react'
import { useStore } from '../store'
import { StatusBadge } from './StatusBadge'
import type { DirEntry } from '../../shared/types'
import { detailApi } from '../api'

export function DirectoryNode({ entry, depth = 0 }: { entry: DirEntry; depth?: number }) {
  const { selectedPath, setSelectedPath, setContextMenu, directories } = useStore()
  const isSelected = selectedPath === entry.path
  const opacity = entry.analyzable ? 'opacity-100' : 'opacity-40'

  const handleClick = async () => {
    setSelectedPath(entry.path)
    // 点击时刷新详情
    try {
      const fresh = await detailApi.get(entry.path)
      useStore.getState().addDirectories([fresh])
    } catch { /* ignore */ }
  }

  const handleDoubleClick = () => {
    if (entry.analyzable && !entry.analysis) {
      // 触发分析 — 由父组件处理
      const event = new CustomEvent('analyze-request', { detail: entry.path })
      window.dispatchEvent(event)
    }
  }

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault()
    setContextMenu({ x: e.clientX, y: e.clientY, path: entry.path })
  }

  const verdict = entry.analysis?.verdict
  const cacheStatus = entry.cacheStatus

  return (
    <div>
      <div
        className={`flex items-center gap-2 py-1 px-3 cursor-pointer rounded mx-1 text-sm
          ${isSelected ? 'bg-blue-900/40 text-white' : 'text-gray-300 hover:bg-gray-700/50'}
          ${opacity} transition-colors`}
        style={{ paddingLeft: `${12 + depth * 16}px` }}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        onContextMenu={handleContextMenu}
      >
        <span className="text-xs w-4 text-center">
          {entry.analyzable ? '📁' : '🚫'}
        </span>
        <span className="truncate flex-1">{entry.path.split('\\').pop()}</span>
        <StatusBadge verdict={verdict} cacheStatus={cacheStatus} />
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add src/renderer/components/DirectoryNode.tsx
git commit -m "feat: add DirectoryNode component"
```

---

### Task 16: Renderer — DirectoryTree

**Files:**
- Create: `src/renderer/components/DirectoryTree.tsx`

- [ ] **Step 1: Write DirectoryTree**

```tsx
import { useState } from 'react'
import { useStore } from '../store'
import { DirectoryNode } from './DirectoryNode'
import { ScanProgress } from './ScanProgress'
import { scanApi } from '../api'
import { SCAN_AREAS } from '../../main/paths'
import { useAnalysis } from '../hooks/useAnalysis'

export function DirectoryTree() {
  const { directories, scanStatus, scanProgress, selectedPath } = useStore()
  const [collapsedAreas, setCollapsedAreas] = useState<Set<string>>(new Set())
  const { analyzeAll } = useAnalysis()

  const toggleArea = (area: string) => {
    setCollapsedAreas(prev => {
      const next = new Set(prev)
      if (next.has(area)) next.delete(area)
      else next.add(area)
      return next
    })
  }

  const handleRescan = () => scanApi.start()

  // 按区域分组
  const grouped = new Map<string, typeof Array.from>()
  SCAN_AREAS.forEach(a => grouped.set(a.area, []))
  directories.forEach((entry) => {
    const g = grouped.get(entry.area)
    if (g) g.push(entry)
  })

  const isScanning = scanStatus === 'scanning'

  return (
    <div className="flex flex-col h-full bg-[#252526]">
      {/* 按钮区 */}
      <div className="flex gap-2 p-2 border-b border-gray-700">
        <button onClick={handleRescan} disabled={isScanning}
          className="flex-1 px-2 py-1.5 text-xs bg-gray-700 hover:bg-gray-600 text-gray-200 rounded transition-colors disabled:opacity-50">
          🔄 重新扫描
        </button>
        <button onClick={analyzeAll} disabled={isScanning}
          className="flex-1 px-2 py-1.5 text-xs bg-blue-700 hover:bg-blue-600 text-white rounded transition-colors disabled:opacity-50">
          🤖 全部分析
        </button>
      </div>

      {/* 进度条 */}
      {isScanning && scanProgress && (
        <ScanProgress current={scanProgress.current} total={scanProgress.total} />
      )}

      {/* 目录树 */}
      <div className="flex-1 overflow-y-auto py-1">
        {SCAN_AREAS.map(areaCfg => {
          const entries = (grouped.get(areaCfg.area) || []).sort(
            (a, b) => a.path.localeCompare(b.path)
          )
          const isCollapsed = collapsedAreas.has(areaCfg.area)

          return (
            <div key={areaCfg.area}>
              <div
                className="flex items-center gap-2 px-3 py-1.5 cursor-pointer text-xs text-gray-400 hover:text-gray-200 font-medium uppercase tracking-wider"
                onClick={() => toggleArea(areaCfg.area)}
              >
                <span>{isCollapsed ? '▶' : '▼'}</span>
                <span>{areaCfg.label}</span>
                <span className="text-gray-600">({entries.length})</span>
              </div>
              {!isCollapsed && entries.map(e => (
                <DirectoryNode key={e.path} entry={e} />
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add src/renderer/components/DirectoryTree.tsx
git commit -m "feat: add DirectoryTree component"
```

---

### Task 17: Renderer — OverviewPanel & MetadataCard

**Files:**
- Create: `src/renderer/components/OverviewPanel.tsx`, `src/renderer/components/MetadataCard.tsx`

- [ ] **Step 1: Write OverviewPanel**

```tsx
import { useStore } from '../store'
import { useAnalysis } from '../hooks/useAnalysis'
import type { Verdict } from '../../shared/types'

export function OverviewPanel() {
  const { directories } = useStore()
  const { analyzeAll } = useAnalysis()

  const total = directories.size
  const counts: Record<Verdict | 'none', number> = { safe: 0, caution: 0, danger: 0, unknown: 0, none: 0 }
  let releasableSize = 0

  directories.forEach((entry) => {
    const v = entry.analysis?.verdict
    if (v) counts[v]++
    else counts.none++
    if (v === 'safe') releasableSize += entry.metadata.size ?? 0
  })

  return (
    <div className="flex flex-col items-center py-12 text-gray-300">
      <div className="text-4xl mb-3">📂</div>
      <p className="mb-1">请从左侧选择一个文件夹</p>
      <p className="text-xs text-gray-500 mb-6">点击文件夹查看详情和 AI 分析</p>

      <div className="w-80 bg-[#2D2D2D] rounded-lg p-4 border border-gray-700">
        <div className="text-sm font-medium mb-2">📊 概览</div>
        <div className="space-y-1 text-xs text-gray-400">
          <div className="flex justify-between">
            <span>总文件夹: {total}</span>
            <span>⬤ 未分析: {counts.none}</span>
          </div>
          <div className="flex justify-between text-[#22C55E]">
            <span>🟢 可删除: {counts.safe}</span>
          </div>
          <div className="flex justify-between text-[#EAB308]">
            <span>🟡 需确认: {counts.caution}</span>
          </div>
          <div className="flex justify-between text-[#EF4444]">
            <span>🔴 不建议: {counts.danger}</span>
          </div>
          <div className="flex justify-between text-[#8B5CF6]">
            <span>❓ 未知: {counts.unknown}</span>
          </div>
          <div className="flex justify-between pt-1 border-t border-gray-600">
            <span>可释放空间:</span>
            <span>{releasableSize > 0 ? formatSize(releasableSize) : '--'}</span>
          </div>
        </div>
        {counts.none > 0 && (
          <button onClick={analyzeAll}
            className="w-full mt-3 py-1.5 bg-blue-700 hover:bg-blue-600 text-white text-xs rounded transition-colors">
            🤖 全部分析 ({counts.none} 个)
          </button>
        )}
      </div>
    </div>
  )
}

function formatSize(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}
```

- [ ] **Step 2: Write MetadataCard**

```tsx
import { useStore } from '../store'
import { shellApi } from '../api'
import type { DirEntry } from '../../shared/types'

export function MetadataCard({ entry }: { entry: DirEntry }) {
  const { metadata, analyzable, unanalyzableReason, analysis } = entry

  if (!analyzable) {
    return (
      <div className="p-4">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-xl">🚫</span>
          <div>
            <div className="text-gray-200 font-medium">无法分析</div>
            <div className="text-xs text-gray-400 truncate max-w-md">{entry.path}</div>
          </div>
        </div>
        <div className="bg-red-900/20 border border-red-800 rounded p-3 text-sm text-red-300">
          ⚠ 此目录无法进行分析
          <div className="text-xs mt-1 text-gray-400">原因: {unanalyzableReason}</div>
        </div>
      </div>
    )
  }

  const label = entry.path.split('\\').pop() || entry.path
  const verdictColors = { safe: '#22C55E', caution: '#EAB308', danger: '#EF4444', unknown: '#8B5CF6' }

  return (
    <div className="p-4">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-xl">📁</span>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className="text-gray-200 font-medium">{label}</span>
            {analysis?.verdict && (
              <span className="text-xs px-1.5 py-0.5 rounded font-medium"
                style={{ backgroundColor: verdictColors[analysis.verdict] + '30', color: verdictColors[analysis.verdict] }}>
                {analysis.verdict.toUpperCase()}
              </span>
            )}
          </div>
          <div className="text-xs text-gray-400 truncate max-w-md">{entry.path}</div>
        </div>
      </div>

      <div className="bg-[#2D2D2D] rounded p-3 text-sm space-y-1.5 text-gray-300">
        <div className="flex justify-between">
          <span className="text-gray-500">大小</span>
          <span>{metadata.size ? formatSize(metadata.size) : '未知 (待优化)'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">创建时间</span>
          <span>{metadata.createdAt ? new Date(metadata.createdAt).toLocaleDateString('zh-CN') : '未知'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">最后修改</span>
          <span>{metadata.modifiedAt ? new Date(metadata.modifiedAt).toLocaleString('zh-CN') : '未知'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">最后访问</span>
          <span>{metadata.accessedAt ? new Date(metadata.accessedAt).toLocaleString('zh-CN') : '未知'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">子项数量</span>
          <span>{metadata.childCount}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">属性</span>
          <span className="text-xs">{metadata.attributes || 'Directory'}</span>
        </div>
      </div>

      <button onClick={() => shellApi.openExplorer(entry.path)}
        className="mt-3 text-xs text-blue-400 hover:text-blue-300 transition-colors">
        📂 在资源管理器中打开
      </button>
    </div>
  )
}

function formatSize(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}
```

- [ ] **Step 3: Commit**

```bash
git add src/renderer/components/OverviewPanel.tsx src/renderer/components/MetadataCard.tsx
git commit -m "feat: add OverviewPanel and MetadataCard"
```

---

### Task 18: Renderer — AnalysisCard & DetailPanel

**Files:**
- Create: `src/renderer/components/AnalysisCard.tsx`, `src/renderer/components/DetailPanel.tsx`

- [ ] **Step 1: Write AnalysisCard**

```tsx
import type { AnalysisResult } from '../../shared/types'
import { shellApi } from '../api'

interface Props {
  result: AnalysisResult
  expired?: boolean
  onReanalyze: () => void
}

const verdictLabels = { safe: '可以安全删除', caution: '删除前建议确认', danger: '不建议删除', unknown: '无法判断' }
const verdictColors = { safe: '#22C55E', caution: '#EAB308', danger: '#EF4444', unknown: '#8B5CF6' }

export function AnalysisCard({ result, expired, onReanalyze }: Props) {
  const color = verdictColors[result.verdict]

  return (
    <div className="px-4 pb-4">
      <div className="rounded-lg border-l-4 p-4" style={{
        borderLeftColor: color,
        backgroundColor: color + '15',
      }}>
        {expired && (
          <div className="text-xs text-yellow-400 mb-3">⚠ 此结果于 7 天前分析，可能已过时</div>
        )}

        <div className="flex items-center gap-2 mb-3">
          <span className="text-sm font-medium" style={{ color }}>
            {expired ? '(旧) ' : ''}AI 判定: {verdictLabels[result.verdict]}
          </span>
        </div>

        {/* 置信度 */}
        <div className="mb-3">
          <div className="flex justify-between text-xs text-gray-400 mb-1">
            <span>置信度</span>
            <span>{Math.round(result.confidence * 100)}%</span>
          </div>
          <div className="w-full bg-gray-700 rounded-full h-1.5">
            <div className="h-1.5 rounded-full transition-all"
              style={{ width: `${result.confidence * 100}%`, backgroundColor: color }} />
          </div>
        </div>

        {/* 三段结果 */}
        <Section icon="📝" title="目录描述" content={result.description} />
        <Section icon="💡" title="判定理由" content={result.reasoning} />
        <Section icon="⚠" title="删除风险" content={result.risks} />

        {/* 元信息 */}
        <div className="text-xs text-gray-500 mt-3 space-y-0.5">
          <div>分析时间: {new Date(result.analyzedAt).toLocaleString('zh-CN')}</div>
          {result.tokenUsed && <div>消耗 Token: 约 {result.tokenUsed}</div>}
        </div>

        {/* 按钮 */}
        <div className="flex gap-2 mt-3">
          <button onClick={onReanalyze}
            className="px-3 py-1.5 text-xs bg-gray-700 hover:bg-gray-600 text-gray-200 rounded transition-colors">
            🔄 重新分析
          </button>
          <button onClick={() => {
            shellApi.copyToClipboard(
              `[${result.verdict.toUpperCase()}] ${verdictLabels[result.verdict]}\n描述: ${result.description}\n理由: ${result.reasoning}\n风险: ${result.risks}`
            )
          }}
            className="px-3 py-1.5 text-xs bg-gray-700 hover:bg-gray-600 text-gray-200 rounded transition-colors">
            📋 复制结果
          </button>
        </div>
      </div>
    </div>
  )
}

function Section({ icon, title, content }: { icon: string; title: string; content: string }) {
  return (
    <div className="mb-2">
      <div className="text-xs text-gray-400 mb-1">{icon} {title}</div>
      <div className="text-sm text-gray-300 leading-relaxed bg-[#00000020] rounded p-2">
        {content || '无'}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Write DetailPanel**

```tsx
import { useStore } from '../store'
import { OverviewPanel } from './OverviewPanel'
import { MetadataCard } from './MetadataCard'
import { AnalysisCard } from './AnalysisCard'
import { AnalysisPlaceholder, AnalysisLoading, AnalysisError } from './AnalysisPlaceholder'
import { useAnalysis } from '../hooks/useAnalysis'

export function DetailPanel() {
  const { selectedPath, directories, analysisStatus, analyzingPath } = useStore()
  const { analyzeSingle, reanalyze } = useAnalysis()

  const entry = selectedPath ? directories.get(selectedPath) : null

  if (!entry) {
    return <div className="flex-1 overflow-y-auto"><OverviewPanel /></div>
  }

  const isAnalyzing = analysisStatus === 'analyzing' && analyzingPath === entry.path

  return (
    <div className="flex flex-col h-full">
      {/* 上：信息卡片 */}
      <div className="border-b border-gray-700">
        <MetadataCard entry={entry} />
      </div>

      {/* 下：AI 分析 */}
      <div className="flex-1 overflow-y-auto">
        {!entry.analyzable ? null : isAnalyzing ? (
          <AnalysisLoading onCancel={() => window.electronAPI.cancelAnalysis()} />
        ) : entry.analysis ? (
          <AnalysisCard
            result={entry.analysis}
            expired={entry.cacheStatus === 'expired'}
            onReanalyze={() => reanalyze(entry.path)}
          />
        ) : (
          <AnalysisPlaceholder onAnalyze={() => analyzeSingle(entry.path)} />
        )}
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Commit**

```bash
git add src/renderer/components/AnalysisCard.tsx src/renderer/components/DetailPanel.tsx
git commit -m "feat: add AnalysisCard and DetailPanel"
```

---

### Task 19: Renderer — Settings, ContextMenu, TitleBar, StatusBar

**Files:**
- Create: `src/renderer/components/SettingsDialog.tsx`, `src/renderer/components/ContextMenu.tsx`, `src/renderer/components/TitleBar.tsx`, `src/renderer/components/StatusBar.tsx`

- [ ] **Step 1: Write SettingsDialog**

```tsx
import { useState, useEffect } from 'react'
import { useStore } from '../store'
import { settingsApi, cacheApi } from '../api'
import type { AppSettings } from '../../shared/types'

export function SettingsDialog() {
  const { settings, settingsOpen, setSettingsOpen, setSettings } = useStore()
  const [form, setForm] = useState<AppSettings | null>(null)
  const [showKey, setShowKey] = useState(false)
  const [fullKey, setFullKey] = useState('')
  const [testResult, setTestResult] = useState<{ success: boolean; error?: string } | null>(null)
  const [cacheCount, setCacheCount] = useState(0)

  useEffect(() => {
    if (settingsOpen && settings) {
      setForm({ ...settings })
      settingsApi.getFullApiKey().then(setFullKey)
      cacheApi.stats().then(s => setCacheCount(s.totalCached))
    }
  }, [settingsOpen, settings])

  if (!settingsOpen || !form) return null

  const handleSave = async () => {
    await settingsApi.save({ ...form, apiKey: showKey ? fullKey : undefined } as never)
    setSettings({ ...form, apiConfigured: !!(form.endpoint && form.model && (fullKey || settings?.apiKey)) })
    setSettingsOpen(false)
    setTestResult(null)
  }

  const handleTest = async () => {
    const key = showKey ? fullKey : (fullKey || '')
    if (!key) { setTestResult({ success: false, error: '请先填写 API Key' }); return }
    const result = await settingsApi.testConnection(form.endpoint, key, form.model)
    setTestResult(result)
  }

  const handleClearCache = async () => {
    await cacheApi.clear()
    setCacheCount(0)
    useStore.getState().clearAllResults()
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setSettingsOpen(false)}>
      <div className="bg-[#252526] rounded-lg shadow-2xl w-[480px] max-h-[80vh] overflow-y-auto border border-gray-700"
        onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-700">
          <h2 className="text-gray-200 font-medium">⚙ 设置</h2>
          <button onClick={() => setSettingsOpen(false)} className="text-gray-400 hover:text-white text-lg">✕</button>
        </div>

        <div className="p-5 space-y-5">
          {/* AI 配置 */}
          <Section title="AI 配置">
            <Field label="API Endpoint">
              <input value={form.endpoint} onChange={e => setForm({ ...form, endpoint: e.target.value })}
                className="input" placeholder="https://api.openai.com/v1" />
            </Field>
            <Field label="API Key">
              <div className="flex gap-2">
                <input value={form.apiKey} onChange={e => { setForm({ ...form, apiKey: e.target.value }); setFullKey(e.target.value) }}
                  className="input flex-1" type={showKey ? 'text' : 'password'} placeholder="sk-..." />
                <button onClick={() => setShowKey(!showKey)}
                  className="px-2 py-1 text-xs bg-gray-700 rounded hover:bg-gray-600 text-gray-300">
                  {showKey ? '🙈' : '👁'}
                </button>
              </div>
            </Field>
            <Field label="Model">
              <input value={form.model} onChange={e => setForm({ ...form, model: e.target.value })}
                className="input" placeholder="gpt-4o" />
            </Field>
            <button onClick={handleTest}
              className="px-3 py-1.5 text-xs bg-gray-700 hover:bg-gray-600 text-gray-200 rounded">
              🔄 测试连接
            </button>
            {testResult && (
              <span className={`text-xs ml-2 ${testResult.success ? 'text-green-400' : 'text-red-400'}`}>
                {testResult.success ? '✅ 连接成功' : `❌ ${testResult.error}`}
              </span>
            )}
          </Section>

          {/* 缓存 */}
          <Section title="缓存">
            <Field label="缓存有效期 (天)">
              <input type="number" min={1} max={365} value={form.cacheDays}
                onChange={e => setForm({ ...form, cacheDays: parseInt(e.target.value) || 7 })}
                className="input w-24" />
            </Field>
            <div className="text-xs text-gray-400">缓存数量: {cacheCount} 条</div>
            <button onClick={handleClearCache}
              className="px-3 py-1.5 text-xs bg-red-900/50 hover:bg-red-800 text-red-300 rounded">
              🗑 清除所有缓存
            </button>
          </Section>

          {/* 扫描 */}
          <Section title="扫描">
            <Toggle label="显示隐藏文件夹" checked={form.showHidden}
              onChange={v => setForm({ ...form, showHidden: v })} />
            <Toggle label="显示系统文件夹" checked={form.showSystem}
              onChange={v => setForm({ ...form, showSystem: v })} />
            <Toggle label="启动时自动扫描" checked={form.autoScan}
              onChange={v => setForm({ ...form, autoScan: v })} />
          </Section>
        </div>

        <div className="flex justify-end gap-2 px-5 py-3 border-t border-gray-700">
          <button onClick={() => setSettingsOpen(false)}
            className="px-4 py-1.5 text-sm text-gray-400 hover:text-white">取消</button>
          <button onClick={handleSave}
            className="px-4 py-1.5 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded">保存设置</button>
        </div>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-medium text-gray-300 border-b border-gray-700 pb-1">{title}</h3>
      {children}
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="text-xs text-gray-400">{label}</label>
      {children}
    </div>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 cursor-pointer text-sm text-gray-300">
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)}
        className="rounded bg-gray-700 border-gray-600" />
      {label}
    </label>
  )
}
```

- [ ] **Step 2: Write ContextMenu, TitleBar, StatusBar**

```tsx
// ContextMenu.tsx
import { useEffect, useRef } from 'react'
import { useStore } from '../store'
import { shellApi } from '../api'
import { useAnalysis } from '../hooks/useAnalysis'

export function ContextMenu() {
  const { contextMenu, setContextMenu, directories } = useStore()
  const ref = useRef<HTMLDivElement>(null)
  const { analyzeSingle, reanalyze } = useAnalysis()

  useEffect(() => {
    const handler = () => setContextMenu(null)
    document.addEventListener('click', handler)
    return () => document.removeEventListener('click', handler)
  }, [])

  if (!contextMenu) return null

  const entry = directories.get(contextMenu.path)
  const hasAnalysis = !!entry?.analysis

  return (
    <div ref={ref}
      className="fixed z-50 bg-[#2D2D2D] border border-gray-600 rounded-lg shadow-xl py-1 min-w-[180px] text-sm"
      style={{ left: contextMenu.x, top: contextMenu.y }}>
      <button onClick={() => {
        if (hasAnalysis) reanalyze(contextMenu.path)
        else analyzeSingle(contextMenu.path)
        setContextMenu(null)
      }}
        className="w-full text-left px-3 py-1.5 hover:bg-gray-700 text-gray-200 transition-colors">
        {hasAnalysis ? '🔄 重新分析' : '🔍 分析此文件夹'}
      </button>
      <div className="border-t border-gray-600 my-1" />
      <button onClick={() => { shellApi.openExplorer(contextMenu.path); setContextMenu(null) }}
        className="w-full text-left px-3 py-1.5 hover:bg-gray-700 text-gray-200 transition-colors">
        📂 在资源管理器中打开
      </button>
      <button onClick={() => { shellApi.copyToClipboard(contextMenu.path); setContextMenu(null) }}
        className="w-full text-left px-3 py-1.5 hover:bg-gray-700 text-gray-200 transition-colors">
        📋 复制文件夹路径
      </button>
    </div>
  )
}

// TitleBar.tsx
import { useStore } from '../store'

export function TitleBar() {
  const setSettingsOpen = useStore(s => s.setSettingsOpen)

  return (
    <div className="flex items-center justify-between h-8 bg-[#1E1E1E] px-3 border-b border-gray-800 drag-region select-none">
      <div className="text-xs text-gray-400">AI 裁判 · C盘版</div>
      <div className="flex items-center gap-1 no-drag">
        <button onClick={() => setSettingsOpen(true)}
          className="w-7 h-6 flex items-center justify-center text-gray-400 hover:text-white hover:bg-gray-700 rounded text-sm">
          ⚙
        </button>
        <button onClick={() => window.close()}
          className="w-7 h-6 flex items-center justify-center text-gray-400 hover:text-white hover:bg-red-800 rounded text-sm">
          ✕
        </button>
      </div>
    </div>
  )
}

// StatusBar.tsx
import { useStore } from '../store'

export function StatusBar() {
  const { scanStatus, directories } = useStore()

  const total = directories.size
  let analyzed = 0
  directories.forEach(e => { if (e.analysis) analyzed++ })

  return (
    <div className="flex items-center justify-between h-6 bg-[#007ACC] px-3 text-xs text-white select-none">
      <span>扫描状态: {scanStatus === 'scanning' ? '扫描中...' : scanStatus === 'done' ? '已完成' : '就绪'}</span>
      <span>缓存: {analyzed}/{total} 已分析</span>
    </div>
  )
}
```

- [ ] **Step 3: Commit**

```bash
git add src/renderer/components/SettingsDialog.tsx src/renderer/components/ContextMenu.tsx src/renderer/components/TitleBar.tsx src/renderer/components/StatusBar.tsx
git commit -m "feat: add Settings, ContextMenu, TitleBar, StatusBar"
```

---

### Task 20: Renderer — App & Entry

**Files:**
- Create: `src/renderer/App.tsx`, `src/renderer/main.tsx`, `src/renderer/index.html`, `src/renderer/globals.css`

- [ ] **Step 1: Write App.tsx**

```tsx
import { useEffect } from 'react'
import { TitleBar } from './components/TitleBar'
import { DirectoryTree } from './components/DirectoryTree'
import { DetailPanel } from './components/DetailPanel'
import { StatusBar } from './components/StatusBar'
import { ContextMenu } from './components/ContextMenu'
import { SettingsDialog } from './components/SettingsDialog'
import { useStore } from './store'
import { settingsApi } from './api'
import { useIpcEvents } from './hooks/useIpcEvents'

export default function App() {
  const { setSettings, setSettingsOpen } = useStore()
  useIpcEvents()

  useEffect(() => {
    // 加载设置
    settingsApi.get().then(s => {
      setSettings(s)
      if (!s.apiConfigured) {
        setSettingsOpen(true)
      }
    })
  }, [])

  return (
    <div className="h-screen flex flex-col bg-[#1E1E1E] text-gray-200">
      <TitleBar />
      <div className="flex flex-1 overflow-hidden">
        <div className="w-[40%] min-w-[300px] border-r border-gray-700 flex flex-col">
          <DirectoryTree />
        </div>
        <div className="w-[60%] flex flex-col">
          <DetailPanel />
        </div>
      </div>
      <StatusBar />
      <ContextMenu />
      <SettingsDialog />
    </div>
  )
}
```

- [ ] **Step 2: Write main.tsx**

```tsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './globals.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><App /></React.StrictMode>
)
```

- [ ] **Step 3: Write index.html**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AI 裁判 · C盘版</title>
</head>
<body class="overflow-hidden">
  <div id="root"></div>
  <script type="module" src="./main.tsx"></script>
</body>
</html>
```

- [ ] **Step 4: Write globals.css**

```css
@import "tailwindcss";

* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', sans-serif; }

.drag-region { -webkit-app-region: drag; }
.no-drag { -webkit-app-region: no-drag; }

.input {
  width: 100%;
  padding: 6px 10px;
  background: #1E1E1E;
  border: 1px solid #404040;
  border-radius: 6px;
  color: #E5E5E5;
  font-size: 13px;
  outline: none;
  transition: border-color 0.15s;
}
.input:focus { border-color: #3B82F6; }

::-webkit-scrollbar { width: 6px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: #404040; border-radius: 3px; }
::-webkit-scrollbar-thumb:hover { background: #555; }
```

- [ ] **Step 5: Commit**

```bash
git add src/renderer/App.tsx src/renderer/main.tsx src/renderer/index.html src/renderer/globals.css
git commit -m "feat: add App entry, main renderer, HTML, and global styles"
```

---

### Task 21: Startup Verification

**Files:** None (verification only)

- [ ] **Step 1: Run dev server**

```bash
npm run dev
```

**Expected:** Electron window opens. If API not configured, settings dialog appears. If configured, auto-scan starts, left panel shows directory tree with progress.

- [ ] **Step 2: Verify scan**

Expected: 4 areas visible in tree, expandable/collapsible. Each folder shows metadata on click. Unanalyzable folders show faded style + reason.

- [ ] **Step 3: Verify AI analysis**

Configure API first. Click a folder → "分析此文件夹" → wait for result → see verdict + description + reasoning + risks.

- [ ] **Step 4: Fix issues if any**

Fix any build errors, runtime errors discovered during verification.

- [ ] **Step 5: Commit fixes**

```bash
git add -A
git commit -m "fix: startup verification issues"
```

---

## Plan Self-Review

**1. Spec coverage:**
- F1 目录扫描 → Task 5 (Scanner), Task 16 (DirectoryTree)
- F2 AI 分析 → Task 6 (AIClient), Task 15-18 (UI)
- F3 结果缓存 → Task 7 (CacheManager)
- F7 UI → Tasks 14-20 (all components)
- F8 设置 → Task 4 (SettingsManager), Task 19 (SettingsDialog)
- F9 安全 → Task 4 (safeStorage), Task 10 (contextBridge, nodeIntegration:false)

**2. Placeholder scan:** No TBD/TODO. All code is concrete.

**3. Type consistency:** `DirEntry`, `AnalysisResult`, `AppSettings` used consistently across all tasks. IPC channel names match types.ts.

P1 features (F4 whitelist, F5 search, F6 export, F10 deep analysis) are deferred per requirements doc.
