# --- Amazon ECR Repositories ---
resource "aws_ecr_repository" "frontend" {
  name                 = "library-stuff-frontend"
  image_tag_mutability = "MUTABLE"

  image_scanning_configuration {
    scan_on_push = true
  }

  tags = {
    Name = "library-stuff-frontend-repo"
  }
}

resource "aws_ecr_repository" "backend" {
  name                 = "library-stuff-backend"
  image_tag_mutability = "MUTABLE"

  image_scanning_configuration {
    scan_on_push = true
  }

  tags = {
    Name = "library-stuff-backend-repo"
  }
}

# --- Free-Tier Guardrail: Keep only 3 most recent images to stay under 500 MB ---
resource "aws_ecr_lifecycle_policy" "frontend_policy" {
  repository = aws_ecr_repository.frontend.name

  policy = jsonencode({
    rules = [
      {
        rulePriority = 1
        description  = "Free-Tier Guardrail: Retain only 3 most recent image tags"
        selection = {
          tagStatus   = "any"
          countType   = "imageCountMoreThan"
          countNumber = 3
        }
        action = {
          type = "expire"
        }
      }
    ]
  })
}

resource "aws_ecr_lifecycle_policy" "backend_policy" {
  repository = aws_ecr_repository.backend.name

  policy = jsonencode({
    rules = [
      {
        rulePriority = 1
        description  = "Free-Tier Guardrail: Retain only 3 most recent image tags"
        selection = {
          tagStatus   = "any"
          countType   = "imageCountMoreThan"
          countNumber = 3
        }
        action = {
          type = "expire"
        }
      }
    ]
  })
}
