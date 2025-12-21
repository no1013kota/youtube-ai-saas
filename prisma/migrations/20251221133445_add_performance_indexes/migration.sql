-- Performance index optimization migration
-- Add optimized indexes for high-traffic queries

-- Enhanced Channel indexes
CREATE INDEX IF NOT EXISTS "idx_channels_added_by_user_id" ON "channels"("added_by_user_id");
CREATE INDEX IF NOT EXISTS "idx_channels_updated_at" ON "channels"("updated_at");

-- Enhanced ChannelMetrics indexes (descending optimizations)
CREATE INDEX IF NOT EXISTS "idx_channel_metrics_subscriber_count_desc" ON "channel_metrics"("subscriber_count" DESC);
CREATE INDEX IF NOT EXISTS "idx_channel_metrics_view_count_desc" ON "channel_metrics"("view_count" DESC);
CREATE INDEX IF NOT EXISTS "idx_channel_metrics_category_subscribers" ON "channel_metrics"("primary_category_id", "subscriber_count" DESC);
CREATE INDEX IF NOT EXISTS "idx_channel_metrics_shorts_subscribers" ON "channel_metrics"("is_shorts_channel", "subscriber_count" DESC);

-- Enhanced Video indexes (optimized for timeline and popularity)
CREATE INDEX IF NOT EXISTS "idx_videos_channel_published_desc" ON "videos"("channel_id", "published_at" DESC);
CREATE INDEX IF NOT EXISTS "idx_videos_view_count_desc" ON "videos"("view_count" DESC);
CREATE INDEX IF NOT EXISTS "idx_videos_published_at_desc" ON "videos"("published_at" DESC);
CREATE INDEX IF NOT EXISTS "idx_videos_channel_views_desc" ON "videos"("channel_id", "view_count" DESC);

-- Enhanced Favorites indexes (optimized for user activity)
CREATE INDEX IF NOT EXISTS "idx_favorites_user_created_desc" ON "favorites"("user_id", "created_at" DESC);
CREATE INDEX IF NOT EXISTS "idx_favorites_channel_id" ON "favorites"("channel_id");

-- Enhanced ChannelHashtag indexes (optimized for hashtag queries)
CREATE INDEX IF NOT EXISTS "idx_channel_hashtags_hashtag_channel" ON "channel_hashtags"("hashtag_id", "channel_id");