variable "aws_region" {
  description = "AWS region for deployment"
  type        = "string"
  default     = "us-east-1"
}

variable "environment" {
  description = "Deployment environment name"
  type        = "string"
  default     = "production"
}

variable "instance_type" {
  description = "Free-tier EC2 instance type"
  type        = "string"
  default     = "t3.micro"
}
