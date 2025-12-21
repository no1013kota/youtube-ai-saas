import { mockChannels, mockVideos } from '@/data/mock'
import { ChannelHeader } from '@/components/channel/ChannelHeader'
import { MetricCards } from '@/components/channel/MetricCards'
import { VideoTabs } from '@/components/channel/VideoTabs'

interface PageProps {
  params: { channelId: string }
}

export default async function ChannelDetailPage({ params }: PageProps) {
  // Simulate async data fetching
  await new Promise(resolve => setTimeout(resolve, 100))
  
  // Mock data fetch - in real app, fetch from database
  const channel = mockChannels.find(c => c.id === params.channelId) || mockChannels[0]
  const videos = mockVideos

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <ChannelHeader channel={channel} />
      
      <MetricCards channel={channel} />
      
      <VideoTabs channelId={channel.id} videos={videos} />
    </div>
  )
}