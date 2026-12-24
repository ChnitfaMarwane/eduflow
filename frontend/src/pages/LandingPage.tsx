import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import {
  ArrowRight,
  ArrowUp,
  Award,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Compass,
  Crown,
  Flame,
  GitBranch,
  GraduationCap,
  Layers,
  Menu,
  Radar,
  Search,
  ShieldCheck,
  Signal,
  Sparkles,
  Swords,
  Users,
  Video,
  X,
} from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SkyArchipelagoBackdrop } from '../components/ui/SkyArchipelagoBackdrop';
import {
  ScrollProgressBar,
  ScrollReveal,
  StaggerGroup,
  StaggerItem,
} from '../components/landing/ScrollReveal';
import { useCloudTransition } from '../context/CloudTransitionContext';
import {
  LANDING_COURSES,
  LANDING_LEVELS,
  LANDING_TRACKS,
  PROFESSOR_CREDIBILITY_POINTS,
  STUDENT_CREDIBILITY_POINTS,
  type LandingLevel,
  type LandingRole,
  type LandingTrackId,
} from '../data/landingCatalog';

const LandingLowerSections = lazy(() => import('../components/landing/LandingLowerSections'));

const HERO_STUDENT_COURSES = [
  {
    ...LANDING_COURSES[0],
    highlight: 'Interactive lessons · Skill tree · Boss challenge',
  },
  {
    ...LANDING_COURSES[4],
    highlight: 'Visual pathfinding · Coding practice · Timed mastery',
  },
  {
    ...LANDING_COURSES[6],
    highlight: 'Component patterns · Hands-on labs · Project review',
  },
  {
    ...LANDING_COURSES[9],
    highlight: 'Schema design · Query tuning · Real-world datasets',
  },
  {
    ...LANDING_COURSES[10],
    highlight: 'Container labs · Automated pipelines · Live Q&A',
  },
];

const HERO_PROFESSOR_SLIDES = [
  {
    id: 'live-class',
    icon: Video,
    badge: 'Live Hall',
    title: 'Live Virtual Classroom',
    subtitle: 'Host interactive Jitsi sessions with instant attendance logs.',
    metric: '48 Online',
    meta: 'Auto-attendance active',
    gradient: 'from-indigo-500 via-violet-600 to-purple-700',
    bar: 'bg-indigo-500',
    pct: 92,
  },
  {
    id: 'proctoring',
    icon: Radar,
    badge: 'Proctoring',
    title: 'Proctored Exam Radar',
    subtitle: 'Monitor fullscreen lock integrity & similarity telemetry live.',
    metric: '0 Flags',
    meta: '100% fullscreen locked',
    gradient: 'from-emerald-500 via-teal-600 to-cyan-700',
    bar: 'bg-emerald-500',
    pct: 100,
  },
  {
    id: 'studio',
    icon: Layers,
    badge: 'Authoring',
    title: 'Course & Skill Tree Studio',
    subtitle: 'Build modules, prerequisite edges, and import syllabi fast.',
    metric: '14 Modules',
    meta: 'Published to 3 cohorts',
    gradient: 'from-sky-500 via-blue-600 to-indigo-700',
    bar: 'bg-sky-500',
    pct: 84,
  },
  {
    id: 'grading',
    icon: ClipboardCheck,
    badge: 'Grading',
    title: 'Rubric Grading & Certificates',
    subtitle: 'Score responses consistently and issue verifiable PDF diplomas.',
    metric: '48 Graded',
    meta: '1-click /verify/:code PDFs',
    gradient: 'from-violet-600 via-fuchsia-600 to-indigo-700',
    bar: 'bg-violet-500',
    pct: 78,
  },
];

export function LandingPage() {
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const { setPhase: setCloudPhase, setAccent: setCloudAccent } = useCloudTransition();

  const [role, setRole] = useState<LandingRole>('student');
  const [scrolled, setScrolled] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [platformMenuOpen, setPlatformMenuOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // 2-Tier Discovery state
  const [selectedLevel, setSelectedLevel] = useState<LandingLevel>('All');
  const [selectedTrack, setSelectedTrack] = useState<LandingTrackId>('java-spring');
  const [carouselProgress, setCarouselProgress] = useState(0);

  // Floating Hero Showcase switcher state
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [heroCardPaused, setHeroCardPaused] = useState(false);

  const heroRef = useRef<HTMLElement | null>(null);
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const roleSwitchTimerRef = useRef<number | null>(null);

  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroCardY = useTransform(heroScrollProgress, [0, 1], [0, -34]);

  const isProfessor = role === 'professor';
  const signupPath = isProfessor ? '/signup?role=professor' : '/signup';
  const loginPath = isProfessor ? '/login?role=professor' : '/login';
  const credibilityPoints = isProfessor ? PROFESSOR_CREDIBILITY_POINTS : STUDENT_CREDIBILITY_POINTS;
  const heroSlideCount = isProfessor ? HERO_PROFESSOR_SLIDES.length : HERO_STUDENT_COURSES.length;
  const activeHeroStudentCourse = HERO_STUDENT_COURSES[heroSlideIdx % HERO_STUDENT_COURSES.length];
  const activeHeroProfessorSlide = HERO_PROFESSOR_SLIDES[heroSlideIdx % HERO_PROFESSOR_SLIDES.length];

  useEffect(() => {
    setHeroSlideIdx(0);
  }, [role]);

  useEffect(() => {
    if (prefersReducedMotion || heroCardPaused) return;
    const timer = window.setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % heroSlideCount);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion, heroCardPaused, heroSlideCount]);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      setShowBackToTop(y > 520);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    return () => {
      if (roleSwitchTimerRef.current !== null) {
        window.clearTimeout(roleSwitchTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setPlatformMenuOpen(false);
        setMobileDrawerOpen(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setPlatformMenuOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [searchOpen]);

  const handleToggleRole = () => {
    const next: LandingRole = role === 'student' ? 'professor' : 'student';
    setMobileDrawerOpen(false);
    if (roleSwitchTimerRef.current !== null) {
      window.clearTimeout(roleSwitchTimerRef.current);
    }
    if (prefersReducedMotion) {
      setRole(next);
      setCloudAccent(next);
      return;
    }
    setCloudPhase('warp-out');
    roleSwitchTimerRef.current = window.setTimeout(() => {
      setRole(next);
      setCloudAccent(next);
      setCloudPhase('open');
      roleSwitchTimerRef.current = null;
    }, 460);
  };

  const filteredDiscoveryCourses = useMemo(() => {
    const byTrack = LANDING_COURSES.filter((c) => c.track === selectedTrack);
    if (selectedLevel === 'All') return byTrack;
    const exact = byTrack.filter((c) => c.level === selectedLevel);
    return exact.length > 0 ? exact : byTrack;
  }, [selectedTrack, selectedLevel]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return LANDING_COURSES.slice(0, 6);
    return LANDING_COURSES.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.level.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const handleCarouselScroll = () => {
    const el = carouselRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) {
      setCarouselProgress(0);
      return;
    }
    setCarouselProgress(Math.min(1, Math.max(0, el.scrollLeft / maxScroll)));
  };

  const scrollCarouselBy = (delta: number) => {
    carouselRef.current?.scrollBy({ left: delta, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  };

  const levelSignalColor = (level: 'Beginner' | 'Intermediate' | 'Advanced') => {
    if (level === 'Beginner') return 'text-emerald-600';
    if (level === 'Intermediate') return 'text-amber-600';
    return 'text-indigo-600';
  };

  return (
    <div
      className="min-h-screen overflow-x-clip bg-[#F6F8FC] text-slate-900"
      data-testid="landing-page"
      data-landing-role={role}
    >
      {/* Keyboard Skip-to-Content Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-xl focus:border-2 focus:border-sky-300 focus:bg-white focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-slate-900 focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* 1. STICKY OVERLAY NAVIGATION BAR (Transparent over Daylight Sky Hero -> Frosted White GameHUD on Scroll) */}
      <header
        data-testid="landing-header"
        className={`fixed inset-x-0 top-0 z-40 transition-all duration-300 ${
          scrolled
            ? 'border-b-2 border-slate-200 bg-white/95 shadow-sm backdrop-blur-md'
            : 'bg-transparent'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: Compact Brand Logo + Icon-above-Label Primary Nav */}
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center gap-2.5" data-testid="landing-brand-logo">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-xl border-b-2 text-white shadow-sm ${
                  isProfessor
                    ? 'border-indigo-700 bg-gradient-to-br from-indigo-500 to-violet-600'
                    : 'border-emerald-700 bg-gradient-to-br from-emerald-400 to-sky-500'
                }`}
              >
                <GraduationCap className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="font-display text-lg font-extrabold tracking-tight text-slate-900">
                EduFlow
              </span>
            </Link>

            <nav aria-label="Landing navigation" className="hidden items-center gap-1 lg:flex">
              <a
                href="#discover-paths"
                className="flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-slate-800 transition hover:bg-white/70 hover:text-slate-950"
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                <span className="text-[11px] font-bold leading-none">
                  {isProfessor ? 'Templates' : 'Courses'}
                </span>
              </a>

              <a
                href="#platform-showcase"
                className="flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-slate-800 transition hover:bg-white/70 hover:text-slate-950"
              >
                <GitBranch className="h-4 w-4" aria-hidden="true" />
                <span className="text-[11px] font-bold leading-none">
                  {isProfessor ? 'Course Studio' : 'Skill Tree'}
                </span>
              </a>

              {/* Grouped Secondary Links Dropdown */}
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setPlatformMenuOpen((o) => !o)}
                  aria-expanded={platformMenuOpen}
                  className="flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-slate-800 transition hover:bg-white/70 hover:text-slate-950"
                >
                  <Layers className="h-4 w-4" aria-hidden="true" />
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-bold leading-none">
                    Platform <ChevronDown className="h-3 w-3" />
                  </span>
                </button>

                <AnimatePresence>
                  {platformMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      transition={{ duration: 0.15 }}
                      className="absolute left-0 mt-2 w-60 overflow-hidden rounded-2xl border-2 border-slate-200 bg-white p-2 text-slate-800 shadow-xl"
                    >
                      <a
                        href="#journey-trailer"
                        onClick={() => setPlatformMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold hover:bg-amber-50"
                      >
                        <Flame className="h-4 w-4 text-amber-500" />
                        {isProfessor ? 'Platform Tour' : 'Journey & Boss Trailer'}
                      </a>
                      <a
                        href="#platform-showcase"
                        onClick={() => setPlatformMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold hover:bg-sky-50"
                      >
                        <Swords className="h-4 w-4 text-sky-600" />
                        Proctored Exam Arena
                      </a>
                      <a
                        href="#for-educators"
                        onClick={() => setPlatformMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold hover:bg-indigo-50"
                      >
                        <ShieldCheck className="h-4 w-4 text-indigo-600" />
                        For Professors & Institutions
                      </a>
                      <a
                        href="#social-proof-heading"
                        onClick={() => setPlatformMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold hover:bg-emerald-50"
                      >
                        <Award className="h-4 w-4 text-emerald-600" />
                        Verified Certificates
                      </a>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </nav>
          </div>

          {/* Far Right: Subtle Role Toggle + Search Icon + Secondary Login + Primary Get Started */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleRole}
              data-testid="landing-header-role-toggle"
              className={`hidden items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 font-display text-xs font-bold transition md:inline-flex ${
                isProfessor
                  ? 'border-sky-200 bg-sky-50/90 text-sky-800 hover:bg-white'
                  : 'border-indigo-200 bg-indigo-50/90 text-indigo-800 hover:bg-white'
              }`}
            >
              {isProfessor ? (
                <>
                  <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>I&apos;m a Student</span>
                </>
              ) : (
                <>
                  <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>I&apos;m a Professor</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search courses"
              title="Search courses (Ctrl+K)"
              data-testid="landing-search-btn"
              className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-slate-200/90 border-b-4 border-b-slate-300 bg-white/90 text-slate-700 transition hover:bg-white active:translate-y-0.5"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>

            <Link
              to={loginPath}
              data-testid="landing-login-btn"
              className="hidden rounded-xl border-2 border-slate-200 border-b-4 border-b-slate-300 bg-white/95 px-4 py-1.5 font-display text-xs font-bold text-slate-800 transition hover:bg-white active:translate-y-0.5 sm:inline-flex"
            >
              Log in
            </Link>

            <Link
              to={signupPath}
              data-testid="landing-signup-btn"
              className={`hidden rounded-xl border-b-4 px-4 py-2 font-display text-xs font-bold text-white transition hover:brightness-105 active:translate-y-0.5 sm:inline-flex ${
                isProfessor
                  ? 'border-[#5B21B6] bg-[#7C3AED]'
                  : 'border-[#46A302] bg-[#58CC02]'
              }`}
            >
              Get Started
            </Link>

            {/* Mobile / Tablet Drawer Trigger */}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-slate-200 border-b-4 border-b-slate-300 bg-white/90 text-slate-800 lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
        <ScrollProgressBar isProfessor={isProfessor} visible={scrolled} />
      </header>

      {/* Mobile Slide-Out Drawer (Daylight Adventure Theme) */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileDrawerOpen(false)}
          >
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.22 }}
              onClick={(e) => e.stopPropagation()}
              className="ml-auto flex h-full w-72 flex-col justify-between border-l-2 border-slate-200 bg-white p-6 text-slate-900 shadow-2xl"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-xl text-white ${
                        isProfessor
                          ? 'bg-gradient-to-br from-indigo-500 to-violet-600'
                          : 'bg-gradient-to-br from-emerald-400 to-sky-500'
                      }`}
                    >
                      <GraduationCap className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="font-display text-lg font-extrabold">EduFlow</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileDrawerOpen(false)}
                    aria-label="Close navigation menu"
                    className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="mt-5">
                  <button
                    type="button"
                    onClick={handleToggleRole}
                    data-testid="landing-drawer-role-toggle"
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-b-4 px-3.5 py-2.5 font-display text-xs font-bold transition active:translate-y-0.5 ${
                      isProfessor
                        ? 'border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100'
                        : 'border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
                    }`}
                  >
                    {isProfessor ? (
                      <>
                        <GraduationCap className="h-4 w-4" aria-hidden="true" />
                        <span>Switch to Student View</span>
                      </>
                    ) : (
                      <>
                        <Crown className="h-4 w-4" aria-hidden="true" />
                        <span>I&apos;m a Professor</span>
                      </>
                    )}
                  </button>
                </div>

                <nav className="mt-5 flex flex-col gap-1.5 text-sm font-bold text-slate-700">
                  <a
                    href="#discover-paths"
                    onClick={() => setMobileDrawerOpen(false)}
                    className="rounded-xl px-3 py-2.5 hover:bg-sky-50 hover:text-slate-950"
                  >
                    Courses & Tracks
                  </a>
                  <a
                    href="#platform-showcase"
                    onClick={() => setMobileDrawerOpen(false)}
                    className="rounded-xl px-3 py-2.5 hover:bg-sky-50 hover:text-slate-950"
                  >
                    {isProfessor ? 'Course Studio & Radar' : 'Skill Tree & Exam Arena'}
                  </a>
                  <a
                    href="#for-educators"
                    onClick={() => setMobileDrawerOpen(false)}
                    className="rounded-xl px-3 py-2.5 hover:bg-sky-50 hover:text-slate-950"
                  >
                    For Professors & Institutions
                  </a>
                </nav>
              </div>

              <div className="space-y-2.5 border-t-2 border-slate-100 pt-5">
                <Link
                  to={signupPath}
                  onClick={() => setMobileDrawerOpen(false)}
                  className={`flex w-full items-center justify-center rounded-2xl border-b-4 px-4 py-2.5 font-display text-sm font-bold text-white ${
                    isProfessor
                      ? 'border-[#5B21B6] bg-[#7C3AED]'
                      : 'border-[#46A302] bg-[#58CC02]'
                  }`}
                >
                  Get Started
                </Link>
                <Link
                  to={loginPath}
                  onClick={() => setMobileDrawerOpen(false)}
                  className="flex w-full items-center justify-center rounded-2xl border-2 border-slate-200 border-b-4 border-b-slate-300 bg-white px-4 py-2.5 font-display text-sm font-bold text-slate-800"
                >
                  Log in
                </Link>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main id="main-content">
        {/* 2. ASYMMETRIC TWO-COLUMN DAYLIGHT ADVENTURE HERO BANNER (runs behind sticky header) */}
        <section
          ref={heroRef}
          className={`relative overflow-hidden bg-gradient-to-b pt-24 transition-colors duration-500 sm:pt-28 ${
            isProfessor
              ? 'from-indigo-300 via-violet-200 to-sky-100'
              : 'from-sky-300 via-sky-200 to-emerald-100'
          }`}
        >
          {/* Unified Luminous Sky Archipelago Backdrop */}
          <SkyArchipelagoBackdrop accent={role} variant="hero" />

          <div className="relative z-10 mx-auto max-w-6xl px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24">
            <div className="grid items-center gap-12 lg:grid-cols-12">
              {/* Left (~3/5): Role Toggle Pill, Punchy Fredoka Headline, Subtitle, Tactile 3D CTAs, 2 Checkmark Reassurances */}
              <div className="lg:col-span-7">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border-2 bg-white/85 px-3.5 py-1 text-xs font-extrabold shadow-sm backdrop-blur-sm ${
                      isProfessor
                        ? 'border-indigo-200 text-indigo-800'
                        : 'border-sky-200 text-sky-900'
                    }`}
                  >
                    <Sparkles
                      className={`h-3.5 w-3.5 ${isProfessor ? 'text-violet-600' : 'text-amber-500'}`}
                    />
                    {isProfessor
                      ? 'Professor Command Center · Zero Clutter'
                      : 'Academic Precision · Game-Style Motivation'}
                  </span>

                  {/* Clean, subtle Cloud-Warp Role Toggle Pill */}
                  <button
                    type="button"
                    onClick={handleToggleRole}
                    data-testid="landing-role-toggle"
                    className={`inline-flex items-center gap-1.5 rounded-full border-2 border-b-4 bg-white/95 px-3.5 py-1 font-display text-xs font-bold shadow-sm transition hover:bg-white active:translate-y-0.5 ${
                      isProfessor
                        ? 'border-sky-300 border-b-sky-400 text-sky-800'
                        : 'border-indigo-300 border-b-indigo-400 text-indigo-800'
                    }`}
                  >
                    {isProfessor ? (
                      <>
                        <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>I&apos;m a Student</span>
                      </>
                    ) : (
                      <>
                        <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>I&apos;m a Professor</span>
                      </>
                    )}
                  </button>
                </div>

                <h1 className="mt-5 font-display text-4xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-5xl lg:text-[3.25rem]">
                  {isProfessor
                    ? 'Author courses, proctor exams, and grade cohorts in one command center'
                    : 'Master courses through interactive play and resilient exams'}
                </h1>

                <p className="mt-4 max-w-xl text-base font-medium text-slate-700 sm:text-lg">
                  {isProfessor
                    ? 'Build skill trees in Course Studio, monitor live Proctoring Radar, run rubric grading, and issue verifiable certificates.'
                    : 'Jump into structured skill trees, offline-safe exams, and live classrooms in seconds.'}
                </p>

                <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Link
                    to={signupPath}
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-2xl border-b-4 px-6 py-3.5 font-display text-sm font-bold text-white shadow-md transition hover:brightness-105 active:translate-y-0.5 sm:w-auto ${
                      isProfessor
                        ? 'border-[#5B21B6] bg-[#7C3AED]'
                        : 'border-[#46A302] bg-[#58CC02]'
                    }`}
                  >
                    {isProfessor ? 'Get Started as Professor' : 'Start Learning Free'}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>

                  <Link
                    to={loginPath}
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-b-4 bg-white/95 px-6 py-3 font-display text-sm font-bold shadow-sm transition hover:bg-white active:translate-y-0.5 sm:w-auto ${
                      isProfessor
                        ? 'border-indigo-200 border-b-indigo-300 text-indigo-900'
                        : 'border-slate-200 border-b-slate-300 text-slate-800'
                    }`}
                  >
                    {isProfessor ? 'Professor Login' : 'Log in'}
                  </Link>
                </div>

                {/* 2 Tiny Checkmark Reassurances */}
                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-bold text-slate-700">
                  <span className="inline-flex items-center gap-1.5">
                    <Check
                      className={`h-4 w-4 ${isProfessor ? 'text-indigo-600' : 'text-emerald-600'}`}
                    />
                    {isProfessor
                      ? 'Role-isolated instructor HUD (zero XP clutter)'
                      : 'Switch Game & Classic LMS anytime'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check
                      className={`h-4 w-4 ${isProfessor ? 'text-indigo-600' : 'text-emerald-600'}`}
                    />
                    {isProfessor
                      ? 'Bulk CSV student groups & verifiable PDFs'
                      : 'Offline-resilient exams & live classrooms'}
                  </span>
                </div>
              </div>

              {/* Right (~2/5): Tactile Daylight Floating Preview Card — whole square animates on switch */}
              <motion.div
                style={prefersReducedMotion ? undefined : { y: heroCardY }}
                className="lg:col-span-5"
              >
                <div
                  className="animate-float-slow mx-auto max-w-md"
                  style={{ perspective: '1100px' }}
                  onMouseEnter={() => setHeroCardPaused(true)}
                  onMouseLeave={() => setHeroCardPaused(false)}
                >
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`${role}-${isProfessor ? activeHeroProfessorSlide.id : activeHeroStudentCourse.id}`}
                      data-testid={isProfessor ? 'hero-professor-preview' : 'hero-student-preview'}
                      initial={
                        prefersReducedMotion
                          ? false
                          : { opacity: 0, rotateY: isProfessor ? -36 : 36, scale: 0.9 }
                      }
                      animate={{ opacity: 1, rotateY: 0, scale: 1 }}
                      exit={
                        prefersReducedMotion
                          ? undefined
                          : { opacity: 0, rotateY: isProfessor ? 36 : -36, scale: 0.9 }
                      }
                      transition={{ type: 'spring', stiffness: 185, damping: 21 }}
                      style={{ transformStyle: 'preserve-3d' }}
                      className={`rounded-3xl border-2 bg-white/95 p-5 backdrop-blur-sm ${
                        isProfessor
                          ? 'border-indigo-200 shadow-[0_8px_0_rgba(99,102,241,0.24)]'
                          : 'border-slate-200 shadow-[0_8px_0_rgba(148,163,184,0.34)]'
                      }`}
                    >
                      {/* Header */}
                      <div
                        className={`flex items-center justify-between border-b-2 pb-3.5 ${
                          isProfessor ? 'border-indigo-100' : 'border-slate-100'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`flex h-9 w-9 items-center justify-center rounded-2xl border-b-2 text-white shadow-sm ${
                              isProfessor
                                ? 'border-indigo-700 bg-gradient-to-br from-indigo-500 to-violet-600'
                                : 'border-emerald-700 bg-gradient-to-br from-emerald-400 to-sky-500'
                            }`}
                          >
                            {isProfessor ? <Crown className="h-4 w-4" /> : <Compass className="h-4 w-4" />}
                          </span>
                          <div>
                            <p className="font-display text-sm font-bold text-slate-900">
                              {isProfessor ? 'Professor Command Center' : 'Explore Courses'}
                            </p>
                            <p
                              className={`text-[11px] font-semibold ${
                                isProfessor ? 'text-indigo-600' : 'text-sky-700'
                              }`}
                            >
                              {isProfessor ? 'Live teaching & exam tools' : 'Pick a path & learn at your pace'}
                            </p>
                          </div>
                        </div>
                        {isProfessor && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-mono text-[11px] font-extrabold text-indigo-700">
                            Instructor
                          </span>
                        )}
                      </div>

                      {/* Body */}
                      <div className="mt-4 min-h-[196px]">
                        {isProfessor ? (
                          (() => {
                            const SlideIcon = activeHeroProfessorSlide.icon;
                            return (
                              <div className="space-y-3">
                                <div
                                  className={`relative flex h-24 items-end justify-between overflow-hidden rounded-2xl bg-gradient-to-br p-4 text-white shadow-sm ${activeHeroProfessorSlide.gradient}`}
                                >
                                  <span className="absolute right-3 top-3 rounded-lg bg-white/95 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-indigo-900 shadow-sm">
                                    {activeHeroProfessorSlide.badge}
                                  </span>
                                  <div className="flex items-center gap-2.5">
                                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm">
                                      <SlideIcon className="h-5 w-5 text-white" />
                                    </span>
                                    <div>
                                      <p className="font-display text-sm font-extrabold leading-tight">
                                        {activeHeroProfessorSlide.title}
                                      </p>
                                      <p className="font-mono text-[10px] font-bold text-white/85">
                                        {activeHeroProfessorSlide.meta}
                                      </p>
                                    </div>
                                  </div>
                                </div>

                                <p className="text-xs font-medium leading-relaxed text-slate-600">
                                  {activeHeroProfessorSlide.subtitle}
                                </p>

                                <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-2.5">
                                  <div className="flex items-center justify-between text-[11px] font-bold text-indigo-900">
                                    <span>Cohort Readiness</span>
                                    <span className="font-mono text-indigo-700">
                                      {activeHeroProfessorSlide.metric}
                                    </span>
                                  </div>
                                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white">
                                    <div
                                      style={{ width: `${activeHeroProfessorSlide.pct}%` }}
                                      className={`h-full rounded-full transition-all ${activeHeroProfessorSlide.bar}`}
                                    />
                                  </div>
                                </div>
                              </div>
                            );
                          })()
                        ) : (
                          <div className="space-y-3">
                            <div
                              className={`relative flex h-28 flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br p-4 text-white shadow-sm ${activeHeroStudentCourse.gradient}`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-mono text-[11px] font-extrabold tracking-wide text-white/95">
                                  {activeHeroStudentCourse.code}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  {activeHeroStudentCourse.tag && (
                                    <span className="rounded-lg bg-white/95 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-900 shadow-sm">
                                      {activeHeroStudentCourse.tag}
                                    </span>
                                  )}
                                  <span className="inline-flex items-center gap-1 rounded-lg bg-slate-950/25 px-2 py-0.5 text-[10px] font-bold backdrop-blur-sm">
                                    <Signal className="h-3 w-3" />
                                    {activeHeroStudentCourse.level}
                                  </span>
                                </div>
                              </div>
                              <h3 className="font-display text-base font-extrabold leading-snug drop-shadow-sm">
                                {activeHeroStudentCourse.title}
                              </h3>
                            </div>

                            <p className="text-xs font-semibold text-slate-600">
                              {activeHeroStudentCourse.highlight}
                            </p>

                            <Link
                              to={signupPath}
                              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border-b-4 border-[#1899D6] bg-[#1CB0F6] px-4 py-2 font-display text-xs font-bold text-white transition hover:brightness-105 active:translate-y-0.5"
                            >
                              Start Course
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  </AnimatePresence>

                  {/* Clickable Pagination Dots */}
                  <div className="mt-4 flex items-center justify-center gap-1.5">
                    {Array.from({ length: heroSlideCount }).map((_, idx) => {
                      const active = heroSlideIdx % heroSlideCount === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setHeroSlideIdx(idx)}
                          aria-label={
                            isProfessor
                              ? `View instructor preview ${idx + 1}`
                              : `View course preview ${idx + 1}`
                          }
                          className={`h-2 rounded-full transition-all ${
                            active
                              ? isProfessor
                                ? 'w-6 bg-[#7C3AED]'
                                : 'w-6 bg-[#1CB0F6]'
                              : 'w-2 bg-slate-300/80 hover:bg-slate-400'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            </div>
          </div>

          {/* Soft Decorative Wave Divider leading seamlessly into the flush credibility strip */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1440 72"
            preserveAspectRatio="none"
            className={`relative z-10 block h-10 w-full sm:h-14 ${
              isProfessor ? 'fill-[#EEF2FF]' : 'fill-[#EBF5FF]'
            }`}
          >
            <path d="M0,32 C240,72 480,0 720,32 C960,64 1200,12 1440,36 L1440,72 L0,72 Z" />
          </svg>
        </section>

        {/* 3. FLUSH FULL-BLEED TINTED 4-POINT CREDIBILITY STRIP (ZERO GAP) */}
        <section
          aria-label="Platform highlights"
          className={`border-b-2 ${
            isProfessor
              ? 'border-indigo-200/80 bg-[#EEF2FF]'
              : 'border-sky-200/80 bg-[#EBF5FF]'
          }`}
        >
          {/* Desktop 4 columns / Tablet 2x2 */}
          <StaggerGroup
            key={`credibility-${role}`}
            staggerDelay={0.07}
            className="mx-auto hidden max-w-6xl grid-cols-2 gap-6 px-4 py-7 sm:grid sm:px-6 lg:grid-cols-4 lg:px-8"
          >
            {credibilityPoints.map((item) => (
              <StaggerItem key={item.metric} y={16} className="flex flex-col">
                <span
                  className={`font-display text-lg font-extrabold ${
                    isProfessor ? 'text-indigo-700' : 'text-[#0056D2]'
                  }`}
                >
                  {item.metric}
                </span>
                <span className="mt-0.5 text-xs font-semibold text-slate-600">{item.label}</span>
              </StaggerItem>
            ))}
          </StaggerGroup>

          {/* Mobile: Pause-on-hover/touch/focus smooth horizontal ticker + manual scroll */}
          <div className="ef-marquee-wrap ef-no-scrollbar overflow-x-auto py-5 sm:hidden">
            <div className="ef-marquee gap-8 px-4">
              {credibilityPoints.map((item) => (
                <div key={item.metric} className="shrink-0">
                  <p
                    className={`font-display text-base font-extrabold ${
                      isProfessor ? 'text-indigo-700' : 'text-[#0056D2]'
                    }`}
                  >
                    {item.metric}
                  </p>
                  <p className="text-[11px] font-semibold text-slate-600">{item.label}</p>
                </div>
              ))}
              {credibilityPoints.map((item) => (
                <div key={`dup-${item.metric}`} aria-hidden="true" className="shrink-0">
                  <p
                    className={`font-display text-base font-extrabold ${
                      isProfessor ? 'text-indigo-700' : 'text-[#0056D2]'
                    }`}
                  >
                    {item.metric}
                  </p>
                  <p className="text-[11px] font-semibold text-slate-600">{item.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. GUIDED TWO-TIER DISCOVERY & FILTERING PANEL */}
        <section
          id="discover-paths"
          aria-labelledby="discover-heading"
          className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8"
        >
          <ScrollReveal className="mx-auto max-w-2xl text-center">
            <h2
              id="discover-heading"
              className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl"
            >
              {isProfessor
                ? 'Explore ready-to-teach tracks or import your syllabus'
                : 'Pick your starting point and follow a guided track'}
            </h2>
            <p className="mt-2.5 text-sm font-medium text-slate-600">
              {isProfessor
                ? 'Filter curriculum templates by level and subject track, then customize them in Course Studio.'
                : 'Filter by experience level and subject track to jump straight into the right course.'}
            </p>
          </ScrollReveal>

          {/* Tier 1: Centered Horizontal Pill Tabs (Outside Main Container) */}
          <ScrollReveal delay={0.06} y={18}>
            <div
              role="tablist"
              aria-label="Filter courses by experience level"
              className="mt-8 flex flex-wrap items-center justify-center gap-2"
            >
              {LANDING_LEVELS.map((lvl) => {
                const active = selectedLevel === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`level-pill-${lvl.toLowerCase()}`}
                    onClick={() => setSelectedLevel(lvl)}
                    className={`rounded-full px-4 py-1.5 font-display text-xs font-bold transition ${
                      active
                        ? isProfessor
                          ? 'border-b-2 border-[#5B21B6] bg-[#7C3AED] text-white shadow-sm'
                          : 'border-b-2 border-[#1899D6] bg-[#1CB0F6] text-white shadow-sm'
                        : 'border-2 border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                    }`}
                  >
                    {lvl}
                  </button>
                );
              })}
            </div>
          </ScrollReveal>

          {/* Main Tactile Rounded Outer Frame: Left Vertical Track Rail + Right Recessed Carousel */}
          <ScrollReveal
            delay={0.1}
            y={28}
            className="mt-6 rounded-3xl border-2 border-slate-200 bg-white p-4 shadow-[0_6px_0_rgba(148,163,184,0.2)] sm:p-6"
          >
            <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
              {/* Tier 2: Vertical Category Rail (Desktop) -> Horizontal Scrollable Chip Row (Mobile) */}
              <div
                role="tablist"
                aria-label="Filter courses by subject track"
                className="ef-no-scrollbar flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0"
              >
                {LANDING_TRACKS.map((track) => {
                  const active = selectedTrack === track.id;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-testid={`track-tab-${track.id}`}
                      onClick={() => {
                        setSelectedTrack(track.id);
                        setCarouselProgress(0);
                        if (carouselRef.current) {
                          carouselRef.current.scrollLeft = 0;
                        }
                      }}
                      className={`shrink-0 rounded-2xl border-2 px-4 py-3 text-left transition ${
                        active
                          ? isProfessor
                            ? 'border-indigo-300 bg-indigo-50 text-indigo-800 shadow-sm'
                            : 'border-sky-300 bg-[#EBF5FF] text-[#0056D2] shadow-sm'
                          : 'border-transparent bg-slate-50/90 text-slate-700 hover:border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <p className="font-display text-xs font-bold">{track.label}</p>
                      <p className="mt-0.5 hidden text-[11px] font-medium text-slate-500 lg:block">
                        {track.shortDesc}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Right Recessed Horizontal Card Carousel */}
              <div className="min-w-0 rounded-2xl border-2 border-slate-100 bg-[#F6F8FC] p-4">
                <div className="mb-3 hidden items-center justify-end gap-2 md:flex">
                  <button
                    type="button"
                    onClick={() => scrollCarouselBy(-300)}
                    aria-label="Scroll courses left"
                    className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollCarouselBy(300)}
                    aria-label="Scroll courses right"
                    className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                {/* Strictly lean <=4-element cards with bottom-pinned action button */}
                <div
                  ref={carouselRef}
                  onScroll={handleCarouselScroll}
                  role="tabpanel"
                  className="ef-no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2"
                >
                  {filteredDiscoveryCourses.map((course) => (
                    <article
                      key={course.id}
                      className="flex w-[78vw] max-w-[260px] shrink-0 snap-start flex-col overflow-hidden rounded-3xl border-2 border-slate-200 bg-white transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                      {/* Element 1: Cover artwork + optional small corner tag */}
                      <div
                        className={`relative flex h-28 items-end bg-gradient-to-br p-3.5 ${course.gradient}`}
                      >
                        {course.tag && (
                          <span className="absolute right-2.5 top-2.5 rounded-lg bg-white/95 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-900 shadow-sm">
                            {course.tag}
                          </span>
                        )}
                        <span className="font-mono text-xs font-bold text-white/95">
                          {course.code}
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col p-4">
                        {/* Element 2: Compact level indicator with color-coded signal icon */}
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold ${levelSignalColor(
                            course.level
                          )}`}
                        >
                          <Signal className="h-3.5 w-3.5" aria-hidden="true" />
                          {course.level}
                        </span>

                        {/* Element 3: Short title */}
                        <h3 className="mt-1.5 font-display text-sm font-bold leading-snug text-slate-900">
                          {course.title}
                        </h3>

                        {/* Element 4: Bottom-pinned tactile CTA aligned across all cards */}
                        <Link
                          to={signupPath}
                          className={`mt-auto inline-flex w-full items-center justify-center gap-1.5 rounded-xl border-b-4 px-3 py-2 font-display text-xs font-bold text-white transition hover:brightness-105 active:translate-y-0.5 ${
                            isProfessor
                              ? 'border-[#5B21B6] bg-[#7C3AED]'
                              : 'border-[#1899D6] bg-[#1CB0F6]'
                          }`}
                          style={{ marginTop: '1rem' }}
                        >
                          {isProfessor ? 'Use Template' : 'Start Course'}
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>

                {/* Slim Horizontal Progress Bar (Desktop only) */}
                <div className="mt-3 hidden items-center gap-2 md:flex" aria-hidden="true">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                    <div
                      style={{ width: `${Math.max(28, Math.round(carouselProgress * 100))}%` }}
                      className={`h-full rounded-full transition-all ${
                        isProfessor ? 'bg-[#7C3AED]' : 'bg-[#1CB0F6]'
                      }`}
                    />
                  </div>
                </div>
              </div>
            </div>
          </ScrollReveal>

          {/* Quiet Centered Fallback Catalog Link */}
          <p className="mt-6 text-center text-xs font-semibold text-slate-500">
            {isProfessor
              ? 'Managing multiple student groups this semester? '
              : 'Want to browse every semester and module? '}
            <Link
              to={loginPath}
              className={`inline-flex items-center gap-1 font-bold hover:underline ${
                isProfessor ? 'text-indigo-700' : 'text-[#0056D2]'
              }`}
            >
              {isProfessor ? (
                <>
                  Sign in to Course Studio <Users className="h-3 w-3" />
                </>
              ) : (
                <>
                  Sign in to explore the full catalog <ArrowRight className="h-3 w-3" />
                </>
              )}
            </Link>
          </p>
        </section>

        {/* Deferred Lower Sections (Showcase, 2x2 Features, Social Proof, Promos, Final CTA, Footer) */}
        <Suspense
          fallback={
            <div className="py-16 text-center text-xs font-semibold text-slate-400">
              Loading platform showcase...
            </div>
          }
        >
          <LandingLowerSections role={role} />
        </Suspense>
      </main>

      {/* Course Search Modal for Guests */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/45 px-4 pt-20 backdrop-blur-sm"
            onClick={() => setSearchOpen(false)}
            data-testid="landing-search-modal"
          >
            <motion.div
              initial={{ opacity: 0, y: -12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.97 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl overflow-hidden rounded-3xl border-2 border-slate-200 bg-white shadow-2xl"
            >
              <div className="flex items-center gap-3 border-b-2 border-slate-100 px-4 py-3.5">
                <Search className={`h-5 w-5 ${isProfessor ? 'text-indigo-600' : 'text-[#0056D2]'}`} />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search courses by title, code, or level..."
                  className="w-full bg-transparent text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close course search"
                  className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="max-h-80 overflow-y-auto p-3">
                {searchResults.length === 0 ? (
                  <p className="py-6 text-center text-xs font-medium text-slate-500">
                    No courses matched “{searchQuery}”.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {searchResults.map((course) => (
                      <li key={course.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            navigate(signupPath);
                          }}
                          className="flex w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left transition hover:bg-sky-50"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                                isProfessor
                                  ? 'bg-indigo-100 text-indigo-700'
                                  : 'bg-sky-100 text-[#0056D2]'
                              }`}
                            >
                              <BookOpen className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-slate-900">
                                {course.title}
                              </p>
                              <p className="text-[11px] font-medium text-slate-500">
                                {course.code} · {course.level}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-bold text-slate-700">
                            {isProfessor ? 'Use' : 'Start'}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tactile Floating Back-to-Top Game Pill */}
      <AnimatePresence>
        {showBackToTop && (
          <motion.button
            type="button"
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 18, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
            onClick={() =>
              window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' })
            }
            aria-label="Back to top"
            className={`fixed bottom-6 right-5 z-30 flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-b-4 bg-white/95 shadow-lg backdrop-blur-sm transition hover:-translate-y-0.5 active:translate-y-0.5 ${
              isProfessor
                ? 'border-indigo-200 border-b-indigo-300 text-indigo-700 hover:bg-indigo-50'
                : 'border-sky-200 border-b-sky-300 text-[#0056D2] hover:bg-sky-50'
            }`}
          >
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
