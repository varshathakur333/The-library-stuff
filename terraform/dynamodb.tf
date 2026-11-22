# --- DynamoDB Table with Provisioned Capacity (Free-Tier Guardrail) ---
# Always-Free Tier includes 25 GB storage + 25 RCU + 25 WCU.
# We fix capacity at 5 RCU / 5 WCU to ensure zero unexpected burst billing.
resource "aws_dynamodb_table" "library_stuff" {
  name           = "TheLibraryStuff"
  billing_mode   = "PROVISIONED"
  read_capacity  = 5
  write_capacity = 5
  hash_key       = "PK"
  range_key      = "SK"

  attribute {
    name = "PK"
    type = "S"
  }

  attribute {
    name = "SK"
    type = "S"
  }

  ttl {
    attribute_name = "ttlExpiresAt"
    enabled        = true
  }

  tags = {
    Name        = "TheLibraryStuff"
    CostControl = "Provisioned-5RCU-5WCU"
  }
}
