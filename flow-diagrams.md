# AI 裁判 · C盘版 — 流程时序图

## 场景一：应用启动

```mermaid
sequenceDiagram
    participant U as 用户
    participant R as 渲染进程 (React)
    participant M as 主进程 (Node.js)
    participant F as 文件系统
    participant C as SQLite 缓存
    participant S as 本地存储 (Settings)

    U->>R: 启动应用
    R->>M: app.ready → init()

    M->>S: 加载用户设置
    S-->>M: { endpoint, key, model, ... }

    alt 未配置 API
        M-->>R: settings.apiConfigured = false
        R->>U: 弹出设置弹窗，引导配置
        U->>R: 填写 API 信息 → 保存
        R->>M: saveSettings({ endpoint, key, model })
        M->>S: 加密存储
        M->>R: settings.apiConfigured = true
    end

    M->>C: 初始化数据库 (建表)

    par 并行扫描 4 个区域
        M->>F: readdir C:\
        F-->>M: [Windows, Program Files, Users, Temp, ...]
        M->>F: stat 每个目录 → 元数据
    and
        M->>F: readdir C:\Users\hammer\
        F-->>M: [Desktop, Documents, AppData, ...]
        M->>F: stat 每个目录 → 元数据
    and
        M->>F: readdir AppData\Local\
        F-->>M: [Microsoft, Google, Temp, ...]
        M->>F: stat 每个目录 → 元数据
    and
        M->>F: readdir AppData\Roaming\
        F-->>M: [Code, Discord, npm, ...]
        M->>F: stat 每个目录 → 元数据
    end

    M-->>R: 逐批推送目录数据 (流式)
    Note over R: 左侧树逐批渲染，显示进度条

    M->>C: 查询所有已缓存的分析结果
    C-->>M: [{ path, verdict, ... }, ...]

    M-->>R: 推送缓存命中目录的 verdict
    Note over R: 有缓存的显示颜色圆点，无缓存的显示灰色 ⬤

    R->>U: 扫描完成，概览面板就绪
```

### 关键点

- 4 个区域**并行扫描**，充分利用 Node.js 异步 I/O
- 扫描结果**流式推送**到渲染进程，不等全部完成就开始渲染
- 不自动调 AI，仅从缓存恢复已有结论

---

## 场景二：单个分析（用户点击分析按钮）

```mermaid
sequenceDiagram
    participant U as 用户
    participant R as 渲染进程
    participant M as 主进程
    participant C as SQLite 缓存
    participant AI as AI API

    U->>R: 选中文件夹 + 点击「分析此文件夹」
    R->>M: ipc: analyze({ path, force: false })
    R-->>R: 右侧下部 → 分析中状态 (动画)

    M->>C: 查询缓存: SELECT * WHERE folder_path = ?
    C-->>M: null (无缓存)

    Note over M: 无缓存 → 调用 AI

    M->>M: 组装 prompt (路径 + 元数据)
    M->>AI: POST /v1/chat/completions<br/>{ model, messages: [{ role, content }] }
    Note over AI: AI 推理中...
    AI-->>M: { verdict: "safe", confidence: 0.85,<br/>  description: "...", reasoning: "...", risks: "..." }

    M->>C: INSERT INTO cache (path, size, verdict, conf, desc, reason, risks, time)
    M-->>R: ipc: analysis-result
    R-->>R: 右侧下部 → 分析完成状态
    R-->>R: 左侧目录树 → 更新状态圆点
    U->>U: 看到 AI 结论
```

### 关键点

- `force: false` 表示优先走缓存，缓存命中直接返回
- `force: true`（重新分析时）跳过缓存强制调 AI
- 分析中左侧树不受影响，用户可浏览其他目录

---

## 场景三：缓存命中（7天内 + 大小未变）

```mermaid
sequenceDiagram
    participant U as 用户
    participant R as 渲染进程
    participant M as 主进程
    participant C as SQLite 缓存

    U->>R: 选中文件夹 (已有绿色圆点标记)
    R->>M: ipc: get-detail({ path })

    M->>F: stat 获取当前元数据
    F-->>M: { size: 2.3GB, ... }

    M->>C: 查询缓存
    C-->>M: { verdict: "safe", size: 2.3GB,<br/>  analyzed_at: 2026-05-14, ... }

    M->>M: 检查: 大小一致 ✓<br/>检查: 距今 3 天 ≤ 7 天 ✓
    Note over M: 缓存有效

    M-->>R: ipc: detail-result<br/>{ fromCache: true, verdict, confidence,<br/>  description, reasoning, risks }
    R-->>R: 右侧展示完整 AI 结果
    Note over R: 标注 "已缓存，分析于 2026-05-14"
```

### 缓存有效性判断规则

```
缓存有效 = 大小未变 AND (现在 - analyzed_at) ≤ 7天
缓存过期 = 大小未变 AND (现在 - analyzed_at) > 7天
缓存失效 = 大小已变 (无论时间)
```

---

## 场景四：缓存过期

```mermaid
sequenceDiagram
    participant U as 用户
    participant R as 渲染进程
    participant M as 主进程
    participant C as SQLite 缓存

    U->>R: 选中文件夹 (左侧显示空心圆 ○)
    R->>M: ipc: get-detail({ path })

    M->>F: stat 获取当前元数据
    M->>C: 查询缓存
    C-->>M: { verdict: "caution", size: 未变,<br/>  analyzed_at: 2026-04-20 } (27天前)

    M->>M: 大小一致 ✓ 但距今 27 天 > 7 天 ✗
    Note over M: 缓存过期

    M-->>R: ipc: detail-result<br/>{ fromCache: true, expired: true,<br/>  verdict, confidence, description,<br/>  reasoning, risks, analyzed_at }
    R-->>R: 右侧展示旧结果 + ⚠ 过期提示
    R-->>R: 按钮变为「重新分析」

    U->>R: 点击「重新分析」
    R->>M: ipc: analyze({ path, force: true })
    Note over M: 同场景二，强制调 AI 并更新缓存
```

---

## 场景五：全部分析

```mermaid
sequenceDiagram
    participant U as 用户
    participant R as 渲染进程
    participant M as 主进程
    participant C as SQLite 缓存
    participant AI as AI API

    U->>R: 点击「🤖 全部分析」
    R->>M: ipc: analyze-all()

    M->>C: 查询所有有效缓存路径
    C-->>M: [C:\Windows, C:\Program Files, ...] (已缓存)
    M->>M: 从全部目录中排除有效缓存，<br/>得到待分析列表: 30 个目录
    M-->>R: ipc: batch-progress { total: 30, remaining: 30 }

    loop 逐批处理 (每批 N 个，默认 5)
        par 批内并行请求
            M->>AI: POST /v1/chat/completions (目录A)
            AI-->>M: { verdict, confidence, ... }
        and
            M->>AI: POST /v1/chat/completions (目录B)
            AI-->>M: { verdict, confidence, ... }
        and
            M->>AI: POST /v1/chat/completions (目录C)
            AI-->>M: { verdict, confidence, ... }
        end
        M->>C: 批量保存结果
        M-->>R: ipc: batch-results [{ path, verdict, ... }, ...]
        R-->>R: 更新多个目录圆点 + 概览刷新
        Note over M: 继续下一批...
    end

    M-->>R: ipc: batch-complete { totalAnalyzed: 30 }
    R->>U: 提示 "全部分析完成"
```

### 关键点

- 排除**有效缓存**（≤7天 + 大小未变），避免浪费 token
- **逐批并行**：每批 N 个目录（默认 5），批内并行请求，批间串行，平衡速度与 API 压力
- 每批完成后刷新 UI，不等全部结束

---

## 场景六：重新扫描

```mermaid
sequenceDiagram
    participant U as 用户
    participant R as 渲染进程
    participant M as 主进程
    participant F as 文件系统
    participant C as SQLite 缓存

    U->>R: 点击「🔄 重新扫描」
    R->>M: ipc: rescan()

    M->>F: 重新 readdir 4 个区域
    F-->>M: 最新目录列表 + 元数据

    M->>M: diff 新旧目录列表
    Note over M: 新增的目录加入树<br/>消失的目录移除

    M->>C: 查询缓存
    C-->>M: 已有分析结果

    M->>C: 清理已消失目录的缓存

    M-->>R: 新的完整目录树
    M-->>R: 更新 verdict 状态
    Note over R: 大小变化 → 缓存失效 → 标记为未分析
```

### 关键点

- 重新扫描**不发 AI**，只更新元数据
- 大小变化的目录 → 旧缓存失效 → 标记为未分析（督促用户重新分析）
- 已删除的目录 → 从树和缓存中移除

---

## 场景七：设置与测试连接

```mermaid
sequenceDiagram
    participant U as 用户
    participant R as 渲染进程
    participant M as 主进程
    participant AI as AI API
    participant S as 本地加密存储

    U->>R: 打开设置 (⚙)
    R->>M: ipc: get-settings
    M->>S: 读取并解密
    S-->>M: { endpoint, key, model }
    M-->>R: settings (key 脱敏: sk-••••pXqZ)

    U->>R: 修改 endpoint / key / model
    U->>R: 点击「测试连接」
    R->>M: ipc: test-connection({ endpoint, key, model })

    M->>AI: POST {endpoint}/v1/chat/completions<br/>{ model, messages: [{ role: "user", content: "ping" }],<br/>  max_tokens: 5 }
    alt 连接成功
        AI-->>M: { choices: [...] }
        M-->>R: { success: true }
        R->>U: ✅ 连接成功
    else 连接失败
        AI-->>M: 4xx / 5xx / timeout
        M-->>R: { success: false, error: "401 Unauthorized" }
        R->>U: ❌ 连接失败: API Key 无效
    end

    U->>R: 点击「保存设置」
    R->>M: ipc: save-settings({ endpoint, key, model })
    M->>S: 加密存储
    M-->>R: saved
```

### 测试连接的作用

- 发送一条最小化请求（`max_tokens: 5`），验证 endpoint + key + model 三要素是否正确
- 不消耗大量 token，纯粹做连通性校验

---

## 场景八：分析出错

```mermaid
sequenceDiagram
    participant U as 用户
    participant R as 渲染进程
    participant M as 主进程
    participant AI as AI API

    U->>R: 点击「分析」
    R->>M: ipc: analyze({ path })

    M->>AI: POST /v1/chat/completions

    break 网络错误
        AI-->>M: Network Error / ETIMEDOUT
    end
    break API 错误
        AI-->>M: 429 Too Many Requests
    end
    break 响应格式错误
        AI-->>M: 非 JSON 或缺少字段
    end

    M-->>R: ipc: analysis-error<br/>{ error: "网络超时，请检查网络连接" }
    R-->>R: 右侧下部 → 错误卡片
    R->>U: ❌ 分析失败<br/>[重试] [取消]
```

---

## 交互时序汇总

```
启动流程:
  open → loadSettings → [config? no→settings] → autoScan → loadCache → render

用户操作:
  clickFolder → getDetail → [cache? check] → renderDetail
  clickAnalyze → analyze → [cache? skip] → AI → save → renderResult
  clickAnalyzeAll → batchAnalyze → loop: AI+save → renderEach

设置:
  openSettings → load → edit → [test? AI] → save

重新扫描:
  clickRescan → rescan → diff → cleanCache → render
```

## 状态流转图

```mermaid
stateDiagram-v2
    [*] --> 未分析: 扫描完成
    未分析 --> 分析中: 用户点「分析」
    分析中 --> 已分析: AI 返回结果
    分析中 --> 未知: AI 无法判断
    分析中 --> 错误: 网络/API 异常

    state 已分析 {
        [*] --> 有效: 7天内 + 大小未变
        有效 --> 过期: 超过7天
        有效 --> 失效: 大小变化
        过期 --> 有效: 用户重新分析
        失效 --> 有效: 用户重新分析
    }

    未知 --> 分析中: 用户重新分析
    错误 --> 分析中: 用户重试
    过期 --> 分析中: 用户重新分析
    失效 --> 未分析
```
