import React from 'react';
import {
  Sun,
  Moon,
  Sunset,
  Compass,
  Unlock,
  Tags,
  Volume2,
  VolumeX,
  ChevronDown,
  ChevronUp,
  Map as MapIcon,
  Speech,
  X,
} from 'lucide-react';
import {
  CAMPUS_LANDMARKS,
  type CampusLandmark,
  type LandmarkCategory,
} from '../data/campusData';

interface ControlDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  category: LandmarkCategory;
  onCategoryChange: (cat: LandmarkCategory) => void;
  selectedLandmark: CampusLandmark | null;
  onSelectLandmark: (landmark: CampusLandmark) => void;
  onClearSelection: () => void;
  cameraLocked: boolean;
  onUnlockCamera: () => void;
  onResetOverview: () => void;
  timeOfDay: number;
  onTimeOfDayChange: (val: number) => void;
  showLabels: boolean;
  onToggleLabels: () => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  onSpeakSelected: () => void;
  onOpenReferenceMap: () => void;
}

const CATEGORIES: Array<{ id: LandmarkCategory; label: string }> = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'academic', label: 'อาคารเรียน' },
  { id: 'sports', label: 'สนามกีฬาและเสาธง' },
  { id: 'entrance', label: 'ประตูและถนน' },
];

export const ControlDock: React.FC<ControlDockProps> = ({
  collapsed,
  onToggleCollapse,
  category,
  onCategoryChange,
  selectedLandmark,
  onSelectLandmark,
  onClearSelection,
  cameraLocked,
  onUnlockCamera,
  onResetOverview,
  timeOfDay,
  onTimeOfDayChange,
  showLabels,
  onToggleLabels,
  audioEnabled,
  onToggleAudio,
  onSpeakSelected,
  onOpenReferenceMap,
}) => {
  const filteredLandmarks =
    category === 'all'
      ? CAMPUS_LANDMARKS
      : CAMPUS_LANDMARKS.filter((l) => l.category === category);

  const isNight = timeOfDay >= 0.65;
  const isSunset = timeOfDay >= 0.35 && timeOfDay < 0.65;
  const timeLabel = isNight ? 'กลางคืน' : isSunset ? 'ยามเย็น' : 'กลางวัน';

  return (
    <div
      className={`pointer-events-none fixed bottom-5 left-1/2 z-20 flex w-[min(940px,95vw)] -translate-x-1/2 flex-col items-center transition-transform duration-300 ease-out ${
        collapsed ? 'translate-y-[calc(100%-30px)]' : 'translate-y-0'
      }`}
    >
      {/* Collapse / Expand Handle attached cleanly to top edge */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-label={collapsed ? 'แสดงแผงควบคุม' : 'ซ่อนแผงควบคุม'}
        className="pointer-events-auto mb-1.5 flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/15 bg-slate-900/95 px-3.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-400"
      >
        {collapsed ? (
          <>
            <ChevronUp className="h-3.5 w-3.5" />
            <span>แสดงแผงควบคุม</span>
          </>
        ) : (
          <>
            <ChevronDown className="h-3.5 w-3.5" />
            <span>ซ่อนแผงควบคุม</span>
          </>
        )}
      </button>

      {/* Main Dock Surface (Solid/Semi-opaque rgba — zero backdrop-filter over WebGL) */}
      <div className="pointer-events-auto w-full rounded-2xl border border-white/15 bg-slate-900/95 p-3.5 shadow-2xl">
        {/* Selected Building Detail Strip (when a building is focused) */}
        {selectedLandmark && (
          <div className="mb-3 flex flex-col gap-2 border-b border-white/10 pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span
                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm"
                  style={{ backgroundColor: selectedLandmark.roofColorHex }}
                />
                <span>{selectedLandmark.zone}</span>
                {selectedLandmark.floors && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{selectedLandmark.floors}</span>
                  </>
                )}
              </div>
              <h2 className="font-display truncate text-base font-semibold text-white">
                {selectedLandmark.name}
              </h2>
              <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-300">
                {selectedLandmark.description}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {audioEnabled && (
                <button
                  type="button"
                  onClick={onSpeakSelected}
                  className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 hover:text-white whitespace-nowrap shrink-0"
                >
                  <Speech className="h-3.5 w-3.5 text-sky-400" />
                  <span>ฟังเสียงบรรยาย</span>
                </button>
              )}
              {cameraLocked && (
                <button
                  type="button"
                  onClick={onUnlockCamera}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0"
                >
                  <Unlock className="h-3.5 w-3.5" />
                  <span>ปลดล็อกกล้อง</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClearSelection}
                aria-label="ปิดรายละเอียด"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-800 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Row 1: Category Filter + Time of Day + Utility Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Category Segmented Tabs */}
          <div
            role="tablist"
            aria-label="หมวดหมู่อาคาร"
            className="flex items-center gap-1 rounded-lg bg-slate-800/90 p-1"
          >
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={category === cat.id}
                onClick={() => onCategoryChange(cat.id)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  category === cat.id
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Day / Sunset / Night Slider & Quick Toggle */}
          <div className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-slate-800/80 px-3 py-1.5">
            <button
              type="button"
              onClick={() => onTimeOfDayChange(isNight ? 0.12 : 0.94)}
              className="flex items-center gap-1.5 text-xs font-medium text-slate-100 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0"
              title="สลับกลางวัน / กลางคืน"
            >
              {isNight ? (
                <Moon className="h-3.5 w-3.5 text-indigo-300" />
              ) : isSunset ? (
                <Sunset className="h-3.5 w-3.5 text-amber-400" />
              ) : (
                <Sun className="h-3.5 w-3.5 text-amber-300" />
              )}
              <span className="w-14 text-left">{timeLabel}</span>
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(timeOfDay * 100)}
              onChange={(e) => onTimeOfDayChange(Number(e.target.value) / 100)}
              aria-label="ปรับช่วงเวลากลางวันและกลางคืน"
              className="h-1.5 w-24 cursor-pointer accent-amber-400 sm:w-28"
            />
          </div>

          {/* Utility Buttons: Overview, Labels, Audio, Reference Map */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onResetOverview}
              className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 hover:text-white whitespace-nowrap shrink-0"
              title="กลับสู่มุมมองภาพรวม"
            >
              <Compass className="h-3.5 w-3.5 text-sky-400" />
              <span className="hidden sm:inline">ภาพรวม</span>
            </button>

            <button
              type="button"
              onClick={onToggleLabels}
              aria-pressed={showLabels}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                showLabels
                  ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                  : 'border-white/15 bg-slate-800 text-slate-300 hover:text-white'
              }`}
              title="แสดงหรือซ่อนป้ายชื่อบนแผนที่"
            >
              <Tags className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">ป้ายชื่อ</span>
            </button>

            <button
              type="button"
              onClick={onToggleAudio}
              aria-pressed={audioEnabled}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                audioEnabled
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-white/15 bg-slate-800 text-slate-400 hover:text-white'
              }`}
              title="เปิด/ปิดเสียงเอฟเฟกต์และเสียงบรรยาย"
            >
              {audioEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span className="hidden md:inline">เสียง</span>
            </button>

            <button
              type="button"
              onClick={onOpenReferenceMap}
              className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 hover:text-white whitespace-nowrap shrink-0"
              title="ดูภาพแผนที่ผังโรงเรียนต้นฉบับ"
            >
              <MapIcon className="h-3.5 w-3.5 text-amber-300" />
              <span className="hidden md:inline">ผังอ้างอิง</span>
            </button>
          </div>
        </div>

        {/* Row 2: Scrollable Building Selector Buttons */}
        <div className="no-scrollbar mt-2.5 flex items-center gap-1.5 overflow-x-auto pt-1">
          {filteredLandmarks.map((lm) => {
            const active = selectedLandmark?.id === lm.id;
            return (
              <button
                key={lm.id}
                type="button"
                onClick={() => onSelectLandmark(lm)}
                className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-sky-400 bg-sky-500/25 text-white font-semibold'
                    : 'border-white/10 bg-slate-800/75 text-slate-300 hover:border-white/25 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span
                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm"
                  style={{ backgroundColor: lm.roofColorHex }}
                />
                <span>{lm.shortName}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
