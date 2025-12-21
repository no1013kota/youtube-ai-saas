# Variables for YouTube cron infrastructure
# Define all configurable parameters for the deployment

variable "project_id" {
  description = "Google Cloud Project ID"
  type        = string
}

variable "region" {
  description = "Google Cloud region for resources"
  type        = string
  default     = "us-central1"
}

variable "app_url" {
  description = "Application URL for cron job target"
  type        = string
  validation {
    condition     = can(regex("^https://", var.app_url))
    error_message = "App URL must start with https://"
  }
}

variable "alert_email" {
  description = "Email address for cron failure alerts"
  type        = string
  validation {
    condition     = can(regex("^[\\w\\.-]+@[\\w\\.-]+\\.[\\w]+$", var.alert_email))
    error_message = "Alert email must be a valid email address."
  }
}

variable "slack_webhook_url" {
  description = "Slack webhook URL for alerts (optional)"
  type        = string
  default     = ""
}

variable "enable_weekly_cleanup" {
  description = "Enable weekly cleanup cron job"
  type        = bool
  default     = false
}

variable "cron_schedule" {
  description = "Cron schedule for daily job (default: 2 AM UTC)"
  type        = string
  default     = "0 2 * * *"
  validation {
    condition     = can(regex("^[0-9\\s\\*\\-\\,\\/]+$", var.cron_schedule))
    error_message = "Cron schedule must be in valid cron format."
  }
}

variable "environment" {
  description = "Environment name (development, staging, production)"
  type        = string
  default     = "production"
  validation {
    condition     = contains(["development", "staging", "production"], var.environment)
    error_message = "Environment must be one of: development, staging, production."
  }
}

variable "quota_alert_threshold" {
  description = "YouTube API quota usage threshold for alerts (requests per day)"
  type        = number
  default     = 8000
  validation {
    condition     = var.quota_alert_threshold > 0 && var.quota_alert_threshold <= 10000
    error_message = "Quota alert threshold must be between 1 and 10000."
  }
}

variable "execution_timeout_seconds" {
  description = "Maximum execution time for cron job in seconds"
  type        = number
  default     = 1800  # 30 minutes
  validation {
    condition     = var.execution_timeout_seconds >= 300 && var.execution_timeout_seconds <= 3600
    error_message = "Execution timeout must be between 300 and 3600 seconds."
  }
}

variable "retry_count" {
  description = "Number of retries for failed cron job executions"
  type        = number
  default     = 3
  validation {
    condition     = var.retry_count >= 0 && var.retry_count <= 5
    error_message = "Retry count must be between 0 and 5."
  }
}

variable "tags" {
  description = "Resource tags for organization and billing"
  type        = map(string)
  default = {
    project     = "youtube-analytics-saas"
    component   = "cron-scheduler"
    managed-by  = "terraform"
  }
}