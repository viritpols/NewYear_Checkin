import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { checkAdmin } from '@/lib/adminAuth'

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
const toRows = (rows: any[]): Row[] =>
  rows.map(r => ({ name: String(r.name), registered: Number(r.registered), arrived: Number(r.arrived) }))

// GET: สรุปจำนวนคนมา แยกแผนก/สาขา + ช่วงเวลาที่มาถึง (ตัวเลขอย่างเดียว ไม่มีรายชื่อ) — ต้องมี x-api-key
export async function GET(request: NextRequest) {
  const denied = checkAdmin(request)
  if (denied) return denied

  try {
    const [departments, branches, unknown, firsts] = await Promise.all([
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
    ])
    const byDepartment = toRows(departments)
    const registered = byDepartment.reduce((s, r) => s + r.registered, 0)
    const arrived = byDepartment.reduce((s, r) => s + r.arrived, 0)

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
