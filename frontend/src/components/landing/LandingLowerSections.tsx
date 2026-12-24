import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  Building2,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Flame,
  Gamepad2,
  GitBranch,
  GraduationCap,
  Layers,
  Radar,
  ShieldCheck,
  Sparkles,
  Star,
  Swords,
  Users,
  Video,
  WifiOff,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ECOSYSTEM_MARKS,
  LANDING_TESTIMONIALS,
  type LandingRole,
} from '../../data/landingCatalog';
import { SkyArchipelagoBackdrop } from '../ui/SkyArchipelagoBackdrop';
import { GameTrailerSection } from './GameTrailerSection';
import { ScrollParallax, ScrollReveal, StaggerGroup, StaggerItem } from './ScrollReveal';

interface PillarItem {
  id: 'pillar-1' | 'pillar-2' | 'pillar-3';
  title: string;
  description: string;
  icon: typeof GitBranch;
  accentBg: string;
  accentText: string;
}

const STUDENT_PILLARS: PillarItem[] = [
  {
    id: 'pillar-1',
    title: 'Interactive Skill Tree & Daily Quests',
    description:
      'Unlock prerequisite nodes in sequence, earn XP and coins, maintain your study streak, and claim 7-day rolling rewards as you master each learning track.',
    icon: GitBranch,
    accentBg: 'bg-emerald-50 border-emerald-200',
    accentText: 'text-emerald-700',
  },
  {
    id: 'pillar-2',
    title: 'Offline-Resilient Proctored Exam Arena',
    description:
      'Take timed assessments in distraction-free Fullscreen Focus Mode with IndexedDB answer queueing, live proctoring radar, and rubric-backed instructor grading.',
    icon: Swords,
    accentBg: 'bg-sky-50 border-sky-200',
    accentText: 'text-sky-700',
  },
  {
    id: 'pillar-3',
    title: 'Live Virtual Hall & Verified Certificates',
    description:
      'Join integrated Jitsi live classrooms with automatic attendance tracking, then graduate with signed PDF certificates verifiable by anyone via public code.',
    icon: Video,
    accentBg: 'bg-violet-50 border-violet-200',
    accentText: 'text-violet-700',
  },
];

const PROFESSOR_PILLARS: PillarItem[] = [
  {
    id: 'pillar-1',
    title: 'Visual Course Studio & Boss Authoring',
    description:
      'Assemble prerequisite skill trees, upload markdown or interactive labs, and configure timed boss assessments with automated question pools in minutes.',
    icon: Layers,
    accentBg: 'bg-indigo-50 border-indigo-200',
    accentText: 'text-indigo-700',
  },
  {
    id: 'pillar-2',
    title: 'Live Proctoring Radar & Rubric Grading',
    description:
      'Monitor active exam sessions in real time with fullscreen focus telemetry, similarity checks, and fast structured rubric grading for entire cohorts.',
    icon: Radar,
    accentBg: 'bg-violet-50 border-violet-200',
    accentText: 'text-violet-700',
  },
  {
    id: 'pillar-3',
    title: 'Student Groups & Verifiable Certificates',
    description:
      'Import student cohorts via CSV, schedule Jitsi live sessions with attendance logs, and issue tamper-evident PDF certificates verifiable at /verify/:code.',
    icon: Users,
    accentBg: 'bg-sky-50 border-sky-200',
    accentText: 'text-sky-700',
  },
];

function ShowcaseStage({
  activeId,
  isProfessor,
}: {
  activeId: PillarItem['id'];
  isProfessor: boolean;
}) {
  if (isProfessor) {
    if (activeId === 'pillar-1') {
      return (
        <div className="flex h-full flex-col justify-between gap-4 p-6">
          <div className="flex items-center justify-between">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800">
                <Layers className="h-3 w-3" /> Course Studio · Authoring
              </span>
              <h4 className="mt-1.5 font-display text-lg font-bold text-slate-900">
                Spring Boot 3 & Microservices Curriculum
              </h4>
            </div>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-700">
              Published
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Module 1 · REST', meta: '6 Lessons', style: 'border-indigo-300 bg-indigo-50 text-indigo-900' },
              { label: 'Module 2 · JWT', meta: '4 Labs', style: 'border-violet-400 bg-violet-50 text-violet-900 ring-2 ring-violet-200' },
              { label: 'Boss Midterm', meta: '45 Min · Proctored', style: 'border-slate-200 bg-slate-50 text-slate-700' },
            ].map((node) => (
              <div key={node.label} className={`rounded-2xl border-2 p-3.5 ${node.style}`}>
                <span className="text-[10px] font-extrabold uppercase tracking-wider opacity-75">
                  Node
                </span>
                <p className="mt-1 font-display text-xs font-bold leading-snug">{node.label}</p>
                <p className="mt-2 font-mono text-[11px] font-bold">{node.meta}</p>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between rounded-2xl border-2 border-indigo-100 bg-indigo-50/60 px-4 py-3 text-xs font-bold text-indigo-900">
            <span>Auto-imports prerequisites & XP milestones</span>
            <span className="font-mono text-indigo-700">48 Enrolled</span>
          </div>
        </div>
      );
    }

    if (activeId === 'pillar-2') {
      return (
        <div className="flex h-full flex-col justify-between gap-4 p-6">
          <div className="flex items-center justify-between">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-0.5 text-[11px] font-bold text-violet-800">
                <Radar className="h-3 w-3" /> Live Proctoring Radar
              </span>
              <h4 className="mt-1.5 font-display text-lg font-bold text-slate-900">
                Distributed Systems Midterm · Cohort G2
              </h4>
            </div>
            <span className="rounded-xl bg-indigo-700 px-2.5 py-1 font-mono text-xs font-bold text-white">
              48 / 48 Live
            </span>
          </div>

          <div className="space-y-2.5 rounded-2xl border-2 border-slate-100 bg-slate-50 p-4">
            {[
              { name: 'Focus Integrity', val: '100% Fullscreen Locked', tone: 'text-emerald-700 bg-emerald-100' },
              { name: 'Similarity Check', val: '0 Suspicious Matches', tone: 'text-indigo-700 bg-indigo-100' },
              { name: 'Rubric Queue', val: '36 / 48 Auto-Scored', tone: 'text-violet-700 bg-violet-100' },
            ].map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <span className="font-bold text-slate-800">{item.name}</span>
                <span className={`rounded-lg px-2 py-0.5 font-mono text-[10px] font-bold ${item.tone}`}>
                  {item.val}
                </span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between rounded-2xl border-2 border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800">
            <span className="inline-flex items-center gap-1.5">
              <ClipboardCheck className="h-3.5 w-3.5" /> Structured Rubric Export Ready
            </span>
            <span className="font-mono text-[11px]">CSV / PDF</span>
          </div>
        </div>
      );
    }

    return (
      <div className="flex h-full flex-col justify-between gap-4 p-6">
        <div className="flex items-center justify-between">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-sky-800">
              <Award className="h-3 w-3" /> Student Groups & Credentials
            </span>
            <h4 className="mt-1.5 font-display text-lg font-bold text-slate-900">
              Bulk Cohort Management & Signed PDFs
            </h4>
          </div>
          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
            Verified
          </span>
        </div>

        <div className="rounded-2xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-sky-50 p-5">
          <div className="flex items-center justify-between">
            <span className="font-display text-sm font-bold text-slate-900">
              Cohort G2 · Computer Science &amp; Applied Sciences
            </span>
            <span className="font-mono text-[11px] font-bold text-indigo-700">142 Learners</span>
          </div>
          <p className="mt-2 text-xs text-slate-600">
            Enroll whole cohorts via CSV, track live Jitsi attendance, and issue cryptographically verifiable completion certificates in one click.
          </p>
        </div>

        <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
          <span>Public verification route: /verify/:code</span>
          <span className="font-bold text-indigo-700">1-Click Batch Issue</span>
        </div>
      </div>
    );
  }

  if (activeId === 'pillar-1') {
    return (
      <div className="flex h-full flex-col justify-between gap-4 p-6">
        <div className="flex items-center justify-between">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
              <Sparkles className="h-3 w-3" /> World Map · Skill Tree
            </span>
            <h4 className="mt-1.5 font-display text-lg font-bold text-slate-900">
              Java & Spring Boot Mastery Track
            </h4>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border-2 border-orange-200 bg-orange-50 px-2.5 py-1 text-xs font-extrabold text-orange-600">
            <Flame className="h-3.5 w-3.5 fill-orange-500 text-orange-500" /> 14d
          </span>
        </div>

        {/* Visual Node Path */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'OOP Foundations', xp: '+120 XP', status: 'Completed', style: 'border-emerald-300 bg-emerald-50 text-emerald-800' },
            { label: 'Spring Security JWT', xp: '+240 XP', status: 'In Progress', style: 'border-sky-400 bg-sky-50 text-sky-900 ring-2 ring-sky-200' },
            { label: 'Boss Arena Exam', xp: '+500 XP', status: 'Next Node', style: 'border-slate-200 bg-slate-50 text-slate-600' },
          ].map((node) => (
            <div key={node.label} className={`rounded-2xl border-2 p-3.5 ${node.style}`}>
              <span className="text-[10px] font-extrabold uppercase tracking-wider opacity-75">
                {node.status}
              </span>
              <p className="mt-1 font-display text-xs font-bold leading-snug">{node.label}</p>
              <p className="mt-2 font-mono text-[11px] font-bold">{node.xp}</p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border-2 border-slate-100 bg-slate-50 p-3.5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-700">
            <span>Level 7 · Gold League</span>
            <span className="font-mono text-sky-700">1,840 / 2,000 XP</span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div className="h-full w-[88%] rounded-full bg-gradient-to-r from-[#FFC800] via-amber-400 to-[#58CC02]" />
          </div>
        </div>
      </div>
    );
  }

  if (activeId === 'pillar-2') {
    return (
      <div className="flex h-full flex-col justify-between gap-4 p-6">
        <div className="flex items-center justify-between">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-sky-800">
              <ShieldCheck className="h-3 w-3" /> Focus Exam Engine
            </span>
            <h4 className="mt-1.5 font-display text-lg font-bold text-slate-900">
              Distributed Systems Midterm
            </h4>
          </div>
          <span className="rounded-xl bg-slate-900 px-2.5 py-1 font-mono text-xs font-bold text-white">
            42:18
          </span>
        </div>

        <div className="space-y-2.5 rounded-2xl border-2 border-slate-100 bg-slate-50 p-4">
          <p className="text-xs font-bold text-slate-800">
            Q4. Which isolation level prevents non-repeatable reads in PostgreSQL?
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {['Read Committed', 'Repeatable Read', 'Read Uncommitted', 'Snapshot Only'].map(
              (opt, idx) => (
                <div
                  key={opt}
                  className={`rounded-xl border-2 px-3 py-2 text-xs font-bold ${
                    idx === 1
                      ? 'border-sky-500 bg-sky-50 text-sky-900'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {opt}
                </div>
              )
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800">
          <span className="inline-flex items-center gap-1.5">
            <WifiOff className="h-3.5 w-3.5" /> Offline IndexedDB Auto-Sync Active
          </span>
          <span className="font-mono text-[11px]">Saved 2s ago</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col justify-between gap-4 p-6">
      <div className="flex items-center justify-between">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-0.5 text-[11px] font-bold text-violet-800">
            <Award className="h-3 w-3" /> Live Hall & Verifiable Credentials
          </span>
          <h4 className="mt-1.5 font-display text-lg font-bold text-slate-900">
            Verified Certificate of Mastery
          </h4>
        </div>
        <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
          Verified
        </span>
      </div>

      <div className="rounded-2xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-sky-50 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0056D2] text-white">
              <GraduationCap className="h-4 w-4" />
            </div>
            <span className="font-display text-sm font-bold text-slate-900">EduFlow Academy</span>
          </div>
          <span className="font-mono text-[11px] text-slate-500">EF-2026-8F4A</span>
        </div>
        <p className="mt-4 font-display text-base font-bold text-slate-900">
          Spring Boot 3 & Resilient Architecture
        </p>
        <p className="mt-1 text-xs text-slate-600">
          Issued with live Jitsi attendance record & proctored capstone score.
        </p>
      </div>

      <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
        <span>Public verification route: /verify/:code</span>
        <span className="font-bold text-indigo-700">PDF Ready</span>
      </div>
    </div>
  );
}

export default function LandingLowerSections({ role = 'student' }: { role?: LandingRole }) {
  const prefersReducedMotion = useReducedMotion();
  const [activePillar, setActivePillar] = useState<PillarItem['id']>('pillar-1');
  const [testimonialIdx, setTestimonialIdx] = useState(0);

  const isProfessor = role === 'professor';
  const signupPath = isProfessor ? '/signup?role=professor' : '/signup';
  const loginPath = isProfessor ? '/login?role=professor' : '/login';
  const pillars = isProfessor ? PROFESSOR_PILLARS : STUDENT_PILLARS;

  const visibleTestimonials = [
    LANDING_TESTIMONIALS[testimonialIdx % LANDING_TESTIMONIALS.length],
    LANDING_TESTIMONIALS[(testimonialIdx + 1) % LANDING_TESTIMONIALS.length],
    LANDING_TESTIMONIALS[(testimonialIdx + 2) % LANDING_TESTIMONIALS.length],
  ];

  const featureGridCards = isProfessor
    ? [
        {
          title: 'Visual Course Studio with zero setup friction',
          desc: 'Structure modules, prerequisite edges, and timed boss exams with instant student preview.',
          icon: Layers,
          bg: 'from-indigo-50 to-violet-50 border-indigo-200/80',
          iconColor: 'text-indigo-600',
        },
        {
          title: 'Proctoring Radar & similarity detection',
          desc: 'Spot tab-switch alerts, monitor live focus integrity, and review similarity scores from one panel.',
          icon: Radar,
          bg: 'from-violet-50 to-fuchsia-50 border-violet-200/80',
          iconColor: 'text-violet-600',
        },
        {
          title: 'Structured rubric grading & cohort exports',
          desc: 'Grade open responses consistently using reusable rubrics and export verified gradebooks.',
          icon: ClipboardCheck,
          bg: 'from-sky-50 to-blue-50 border-sky-200/80',
          iconColor: 'text-[#0056D2]',
        },
        {
          title: 'Live virtual classrooms & attendance',
          desc: 'Host interactive Jitsi lectures with one click and record student attendance automatically.',
          icon: Video,
          bg: 'from-emerald-50 to-teal-50 border-emerald-200/80',
          iconColor: 'text-emerald-600',
        },
      ]
    : [
        {
          title: 'Switch between Game & Classic skins anytime',
          desc: 'Play through Adventure mode for daily motivation or flip to Classic Academic LMS without losing a single XP point.',
          icon: Gamepad2,
          bg: 'from-emerald-50 to-sky-50 border-emerald-200/80',
          iconColor: 'text-emerald-600',
        },
        {
          title: 'Never lose exam answers when Wi-Fi drops',
          desc: 'Our IndexedDB offline queue snapshots answers locally and syncs automatically the moment connectivity returns.',
          icon: WifiOff,
          bg: 'from-sky-50 to-blue-50 border-sky-200/80',
          iconColor: 'text-[#0056D2]',
        },
        {
          title: 'Track daily consistency on your heatmap',
          desc: 'Your profile turns every lesson, streak, and completed quest into a 52-week GitHub-style activity calendar.',
          icon: Calendar,
          bg: 'from-amber-50 to-orange-50 border-amber-200/80',
          iconColor: 'text-amber-600',
        },
        {
          title: 'Earn verifiable certificates of mastery',
          desc: 'Graduate from any track with a signed PDF certificate that employers and schools can verify in one click.',
          icon: Award,
          bg: 'from-violet-50 to-indigo-50 border-violet-200/80',
          iconColor: 'text-violet-600',
        },
      ];

  return (
    <>
      {/* 4.5. CINEMATIC GAME TRAILER: PATHS, CHAPTER BOSSES, GAUNTLET & FINAL BOSS */}
      <GameTrailerSection role={role} />

      {/* 5. INTERACTIVE SHOWCASE: EXCLUSIVE 3-CARD ACCORDION + CROSSFADING STAGE */}
      <section
        id="platform-showcase"
        aria-labelledby="showcase-heading"
        className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8"
      >
        <ScrollReveal className="mx-auto max-w-2xl text-center">
          <h2
            id="showcase-heading"
            className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl"
          >
            {isProfessor
              ? 'Everything faculty need to teach, proctor, and certify'
              : 'Built for deep mastery, not passive video watching'}
          </h2>
          <p className="mt-3 text-sm font-medium text-slate-600 sm:text-base">
            {isProfessor
              ? 'One distraction-free workspace for Course Studio, live proctoring, rubric grading, and cohort certificates.'
              : 'Every course combines interactive progression, resilient assessments, and live instruction.'}
          </p>
          <div className="mt-6">
            <Link
              to={signupPath}
              className={`inline-flex items-center gap-2 rounded-2xl border-b-4 px-5 py-2.5 font-display text-sm font-bold text-white shadow-sm transition hover:brightness-105 active:translate-y-0.5 ${
                isProfessor
                  ? 'border-[#5B21B6] bg-[#7C3AED]'
                  : 'border-[#46A302] bg-[#58CC02]'
              }`}
            >
              {isProfessor ? 'Get Started Free' : 'Start Learning Free'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </ScrollReveal>

        {/* Desktop: Left 3-card exclusive accordion + Right flexible crossfade stage */}
        <div className="mt-12 hidden gap-6 lg:grid lg:grid-cols-[360px_1fr] lg:items-stretch">
          <StaggerGroup key={`pillars-${role}`} staggerDelay={0.08} className="flex flex-col gap-3">
            <div role="tablist" aria-label="EduFlow core pillars" className="flex flex-col gap-3">
              {pillars.map((pillar) => {
                const Icon = pillar.icon;
                const isSelected = activePillar === pillar.id;
                return (
                  <StaggerItem key={pillar.id} y={18}>
                    <button
                      id={`pillar-tab-${pillar.id}`}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      aria-controls={`pillar-panel-${pillar.id}`}
                      onClick={() => setActivePillar(pillar.id)}
                      className={`w-full rounded-3xl border-2 p-4 text-left transition ${
                        isSelected
                          ? isProfessor
                            ? 'border-indigo-300 bg-white shadow-[0_5px_0_rgba(99,102,241,0.16)]'
                            : 'border-sky-300 bg-white shadow-[0_5px_0_rgba(14,165,233,0.16)]'
                          : 'border-slate-200/90 bg-slate-50/80 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 ${pillar.accentBg} ${pillar.accentText}`}
                        >
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="font-display text-sm font-bold text-slate-900">
                          {pillar.title}
                        </span>
                      </div>
                      {isSelected && (
                        <motion.p
                          initial={prefersReducedMotion ? false : { opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          transition={{ duration: 0.2 }}
                          className="mt-3 pl-12 text-xs leading-relaxed text-slate-600"
                        >
                          {pillar.description}
                        </motion.p>
                      )}
                    </button>
                  </StaggerItem>
                );
              })}
            </div>
          </StaggerGroup>

          <ScrollReveal
            delay={0.1}
            y={22}
            className="min-h-[300px] overflow-hidden rounded-3xl border-2 border-slate-200 bg-white shadow-[0_6px_0_rgba(148,163,184,0.2)]"
          >
            <div
              id={`pillar-panel-${activePillar}`}
              role="tabpanel"
              aria-labelledby={`pillar-tab-${activePillar}`}
              className="h-full"
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={`${role}-${activePillar}`}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.22 }}
                  className="h-full"
                >
                  <ShowcaseStage activeId={activePillar} isProfessor={isProfessor} />
                </motion.div>
              </AnimatePresence>
            </div>
          </ScrollReveal>
        </div>

        {/* Mobile / Tablet: Stage on top + 3 horizontal swipeable cards with visible copy underneath */}
        <div className="mt-10 space-y-4 lg:hidden">
          <div className="overflow-hidden rounded-3xl border-2 border-slate-200 bg-white shadow-sm">
            <ShowcaseStage activeId={activePillar} isProfessor={isProfessor} />
          </div>
          <div className="ef-no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2">
            {pillars.map((pillar) => {
              const Icon = pillar.icon;
              const isSelected = activePillar === pillar.id;
              return (
                <button
                  key={pillar.id}
                  type="button"
                  onClick={() => setActivePillar(pillar.id)}
                  className={`w-[82vw] max-w-xs shrink-0 snap-start rounded-3xl border-2 p-4 text-left transition ${
                    isSelected
                      ? isProfessor
                        ? 'border-indigo-400 bg-white shadow-sm'
                        : 'border-sky-400 bg-white shadow-sm'
                      : 'border-slate-200 bg-slate-50/90'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 ${pillar.accentBg} ${pillar.accentText}`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="font-display text-sm font-bold text-slate-900">
                      {pillar.title}
                    </span>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                    {pillar.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. NARROWER 2x2 FEATURE GRID */}
      <section
        aria-labelledby="features-grid-heading"
        className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <ScrollReveal className="mx-auto max-w-xl text-center">
          <h2
            id="features-grid-heading"
            className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
          >
            {isProfessor
              ? 'Engineered for modern university teaching'
              : 'Designed around how students actually study'}
          </h2>
          <p className="mt-2.5 text-sm font-medium text-slate-600">
            Zero clutter, instant switching, and resilience built into every interaction.
          </p>
        </ScrollReveal>

        <StaggerGroup key={`features-${role}`} staggerDelay={0.08} className="mt-10 grid gap-5 sm:grid-cols-2">
          {featureGridCards.map((feat) => {
            const Icon = feat.icon;
            return (
              <StaggerItem key={feat.title} y={24} className="h-full">
                <article className="group flex h-full flex-col overflow-hidden rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-[0_5px_0_rgba(148,163,184,0.18)] transition hover:-translate-y-1 hover:shadow-[0_8px_0_rgba(148,163,184,0.22)]">
                  <div
                    className={`flex h-32 items-center justify-center rounded-2xl border-2 bg-gradient-to-br ${feat.bg}`}
                  >
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-white bg-white shadow-sm transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-3">
                      <Icon className={`h-7 w-7 ${feat.iconColor}`} aria-hidden="true" />
                    </div>
                  </div>
                  <h3 className="mt-4 font-display text-base font-bold text-slate-900">
                    {feat.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{feat.desc}</p>
                </article>
              </StaggerItem>
            );
          })}
        </StaggerGroup>
      </section>

      {/* 7. LAYERED SOCIAL PROOF: ASYMMETRIC HEADER + MONOCHROME TICKER + ALTERNATING CAROUSEL */}
      <section
        aria-labelledby="social-proof-heading"
        className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8"
      >
        <ScrollReveal className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-xl">
            <h2
              id="social-proof-heading"
              className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
            >
              Trusted by learners and faculty everywhere
            </h2>
            <p className="mt-2 text-sm font-medium text-slate-600">
              Built on proven enterprise open-source standards and engineered for real university cohorts.
            </p>
          </div>

          <div className="md:text-right">
            <p
              className={`font-display text-4xl font-extrabold tracking-tight sm:text-5xl ${
                isProfessor ? 'text-indigo-700' : 'text-[#0056D2]'
              }`}
            >
              5-Role RBAC
            </p>
            <p className="mt-1 text-xs font-bold uppercase tracking-wider text-slate-500">
              Learner · Instructor · Proctor · Manager · Admin
            </p>
          </div>
        </ScrollReveal>

        {/* Continuous Monochrome Ecosystem Ticker with Soft Edge Fades */}
        <div className="ef-marquee-wrap relative mt-10 overflow-hidden py-3">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[#F6F8FC] to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[#F6F8FC] to-transparent"
          />
          <div className="ef-marquee-slow gap-10">
            {ECOSYSTEM_MARKS.map((mark) => (
              <span
                key={mark}
                className="shrink-0 font-display text-sm font-bold tracking-wide text-slate-400"
              >
                {mark}
              </span>
            ))}
            {ECOSYSTEM_MARKS.map((mark) => (
              <span
                key={`dup-${mark}`}
                aria-hidden="true"
                className="shrink-0 font-display text-sm font-bold tracking-wide text-slate-400"
              >
                {mark}
              </span>
            ))}
          </div>
        </div>

        {/* Alternating Standard Quote + Featured Story Carousel */}
        <div className="relative mt-10">
          {/* Desktop side arrow controls */}
          <div className="mb-4 hidden items-center justify-end gap-2 md:flex">
            <button
              type="button"
              onClick={() =>
                setTestimonialIdx(
                  (i) => (i - 1 + LANDING_TESTIMONIALS.length) % LANDING_TESTIMONIALS.length
                )
              }
              aria-label="Previous testimonials"
              className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 hover:shadow-sm"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setTestimonialIdx((i) => (i + 1) % LANDING_TESTIMONIALS.length)}
              aria-label="Next testimonials"
              className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 hover:shadow-sm"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Desktop 3-slot alternating row */}
          <StaggerGroup staggerDelay={0.08} className="hidden gap-5 md:grid md:grid-cols-3">
            {visibleTestimonials.map((item) =>
              item.kind === 'quote' ? (
                <StaggerItem key={item.id} y={20} className="h-full">
                  <article className="flex h-full flex-col justify-between rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-[0_5px_0_rgba(148,163,184,0.16)] transition hover:-translate-y-0.5">
                    <div>
                      <div className="flex gap-0.5 text-amber-400" aria-label="5 out of 5 stars">
                        {Array.from({ length: item.rating ?? 5 }).map((_, i) => (
                          <Star key={i} className="h-3.5 w-3.5 fill-amber-400" />
                        ))}
                      </div>
                      <p className="mt-4 text-sm leading-relaxed text-slate-700">“{item.quote}”</p>
                    </div>
                    <div className="mt-6 flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-100 font-display text-xs font-bold text-sky-800">
                        {item.initials}
                      </span>
                      <div>
                        <p className="text-xs font-bold text-slate-900">{item.author}</p>
                        <p className="text-[11px] text-slate-500">{item.handle}</p>
                      </div>
                    </div>
                  </article>
                </StaggerItem>
              ) : (
                <StaggerItem key={item.id} y={20} className="h-full">
                  <article className="flex h-full flex-col justify-between rounded-3xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50/80 via-white to-sky-50/60 p-6 shadow-[0_5px_0_rgba(99,102,241,0.14)] transition hover:-translate-y-0.5">
                    <div>
                      <span className="inline-block rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-indigo-800">
                        {item.storyTag}
                      </span>
                      <h3 className="mt-3 font-display text-base font-bold text-slate-900">
                        {item.outcomeHeadline}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600">“{item.quote}”</p>
                    </div>
                    <div className="mt-5 flex items-center justify-between border-t border-indigo-100 pt-3">
                      <div>
                        <p className="text-xs font-bold text-slate-900">{item.author}</p>
                        <p className="text-[11px] text-slate-500">{item.handle}</p>
                      </div>
                      <Link
                        to={signupPath}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#0056D2] hover:underline"
                      >
                        Explore <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                  </article>
                </StaggerItem>
              )
            )}
          </StaggerGroup>

          {/* Desktop pill pagination dots */}
          <div className="mt-5 hidden justify-center gap-1.5 md:flex">
            {LANDING_TESTIMONIALS.map((t, idx) => (
              <button
                key={t.id}
                type="button"
                aria-label={`View testimonial group ${idx + 1}`}
                onClick={() => setTestimonialIdx(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === testimonialIdx
                    ? isProfessor
                      ? 'w-7 bg-[#7C3AED]'
                      : 'w-7 bg-[#1CB0F6]'
                    : 'w-2 bg-slate-300 hover:bg-slate-400'
                }`}
              />
            ))}
          </div>

          {/* Mobile swipeable snap strip (no arrows or pagination dots) */}
          <div className="ef-no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 md:hidden">
            {LANDING_TESTIMONIALS.map((item) => (
              <article
                key={item.id}
                className={`flex w-[84vw] max-w-sm shrink-0 snap-start flex-col justify-between rounded-3xl border-2 p-5 ${
                  item.kind === 'story'
                    ? 'border-indigo-200 bg-gradient-to-br from-indigo-50/80 via-white to-sky-50/60'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div>
                  {item.kind === 'story' ? (
                    <>
                      <span className="inline-block rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-indigo-800">
                        {item.storyTag}
                      </span>
                      <h3 className="mt-2.5 font-display text-base font-bold text-slate-900">
                        {item.outcomeHeadline}
                      </h3>
                    </>
                  ) : (
                    <div className="flex gap-0.5 text-amber-400">
                      {Array.from({ length: item.rating ?? 5 }).map((_, i) => (
                        <Star key={i} className="h-3.5 w-3.5 fill-amber-400" />
                      ))}
                    </div>
                  )}
                  <p className="mt-3 text-xs leading-relaxed text-slate-700">“{item.quote}”</p>
                </div>
                <div className="mt-4 flex items-center gap-2.5 pt-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-100 font-display text-xs font-bold text-sky-800">
                    {item.initials}
                  </span>
                  <div>
                    <p className="text-xs font-bold text-slate-900">{item.author}</p>
                    <p className="text-[11px] text-slate-500">{item.handle}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 8. TWO STACKED HORIZONTAL SPLIT PROMO CARDS (SECONDARY AUDIENCES) */}
      <section
        id="for-educators"
        aria-label="For professors and institutions"
        className="mx-auto max-w-6xl space-y-6 px-4 py-12 sm:px-6 lg:px-8"
      >
        {/* Promo 1: Professors & Instructors */}
        <ScrollReveal
          y={28}
          className="relative overflow-hidden rounded-3xl border-2 border-indigo-200 bg-indigo-50/60 shadow-[0_6px_0_rgba(99,102,241,0.14)]"
        >
          <span className="inline-block rounded-br-2xl bg-[#7C3AED] px-4 py-1.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-white">
            For Professors & Instructors
          </span>

          <div className="grid gap-8 p-6 pt-5 lg:grid-cols-12 lg:items-center lg:p-8 lg:pt-6">
            <div className="lg:col-span-7">
              <h3 className="font-display text-2xl font-bold text-slate-900">
                Author courses, proctor exams, and grade in one command center
              </h3>
              <p className="mt-2 text-sm font-medium text-slate-600">
                A distraction-free staff workspace with zero learner XP clutter.
              </p>
              <ul className="mt-4 space-y-2 text-xs font-semibold text-slate-700">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-indigo-600" /> Drag-and-drop Course Studio & boss authoring
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-indigo-600" /> Live Proctoring Radar & similarity detection
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-indigo-600" /> Bulk CSV student group enrollment & rubric grading
                </li>
              </ul>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  to="/signup?role=professor"
                  className="inline-flex items-center gap-2 rounded-2xl border-b-4 border-[#5B21B6] bg-[#7C3AED] px-5 py-2.5 font-display text-xs font-bold text-white transition hover:brightness-105 active:translate-y-0.5"
                >
                  Get Started as Professor
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login?role=professor"
                  className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-indigo-200 border-b-4 border-b-indigo-300 bg-white px-4 py-2 font-display text-xs font-bold text-indigo-800 transition hover:bg-indigo-50 active:translate-y-0.5"
                >
                  Professor Login
                </Link>
              </div>
              <p className="mt-2.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                <Check className="h-3.5 w-3.5 text-emerald-600" /> Strict role-isolated instructor HUD
              </p>
            </div>

            <ScrollParallax offset={16} className="lg:col-span-5">
              <div className="rounded-2xl border-2 border-indigo-200 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <span className="font-display text-xs font-bold text-slate-900">
                    Guild Hall · Authoring Studio
                  </span>
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                    Instructor
                  </span>
                </div>
                <div className="mt-3 space-y-2 text-xs">
                  <div className="flex justify-between rounded-xl bg-slate-50 px-3 py-2">
                    <span className="font-semibold text-slate-700">Spring Boot Midterm</span>
                    <span className="font-mono font-bold text-emerald-700">48 Graded</span>
                  </div>
                  <div className="flex justify-between rounded-xl bg-slate-50 px-3 py-2">
                    <span className="font-semibold text-slate-700">Proctoring Radar</span>
                    <span className="font-mono font-bold text-indigo-700">0 Flags</span>
                  </div>
                </div>
              </div>
            </ScrollParallax>
          </div>
        </ScrollReveal>

        {/* Promo 2: Establishments & Institutions */}
        <ScrollReveal
          delay={0.08}
          y={28}
          className="relative overflow-hidden rounded-3xl border-2 border-sky-200 bg-sky-50/60 shadow-[0_6px_0_rgba(14,165,233,0.14)]"
        >
          <span className="inline-block rounded-br-2xl bg-[#1CB0F6] px-4 py-1.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-white">
            For Establishments & Universities
          </span>

          <div className="grid gap-8 p-6 pt-5 lg:grid-cols-12 lg:items-center lg:p-8 lg:pt-6">
            <div className="lg:col-span-7">
              <h3 className="font-display text-2xl font-bold text-slate-900">
                Multi-establishment isolation with verifiable academic credentials
              </h3>
              <p className="mt-2 text-sm font-medium text-slate-600">
                Built for universities, academies, independent educators, and multi-campus deployments.
              </p>
              <ul className="mt-4 space-y-2 text-xs font-semibold text-slate-700">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#0056D2]" /> Strict tenant isolation & JWT stateless security
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#0056D2]" /> Instant public certificate verification (/verify/:code)
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#0056D2]" /> Self-hosted Docker, PostgreSQL & Prometheus telemetry
                </li>
              </ul>
              <div className="mt-6">
                <Link
                  to="/signup?role=professor"
                  className="inline-flex items-center gap-2 rounded-2xl border-b-4 border-[#1899D6] bg-[#1CB0F6] px-5 py-2.5 font-display text-xs font-bold text-white transition hover:brightness-105 active:translate-y-0.5"
                >
                  Explore Institution Tools
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <p className="mt-2.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                  <Check className="h-3.5 w-3.5 text-emerald-600" /> GDPR-ready & self-hostable stack
                </p>
              </div>
            </div>

            <ScrollParallax offset={16} className="lg:col-span-5">
              <div className="rounded-2xl border-2 border-sky-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                  <Building2 className="h-4 w-4 text-[#0056D2]" />
                  <span className="font-display text-xs font-bold text-slate-900">
                    Establishment Telemetry
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-center">
                  <div className="rounded-xl bg-sky-50 p-3">
                    <p className="font-display text-lg font-extrabold text-[#0056D2]">5</p>
                    <p className="text-[10px] font-bold text-slate-600">RBAC Roles</p>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-3">
                    <p className="font-display text-lg font-extrabold text-emerald-700">100%</p>
                    <p className="text-[10px] font-bold text-slate-600">Verifiable PDFs</p>
                  </div>
                </div>
              </div>
            </ScrollParallax>
          </div>
        </ScrollReveal>
      </section>

      {/* 9. CRISP DAYLIGHT SKY / SLATE CLOSING CTA BANNER */}
      <section
        className={`relative mt-12 overflow-hidden border-t-2 bg-gradient-to-br ${
          isProfessor
            ? 'border-indigo-200 from-indigo-200 via-violet-100 to-sky-100'
            : 'border-sky-200 from-sky-200 via-sky-100 to-emerald-100'
        }`}
      >
        <SkyArchipelagoBackdrop accent={role} variant="hero" />

        <div className="relative z-10 mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <ScrollReveal
            y={30}
            scale={0.94}
            className={`rounded-3xl border-2 bg-white/95 p-8 text-center backdrop-blur-sm sm:p-12 ${
              isProfessor
                ? 'border-indigo-200 shadow-[0_8px_0_rgba(99,102,241,0.22)]'
                : 'border-sky-200 shadow-[0_8px_0_rgba(14,165,233,0.18)]'
            }`}
          >
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              {isProfessor
                ? 'Ready to launch your next cohort?'
                : 'Ready to enter your EduFlow world?'}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm font-medium text-slate-600 sm:text-base">
              {isProfessor
                ? 'Create your faculty account or sign in to Course Studio — zero setup friction required.'
                : 'Create your free account or sign in in seconds — switch between Adventure and Classic skins anytime.'}
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                to={signupPath}
                className={`inline-flex w-full items-center justify-center gap-2 rounded-2xl border-b-4 px-6 py-3.5 font-display text-sm font-bold text-white shadow-md transition hover:brightness-105 active:translate-y-0.5 sm:w-auto ${
                  isProfessor
                    ? 'border-[#5B21B6] bg-[#7C3AED]'
                    : 'border-[#46A302] bg-[#58CC02]'
                }`}
              >
                {isProfessor ? 'Get Started Free' : 'Start Learning Free'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to={loginPath}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 border-b-4 border-b-slate-300 bg-white px-6 py-3 font-display text-sm font-bold text-slate-800 transition hover:bg-slate-50 active:translate-y-0.5 sm:w-auto"
              >
                {isProfessor ? 'Professor Login' : 'Log in'}
              </Link>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* 10. GROUNDED DAYLIGHT-SLATE MULTI-COLUMN SITEMAP FOOTER (MATCHES GameHUD) */}
      <footer className="border-t-2 border-slate-200 bg-slate-100 text-slate-600">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12">
            {/* Grouped link columns on left */}
            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-8">
              <div>
                <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  Platform
                </h3>
                <ul className="mt-3 space-y-2 text-xs font-semibold">
                  <li>
                    <a href="#discover-paths" className="transition hover:text-[#0056D2]">
                      Course Tracks
                    </a>
                  </li>
                  <li>
                    <a href="#platform-showcase" className="transition hover:text-[#0056D2]">
                      Skill Tree & Quests
                    </a>
                  </li>
                  <li>
                    <a href="#platform-showcase" className="transition hover:text-[#0056D2]">
                      Proctored Exam Arena
                    </a>
                  </li>
                  <li>
                    <a href="#for-educators" className="transition hover:text-[#0056D2]">
                      Professor Studio
                    </a>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  Portals
                </h3>
                <ul className="mt-3 space-y-2 text-xs font-semibold">
                  <li>
                    <Link to="/signup" className="transition hover:text-[#0056D2]">
                      Student Sign Up
                    </Link>
                  </li>
                  <li>
                    <Link to="/login" className="transition hover:text-[#0056D2]">
                      Student Login
                    </Link>
                  </li>
                  <li>
                    <Link to="/signup?role=professor" className="transition hover:text-indigo-700">
                      Professor Sign Up
                    </Link>
                  </li>
                  <li>
                    <Link to="/login?role=professor" className="transition hover:text-indigo-700">
                      Professor Login
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  Trust & Info
                </h3>
                <ul className="mt-3 space-y-2 text-xs font-semibold">
                  <li>
                    <a href="#social-proof-heading" className="transition hover:text-[#0056D2]">
                      5-Role RBAC Security
                    </a>
                  </li>
                  <li>
                    <a href="#for-educators" className="transition hover:text-[#0056D2]">
                      Certificate Verification
                    </a>
                  </li>
                  <li>
                    <Link to={loginPath} className="transition hover:text-[#0056D2]">
                      Offline-Safe Exams
                    </Link>
                  </li>
                </ul>
              </div>
            </div>

            {/* Brand mark & positioning on right */}
            <div className="lg:col-span-4 lg:text-right">
              <div className="inline-flex items-center gap-2.5">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-xl border-b-2 text-white shadow-sm ${
                    isProfessor
                      ? 'border-indigo-700 bg-gradient-to-br from-indigo-500 to-violet-600'
                      : 'border-emerald-700 bg-gradient-to-br from-emerald-400 to-sky-500'
                  }`}
                >
                  <GraduationCap className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="font-display text-lg font-extrabold text-slate-900">EduFlow</span>
              </div>
              <p className="mt-3 text-xs font-medium leading-relaxed text-slate-600">
                Academic &amp; game-style e-learning platform built for modern learners and educators.
              </p>
              <p className="mt-2 text-[11px] font-semibold text-slate-500">
                EduFlow Learning Platform · 2026
              </p>
            </div>
          </div>

          {/* Slim bottom bar */}
          <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t-2 border-slate-200 pt-6 text-xs font-medium text-slate-500 sm:flex-row">
            <p>© 2026 EduFlow. Strict establishment isolation & verifiable credentials.</p>
            <div className="flex items-center gap-2.5">
              <span className="rounded-xl border border-slate-300 bg-white px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                GDPR Ready
              </span>
              <span className="rounded-xl border border-slate-300 bg-white px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                JWT Stateless
              </span>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
