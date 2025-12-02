import './globals.css'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Image Chatbot',
  description: 'NanoBanana Image Generation Chatbot',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  )
}
