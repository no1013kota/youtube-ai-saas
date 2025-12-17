/**
 * Services Index
 * Central export point for all service layer modules
 */

export { 
  YouTubeService,
  createYouTubeService,
  fetchChannelByHandle,
  fetchChannelStatsBulk,
  fetchPlaylistItems,
  fetchVideosBulk,
} from './youtubeService';

export type {
  ChannelLookupResult,
  ChannelStatsResult,
  VideoResult,
  PlaylistItemResult,
  YouTubeServiceError,
  YouTubeServiceOptions,
  BatchResult,
} from '../types/youtube';