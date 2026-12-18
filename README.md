# EduFlow

Academic & gamified e-learning platform built with Spring Boot (Java 21) and React + TypeScript.

## Features
- Multi-tenant JWT auth & 5-role RBAC
- Curricula, courses, prerequisites & interactive Skill Tree
- Real-time Chapter Boss & Final Boss combat with 2-miss Heal Potion & 20-question pools
- Proctored exams, risk radar & double-blind grading
- Virtual classrooms (Jitsi), media uploads (SeaweedFS S3), PDF+QR certificates & reward shop
- Dual UI skins (Game / Classic) with EN/FR support

## Stack & Versions
- **App**: `v1.0.0`
- **Backend**: Java 21, Spring Boot 4.2, PostgreSQL 16, Redis 7, SeaweedFS S3
- **Frontend**: React 18, TypeScript, Vite 6, Tailwind CSS, Framer Motion

## Quick Start
```bash
cp .env.example .env
docker compose -f compose.dev.yml up -d
```

**Backend**
```bash
cd backend
./mvnw spring-boot:run
```

**Frontend**
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.
