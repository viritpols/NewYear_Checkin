'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Lock,
  LogOut,
  RefreshCw,
  AlertCircle,
  Users,
  UserCheck,
  UserX,
  Timer,
  CheckCircle2,
  Building2,
  MapPin,
} from 'lucide-react'

// แดชบอร์ดผู้เข้างาน (ซ่อนไว้ ใช้ได้เฉพาะคนที่รู้ path + API_KEY) — ตัวเลขอย่างเดียว ไม่มีรายชื่อ

const STORAGE_KEY = 'report-admin-key'
const REFRESH_MS = 30 * 1000
const ACCENT = '#338ced' // ผ่าน validator บนพื้นเข้ม
const TRACK = 'rgba(51,140,237,0.18)'

type Row = { name: string; registered: number; arrived: number }
type Report = {
  registered: number
  arrived: number
  unknownCheckins: number
  byDepartment: Row[]
  byBranch: Row[]
  arrivals: { t: number; n: number }[]
  bucketMinutes: number
  updatedAt: string
}

const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0)
const fmt = (n: number) => n.toLocaleString('th-TH')
const timeLabel = (t: number) =>
  new Date(t).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', hour12: false })

function readStoredKey(): string {
  try {
    return sessionStorage.getItem(STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

function storeKey(value: string | null) {
  try {
    if (value) sessionStorage.setItem(STORAGE_KEY, value)
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore (private mode)
  }
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}

const card = 'rounded-3xl border border-white/10 bg-white/[0.04] backdrop-blur-xl shadow-[0_8px_40px_-12px_rgba(0,0,0,0.6)]'

/* ---------- วงแหวนสัดส่วนที่มาแล้ว ---------- */
function ProgressRing({ arrived, registered }: { arrived: number; registered: number }) {
  const pct = percent(arrived, registered)
  const size = 220
  const stroke = 16
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const offset = c * (1 - (registered ? arrived / registered : 0))

  return (
    <div className={`${card} p-6 flex flex-col items-center justify-center text-center relative overflow-hidden`}>
      <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full bg-[#338ced]/20 blur-3xl pointer-events-none" />
      <p className="text-sm font-medium text-gray-300 self-start relative">สัดส่วนที่มาแล้ว</p>
      <div className="relative mt-2" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={`มาแล้ว ${pct}% (${arrived} จาก ${registered} คน)`}
        >
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={TRACK} strokeWidth={stroke} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={ACCENT}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(.2,.8,.2,1)', filter: 'drop-shadow(0 0 10px rgba(51,140,237,.55))' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-6xl font-bold text-white tabular-nums leading-none">
            {pct}
            <span className="text-3xl text-gray-300">%</span>
          </span>
          <span className="mt-2 text-sm text-gray-400 tabular-nums">
            {fmt(arrived)} / {fmt(registered)} คน
          </span>
        </div>
      </div>
      <p className="relative mt-3 text-sm text-gray-400">
        เหลืออีก <span className="text-white font-semibold tabular-nums">{fmt(registered - arrived)}</span> คน
      </p>
    </div>
  )
}

/* ---------- การ์ดตัวเลข ---------- */
function Kpi({
  icon: Icon,
  label,
  value,
  sub,
  tone = 'blue',
}: {
  icon: typeof Users
  label: string
  value: string
  sub?: string
  tone?: 'blue' | 'gray'
}) {
  return (
    <div className={`${card} p-5 flex flex-col justify-between min-h-[8.5rem]`}>
      <div className="flex items-center gap-3">
        <span
          className={`inline-flex items-center justify-center w-10 h-10 rounded-xl ${
            tone === 'blue' ? 'bg-[#338ced]/15 text-[#7db8f5]' : 'bg-white/5 text-gray-400'
          }`}
        >
          <Icon className="w-5 h-5" />
        </span>
        <span className="text-sm font-medium text-gray-300">{label}</span>
      </div>
      <div className="mt-3">
        <p className="text-4xl font-bold text-white tabular-nums leading-tight">{value}</p>
        {sub && <p className="text-sm text-gray-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  )
}

/* ---------- กราฟคนสะสมตามเวลา ---------- */
function ArrivalsChart({ report }: { report: Report }) {
  const [wrapRef, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  // เติมช่องเวลาที่ไม่มีคนมาเป็น 0 แล้วคิดยอดสะสม
  // ถ้าช่วงเวลายาวมาก (เช่นข้อมูลทดสอบหลายวัน) ขยายช่องให้เหลือไม่เกิน ~96 จุด
  const { points, step, multiDay } = useMemo(() => {
    const base = report.bucketMinutes * 60 * 1000
    const a = report.arrivals
    if (a.length === 0) return { points: [], step: base, multiDay: false }
    let end = a[a.length - 1].t
    const nowBucket = Math.floor(Date.now() / base) * base
    // ระหว่างงาน ลากเส้นต่อถึงเวลาปัจจุบัน (ไม่เกิน 3 ชม. หลังคนล่าสุด)
    if (nowBucket > end && nowBucket - end <= 3 * 60 * 60 * 1000) end = nowBucket
    const span = end - a[0].t
    const step = [1, 2, 4, 8, 12, 24, 48, 96].map(k => k * base).find(s => span / s <= 96) ?? 96 * base
    const map = new Map<number, number>()
    for (const x of a) {
      const b = Math.floor(x.t / step) * step
      map.set(b, (map.get(b) || 0) + x.n)
    }
    const start = Math.floor(a[0].t / step) * step
    const out: { t: number; n: number; total: number }[] = []
    let total = 0
    for (let t = start - step; t <= end; t += step) {
      const n = map.get(t) || 0
      total += n
      out.push({ t, n, total })
    }
    return { points: out, step, multiDay: span > 24 * 60 * 60 * 1000 }
  }, [report.arrivals, report.bucketMinutes])

  const label = (t: number) =>
    multiDay
      ? new Date(t).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
      : timeLabel(t)
  const stepText = step >= 60 * 60 * 1000 ? `${step / 3600000} ชั่วโมง` : `${step / 60000} นาที`

  const height = 240
  const pad = { top: 16, right: 16, bottom: 28, left: 44 }
  const innerW = Math.max(0, width - pad.left - pad.right)
  const innerH = height - pad.top - pad.bottom
  const yMax = Math.max(report.registered, points.at(-1)?.total ?? 0, 1)
  const x = (i: number) => pad.left + (points.length <= 1 ? innerW / 2 : (i / (points.length - 1)) * innerW)
  const y = (v: number) => pad.top + innerH - (v / yMax) * innerH

  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.total).toFixed(1)}`).join(' ')
  const area = points.length
    ? `${line} L${x(points.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`
    : ''
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(f => Math.round(yMax * f))
  const xTickEvery = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(innerW / 90))))

  const peak = points.reduce((best, p) => (p.n > (best?.n ?? 0) ? p : best), null as (typeof points)[number] | null)
  const h = hover != null ? points[hover] : null

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    if (points.length === 0) return
    const rect = e.currentTarget.getBoundingClientRect()
    const rel = (e.clientX - rect.left) / Math.max(1, rect.width)
    setHover(Math.min(points.length - 1, Math.max(0, Math.round(rel * (points.length - 1)))))
  }

  return (
    <section className={`${card} p-6`}>
      <div className="flex flex-wrap items-end justify-between gap-2 mb-4">
        <div>
          <h2 className="text-lg font-bold text-white">คนมาถึงสะสมตามเวลา</h2>
          <p className="text-sm text-gray-400">นับจากเช็คอินครั้งแรกของแต่ละคน · ช่องละ {stepText}</p>
        </div>
        {peak && peak.n > 0 && (
          <p className="text-sm text-gray-300">
            ช่วงคนมาเยอะสุด{' '}
            <span className="font-semibold text-white tabular-nums">
              {label(peak.t)}–{label(peak.t + step)}
            </span>{' '}
            <span className="text-gray-400 tabular-nums">(+{fmt(peak.n)} คน)</span>
          </p>
        )}
      </div>

      <div ref={wrapRef} className="relative w-full">
        {points.length === 0 ? (
          <div className="h-[240px] flex items-center justify-center text-gray-400">ยังไม่มีคนเช็คอิน</div>
        ) : width > 0 ? (
          <>
            <svg width={width} height={height} role="img" aria-label="กราฟจำนวนคนมาถึงสะสมตามเวลา">
              <defs>
                <linearGradient id="arrivals-fill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor={ACCENT} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={ACCENT} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              {yTicks.map(v => (
                <g key={v}>
                  <line
                    x1={pad.left}
                    x2={width - pad.right}
                    y1={y(v)}
                    y2={y(v)}
                    stroke="rgba(255,255,255,0.07)"
                    strokeDasharray={v === yMax ? '4 4' : undefined}
                  />
                  <text x={pad.left - 8} y={y(v)} dy="0.32em" textAnchor="end" fontSize={11} fill="#9ca3af" className="tabular-nums">
                    {fmt(v)}
                  </text>
                </g>
              ))}
              {points.map((p, i) =>
                i % xTickEvery === 0 ? (
                  <text key={p.t} x={x(i)} y={height - 8} textAnchor="middle" fontSize={11} fill="#9ca3af" className="tabular-nums">
                    {label(p.t + step)}
                  </text>
                ) : null
              )}
              <path d={area} fill="url(#arrivals-fill)" />
              <path d={line} fill="none" stroke={ACCENT} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {h && hover != null && (
                <>
                  <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={y(0)} stroke="rgba(255,255,255,0.25)" />
                  <circle cx={x(hover)} cy={y(h.total)} r={5} fill={ACCENT} stroke="#0b1220" strokeWidth={2} />
                </>
              )}
              <rect
                x={pad.left}
                y={pad.top}
                width={innerW}
                height={innerH}
                fill="transparent"
                onPointerMove={onMove}
                onPointerLeave={() => setHover(null)}
              />
            </svg>
            {h && hover != null && (
              <div
                className="pointer-events-none absolute z-10 rounded-xl border border-white/10 bg-gray-950/95 px-3 py-2 text-sm shadow-xl"
                style={{
                  left: Math.min(Math.max(x(hover) - 80, 0), width - 160),
                  top: Math.max(y(h.total) - 78, 0),
                  width: 160,
                }}
              >
                <p className="text-gray-400 tabular-nums">
                  {label(h.t)}–{label(h.t + step)}
                </p>
                <p className="text-white font-semibold tabular-nums">สะสม {fmt(h.total)} คน</p>
                <p className="text-gray-300 tabular-nums">ช่วงนี้ +{fmt(h.n)} คน</p>
              </div>
            )}
          </>
        ) : (
          <div className="h-[240px]" />
        )}
      </div>
    </section>
  )
}

/* ---------- รายการแยกแผนก/สาขา ---------- */
type SortBy = 'registered' | 'pct'

function Breakdown({ title, icon: Icon, rows }: { title: string; icon: typeof Users; rows: Row[] }) {
  const [sortBy, setSortBy] = useState<SortBy>('registered')
  const sorted = useMemo(() => {
    const copy = [...rows]
    if (sortBy === 'pct')
      copy.sort(
        (a, b) => percent(b.arrived, b.registered) - percent(a.arrived, a.registered) || b.registered - a.registered
      )
    return copy
  }, [rows, sortBy])
  const complete = rows.filter(r => r.registered > 0 && r.arrived >= r.registered).length

  return (
    <section className={`${card} p-6 flex flex-col`}>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#338ced]/15 text-[#7db8f5]">
            <Icon className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-white leading-tight">{title}</h2>
            <p className="text-sm text-gray-400">
              {rows.length} กลุ่ม · มาครบแล้ว {complete} กลุ่ม
            </p>
          </div>
        </div>
        <div className="inline-flex rounded-xl bg-white/5 p-1 text-sm" role="group" aria-label="เรียงลำดับ">
          {(
            [
              ['registered', 'จำนวนคน'],
              ['pct', '% มาแล้ว'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setSortBy(key)}
              aria-pressed={sortBy === key}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                sortBy === key ? 'bg-[#338ced] text-white' : 'text-gray-300 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {sorted.length === 0 ? (
        <p className="text-gray-400">ยังไม่มีข้อมูล</p>
      ) : (
        <ul className="space-y-4 max-h-[28rem] overflow-y-auto pr-1">
          {sorted.map(r => {
            const pct = percent(r.arrived, r.registered)
            const done = r.registered > 0 && r.arrived >= r.registered
            return (
              <li
                key={r.name}
                title={`${r.name}: มาแล้ว ${r.arrived} จาก ${r.registered} คน (${pct}%) · ยังไม่มา ${r.registered - r.arrived} คน`}
              >
                <div className="flex items-baseline justify-between gap-3 mb-1.5">
                  <span className="text-gray-100 truncate flex items-center gap-1.5">
                    {r.name}
                    {done && <CheckCircle2 className="w-4 h-4 text-[#7db8f5] flex-shrink-0" aria-label="มาครบแล้ว" />}
                  </span>
                  <span className="tabular-nums text-sm whitespace-nowrap">
                    <span className="text-white font-semibold">{fmt(r.arrived)}</span>
                    <span className="text-gray-400">/{fmt(r.registered)}</span>
                    <span className="ml-2 inline-block w-10 text-right text-gray-300">{pct}%</span>
                  </span>
                </div>
                <div className="h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: TRACK }} role="img" aria-label={`${r.name} มาแล้ว ${pct}%`}>
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${pct}%`, backgroundColor: ACCENT, transition: 'width 700ms cubic-bezier(.2,.8,.2,1)' }}
                  />
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export default function ReportPage() {
  const [adminKey, setAdminKey] = useState('')
  const [keyInput, setKeyInput] = useState('')
  const [authError, setAuthError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const [report, setReport] = useState<Report | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const load = useCallback(async (key: string) => {
    setLoading(true)
    try {
      const res = await fetch('/api/report', { headers: { 'x-api-key': key }, cache: 'no-store' })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.success) {
        setReport(data.data)
        setLoadError(null)
        return { ok: true as const }
      }
      return { ok: false as const, status: res.status, error: data.error || 'เกิดข้อผิดพลาด' }
    } catch {
      return { ok: false as const, status: 0, error: 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้' }
    } finally {
      setLoading(false)
    }
  }, [])

  const tryLogin = useCallback(async (key: string) => {
    setChecking(true)
    setAuthError(null)
    const result = await load(key)
    setChecking(false)
    // 500 = รหัสถูกแต่ฐานข้อมูลมีปัญหา -> ให้เข้าได้ แต่แสดง error
    if (result.ok || result.status === 500) {
      setAdminKey(key)
      storeKey(key)
      if (!result.ok) setLoadError(result.error)
    } else {
      storeKey(null)
      setAuthError(result.error)
    }
  }, [load])

  const refresh = useCallback(async () => {
    const result = await load(adminKey)
    if (result.ok) return
    if (result.status === 401) {
      storeKey(null)
      setAdminKey('')
      setAuthError(result.error)
    } else {
      setLoadError(result.error)
    }
  }, [adminKey, load])

  useEffect(() => {
    const saved = readStoredKey()
    if (saved) tryLogin(saved)
  }, [tryLogin])

  // อัปเดตอัตโนมัติระหว่างงาน
  useEffect(() => {
    if (!adminKey) return
    const timer = setInterval(refresh, REFRESH_MS)
    return () => clearInterval(timer)
  }, [adminKey, refresh])

  const handleLogout = () => {
    storeKey(null)
    setAdminKey('')
    setKeyInput('')
    setReport(null)
    setLoadError(null)
  }

  const bg = 'min-h-screen bg-[radial-gradient(ellipse_at_top,_rgba(51,140,237,0.18),_transparent_55%),linear-gradient(135deg,#000_0%,#0b1220_50%,#0a1a3a_100%)]'

  if (!adminKey) {
    return (
      <div className={`${bg} flex items-center justify-center px-4`}>
        <form
          onSubmit={e => {
            e.preventDefault()
            if (keyInput.trim()) tryLogin(keyInput.trim())
          }}
          className={`${card} w-full max-w-sm p-8 space-y-5`}
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#338ced]/15 text-[#7db8f5]">
              <Lock className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-xl font-bold text-white leading-tight">แดชบอร์ดผู้เข้างาน</h1>
              <p className="text-sm text-gray-400">สำหรับผู้ดูแลเท่านั้น</p>
            </div>
          </div>
          <input
            type="password"
            autoComplete="off"
            value={keyInput}
            onChange={e => setKeyInput(e.target.value)}
            placeholder="รหัสผู้ดูแล (API_KEY)"
            aria-label="รหัสผู้ดูแล (API_KEY)"
            className="w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2.5 text-white placeholder-gray-500 focus:outline-none focus:border-[#338ced] focus:ring-1 focus:ring-[#338ced]"
            autoFocus
          />
          {authError && (
            <p className="text-sm text-red-400 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              {authError}
            </p>
          )}
          <button
            type="submit"
            disabled={checking || !keyInput.trim()}
            className="w-full rounded-xl bg-[#338ced] hover:bg-[#4a9af0] disabled:opacity-50 py-2.5 font-semibold text-white transition-colors"
          >
            {checking ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
          </button>
        </form>
      </div>
    )
  }

  const registered = report?.registered ?? 0
  const arrived = report?.arrived ?? 0

  // คนมาใน 15 นาทีล่าสุด (ช่องเวลาปัจจุบัน + ช่องก่อนหน้าที่ทับช่วง)
  const recent = (() => {
    if (!report) return 0
    const since = Date.now() - 15 * 60 * 1000
    const step = report.bucketMinutes * 60 * 1000
    return report.arrivals.filter(a => a.t + step > since).reduce((s, a) => s + a.n, 0)
  })()

  return (
    <div className={`${bg} px-4 py-8 sm:px-6`}>
      <div className="max-w-6xl mx-auto space-y-6">
        {/* หัวข้อ */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-bold text-white">แดชบอร์ดผู้เข้างาน</h1>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#338ced]/40 bg-[#338ced]/10 px-2.5 py-0.5 text-xs font-semibold text-[#7db8f5]">
                <span className="relative flex w-2 h-2">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-[#338ced] opacity-75 animate-ping" />
                  <span className="relative inline-flex w-2 h-2 rounded-full bg-[#338ced]" />
                </span>
                LIVE
              </span>
            </div>
            <p className="text-sm text-gray-400 mt-1">
              {report
                ? `อัปเดตล่าสุด ${new Date(report.updatedAt).toLocaleTimeString('th-TH')} · อัปเดตอัตโนมัติทุก 30 วินาที`
                : 'กำลังโหลด...'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={refresh}
              disabled={loading}
              className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-gray-200 hover:bg-white/10 disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              รีเฟรช
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              ออกจากระบบ
            </button>
          </div>
        </header>

        {loadError && (
          <p className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            {loadError}
          </p>
        )}

        {report && (
          <>
            {report.unknownCheckins > 0 && (
              <p className="rounded-2xl border border-yellow-500/30 bg-yellow-500/10 px-4 py-3 text-sm text-yellow-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                มีเช็คอิน {fmt(report.unknownCheckins)} รหัสที่ไม่อยู่ในรายชื่อพนักงาน (ไม่นับรวมในยอด)
              </p>
            )}

            <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <ProgressRing arrived={arrived} registered={registered} />
              <div className="grid grid-cols-2 gap-4 sm:gap-6">
                <Kpi icon={Users} label="ลงทะเบียน" value={fmt(registered)} sub="คน" />
                <Kpi icon={UserCheck} label="มาแล้ว" value={fmt(arrived)} sub={`${percent(arrived, registered)}% ของทั้งหมด`} />
                <Kpi icon={UserX} label="ยังไม่มา" value={fmt(registered - arrived)} sub="คน" tone="gray" />
                <Kpi icon={Timer} label="มาใน 15 นาทีล่าสุด" value={`+${fmt(recent)}`} sub="คน" />
              </div>
            </div>

            <ArrivalsChart report={report} />

            <div className="grid gap-6 lg:grid-cols-2">
              <Breakdown title="แยกตามแผนก" icon={Building2} rows={report.byDepartment} />
              <Breakdown title="แยกตามสาขา" icon={MapPin} rows={report.byBranch} />
            </div>
          </>
        )}
      </div>
    </div>
  )
}
