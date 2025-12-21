import { VideoResult } from '../../../lib/types/youtube';

/**
 * Extracts and normalizes hashtags from video descriptions
 * Uses regex pattern matching and applies normalization rules
 */

const HASHTAG_REGEX = /#[\w\u00c0-\u024f\u1e00-\u1eff]+/gi;
const MAX_HASHTAGS_PER_VIDEO = 10;
const MAX_HASHTAG_LENGTH = 100;
const MIN_HASHTAG_LENGTH = 2;

/**
 * Extracts hashtags from a single video description
 */
export function extractHashtagsFromDescription(description?: string): string[] {
  if (!description) {
    return [];
  }

  try {
    // Extract all hashtags using regex
    const matches = description.match(HASHTAG_REGEX) || [];
    
    // Normalize and filter hashtags
    const hashtags = matches
      .map(tag => normalizeHashtag(tag))
      .filter(tag => isValidHashtag(tag))
      .slice(0, MAX_HASHTAGS_PER_VIDEO); // Limit per video
    
    // Remove duplicates while preserving order
    return [...new Set(hashtags)];
  } catch (error) {
    console.error('Error extracting hashtags from description:', error);
    return [];
  }
}

/**
 * Extracts hashtags from multiple videos and returns top hashtags
 */
export function extractHashtagsFromVideos(videos: VideoResult[]): string[] {
  if (!videos || videos.length === 0) {
    return [];
  }

  try {
    const allHashtags: string[] = [];
    
    // Extract hashtags from all videos
    for (const video of videos) {
      const videoHashtags = extractHashtagsFromDescription(video.description);
      allHashtags.push(...videoHashtags);
    }

    // Count hashtag frequencies
    const hashtagCounts = new Map<string, number>();
    allHashtags.forEach(tag => {
      hashtagCounts.set(tag, (hashtagCounts.get(tag) || 0) + 1);
    });

    // Sort by frequency and take top hashtags
    const sortedHashtags = Array.from(hashtagCounts.entries())
      .sort(([, countA], [, countB]) => countB - countA)
      .map(([tag]) => tag)
      .slice(0, 20); // Top 20 hashtags per channel

    return sortedHashtags;
  } catch (error) {
    console.error('Error extracting hashtags from videos:', error);
    return [];
  }
}

/**
 * Normalizes a hashtag by removing # and applying formatting rules
 */
function normalizeHashtag(hashtag: string): string {
  return hashtag
    .toLowerCase()
    .replace(/^#/, '') // Remove leading #
    .replace(/[^a-z0-9\u00c0-\u024f\u1e00-\u1eff]/gi, '') // Remove special chars except accented letters
    .trim();
}

/**
 * Validates if a hashtag meets the criteria for storage
 */
function isValidHashtag(hashtag: string): boolean {
  if (!hashtag || typeof hashtag !== 'string') {
    return false;
  }

  // Check length constraints
  if (hashtag.length < MIN_HASHTAG_LENGTH || hashtag.length > MAX_HASHTAG_LENGTH) {
    return false;
  }

  // Check if it's not just numbers
  if (/^\d+$/.test(hashtag)) {
    return false;
  }

  // Check if it contains at least one letter
  if (!/[a-z\u00c0-\u024f\u1e00-\u1eff]/i.test(hashtag)) {
    return false;
  }

  return true;
}

/**
 * Gets hashtag statistics for analytics
 */
export function getHashtagStats(hashtags: string[]): {
  totalUniqueHashtags: number;
  averageLength: number;
  topHashtag?: string;
} {
  if (!hashtags || hashtags.length === 0) {
    return {
      totalUniqueHashtags: 0,
      averageLength: 0
    };
  }

  const uniqueHashtags = [...new Set(hashtags)];
  const totalLength = hashtags.reduce((sum, tag) => sum + tag.length, 0);
  const averageLength = Math.round((totalLength / hashtags.length) * 100) / 100;

  return {
    totalUniqueHashtags: uniqueHashtags.length,
    averageLength,
    topHashtag: hashtags[0] // First hashtag is most frequent due to sorting
  };
}

/**
 * Filters hashtags by minimum frequency across videos
 */
export function filterHashtagsByFrequency(
  videos: VideoResult[], 
  minFrequency: number = 2
): string[] {
  const allHashtags: string[] = [];
  
  videos.forEach(video => {
    const videoHashtags = extractHashtagsFromDescription(video.description);
    allHashtags.push(...videoHashtags);
  });

  const hashtagCounts = new Map<string, number>();
  allHashtags.forEach(tag => {
    hashtagCounts.set(tag, (hashtagCounts.get(tag) || 0) + 1);
  });

  return Array.from(hashtagCounts.entries())
    .filter(([, count]) => count >= minFrequency)
    .sort(([, countA], [, countB]) => countB - countA)
    .map(([tag]) => tag);
}