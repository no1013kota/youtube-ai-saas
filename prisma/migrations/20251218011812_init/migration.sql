-- CreateTable
CREATE TABLE "channels" (
    "id" VARCHAR(255) NOT NULL,
    "handle" VARCHAR(255) NOT NULL,
    "handle_norm" VARCHAR(255) NOT NULL,
    "title" VARCHAR(500) NOT NULL,
    "thumbnail_url" VARCHAR(500),
    "country_code" VARCHAR(2),
    "published_at" TIMESTAMP(3) NOT NULL,
    "description" TEXT,
    "uploads_playlist_id" VARCHAR(255) NOT NULL,
    "added_by_user_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "channels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "channel_metrics" (
    "channel_id" VARCHAR(255) NOT NULL,
    "subscriber_count" BIGINT NOT NULL,
    "view_count" BIGINT NOT NULL,
    "video_count" BIGINT NOT NULL,
    "diff_subscribers_30d" BIGINT NOT NULL,
    "rate_subscribers_30d" DOUBLE PRECISION NOT NULL,
    "diff_views_30d" BIGINT NOT NULL,
    "rate_views_30d" DOUBLE PRECISION NOT NULL,
    "diff_videos_30d" INTEGER NOT NULL,
    "rate_videos_30d" DOUBLE PRECISION NOT NULL,
    "est_revenue_30d" BIGINT NOT NULL,
    "primary_category_id" INTEGER,
    "is_shorts_channel" BOOLEAN NOT NULL DEFAULT false,
    "shorts_ratio_recent" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "fetched_at" TIMESTAMP(3) NOT NULL,
    "calculated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "channel_metrics_pkey" PRIMARY KEY ("channel_id")
);

-- CreateTable
CREATE TABLE "channel_daily_stats" (
    "id" BIGSERIAL NOT NULL,
    "channel_id" VARCHAR(255) NOT NULL,
    "date" DATE NOT NULL,
    "subscriber_count" BIGINT NOT NULL,
    "view_count" BIGINT NOT NULL,
    "video_count" BIGINT NOT NULL,
    "daily_views" BIGINT,
    "daily_revenue" BIGINT,
    "fetched_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "channel_daily_stats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "videos" (
    "id" VARCHAR(255) NOT NULL,
    "channel_id" VARCHAR(255) NOT NULL,
    "title" VARCHAR(500) NOT NULL,
    "description" TEXT,
    "published_at" TIMESTAMP(3) NOT NULL,
    "thumbnail_url" VARCHAR(500),
    "category_id" INTEGER,
    "duration_sec" INTEGER NOT NULL,
    "is_short" BOOLEAN NOT NULL DEFAULT false,
    "view_count" BIGINT NOT NULL DEFAULT 0,
    "like_count" BIGINT NOT NULL DEFAULT 0,
    "comment_count" BIGINT NOT NULL DEFAULT 0,
    "fetched_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "videos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" INTEGER NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hashtags" (
    "id" BIGSERIAL NOT NULL,
    "tag" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hashtags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "channel_hashtags" (
    "channel_id" VARCHAR(255) NOT NULL,
    "hashtag_id" BIGINT NOT NULL,
    "source" VARCHAR(50) NOT NULL DEFAULT 'description',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "channel_hashtags_pkey" PRIMARY KEY ("channel_id","hashtag_id")
);

-- CreateTable
CREATE TABLE "revenue_master" (
    "id" SERIAL NOT NULL,
    "category_id" INTEGER NOT NULL DEFAULT 0,
    "country_code" VARCHAR(3) NOT NULL DEFAULT 'ALL',
    "rpm" DOUBLE PRECISION NOT NULL,
    "shorts_coef" DOUBLE PRECISION NOT NULL DEFAULT 1.0,

    CONSTRAINT "revenue_master_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "email_verified_at" TIMESTAMP(3),
    "plan_type" VARCHAR(20) NOT NULL DEFAULT 'free',
    "email_verification_code_hash" VARCHAR(255),
    "email_verification_expires_at" TIMESTAMP(3),
    "pending_email" VARCHAR(255),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "favorites" (
    "id" BIGSERIAL NOT NULL,
    "user_id" UUID NOT NULL,
    "channel_id" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "favorites_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "channels_handle_norm_key" ON "channels"("handle_norm");

-- CreateIndex
CREATE INDEX "channels_handle_norm_idx" ON "channels"("handle_norm");

-- CreateIndex
CREATE INDEX "channels_title_idx" ON "channels"("title");

-- CreateIndex
CREATE INDEX "channels_country_code_idx" ON "channels"("country_code");

-- CreateIndex
CREATE INDEX "channels_published_at_idx" ON "channels"("published_at");

-- CreateIndex
CREATE INDEX "channels_country_code_published_at_idx" ON "channels"("country_code", "published_at");

-- CreateIndex
CREATE INDEX "channel_metrics_subscriber_count_idx" ON "channel_metrics"("subscriber_count");

-- CreateIndex
CREATE INDEX "channel_metrics_view_count_idx" ON "channel_metrics"("view_count");

-- CreateIndex
CREATE INDEX "channel_metrics_video_count_idx" ON "channel_metrics"("video_count");

-- CreateIndex
CREATE INDEX "channel_metrics_rate_subscribers_30d_idx" ON "channel_metrics"("rate_subscribers_30d");

-- CreateIndex
CREATE INDEX "channel_metrics_est_revenue_30d_idx" ON "channel_metrics"("est_revenue_30d");

-- CreateIndex
CREATE INDEX "channel_metrics_primary_category_id_idx" ON "channel_metrics"("primary_category_id");

-- CreateIndex
CREATE INDEX "channel_metrics_is_shorts_channel_idx" ON "channel_metrics"("is_shorts_channel");

-- CreateIndex
CREATE INDEX "channel_metrics_calculated_at_idx" ON "channel_metrics"("calculated_at");

-- CreateIndex
CREATE INDEX "channel_metrics_subscriber_count_view_count_idx" ON "channel_metrics"("subscriber_count", "view_count");

-- CreateIndex
CREATE INDEX "channel_metrics_rate_subscribers_30d_est_revenue_30d_idx" ON "channel_metrics"("rate_subscribers_30d", "est_revenue_30d");

-- CreateIndex
CREATE UNIQUE INDEX "channel_daily_stats_channel_id_date_key" ON "channel_daily_stats"("channel_id", "date");

-- CreateIndex
CREATE INDEX "channel_daily_stats_channel_id_date_idx" ON "channel_daily_stats"("channel_id", "date");

-- CreateIndex
CREATE INDEX "channel_daily_stats_date_idx" ON "channel_daily_stats"("date");

-- CreateIndex
CREATE INDEX "videos_channel_id_published_at_idx" ON "videos"("channel_id", "published_at");

-- CreateIndex
CREATE INDEX "videos_published_at_idx" ON "videos"("published_at");

-- CreateIndex
CREATE INDEX "videos_category_id_idx" ON "videos"("category_id");

-- CreateIndex
CREATE INDEX "videos_is_short_idx" ON "videos"("is_short");

-- CreateIndex
CREATE INDEX "videos_view_count_idx" ON "videos"("view_count");

-- CreateIndex
CREATE UNIQUE INDEX "hashtags_tag_key" ON "hashtags"("tag");

-- CreateIndex
CREATE INDEX "hashtags_tag_idx" ON "hashtags"("tag");

-- CreateIndex
CREATE INDEX "channel_hashtags_channel_id_idx" ON "channel_hashtags"("channel_id");

-- CreateIndex
CREATE INDEX "channel_hashtags_hashtag_id_idx" ON "channel_hashtags"("hashtag_id");

-- CreateIndex
CREATE UNIQUE INDEX "revenue_master_category_id_country_code_key" ON "revenue_master"("category_id", "country_code");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "favorites_user_id_channel_id_key" ON "favorites"("user_id", "channel_id");

-- AddForeignKey
ALTER TABLE "channels" ADD CONSTRAINT "channels_added_by_user_id_fkey" FOREIGN KEY ("added_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "channel_metrics" ADD CONSTRAINT "channel_metrics_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "channels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "channel_metrics" ADD CONSTRAINT "channel_metrics_primary_category_id_fkey" FOREIGN KEY ("primary_category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "channel_daily_stats" ADD CONSTRAINT "channel_daily_stats_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "channels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "videos" ADD CONSTRAINT "videos_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "channels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "videos" ADD CONSTRAINT "videos_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "channel_hashtags" ADD CONSTRAINT "channel_hashtags_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "channels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "channel_hashtags" ADD CONSTRAINT "channel_hashtags_hashtag_id_fkey" FOREIGN KEY ("hashtag_id") REFERENCES "hashtags"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "channels"("id") ON DELETE CASCADE ON UPDATE CASCADE;