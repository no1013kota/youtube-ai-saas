import { mockChannels } from '@/data/mock'
import { ChannelTable } from '@/components/dashboard/ChannelTable'

export default async function DashboardPage() {
  // Simulate async data fetching from Prisma
  await new Promise(resolve => setTimeout(resolve, 100))
  
  const channels = mockChannels

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Dashboard</h1>
        <p className="text-gray-600">Monitor and analyze YouTube channel performance</p>
      </div>

      <ChannelTable initialData={channels} />
    </div>
  )
}
