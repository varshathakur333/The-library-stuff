# Requirement (2): CloudWatch Billing Alarm
# Alarms if estimated monthly charges exceed $5 USD threshold.
resource "aws_sns_topic" "billing_alerts" {
  name = "library-stuff-billing-alerts"
}

resource "aws_cloudwatch_metric_alarm" "billing_alarm" {
  alarm_name          = "library-stuff-free-tier-billing-alarm"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  metric_name         = "EstimatedCharges"
  namespace           = "AWS/Billing"
  period              = 21600 # 6 hours
  statistic           = "Maximum"
  threshold           = 5.0 # USD $5 ceiling
  alarm_description   = "Triggers when AWS billing estimates exceed $5 USD, protecting the free-tier commitment."
  alarm_actions       = [aws_sns_topic.billing_alerts.arn]

  dimensions = {
    Currency = "USD"
  }
}
