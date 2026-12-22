import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  CloudTransition,
  type CloudAccent,
  type CloudPhase,
} from '../components/ui/CloudTransition';

interface CloudTransitionContextValue {
  phase: CloudPhase;
  accent: CloudAccent;
  setPhase: (phase: CloudPhase) => void;
  setAccent: (accent: CloudAccent) => void;
  /**
   * Forward full-screen lightspeed warp into the world (used on login).
   * Holds smoothly at peak lightspeed until `callback` (login auth) completes,
   * so the Login screen NEVER flashes twice before entering the world.
   */
  triggerWarpInAndRun: (
    callback: () => Promise<void> | void,
    accent?: CloudAccent
  ) => Promise<void>;
  /** Reverse full-screen lightspeed warp out of the world, then runs callback (used on logout) */
  triggerWarpOutAndRun: (
    callback: () => Promise<void> | void,
    accent?: CloudAccent
  ) => Promise<void>;
}

const CloudTransitionContext = createContext<CloudTransitionContextValue | undefined>(undefined);

/**
 * Global provider hosting the persistent 60fps 3D Canvas Lightspeed Small-Cloud Warp overlay
 * above both LoginPage and GameHUD so login & logout animations play seamlessly across auth swaps.
 */
export function CloudTransitionProvider({ children }: { children: ReactNode }) {
  const [phase, setPhaseState] = useState<CloudPhase>('closed');
  const [accent, setAccent] = useState<CloudAccent>('student');
  const [warpRunId, setWarpRunId] = useState(0);
  const timerRef = useRef<number | null>(null);
  const openIdleTimerRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (openIdleTimerRef.current !== null) {
      window.clearTimeout(openIdleTimerRef.current);
      openIdleTimerRef.current = null;
    }
  };

  useEffect(() => clearTimers, []);

  const setPhase = useCallback((nextPhase: CloudPhase) => {
    clearTimers();
    if (nextPhase === 'warp-in' || nextPhase === 'warp-out') {
      setWarpRunId((id) => id + 1);
    }
    setPhaseState(nextPhase);

    // When opening from closed clouds, settle cleanly to idle once clouds finish clearing
    if (nextPhase === 'open') {
      openIdleTimerRef.current = window.setTimeout(() => {
        setPhaseState('idle');
      }, 820);
    }
  }, []);

  const triggerWarpInAndRun = useCallback(
    async (callback: () => Promise<void> | void, nextAccent?: CloudAccent) => {
      clearTimers();
      if (nextAccent) {
        setAccent(nextAccent);
      }
      // 1. Enter lightspeed forward warp — fills whole screen and HOLDS continuously
      setWarpRunId((id) => id + 1);
      setPhaseState('warp-in');

      // 2. Wait until the cloud tunnel reaches full-screen coverage (~440ms) BEFORE swapping auth state
      await new Promise<void>((resolve) => {
        timerRef.current = window.setTimeout(resolve, 440);
      });

      // 3. Run login while continuously flying through peak lightspeed clouds (never flashes LoginPage twice!)
      try {
        await callback();
      } catch (err) {
        // Auth failed: cleanly clear clouds back to LoginPage without getting stuck
        clearTimers();
        setPhaseState('breakthrough');
        openIdleTimerRef.current = window.setTimeout(() => {
          setPhaseState('idle');
        }, 420);
        throw err;
      }

      // 4. Give Dashboard a brief beat to paint behind full clouds, then breakthrough into the world!
      await new Promise<void>((resolve) => {
        timerRef.current = window.setTimeout(resolve, 100);
      });
      setPhaseState('breakthrough');
      openIdleTimerRef.current = window.setTimeout(() => {
        setPhaseState('idle');
      }, 640);
    },
    []
  );

  const triggerWarpOutAndRun = useCallback(
    async (callback: () => Promise<void> | void, nextAccent?: CloudAccent) => {
      clearTimers();
      if (nextAccent) {
        setAccent(nextAccent);
      }
      // 1. Reverse lightspeed: stretched cloud streaks slam INWARD across the whole screen & puff up
      setWarpRunId((id) => id + 1);
      setPhaseState('warp-out');
      await new Promise<void>((resolve) => {
        timerRef.current = window.setTimeout(resolve, 680);
      });
      // 2. Perform logout while viewport is fully shrouded in clouds
      await callback();
      // 3. Part the clouds forward into the Login portal, then settle to idle
      timerRef.current = window.setTimeout(() => {
        setPhaseState('open');
        openIdleTimerRef.current = window.setTimeout(() => {
          setPhaseState('idle');
        }, 820);
      }, 160);
    },
    []
  );

  return (
    <CloudTransitionContext.Provider
      value={{
        phase,
        accent,
        setPhase,
        setAccent,
        triggerWarpInAndRun,
        triggerWarpOutAndRun,
      }}
    >
      {children}
      <CloudTransition phase={phase} accent={accent} warpRunId={warpRunId} />
    </CloudTransitionContext.Provider>
  );
}

export function useCloudTransition(): CloudTransitionContextValue {
  const ctx = useContext(CloudTransitionContext);
  if (!ctx) {
    throw new Error('useCloudTransition must be used within CloudTransitionProvider');
  }
  return ctx;
}
