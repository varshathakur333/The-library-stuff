output "ec2_instance_id" {
  description = "ID of the EC2 k3s server"
  value       = aws_instance.k3s_server.id
}

output "elastic_ip" {
  description = "Public Elastic IP attached to the k3s node (Traefik Ingress)"
  value       = aws_eip.k3s_eip.public_ip
}

output "frontend_ecr_url" {
  description = "ECR Repository URL for frontend"
  value       = aws_ecr_repository.frontend.repository_url
}

output "backend_ecr_url" {
  description = "ECR Repository URL for backend"
  value       = aws_ecr_repository.backend.repository_url
}

output "dynamodb_table_name" {
  description = "DynamoDB Table Name (Provisioned 5 RCU / 5 WCU)"
  value       = aws_dynamodb_table.library_stuff.name
}

output "s3_backup_bucket" {
  description = "S3 Bucket Name for Backups"
  value       = aws_s3_bucket.backups.id
}

output "lambda_function_name" {
  description = "Nightly Stats Lambda Function"
  value       = aws_lambda_function.nightly_stats.function_name
}
