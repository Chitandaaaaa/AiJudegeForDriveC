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
