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
