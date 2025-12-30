'use client'

import { useState, useEffect, useCallback } from 'react'
import { useSession } from 'next-auth/react'

interface FavoriteItem {
  id: string
  channel_id: string
  created_at: string
  channel: {
    id: string
    title: string
    handle: string
    thumbnail_url?: string
  }
}

interface UseFavoritesReturn {
  favorites: FavoriteItem[]
  favoriteChannelIds: Set<string>
  isLoading: boolean
  error: string | null
  addFavorite: (channelId: string) => Promise<void>
  removeFavorite: (channelId: string) => Promise<void>
  isFavorited: (channelId: string) => boolean
  refetch: () => Promise<void>
}

export function useFavorites(): UseFavoritesReturn {
  const { data: session, status } = useSession()
  const [favorites, setFavorites] = useState<FavoriteItem[]>([])
  const [favoriteChannelIds, setFavoriteChannelIds] = useState<Set<string>>(new Set())
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Fetch favorites from API
  const fetchFavorites = useCallback(async () => {
    if (!session?.user) {
      setFavorites([])
      setFavoriteChannelIds(new Set())
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      const response = await fetch('/api/favorites')
      
      if (!response.ok) {
        throw new Error('Failed to fetch favorites')
      }

      const data = await response.json()
      const favoritesData = data.data || []
      
      // Transform the data to match our interface
      const transformedFavorites = favoritesData.map((fav: any) => ({
        id: fav.favorite_id.toString(),
        channel_id: fav.id, // This is the channel ID
        created_at: fav.favorited_at,
        channel: {
          id: fav.id,
          title: fav.title,
          handle: fav.handle,
          thumbnail_url: fav.thumbnail_url,
        }
      }))
      
      setFavorites(transformedFavorites)
      setFavoriteChannelIds(new Set(favoritesData.map((fav: any) => fav.id)))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch favorites')
      setFavorites([])
      setFavoriteChannelIds(new Set())
    } finally {
      setIsLoading(false)
    }
  }, [session])

  // Load favorites when session changes
  useEffect(() => {
    if (status === 'loading') return
    
    fetchFavorites()
  }, [status, fetchFavorites])

  // Add favorite with optimistic updates
  const addFavorite = useCallback(async (channelId: string) => {
    if (!session?.user) {
      throw new Error('Must be authenticated to add favorites')
    }

    // Optimistic update
    const optimisticFavorite: FavoriteItem = {
      id: 'temp-' + Date.now(),
      channel_id: channelId,
      created_at: new Date().toISOString(),
      channel: {
        id: channelId,
        title: 'Loading...',
        handle: '',
        thumbnail_url: undefined,
      },
    }

    setFavorites(prev => [optimisticFavorite, ...prev])
    setFavoriteChannelIds(prev => new Set([...prev, channelId]))

    try {
      const response = await fetch('/api/favorites', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ channel_id: channelId }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to add favorite')
      }

      const newFavorite = await response.json()
      
      // Update with real data
      setFavorites(prev => prev.map(fav => 
        fav.id === optimisticFavorite.id ? {
          id: newFavorite.id.toString(),
          channel_id: newFavorite.channel_id,
          created_at: newFavorite.created_at,
          channel: newFavorite.channel,
        } : fav
      ))

    } catch (err) {
      // Rollback optimistic update
      setFavorites(prev => prev.filter(fav => fav.id !== optimisticFavorite.id))
      setFavoriteChannelIds(prev => {
        const newSet = new Set(prev)
        newSet.delete(channelId)
        return newSet
      })
      
      throw err
    }
  }, [session])

  // Remove favorite with optimistic updates
  const removeFavorite = useCallback(async (channelId: string) => {
    if (!session?.user) {
      throw new Error('Must be authenticated to remove favorites')
    }

    // Find the favorite to remove
    const favoriteToRemove = favorites.find(fav => fav.channel_id === channelId)
    if (!favoriteToRemove) {
      throw new Error('Favorite not found')
    }

    // Optimistic update
    setFavorites(prev => prev.filter(fav => fav.channel_id !== channelId))
    setFavoriteChannelIds(prev => {
      const newSet = new Set(prev)
      newSet.delete(channelId)
      return newSet
    })

    try {
      const response = await fetch(`/api/favorites/${favoriteToRemove.id}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to remove favorite')
      }

    } catch (err) {
      // Rollback optimistic update
      setFavorites(prev => [favoriteToRemove, ...prev])
      setFavoriteChannelIds(prev => new Set([...prev, channelId]))
      
      throw err
    }
  }, [session, favorites])

  // Check if channel is favorited
  const isFavorited = useCallback((channelId: string): boolean => {
    return favoriteChannelIds.has(channelId)
  }, [favoriteChannelIds])

  // Refetch favorites
  const refetch = useCallback(async () => {
    await fetchFavorites()
  }, [fetchFavorites])

  return {
    favorites,
    favoriteChannelIds,
    isLoading,
    error,
    addFavorite,
    removeFavorite,
    isFavorited,
    refetch,
  }
}