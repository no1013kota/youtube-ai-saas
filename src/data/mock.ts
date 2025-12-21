import type { ChannelWithMetrics, VideoWithStats, ChannelTrends } from '@/types/components'

// Mock data for development and testing
export const mockChannels: ChannelWithMetrics[] = [
  {
    id: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
    handle: '@googledevelopers',
    title: 'Google for Developers',
    thumbnail_url: 'https://yt3.ggpht.com/ytc/AIdro_kfJKG_-KvQS9-example',
    country_code: 'US',
    published_at: new Date('2007-05-23'),
    description: 'Subscribe to join a community of developers building the next generation of applications.',
    metrics: {
      subscriber_count: BigInt(2640000),
      view_count: BigInt(450000000),
      video_count: BigInt(4200),
      diff_subscribers_30d: BigInt(15000),
      rate_subscribers_30d: 0.57,
      diff_views_30d: BigInt(12000000),
      rate_views_30d: 2.73,
      diff_videos_30d: 8,
      rate_videos_30d: 0.19,
      est_revenue_30d: BigInt(45000),
      is_shorts_channel: false,
      shorts_ratio_recent: 0.15,
      fetched_at: new Date()
    }
  },
  {
    id: 'UCBcRF18a7Qf58cCRy5xuWwQ',
    handle: '@TechCrunch',
    title: 'TechCrunch',
    thumbnail_url: 'https://yt3.ggpht.com/ytc/AIdro_example2',
    country_code: 'US',
    published_at: new Date('2006-06-27'),
    description: 'TechCrunch is a leading technology media property, dedicated to obsessively profiling startups.',
    metrics: {
      subscriber_count: BigInt(1420000),
      view_count: BigInt(320000000),
      video_count: BigInt(5800),
      diff_subscribers_30d: BigInt(-2500),
      rate_subscribers_30d: -0.18,
      diff_views_30d: BigInt(8500000),
      rate_views_30d: 2.66,
      diff_videos_30d: 12,
      rate_videos_30d: 0.21,
      est_revenue_30d: BigInt(32000),
      is_shorts_channel: false,
      shorts_ratio_recent: 0.25,
      fetched_at: new Date()
    }
  },
  {
    id: 'UC3yA8nDwraeOfnYfBWun83g',
    handle: '@mkbhd',
    title: 'Marques Brownlee',
    thumbnail_url: 'https://yt3.ggpht.com/ytc/AIdro_example3',
    country_code: 'US',
    published_at: new Date('2008-03-21'),
    description: 'Vector Logo Maker. High quality product reviews and tech news.',
    metrics: {
      subscriber_count: BigInt(17800000),
      view_count: BigInt(4200000000),
      video_count: BigInt(1650),
      diff_subscribers_30d: BigInt(185000),
      rate_subscribers_30d: 1.05,
      diff_views_30d: BigInt(89000000),
      rate_views_30d: 2.12,
      diff_videos_30d: 4,
      rate_videos_30d: 0.24,
      est_revenue_30d: BigInt(285000),
      is_shorts_channel: false,
      shorts_ratio_recent: 0.08,
      fetched_at: new Date()
    }
  },
  {
    id: 'UCX6OQ3DkcsbYNE6H8uQQuVA',
    handle: '@mrbeast',
    title: 'MrBeast',
    thumbnail_url: 'https://yt3.ggpht.com/ytc/AIdro_example4',
    country_code: 'US',
    published_at: new Date('2012-02-19'),
    description: 'Subscribe for a Cookie!',
    metrics: {
      subscriber_count: BigInt(224000000),
      view_count: BigInt(45000000000),
      video_count: BigInt(650),
      diff_subscribers_30d: BigInt(2400000),
      rate_subscribers_30d: 1.08,
      diff_views_30d: BigInt(780000000),
      rate_views_30d: 1.73,
      diff_videos_30d: 2,
      rate_videos_30d: 0.31,
      est_revenue_30d: BigInt(1850000),
      is_shorts_channel: false,
      shorts_ratio_recent: 0.12,
      fetched_at: new Date()
    }
  }
]

export const mockVideos: VideoWithStats[] = [
  {
    id: 'dQw4w9WgXcQ',
    channel_id: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
    title: 'Building the Future with AI',
    description: 'Learn about the latest AI developments from Google.',
    published_at: new Date('2024-12-15'),
    thumbnail_url: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/maxresdefault.jpg',
    duration_sec: 1245,
    is_short: false,
    view_count: BigInt(450000),
    like_count: BigInt(12500),
    comment_count: BigInt(890),
    fetched_at: new Date()
  },
  {
    id: 'abc123def456',
    channel_id: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
    title: 'Quick Firebase Tutorial',
    description: 'Get started with Firebase in 60 seconds.',
    published_at: new Date('2024-12-18'),
    thumbnail_url: 'https://i.ytimg.com/vi/abc123def456/maxresdefault.jpg',
    duration_sec: 58,
    is_short: true,
    view_count: BigInt(125000),
    like_count: BigInt(5800),
    comment_count: BigInt(320),
    fetched_at: new Date()
  }
]

export const mockChannelTrends: ChannelTrends = {
  subscribers: [
    { date: '2024-11-21', value: 2625000, label: 'Nov 21' },
    { date: '2024-11-28', value: 2630000, label: 'Nov 28' },
    { date: '2024-12-05', value: 2635000, label: 'Dec 5' },
    { date: '2024-12-12', value: 2640000, label: 'Dec 12' },
    { date: '2024-12-19', value: 2640000, label: 'Dec 19' }
  ],
  views: [
    { date: '2024-11-21', value: 438000000, label: 'Nov 21' },
    { date: '2024-11-28', value: 441000000, label: 'Nov 28' },
    { date: '2024-12-05', value: 444000000, label: 'Dec 5' },
    { date: '2024-12-12', value: 447000000, label: 'Dec 12' },
    { date: '2024-12-19', value: 450000000, label: 'Dec 19' }
  ],
  videos: [
    { date: '2024-11-21', value: 4192, label: 'Nov 21' },
    { date: '2024-11-28', value: 4196, label: 'Nov 28' },
    { date: '2024-12-05', value: 4200, label: 'Dec 5' },
    { date: '2024-12-12', value: 4200, label: 'Dec 12' },
    { date: '2024-12-19', value: 4200, label: 'Dec 19' }
  ]
}