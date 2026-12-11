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
  Search,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Maximize2,
  Minimize2,
} from 'lucide-react'

// แดชบอร์ดผู้เข้างาน (ซ่อนไว้ ใช้ได้เฉพาะคนที่รู้ path + API_KEY) — ธีม "Choices That Matter 2027" + รายชื่อ PDPA

const STORAGE_KEY = 'report-admin-key'
const REFRESH_MS = 30 * 1000
const PATINA = '#3D735D'
const PATINA_LIGHT = '#6BAA8E'
const BRASS = '#B8954A'
const TRACK = 'rgba(184, 149, 74, 0.20)'

type Row = { name: string; registered: number; arrived: number }
type StaffPerson = { name: string; department: string; branch: string; arrivedAt?: string | null }
type Report = {
  registered: number
  arrived: number
  unknownCheckins: number
  byDepartment: Row[]
  byBranch: Row[]
  arrivals: { t: number; n: number }[]
  arrivedList?: StaffPerson[]
  absent?: StaffPerson[]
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

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => {
      setSize({
        width: Math.floor(entry.contentRect.width),
        height: Math.floor(entry.contentRect.height),
      })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, size] as const
}

function useFullscreen() {
  const [browserFs, setBrowserFs] = useState(false)
  const [overrideNormal, setOverrideNormal] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(display-mode: fullscreen)')
    const sync = () => {
      const active = mq.matches || Boolean(document.fullscreenElement)
      setBrowserFs(prev => {
        if (prev !== active) setOverrideNormal(false)
        return active
      })
    }
    sync()
    mq.addEventListener('change', sync)
    document.addEventListener('fullscreenchange', sync)
    window.addEventListener('resize', sync)
    return () => {
      mq.removeEventListener('change', sync)
      document.removeEventListener('fullscreenchange', sync)
      window.removeEventListener('resize', sync)
    }
  }, [])

  const isFullscreen = browserFs && !overrideNormal

  const toggle = useCallback(async () => {
    if (isFullscreen) {
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen()
        } catch {
          setOverrideNormal(true)
        }
      } else {
        // กรณีเข้าเต็มจอด้วยปุ่ม F11 (JS ออกจาก F11 ไม่ได้) → สลับกลับมาโชว์ส่วนล่างแทน
        setOverrideNormal(true)
      }
      return
    }
    if (browserFs) {
      setOverrideNormal(false)
      return
    }
    try {
      await document.documentElement.requestFullscreen()
    } catch {
      // ignore
    }
  }, [isFullscreen, browserFs])

  return { isFullscreen, toggle }
}

const card = 'card-cream rounded-3xl relative overflow-hidden'

/* ---------- วงแหวนสัดส่วนที่มาแล้ว ---------- */
function ProgressRing({
  arrived,
  registered,
  fullscreen = false,
}: {
  arrived: number
  registered: number
  fullscreen?: boolean
}) {
  const pct = percent(arrived, registered)
  const size = fullscreen ? 236 : 248
  const stroke = 18
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const offset = c * (1 - (registered ? Math.min(1, arrived / registered) : 0))

  return (
    <div
      className={`${card} ${
        fullscreen ? 'p-5 xl:p-7' : 'p-6 sm:p-7'
      } flex flex-col items-center justify-center text-center`}
    >
      <div className="absolute top-0 inset-x-0 h-1 brass-rule" />
      <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full bg-brass-300/25 blur-3xl pointer-events-none" />
      <div className="w-full flex items-center justify-between relative">
        <p className="text-sm font-semibold tracking-wide text-brass-700">สัดส่วนผู้เข้าร่วมงาน</p>
        <span className="rounded-full bg-patina-50 border border-patina-300/60 px-2.5 py-0.5 text-xs font-semibold text-patina-700 tabular-nums">
          {fmt(arrived)} / {fmt(registered)} คน
        </span>
      </div>
      <div className={`relative ${fullscreen ? 'mt-2 xl:mt-4' : 'mt-4'}`} style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={`มาแล้ว ${pct}% (${arrived} จาก ${registered} คน)`}
        >
          <defs>
            <linearGradient id="ring-ceremony" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#D4B46A" />
              <stop offset="50%" stopColor="#4E8F74" />
              <stop offset="100%" stopColor="#2F5A49" />
            </linearGradient>
          </defs>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={TRACK} strokeWidth={stroke} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="url(#ring-ceremony)"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={{
              transition: 'stroke-dashoffset 900ms cubic-bezier(.2,.8,.2,1)',
              filter: 'drop-shadow(0 4px 12px rgba(61, 115, 93, 0.30))',
            }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-6xl sm:text-7xl font-extrabold text-ink tabular-nums leading-none tracking-tight">
            {pct}
            <span className="text-3xl font-bold text-brass-600">%</span>
          </span>
          <span className="mt-2 text-sm font-medium text-ink/60 tabular-nums">
            มาแล้ว {fmt(arrived)} คน
          </span>
        </div>
      </div>
      <div className="relative mt-4 inline-flex items-center gap-2 rounded-full bg-cream-200/75 border border-brass-400/40 px-4 py-1.5 text-sm text-ink/80">
        <span>เหลืออีก</span>
        <span className="font-bold text-copper-600 tabular-nums">{fmt(Math.max(0, registered - arrived))}</span>
        <span>คน</span>
      </div>
    </div>
  )
}

/* ---------- การ์ดตัวเลข KPI ---------- */
function Kpi({
  icon: Icon,
  label,
  value,
  sub,
  tone = 'brass',
  fullscreen = false,
}: {
  icon: typeof Users
  label: string
  value: string
  sub?: string
  tone?: 'patina' | 'brass' | 'copper' | 'live'
  fullscreen?: boolean
}) {
  const styles = {
    patina: {
      wrap: 'border-patina-400/60 bg-gradient-to-br from-cream-50/95 via-patina-50/75 to-patina-100/50',
      bar: 'bg-gradient-to-r from-patina-400 via-patina-600 to-patina-400',
      icon: 'bg-patina-500 text-cream-50 shadow-sm shadow-patina-600/30',
      val: 'text-patina-800',
      sub: 'text-patina-700/80',
    },
    brass: {
      wrap: '',
      bar: 'brass-rule',
      icon: 'bg-brass-200/70 text-brass-800 border border-brass-400/40',
      val: 'text-ink',
      sub: 'text-ink/60',
    },
    copper: {
      wrap: '',
      bar: 'bg-gradient-to-r from-transparent via-copper-400 to-transparent',
      icon: 'bg-copper-300/25 text-copper-700 border border-copper-400/35',
      val: 'text-copper-700',
      sub: 'text-ink/60',
    },
    live: {
      wrap: '',
      bar: 'bg-gradient-to-r from-transparent via-patina-500 to-transparent',
      icon: 'bg-patina-100 text-patina-700 border border-patina-300/60',
      val: 'text-brass-800',
      sub: 'text-ink/60',
    },
  }[tone]

  return (
    <div
      className={`${card} ${styles.wrap} ${
        fullscreen ? 'p-5 xl:p-6 min-h-[8.5rem]' : 'p-5 sm:p-6 min-h-[9.5rem]'
      } flex flex-col justify-between`}
    >
      <div className={`absolute top-0 inset-x-0 h-1 ${styles.bar}`} />
      <div className="flex items-center gap-3">
        <span className={`inline-flex items-center justify-center w-11 h-11 rounded-2xl ${styles.icon}`}>
          <Icon className="w-5 h-5" />
        </span>
        <span className="text-sm sm:text-base font-semibold text-ink/75">{label}</span>
      </div>
      <div className={fullscreen ? 'mt-3' : 'mt-4'}>
        <p
          className={`${
            fullscreen ? 'text-5xl xl:text-6xl' : 'text-4xl sm:text-5xl'
          } font-extrabold tabular-nums leading-none tracking-tight ${styles.val}`}
        >
          {value}
        </p>
        {sub && <p className={`text-sm font-medium mt-2 ${styles.sub}`}>{sub}</p>}
      </div>
    </div>
  )
}

/* ---------- กราฟคนสะสมตามเวลา ---------- */
function ArrivalsChart({ report, fullscreen = false }: { report: Report; fullscreen?: boolean }) {
  const [wrapRef, size] = useSize<HTMLDivElement>()
  const width = size.width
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

  const height = fullscreen ? Math.max(180, size.height || 260) : 250
  const pad = { top: 18, right: 20, bottom: 30, left: 48 }
  const innerW = Math.max(0, width - pad.left - pad.right)
  const innerH = Math.max(40, height - pad.top - pad.bottom)
  const yMax = Math.max(report.registered, points.at(-1)?.total ?? 0, 1)
  const x = (i: number) => pad.left + (points.length <= 1 ? innerW / 2 : (i / (points.length - 1)) * innerW)
  const y = (v: number) => pad.top + innerH - (v / yMax) * innerH

  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.total).toFixed(1)}`).join(' ')
  const area = points.length
    ? `${line} L${x(points.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`
    : ''
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(f => Math.round(yMax * f))
  const xTickEvery = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(innerW / 92))))

  const peak = points.reduce((best, p) => (p.n > (best?.n ?? 0) ? p : best), null as (typeof points)[number] | null)
  const h = hover != null ? points[hover] : null

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    if (points.length === 0) return
    const rect = e.currentTarget.getBoundingClientRect()
    const rel = (e.clientX - rect.left) / Math.max(1, rect.width)
    setHover(Math.min(points.length - 1, Math.max(0, Math.round(rel * (points.length - 1)))))
  }

  return (
    <section
      className={`${card} ${fullscreen ? 'p-5 xl:p-6 flex-1 min-h-0 flex flex-col' : 'p-6'}`}
    >
      <div className="absolute top-0 inset-x-0 h-1 brass-rule" />
      <div className={`flex flex-wrap items-center justify-between gap-3 ${fullscreen ? 'mb-3 flex-shrink-0' : 'mb-5'}`}>
        <div>
          <h2 className="text-xl font-serif-thai font-bold text-ink">คนมาถึงสะสมตามเวลา</h2>
          <p className="text-sm text-ink/60">นับจากเช็คอินครั้งแรกของแต่ละคน · ช่องละ {stepText}</p>
        </div>
        {peak && peak.n > 0 && (
          <div className="inline-flex items-center gap-2 rounded-full bg-cream-200/80 border border-brass-400/45 px-3.5 py-1.5 text-sm text-ink/80">
            <span className="w-2 h-2 rounded-full bg-brass-500" />
            <span>ช่วงคนมาเยอะสุด</span>
            <span className="font-bold text-ink tabular-nums">
              {label(peak.t)}–{label(peak.t + step)}
            </span>
            <span className="font-semibold text-patina-700 tabular-nums">(+{fmt(peak.n)} คน)</span>
          </div>
        )}
      </div>

      <div ref={wrapRef} className={`relative w-full ${fullscreen ? 'flex-1 min-h-[180px]' : ''}`}>
        {points.length === 0 ? (
          <div className={`${fullscreen ? 'h-full min-h-[180px]' : 'h-[250px]'} flex items-center justify-center text-ink/50 text-base`}>
            ยังไม่มีคนเช็คอิน
          </div>
        ) : width > 0 ? (
          <>
            <svg width={width} height={height} role="img" aria-label="กราฟจำนวนคนมาถึงสะสมตามเวลา">
              <defs>
                <linearGradient id="arrivals-fill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor={PATINA_LIGHT} stopOpacity={0.42} />
                  <stop offset="100%" stopColor={BRASS} stopOpacity={0.04} />
                </linearGradient>
                <linearGradient id="arrivals-line" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#B8954A" />
                  <stop offset="45%" stopColor="#4E8F74" />
                  <stop offset="100%" stopColor="#2F5A49" />
                </linearGradient>
              </defs>
              {yTicks.map(v => (
                <g key={v}>
                  <line
                    x1={pad.left}
                    x2={width - pad.right}
                    y1={y(v)}
                    y2={y(v)}
                    stroke={v === yMax ? 'rgba(184, 149, 74, 0.45)' : 'rgba(46, 43, 36, 0.10)'}
                    strokeDasharray={v === yMax ? '5 4' : undefined}
                  />
                  <text
                    x={pad.left - 10}
                    y={y(v)}
                    dy="0.32em"
                    textAnchor="end"
                    fontSize={12}
                    fill="#6E624D"
                    className="tabular-nums font-medium"
                  >
                    {fmt(v)}
                  </text>
                </g>
              ))}
              {points.map((p, i) =>
                i % xTickEvery === 0 ? (
                  <text
                    key={p.t}
                    x={x(i)}
                    y={height - 8}
                    textAnchor="middle"
                    fontSize={12}
                    fill="#6E624D"
                    className="tabular-nums font-medium"
                  >
                    {label(p.t + step)}
                  </text>
                ) : null
              )}
              <path d={area} fill="url(#arrivals-fill)" />
              <path d={line} fill="none" stroke="url(#arrivals-line)" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
              {h && hover != null && (
                <>
                  <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={y(0)} stroke="rgba(46, 43, 36, 0.28)" strokeDasharray="3 3" />
                  <circle cx={x(hover)} cy={y(h.total)} r={6} fill={PATINA} stroke="#FFFDF8" strokeWidth={2.5} />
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
                className="pointer-events-none absolute z-10 rounded-xl border border-brass-400/60 bg-ink/95 px-3.5 py-2.5 text-sm shadow-xl text-cream-50"
                style={{
                  left: Math.min(Math.max(x(hover) - 85, 0), width - 170),
                  top: Math.max(y(h.total) - 84, 0),
                  width: 170,
                }}
              >
                <p className="text-brass-300 text-xs tabular-nums">
                  {label(h.t)}–{label(h.t + step)}
                </p>
                <p className="text-cream-50 font-bold tabular-nums mt-0.5">สะสม {fmt(h.total)} คน</p>
                <p className="text-patina-300 text-xs tabular-nums">ช่วงนี้ +{fmt(h.n)} คน</p>
              </div>
            )}
          </>
        ) : (
          <div className="h-[250px]" />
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
      <div className="absolute top-0 inset-x-0 h-1 brass-rule" />
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-patina-100 text-patina-700 border border-patina-300/60">
            <Icon className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-xl font-serif-thai font-bold text-ink leading-tight">{title}</h2>
            <p className="text-sm text-ink/60">
              {rows.length} กลุ่ม · มาครบแล้ว <span className="font-semibold text-patina-700">{complete}</span> กลุ่ม
            </p>
          </div>
        </div>
        <div
          className="inline-flex rounded-xl bg-cream-200/80 border border-brass-400/35 p-1 text-sm"
          role="group"
          aria-label="เรียงลำดับ"
        >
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
              className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
                sortBy === key ? 'btn-brass' : 'text-ink/70 hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {sorted.length === 0 ? (
        <p className="text-ink/50">ยังไม่มีข้อมูล</p>
      ) : (
        <ul className="space-y-4 max-h-[28rem] overflow-y-auto pr-1.5">
          {sorted.map(r => {
            const pct = percent(r.arrived, r.registered)
            const done = r.registered > 0 && r.arrived >= r.registered
            return (
              <li
                key={r.name}
                title={`${r.name}: มาแล้ว ${r.arrived} จาก ${r.registered} คน (${pct}%) · ยังไม่มา ${r.registered - r.arrived} คน`}
              >
                <div className="flex items-baseline justify-between gap-3 mb-1.5">
                  <span className="text-ink font-medium truncate flex items-center gap-1.5">
                    {r.name}
                    {done && (
                      <CheckCircle2 className="w-4 h-4 text-patina-600 flex-shrink-0" aria-label="มาครบแล้ว" />
                    )}
                  </span>
                  <span className="tabular-nums text-sm whitespace-nowrap">
                    <span className="text-patina-700 font-bold text-base">{fmt(r.arrived)}</span>
                    <span className="text-ink/50">/{fmt(r.registered)}</span>
                    <span className="ml-2 inline-block w-11 text-right font-semibold text-brass-700">{pct}%</span>
                  </span>
                </div>
                <div
                  className="h-3 rounded-full overflow-hidden"
                  style={{ backgroundColor: TRACK }}
                  role="img"
                  aria-label={`${r.name} มาแล้ว ${pct}%`}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, pct)}%`,
                      backgroundImage: done
                        ? 'linear-gradient(90deg, #4E8F74 0%, #2F5A49 100%)'
                        : 'linear-gradient(90deg, #D4B46A 0%, #4E8F74 100%)',
                      transition: 'width 700ms cubic-bezier(.2,.8,.2,1)',
                    }}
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

/* ---------- รายชื่อคนมาแล้ว / ยังไม่มา (เซ็นเซอร์ชื่อแบบ PDPA) ---------- */
type StaffTab = 'absent' | 'arrived'

function StaffStatusList({ arrivedList, absent }: { arrivedList: StaffPerson[]; absent: StaffPerson[] }) {
  const [tab, setTab] = useState<StaffTab>('absent')
  const [expanded, setExpanded] = useState(true)
  const [queryText, setQueryText] = useState('')
  const [dept, setDept] = useState('')
  const [branch, setBranch] = useState('')

  const people = tab === 'arrived' ? arrivedList : absent

  const countBy = (list: StaffPerson[], field: 'department' | 'branch') => {
    const m = new Map<string, number>()
    for (const p of list) m.set(p[field], (m.get(p[field]) || 0) + 1)
    return Array.from(m, ([name, count]) => ({ name, count })).sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name, 'th')
    )
  }

  // กรองคำค้นก่อน แล้วค่อยคำนวณตัวเลือกแผนก/สาขาแบบเชื่อมโยงกัน (faceted filter)
  const searched = useMemo(() => {
    const q = queryText.trim().toLowerCase()
    if (!q) return people
    return people.filter(
      p =>
        p.name.toLowerCase().includes(q) ||
        p.department.toLowerCase().includes(q) ||
        p.branch.toLowerCase().includes(q)
    )
  }, [people, queryText])

  const totalBranches = useMemo(() => new Set(people.map(p => p.branch)).size, [people])

  // รายการแผนก: นับเฉพาะคนในสาขาที่เลือกอยู่ (ถ้าเลือกสาขาไว้)
  const departments = useMemo(
    () => countBy(branch ? searched.filter(p => p.branch === branch) : searched, 'department'),
    [searched, branch]
  )

  // รายการสาขา: นับเฉพาะคนในแผนกที่เลือกอยู่ (ถ้าเลือกแผนกไว้)
  const branches = useMemo(
    () => countBy(dept ? searched.filter(p => p.department === dept) : searched, 'branch'),
    [searched, dept]
  )

  // ถ้าค่าที่เลือกไว้เดิมไม่มีคนเหลือแล้ว (เช่น หลังรีเฟรชอัตโนมัติ) ให้ล้างตัวกรองนั้นออก
  const activeDept = dept && departments.some(d => d.name === dept) ? dept : ''
  const activeBranch = branch && branches.some(b => b.name === branch) ? branch : ''

  const filtered = useMemo(
    () =>
      searched.filter(p => {
        if (activeDept && p.department !== activeDept) return false
        if (activeBranch && p.branch !== activeBranch) return false
        return true
      }),
    [searched, activeDept, activeBranch]
  )

  const handleDeptChange = (nextDept: string) => {
    setDept(nextDept)
    if (nextDept && branch) {
      const valid = searched.some(p => p.department === nextDept && p.branch === branch)
      if (!valid) setBranch('')
    }
  }

  const handleBranchChange = (nextBranch: string) => {
    setBranch(nextBranch)
    if (nextBranch && dept) {
      const valid = searched.some(p => p.branch === nextBranch && p.department === dept)
      if (!valid) setDept('')
    }
  }

  const hasFilter = Boolean(queryText.trim() || activeDept || activeBranch)

  const switchTab = (next: StaffTab) => {
    setTab(next)
    setDept('')
    setBranch('')
  }

  return (
    <section className={`${card} p-6`}>
      <div className="absolute top-0 inset-x-0 h-1 brass-rule" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center justify-center w-10 h-10 rounded-xl border ${
              tab === 'arrived'
                ? 'bg-patina-100 text-patina-700 border-patina-300/60'
                : 'bg-copper-300/20 text-copper-700 border-copper-400/35'
            }`}
          >
            {tab === 'arrived' ? <UserCheck className="w-5 h-5" /> : <UserX className="w-5 h-5" />}
          </span>
          <div>
            <h2 className="text-xl font-serif-thai font-bold text-ink leading-tight">รายชื่อผู้เข้าร่วมงาน (PDPA)</h2>
            <p className="text-sm text-ink/60">
              {hasFilter
                ? `แสดง ${fmt(filtered.length)} จาก ${fmt(people.length)} คน`
                : `มาแล้ว ${fmt(arrivedList.length)} คน · ยังไม่มา ${fmt(absent.length)} คน`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-xl bg-cream-200/80 border border-brass-400/35 p-1 text-sm"
            role="tablist"
            aria-label="สถานะรายชื่อ"
          >
            {(
              [
                ['absent', `ยังไม่มา (${fmt(absent.length)})`],
                ['arrived', `มาแล้ว (${fmt(arrivedList.length)})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => switchTab(key)}
                className={`px-3 py-1.5 rounded-lg font-medium transition-all tabular-nums ${
                  tab === key ? 'btn-brass' : 'text-ink/70 hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setExpanded(v => !v)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1.5 rounded-xl border border-brass-400/45 bg-cream-50/80 px-3 py-1.5 text-sm font-medium text-ink/80 hover:bg-cream-200/70 transition-colors"
          >
            {expanded ? (
              <>
                <ChevronUp className="w-4 h-4" />
                ซ่อน
              </>
            ) : (
              <>
                <ChevronDown className="w-4 h-4" />
                แสดง
              </>
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-5 space-y-4">
          {people.length === 0 ? (
            <div className="rounded-2xl border border-patina-300/60 bg-patina-50/80 px-4 py-6 text-center text-sm font-medium text-patina-800 flex items-center justify-center gap-2">
              {tab === 'absent' ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-patina-600" />
                  พนักงานเช็คอินครบทุกคนแล้ว!
                </>
              ) : (
                'ยังไม่มีพนักงานเช็คอิน'
              )}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-brass-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={queryText}
                    onChange={e => setQueryText(e.target.value)}
                    placeholder="ค้นหาชื่อ / ชื่อเล่น / แผนก..."
                    aria-label="ค้นหารายชื่อ"
                    className="input-cream w-full rounded-xl pl-9 pr-3 py-2 text-sm focus:outline-none"
                  />
                </div>
                <select
                  value={activeDept}
                  onChange={e => handleDeptChange(e.target.value)}
                  disabled={departments.length <= 1 && !activeDept}
                  aria-label="กรองตามแผนก"
                  className="input-cream rounded-xl px-3 py-2 text-sm focus:outline-none disabled:opacity-65 disabled:cursor-default"
                >
                  {departments.length === 1 && !activeDept ? (
                    <option value="">
                      แผนก: {departments[0].name} ({fmt(departments[0].count)})
                    </option>
                  ) : (
                    <>
                      <option value="">ทุกแผนก ({departments.length})</option>
                      {departments.map(d => (
                        <option key={d.name} value={d.name}>
                          {d.name} ({fmt(d.count)})
                        </option>
                      ))}
                    </>
                  )}
                </select>
                {totalBranches > 1 && (
                  <select
                    value={activeBranch}
                    onChange={e => handleBranchChange(e.target.value)}
                    disabled={branches.length <= 1 && !activeBranch}
                    aria-label="กรองตามสาขา"
                    className="input-cream rounded-xl px-3 py-2 text-sm focus:outline-none disabled:opacity-65 disabled:cursor-default"
                  >
                    {branches.length === 1 && !activeBranch ? (
                      <option value="">
                        สาขา: {branches[0].name} ({fmt(branches[0].count)})
                      </option>
                    ) : (
                      <>
                        <option value="">ทุกสาขา ({branches.length})</option>
                        {branches.map(b => (
                          <option key={b.name} value={b.name}>
                            {b.name} ({fmt(b.count)})
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                )}
                {hasFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setQueryText('')
                      setDept('')
                      setBranch('')
                    }}
                    className="rounded-xl border border-copper-400/40 bg-copper-300/15 px-3 py-2 text-sm font-medium text-copper-700 hover:bg-copper-300/25 transition-colors"
                  >
                    ล้างตัวกรอง
                  </button>
                )}
              </div>

              {filtered.length === 0 ? (
                <p className="py-6 text-center text-sm text-ink/55">ไม่พบรายชื่อที่ตรงกับเงื่อนไข</p>
              ) : (
                <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 max-h-[28rem] overflow-y-auto pr-1.5">
                  {filtered.map((p, i) => (
                    <li
                      key={`${tab}-${p.name}-${p.branch}-${i}`}
                      className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                        tab === 'arrived'
                          ? 'border-patina-300/60 bg-patina-50/75'
                          : 'border-brass-400/35 bg-cream-50/85'
                      }`}
                    >
                      <span className="text-sm font-medium text-ink truncate" title={p.name}>
                        {p.name}
                      </span>
                      <span className="flex items-center gap-1.5 flex-shrink-0">
                        {tab === 'arrived' && p.arrivedAt && (
                          <span className="text-xs font-mono font-semibold tabular-nums text-patina-700">
                            {timeLabel(Date.parse(p.arrivedAt))}
                          </span>
                        )}
                        {p.branch !== 'ไม่ระบุ' && (
                          <span className="rounded-md bg-cream-200/90 border border-brass-400/35 px-2 py-0.5 text-xs font-medium text-brass-800">
                            {p.branch}
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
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
  const { isFullscreen, toggle: toggleFullscreen } = useFullscreen()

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

  const bg = 'min-h-screen bg-ceremony text-ink relative overflow-x-hidden'

  if (!adminKey) {
    return (
      <div className={`${bg} flex items-center justify-center px-4 py-10`}>
        <div className="absolute inset-0 ceremony-rays pointer-events-none" />
        <form
          onSubmit={e => {
            e.preventDefault()
            if (keyInput.trim()) tryLogin(keyInput.trim())
          }}
          className={`${card} w-full max-w-sm p-8 space-y-5 z-10`}
        >
          <div className="absolute top-0 inset-x-0 h-1 brass-rule" />
          <div className="text-center pb-1">
            <p className="font-display text-xs tracking-[0.35em] pl-[0.35em] text-patina-600">CHOICES THAT MATTER</p>
            <p className="font-display font-bold text-2xl text-brass mt-0.5">2027</p>
          </div>
          <div className="flex items-center gap-3 pt-1">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-brass-200/75 text-brass-800 border border-brass-400/40">
              <Lock className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-xl font-serif-thai font-bold text-ink leading-tight">แดชบอร์ดผู้เข้างาน</h1>
              <p className="text-sm text-ink/60">สำหรับผู้ดูแลเท่านั้น</p>
            </div>
          </div>
          <input
            type="password"
            autoComplete="off"
            value={keyInput}
            onChange={e => setKeyInput(e.target.value)}
            placeholder="รหัสผู้ดูแล (API_KEY)"
            aria-label="รหัสผู้ดูแล (API_KEY)"
            className="input-cream w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
            autoFocus
          />
          {authError && (
            <p className="text-sm text-copper-700 flex items-start gap-2 rounded-xl bg-copper-300/15 border border-copper-400/40 px-3 py-2">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-copper-600" />
              {authError}
            </p>
          )}
          <button
            type="submit"
            disabled={checking || !keyInput.trim()}
            className="btn-brass w-full rounded-xl py-2.5 font-semibold transition-all disabled:cursor-not-allowed"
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
    <div
      className={
        isFullscreen
          ? 'h-screen overflow-hidden bg-ceremony text-ink relative flex flex-col px-6 py-5 xl:px-10 xl:py-6'
          : `${bg} px-4 py-7 sm:px-6 lg:px-8`
      }
    >
      <div className="absolute inset-0 ceremony-rays pointer-events-none" />
      <div
        className={
          isFullscreen
            ? 'w-full max-w-[1600px] mx-auto flex-1 min-h-0 flex flex-col gap-4 xl:gap-5 relative z-10'
            : 'max-w-7xl mx-auto space-y-6 relative z-10'
        }
      >
        {/* หัวข้อ */}
        <header
          className={`flex flex-wrap items-end justify-between gap-4 border-b border-brass-400/35 ${
            isFullscreen ? 'pb-3 flex-shrink-0' : 'pb-4'
          }`}
        >
          <div>
            <div className="flex items-center gap-2 text-xs font-display tracking-[0.28em] text-patina-600 uppercase">
              <Sparkles className="w-3.5 h-3.5 text-brass-500" />
              <span>CHOICES THAT MATTER · 2027</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 mt-1">
              <h1 className="text-3xl sm:text-4xl font-serif-thai font-bold text-brass leading-tight">
                แดชบอร์ดผู้เข้างาน
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-patina-400/60 bg-patina-50/90 px-3 py-1 text-xs font-bold tracking-wider text-patina-700 shadow-sm">
                <span className="relative flex w-2 h-2">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-patina-500 opacity-75 animate-ping" />
                  <span className="relative inline-flex w-2 h-2 rounded-full bg-patina-600" />
                </span>
                LIVE
              </span>
            </div>
            <p className="text-sm text-ink/60 mt-1">
              {report
                ? `อัปเดตล่าสุด ${new Date(report.updatedAt).toLocaleTimeString('th-TH', { hour12: false })} · อัปเดตอัตโนมัติทุก 30 วินาที`
                : 'กำลังโหลดข้อมูล...'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={refresh}
              disabled={loading}
              className="btn-brass flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-50 transition-all"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              รีเฟรช
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? 'ออกจากโหมดเต็มจอ (F11 / Esc)' : 'ขยายเต็มจอสำหรับขึ้นจอใหญ่ (F11)'}
              className="flex items-center gap-2 rounded-xl border border-brass-400/45 bg-cream-50/80 px-3.5 py-2 text-sm font-medium text-ink/75 hover:text-ink hover:bg-cream-200/70 transition-colors"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              <span className="hidden sm:inline">{isFullscreen ? 'โหมดปกติ' : 'เต็มจอ (F11)'}</span>
            </button>
            {!isFullscreen && (
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 rounded-xl border border-brass-400/45 bg-cream-50/80 px-3.5 py-2 text-sm font-medium text-ink/70 hover:text-ink hover:bg-cream-200/70 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                ออกจากระบบ
              </button>
            )}
          </div>
        </header>

        {loadError && (
          <p className="rounded-2xl border border-copper-400/50 bg-copper-300/15 px-4 py-3 text-sm font-medium text-copper-700 flex items-start gap-2 flex-shrink-0">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-copper-600" />
            {loadError}
          </p>
        )}

        {report && (
          <>
            {!isFullscreen && report.unknownCheckins > 0 && (
              <p className="rounded-2xl border border-brass-500/50 bg-brass-200/45 px-4 py-3 text-sm font-medium text-brass-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-brass-700" />
                มีเช็คอิน {fmt(report.unknownCheckins)} รหัสที่ไม่อยู่ในรายชื่อพนักงาน (ไม่นับรวมในยอด)
              </p>
            )}

            <div
              className={`grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] ${
                isFullscreen ? 'gap-4 xl:gap-6 flex-shrink-0' : 'gap-6'
              }`}
            >
              <ProgressRing arrived={arrived} registered={registered} fullscreen={isFullscreen} />
              <div className={`grid grid-cols-2 ${isFullscreen ? 'gap-4 xl:gap-5' : 'gap-4 sm:gap-5'}`}>
                <Kpi
                  icon={Users}
                  label="ลงทะเบียนทั้งหมด"
                  value={fmt(registered)}
                  sub="คน"
                  tone="brass"
                  fullscreen={isFullscreen}
                />
                <Kpi
                  icon={UserCheck}
                  label="มาแล้ว"
                  value={fmt(arrived)}
                  sub={`${percent(arrived, registered)}% ของทั้งหมด`}
                  tone="patina"
                  fullscreen={isFullscreen}
                />
                <Kpi
                  icon={UserX}
                  label="ยังไม่มา"
                  value={fmt(Math.max(0, registered - arrived))}
                  sub="คน"
                  tone="copper"
                  fullscreen={isFullscreen}
                />
                <Kpi
                  icon={Timer}
                  label="มาใน 15 นาทีล่าสุด"
                  value={`+${fmt(recent)}`}
                  sub="คน"
                  tone="live"
                  fullscreen={isFullscreen}
                />
              </div>
            </div>

            <ArrivalsChart report={report} fullscreen={isFullscreen} />

            {!isFullscreen && (
              <>
                <div className="grid gap-6 lg:grid-cols-2">
                  <Breakdown title="แยกตามแผนก" icon={Building2} rows={report.byDepartment} />
                  <Breakdown title="แยกตามสาขา" icon={MapPin} rows={report.byBranch} />
                </div>

                <StaffStatusList arrivedList={report.arrivedList ?? []} absent={report.absent ?? []} />
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}
