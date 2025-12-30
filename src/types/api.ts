// Base types for the application
export interface BaseEntity {
  id: string
  createdAt: Date
  updatedAt: Date
}

// YouTube-related types
export interface YouTubeChannel extends BaseEntity {
  channelId: string
  title: string
  description: string
  subscriberCount: number
  videoCount: number
  viewCount: number
}

export interface YouTubeVideo extends BaseEntity {
  videoId: string
  title: string
  channelId: string
  publishedAt: Date
  viewCount: number
  likeCount: number
  commentCount: number
}

// API Response types
export interface APIResponse<T> {
  data: T
  success: boolean
  message?: string
}