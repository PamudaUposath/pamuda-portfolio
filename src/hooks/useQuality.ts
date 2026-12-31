import { useSyncExternalStore } from 'react';

export type QualityTier = 'low' | 'medium' | 'high';
export type QualityChoice = QualityTier | 'auto';

export interface QualitySettings {
  maxDpr: number;
  shadowMapSize: number;
  /** Shadows are redrawn every this many frames; the islands drift too slowly for it to show. */
  shadowInterval: number;
  ambientOcclusion: boolean;
  depthOfField: boolean;
  /** Share of full resolution the cloud sea is marched at, and its step count. */
  cloudResolution: number;
  cloudSteps: number;
  /** Share of shrubs and grass that is drawn. Trees and palms always are. */
  planting: number;
  /** Share of the loose cloud wisps that is drawn. */
  wisps: number;
  /** A true mirror image in Home's lagoon; otherwise only its drawn-out lights. */
  planarReflection: boolean;
  /** Mesh density of Home's terrain. */
  homeDetail: number;
}

export const QUALITY: Record<QualityTier, QualitySettings> = {
  high: { maxDpr: 1.75, shadowMapSize: 2048, shadowInterval: 2, ambientOcclusion: true, depthOfField: true, cloudResolution: 0.5, cloudSteps: 72, planting: 1, wisps: 1, planarReflection: true, homeDetail: 1 },
  medium: { maxDpr: 1.25, shadowMapSize: 2048, shadowInterval: 3, ambientOcclusion: true, depthOfField: false, cloudResolution: 0.4, cloudSteps: 48, planting: 0.55, wisps: 0.6, planarReflection: false, homeDetail: 0.8 },
  low: { maxDpr: 1, shadowMapSize: 1024, shadowInterval: 4, ambientOcclusion: false, depthOfField: false, cloudResolution: 0.3, cloudSteps: 32, planting: 0.2, wisps: 0.3, planarReflection: false, homeDetail: 0.6 },
};

const TIERS: QualityTier[] = ['low', 'medium', 'high'];
const STORAGE_KEY = 'cloudverse-quality';

const isMobile = () =>
  typeof window !== 'undefined' && (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768);

function readChoice(): QualityChoice {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'auto' || TIERS.includes(saved as QualityTier)) return saved as QualityChoice;
  } catch {
    // Storage can be blocked; automatic quality works without it
  }
  return 'auto';
}

let choice: QualityChoice = readChoice();
let measured: QualityTier = isMobile() ? 'low' : 'high';
/** Tiers this device could not keep up with; never tried twice, so quality does not flip back and forth. */
const tooSlow = new Set<QualityTier>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

export const qualityStore = {
  getChoice: () => choice,
  getTier: (): QualityTier => (choice === 'auto' ? measured : choice),
  setChoice(next: QualityChoice) {
    choice = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // The choice then lasts for this visit only
    }
    emit();
  },
  /** Moves the automatic tier one step down (-1) or up (+1) after measuring the frame rate. */
  step(direction: 1 | -1) {
    const next = TIERS[TIERS.indexOf(measured) + direction];
    if (!next || (direction === 1 && (tooSlow.has(next) || (isMobile() && next === 'high')))) return;
    if (direction === -1) tooSlow.add(measured);
    measured = next;
    emit();
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export const useQualityTier = () => useSyncExternalStore(qualityStore.subscribe, qualityStore.getTier);
export const useQualityChoice = () => useSyncExternalStore(qualityStore.subscribe, qualityStore.getChoice);
export const useQuality = () => QUALITY[useQualityTier()];
