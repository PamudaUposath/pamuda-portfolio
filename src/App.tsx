import React, { useState, useEffect, useRef } from 'react';
import { Gamepad2 } from 'lucide-react';
import { World3D } from './components/3d/World3D';
import { CloudNavbar } from './components/ui/CloudNavbar';
import { HeroOverlay } from './components/ui/HeroOverlay';
import { IslandModal } from './components/ui/IslandModal';
import { JourneyModal } from './components/ui/JourneyModal';
import { CloudOpsGame } from './components/game/CloudOpsGame';
import { CloudSkillsConsole } from './components/interactive/CloudSkillsConsole';
import { CloudNavigationWheel } from './components/navigation/CloudNavigationWheel';
import { CloudBottomDock } from './components/navigation/CloudBottomDock';
import { CVViewerModal } from './components/ui/CVViewerModal';
import { CloudJournalModal } from './components/ui/CloudJournalModal';
import { EasterEggModal } from './components/ui/EasterEggModal';
import { LoadingScreen } from './components/ui/LoadingScreen';
import { CloudCursor } from './components/interactive/CloudCursor';
import { NavigationTourModal } from './components/navigation/NavigationTourModal';
import type { IslandId, CloudTheme } from './types';
import { WELCOME_NARRATION } from './data/welcome';
import { siteConfig } from './data/siteConfig';
import { ISLANDS } from './data/islands';
import { getInitialTheme, saveTheme } from './utils/themeTime';
import { prefersReducedMotion } from './utils/motion';

/** How long the recovered sky stays after the game is closed. */
const RECOVERY_VIEW_MS = 6000;

const INTRO_KEY = 'cloudverse_intro_played';

/** The 2D portfolio is a separate site. `replace` keeps the browser's Back button from looping. */
const openPortfolio2D = () => window.location.assign(siteConfig.portfolio2dUrl);

if (new URLSearchParams(window.location.search).get('mode') === '2d') {
  window.location.replace(siteConfig.portfolio2dUrl);
}

export function App() {
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search);
      if (p.get('mode') === '3d' || p.get('modal') || p.get('island')) {
        return false;
      }
    }
    return true;
  });
  const [showHero, setShowHero] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search);
      if (p.get('mode') === '3d' || p.get('modal') || p.get('island')) {
        return false;
      }
    }
    return true;
  });
  const [activeIsland, setActiveIsland] = useState<IslandId | null>(null);
  const [hoveredIsland, setHoveredIsland] = useState<IslandId | null>(null);

  // Modals state
  const [isGameOpen, setIsGameOpen] = useState<boolean>(false);
  const [isJourneyOpen, setIsJourneyOpen] = useState<boolean>(false);
  const [isSkillsConsoleOpen, setIsSkillsConsoleOpen] = useState<boolean>(false);
  const [isCVOpen, setIsCVOpen] = useState<boolean>(false);
  const [isJournalOpen, setIsJournalOpen] = useState<boolean>(false);
  const [isEasterEggOpen, setIsEasterEggOpen] = useState<boolean>(false);
  const [isNavWheelOpen, setIsNavWheelOpen] = useState<boolean>(false);
  const [isTourOpen, setIsTourOpen] = useState<boolean>(false);
  const [isIntroPlaying, setIsIntroPlaying] = useState<boolean>(false);

  // Check if first-time visitor to offer interactive 3D navigation tour
  const [hasSeenTour, setHasSeenTour] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('cloudverse_navigation_tour_seen') === 'true';
    }
    return true;
  });

  // Check if any popup or modal dialog is currently open on top of the 3D scene
  const isAnyModalOpen =
    isGameOpen ||
    isJourneyOpen ||
    isSkillsConsoleOpen ||
    isCVOpen ||
    isJournalOpen ||
    isEasterEggOpen ||
    isNavWheelOpen;

  // Day or night, for the whole world
  const [theme, setTheme] = useState<CloudTheme>(getInitialTheme);

  const handleThemeChange = (newTheme: CloudTheme) => {
    setTheme(newTheme);
    saveTheme(newTheme);
    setIsCelebrating(false);
  };

  // SRE Incident State (Alters 3D sky lighting dynamically)
  const [isIncidentActive, setIsIncidentActive] = useState<boolean>(false);
  const [isResolved, setIsResolved] = useState<boolean>(false);
  // The recovered sky, until a moment after the game is closed; then the chosen view returns
  const [isCelebrating, setIsCelebrating] = useState<boolean>(false);

  useEffect(() => {
    if (!isCelebrating || isGameOpen) return;
    const timer = setTimeout(() => setIsCelebrating(false), RECOVERY_VIEW_MS);
    return () => clearTimeout(timer);
  }, [isCelebrating, isGameOpen]);

  // Recorded welcome narration. Its script is kept in data/welcome.ts
  const [isAudioPlaying, setIsAudioPlaying] = useState<boolean>(false);
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(true); // Initial state on page load is Muted
  const narrationRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    // Deep linking & quick parameter routing
    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get('mode');
    if (modeParam === '3d') {
      setShowHero(false);
      setIsLoading(false);
    }
    const islandParam = params.get('island');
    if (islandParam) {
      setActiveIsland(islandParam as IslandId);
      setShowHero(false);
      setIsLoading(false);
    }
    const modalParam = params.get('modal');
    if (modalParam) {
      setIsLoading(false);
      setShowHero(false);
      if (modalParam === 'skills') setIsSkillsConsoleOpen(true);
      if (modalParam === 'journal') setIsJournalOpen(true);
      if (modalParam === 'cv') setIsCVOpen(true);
      if (modalParam === 'game') setIsGameOpen(true);
      if (modalParam === 'journey') setIsJourneyOpen(true);
      if (modalParam === 'easteregg') setIsEasterEggOpen(true);
      if (modalParam === 'tour') setIsTourOpen(true);
    }

    return () => {
      narrationRef.current?.pause();
    };
  }, []);

  const stopNarration = () => {
    narrationRef.current?.pause();
    setIsAudioPlaying(false);
    setIsAudioMuted(true);
  };

  const startNarration = () => {
    // Loaded on first use, so visitors who never unmute do not download it
    if (!narrationRef.current) {
      narrationRef.current = new Audio(WELCOME_NARRATION.src);
      narrationRef.current.onended = stopNarration;
      narrationRef.current.onerror = stopNarration;
    }
    narrationRef.current.currentTime = 0;
    setIsAudioPlaying(true);
    setIsAudioMuted(false);
    // Being paused before it starts also rejects, and needs nothing more
    narrationRef.current.play().catch((error: DOMException) => error.name !== 'AbortError' && stopNarration());
  };

  // Single unified audio toggle:
  // - If muted: Unmutes and starts welcome narration fresh from the beginning.
  // - If unmuted: Mutes and stops narration immediately.
  // - When unmuted again: starts script from the beginning.
  const toggleMute = () => (isAudioMuted ? startNarration() : stopNarration());

  const toggleAudio = toggleMute;
  const replayAudio = startNarration;

  const handleSelectIsland = (id: IslandId | null) => {
    setActiveIsland(id);
    setShowHero(false);
  };

  // If first-time visitor enters 3D mode, launch the navigation tour automatically
  const offerTour = () => {
    if (!hasSeenTour) {
      setIsTourOpen(true);
      setHasSeenTour(true);
    }
  };

  const handleEnter3D = () => {
    setShowHero(false);
    // The arrival flight plays once per session, and never for visitors who prefer less motion
    if (!prefersReducedMotion() && sessionStorage.getItem(INTRO_KEY) !== 'true') {
      sessionStorage.setItem(INTRO_KEY, 'true');
      setIsIntroPlaying(true);
    } else {
      offerTour();
    }
  };

  const handleIntroEnd = () => {
    setIsIntroPlaying(false);
    offerTour();
  };

  const handleStartTour = () => {
    setShowHero(false);
    setIsTourOpen(true);
    setHasSeenTour(true);
  };

  const hoveredIslandData = hoveredIsland
    ? ISLANDS.find((i) => i.id === hoveredIsland)
    : null;

  return (
    <div className="relative w-full h-screen overflow-hidden font-body text-slate-100 bg-slate-950">
      {/* Loading Screen with WebGL Fallback and Skip-to-2D */}
      {isLoading && (
        <LoadingScreen
          onEnter={() => setIsLoading(false)}
          onSkipTo2D={openPortfolio2D}
        />
      )}

      {/* Top Navigation HUD */}
      <CloudNavbar
        activeIsland={activeIsland}
        onSelectIsland={handleSelectIsland}
        onOpenGame={() => setIsGameOpen(true)}
        onOpenJourney={() => setIsJourneyOpen(true)}
        onToggleHero={() => setShowHero(!showHero)}
        showHero={showHero}
        isIncidentActive={isIncidentActive}
        isResolved={isResolved}
        isAudioPlaying={isAudioPlaying}
        isAudioMuted={isAudioMuted}
        onToggleAudio={toggleAudio}
        onReplayAudio={replayAudio}
        onToggleMute={toggleMute}
        theme={theme}
        onThemeChange={handleThemeChange}
        onOpenSkillsConsole={() => setIsSkillsConsoleOpen(true)}
        onOpenJournal={() => setIsJournalOpen(true)}
        onOpenCV={() => setIsCVOpen(true)}
        onOpenTour={() => setIsTourOpen(true)}
      />

      {/* 3D CLOUDVERSE EXPLORER */}
      <main className="relative w-full h-full overflow-hidden" id="main-content">
        <h1 className="sr-only">
          Pamuda's World: Interactive 3D Cloud Portfolio by Pamuda U. de A. Goonatilake
        </h1>

        {/* Three.js R3F Canvas */}
        <World3D
          isLoading={isLoading}
          onSkipTo2D={openPortfolio2D}
          activeIsland={activeIsland}
          onSelectIsland={handleSelectIsland}
          isIncidentActive={isIncidentActive}
          isResolved={isCelebrating}
          onHoverIsland={setHoveredIsland}
          showLabels={!showHero && !isAnyModalOpen && !isIntroPlaying}
          theme={theme}
          showHero={showHero}
          playIntro={isIntroPlaying}
          onIntroEnd={handleIntroEnd}
        />

        {/* Custom Cloud-Inspired Mist Cursor */}
        <CloudCursor
          isHoveringIsland={hoveredIsland !== null}
          enabled={!isAnyModalOpen}
        />

        {/* Opening Hero Overlay (Non-intrusive) */}
        {showHero && (
          <HeroOverlay
            onEnter3D={handleEnter3D}
            onOpenJourney={() => setIsJourneyOpen(true)}
            onStartTour={handleStartTour}
          />
        )}

        {/* Radial Navigation Wheel (Active in 3D Mode, Left Side) */}
        {!showHero && (
          <CloudNavigationWheel
            isOpen={isNavWheelOpen}
            onOpenChange={setIsNavWheelOpen}
            onSelectIsland={handleSelectIsland}
            onReturnOverview={() => setActiveIsland(null)}
            onOpenSkillsConsole={() => setIsSkillsConsoleOpen(true)}
            onOpenGame={() => setIsGameOpen(true)}
            onOpenCV={() => setIsCVOpen(true)}
            onOpenJournal={() => setIsJournalOpen(true)}
            onOpenTour={() => setIsTourOpen(true)}
            activeIsland={activeIsland}
          />
        )}

        {/* Floating Bottom-Centre Navigation Dock (Remaining 6 Islands) */}
        {!showHero && (
          <CloudBottomDock
            activeIsland={activeIsland}
            onSelectIsland={handleSelectIsland}
          />
        )}

        {/* Bottom Right: Single Dedicated Play CloudOps Game Button */}
        {!showHero && (
          <div className="fixed bottom-4 right-3 sm:bottom-6 sm:right-6 z-40 select-none pointer-events-auto">
            <button
              onClick={() => setIsGameOpen(true)}
              className={`glass-panel p-2.5 sm:px-4 sm:py-3 rounded-2xl border shadow-xl flex items-center gap-2.5 transition-all duration-300 group hover:scale-105 active:scale-95 ${
                isResolved
                  ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/50 hover:bg-emerald-900/90 shadow-emerald-500/20'
                  : isIncidentActive
                  ? 'bg-rose-950/85 text-rose-200 border-rose-500/60 alert-pulse shadow-rose-500/30'
                  : 'bg-slate-950/80 text-amber-300 border-amber-500/40 hover:border-amber-400 hover:bg-slate-900 shadow-amber-500/15'
              }`}
              title="Play CloudOps Game - Interactive SRE Incident Simulation"
              aria-label="Play CloudOps Game"
            >
              <div
                className={`w-7 h-7 rounded-xl flex items-center justify-center shadow-md transition-transform group-hover:rotate-12 ${
                  isResolved
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : isIncidentActive
                    ? 'bg-rose-500 text-white font-bold'
                    : 'bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 font-bold'
                }`}
              >
                <Gamepad2 className="w-4 h-4" />
              </div>
              <div className="text-left hidden sm:block">
                <div className="text-xs font-bold font-display text-white group-hover:text-amber-200 flex items-center gap-1.5">
                  Play CloudOps Game
                  {isIncidentActive && <span className="w-2 h-2 rounded-full bg-rose-400 animate-ping" />}
                </div>
                <div className="text-[10px] font-mono text-slate-400">
                  {isResolved ? 'System Operational' : isIncidentActive ? 'Active Incident' : 'SRE Simulator'}
                </div>
              </div>
            </button>
          </div>
        )}

        {/* Island Detail Drawer (suppressed while navigation tour is active so background remains clear) */}
        <IslandModal
          islandId={!isTourOpen ? activeIsland : null}
          onClose={() => setActiveIsland(null)}
          onOpenJourney={() => {
            setActiveIsland(null);
            setIsJourneyOpen(true);
          }}
        />
      </main>

      {/* Interactive Cloud Skills Workstation Console */}
      <CloudSkillsConsole
        isOpen={isSkillsConsoleOpen}
        onClose={() => setIsSkillsConsoleOpen(false)}
        onSelectProject={(project) => {
          setIsSkillsConsoleOpen(false);
          // Can fast jump to projects island or view mode
          setActiveIsland('projects');
          setShowHero(false);
        }}
      />

      {/* Verified CV Viewer Modal */}
      <CVViewerModal
        isOpen={isCVOpen}
        onClose={() => setIsCVOpen(false)}
      />

      {/* Cloud Journal (Research & Publications) Modal */}
      <CloudJournalModal
        isOpen={isJournalOpen}
        onClose={() => setIsJournalOpen(false)}
      />

      {/* Hidden Sri Lankan Discovery Easter Egg Modal */}
      <EasterEggModal
        isOpen={isEasterEggOpen}
        onClose={() => setIsEasterEggOpen(false)}
        onOpenJourney={() => {
          setIsEasterEggOpen(false);
          setIsJourneyOpen(true);
        }}
      />

      {/* CloudOps SRE Simulation Modal */}
      <CloudOpsGame
        isOpen={isGameOpen}
        onClose={() => {
          setIsGameOpen(false);
          // Restore selected theme cleanly after incident simulation
          setIsIncidentActive(false);
        }}
        onIncidentStarted={() => {
          setIsIncidentActive(true);
          setIsCelebrating(false);
          setIsResolved(false);
        }}
        onIncidentResolved={() => {
          setIsResolved(true);
          setIsCelebrating(true);
          setIsIncidentActive(false);
        }}
        isResolved={isResolved}
      />

      {/* Personal Journey Modal: From Sri Lanka to the Cloud */}
      <JourneyModal
        isOpen={isJourneyOpen}
        onClose={() => setIsJourneyOpen(false)}
      />

      {/* Guided 3D Navigation Tour for 1st-Time Visitors & Mobile Exploration */}
      <NavigationTourModal
        isOpen={isTourOpen}
        onClose={() => setIsTourOpen(false)}
        onSelectIsland={handleSelectIsland}
      />
    </div>
  );
}

export default App;
