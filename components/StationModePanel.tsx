'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Ban,
  Check,
  ChevronDown,
  Loader2,
  ShieldCheck,
  SlidersHorizontal,
  Zap,
} from 'lucide-react'
import type { CheckinMode, CheckinModeState } from '@/lib/checkinMode'

interface StationModePanelProps {
  adminKey: string
  onUnauthorized?: () => void
}

const MODE_OPTIONS: {
  mode: CheckinMode
  label: string
  shortLabel: string
  description: string
  dotClass: string
  activeCardClass: string
  badgeClass: string
  icon: typeof ShieldCheck
}[] = [
  {
    mode: 'normal',
    label: 'ปกติ',
    shortLabel: 'ปกติ (30/นาที)',
    description: 'จำกัด 30 req/นาที ต่อ IP สำหรับการใช้งานทั่วไป',
    dotClass: 'bg-emerald-400',
    activeCardClass: 'border-emerald-500/60 bg-emerald-500/10',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
    icon: ShieldCheck,
  },
  {
    mode: 'peak',
    label: 'ช่วงพีค',
    shortLabel: 'พีค (200/นาที)',
    description: 'จำกัด 200 req/นาที ต่อ IP รับคนมาพร้อมกันเยอะ',
    dotClass: 'bg-amber-400',
    activeCardClass: 'border-amber-500/60 bg-amber-500/10',
    badgeClass: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
    icon: Zap,
  },
  {
    mode: 'closed',
    label: 'ปิดรับเช็คอิน',
    shortLabel: 'ปิดเช็คอิน',
    description: 'ปิดเช็คอินจากมือถือ (หน้า Station ยังคีย์ได้ปกติ)',
    dotClass: 'bg-red-400',
    activeCardClass: 'border-red-500/60 bg-red-500/10',
    badgeClass: 'border-red-500/40 bg-red-500/10 text-red-200',
    icon: Ban,
  },
]

export default function StationModePanel({ adminKey, onUnauthorized }: StationModePanelProps) {
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<CheckinModeState | null>(null)
  const [loading, setLoading] = useState(false)
  const [savingMode, setSavingMode] = useState<CheckinMode | null>(null)
  const [confirmClose, setConfirmClose] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const fetchMode = useCallback(async () => {
    if (!adminKey) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/checkin/mode', {
        headers: { 'x-api-key': adminKey },
        cache: 'no-store',
      })
      if (res.status === 401) {
        onUnauthorized?.()
        return
      }
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.success && data.data) {
        setState(data.data)
      } else {
        setError(data.error || 'โหลดสถานะโหมดไม่สำเร็จ')
      }
    } catch {
      setError('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้')
    } finally {
      setLoading(false)
    }
  }, [adminKey, onUnauthorized])

  useEffect(() => {
    fetchMode()
  }, [fetchMode])

  // ปิด panel เมื่อคลิกนอกกล่องหรือกด Escape
  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
        setConfirmClose(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        setConfirmClose(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const applyMode = async (mode: CheckinMode) => {
    if (!adminKey || savingMode) return
    setSavingMode(mode)
    setError(null)
    try {
      const res = await fetch('/api/checkin/mode', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': adminKey,
        },
        body: JSON.stringify({ mode }),
      })
      if (res.status === 401) {
        onUnauthorized?.()
        return
      }
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.success && data.data) {
        setState(data.data)
        setConfirmClose(false)
      } else {
        setError(data.error || 'เปลี่ยนโหมดไม่สำเร็จ')
      }
    } catch {
      setError('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้')
    } finally {
      setSavingMode(null)
    }
  }

  const currentMode = state?.mode ?? 'normal'
  const currentMeta = MODE_OPTIONS.find((m) => m.mode === currentMode) ?? MODE_OPTIONS[0]

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open
          setOpen(next)
          setConfirmClose(false)
          if (next) fetchMode()
        }}
        aria-expanded={open}
        aria-label="ควบคุมโหมด Rate Limit เช็คอิน"
        className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all backdrop-blur-md ${currentMeta.badgeClass} hover:brightness-110`}
      >
        <span className={`h-2 w-2 rounded-full ${currentMeta.dotClass} ${currentMode === 'closed' ? '' : 'animate-pulse'}`} />
        <SlidersHorizontal className="h-3.5 w-3.5 opacity-80" />
        <span>{currentMeta.shortLabel}</span>
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-blue-500/30 bg-gray-900/95 p-4 shadow-2xl backdrop-blur-xl z-30 space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-gray-800 pb-2.5">
            <div>
              <h2 className="text-sm font-semibold text-white">โหมดเช็คอิน (Rate Limit)</h2>
              <p className="text-xs text-gray-400">สลับได้ทันที มีผลกับเช็คอินจากมือถือ</p>
            </div>
            {loading && <Loader2 className="h-4 w-4 text-blue-400 animate-spin flex-shrink-0" />}
          </div>

          <div className="space-y-2">
            {MODE_OPTIONS.map((opt) => {
              const Icon = opt.icon
              const isActive = currentMode === opt.mode
              const isSaving = savingMode === opt.mode
              return (
                <button
                  key={opt.mode}
                  type="button"
                  disabled={!!savingMode}
                  onClick={() => {
                    if (isActive) return
                    if (opt.mode === 'closed') {
                      setConfirmClose(true)
                      return
                    }
                    setConfirmClose(false)
                    applyMode(opt.mode)
                  }}
                  className={`w-full rounded-xl border px-3 py-2.5 text-left transition-all flex items-start gap-3 disabled:opacity-60 ${
                    isActive
                      ? opt.activeCardClass
                      : 'border-gray-800 bg-gray-800/40 hover:border-gray-700 hover:bg-gray-800/70'
                  }`}
                >
                  <span className={`mt-0.5 inline-flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg border ${opt.badgeClass}`}>
                    {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Icon className="h-3.5 w-3.5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white">{opt.label}</span>
                      {isActive && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300">
                          <Check className="h-3.5 w-3.5" />
                          ใช้อยู่
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-400 mt-0.5 leading-snug">{opt.description}</p>
                  </div>
                </button>
              )
            })}
          </div>

          {confirmClose && currentMode !== 'closed' && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/50 p-3 space-y-2.5">
              <p className="text-xs text-red-200 leading-relaxed">
                ยืนยัน<b>ปิดรับเช็คอินจากมือถือ</b>ใช่ไหม? (สามารถกดเปิดกลับมาได้ตลอด และหน้า Station ยังใช้งานได้)
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!!savingMode}
                  onClick={() => applyMode('closed')}
                  className="flex-1 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 py-1.5 text-xs font-semibold text-white transition-colors"
                >
                  {savingMode === 'closed' ? 'กำลังปิด...' : 'ยืนยันปิดเช็คอิน'}
                </button>
                <button
                  type="button"
                  disabled={!!savingMode}
                  onClick={() => setConfirmClose(false)}
                  className="rounded-lg border border-gray-700 px-3 py-1.5 text-xs text-gray-300 hover:text-white transition-colors"
                >
                  ยกเลิก
                </button>
              </div>
            </div>
          )}

          {error && (
            <p className="flex items-start gap-1.5 text-xs text-red-400">
              <AlertCircle className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
              {error}
            </p>
          )}

          {state?.updatedAt && (
            <p className="text-[11px] text-gray-500 text-right">
              อัปเดตล่าสุด {new Date(state.updatedAt).toLocaleTimeString('th-TH', { hour12: false })}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
