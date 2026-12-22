export type LandingRole = 'student' | 'professor';

export type LandingLevel = 'All' | 'Beginner' | 'Intermediate' | 'Advanced';

export interface CredibilityPoint {
  metric: string;
  label: string;
}

export const STUDENT_CREDIBILITY_POINTS: CredibilityPoint[] = [
  { metric: '5 RBAC Roles', label: 'Learner, Instructor, Proctor, Manager & Admin' },
  { metric: 'Dual-Skin UI', label: 'Switch Adventure Game & Classic LMS anytime' },
  { metric: '100% Offline-Safe', label: 'IndexedDB exam queue syncs automatically' },
  { metric: 'Verifiable PDFs', label: 'Instant public certificate code validation' },
];

export const PROFESSOR_CREDIBILITY_POINTS: CredibilityPoint[] = [
  { metric: 'Course Studio', label: 'Author skill trees, lessons & boss exams visually' },
  { metric: 'Proctoring Radar', label: 'Real-time integrity telemetry & similarity checks' },
  { metric: 'Rubric Grading', label: 'Structured criteria with instant cohort analytics' },
  { metric: 'Student Groups', label: 'Bulk CSV rosters & 1-click verifiable certificates' },
];

export type LandingTrackId = 'java-spring' | 'algorithms' | 'web-react' | 'databases-devops';

export interface LandingCourseCard {
  id: string;
  title: string;
  track: LandingTrackId;
  level: Exclude<LandingLevel, 'All'>;
  tag?: 'Featured' | 'New';
  gradient: string;
  code: string;
}

export interface LandingTrack {
  id: LandingTrackId;
  label: string;
  shortDesc: string;
}

export const LANDING_LEVELS: LandingLevel[] = ['All', 'Beginner', 'Intermediate', 'Advanced'];

export const LANDING_TRACKS: LandingTrack[] = [
  {
    id: 'java-spring',
    label: 'Java & Spring Boot',
    shortDesc: 'Enterprise backend & REST APIs',
  },
  {
    id: 'algorithms',
    label: 'Algorithms & Graphs',
    shortDesc: 'Problem solving & complexity',
  },
  {
    id: 'web-react',
    label: 'React & TypeScript',
    shortDesc: 'Modern interactive frontends',
  },
  {
    id: 'databases-devops',
    label: 'SQL, Docker & Cloud',
    shortDesc: 'PostgreSQL, containers & CI/CD',
  },
];

export const LANDING_COURSES: LandingCourseCard[] = [
  {
    id: 'java-fundamentals',
    title: 'Object-Oriented Java Mastery',
    track: 'java-spring',
    level: 'Beginner',
    tag: 'Featured',
    gradient: 'from-sky-500 via-blue-600 to-indigo-700',
    code: 'JAVA-101',
  },
  {
    id: 'spring-boot-rest',
    title: 'Spring Boot 3 Microservices & JWT Security',
    track: 'java-spring',
    level: 'Intermediate',
    tag: 'New',
    gradient: 'from-emerald-500 via-teal-600 to-sky-700',
    code: 'SPR-204',
  },
  {
    id: 'jvm-concurrency',
    title: 'JVM Internals & High-Throughput Concurrency',
    track: 'java-spring',
    level: 'Advanced',
    gradient: 'from-indigo-600 via-violet-600 to-purple-700',
    code: 'JVM-401',
  },
  {
    id: 'data-structures-core',
    title: 'Core Data Structures: Trees, Heaps & Hash Maps',
    track: 'algorithms',
    level: 'Beginner',
    tag: 'Featured',
    gradient: 'from-amber-500 via-orange-500 to-rose-600',
    code: 'ALG-102',
  },
  {
    id: 'graph-shortest-paths',
    title: 'Graph Algorithms & Dynamic Programming',
    track: 'algorithms',
    level: 'Intermediate',
    gradient: 'from-cyan-500 via-sky-600 to-blue-700',
    code: 'ALG-208',
  },
  {
    id: 'competitive-optimization',
    title: 'Advanced Complexity & Network Flow',
    track: 'algorithms',
    level: 'Advanced',
    tag: 'New',
    gradient: 'from-violet-600 via-indigo-600 to-slate-800',
    code: 'ALG-410',
  },
  {
    id: 'react-ts-essentials',
    title: 'React 18 & TypeScript Component Systems',
    track: 'web-react',
    level: 'Beginner',
    tag: 'Featured',
    gradient: 'from-sky-400 via-cyan-500 to-blue-600',
    code: 'WEB-105',
  },
  {
    id: 'state-testing-web',
    title: 'Accessible UI, State & Vitest Engineering',
    track: 'web-react',
    level: 'Intermediate',
    gradient: 'from-emerald-400 via-emerald-600 to-teal-700',
    code: 'WEB-212',
  },
  {
    id: 'realtime-stomp-ui',
    title: 'Real-Time WebSockets & Offline-First PWAs',
    track: 'web-react',
    level: 'Advanced',
    tag: 'New',
    gradient: 'from-blue-600 via-indigo-600 to-violet-700',
    code: 'WEB-390',
  },
  {
    id: 'postgres-modeling',
    title: 'Relational Modeling & PostgreSQL Queries',
    track: 'databases-devops',
    level: 'Beginner',
    gradient: 'from-teal-500 via-cyan-600 to-sky-700',
    code: 'DB-101',
  },
  {
    id: 'docker-compose-ci',
    title: 'Docker, Traefik & Automated CI Pipelines',
    track: 'databases-devops',
    level: 'Intermediate',
    tag: 'Featured',
    gradient: 'from-slate-700 via-blue-800 to-indigo-900',
    code: 'OPS-220',
  },
  {
    id: 'observability-k6',
    title: 'Prometheus, Grafana & k6 Load Resilience',
    track: 'databases-devops',
    level: 'Advanced',
    gradient: 'from-amber-600 via-orange-600 to-red-700',
    code: 'OPS-405',
  },
];

export interface TestimonialItem {
  id: string;
  kind: 'quote' | 'story';
  rating?: number;
  author: string;
  handle: string;
  initials: string;
  quote: string;
  storyTag?: string;
  outcomeHeadline?: string;
}

export const LANDING_TESTIMONIALS: TestimonialItem[] = [
  {
    id: 't1',
    kind: 'quote',
    rating: 5,
    author: 'Salma B.',
    handle: '4th-Year Software Engineering',
    initials: 'SB',
    quote:
      'Switching from Adventure Game mode during revision to Classic LMS mode for formal lab sheets keeps me focused every single day.',
  },
  {
    id: 't2',
    kind: 'story',
    storyTag: 'Learner Story',
    outcomeHeadline: '21-day streak to top of the Spring Boot cohort',
    author: 'Youssef K.',
    handle: 'Computer Science Student',
    initials: 'YK',
    quote:
      'The Skill Tree made prerequisites obvious and the offline exam queue saved my entire midterm when campus Wi-Fi dropped.',
  },
  {
    id: 't3',
    kind: 'quote',
    rating: 5,
    author: 'Prof. Karim M.',
    handle: 'Distributed Systems Instructor',
    initials: 'KM',
    quote:
      'Course Studio auto-import and live proctoring radar cut my exam setup and grading time in half across three student groups.',
  },
  {
    id: 't4',
    kind: 'story',
    storyTag: 'Faculty Spotlight',
    outcomeHeadline: '100% verifiable certificates issued in one click',
    author: 'Dr. Nadia E.',
    handle: 'Pedagogical Manager',
    initials: 'NE',
    quote:
      'Every completed track generates a signed PDF certificate that employers and registrars can verify instantly via public code.',
  },
];

export const ECOSYSTEM_MARKS = [
  'ENSA Engineering',
  'Java 21',
  'Spring Boot 3',
  'React + TypeScript',
  'PostgreSQL',
  'Jitsi Live Hall',
  'Docker & Traefik',
  'Prometheus & k6',
];
