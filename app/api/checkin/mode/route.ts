import { NextRequest, NextResponse } from 'next/server'
import { checkAdmin } from '@/lib/adminAuth'
import {
  CHECKIN_MODES,
  getCheckinModeState,
  isValidCheckinMode,
  setCheckinMode,
} from '@/lib/checkinMode'
import { clearRateLimitsByPrefix } from '@/utils/rateLimit'

export const dynamic = 'force-dynamic'

// GET: ดูโหมดควบคุมการเช็คอินปัจจุบัน (ต้องมี x-api-key)
export async function GET(request: NextRequest) {
  const denied = checkAdmin(request)
  if (denied) return denied

  return NextResponse.json({
    success: true,
    data: getCheckinModeState(),
    modes: CHECKIN_MODES,
  })
}

// POST: สลับโหมดการเช็คอิน ('normal' | 'peak' | 'closed') (ต้องมี x-api-key)
export async function POST(request: NextRequest) {
  const denied = checkAdmin(request)
  if (denied) return denied

  let body: { mode?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { success: false, error: 'ข้อมูลไม่ถูกต้อง' },
      { status: 400 }
    )
  }

  if (!isValidCheckinMode(body?.mode)) {
    return NextResponse.json(
      { success: false, error: 'โหมดไม่ถูกต้อง (รองรับ normal, peak, closed)' },
      { status: 400 }
    )
  }

  const nextState = setCheckinMode(body.mode)
  // เคลียร์ตัวนับต่อ IP ของโหมดเดิม เพื่อให้โหมดใหม่มีผลทันทีโดยไม่ติดโควต้าเก่า
  clearRateLimitsByPrefix('ip_')
  console.log(`[CheckIn Mode] Switched to ${nextState.mode} (${nextState.ipLimitPerMin} req/min/IP)`)

  return NextResponse.json({
    success: true,
    data: nextState,
  })
}
