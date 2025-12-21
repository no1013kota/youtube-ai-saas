'use client'

import { useState } from 'react'
import { useSession } from 'next-auth/react'
import { useFavorites } from '@/lib/hooks/useFavorites'

interface FavoriteButtonProps {
  channelId: string
  onToggle?: (channelId: string, isFavorited: boolean) => void
  className?: string
}

export function FavoriteButton({ 
  channelId, 
  onToggle,
  className = '' 
}: FavoriteButtonProps) {
  const { data: session, status } = useSession()
  const { isFavorited, addFavorite, removeFavorite } = useFavorites()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const favoriteState = isFavorited(channelId)

  // Don't show button if user is not authenticated
  if (status === 'loading') {
    return (
      <div className={`w-10 h-10 rounded-full bg-gray-200 animate-pulse ${className}`} />
    )
  }

  if (!session) {
    return null
  }

  const handleToggleFavorite = async () => {
    if (isLoading) return

    setIsLoading(true)
    setError(null)
    
    try {
      if (favoriteState) {
        await removeFavorite(channelId)
      } else {
        await addFavorite(channelId)
      }

      // Call parent callback if provided
      onToggle?.(channelId, !favoriteState)

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
      
      // Show error toast (in a real app, you'd use a toast library)
      console.error('Favorite operation failed:', err)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="relative">
      <button
        onClick={handleToggleFavorite}
        disabled={isLoading}
        className={`
          group relative p-2 rounded-full transition-all duration-200 
          ${isLoading ? 'cursor-not-allowed opacity-50' : 'hover:bg-gray-100'}
          ${className}
        `}
        aria-label={favoriteState ? 'Remove from favorites' : 'Add to favorites'}
      >
        {/* Heart Icon */}
        <svg
          className={`
            w-6 h-6 transition-all duration-200
            ${favoriteState 
              ? 'text-red-500 fill-current' 
              : 'text-gray-400 hover:text-red-400 group-hover:text-red-500'
            }
          `}
          fill={favoriteState ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
          />
        </svg>

        {/* Loading spinner overlay */}
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-4 h-4 border-2 border-gray-300 border-t-red-500 rounded-full animate-spin" />
          </div>
        )}

        {/* Tooltip */}
        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 text-xs text-white bg-gray-800 rounded opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap">
          {favoriteState ? 'Remove from favorites' : 'Add to favorites'}
        </div>
      </button>

      {/* Error message */}
      {error && (
        <div className="absolute top-full left-1/2 transform -translate-x-1/2 mt-2 px-3 py-2 text-xs text-white bg-red-500 rounded shadow-lg z-10">
          {error}
          <button 
            onClick={() => setError(null)}
            className="ml-2 text-white hover:text-gray-200"
          >
            ×
          </button>
        </div>
      )}
    </div>
  )
}