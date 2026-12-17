import { motion } from 'framer-motion';

export type CloudPhase = 'closed' | 'opening' | 'open';

interface CloudTransitionProps {
  phase: CloudPhase;
  accent?: 'student' | 'professor';
}

interface CloudClusterSpec {
  id: string;
  layer: 'back' | 'mid' | 'front';
  side: 'left' | 'right' | 'top' | 'bottom';
  positionClass: string;
  openX: string;
  openY: string;
  closedScale: number;
  openScale: number;
  delay: number;
  duration: number;
  baseOpacity: number;
  flip?: boolean;
}

const SMOOTH_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * 8 staggered puffy cloud clusters distributed across 3 parallax depth layers
 * (back atmospheric haze, mid volumetric billows, front bright foreground puffs).
 */
const CLOUD_CLUSTERS: CloudClusterSpec[] = [
  // Layer 1 — Back parallax horizon banks (slower, softer tint)
  {
    id: 'back-top-left',
    layer: 'back',
    side: 'left',
    positionClass: '-left-[12%] -top-[10%] h-[62%] w-[68%]',
    openX: '-42%',
    openY: '-24%',
    closedScale: 1,
    openScale: 1.16,
    delay: 0.08,
    duration: 1.05,
    baseOpacity: 0.92,
  },
  {
    id: 'back-top-right',
    layer: 'back',
    side: 'right',
    positionClass: '-right-[12%] -top-[10%] h-[62%] w-[68%]',
    openX: '42%',
    openY: '-22%',
    closedScale: 1,
    openScale: 1.16,
    delay: 0.1,
    duration: 1.05,
    baseOpacity: 0.92,
    flip: true,
  },
  {
    id: 'back-bottom-center',
    layer: 'back',
    side: 'bottom',
    positionClass: '-bottom-[16%] left-[8%] h-[54%] w-[84%]',
    openX: '0%',
    openY: '48%',
    closedScale: 1,
    openScale: 1.15,
    delay: 0.12,
    duration: 1.08,
    baseOpacity: 0.88,
  },

  // Layer 2 — Mid parallax volumetric cloud banks (medium speed, overlapping center)
  {
    id: 'mid-left',
    layer: 'mid',
    side: 'left',
    positionClass: '-left-[16%] top-[14%] h-[72%] w-[72%]',
    openX: '-68%',
    openY: '-8%',
    closedScale: 1,
    openScale: 1.18,
    delay: 0.04,
    duration: 0.92,
    baseOpacity: 0.96,
  },
  {
    id: 'mid-right',
    layer: 'mid',
    side: 'right',
    positionClass: '-right-[16%] top-[16%] h-[72%] w-[72%]',
    openX: '68%',
    openY: '6%',
    closedScale: 1,
    openScale: 1.18,
    delay: 0.06,
    duration: 0.92,
    baseOpacity: 0.96,
    flip: true,
  },
  {
    id: 'mid-top-crown',
    layer: 'mid',
    side: 'top',
    positionClass: '-top-[18%] left-[12%] h-[48%] w-[76%]',
    openX: '0%',
    openY: '-54%',
    closedScale: 1,
    openScale: 1.18,
    delay: 0.05,
    duration: 0.9,
    baseOpacity: 0.94,
  },

  // Layer 3 — Front bright foreground billows (fastest, crisp sunlit edges parting outward)
  {
    id: 'front-bottom-left',
    layer: 'front',
    side: 'left',
    positionClass: '-bottom-[14%] -left-[14%] h-[60%] w-[68%]',
    openX: '-84%',
    openY: '26%',
    closedScale: 1,
    openScale: 1.18,
    delay: 0,
    duration: 0.82,
    baseOpacity: 1,
  },
  {
    id: 'front-bottom-right',
    layer: 'front',
    side: 'right',
    positionClass: '-bottom-[14%] -right-[14%] h-[60%] w-[68%]',
    openX: '84%',
    openY: '24%',
    closedScale: 1,
    openScale: 1.18,
    delay: 0.02,
    duration: 0.82,
    baseOpacity: 1,
    flip: true,
  },
];

function PuffyCloudSvg({
  fillMain,
  fillHighlight,
  shadowColor,
  flip = false,
}: {
  fillMain: string;
  fillHighlight: string;
  shadowColor: string;
  flip?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 640 360"
      preserveAspectRatio="none"
      className={`h-full w-full ${flip ? '-scale-x-100' : ''}`}
      style={{ filter: `drop-shadow(0 18px 28px ${shadowColor})` }}
    >
      {/* Soft under-puff volume */}
      <g fill={fillMain}>
        <circle cx="110" cy="215" r="95" />
        <circle cx="220" cy="165" r="115" />
        <circle cx="345" cy="145" r="125" />
        <circle cx="470" cy="180" r="108" />
        <circle cx="555" cy="225" r="82" />
        <ellipse cx="325" cy="255" rx="285" ry="90" />
      </g>
      {/* Bright sunlit upper billows */}
      <g fill={fillHighlight} opacity="0.95">
        <circle cx="135" cy="195" r="78" />
        <circle cx="240" cy="148" r="96" />
        <circle cx="362" cy="134" r="102" />
        <circle cx="472" cy="170" r="84" />
        <ellipse cx="320" cy="228" rx="245" ry="66" />
      </g>
    </svg>
  );
}

/**
 * Atmospheric 3-layer parallax parting-clouds transition.
 * Glides smoothly outward with staggered delays, gentle vertical float, scale expansion (1 -> 1.18),
 * and soft mist fade-out so the user feels like flying through a sea of clouds.
 */
export function CloudTransition({ phase, accent = 'student' }: CloudTransitionProps) {
  const isClosed = phase === 'closed';

  const palette =
    accent === 'professor'
      ? {
          mist: 'from-indigo-200/95 via-violet-100/90 to-white/95',
          backMain: '#DDD6FE',
          backHi: '#EDE9FE',
          midMain: '#EDE9FE',
          midHi: '#FAF5FF',
          frontMain: '#F5F3FF',
          frontHi: '#FFFFFF',
          shadow: 'rgba(67, 56, 202, 0.14)',
        }
      : {
          mist: 'from-sky-200/95 via-sky-100/90 to-white/95',
          backMain: '#BAE6FD',
          backHi: '#E0F2FE',
          midMain: '#E0F2FE',
          midHi: '#F0F9FF',
          frontMain: '#F0F9FF',
          frontHi: '#FFFFFF',
          shadow: 'rgba(14, 116, 144, 0.14)',
        };

  return (
    <div
      aria-hidden="true"
      data-testid="cloud-transition"
      data-cloud-phase={phase}
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      {/* Subtle Soft Atmospheric Mist Gradient Backdrop */}
      <motion.div
        initial={{ opacity: 0.92 }}
        animate={{ opacity: isClosed ? 0.92 : 0 }}
        transition={{ duration: isClosed ? 0.42 : 0.9, ease: SMOOTH_EASE }}
        className={`absolute inset-0 bg-gradient-to-b ${palette.mist} backdrop-blur-[2px]`}
      />

      {/* 3 Parallax Depth Layers of Overlapping Puffy SVG Cloud Clusters */}
      {CLOUD_CLUSTERS.map((cluster) => {
        const fillMain =
          cluster.layer === 'back'
            ? palette.backMain
            : cluster.layer === 'mid'
              ? palette.midMain
              : palette.frontMain;
        const fillHighlight =
          cluster.layer === 'back'
            ? palette.backHi
            : cluster.layer === 'mid'
              ? palette.midHi
              : palette.frontHi;

        return (
          <motion.div
            key={cluster.id}
            data-cloud-layer={cluster.layer}
            initial={{
              x: '0%',
              y: '0%',
              scale: cluster.closedScale,
              opacity: cluster.baseOpacity,
            }}
            animate={
              isClosed
                ? {
                    x: '0%',
                    y: '0%',
                    scale: cluster.closedScale,
                    opacity: cluster.baseOpacity,
                  }
                : {
                    x: cluster.openX,
                    y: cluster.openY,
                    scale: cluster.openScale,
                    opacity: 0,
                  }
            }
            transition={{
              duration: isClosed ? cluster.duration * 0.56 : cluster.duration,
              delay: isClosed ? cluster.delay * 0.4 : cluster.delay,
              ease: SMOOTH_EASE,
            }}
            className={`absolute ${cluster.positionClass} will-change-transform`}
          >
            <PuffyCloudSvg
              fillMain={fillMain}
              fillHighlight={fillHighlight}
              shadowColor={palette.shadow}
              flip={cluster.flip}
            />
          </motion.div>
        );
      })}
    </div>
  );
}
