# --- S3 Bucket for Reading Notes Exports & Backups ---
resource "random_id" "bucket_suffix" {
  byte_length = 4
}

resource "aws_s3_bucket" "backups" {
  bucket        = "library-stuff-backups-${random_id.bucket_suffix.hex}"
  force_destroy = true

  tags = {
    Name = "library-stuff-backups"
  }
}

# --- Free-Tier Guardrail: 30-day lifecycle expiration rule ---
resource "aws_s3_bucket_lifecycle_configuration" "backup_lifecycle" {
  bucket = aws_s3_bucket.backups.id

  rule {
    filter {}
    id     = "expire-old-backups-30d"
    status = "Enabled"

    expiration {
      days = 30
    }
  }
}
