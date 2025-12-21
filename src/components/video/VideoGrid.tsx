'use client'

import { useState, useMemo } from 'react'
import type { VideoWithStats } from '@/types/components'
import { VideoCard } from './VideoCard'
import { LoadingSpinner } from '../ui/LoadingSpinner'

interface VideoGridProps {
  videos: VideoWithStats[]
  channelId: string
  type: 'videos' | 'shorts'
}

export function VideoGrid({ videos, channelId, type }: VideoGridProps) {
  const [sortBy, setSortBy] = useState<'published_at' | 'view_count' | 'like_count'>('published_at')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')
  const [isLoading] = useState(false)

  // Filter videos based on type
  const filteredVideos = useMemo(() => {
    return videos.filter(video => 
      video.channel_id === channelId && 
      (type === 'shorts' ? video.is_short : !video.is_short)
    )
  }, [videos, channelId, type])

  // Sort videos
  const sortedVideos = useMemo(() => {
    return [...filteredVideos].sort((a, b) => {
      let aValue: any
      let bValue: any

      switch (sortBy) {
        case 'published_at':
          aValue = new Date(a.published_at).getTime()
          bValue = new Date(b.published_at).getTime()
          break
        case 'view_count':
        case 'like_count':
          aValue = Number(a[sortBy])
          bValue = Number(b[sortBy])
          break
        default:
          return 0
      }

      if (sortOrder === 'asc') {
        return aValue - bValue
      } else {
        return bValue - aValue
      }
    })
  }, [filteredVideos, sortBy, sortOrder])

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Sort Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center space-x-2">
          <span className="text-sm font-medium text-gray-700">Sort by:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="border border-gray-300 rounded-md px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="published_at">Publish Date</option>
            <option value="view_count">View Count</option>
            <option value="like_count">Like Count</option>
          </select>
          
          <button
            onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
            className="border border-gray-300 rounded-md px-3 py-1 text-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {sortOrder === 'asc' ? '↑' : '↓'}
          </button>
        </div>

        <div className="text-sm text-gray-500">
          {sortedVideos.length} {type === 'shorts' ? 'shorts' : 'videos'}
        </div>
      </div>

      {/* Video Grid */}
      {sortedVideos.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {sortedVideos.map((video) => (
            <VideoCard key={video.id} video={video} />
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <p className="text-gray-500 text-lg">
            No {type === 'shorts' ? 'shorts' : 'videos'} found for this channel
          </p>
        </div>
      )}
    </div>
  )
}