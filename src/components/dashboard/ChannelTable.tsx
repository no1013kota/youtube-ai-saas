'use client'

import { useState } from 'react'
import Link from 'next/link'
import type { ChannelWithMetrics } from '@/types/components'
import { TrendIndicator } from '../ui/TrendIndicator'

interface ChannelTableProps {
  initialData: ChannelWithMetrics[]
}

export function ChannelTable({ initialData }: ChannelTableProps) {
  const [channels] = useState(initialData)

  const formatNumber = (value: bigint | number): string => {
    const num = Number(value)
    if (num >= 1000000000) return `${(num / 1000000000).toFixed(1)}B`
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`
    return num.toString()
  }

  return (
    <div className="bg-white rounded-lg shadow border">
      <div className="px-6 py-4 border-b">
        <h2 className="text-lg font-semibold">Top Channels ({channels.length})</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Channel</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Subscribers</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Views</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Videos</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Growth</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {channels.map((channel) => (
              <tr key={channel.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center">
                    <div className="h-10 w-10 rounded-full bg-blue-500 flex items-center justify-center text-white font-medium">
                      {channel.title.charAt(0)}
                    </div>
                    <div className="ml-4">
                      <Link href={`/channels/${channel.id}`} className="text-sm font-medium text-gray-900 hover:text-blue-600">
                        {channel.title}
                      </Link>
                      <div className="text-sm text-gray-500">{channel.handle}</div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {channel.metrics ? formatNumber(channel.metrics.subscriber_count) : 'N/A'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {channel.metrics ? formatNumber(channel.metrics.view_count) : 'N/A'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {channel.metrics ? formatNumber(channel.metrics.video_count) : 'N/A'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  {channel.metrics && (
                    <TrendIndicator change={channel.metrics.rate_subscribers_30d} />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}