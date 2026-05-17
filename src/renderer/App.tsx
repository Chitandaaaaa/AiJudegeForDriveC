import { useEffect } from 'react'
import { TitleBar } from './components/TitleBar'
import { DirectoryTree } from './components/DirectoryTree'
import { DetailPanel } from './components/DetailPanel'
import { StatusBar } from './components/StatusBar'
import { ContextMenu } from './components/ContextMenu'
import { SettingsDialog } from './components/SettingsDialog'
import { useStore } from './store'
import { settingsApi, analyzeApi, cacheApi } from './api'
import { useIpcEvents } from './hooks/useIpcEvents'

export default function App() {
  const { setSettings, setSettingsOpen } = useStore()
  useIpcEvents()

  useEffect(() => {
    settingsApi.get().then(s => {
      setSettings(s)
      if (!s.apiConfigured) {
        setSettingsOpen(true)
      }
    })
  }, [])

  useEffect(() => {
    const handler = async (e: Event) => {
      const path = (e as CustomEvent<string>).detail
      try {
        const result = await analyzeApi.single(path, false)
        const dir = useStore.getState().directories.get(path)
        if (dir) {
          useStore.getState().updateAnalysisResult(path, result)
          await cacheApi.save(path, result, dir.metadata.size ?? 0)
        }
      } catch (err) {
        console.error('Double-click analysis failed:', err)
      }
    }
    window.addEventListener('analyze-request', handler)
    return () => window.removeEventListener('analyze-request', handler)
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
