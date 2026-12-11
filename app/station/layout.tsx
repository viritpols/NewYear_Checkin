import type { Metadata } from 'next'

// หน้าสำหรับเจ้าหน้าที่จุดลงทะเบียน: ไม่ให้ search engine เก็บ
export const metadata: Metadata = {
  title: 'ลงทะเบียนที่ Station',
  robots: { index: false, follow: false, nocache: true },
}

export default function StationLayout({ children }: { children: React.ReactNode }) {
  return children
}
