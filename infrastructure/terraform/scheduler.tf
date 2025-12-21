# Cloud Scheduler configuration for YouTube daily cron job
# Terraform configuration for automated daily updates

# Service account for cron job authentication
resource "google_service_account" "cron_service" {
  account_id   = "youtube-cron-service"
  display_name = "YouTube Cron Service Account"
  description  = "Service account for daily cron job execution with OIDC authentication"
  project      = var.project_id
}

# IAM binding for cron service account
resource "google_project_iam_member" "cron_service_token_creator" {
  project = var.project_id
  role    = "roles/iam.serviceAccountTokenCreator"
  member  = "serviceAccount:${google_service_account.cron_service.email}"
}

# Cloud Scheduler job for daily execution
resource "google_cloud_scheduler_job" "daily_cron" {
  name             = "youtube-daily-update"
  description      = "Daily cron job for YouTube channel and video updates"
  schedule         = "0 2 * * *"  # 2 AM UTC daily
  time_zone        = "UTC"
  region           = var.region
  project          = var.project_id

  http_target {
    http_method = "POST"
    uri         = "${var.app_url}/api/internal/cron/daily"
    
    headers = {
      "Content-Type" = "application/json"
      "User-Agent"   = "Google-Cloud-Scheduler/1.0"
    }

    body = base64encode(jsonencode({
      source = "cloud_scheduler"
      job_name = "youtube-daily-update"
      scheduled_time = "{{ .scheduledTime }}"
    }))

    # OIDC authentication configuration
    oidc_token {
      service_account_email = google_service_account.cron_service.email
      audience             = var.app_url
    }
  }

  # Retry configuration with exponential backoff
  retry_config {
    retry_count          = 3
    max_retry_duration   = "3600s"  # 1 hour max retry duration
    max_backoff_duration = "600s"   # 10 minutes max backoff
    min_backoff_duration = "30s"    # 30 seconds min backoff
    max_doublings        = 5
  }

  # Deadline for job execution
  attempt_deadline = "1800s"  # 30 minutes max execution time

  depends_on = [
    google_service_account.cron_service,
    google_project_iam_member.cron_service_token_creator
  ]
}

# Optional: Backup cron job for different timezone or frequency
resource "google_cloud_scheduler_job" "weekly_cleanup" {
  count            = var.enable_weekly_cleanup ? 1 : 0
  name             = "youtube-weekly-cleanup"
  description      = "Weekly cleanup job for old data and maintenance"
  schedule         = "0 3 * * 0"  # 3 AM UTC every Sunday
  time_zone        = "UTC"
  region           = var.region
  project          = var.project_id

  http_target {
    http_method = "POST"
    uri         = "${var.app_url}/api/internal/cron/weekly-cleanup"
    
    headers = {
      "Content-Type" = "application/json"
      "User-Agent"   = "Google-Cloud-Scheduler/1.0"
    }

    body = base64encode(jsonencode({
      source = "cloud_scheduler"
      job_name = "youtube-weekly-cleanup"
      cleanup_type = "full"
    }))

    oidc_token {
      service_account_email = google_service_account.cron_service.email
      audience             = var.app_url
    }
  }

  retry_config {
    retry_count          = 2
    max_retry_duration   = "1800s"
    max_backoff_duration = "300s"
    min_backoff_duration = "60s"
    max_doublings        = 3
  }

  attempt_deadline = "3600s"  # 1 hour for cleanup operations
}

# Output the service account email for configuration
output "cron_service_account_email" {
  value       = google_service_account.cron_service.email
  description = "Email address of the cron service account"
}

# Output the cron job name for reference
output "daily_cron_job_name" {
  value       = google_cloud_scheduler_job.daily_cron.name
  description = "Name of the daily cron job"
}

# Output the cron job ID for monitoring
output "daily_cron_job_id" {
  value       = google_cloud_scheduler_job.daily_cron.id
  description = "Full ID of the daily cron job"
}