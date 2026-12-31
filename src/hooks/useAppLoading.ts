import { useEffect, useState, useSyncExternalStore } from 'react';
import { ISLANDS } from '../data/islands';
import { navigationConfig } from '../data/navigationConfig';
import { projects } from '../data/projects';
import { skills } from '../data/skills';
import { experiences } from '../data/experience';
import { achievements } from '../data/achievements';
import { educations } from '../data/education';
import { journalArticles } from '../data/journal';
import { isWebGLAvailable } from '../utils/webgl';
import { worldLoading } from '../utils/worldLoading';

export interface LoadingStageInfo {
  id: string;
  label: string;
  description: string;
}

export const LOADING_STAGES: LoadingStageInfo[] = [
  {
    id: 'cloud-env',
    label: 'Preparing Cloud Environment',
    description: 'Initializing GPU WebGL context and atmospheric rendering pipeline',
  },
  {
    id: 'building-islands',
    label: 'Building Islands',
    description: 'Constructing Colombo Home Island, Lotus Tower, and 10 themed celestial bases',
  },
  {
    id: 'navigation',
    label: 'Setting Up Navigation',
    description: 'Calibrating orbital camera targets, top HUD, and bottom dock waypoints',
  },
  {
    id: 'portfolio-data',
    label: 'Loading Portfolio Data',
    description: 'Verifying software engineering projects, AWS leadership, and publications',
  },
  {
    id: 'almost-there',
    label: 'Almost There...',
    description: 'Performing final rendering checks and preparing entrance into Pamuda’s World',
  },
];

export interface AppLoadingState {
  progress: number;
  currentStageIndex: number;
  isReady: boolean;
  webGLSupported: boolean;
  error: string | null;
  retry: () => void;
}

/** Throws when a dataset the world is built from is missing. */
function verifyData() {
  if (!Array.isArray(ISLANDS) || ISLANDS.length < 11 || !ISLANDS.some((i) => i.id === 'home')) {
    throw new Error('Celestial archipelago configuration incomplete.');
  }
  if (!navigationConfig?.top || !navigationConfig.bottom) {
    throw new Error('Navigation HUD architecture corrupted.');
  }
  const isComplete =
    [projects, experiences, achievements, educations, journalArticles].every((list) => list.length > 0) &&
    Object.keys(skills).length > 0;
  if (!isComplete) throw new Error('Portfolio record datasets failed to initialize.');
}

function checkStart(): string | null {
  if (!isWebGLAvailable()) return 'WebGL 3D hardware acceleration is unavailable in your browser.';
  try {
    verifyData();
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : 'Unknown initialization error occurred.';
  }
}

/** Percentages reached once code, assets, shaders and first frames are done. */
const START = 6;
const CODE = 34;
const ASSETS = 66;
const COMPILED = 94;

/** Loading state of the real 3D world: download, textures, shader compilation, first frames. */
export function useAppLoading(): AppLoadingState {
  const { code, assets, compiled, ready, failed } = useSyncExternalStore(worldLoading.subscribe, worldLoading.get);
  const [startError] = useState(checkStart);
  const [progress, setProgress] = useState(START);
  const [isReady, setIsReady] = useState(false);

  const error = startError ?? (failed ? 'The 3D world could not be started on this device.' : null);

  let reached = START;
  let limit = CODE - 4;
  if (code) {
    reached = CODE + (ASSETS - CODE) * assets;
    limit = assets < 1 ? reached + 4 : COMPILED - 4;
  }
  if (compiled) reached = limit = COMPILED;
  if (ready) reached = limit = 100;

  // Catch up with the real state; while one long step runs, creep towards but never past its end
  useEffect(() => {
    if (error) return;
    const timer = window.setInterval(() => {
      setProgress((shown) => {
        if (shown < reached) return Math.min(reached, shown + Math.max(1, (reached - shown) * 0.25));
        return shown < limit ? shown + (limit - shown) * 0.012 : shown;
      });
    }, 40);
    return () => window.clearInterval(timer);
  }, [reached, limit, error]);

  const isComplete = progress >= 100;
  useEffect(() => {
    if (!isComplete) return;
    // A moment to see the finished bar
    const timer = window.setTimeout(() => setIsReady(true), 250);
    return () => window.clearTimeout(timer);
  }, [isComplete]);

  return {
    progress: Math.round(progress),
    currentStageIndex: progress < 20 ? 0 : progress < ASSETS ? 1 : progress < 78 ? 2 : progress < COMPILED ? 3 : 4,
    isReady,
    webGLSupported: startError === null,
    error,
    retry: () => window.location.reload(),
  };
}
