'use client'

import type { ChannelWithMetrics } from '@/types/components'
import { FavoriteButton } from '@/components/favorites/FavoriteButton'

interface ChannelHeaderProps {
  channel: ChannelWithMetrics
}

export function ChannelHeader({ channel }: ChannelHeaderProps) {
  const formatDate = (date: Date): string => {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    }).format(new Date(date))
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
      <div className="flex flex-col md:flex-row md:items-center space-y-4 md:space-y-0 md:space-x-6 relative">
        {/* Channel Avatar */}
        <div className="flex-shrink-0">
          {channel.thumbnail_url ? (
            <img
              className="h-20 w-20 rounded-full"
              src={channel.thumbnail_url}
              alt={channel.title}
            />
          ) : (
            <div className="h-20 w-20 rounded-full bg-blue-500 flex items-center justify-center text-white text-2xl font-bold">
              {channel.title.charAt(0).toUpperCase()}
            </div>
          )}
        </div>

        {/* Channel Info */}
        <div className="flex-1 min-w-0">
          <h1 className="text-3xl font-bold text-gray-900 mb-1">
            {channel.title}
          </h1>
          <p className="text-lg text-gray-600 mb-2">
            {channel.handle}
          </p>
          {channel.description && (
            <p className="text-gray-700 mb-3 line-clamp-2">
              {channel.description}
            </p>
          )}
          <div className="flex flex-wrap gap-4 text-sm text-gray-500">
            {channel.country_code && (
              <span>📍 {channel.country_code}</span>
            )}
            <span>📅 Started {formatDate(channel.published_at)}</span>
            {channel.metrics?.is_shorts_channel && (
              <span className="bg-purple-100 text-purple-800 px-2 py-1 rounded-md">
                Shorts Channel
              </span>
            )}
          </div>
        </div>

        {/* Favorite Button */}
        <div className="absolute top-0 right-0 md:relative md:top-auto md:right-auto">
          <FavoriteButton channelId={channel.id} />
        </div>
      </div>
    </div>
  )
}