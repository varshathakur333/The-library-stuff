# ==============================================================================
# The Library Stuff - Local k3d Cluster Setup Script (Windows PowerShell)
# ==============================================================================
# Prerequisites: Docker Desktop running, k3d installed (choco install k3d / winget install k3d)
# ==============================================================================

Write-Host ">>> [1/5] Creating k3d cluster with port 80 and 443 mappings..." -ForegroundColor Cyan
k3d cluster create library-stuff `
  --port "80:80@loadbalancer" `
  --port "443:443@loadbalancer" `
  --k3s-arg "--disable=traefik@server:0" `
  --servers 1

Write-Host ">>> [2/5] Building local container images..." -ForegroundColor Cyan
docker build -t library-stuff-api:latest ./backend
docker build -t library-stuff-frontend:latest ./frontend

Write-Host ">>> [3/5] Importing images into k3d cluster..." -ForegroundColor Cyan
k3d image import library-stuff-api:latest -c library-stuff
k3d image import library-stuff-frontend:latest -c library-stuff

Write-Host ">>> [4/5] Deploying Kubernetes manifests..." -ForegroundColor Cyan
kubectl apply -f ./k8s/configmap-secret.yaml
kubectl apply -f ./k8s/backend-deployment.yaml
kubectl apply -f ./k8s/frontend-deployment.yaml
kubectl apply -f ./k8s/backend-hpa.yaml
kubectl apply -f ./k8s/traefik-ingress.yaml

Write-Host ">>> [5/5] Waiting for rollouts to finish..." -ForegroundColor Cyan
kubectl rollout status deployment/backend-deployment --timeout=90s
kubectl rollout status deployment/frontend-deployment --timeout=90s

Write-Host "`n=== Cluster successfully launched! ===" -ForegroundColor Green
Write-Host "Frontend URL: http://localhost" -ForegroundColor Yellow
Write-Host "API Health:   http://localhost/api/readyz" -ForegroundColor Yellow
Write-Host "Metrics:      http://localhost/metrics" -ForegroundColor Yellow
Write-Host "`nTo observe HPA in another terminal, run: kubectl get hpa backend-hpa -w" -ForegroundColor Cyan
