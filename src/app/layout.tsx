import './globals.css'
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { AppHeader } from '@/components/layout/AppHeader'
import { SessionProvider } from '@/components/providers/SessionProvider'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'YouTube AI SaaS',
  description: 'AI-powered YouTube analytics and insights platform',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={inter.className}>
      <body className="min-h-screen bg-gray-50 text-gray-900">
        <SessionProvider>
          <AppHeader />
          <main>{children}</main>
        </SessionProvider>
      </body>
    </html>
  )
}