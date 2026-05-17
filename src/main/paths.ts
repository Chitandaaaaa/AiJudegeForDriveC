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
  const normalized = path.replace(/\//g, '\\').toLowerCase()
  for (const w of WHITELIST) {
    if (normalized === w.toLowerCase()) return true
  }
  return false
}
