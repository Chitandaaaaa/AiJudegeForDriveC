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
    await settingsApi.save({ ...form, apiKey: fullKey || undefined })
    setSettings({ ...form, apiConfigured: !!(form.endpoint && form.model && (fullKey || settings?.apiKey)) })
    setSettingsOpen(false)
    setTestResult(null)
  }

  const handleTest = async () => {
    // Prefer full key, fall back to saved key
    const key = fullKey || (showKey ? form.apiKey : '')
    if (!key) { setTestResult({ success: false, error: '请先填写 API Key' }); return }
    const result = await settingsApi.testConnection(form.endpoint, key, form.model)
    setTestResult(result)
  }

  const handleClearCache = async () => {
    await cacheApi.clear()
    setCacheCount(0)
    useStore.getState().clearAllResults()
  }

  const update = (patch: Partial<AppSettings>) => setForm({ ...form, ...patch })

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setSettingsOpen(false)}>
      <div className="bg-[#252526] rounded-lg shadow-2xl w-[480px] max-h-[80vh] overflow-y-auto border border-gray-700"
        onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-700">
          <h2 className="text-gray-200 font-medium">⚙ 设置</h2>
          <button onClick={() => setSettingsOpen(false)} className="text-gray-400 hover:text-white text-lg">✕</button>
        </div>

        <div className="p-5 space-y-5">
          <Section title="AI 配置">
            <Field label="API Endpoint">
              <input value={form.endpoint} onChange={e => update({ endpoint: e.target.value })}
                className="input" placeholder="https://api.openai.com/v1" />
            </Field>
            <Field label="API Key">
              <div className="flex gap-2">
                <input value={form.apiKey} onChange={e => { update({ apiKey: e.target.value }); setFullKey(e.target.value) }}
                  className="input flex-1" type={showKey ? 'text' : 'password'} placeholder="sk-..." />
                <button onClick={() => setShowKey(!showKey)}
                  className="px-2 py-1 text-xs bg-gray-700 rounded hover:bg-gray-600 text-gray-300">
                  {showKey ? '🙈' : '👁'}
                </button>
              </div>
            </Field>
            <Field label="Model">
              <input value={form.model} onChange={e => update({ model: e.target.value })}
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

          <Section title="缓存">
            <Field label="缓存有效期 (天)">
              <input type="number" min={1} max={365} value={form.cacheDays}
                onChange={e => update({ cacheDays: parseInt(e.target.value) || 7 })}
                className="input w-24" />
            </Field>
            <div className="text-xs text-gray-400">缓存数量: {cacheCount} 条</div>
            <button onClick={handleClearCache}
              className="px-3 py-1.5 text-xs bg-red-900/50 hover:bg-red-800 text-red-300 rounded">
              🗑 清除所有缓存
            </button>
          </Section>

          <Section title="扫描">
            <Toggle label="显示隐藏文件夹" checked={form.showHidden}
              onChange={v => update({ showHidden: v })} />
            <Toggle label="显示系统文件夹" checked={form.showSystem}
              onChange={v => update({ showSystem: v })} />
            <Toggle label="启动时自动扫描" checked={form.autoScan}
              onChange={v => update({ autoScan: v })} />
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
