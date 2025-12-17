/**
 * YouTube Service Test Script
 * Simple test to verify the YouTube API integration works
 * This is a basic validation script, not comprehensive unit tests
 */

import { YouTubeService } from './youtubeService';

async function testYouTubeService() {
  console.log('🧪 Testing YouTube Service Implementation...\n');
  
  try {
    // Test 1: Service creation with API key from Secret Manager
    console.log('1️⃣ Creating YouTube service...');
    const service = await YouTubeService.create({
      enableQuotaTracking: true,
      enableRetries: true,
      maxRetries: 2,
    });
    console.log('✅ Service created successfully');

    // Test 2: Handle resolution (@MrBeast -> channel info)
    console.log('\n2️⃣ Testing handle resolution...');
    const channelInfo = await service.fetchChannelsByHandle('@MrBeast');
    if (channelInfo) {
      console.log('✅ Handle resolved successfully:', {
        channelId: channelInfo.channelId,
        title: channelInfo.title,
        uploadsPlaylistId: channelInfo.uploadsPlaylistId,
      });
    } else {
      console.log('❌ Handle resolution failed');
      return;
    }

    // Test 3: Channel stats bulk (using the resolved channel)
    console.log('\n3️⃣ Testing bulk channel stats...');
    const statsResult = await service.fetchChannelStatsBulk([channelInfo.channelId]);
    if (statsResult.results.length > 0) {
      const stats = statsResult.results[0];
      console.log('✅ Channel stats retrieved:', {
        channelId: stats.channelId,
        subscriberCount: stats.subscriberCount.toString(),
        viewCount: stats.viewCount.toString(),
        videoCount: stats.videoCount.toString(),
      });
    } else {
      console.log('❌ Channel stats retrieval failed');
    }

    // Test 4: Playlist items (get recent videos from uploads)
    console.log('\n4️⃣ Testing playlist items...');
    const playlistResult = await service.fetchPlaylistItems(channelInfo.uploadsPlaylistId, 5);
    if (playlistResult.items.length > 0) {
      console.log(`✅ Retrieved ${playlistResult.items.length} playlist items:`);
      playlistResult.items.forEach((item, index) => {
        console.log(`  ${index + 1}. ${item.title.substring(0, 50)}... (${item.videoId})`);
      });
    } else {
      console.log('❌ Playlist items retrieval failed');
    }

    // Test 5: Video details bulk (using video IDs from playlist)
    if (playlistResult.items.length > 0) {
      console.log('\n5️⃣ Testing bulk video details...');
      const videoIds = playlistResult.items.slice(0, 3).map(item => item.videoId);
      const videosResult = await service.fetchVideosBulk(videoIds);
      
      if (videosResult.results.length > 0) {
        console.log(`✅ Retrieved ${videosResult.results.length} video details:`);
        videosResult.results.forEach((video, index) => {
          console.log(`  ${index + 1}. ${video.title.substring(0, 50)}...`, {
            views: video.viewCount.toString(),
            duration: `${video.durationSeconds}s`,
            isShort: video.isShort,
          });
        });
      } else {
        console.log('❌ Video details retrieval failed');
      }
    }

    // Test 6: Quota tracking
    console.log('\n6️⃣ Testing quota tracking...');
    const quotaStats = service.getQuotaStats();
    console.log('✅ Quota usage:', {
      quotaUsed: quotaStats.quotaUsed,
      requestCount: quotaStats.requestCount,
      requestsPerSecond: quotaStats.requestsPerSecond.toFixed(2),
    });

    console.log('\n🎉 All tests completed successfully!');
    
  } catch (error: any) {
    console.error('\n❌ Test failed:', error.message);
    console.error('Error details:', {
      type: error.type,
      retryable: error.retryable,
      quotaCost: error.quotaCost,
    });
  }
}

// Handle error types for testing
type YouTubeServiceError = Error & {
  type?: string;
  retryable?: boolean;
  quotaCost?: number;
};

// Run tests if this file is executed directly
if (require.main === module) {
  testYouTubeService().catch(console.error);
}

export { testYouTubeService };