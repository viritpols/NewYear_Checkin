// PDPA: ชื่อที่ส่งไปหน้าเว็บ เซ็นเซอร์นามสกุลบางส่วน + ชื่อเล่น + แผนก
// เช่น "สมชาย ใจดี", "กุ๊กไก่", "IT" → "สมชาย ใจ**(กุ๊กไก่)-IT"

// 1 หน่วย = พยัญชนะพร้อมสระ/วรรณยุกต์ที่ติดกัน เพื่อไม่ให้ตัดแล้วเหลือสระลอย เช่น ใจ|เอา
const UNIT = /\s*[เ-ไ]?[^\s][ะ-ฺๅ็-๎]*/g

export function maskSurname(surname: string): string {
  const units = surname.trim().match(UNIT) || []
  if (units.length === 0) return ''
  // โชว์ไม่เกินครึ่ง และไม่เกิน 3 หน่วย
  return units.slice(0, Math.min(3, Math.floor(units.length / 2))).join('') + '**'
}

export function displayName(
  fullName?: string | null,
  nickname?: string | null,
  department?: string | null
): string {
  const [firstName = '', ...rest] = (fullName || '').trim().split(/\s+/)
  const surname = maskSurname(rest.join(' '))
  const nick = (nickname || '').trim()
  const dept = (department || '').trim()
  return [firstName, surname].filter(Boolean).join(' ') + (nick ? `(${nick})` : '') + (dept ? `-${dept}` : '')
}
