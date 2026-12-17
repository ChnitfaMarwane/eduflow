import { motion } from 'framer-motion';

export type CloudPhase = 'closed' | 'opening' | 'open';

interface CloudTransitionProps {
  phase: CloudPhase;
  accent?: 'student' | 'professor';
}

/**
 * Stylized layered SVG clouds that cover the viewport when closed and smoothly part outward
 * to reveal the portal or sweep across during Student <-> Professor transitions.
 */
export function CloudTransition({ phase, accent = 'student' }: CloudTransitionProps) {
  const isClosed = phase === 'closed';
  const leftFill = accent === 'professor' ? '#EDE9FE' : '#E0F2FE';
  const rightFill = accent === 'professor' ? '#F5F3FF' : '#F0F9FF';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      {/* Left Cloud Bank */}
      <motion.div
        initial={{ x: '0%' }}
        animate={{ x: isClosed ? '0%' : '-108%' }}
        transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
        className="absolute inset-y-0 left-0 w-[62%]"
      >
        <svg
          viewBox="0 0 600 900"
          preserveAspectRatio="none"
          className="h-full w-full drop-shadow-[14px_0_24px_rgba(30,58,138,0.12)]"
        >
          <path
            d="M0,0 L460,0 C510,80 540,145 505,230 C570,295 575,395 510,465 C575,540 565,650 495,720 C540,790 520,860 465,900 L0,900 Z"
            fill={leftFill}
          />
          <path
            d="M0,0 L410,0 C465,75 485,155 445,235 C510,310 515,405 450,475 C515,550 495,660 430,730 C475,805 455,865 405,900 L0,900 Z"
            fill="#FFFFFF"
          />
        </svg>
      </motion.div>

      {/* Right Cloud Bank */}
      <motion.div
        initial={{ x: '0%' }}
        animate={{ x: isClosed ? '0%' : '108%' }}
        transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
        className="absolute inset-y-0 right-0 w-[62%]"
      >
        <svg
          viewBox="0 0 600 900"
          preserveAspectRatio="none"
          className="h-full w-full drop-shadow-[-14px_0_24px_rgba(30,58,138,0.12)]"
        >
          <path
            d="M600,0 L140,0 C90,80 60,145 95,230 C30,295 25,395 90,465 C25,540 35,650 105,720 C60,790 80,860 135,900 L600,900 Z"
            fill={rightFill}
          />
          <path
            d="M600,0 L190,0 C135,75 115,155 155,235 C90,310 85,405 150,475 C85,550 105,660 170,730 C125,805 145,865 195,900 L600,900 Z"
            fill="#FFFFFF"
          />
        </svg>
      </motion.div>
    </div>
  );
}
