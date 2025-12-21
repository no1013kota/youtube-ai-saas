'use client'

import { useState } from 'react'
import type { VideoWithStats } from '@/types/components'
import { VideoGrid } from '../video/VideoGrid'

interface VideoTabsProps {
  channelId: string
  videos: VideoWithStats[]
}

export function VideoTabs({ channelId, videos }: VideoTabsProps) {
  const [activeTab, setActiveTab] = useState<'videos' | 'shorts'>('videos')

  const videosCount = videos.filter(v => v.channel_id === channelId && !v.is_short).length
  const shortsCount = videos.filter(v => v.channel_id === channelId && v.is_short).length

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200">
      {/* Tab Navigation */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8 px-6">
          <button
            onClick={() => setActiveTab('videos')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'videos'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Videos
            <span className="ml-2 bg-gray-100 text-gray-900 py-0.5 px-2.5 rounded-full text-xs">
              {videosCount}
            </span>
          </button>
          
          <button
            onClick={() => setActiveTab('shorts')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'shorts'
                ? 'border-purple-500 text-purple-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Shorts
            <span className="ml-2 bg-gray-100 text-gray-900 py-0.5 px-2.5 rounded-full text-xs">
              {shortsCount}
            </span>
          </button>
        </nav>
      </div>

      {/* Tab Content */}
      <div className="p-6">
        <VideoGrid
          videos={videos}
          channelId={channelId}
          type={activeTab}
        />
      </div>
    </div>
  )
}