# The Library Stuff 📚
**Cloud-Native Reading Journal & Book-Tracking Platform**
*Self-Managed Kubernetes (k3s) on AWS Free Tier with Terraform, Jenkins CI/CD, and Prometheus/Grafana Observability*

---

## 🏛 Architecture Overview

- **Frontend**: React + Vite Single Page Application served via a pinned non-root image (`nginxinc/nginx-unprivileged:1.27-alpine`) on port `8080`.
- **Backend (`library-stuff-api`)**: Node.js/Express service exposing JWT authentication, book shelf tracking, Open Library proxy with LRU response caching, and a CPU-intensive `/api/notes` endpoint to measure Kubernetes Horizontal Pod Autoscaling (HPA).
- **Storage Abstraction**: Configurable via `STORAGE=memory|dynamodb` (default: `memory` for local zero-dependency testing, `dynamodb` with provisioned 5 RCU / 5 WCU for production AWS).
- **Orchestration**: Kubernetes manifests (Deployments, Services, ConfigMap, Secret, Ingress, HPA, and ServiceMonitor) tested locally on `k3d` and deployed on self-managed `k3s` on an AWS `t3.micro` instance.
- **CI/CD**: Multi-stage Jenkins pipeline (`Checkout`, `Install`, `Test`, `Build`, `Push`, `Deploy`, `Smoke Test`, `Record`).
- **Observability & Cost Guardrails**: Prometheus `/metrics` scraping, Grafana dashboards, and alerts monitoring both pod CPU (> 70% HPA target) and DynamoDB consumed capacity (< 80% of free ceiling).

---

## 📁 Repository Structure

```text
.
├── backend/                  # Node.js Express API & storage engine
│   ├── src/
│   │   ├── routes/           # auth.js, shelf.js, notes.js (CPU work), proxy.js
│   │   ├── storage/          # memoryStorage.js & dynamoStorage.js
│   │   ├── metrics.js        # prom-client Prometheus metrics
│   │   └── index.js          # Express app & probes (/healthz, /readyz)
│   ├── tests/                # Automated API & workflow tests
│   └── Dockerfile            # Multi-stage Node.js container
├── frontend/                 # React 18 + Vite Web Client
│   ├── src/                  # App.jsx, index.css, main.jsx
│   ├── nginx.conf            # Unprivileged nginx config on port 8080
│   └── Dockerfile            # Pinned nginxinc/nginx-unprivileged:1.27-alpine
├── k8s/                      # Kubernetes manifests
│   ├── configmap-secret.yaml # ConfigMap & JWT Secret
│   ├── backend-deployment.yaml # Deployment + Service (port 5000)
│   ├── frontend-deployment.yaml# Deployment + Service (port 8080)
│   ├── backend-hpa.yaml      # HPA (2 to 6 replicas @ 70% CPU target)
│   ├── traefik-ingress.yaml  # Traefik routing rules (/api and /)
│   └── service-monitor.yaml  # ServiceMonitor for Prometheus Operator
├── terraform/                # AWS Free Tier Infrastructure as Code
│   ├── main.tf               # Local state, VPC, Subnet, SG, EC2 (t3.micro)
│   ├── eip.tf                # Elastic IP attached to EC2 instance
│   ├── ecr.tf                # Repositories + 3-tag lifecycle policy
│   ├── dynamodb.tf           # Provisioned 5 RCU / 5 WCU table
│   ├── s3.tf                 # Backup bucket with 30-day expiration
│   ├── lambda.tf             # Nightly stats job + EventBridge schedule
│   ├── cloudwatch.tf         # Free-tier billing alarm ($5 USD threshold)
│   ├── iam.tf                # Least-privilege IAM roles & profiles
│   ├── variables.tf          # Input variables
│   └── outputs.tf            # Deployment outputs
├── ci-cd/                    # Continuous Integration & Delivery
│   ├── Jenkinsfile           # 8-stage pipeline
│   └── docker-compose.jenkins.yml
├── load-testing/             # HPA Load Injection
│   └── k6-load-test.js       # k6 script triggering CPU load on /api/notes
├── scripts/                  # Automation scripts
│   ├── k3d-setup.ps1         # Windows setup script
│   └── k3d-setup.sh          # Linux/macOS setup script
└── README.md
```

---

## 🚀 Part 1: Run Locally on k3d (Exact Commands in Order)

### Step 1: Prerequisites
Ensure you have installed:
1. [Docker Desktop](https://www.docker.com/) (running)
2. [kubectl](https://kubernetes.io/docs/tasks/tools/)
3. [k3d](https://k3d.io/) (`winget install k3d` or `choco install k3d` or `curl -s https://raw.githubusercontent.com/k3d-io/k3d/main/install.sh | bash`)

---

### Step 2: Create Local k3d Cluster
Run in your terminal (PowerShell or Bash):

```bash
k3d cluster create library-stuff \
  --port "80:80@loadbalancer" \
  --port "443:443@loadbalancer" \
  --servers 1
```

Verify your cluster is active:
```bash
kubectl get nodes
```

---

### Step 3: Build Container Images Locally
Build both frontend and backend images:

```bash
# Build Backend
docker build -t library-stuff-api:latest ./backend

# Build Frontend (using pinned nginxinc/nginx-unprivileged:1.27-alpine on port 8080)
docker build -t library-stuff-frontend:latest ./frontend
```

---

### Step 4: Import Images into the k3d Cluster
Avoid needing an external registry locally by importing the images directly into k3d:

```bash
k3d image import library-stuff-api:latest -c library-stuff
k3d image import library-stuff-frontend:latest -c library-stuff
```

---

### Step 5: Deploy Kubernetes Manifests
Apply all configurations in order:

```bash
# 1. Configuration & Secrets
kubectl apply -f k8s/configmap-secret.yaml

# 2. Deployments and Services
kubectl apply -f k8s/backend-deployment.yaml
kubectl apply -f k8s/frontend-deployment.yaml

# 3. Horizontal Pod Autoscaler (2-6 replicas, 70% CPU)
kubectl apply -f k8s/backend-hpa.yaml

# 4. Ingress (Routes / to frontend:8080 and /api to backend:5000)
kubectl apply -f k8s/traefik-ingress.yaml
```

---

### Step 6: Verify Deployments
Wait for all pods to become ready:

```bash
kubectl rollout status deployment/backend-deployment
kubectl rollout status deployment/frontend-deployment
kubectl get pods -o wide
kubectl get svc
kubectl get ingress
```

Open your browser and navigate to:
- **Frontend App**: [http://localhost](http://localhost)
- **API Readiness Check**: [http://localhost/readyz](http://localhost/readyz)
- **Prometheus Metrics Endpoint**: [http://localhost/metrics](http://localhost/metrics)

---

### Step 7: Demonstrate HPA Autoscaling with k6 Load Injection

1. Open a dedicated terminal to watch HPA autoscaling in real time:
   ```bash
   kubectl get hpa backend-hpa -w
   ```

2. In a second terminal, install and run [k6](https://k6.io/):
   ```bash
   # Run the traffic injection script targeting /api/notes
   k6 run load-testing/k6-load-test.js
   ```

3. **Observed Behavior**:
   - As synthetic requests hit `/api/notes`, the PBKDF2 hashing routines consume CPU cycles.
   - Pod CPU utilization crosses the **70% threshold**.
   - HPA triggers scale-out: `REPLICAS` increases from **2 → 4 → 6**.
   - Once the load test finishes, the stabilization window triggers scale-in back to **2 replicas**.

---

## ☁️ Part 2: Deploy to AWS Free Tier with Terraform

### Step 1: Configure AWS CLI & Review Free-Tier Variables
Ensure your AWS credentials are configured:
```bash
aws configure
```

Verify `terraform/variables.tf` (defaults to `us-east-1` and `t3.micro`).

### Step 2: Initialize & Apply Terraform
```bash
cd terraform

# Initialize with local state backend (terraform.tfstate)
terraform init

# Validate configuration
terraform validate

# Review plan
terraform plan

# Provision AWS resources
terraform apply -auto-approve
```

### Step 3: Resources Provisioned
| Resource | Purpose | Free Tier Guardrail |
| :--- | :--- | :--- |
| **VPC & Public Subnet** | Compute networking | Single public subnet, **zero NAT Gateway fees** |
| **EC2 `t3.micro`** | Hosts self-managed k3s | 750 hrs/month (12 months free tier) |
| **Elastic IP** | Static public IP | Bound to running instance, released upon termination |
| **Amazon ECR** | Container registry | Lifecycle policy retains only **3 most recent image tags** (< 500 MB limit) |
| **Amazon DynamoDB** | Persistent storage | **Provisioned 5 RCU / 5 WCU** (Always-Free limit is 25/25) |
| **Amazon S3** | Note backups & exports | **30-day lifecycle expiration rule** (< 5 GB limit) |
| **AWS Lambda** | Nightly stats calculation | EventBridge `cron(0 0 * * ? *)`, 1M free calls/month |
| **CloudWatch Alarm** | Billing safety net | Triggers alert if estimated charges exceed **$5 USD** |

---

## 🔄 Part 3: CI/CD Pipeline (Jenkins)

The pipeline is defined in `ci-cd/Jenkinsfile` and executes 8 automated stages:

1. **Checkout**: Clones the Git repository.
2. **Install**: Installs npm dependencies for frontend and backend.
3. **Test**: Executes automated Node.js unit tests (`backend/tests/api.test.js`).
4. **Build**: Builds multi-stage Docker images with versioned tags.
5. **Push**: Pushes versioned and `latest` tags to Amazon ECR.
6. **Deploy**: Applies Kubernetes manifests and monitors rollout status.
7. **Smoke Test**: Launches a temporary curl container verifying the in-cluster `/readyz` endpoint.
8. **Record**: Logs the build number, image tag, commit SHA, and deployment timestamp.

To start Jenkins locally:
```bash
docker compose -f ci-cd/docker-compose.jenkins.yml up -d
```
Access Jenkins at [http://localhost:8080](http://localhost:8080).

---

## 📊 Part 4: Prometheus & Grafana Monitoring

Deploy the Prometheus Operator and import the custom dashboard:

```bash
# Add prometheus-community helm repo
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update

# Install kube-prometheus-stack with free-tier resource limits
helm install prometheus-stack prometheus-community/kube-prometheus-stack \
  -f monitoring/prometheus/values.yaml

# Apply the ServiceMonitor and Alert Rules
kubectl apply -f k8s/service-monitor.yaml
kubectl apply -f monitoring/alerts/rules.yaml
```

Port-forward Grafana:
```bash
kubectl port-forward svc/prometheus-stack-grafana 3001:80
```
- Open [http://localhost:3001](http://localhost:3001) (User: `admin`, Password: `admin`).
- Import `monitoring/grafana/dashboards/dynamodb-guardrail.json` to monitor:
  - DynamoDB consumed capacity vs 5 RCU / 5 WCU ceiling.
  - Backend CPU utilization against the 70% HPA target.
  - Active replica counts.
  - Open Library proxy cache hit ratio.

---

## 🧹 Cleanup Commands

### Tear down local k3d cluster:
```bash
k3d cluster delete library-stuff
```

### Destroy AWS Terraform resources:
```bash
cd terraform
terraform destroy -auto-approve
```
