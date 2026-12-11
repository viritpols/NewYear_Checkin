// Simple in-memory rate limiting for API protection
// Note: For production, consider using Redis or a proper rate limiting library

interface RateLimitEntry {
  count: number
  resetTime: number
}

const STORE_KEY = '__ny_rate_limit_store__'
const CLEANUP_KEY = '__ny_rate_limit_cleanup__'

function getRateLimitStore(): Map<string, RateLimitEntry> {
  const g = globalThis as Record<string, unknown>
  if (!g[STORE_KEY]) {
    g[STORE_KEY] = new Map<string, RateLimitEntry>()
  }
  if (!g[CLEANUP_KEY]) {
    const timer = setInterval(() => {
      const now = Date.now()
      const store = g[STORE_KEY] as Map<string, RateLimitEntry>
      for (const [key, entry] of store.entries()) {
        if (now > entry.resetTime) {
          store.delete(key)
        }
      }
    }, 5 * 60 * 1000)
    timer.unref?.()
    g[CLEANUP_KEY] = true
  }
  return g[STORE_KEY] as Map<string, RateLimitEntry>
}

const rateLimitStore = getRateLimitStore()

/**
 * ตรวจสอบ rate limit
 * @param key - Unique key (เช่น IP, deviceId, fingerprint)
 * @param maxRequests - จำนวน request สูงสุด
 * @param windowMs - ระยะเวลาใน milliseconds
 * @returns true ถ้าเกิน limit, false ถ้ายังไม่เกิน
 */
export const checkRateLimit = (
  key: string,
  maxRequests: number = 10,
  windowMs: number = 60 * 1000 // 1 minute default
): boolean => {
  const now = Date.now()
  const entry = rateLimitStore.get(key)
  
  if (!entry || now > entry.resetTime) {
    // สร้าง entry ใหม่
    rateLimitStore.set(key, {
      count: 1,
      resetTime: now + windowMs
    })
    return false
  }
  
  // เพิ่ม count
  entry.count++
  
  if (entry.count > maxRequests) {
    return true // เกิน limit
  }
  
  return false
}

/**
 * ลบ rate limit entry
 */
export const clearRateLimit = (key: string): void => {
  rateLimitStore.delete(key)
}

/**
 * ลบ rate limit entries ทั้งหมดที่ขึ้นต้นด้วย prefix ที่กำหนด (เช่น 'ip_' ตอนเปลี่ยนโหมด)
 */
export const clearRateLimitsByPrefix = (prefix: string): void => {
  for (const key of rateLimitStore.keys()) {
    if (key.startsWith(prefix)) {
      rateLimitStore.delete(key)
    }
  }
}

/**
 * ตรวจสอบ pattern การใช้งานที่น่าสงสัย
 * เช่น เช็คอินเร็วเกินไป, หลาย staffid จาก device เดียวกัน
 */
export const checkSuspiciousPattern = (
  deviceSignature: string,
  staffid: string,
  timestamp: number
): { suspicious: boolean; reason?: string } => {
  // ตรวจสอบว่า device นี้เคยเช็คอินเร็วเกินไปหรือไม่
  // (น้อยกว่า 30 วินาที ระหว่างเช็คอิน)
  const recentKey = `recent_${deviceSignature}`
  const recentEntry = rateLimitStore.get(recentKey)
  
  if (recentEntry && timestamp - (recentEntry.resetTime - 30000) < 30000) {
    return {
      suspicious: true,
      reason: 'เช็คอินเร็วเกินไป'
    }
  }
  
  // บันทึก timestamp ล่าสุด
  rateLimitStore.set(recentKey, {
    count: 1,
    resetTime: timestamp + 30000
  })
  
  return { suspicious: false }
}

