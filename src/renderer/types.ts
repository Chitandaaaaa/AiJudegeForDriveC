declare global {
  interface Window {
    electronAPI: import('../preload/index').ElectronAPI
  }
}

export {}
