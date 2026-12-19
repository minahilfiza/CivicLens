// Displays uploaded civic issue image with scaled [ymin, xmin, ymax, xmax] (0–1000) AI bounding boxes.

import { CATEGORY_LABELS, SEVERITY_LEVELS } from '../../lib/constants/civic';
import type { AIHazard } from '../../types/database';

export function BoundingBoxOverlay({
  imageSrc,
  hazards,
  activeIndex,
  onSelectHazard,
}: {
  imageSrc: string;
  hazards: AIHazard[];
  activeIndex?: number;
  onSelectHazard?: (index: number) => void;
}) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-[#E2E7EE] bg-[#14243B]">
      <img
        src={imageSrc}
        alt="Uploaded civic issue photo"
        referrerPolicy="no-referrer"
        className="block w-full max-h-[420px] object-contain mx-auto"
      />
      {hazards.map((h, idx) => {
        const [ymin, xmin, ymax, xmax] = h.box_2d;
        const top = `${(ymin / 1000) * 100}%`;
        const left = `${(xmin / 1000) * 100}%`;
        const height = `${((ymax - ymin) / 1000) * 100}%`;
        const width = `${((xmax - xmin) / 1000) * 100}%`;
        const isActive = activeIndex === idx;
        const color = h.severity >= 4 ? '#D94841' : h.severity === 3 ? '#F47721' : '#E9A23B';

        return (
          <button
            type="button"
            key={`${h.category}-${idx}`}
            onClick={() => onSelectHazard?.(idx)}
            aria-label={`Detected ${CATEGORY_LABELS[h.category]} severity ${h.severity}`}
            style={{ top, left, width, height, borderColor: color }}
            className={`absolute border-2 rounded-sm cursor-pointer transition-opacity ${
              isActive ? 'bg-[#F47721]/15' : 'bg-transparent hover:bg-white/10'
            }`}
          >
            <span
              style={{ backgroundColor: color }}
              className="absolute -top-6 left-0 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-semibold text-white"
            >
              {CATEGORY_LABELS[h.category]} · L{h.severity} ({SEVERITY_LEVELS[h.severity]?.name}) · {Math.round(h.confidence * 100)}%
            </span>
          </button>
        );
      })}
    </div>
  );
}
