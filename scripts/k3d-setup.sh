#!/usr/bin/env bash
# ==============================================================================
# The Library Stuff - Local k3d Cluster Setup Script (Bash / Linux / macOS)
# ==============================================================================
set -e

echo ">>> [1/5] Creating k3d cluster with port 80 and 443 mappings..."
k3d cluster create library-stuff \
  --port "80:80@loadbalancer" \
  --port "443:443@loadbalancer" \
  --servers 1

echo ">>> [2/5] Building local container images..."
docker build -t library-stuff-api:latest ./backend
docker build -t library-stuff-frontend:latest ./frontend

echo ">>> [3/5] Importing images into k3d cluster..."
k3d image import library-stuff-api:latest -c library-stuff
k3d image import library-stuff-frontend:latest -c library-stuff

echo ">>> [4/5] Deploying Kubernetes manifests..."
kubectl apply -f ./k8s/configmap-secret.yaml
kubectl apply -f ./k8s/backend-deployment.yaml
kubectl apply -f ./k8s/frontend-deployment.yaml
kubectl apply -f ./k8s/backend-hpa.yaml
kubectl apply -f ./k8s/traefik-ingress.yaml

echo ">>> [5/5] Waiting for rollouts..."
kubectl rollout status deployment/backend-deployment --timeout=90s
kubectl rollout status deployment/frontend-deployment --timeout=90s

echo ""
echo "=== Cluster successfully launched! ==="
echo "Frontend URL: http://localhost"
echo "API Ready:    http://localhost/readyz"
echo "Metrics:      http://localhost/metrics"
