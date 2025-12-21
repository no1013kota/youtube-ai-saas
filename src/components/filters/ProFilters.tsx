'use client'

import { useState } from 'react'
import { ProFeatureLock } from '@/components/ui/UpgradePrompt'

interface ProFiltersProps {
  userPlan: 'free' | 'pro' | null
  filters: {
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
  onFiltersChange: (filters: any) => void
}

// Country codes for dropdown
const COUNTRIES = [
  { code: 'US', name: 'United States' },
  { code: 'JP', name: 'Japan' },
  { code: 'KR', name: 'South Korea' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'DE', name: 'Germany' },
  { code: 'FR', name: 'France' },
  { code: 'CA', name: 'Canada' },
  { code: 'AU', name: 'Australia' },
  { code: 'BR', name: 'Brazil' },
  { code: 'IN', name: 'India' },
  { code: 'MX', name: 'Mexico' },
  { code: 'ES', name: 'Spain' },
  { code: 'IT', name: 'Italy' },
  { code: 'RU', name: 'Russia' },
  { code: 'CN', name: 'China' },
]

// YouTube categories
const CATEGORIES = [
  { id: 1, name: 'Film & Animation' },
  { id: 2, name: 'Autos & Vehicles' },
  { id: 10, name: 'Music' },
  { id: 15, name: 'Pets & Animals' },
  { id: 17, name: 'Sports' },
  { id: 19, name: 'Travel & Events' },
  { id: 20, name: 'Gaming' },
  { id: 22, name: 'People & Blogs' },
  { id: 23, name: 'Comedy' },
  { id: 24, name: 'Entertainment' },
  { id: 25, name: 'News & Politics' },
  { id: 26, name: 'Howto & Style' },
  { id: 27, name: 'Education' },
  { id: 28, name: 'Science & Technology' },
]

export function ProFilters({ userPlan, filters, onFiltersChange }: ProFiltersProps) {
  const [hashtagInput, setHashtagInput] = useState('')
  const isPro = userPlan === 'pro'

  const handleFilterChange = (key: string, value: any) => {
    onFiltersChange({
      ...filters,
      [key]: value || undefined
    })
  }

  const handleHashtagAdd = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && hashtagInput.trim()) {
      const newTags = [...(filters.hashtags || []), hashtagInput.trim()]
      handleFilterChange('hashtags', newTags)
      setHashtagInput('')
    }
  }

  const handleHashtagRemove = (index: number) => {
    const newTags = filters.hashtags?.filter((_, i) => i !== index)
    handleFilterChange('hashtags', newTags?.length ? newTags : undefined)
  }

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-6 mb-6">
      <div className="flex items-center mb-4">
        <h3 className="text-lg font-semibold text-gray-900">Advanced Filters</h3>
        {!isPro && (
          <div className="ml-2">
            <ProFeatureLock feature="Advanced Filters" />
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Country Filter */}
        <div>
          <label className="flex items-center text-sm font-medium text-gray-700 mb-1">
            Country
            {!isPro && <ProFeatureLock feature="Country Filter" className="ml-1" />}
          </label>
          <select
            value={filters.country || ''}
            onChange={(e) => handleFilterChange('country', e.target.value)}
            disabled={!isPro}
            className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
              !isPro ? 'bg-gray-100 cursor-not-allowed' : ''
            }`}
          >
            <option value="">All Countries</option>
            {COUNTRIES.map(country => (
              <option key={country.code} value={country.code}>
                {country.name}
              </option>
            ))}
          </select>
        </div>

        {/* Category Filter */}
        <div>
          <label className="flex items-center text-sm font-medium text-gray-700 mb-1">
            Category
            {!isPro && <ProFeatureLock feature="Category Filter" className="ml-1" />}
          </label>
          <select
            value={filters.category || ''}
            onChange={(e) => handleFilterChange('category', e.target.value ? parseInt(e.target.value) : undefined)}
            disabled={!isPro}
            className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
              !isPro ? 'bg-gray-100 cursor-not-allowed' : ''
            }`}
          >
            <option value="">All Categories</option>
            {CATEGORIES.map(category => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>

        {/* Subscriber Range */}
        <div>
          <label className="flex items-center text-sm font-medium text-gray-700 mb-1">
            Subscriber Range
            {!isPro && <ProFeatureLock feature="Subscriber Range" className="ml-1" />}
          </label>
          <div className="flex space-x-2">
            <input
              type="number"
              placeholder="Min"
              value={filters.min_subscribers || ''}
              onChange={(e) => handleFilterChange('min_subscribers', e.target.value ? parseInt(e.target.value) : undefined)}
              disabled={!isPro}
              className={`flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                !isPro ? 'bg-gray-100 cursor-not-allowed' : ''
              }`}
            />
            <input
              type="number"
              placeholder="Max"
              value={filters.max_subscribers || ''}
              onChange={(e) => handleFilterChange('max_subscribers', e.target.value ? parseInt(e.target.value) : undefined)}
              disabled={!isPro}
              className={`flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                !isPro ? 'bg-gray-100 cursor-not-allowed' : ''
              }`}
            />
          </div>
        </div>

        {/* Video Count Range */}
        <div>
          <label className="flex items-center text-sm font-medium text-gray-700 mb-1">
            Video Count Range
            {!isPro && <ProFeatureLock feature="Video Count Range" className="ml-1" />}
          </label>
          <div className="flex space-x-2">
            <input
              type="number"
              placeholder="Min"
              value={filters.min_videos || ''}
              onChange={(e) => handleFilterChange('min_videos', e.target.value ? parseInt(e.target.value) : undefined)}
              disabled={!isPro}
              className={`flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                !isPro ? 'bg-gray-100 cursor-not-allowed' : ''
              }`}
            />
            <input
              type="number"
              placeholder="Max"
              value={filters.max_videos || ''}
              onChange={(e) => handleFilterChange('max_videos', e.target.value ? parseInt(e.target.value) : undefined)}
              disabled={!isPro}
              className={`flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                !isPro ? 'bg-gray-100 cursor-not-allowed' : ''
              }`}
            />
          </div>
        </div>

        {/* Date Range */}
        <div>
          <label className="flex items-center text-sm font-medium text-gray-700 mb-1">
            Published Date Range
            {!isPro && <ProFeatureLock feature="Date Range" className="ml-1" />}
          </label>
          <div className="flex space-x-2">
            <input
              type="date"
              value={filters.published_from || ''}
              onChange={(e) => handleFilterChange('published_from', e.target.value)}
              disabled={!isPro}
              className={`flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                !isPro ? 'bg-gray-100 cursor-not-allowed' : ''
              }`}
            />
            <input
              type="date"
              value={filters.published_to || ''}
              onChange={(e) => handleFilterChange('published_to', e.target.value)}
              disabled={!isPro}
              className={`flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                !isPro ? 'bg-gray-100 cursor-not-allowed' : ''
              }`}
            />
          </div>
        </div>

        {/* Hashtag Filter */}
        <div className="md:col-span-2 lg:col-span-1">
          <label className="flex items-center text-sm font-medium text-gray-700 mb-1">
            Hashtags (AND logic)
            {!isPro && <ProFeatureLock feature="Hashtag Filters" className="ml-1" />}
          </label>
          <input
            type="text"
            placeholder="Add hashtag and press Enter"
            value={hashtagInput}
            onChange={(e) => setHashtagInput(e.target.value)}
            onKeyDown={handleHashtagAdd}
            disabled={!isPro}
            className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
              !isPro ? 'bg-gray-100 cursor-not-allowed' : ''
            }`}
          />
          {filters.hashtags && filters.hashtags.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {filters.hashtags.map((tag, index) => (
                <span
                  key={index}
                  className="inline-flex items-center px-3 py-1 bg-blue-100 text-blue-800 text-sm rounded-full"
                >
                  #{tag}
                  {isPro && (
                    <button
                      onClick={() => handleHashtagRemove(index)}
                      className="ml-2 text-blue-600 hover:text-blue-800"
                    >
                      ×
                    </button>
                  )}
                </span>
              ))}
              {filters.hashtags.length > 1 && (
                <span className="text-xs text-gray-600 self-center">
                  AND logic applied
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Clear Filters */}
      <div className="mt-4 pt-4 border-t border-gray-200">
        <button
          onClick={() => onFiltersChange({})}
          disabled={!isPro}
          className={`px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 ${
            !isPro ? 'text-gray-400 cursor-not-allowed' : 'text-gray-700'
          }`}
        >
          Clear All Filters
        </button>
      </div>
    </div>
  )
}