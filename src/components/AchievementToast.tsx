import React from 'react';
import { Award } from 'lucide-react';
import { ACHIEVEMENT_DEFINITIONS } from '../utils/achievements';
import type { AchievementId } from '../types/game';

interface AchievementToastProps {
  achievementId: AchievementId | null;
}

export const AchievementToast: React.FC<AchievementToastProps> = ({
  achievementId,
}) => {
  if (!achievementId) return null;
  const def = ACHIEVEMENT_DEFINITIONS[achievementId];
  if (!def) return null;

  const accentBorder =
    def.accent === 'emerald'
      ? 'border-emerald-400/80 shadow-[0_0_28px_rgba(16,185,129,0.28)]'
      : def.accent === 'red'
        ? 'border-red-500/85 shadow-[0_0_28px_rgba(239,68,68,0.32)]'
        : def.accent === 'amber'
          ? 'border-amber-400/85 shadow-[0_0_28px_rgba(251,191,36,0.3)]'
          : 'border-zinc-400/80 shadow-[0_0_26px_rgba(244,244,245,0.2)]';

  const iconTint =
    def.accent === 'emerald'
      ? 'text-emerald-300 bg-emerald-950/80 border-emerald-500/60'
      : def.accent === 'red'
        ? 'text-red-300 bg-red-950/80 border-red-500/60'
        : def.accent === 'amber'
          ? 'text-amber-300 bg-amber-950/80 border-amber-500/60'
          : 'text-zinc-200 bg-zinc-900 border-zinc-500/60';

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="achievement-toast"
      data-achievement-id={def.id}
      style={{ top: 'max(0.85rem, env(safe-area-inset-top))' }}
      className="fixed left-1/2 -translate-x-1/2 z-[120] pointer-events-none px-3 w-full max-w-[360px]"
    >
      <div
        className={`animate-achievement-toast flex items-center gap-2.5 px-3 py-2 bg-zinc-950/96 border ${accentBorder} backdrop-blur-md`}
      >
        <div
          className={`w-9 h-9 shrink-0 border flex items-center justify-center ${iconTint}`}
        >
          <Award className="w-5 h-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-mono-tech text-[9px] tracking-[0.22em] text-zinc-400 uppercase">
            BAŞARIM AÇILDI
          </div>
          <div className="font-display text-base font-extrabold tracking-wider text-zinc-100 leading-tight truncate">
            {def.title}
          </div>
          <div className="text-[10.5px] text-zinc-300 leading-tight truncate">
            {def.description}
          </div>
        </div>
      </div>
    </div>
  );
};
