# EduFlow — Enterprise Academic & Game-Style E-Learning Platform

**EduFlow** combines 100% strict academic compliance (diploma curricula, compound prerequisites, proctored high-stakes exams for 8,000 simultaneous candidates, audited grading, cryptographically verifiable certificates) with an optional, instructor-controlled **Game-Style UI** and event-driven gamification layer.

## Repository Structure

```text
.
├── backend/                 # Spring Boot 4.2 (Java 21) modular monolith (/api/v1/**)
│   ├── src/main/java/com/eduflow/
│   │   ├── auth/            # JWT + refresh, multi-tenant isolation, 5-role RBAC
│   │   ├── curriculum/      # Module A: Curriculum > Semester > Course > Module > Lesson + Prerequisites
│   │   ├── content/         # Module B: Rich editor, tus upload, HLS, SeaweedFS S3, watermarked docs
│   │   ├── exam/            # Module C: Question bank, server timer, Redis write-buffer, batch flush
│   │   ├── proctoring/      # Module C: Proctor room, Risk Radar, similarity & timing indicators
│   │   ├── grading/         # Module C: Auto/manual/double-blind grading, jury, audited rectifications
│   │   ├── classroom/       # Module D: Jitsi, Excalidraw whiteboard, Boss Raid polls, forums
│   │   ├── billing/         # Module E: Courses, chests, season pass, coupons, invoices
│   │   ├── certificate/     # Module E: HMAC-SHA256 signed PDF+QR verifiable certificates
│   │   ├── gamification/    # Decoupled Spring Event game layer (per-course opt-in)
│   │   └── common/          # Shared OpenAPI, RFC 7807 ProblemDetail, CORS, auditing, base entities
│   └── src/main/resources/db/migration/
├── frontend/                # React 18 + TypeScript + Vite + Tailwind + Framer Motion + i18next (EN/FR)
├── infra/                   # Dockerfiles, Nginx, Traefik, SeaweedFS S3, Prometheus/Grafana, backup scripts, k6
├── .github/workflows/       # CI/CD pipelines
├── compose.dev.yml          # Lightweight localhost stack (PostgreSQL + Redis AOF + SeaweedFS) + optional profiles
├── compose.prod.yml         # Production stack (Traefik HTTPS, stateless replicas, PgBouncer, nightly S3 backups)
└── .env.example             # Externalized configuration template
```

## Quick Start on `localhost` (Phase 0)

### Prerequisites
- **Java 21** (e.g., Eclipse Temurin 21)
- **Node.js 20+** and `npm`
- **Docker** with Docker Compose v2

### 1. Configure environment
```bash
cp .env.example .env
```

### 2. Start core infrastructure (PostgreSQL 16 + Redis 7 AOF + SeaweedFS S3)
```bash
docker compose -f compose.dev.yml up -d
```

Optional profiles (only when needed):
```bash
docker compose -f compose.dev.yml --profile monitoring up -d   # Prometheus + Grafana
docker compose -f compose.dev.yml --profile sso up -d          # Keycloak
docker compose -f compose.dev.yml --profile code-runner up -d  # Judge0
```

### 3. Start the Spring Boot 4.2 backend
```bash
cd backend
./mvnw spring-boot:run        # macOS / Linux
.\mvnw.cmd spring-boot:run    # Windows PowerShell / CMD
```
Verify:
- Health: `http://localhost:8080/actuator/health`
- API Ping: `http://localhost:8080/api/v1/system/ping`
- Swagger UI: `http://localhost:8080/swagger-ui.html`

### 4. Start the React frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` — English (`en`) is active by default with a 1-click **EN / FR** switcher and **Game UI / Academic Focus** mode toggle in the top navbar.
