import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import {
  CAMPUS_LANDMARKS,
  type CampusLandmark,
  type LandmarkCategory,
} from './data/campusData';
import { CampusSceneManager, type ProjectedLabel } from './three/CampusScene';
import { campusAudio } from './three/audio';
import { ControlDock } from './components/ControlDock';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<CampusSceneManager | null>(null);
  const labelElementsRef = useRef<Record<string, HTMLButtonElement | null>>({});

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cameraLocked, setCameraLocked] = useState(false);
  const [category, setCategory] = useState<LandmarkCategory>('all');
  const [timeOfDay, setTimeOfDay] = useState(0.12);
  const [showLabels, setShowLabels] = useState(true);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showRefMap, setShowRefMap] = useState(false);

  const selectedLandmark = useMemo(
    () => CAMPUS_LANDMARKS.find((l) => l.id === selectedId) ?? null,
    [selectedId]
  );

  // Store latest showLabels/category in refs for 60fps label projection callback
  const showLabelsRef = useRef(showLabels);
  showLabelsRef.current = showLabels;
  const categoryRef = useRef(category);
  categoryRef.current = category;

  const handleSelectById = useCallback((id: string | null) => {
    if (!id) {
      setSelectedId(null);
      setCameraLocked(false);
      return;
    }
    const landmark = CAMPUS_LANDMARKS.find((l) => l.id === id);
    if (!landmark) return;

    setSelectedId(id);
    setCameraLocked(true);
    sceneRef.current?.focusLandmark(landmark);
    campusAudio.playSelectChime();
  }, []);

  const handleProjectLabels = useCallback((projected: ProjectedLabel[]) => {
    const labelsOn = showLabelsRef.current;
    const activeCat = categoryRef.current;

    for (const item of projected) {
      const el = labelElementsRef.current[item.id];
      if (!el) continue;

      const lm = CAMPUS_LANDMARKS.find((l) => l.id === item.id);
      const matchesCategory = activeCat === 'all' || lm?.category === activeCat;

      if (!labelsOn || !item.visible || !matchesCategory) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
      } else {
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
        el.style.transform = `translate3d(${item.x}px, ${item.y}px, 0) translate(-50%, -100%)`;
      }
    }
  }, []);

  // Mount Three.js scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const manager = new CampusSceneManager(container, {
      onSelectLandmark: (id) => handleSelectById(id),
      onCameraUnlocked: () => setCameraLocked(false),
      onProjectLabels: handleProjectLabels,
    });
    sceneRef.current = manager;

    return () => {
      manager.dispose();
      sceneRef.current = null;
    };
  }, [handleProjectLabels, handleSelectById]);

  // Keyboard shortcut 'H' to toggle HUD dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        setShowRefMap(false);
        setCameraLocked(false);
        sceneRef.current?.unlockCamera();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectLandmark = (lm: CampusLandmark) => {
    setSelectedId(lm.id);
    setCameraLocked(true);
    sceneRef.current?.focusLandmark(lm);
    campusAudio.playSelectChime();
  };

  const handleUnlockCamera = () => {
    sceneRef.current?.unlockCamera();
    setCameraLocked(false);
  };

  const handleResetOverview = () => {
    setSelectedId(null);
    setCameraLocked(false);
    campusAudio.stopSpeech();
    sceneRef.current?.resetOverview();
  };

  const handleTimeOfDayChange = (val: number) => {
    const prevNight = timeOfDay >= 0.65;
    const nextNight = val >= 0.65;
    setTimeOfDay(val);
    sceneRef.current?.setTimeOfDay(val);
    if (prevNight !== nextNight) {
      campusAudio.playModeSwitch(nextNight);
    }
  };

  const handleToggleAudio = () => {
    const next = !audioEnabled;
    setAudioEnabled(next);
    campusAudio.setEnabled(next);
  };

  const handleSpeakSelected = () => {
    if (!selectedLandmark) return;
    campusAudio.speakThai(
      `${selectedLandmark.name} ${selectedLandmark.description}`
    );
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950">
      {/* Isolated WebGL Viewport Container */}
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full"
        aria-label="แผนที่โรงเรียน 3 มิติ วิทยาลัยเทคโนโลยีพณิชยการเชียงใหม่"
      />

      {/* Top-Left Minimal School Title Badge (No backdrop-filter, no pulsing dots) */}
      <header className="pointer-events-none fixed top-4 left-4 z-10 max-w-[min(460px,90vw)]">
        <div className="pointer-events-auto rounded-xl border border-white/15 bg-slate-900/90 px-4 py-2.5 shadow-lg">
          <h1 className="font-display text-sm font-semibold tracking-tight text-white sm:text-base">
            วิทยาลัยเทคโนโลยีพณิชยการเชียงใหม่
          </h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-300">
            <span>แผนที่ 3 มิติ (Interactive 3D)</span>
            <span aria-hidden="true">·</span>
            <span>ลากหมุน 360° / ซูม / คลิกป้ายชื่ออาคาร</span>
          </div>
        </div>
      </header>

      {/* Projected 3D-to-2D Floating Thai Labels */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {CAMPUS_LANDMARKS.map((lm) => {
          const isSelected = selectedId === lm.id;
          return (
            <button
              key={lm.id}
              ref={(el) => {
                labelElementsRef.current[lm.id] = el;
              }}
              type="button"
              onClick={() => handleSelectLandmark(lm)}
              style={{ opacity: 0 }}
              className={`absolute top-0 left-0 flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium shadow-md transition-colors duration-150 whitespace-nowrap ${
                isSelected
                  ? 'z-20 border-amber-300 bg-slate-950/95 text-amber-200 ring-2 ring-amber-400/50'
                  : 'border-white/20 bg-slate-900/90 text-slate-100 hover:border-sky-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span
                className="inline-block h-2 w-2 shrink-0 rounded-sm"
                style={{ backgroundColor: lm.roofColorHex }}
              />
              <span>{lm.shortName}</span>
            </button>
          );
        })}
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <ControlDock
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((p) => !p)}
        category={category}
        onCategoryChange={setCategory}
        selectedLandmark={selectedLandmark}
        onSelectLandmark={handleSelectLandmark}
        onClearSelection={() => {
          setSelectedId(null);
          handleUnlockCamera();
          campusAudio.stopSpeech();
        }}
        cameraLocked={cameraLocked}
        onUnlockCamera={handleUnlockCamera}
        onResetOverview={handleResetOverview}
        timeOfDay={timeOfDay}
        onTimeOfDayChange={handleTimeOfDayChange}
        showLabels={showLabels}
        onToggleLabels={() => setShowLabels((p) => !p)}
        audioEnabled={audioEnabled}
        onToggleAudio={handleToggleAudio}
        onSpeakSelected={handleSpeakSelected}
        onOpenReferenceMap={() => setShowRefMap(true)}
      />

      {/* Reference 2D Campus Map Modal */}
      {showRefMap && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4"
          onClick={() => setShowRefMap(false)}
        >
          <div
            className="relative w-full max-w-3xl rounded-2xl border border-white/15 bg-slate-900 p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-semibold text-white">
                  ผังโรงเรียนต้นฉบับ (ภาพอ้างอิง)
                </h2>
                <p className="text-xs text-slate-400">
                  วิทยาลัยเทคโนโลยีพณิชยการเชียงใหม่ · เปรียบเทียบตำแหน่งอาคารกับแผนที่ 3 มิติ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRefMap(false)}
                aria-label="ปิดหน้าต่างผังอ้างอิง"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-hidden rounded-xl border border-white/10 bg-white">
              <img
                src="/assets/aistudio/image_5ad3a94e.png"
                alt="ผังอาคารสถาบันเทคโนโลยีพณิชยการเชียงใหม่"
                className="h-auto w-full object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
