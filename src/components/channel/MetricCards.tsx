'use client'

import type { ChannelWithMetrics } from '@/types/components'
import { MetricCard } from '../ui/MetricCard'

interface MetricCardsProps {
  channel: ChannelWithMetrics
}

export function MetricCards({ channel }: MetricCardsProps) {
  const formatNumber = (value: bigint | number): string => {
    const num = Number(value)
    if (num >= 1000000000) {
      return `${(num / 1000000000).toFixed(1)}B`
    } else if (num >= 1000000) {
      return `${(num / 1000000).toFixed(1)}M`
    } else if (num >= 1000) {
      return `${(num / 1000).toFixed(1)}K`
    }
    return num.toString()
  }

  if (!channel.metrics) {
    return (
      <div className="text-center py-8 text-gray-500">
        No metrics available for this channel
      </div>
    )
  }

  const metrics = channel.metrics

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      <MetricCard
        label="Subscribers"
        value={formatNumber(metrics.subscriber_count)}
        change30d={metrics.rate_subscribers_30d}
      />
      
      <MetricCard
        label="Total Views"
        value={formatNumber(metrics.view_count)}
        change30d={metrics.rate_views_30d}
      />
      
      <MetricCard
        label="Total Videos"
        value={formatNumber(metrics.video_count)}
        change30d={metrics.rate_videos_30d}
      />
      
      <MetricCard
        label="Est. Revenue (30d)"
        value={`$${formatNumber(metrics.est_revenue_30d)}`}
        isProFeature={true}
      />
      
      {/* Additional metrics row */}
      <MetricCard
        label="Shorts Ratio"
        value={`${(metrics.shorts_ratio_recent * 100).toFixed(1)}%`}
        isProFeature={true}
      />
      
      <MetricCard
        label="Subscriber Growth"
        value={formatNumber(metrics.diff_subscribers_30d)}
        change30d={metrics.rate_subscribers_30d}
        isProFeature={true}
      />
      
      <MetricCard
        label="View Growth"
        value={formatNumber(metrics.diff_views_30d)}
        change30d={metrics.rate_views_30d}
        isProFeature={true}
      />
      
      <MetricCard
        label="Videos Added"
        value={metrics.diff_videos_30d.toString()}
        change30d={metrics.rate_videos_30d}
        isProFeature={true}
      />
    </div>
  )
}