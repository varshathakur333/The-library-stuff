# SYNOPSIS REPORT
## INT378 - Advancements In Cloud and DevOps
### Lovely Professional University, Phagwara, Punjab

---

**Topic:** The Library Stuff: Cloud-Native Reading Journal and Book-Tracking Platform  
**Architecture:** Self-Managed Kubernetes (k3s) on AWS Free Tier with Terraform, Jenkins CI/CD, and Prometheus/Grafana Observability  
**Submitted By:** Varsha Thakur (Registration No: 12325263 – Roll No: K202313)  
**Program:** B. Tech - Computer Science and Engineering  
**Submitted To:** Ms. Arshiya Pathania (UID: 29453), Assistant Professor, Lovely School of Computer Science and Engineering  

---

## 1. Executive Summary & Problem Statement

Phase 1 of **The Library Stuff** provided an in-browser prototype querying the Open Library REST API and persisting shelf status inside the browser’s `localStorage`. While functional for a single user, it suffered from:
1. **Zero Server-Side Persistence**: Notes and reading progress were lost upon cache clearing or device changes.
2. **Absence of Orchestration & Autoscaling**: No server-side workload existed to orchestrate or scale under fluctuating load.
3. **High Cloud Cost Risk**: Default enterprise architectures recommend AWS EKS, Application Load Balancers, and NAT Gateways—incurring ~$120+/month in hourly charges regardless of traffic.

This project delivers a **100% Free-Tier, production-grade cloud-native platform**:
- Introduces `library-stuff-api` (Node.js/Express) with JWT authentication, response caching for Open Library, and a cryptographic CPU-bound `/api/notes` endpoint for autoscaling demonstration.
- Deploys on a **self-managed single-node k3s cluster** on an EC2 `t3.micro` instance using **Traefik Ingress** and an **Elastic IP** (saving $100+/month vs EKS + ALB + NAT).
- Automates infrastructure via **Terraform** with local state management, ECR image retention policies, and S3 lifecycle rules.
- Implements an **8-stage Jenkins pipeline** and **Prometheus/Grafana** with custom cost-guardrail dashboards watching DynamoDB 5 RCU / 5 WCU ceilings.

---

## 2. System Architecture & Component Topology

```mermaid
flowchart TD
    subgraph Developer_CI_CD ["CI / CD Automation Layer"]
        Dev["Developer (Git Push)"] --> GH["GitHub Repository"]
        GH -->|Webhook| Jnk["Jenkins Pipeline (8 Stages)"]
        Jnk -->|Build & Push| ECR["Amazon ECR (3-Tag Retention)"]
        Jnk -->|Rolling Deploy| K3S["k3s Cluster on EC2 t3.micro"]
    end

    subgraph AWS_Free_Tier ["AWS Account Boundary (Zero Ongoing Cost)"]
        EIP["Elastic IP"] --> Traefik["Traefik Ingress Controller"]

        subgraph K3s_Pod_Network ["k3s Kubernetes Pods"]
            Traefik -->|/| FrontPod["Frontend Pods (Port 8080)<br/>nginx-unprivileged:1.27-alpine"]
            Traefik -->|/api| BackPod["Backend Pods (Port 5000)<br/>Node.js / Express API"]
            HPA["Horizontal Pod Autoscaler<br/>2-6 Replicas @ 70% CPU"] -.-> BackPod
            Prom["Prometheus + Grafana<br/>kube-prometheus-stack"] -->|Scrapes /metrics| BackPod
        end

        subgraph Managed_Free_Services ["AWS Managed Services"]
            BackPod -->|Provisioned 5 RCU / 5 WCU| DDB["Amazon DynamoDB<br/>TheLibraryStuff"]
            BackPod -->|30-Day Expiry| S3["Amazon S3 Backups"]
            EB["EventBridge Nightly Rule"] --> Lambda["AWS Lambda<br/>Streak Recomputation"]
            CW["CloudWatch Billing Alarm<br/>Threshold: $5.00 USD"]
        end
    end

    subgraph External ["External Clients & Dependencies"]
        UserBrowser["User Browser"] --> EIP
        BackPod -->|Cached REST Calls| OpenLib["Open Library API"]
    end
```

---

## 3. CI/CD Deployment & Observability Sequence

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Developer
    participant GH as GitHub
    participant Jnk as Jenkins
    participant ECR as Amazon ECR
    participant K8s as k3s API
    participant Pods as Backend Pods
    participant Prom as Prometheus
    participant Graf as Grafana

    Dev->>GH: git push (feature -> main)
    GH->>Jnk: Webhook POST /jenkins/build
    Note over Jnk: Stages: Checkout, Install, Test
    Jnk->>ECR: Stage 4 & 5: Build & Push Image (:BUILD_NUMBER)
    ECR-->>Jnk: Image URI + Digest
    Jnk->>K8s: Stage 6: kubectl apply / rollout restart
    K8s->>Pods: Rolling update (pull image, spin up pods)
    Pods-->>K8s: Readiness probe OK (/readyz)
    K8s-->>Jnk: Deployment status: SUCCESS
    Jnk->>Jnk: Stage 7 & 8: Smoke Test & Record Metadata
    Prom->>Pods: Scrape /metrics (every 15s)
    Graf->>Prom: Query Pod CPU, Requests, & Cache Hits
    Note over Graf: Alert fires if Pod CPU > 70% or DynamoDB > 80% ceiling
```

---

## 4. Core Domain Model (UML Class Diagram)

```mermaid
classDiagram
    class User {
        +String userId
        +String email
        +String passwordHash
        +String name
        +Number readingGoal
        +DateTime createdAt
    }

    class ShelfEntry {
        +String shelfEntryId
        +String bookId
        +String title
        +String author
        +String status
        +Number progressPages
        +Number totalPages
        +DateTime startedAt
        +DateTime finishedAt
    }

    class Note {
        +String noteId
        +String shelfEntryId
        +String type
        +String content
        +Number pageNumber
        +DateTime createdAt
    }

    class BookCache {
        +String openLibraryId
        +String title
        +String author
        +String coverUrl
        +DateTime ttlExpiresAt
    }

    class ServiceMetric {
        +String metricName
        +Number reqPerSec
        +Number errorRate
        +Number cpuUtil
    }

    User "1" --> "*" ShelfEntry : owns
    ShelfEntry "1" --> "*" Note : has
    ShelfEntry "*" --> "1" BookCache : references
```

---

## 5. End-to-End User Flow

```mermaid
flowchart TD
    Start([Start]) --> Home[Home Dashboard: Shelves Want / Reading / Read]
    Home --> Search[Search via Open Library Proxy]
    Search --> BookDetails[View Book Details & Page Count]
    BookDetails --> AuthCheck{User Logged In?}

    AuthCheck -- No --> AuthModal[Login / Register Modal]
    AuthModal --> AddShelf
    AuthCheck -- Yes --> AddShelf[Add Book to Shelf / Update Progress]

    AddShelf --> AddNote[Add Page-Referenced Note / Reflection]
    AddNote --> CPUWork["Background Hashing (PBKDF2 Benchmark)"]
    CPUWork --> ShelvesView[View Updated Shelf & Metrics]
    ShelvesView --> Logout([Logout / Finish Session])
```

---

## 6. Horizontal Pod Autoscaler (HPA) Feedback & Load Curve

```mermaid
flowchart LR
    Traffic["k6 Traffic Injector<br/>5 -> 35 VUs"] -->|Requests to /api/notes| Backend["Backend Service"]
    Backend -->|Cryptographic CPU Work| Pods["Backend Pods"]
    Pods -->|CPU Utilization > 70%| Metrics["Metrics Server"]
    Metrics -->|Scale Trigger| HPA["HPA Controller"]
    HPA -->|Scale Up| ScaleOut["Scale Replicas: 2 -> 4 -> 6"]
    ScaleOut --> Pods
    Traffic -.->|Traffic Cooldown| HPA
    HPA -.->|Scale In after 60s| ScaleIn["Scale Down: 6 -> 2"]
```

### Observed Load Test Profile
- **Baseline**: 2 Replicas @ 15% average CPU.
- **Ramp-Up (1-3 min)**: 20-35 Virtual Users injecting requests into `/api/notes` (15,000 PBKDF2 iterations).
- **Peak (3-6 min)**: Average CPU reaches **82%**; HPA triggers expansion to **6 replicas**.
- **Stabilization & Cooldown (7-10 min)**: Synthetic load halts; CPU drops to < 20%; controller scales back to **2 replicas**.

---

## 7. AWS Free-Tier Guardrail & Cost-Optimization Matrix

| Component | Industry Default Cost | Free-Tier Alternative in Project | Savings / Guardrail Mechanism |
| :--- | :--- | :--- | :--- |
| **Kubernetes Engine** | AWS EKS ($73.00/mo) | **Self-Managed k3s on EC2 `t3.micro`** | **$0.00** (750 free hrs/mo on 12-month tier) |
| **Ingress Load Balancer**| AWS ALB ($22.50/mo + data) | **Traefik Ingress + Elastic IP** | **$0.00** (Free while bound to running EC2) |
| **Network Gateway** | AWS NAT Gateway ($32.40/mo) | **Single Public Subnet + Direct SG** | **$0.00** (Eliminates NAT charge completely) |
| **Image Registry** | ECR storage ($0.10/GB) | **ECR with 3-Tag Lifecycle Policy** | **$0.00** (Capped under 500 MB free allowance) |
| **NoSQL Database** | DynamoDB On-Demand ($1.25/M) | **Provisioned 5 RCU / 5 WCU Mode** | **$0.00** (Always-Free limit is 25 RCU / 25 WCU) |
| **Backup Storage** | S3 Standard Storage | **S3 with 30-Day Lifecycle Rule** | **$0.00** (Automatically purges old backups) |
| **Billing Guardrail** | Manual Console Check | **CloudWatch Alarm ($5.00 USD)** | Alerts immediately if charges accrue |

---

## 8. Verification & Local Testing Commands

### Instant Docker Compose Test:
```bash
docker compose up -d --build
# Access App:       http://localhost
# Backend API:      http://localhost:5000/readyz
# Prometheus UI:    http://localhost:9090
# Grafana UI:       http://localhost:3001 (admin/admin)
```

### Local k3d Cluster Execution:
```bash
# Windows
powershell -ExecutionPolicy Bypass -File scripts/k3d-setup.ps1

# Linux / macOS
chmod +x scripts/k3d-setup.sh && ./scripts/k3d-setup.sh
```

---

## 9. Conclusion
By decoupling architecture from expensive managed services and adopting a disciplined free-tier guardrail approach, **The Library Stuff** demonstrates that enterprise-level DevOps practices (IaC, GitOps, dynamic autoscaling, and real-time observability) can be successfully engineered within a zero-dollar cloud budget.
