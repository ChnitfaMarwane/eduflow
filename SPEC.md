# Project Specification: EduFlow (Game-Style E-Learning Platform)

You are acting as a Senior Full-Stack & DevOps Architect building **EduFlow**, an enterprise-grade, production-deployable e-learning platform combining official academic education (diploma curricula, proctored high-stakes exams, verifiable certificates) and paid continuing education.

## 1. Core Design Philosophy (CRITICAL)
- **100% Academic Compliance Under the Hood + 100% Game-Style UI on Top:**
  - The core domain model, business rules, security, grading integrity, and exam engine MUST strictly obey every official academic requirement.
  - The frontend delivers an immersive, modern **Game-Style UI** (campaign maps, skill trees, XP bars, avatars, leagues, quests, micro-animations), built purely with web technologies (NO 3D game engines like Unity).
  - **Instructor Freedom:** Every course has a `gamificationConfig` toggle allowing the instructor to run it in **Simple Academic Mode** or enable individual game mechanics (XP, leagues, daily quests, badges, ambush questions).
  - **Dual-Skin Frontend System (`GAME` vs. `CLASSIC`):**
    - **Settings-Based Skin Switch (NO Navbar Academic Toggle):** Users toggle **"Game UI Style"** (`ON` = Adventure Game Skin `GAME`, `OFF` = Clean Modern LMS Skin `CLASSIC`) inside the **Settings** tab (persisted in `localStorage` and synced to the Player Profile in Phase 3). The top navbar keeps only the 1-click `EN / FR` language switcher (never an Academic/Game mode toggle).
    - **CRITICAL RULE:** Turning **Game UI Style OFF** (`CLASSIC` skin) ONLY changes the visual styling via `data-ui-skin="classic"` CSS theme variables (`#F5F7FA` light canvas, `#FFFFFF` flat cards with `1px solid #E2E8F0` borders, `#0056D2` deep academic blue flat buttons, `Inter` typography, classic left sidebar). It MUST NEVER hide, disable, or remove rewards, XP, ranks, quests, or leaderboards.
    - **Adventure Game Skin (`GAME`):** Vibrant, tactile, illustrated game interface pairing playful display typography (`Fredoka`) with clean body typography (`Nunito`), chunky 3D pressable bevel buttons (`border-b-4` + press animation), persistent **Player HUD** (avatar, Level Shield, animated XP bar, Rank Crest, bouncing Daily Chest), adventure world course banners, illustrated React Flow World Map, and framed lesson scrolls with XP reward pills and confetti micro-animations.
    - **Parting-Clouds Login Portal (`/login`):** Layered stylized SVG clouds part outward via Framer Motion to reveal a minimal login card (Email, Password, chunky Login button, corner `EN / FR` toggle) plus an **"I'm a Professor"** / **"I'm a Student"** portal switch that sweeps the clouds across the screen to transition crests and accents.
    - **Official Exam Focus Mode:** Official proctored exams ALWAYS switch automatically to a distraction-free **Fullscreen Focus Mode**.
- **Language & Localization Rules:**
  - **Codebase, DB schemas, API routes, comments, and technical docs:** English.
  - **Platform UI Language (`i18next`):** **English (`en`) by default**, with a **1-click instant language switcher (`EN / FR`)** always accessible in the top navbar (persisted in `localStorage` and user preferences). **NO Arabic and NO RTL layout.** Never hardcode visible UI strings—put all labels, notifications, and game terms in `en.json` and `fr.json`.
  - **Course Content Language (Instructor-Controlled):** Completely independent from the UI language. Each `Course` has a `language` field chosen by the instructor when creating/editing the course (e.g., English, French, etc.). Instructors write lessons, quizzes, key takeaways, and exams in whatever language they choose (full UTF-8 support across DB, API, and PDF generation).
  - **Configurable Formats:** Date and grade formats adapt cleanly to the selected UI locale (`en` / `fr`).

---

## 2. Architecture & Tech Stack
Design a **100% stateless backend** so it runs seamlessly on `localhost` during development and scales horizontally to handle **8,000 simultaneous exam candidates** in production.

### Backend
- **Java 21 + Spring Boot 4.2** (verify third-party starter compatibility; if any required library needs Spring Boot 3.5 LTS for full compatibility, align versions strictly and consistently across `pom.xml`).
- **API:** Versioned REST JSON (`/api/v1/**`), documented via OpenAPI 3 (`springdoc-openapi`), uniform RFC 7807 ProblemDetail error handling, pagination, filtering, sorting, and Redis-backed rate limiting (`Bucket4j`).
- **Security:** Stateless **OAuth2 / JWT** with refresh tokens, strict multi-tenant isolation by establishment (`establishment_id`), RBAC for 5 roles (`LEARNER`, `INSTRUCTOR`, `PEDAGOGICAL_MANAGER`, `PROCTOR`, `ADMIN`), plus optional **Keycloak SSO** Docker profile. Instructors can ONLY access data belonging to their own groups.
- **Persistence:** **PostgreSQL 15+** with Spring Data JPA / Hibernate + **Flyway** versioned SQL migrations (`V1__...`, `V2__...`) + MapStruct + Jakarta Bean Validation.
- **Real-Time & Caching:** **Redis** (with AOF persistence `appendonly yes`) for:
  1. High-throughput exam answer write-buffer (<200ms p95) flushed asynchronously in batches to PostgreSQL.
  2. Distributed locks, rate limits, and WebSocket Pub/Sub scaling across instances.
  3. Real-time Leaderboards / Leagues (`Sorted Sets`: `ZADD` / `ZREVRANGE`).
  4. Active learning time tracking heartbeats.
- **WebSockets (STOMP over WebSocket):** Authoritative exam timer sync, live proctoring alerts/announcements, virtual classroom live polls / Boss Raids, collaborative whiteboard sync, and live forum/chat notifications.
- **Object Storage (S3):** **SeaweedFS** (`chrislusf/seaweedfs`, NOT MinIO) via AWS SDK for Java v2 with short-lived presigned URLs for HLS video segments, protected watermarked documents, and PDF certificates.
- **Async Workers:** Spring `@Async` / Redis queues for auto-grading, similarity detection, weighted final grade calculation, FFmpeg HLS transcoding, PDF+QR certificate generation (`OpenHTMLtoPDF` + `ZXing`), and notifications.

### Frontend
- **React 18 + TypeScript + Vite + Tailwind CSS + Framer Motion** (smooth game micro-animations).
- **Key Libraries:**
  - `i18next` + `react-i18next` (`en` default + 1-click `fr` switch).
  - `React Flow` for the interactive **Skill Tree** visualizing compound prerequisites.
  - `Monaco Editor` for in-browser code questions.
  - `@excalidraw/excalidraw` for the collaborative virtual classroom whiteboard.
  - `Jitsi Meet IFrame API` (with self-hosted / external room config) for live video classes.
  - `IndexedDB` (`idb`) for the offline exam answer queue & PWA partial offline course reading.
  - `Vitest` (unit tests) + `Playwright` (E2E tests including a 90-second network drop exam test).

---

## 3. Core Functional Modules (Strict Academic Requirements)

### Module A — Catalog, Curriculum & Compound Prerequisites
- Versioned hierarchy (Draft / Published): `Curriculum > Semester > Course > Module > Lesson`, with instructor-selected `language` metadata per course.
- **Compound Prerequisite Engine:** Evaluates arbitrary boolean expression trees such as `A AND (B OR C)` based on activity completion, minimum score, or unlock dates, remaining consistent across curriculum versions. Visualized as an interactive **Skill Tree** on the frontend.
- Enrollments: Individual, bulk CSV import by group, or access code; quotas and waitlists.
- Lesson progress tracking: status, cumulative active time, exact video playback resume position.

### Module B — Content & Media
- Rich lesson editor (text, images, code blocks, KaTeX math formulas, embeds) with autosave and `3 key takeaways` authored by the instructor for recaps.
- Resumable chunked video upload (`tus` protocol), async multi-quality FFmpeg transcoding to **HLS**, presigned S3 URLs, chapters, subtitles, and timestamped annotations.
- Protected documents: online viewer with dynamic learner-name watermark and controlled download.

### Module C — High-Stakes Exams & Assessments (CRITICAL ENGINE)
- **Question Bank** (by topic & difficulty): Single/Multiple choice, True/False, Fill-in-the-blank, Matching, Free text, **Auto-graded Code** (Monaco Editor + optional Judge0 sandbox profile), File upload.
- Weighted random exam generation; shuffled question & option order per candidate.
- Exam subjects encrypted at rest until the official opening window.
- **Authoritative Server-Side Timer:** Never trusts browser clock; supports extra time accommodations for candidates with disabilities.
- **Resilient Auto-Save & Offline Recovery:** Saves answers every 10 seconds and on every change. During a network outage (tested for **90 seconds**), answers queue in `IndexedDB` locally while the server timer keeps running (no unfair time extension); upon reconnection, queued answers resync cleanly with zero data loss and single-attempt enforcement.
- **Secure Proctoring & Anti-Cheat Radar:** Fullscreen enforcement, tab-switch / focus-loss detection, copy-paste blocking, timestamped incident log. Live Proctor Room showing connected candidates, a visual **Risk Score Radar (Green / Amber / Red)** combining incidents + abnormal answer times + copy similarity (n-gram/cosine check), live announcements, and ability to grant extra time.
- **Grading & Governance:** Auto-grading for closed/code questions, assisted manual grading (rubrics, comments, double-blind grading with arbitration), configurable weighted final course grade formula, jury validation before publishing, and **strictly audited grade rectifications** (old value, new value, reason, author, timestamp).

### Module D — Virtual Classes & Collaboration
- Live class integration (Jitsi/WebRTC) with screen share, raise hand, breakout rooms, collaborative Excalidraw whiteboard, optional consented recording auto-published to the course, and automatic attendance sheet based on real connection time.
- **Boss Raid / Live Polls:** Instructor triggers real-time WebSocket mini-quizzes/polls during live class where the class collaboratively defeats a "Boss" HP bar.
- Course forums (threads, replies, upvotes, moderation, mentions, notifications), private messaging, and targeted announcements.

### Module E — Payments, Verifiable Certificates & Analytics
- Single course purchases, course packs ("Chests"), monthly/yearly subscriptions ("Season Pass"), coupon codes, invoices & receipts (mock/sandbox Stripe-ready payment adapter for localhost).
- **Cryptographically Signed Certificates:** Generated on completion as professional PDFs (localized in EN or FR) with unique non-sequential verification token (anti-enumeration), QR code, and **HMAC-SHA256 / Ed25519 signature** covering `(certificateNumber, learnerName, courseTitle, grade, issuedAt)`. Public verification page (`< 5s`) detects any database tampering as `INVALID` and displays `REVOKED` status if revoked.
- Role-based dashboards (learner, instructor, pedagogical manager, admin) + CSV/PDF grade transcript exports + complete activity audit log.

---

## 4. Decoupled Game Layer (Event-Driven via Spring Events)
Keep game tables completely separate from official academic tables. Core services publish domain events (`LessonCompletedEvent`, `QuizSubmittedEvent`, `ExamPassedEvent`, `ActiveMinuteRecordedEvent`), and async listeners in the `gamification` module process them ONLY if enabled for that course:
1. **Player Profile, XP, Ranks & Avatars (`LEARNER` Only):** Earned from lessons, quizzes, and quests; never alters official academic grades. Strictly isolated to `LEARNER` accounts — Professors (`INSTRUCTOR`), `ADMIN`, `PROCTOR`, and `PEDAGOGICAL_MANAGER` accounts have no XP bars, streaks, daily reward chests, or daily quests.
2. **Global & Local Course Leaderboards:** Managed in Redis Sorted Sets (`leaderboard:global` across all courses and `leaderboard:course:{courseId}` backed by PostgreSQL `course_xp` for per-course rankings, Bronze/Silver/Gold/Diamond tiers, strictly `LEARNER` accounts).
3. **Visible Streak Counter + 7-Day Rolling Daily Login Reward + 1-Hour Active Learning Bonus:**
   - Visible consecutive login **Streak** (flame icon + day count) in the top HUD and Profile (`LEARNER` only).
   - **7-Day Rolling Daily Login Reward Cycle (`cycleDay: 1..7`)** anchored to the learner's own start date (NOT calendar Monday–Sunday) with escalating rewards from Day 1 (`+25 XP`) up to Day 7 **Mega Chest** (`+250 XP` + badge), resetting both streak and `cycleDay` to Day 1 if a day is missed. Once claimed today, the top HUD daily reward button is immediately hidden until the next day.
   - Bonus reward unlocked after **60 minutes of verified active learning** in a day. Tracked via a lightweight 60-second frontend heartbeat (`LEARNER` only) that ONLY fires when `document.visibilityState === 'visible'` AND real user interaction occurred recently (preventing idle-tab farming), accumulated in Redis.
4. **General Platform-Wide Daily Quests:** A `@Scheduled` daily job (plus lazy generation) generates 3 optional platform-wide learning quests not tied to any single hardcoded course (e.g., *"Finish 2 lessons in any course"*, *"Defeat 1 Chapter Boss"*, *"Answer 5 practice questions"*), progressing from matching actions in any enrolled course.
5. **Prompt Recap (Quick Recap / Rappel Éclair):** On login or opening a course, show a quick 30-second spaced-repetition card displaying the 3 key takeaways of the last completed lesson (in the course's authored language) + 1 flash recall question for bonus XP.
6. **Random Hard Ambush Question (Critical Hit / Coup Critique):** Randomly triggered (e.g., 15% chance) **STRICTLY in practice quizzes, revision dungeons, and Boss Raids** for bonus XP multipliers — **NEVER inside official graded exams** to preserve exam fairness.
7. **Adaptive Remediation Quests:** When a learner fails a quiz topic, recommend a targeted remediation mini-quest linking directly to the exact video timestamp explaining that concept.
8. **Chapter Boss & Fast-Track Progression Engine (Learning Mode — Strictly Separate from Official Proctored Exams):**
   - Each `Module` (Chapter) in a course includes stepping-stone learning `Lessons` plus a **Chapter Boss Challenge** (practice mini-exam over that chapter's topics), and each `Course` concludes with a **Final Course Boss** spanning all chapters.
   - **Direct Challenge & Fast-Track Rule:** Chapter 1 starts unlocked. Inside any unlocked chapter, learners may either complete lessons sequentially OR challenge the **Chapter Boss immediately** (`GAME`: *"Challenge Boss Now (Skip Ahead)"*; `CLASSIC`: *"Module Mastery Check (Test Out)"*).
   - **On Boss Victory (score ≥ 70%):** (1) Mark the Chapter Boss defeated, (2) auto-complete all remaining uncompleted lessons in that chapter tagged `COMPLETED_BY_BOSS_SKIP` so analytics stay accurate, (3) unlock Chapter N+1 (Chapter N+1 stays strictly locked until Boss N is defeated), and (4) unlock the **Final Course Boss** once all Chapter Bosses are defeated.
   - **Instructor Freedom:** When a course's `gamificationConfig.enabled` is `false`, Chapter Mastery Checks and fast-track unlocks continue to function cleanly with zero XP/game rewards awarded.

---

## 5. Localhost-First & Production-Ready DevOps Infrastructure
Structure the repository so it runs effortlessly on a single developer machine (`localhost`) AND deploys cleanly to a real Linux server / VPS:
- **Monorepo structure:**
  - `/backend` (Spring Boot modular monolith organized by domain packages: `auth`, `curriculum`, `content`, `exam`, `proctoring`, `grading`, `classroom`, `billing`, `certificate`, `gamification`, `common`)
  - `/frontend` (React 18 + TS + Vite)
  - `/infra` (Dockerfiles, Traefik config, Prometheus/Grafana provisioned dashboards, `k6` load test scripts, backup scripts)
  - `/.github/workflows` (CI/CD: lint, unit/integration tests with Testcontainers, Playwright E2E, Docker multi-stage build)
- **Docker Compose Setup:**
  - `compose.dev.yml` (Default for `localhost`): Lightweight core services ONLY (`postgres`, `redis`, `seaweedfs`) so a standard laptop stays fast.
  - Optional Docker Compose **profiles** (`--profile monitoring` for Prometheus + Grafana, `--profile sso` for Keycloak, `--profile code-runner` for Judge0) so heavy services are started only when needed.
  - `compose.prod.yml`: Full production stack with **Traefik** (automatic Let's Encrypt HTTPS, only ports 80/443 exposed), Nginx-served frontend, stateless Spring Boot replicas, PgBouncer, nightly encrypted `pg_dump` backup cron to S3.
- **Configuration:** Strictly externalized via `.env.example` + Spring profiles (`dev`, `staging`, `prod`). Zero hardcoded secrets.
- **Load & Resilience Proof:** Include a `k6` script simulating concurrent exam answer submissions and a Playwright E2E test simulating a 90-second network cut during an exam.

---

## 6. Execution Workflow (MANDATORY — WORK PHASE BY PHASE)
**DO NOT attempt to generate the entire project in one step.** Follow this exact phased roadmap, verifying that code compiles, tests pass, and runs cleanly on `localhost` at the end of each phase before waiting for my approval to continue:

- **Auto-Commit Rule (Permanent):** **At the end of every phase, once builds and checks pass, automatically stage changes and create a clean conventional Git commit before asking for confirmation.**

- **Phase 0 — Project Blueprint & Local Infrastructure:** Create the monorepo structure, `.env.example`, `compose.dev.yml`, `compose.prod.yml`, Spring Boot skeleton (`pom.xml`, profiles, Flyway setup, OpenAPI, global exception handling), and React+TS+Tailwind+`i18next` skeleton (**English default + 1-click EN/FR toggle** in the navbar). Verify `docker compose up` + backend `/actuator/health` + frontend boot on `localhost`.
- **Phase 1 — Auth, 5 Roles, Curriculum, Compound Prerequisites & Skill Tree:** Implement JWT+refresh auth, multi-tenant & group isolation, `Curriculum > Semester > Course (with instructor-chosen language) > Module > Lesson` with draft/published versions, compound prerequisite evaluator (`A AND (B OR C)`) with unit tests, realistic seed data (mix of English-authored and French-authored courses to demonstrate independent course languages), and the Game-UI dashboard + interactive **React Flow Skill Tree** + Academic/Game theme toggle.
- **Phase 2 — Resilient Exam Engine, Redis Buffer, Offline Queue & Proctoring Radar:** Implement Question Bank, randomized exam attempts, authoritative server timer, Redis write-buffer + batch PostgreSQL flush, frontend Fullscreen Focus Mode + 10s autosave + `IndexedDB` offline queue, WebSocket Live Proctor Room with Risk Radar, similarity check, double grading, and audited grade rectifications.
- **Phase 2.5 — Dual-Skin Frontend Overhaul (Adventure Game UI vs. Clean Modern LMS UI):** Implement `data-ui-skin="game" | "classic"` Settings-based skin switch (removing navbar mode toggle while keeping `EN / FR`), parting-clouds `/login` portal with Student/Professor cloud-sweep switch, reusable tactile primitives (`GameButton`, `GameCard`, `GameHUD`, `CloudTransition`), illustrated Adventure Worlds / World Map Skill Tree / Lesson Scroll chrome, and Clean Modern LMS left-sidebar layout.
- **Phase 3 — Event-Driven Game Layer, Chapter Boss Adventure Path & Cloud Polish:** Implement Flyway gamification & boss schema, decoupled Player Profile (`uiSkin`, XP, level, rank tier, avatar, coins), Spring Event listeners (`LessonCompletedEvent`, `ChapterBossDefeatedEvent`, `FinalBossDefeatedEvent`, `QuizSubmittedEvent`, `ActiveMinuteRecordedEvent`), instructor per-course gamification enforcement, Redis Sorted Set Leagues/Leaderboards, Daily Login + 1-Hour Verified Active Learning heartbeat reward, Optional Daily Quests (`@Scheduled` + lazy), Quick Recap ("Rappel Éclair"), 15% Practice/Boss Ambush Critical Hit questions (never in official exams), Chapter Boss & Fast-Track progression engine with "PL/SQL Mastery" 5-chapter demo course, Adventure Course Map (`GAME`) vs. Syllabus Mastery Check (`CLASSIC`), and 3-layer parallax `CloudTransition`.
- **Phase 3.5 — Boss Victory Flow, Streak & 7-Day Daily Rewards, Course Leaderboards & Clean Testing Seed Data:** Fix Boss Victory modal flow (silent background map refresh + celebratory victory modal with confetti/XP/level-up/unlock summary and return button, never restarting the boss), enforce strict `LEARNER`-only role isolation for rewards/streaks/quests/XP, add visible Streak counter + 7-day rolling Daily Login Reward cycle (hiding top HUD chest immediately after claiming), refactor Daily Quests to general platform-wide goals, add Local Course Leaderboards (`course_xp` + Redis `leaderboard:course:{courseId}`), enforce prerequisite gating in `EnrollmentService`, and clean testing catalog (6 courses: Algorithm Fundamentals, C, Java, Python, SQL, PL/SQL with compound prerequisite `(ALGO OR C OR JAVA OR PYTHON) AND SQL` + Advanced & Fresh learner test accounts).
- **Phase 4 — Media, Virtual Classroom, Verifiable Certificates, Reward Shop & Production Infra (COMPLETE):** Implemented Flyway migrations `V6`–`V8`, SeaweedFS S3 media resource pipeline with local/dev fallback and RBAC (`com.eduflow.content` + professor upload dropzone / learner embedded PDF & video viewer), Jitsi Meet virtual classrooms with scheduling, live status transitions, and attendance logs (`com.eduflow.classroom` + `/classrooms` & dashboard widget), HMAC-SHA256 signed PDF+QR certificates via OpenPDF + ZXing with automatic Final Boss issuance and public unauthenticated `/verify/:code` tamper/revocation check (`com.eduflow.certificate`), strictly `LEARNER`-only Reward Shop with coin purchases, equippable cosmetics, and 8 seeded items (`com.eduflow.shop` + `/shop`), multi-stage `backend/Dockerfile` & `frontend/Dockerfile` (Nginx with gzip compression, SPA fallback, `/api` & `/ws` proxy), production `compose.prod.yml` (Traefik Let's Encrypt HTTPS, PostgreSQL 16, Redis AOF, SeaweedFS), GitHub Actions CI/CD (`.github/workflows/ci.yml`), and `infra/k6/exam-load-test.js`.

### Production Deployment Environment Variables (`.env.example`)
- **Domain & TLS:** `EDUFLOW_DOMAIN`, `ACME_EMAIL`, `APP_PUBLIC_URL`
- **Database & Cache:** `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `REDIS_PASSWORD`
- **Security & Signing:** `JWT_SECRET`, `EXAM_ENCRYPTION_KEY`, `CERTIFICATE_SIGNING_SECRET`, `CORS_ALLOWED_ORIGINS`
- **SeaweedFS S3 Storage:** `S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_BUCKET_MEDIA`, `S3_BUCKET_DOCUMENTS`, `S3_BUCKET_CERTIFICATES`
- **Virtual Classroom:** `VITE_JITSI_DOMAIN` (default `meet.jit.si`)
- **Seeding & Tuning:** `EDUFLOW_SEED_ENABLED` (`false` in production), `EXAM_BUFFER_FLUSH_INTERVAL_MS`

**Start now with Phase 0 ONLY:** Present your concise architecture checklist, create the full monorepo scaffold and local Docker setup, and give me the exact commands to boot and verify Phase 0 on `localhost`. Wait for my confirmation before starting Phase 1.