import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { checkAdmin } from '@/lib/adminAuth'
import { displayName } from '@/lib/displayName'

export const dynamic = 'force-dynamic'

// ลงทะเบียน = อยู่ในตาราง user, มาแล้ว = มี checkinlog อย่างน้อย 1 แถว
const groupSql = (column: 'department' | 'branch') => `
  SELECT COALESCE(NULLIF(TRIM(u.\`${column}\`), ''), 'ไม่ระบุ') AS name,
         COUNT(*) AS registered,
         COUNT(c.staffid) AS arrived
  FROM \`user\` u
  LEFT JOIN (SELECT DISTINCT staffid FROM checkinlog) c ON c.staffid = u.staffid
  GROUP BY name
  ORDER BY registered DESC, name
`

const BUCKET_MS = 15 * 60 * 1000 // กราฟเวลามาถึง: ช่องละ 15 นาที

type Row = { name: string; registered: number; arrived: number }
type AbsentPerson = { name: string; department: string; branch: string }
type ArrivedPerson = { name: string; department: string; branch: string; arrivedAt: string | null }
const toRows = (rows: any[]): Row[] =>
  rows.map(r => ({ name: String(r.name), registered: Number(r.registered), arrived: Number(r.arrived) }))

// GET: สรุปจำนวนคนมา แยกแผนก/สาขา + ช่วงเวลาที่มาถึง + รายชื่อคนมาแล้ว/ยังไม่มา (เซ็นเซอร์ชื่อแบบ PDPA) — ต้องมี x-api-key
export async function GET(request: NextRequest) {
  const denied = checkAdmin(request)
  if (denied) return denied

  try {
    const [departments, branches, unknown, firsts, staffRows] = await Promise.all([
      query<any[]>(groupSql('department')),
      query<any[]>(groupSql('branch')),
      // เช็คอินที่รหัสไม่อยู่ในรายชื่อ (ไม่นับรวมในยอด)
      query<any[]>(`
        SELECT COUNT(DISTINCT l.staffid) AS n
        FROM checkinlog l LEFT JOIN \`user\` u ON u.staffid = l.staffid
        WHERE u.staffid IS NULL
      `),
      // เวลาเช็คอินครั้งแรกของพนักงานแต่ละคน (เฉพาะเวลา ไม่มีชื่อ)
      query<any[]>(`
        SELECT MIN(l.createdate) AS first_at
        FROM checkinlog l JOIN \`user\` u ON u.staffid = l.staffid
        GROUP BY l.staffid
      `),
      // รายชื่อพนักงานพร้อมสถานะเช็คอิน (เซ็นเซอร์นามสกุลด้วย displayName ก่อนส่งออก — PDPA)
      query<any[]>(`
        SELECT u.staffname, u.staffnickname, u.department, u.branch,
               c.checked_in, c.first_at
        FROM \`user\` u
        LEFT JOIN (
          SELECT staffid, 1 AS checked_in, MIN(createdate) AS first_at
          FROM checkinlog
          GROUP BY staffid
        ) c ON c.staffid = u.staffid
        ORDER BY COALESCE(NULLIF(TRIM(u.department), ''), 'ไม่ระบุ'),
                 COALESCE(NULLIF(TRIM(u.branch), ''), 'ไม่ระบุ'),
                 u.staffname
      `),
    ])
    const byDepartment = toRows(departments)
    const registered = byDepartment.reduce((s, r) => s + r.registered, 0)
    const arrived = byDepartment.reduce((s, r) => s + r.arrived, 0)

    const absent: AbsentPerson[] = []
    const arrivedList: ArrivedPerson[] = []
    for (const r of staffRows) {
      const rawDept = String(r.department ?? '').trim()
      const rawBranch = String(r.branch ?? '').trim()
      const base = {
        name: displayName(r.staffname, r.staffnickname, rawDept),
        department: rawDept || 'ไม่ระบุ',
        branch: rawBranch || 'ไม่ระบุ',
      }
      if (r.checked_in) {
        const t = r.first_at ? new Date(r.first_at) : null
        arrivedList.push({
          ...base,
          arrivedAt: t && !Number.isNaN(t.getTime()) ? t.toISOString() : null,
        })
      } else {
        absent.push(base)
      }
    }
    // เรียงคนมาแล้วให้คนล่าสุดอยู่ด้านบน
    arrivedList.sort((a, b) => {
      const ta = a.arrivedAt ? Date.parse(a.arrivedAt) : 0
      const tb = b.arrivedAt ? Date.parse(b.arrivedAt) : 0
      return tb - ta || a.name.localeCompare(b.name, 'th')
    })

    const buckets = new Map<number, number>()
    for (const r of firsts) {
      const t = new Date(r.first_at).getTime()
      if (Number.isNaN(t)) continue
      const b = Math.floor(t / BUCKET_MS) * BUCKET_MS
      buckets.set(b, (buckets.get(b) || 0) + 1)
    }
    const arrivals = Array.from(buckets, ([t, n]) => ({ t, n })).sort((a, b) => a.t - b.t)

    return NextResponse.json({
      success: true,
      data: {
        registered,
        arrived,
        unknownCheckins: Number(unknown[0]?.n || 0),
        byDepartment,
        byBranch: toRows(branches),
        arrivals,
        arrivedList,
        absent,
        bucketMinutes: BUCKET_MS / 60000,
        updatedAt: new Date().toISOString(),
      },
    })
  } catch (error) {
    console.error('report GET error:', error)
    return NextResponse.json(
      { success: false, error: 'ดึงข้อมูลไม่สำเร็จ (เชื่อมต่อฐานข้อมูลไม่ได้?)' },
      { status: 500 }
    )
  }
}
