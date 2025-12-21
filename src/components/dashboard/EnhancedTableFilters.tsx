'use client'

import { useState } from 'react'
import { TableFilters } from './TableFilters'
import { ProFilters } from '../filters/ProFilters'
import type { TableFiltersProps } from '@/types/components'

interface EnhancedTableFiltersProps extends TableFiltersProps {
  userPlan: 'free' | 'pro' | null
  proFilters: {
    country?: string
    category?: number
    min_subscribers?: number
    max_subscribers?: number
    min_videos?: number
    max_videos?: number
    published_from?: string
    published_to?: string
    hashtags?: string[]
  }
  onProFiltersChange: (filters: any) => void
}

export function EnhancedTableFilters({
  searchQuery,
  sortBy,
  sortOrder,
  userPlan,
  proFilters,
  onSearchChange,
  onSortChange,
  onProFiltersChange
}: EnhancedTableFiltersProps) {
  const [showProFilters, setShowProFilters] = useState(false)

  return (
    <div className="space-y-4">
      {/* Basic Filters */}
      <TableFilters
        searchQuery={searchQuery}
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSearchChange={onSearchChange}
        onSortChange={onSortChange}
      />

      {/* Advanced Filters Toggle */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => setShowProFilters(!showProFilters)}
          className="flex items-center text-sm text-blue-600 hover:text-blue-800"
        >
          {showProFilters ? 'Hide' : 'Show'} Advanced Filters
          {userPlan === 'free' && (
            <span className="ml-1 text-xs bg-yellow-100 text-yellow-800 px-2 py-0.5 rounded">
              Pro
            </span>
          )}
        </button>
        
        {Object.keys(proFilters).length > 0 && (
          <span className="text-sm text-gray-600">
            {Object.keys(proFilters).length} filter{Object.keys(proFilters).length > 1 ? 's' : ''} applied
          </span>
        )}
      </div>

      {/* Pro Filters */}
      {showProFilters && (
        <ProFilters
          userPlan={userPlan}
          filters={proFilters}
          onFiltersChange={onProFiltersChange}
        />
      )}
    </div>
  )
}