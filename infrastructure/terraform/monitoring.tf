# Cloud Monitoring configuration for YouTube cron job
# Alerts, dashboards, and monitoring setup

# Email notification channel for alerts
resource "google_monitoring_notification_channel" "cron_email" {
  display_name = "Cron Failure Email Alert"
  type         = "email"
  project      = var.project_id

  labels = {
    email_address = var.alert_email
  }

  enabled = true
}

# Slack notification channel (optional)
resource "google_monitoring_notification_channel" "cron_slack" {
  count        = var.slack_webhook_url != "" ? 1 : 0
  display_name = "Cron Failure Slack Alert"
  type         = "slack"
  project      = var.project_id

  labels = {
    url = var.slack_webhook_url
  }

  enabled = true
}

# Alert policy for cron job failures
resource "google_monitoring_alert_policy" "cron_failure" {
  display_name = "YouTube Cron Job Failure Alert"
  combiner     = "OR"
  enabled      = true
  project      = var.project_id

  conditions {
    display_name = "Cron job execution failure"

    condition_threshold {
      filter          = "resource.type=\"cloud_scheduler_job\" resource.labels.job_id=\"${google_cloud_scheduler_job.daily_cron.name}\" severity>=ERROR"
      duration        = "300s"
      comparison      = "COMPARISON_GREATER_THAN"
      threshold_value = 0

      aggregations {
        alignment_period   = "300s"
        per_series_aligner = "ALIGN_COUNT"
        cross_series_reducer = "REDUCE_SUM"
      }

      trigger {
        count = 1
      }
    }
  }

  # Notification channels
  notification_channels = concat(
    [google_monitoring_notification_channel.cron_email.id],
    var.slack_webhook_url != "" ? [google_monitoring_notification_channel.cron_slack[0].id] : []
  )

  alert_strategy {
    auto_close = "86400s"  # 24 hours
    
    notification_rate_limit {
      period = "3600s"  # 1 hour
    }
  }

  documentation {
    content = <<-EOT
    # YouTube Daily Cron Job Failure

    This alert triggers when the daily YouTube data update cron job fails.

    ## Troubleshooting Steps:
    1. Check the cron job logs in Cloud Logging
    2. Verify YouTube API quota is not exceeded
    3. Check database connectivity
    4. Verify OIDC token authentication
    5. Review recent code changes

    ## Manual Execution:
    You can manually trigger the cron job via:
    ```bash
    curl -X POST "${var.app_url}/api/internal/cron/daily" \
      -H "Authorization: Bearer <OIDC_TOKEN>"
    ```
    EOT
    mime_type = "text/markdown"
  }
}

# Alert policy for high quota usage
resource "google_monitoring_alert_policy" "quota_warning" {
  display_name = "YouTube API Quota High Usage Warning"
  combiner     = "OR"
  enabled      = true
  project      = var.project_id

  conditions {
    display_name = "High YouTube API quota usage"

    condition_threshold {
      filter          = "resource.type=\"consumed_api\" resource.labels.service=\"youtube.googleapis.com\" metric.type=\"serviceruntime.googleapis.com/api/request_count\""
      duration        = "300s"
      comparison      = "COMPARISON_GREATER_THAN"
      threshold_value = 8000  # 80% of daily quota (10,000)

      aggregations {
        alignment_period     = "86400s"  # 24 hours
        per_series_aligner   = "ALIGN_SUM"
        cross_series_reducer = "REDUCE_SUM"
      }

      trigger {
        count = 1
      }
    }
  }

  notification_channels = [google_monitoring_notification_channel.cron_email.id]

  alert_strategy {
    auto_close = "43200s"  # 12 hours
  }

  documentation {
    content = <<-EOT
    # YouTube API Quota High Usage

    This alert triggers when YouTube API usage approaches the daily quota limit.

    ## Actions:
    1. Monitor remaining quota in Google Cloud Console
    2. Consider reducing batch sizes if needed
    3. Review if quota increase is needed
    4. Check for any unusual traffic patterns
    EOT
    mime_type = "text/markdown"
  }
}

# Alert policy for long execution time
resource "google_monitoring_alert_policy" "execution_time_warning" {
  display_name = "YouTube Cron Job Long Execution Time"
  combiner     = "OR"
  enabled      = true
  project      = var.project_id

  conditions {
    display_name = "Cron job taking too long to execute"

    condition_threshold {
      filter          = "resource.type=\"cloud_scheduler_job\" resource.labels.job_id=\"${google_cloud_scheduler_job.daily_cron.name}\" metric.type=\"scheduler.googleapis.com/job/execution_time\""
      duration        = "0s"
      comparison      = "COMPARISON_GREATER_THAN"
      threshold_value = 1800  # 30 minutes

      aggregations {
        alignment_period   = "60s"
        per_series_aligner = "ALIGN_MAX"
      }

      trigger {
        count = 1
      }
    }
  }

  notification_channels = [google_monitoring_notification_channel.cron_email.id]

  alert_strategy {
    auto_close = "7200s"  # 2 hours
  }

  documentation {
    content = <<-EOT
    # YouTube Cron Job Long Execution

    This alert triggers when the cron job execution time exceeds 30 minutes.

    ## Possible Causes:
    1. Large number of channels to process
    2. YouTube API rate limiting
    3. Database performance issues
    4. Network connectivity problems

    ## Investigation:
    - Check current execution logs
    - Review channel count and batch sizes
    - Monitor database performance metrics
    EOT
    mime_type = "text/markdown"
  }
}

# Custom dashboard for cron job monitoring
resource "google_monitoring_dashboard" "cron_dashboard" {
  dashboard_json = jsonencode({
    displayName = "YouTube Cron Job Monitoring"
    mosaicLayout = {
      tiles = [
        {
          width  = 6
          height = 4
          widget = {
            title = "Cron Job Execution Status"
            xyChart = {
              dataSets = [{
                timeSeriesQuery = {
                  timeSeriesFilter = {
                    filter = "resource.type=\"cloud_scheduler_job\" resource.labels.job_id=\"${google_cloud_scheduler_job.daily_cron.name}\""
                    aggregation = {
                      alignmentPeriod    = "3600s"
                      perSeriesAligner   = "ALIGN_COUNT"
                      crossSeriesReducer = "REDUCE_SUM"
                    }
                  }
                }
                plotType = "LINE"
              }]
              timeshiftDuration = "0s"
              yAxis = {
                label = "Executions"
                scale = "LINEAR"
              }
            }
          }
        },
        {
          width  = 6
          height = 4
          xPos   = 6
          widget = {
            title = "YouTube API Quota Usage"
            xyChart = {
              dataSets = [{
                timeSeriesQuery = {
                  timeSeriesFilter = {
                    filter = "resource.type=\"consumed_api\" resource.labels.service=\"youtube.googleapis.com\" metric.type=\"serviceruntime.googleapis.com/api/request_count\""
                    aggregation = {
                      alignmentPeriod    = "3600s"
                      perSeriesAligner   = "ALIGN_RATE"
                      crossSeriesReducer = "REDUCE_SUM"
                    }
                  }
                }
                plotType = "LINE"
              }]
              timeshiftDuration = "0s"
              yAxis = {
                label = "Requests per Hour"
                scale = "LINEAR"
              }
            }
          }
        },
        {
          width  = 12
          height = 4
          yPos   = 4
          widget = {
            title = "Cron Job Execution Time"
            xyChart = {
              dataSets = [{
                timeSeriesQuery = {
                  timeSeriesFilter = {
                    filter = "resource.type=\"cloud_scheduler_job\" resource.labels.job_id=\"${google_cloud_scheduler_job.daily_cron.name}\" metric.type=\"scheduler.googleapis.com/job/execution_time\""
                    aggregation = {
                      alignmentPeriod    = "3600s"
                      perSeriesAligner   = "ALIGN_MEAN"
                    }
                  }
                }
                plotType = "LINE"
              }]
              timeshiftDuration = "0s"
              yAxis = {
                label = "Duration (seconds)"
                scale = "LINEAR"
              }
            }
          }
        }
      ]
    }
  })
  project = var.project_id
}

# Log-based metric for custom monitoring
resource "google_logging_metric" "cron_execution_metric" {
  name   = "youtube_cron_execution_count"
  filter = "jsonPayload.message=\"CRON_EXECUTION_COMPLETE\" resource.type=\"cloud_run_revision\""
  
  metric_descriptor {
    metric_kind = "GAUGE"
    value_type  = "INT64"
    display_name = "YouTube Cron Execution Count"
  }

  value_extractor = "EXTRACT(jsonPayload.channels_processed)"
  
  project = var.project_id
}

# Output monitoring dashboard URL
output "monitoring_dashboard_url" {
  value = "https://console.cloud.google.com/monitoring/dashboards/custom/${google_monitoring_dashboard.cron_dashboard.id}?project=${var.project_id}"
  description = "URL to the cron job monitoring dashboard"
}

# Output alert policy IDs
output "alert_policy_ids" {
  value = {
    cron_failure       = google_monitoring_alert_policy.cron_failure.name
    quota_warning      = google_monitoring_alert_policy.quota_warning.name
    execution_time     = google_monitoring_alert_policy.execution_time_warning.name
  }
  description = "Alert policy resource names for reference"
}