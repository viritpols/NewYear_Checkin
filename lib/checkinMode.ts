// โหมดควบคุมการรับเช็คอินจากมือถือ (เก็บใน globalThis เพื่อแชร์ข้าม route bundle ใน process เดียวกัน)

export type CheckinMode = 'normal' | 'peak' | 'closed'

export interface CheckinModeConfig {
  mode: CheckinMode
  label: string
  shortLabel: string
  description: string
  ipLimitPerMin: number
}

export interface CheckinModeState extends CheckinModeConfig {
  updatedAt: string
}

export const CHECKIN_MODES: Record<CheckinMode, CheckinModeConfig> = {
  normal: {
    mode: 'normal',
    label: 'ปกติ',
    shortLabel: 'ปกติ (30/นาที)',
    description: 'จำกัด 30 ครั้ง/นาที ต่อ IP',
    ipLimitPerMin: 30,
  },
  peak: {
    mode: 'peak',
    label: 'ช่วงพีค',
    shortLabel: 'พีค (200/นาที)',
    description: 'จำกัด 200 ครั้ง/นาที ต่อ IP สำหรับช่วงคนมาพร้อมกันเยอะ',
    ipLimitPerMin: 200,
  },
  closed: {
    mode: 'closed',
    label: 'ปิดรับเช็คอิน',
    shortLabel: 'ปิดเช็คอิน',
    description: 'ปิดการเช็คอินจากมือถือ (หน้า Station ยังใช้งานได้)',
    ipLimitPerMin: 0,
  },
}

interface StoredModeState {
  mode: CheckinMode
  updatedAt: string
}

const GLOBAL_KEY = '__ny_checkin_mode_state__'

function getStore(): StoredModeState {
  const g = globalThis as Record<string, unknown>
  if (!g[GLOBAL_KEY]) {
    g[GLOBAL_KEY] = {
      mode: 'normal',
      updatedAt: new Date().toISOString(),
    } satisfies StoredModeState
  }
  return g[GLOBAL_KEY] as StoredModeState
}

export function isValidCheckinMode(value: unknown): value is CheckinMode {
  return value === 'normal' || value === 'peak' || value === 'closed'
}

export function getCheckinModeState(): CheckinModeState {
  const store = getStore()
  return {
    ...CHECKIN_MODES[store.mode],
    updatedAt: store.updatedAt,
  }
}

export function setCheckinMode(mode: CheckinMode): CheckinModeState {
  const store = getStore()
  store.mode = mode
  store.updatedAt = new Date().toISOString()
  return getCheckinModeState()
}
