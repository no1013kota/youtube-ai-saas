// Shared component interfaces for UI components

export interface ChannelWithMetrics {
  id: string
  handle: string
  title: string
  thumbnail_url?: string
  country_code?: string
  published_at: Date
  description?: string
  metrics?: {
    subscriber_count: bigint
    view_count: bigint
    video_count: bigint
    diff_subscribers_30d: bigint
    rate_subscribers_30d: number
    diff_views_30d: bigint
    rate_views_30d: number
    diff_videos_30d: number
    rate_videos_30d: number
    est_revenue_30d: bigint
    is_shorts_channel: boolean
    shorts_ratio_recent: number
    fetched_at: Date
  }
}

export interface MetricCardProps {
  label: string
  value: string | number
  change30d?: number
  isProFeature?: boolean
  className?: string
}

export interface VideoWithStats {
  id: string
  channel_id: string
  title: string
  description?: string
  published_at: Date
  thumbnail_url?: string
  duration_sec: number
  is_short: boolean
  view_count: bigint
  like_count: bigint
  comment_count: bigint
  fetched_at: Date
}

export interface TablePaginationProps {
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
}

export interface TableFiltersProps {
  searchQuery: string
  sortBy: string
  sortOrder: 'asc' | 'desc'
  onSearchChange: (query: string) => void
  onSortChange: (sortBy: string, sortOrder: 'asc' | 'desc') => void
}

export interface TrendData {
  date: string
  value: number
  label: string
}

export interface ChannelTrends {
  subscribers: TrendData[]
  views: TrendData[]
  videos: TrendData[]
}