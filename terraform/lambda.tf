# Requirement (2): EventBridge nightly rule for Lambda stats recomputation
data "archive_file" "lambda_zip" {
  type        = "zip"
  source_file = "${path.module}/lambda_src/index.js"
  output_path = "${path.module}/lambda_src/stats_job.zip"
}

resource "aws_lambda_function" "nightly_stats" {
  filename         = data.archive_file.lambda_zip.output_path
  function_name    = "library_stuff_nightly_stats"
  role             = aws_iam_role.lambda_exec.arn
  handler          = "index.handler"
  source_code_hash = data.archive_file.lambda_zip.output_base64sha256
  runtime          = "nodejs20.x"
  memory_size      = 128
  timeout          = 30

  environment {
    variables = {
      DYNAMODB_TABLE_NAME = aws_dynamodb_table.library_stuff.name
      AWS_NODEJS_REGION   = var.aws_region
    }
  }

  tags = {
    Name = "library-stuff-nightly-stats"
  }
}

# EventBridge Schedule: Run nightly at 00:00 UTC
resource "aws_cloudwatch_event_rule" "nightly_trigger" {
  name                = "library-stuff-nightly-stats-rule"
  description         = "Triggers Lambda nightly to recompute user streaks and refresh Open Library trending cache"
  schedule_expression = "cron(0 0 * * ? *)"
}

resource "aws_cloudwatch_event_target" "lambda_target" {
  rule      = aws_cloudwatch_event_rule.nightly_trigger.name
  target_id = "TriggerNightlyStatsLambda"
  arn       = aws_lambda_function.nightly_stats.arn
}

resource "aws_lambda_permission" "allow_eventbridge" {
  statement_id  = "AllowExecutionFromEventBridge"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.nightly_stats.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.nightly_trigger.arn
}
