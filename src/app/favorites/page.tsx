import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { PrismaClient } from '@prisma/client'
import { authOptions } from '../api/auth/[...nextauth]/route'
import { ChannelTable } from '@/components/dashboard/ChannelTable'
import type { ChannelWithMetrics } from '@/types/components'

const prisma = new PrismaClient()

async function getFavorites(): Promise<ChannelWithMetrics[]> {
  const session = await getServerSession(authOptions)
  
  if (!session?.user?.id) {
    return []
  }

  try {
    const favorites = await prisma.favorite.findMany({
      where: {
        user_id: session.user.id,
      },
      include: {
        channel: {
          include: {
            metrics: true,
          },
        },
      },
      orderBy: {
        created_at: 'desc',
      },
    })

    // Transform to ChannelWithMetrics format
    const formattedChannels: ChannelWithMetrics[] = favorites.map((favorite) => ({
      id: favorite.channel.id,
      handle: favorite.channel.handle,
      title: favorite.channel.title,
      thumbnail_url: favorite.channel.thumbnail_url,
      country_code: favorite.channel.country_code,
      published_at: favorite.channel.published_at,
      description: favorite.channel.description,
      metrics: favorite.channel.metrics ? {
        subscriber_count: favorite.channel.metrics.subscriber_count,
        view_count: favorite.channel.metrics.view_count,
        video_count: favorite.channel.metrics.video_count,
        diff_subscribers_30d: favorite.channel.metrics.diff_subscribers_30d,
        rate_subscribers_30d: favorite.channel.metrics.rate_subscribers_30d,
        diff_views_30d: favorite.channel.metrics.diff_views_30d,
        rate_views_30d: favorite.channel.metrics.rate_views_30d,
        diff_videos_30d: favorite.channel.metrics.diff_videos_30d,
        rate_videos_30d: favorite.channel.metrics.rate_videos_30d,
        est_revenue_30d: favorite.channel.metrics.est_revenue_30d,
        is_shorts_channel: favorite.channel.metrics.is_shorts_channel,
        shorts_ratio_recent: favorite.channel.metrics.shorts_ratio_recent,
        fetched_at: favorite.channel.metrics.fetched_at,
      } : undefined,
    }))

    return formattedChannels
  } catch (error) {
    console.error('Error fetching favorites:', error)
    return []
  }
}

export default async function FavoritesPage() {
  const session = await getServerSession(authOptions)
  
  if (!session) {
    redirect('/auth/signin')
  }

  const favorites = await getFavorites()

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="py-6">
            <h1 className="text-3xl font-bold text-gray-900">My Favorites</h1>
            <p className="mt-2 text-gray-600">
              Channels you&apos;ve marked as favorites
            </p>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {favorites.length === 0 ? (
          <EmptyState />
        ) : (
          <ChannelTable initialData={favorites} />
        )}
      </div>
    </div>
  )
}

function EmptyState() {
  return (
    <div className="bg-white rounded-lg shadow border">
      <div className="text-center py-12 px-6">
        {/* Heart icon */}
        <div className="mx-auto h-12 w-12 text-gray-400 mb-4">
          <svg
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            viewBox="0 0 24 24"
            className="w-full h-full"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
            />
          </svg>
        </div>
        
        <h3 className="text-lg font-medium text-gray-900 mb-2">
          No favorites yet
        </h3>
        <p className="text-gray-500 mb-6 max-w-sm mx-auto">
          Start exploring channels and click the heart icon to add them to your favorites list.
        </p>
        
        <a
          href="/dashboard"
          className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
        >
          Browse Channels
        </a>
      </div>
    </div>
  )
}