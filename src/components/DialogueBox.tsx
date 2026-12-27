import React, { useEffect, useRef, useState } from 'react';
import type { DialogueChoice, DialogueLine, EmotionMode } from '../types/game';
import { audioEngine } from '../utils/audioEngine';
import { AssetVisual } from './AssetVisual';

interface DialogueBoxProps {
  line: DialogueLine;
  choices?: DialogueChoice[];
  onNext: () => void;
  onSelectChoice?: (choiceId: string) => void;
  showContinueHint?: boolean;
  avoidSidebar?: boolean;
}

function getCharEmotionClass(emotion: EmotionMode): string {
  switch (emotion) {
    case 'tremble':
      return 'char-tremble';
    case 'panic':
      return 'char-panic text-amber-100';
    case 'glitch':
      return 'char-glitch font-mono-tech';
    default:
      return '';
  }
}

export const DialogueBox: React.FC<DialogueBoxProps> = ({
  line,
  choices,
  onNext,
  onSelectChoice,
  showContinueHint = true,
  avoidSidebar = false,
}) => {
  const [visibleChars, setVisibleChars] = useState(0);
  const fullChars = Array.from(line.text);
  const isFinished = visibleChars >= fullChars.length;
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setVisibleChars(0);

    const speedMs =
      line.emotion === 'panic'
        ? 18
        : line.emotion === 'glitch'
          ? 22
          : line.emotion === 'tremble'
            ? 28
            : 24;

    let idx = 0;
    timerRef.current = window.setInterval(() => {
      idx += 1;
      if (idx <= fullChars.length) {
        const ch = fullChars[idx - 1];
        if (ch && ch.trim().length > 0) {
          audioEngine.playSpeechBlip(
            line.speaker,
            line.emotion,
            Boolean(line.isMimicVoice)
          );
        }
        setVisibleChars(idx);
      } else if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }, speedMs);

    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [line.speaker, line.text, line.emotion, line.isMimicVoice]);

  const handleBoxClick = () => {
    audioEngine.unlock();
    if (!isFinished) {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setVisibleChars(fullChars.length);
      return;
    }
    if (!choices || choices.length === 0) {
      onNext();
    }
  };

  const emotionClass = getCharEmotionClass(line.emotion);
  const borderAccent =
    line.emotion === 'glitch'
      ? 'border-red-600/80'
      : line.emotion === 'panic'
        ? 'border-amber-500/60'
        : 'border-zinc-700/90';

  return (
    <div
      data-testid="dialogue-box"
      className={
        avoidSidebar
          ? 'fixed bottom-2.5 left-[184px] sm:left-[204px] right-3 z-40 flex justify-center pointer-events-none'
          : 'fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[min(92vw,760px)] pointer-events-auto'
      }
      role="dialog"
      aria-label="Diyalog penceresi"
    >
      <div
        className={`${avoidSidebar ? 'w-full max-w-[740px] pointer-events-auto ' : ''}bg-zinc-950/92 border ${borderAccent} shadow-[0_12px_40px_rgba(0,0,0,0.85)] px-3.5 py-2.5 sm:px-4 sm:py-3`}
      >
        <div className="flex items-start gap-3">
          {/* Speaker portrait */}
          {line.portrait && (
            <div className="shrink-0 w-14 h-14 sm:w-16 sm:h-16 border border-zinc-700 bg-black overflow-hidden">
              <AssetVisual
                src={line.portrait}
                alt={line.speakerName}
                variant={line.speaker === 'afsin' ? 'afsin_yakin' : 'portrait'}
                initials={line.speakerName.slice(0, 2)}
                className={`w-full h-full object-cover ${
                  line.emotion === 'glitch' ? 'hue-rotate-15 contrast-150' : ''
                }`}
              />
            </div>
          )}

          {/* Text area */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span
                className={`font-mono-tech text-[11px] sm:text-xs font-semibold tracking-wider ${
                  line.emotion === 'glitch'
                    ? 'text-red-400'
                    : line.speaker === 'sistem'
                      ? 'text-amber-400'
                      : 'text-zinc-300'
                }`}
              >
                {line.speakerName}
              </span>
              {showContinueHint && (!choices || choices.length === 0) && (
                <button
                  type="button"
                  onClick={handleBoxClick}
                  className="font-mono-tech text-[11px] text-zinc-400 hover:text-zinc-100 px-2 py-0.5 border border-zinc-800 hover:border-zinc-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isFinished ? 'DEVAM ▸' : 'TAMAMLA'}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleBoxClick}
              aria-label={isFinished ? 'Diyalogu ilerlet' : 'Metni tamamla'}
              className="w-full text-left text-xs sm:text-sm leading-relaxed text-zinc-100 min-h-[2.75rem] cursor-pointer focus-visible:outline-none"
            >
              {fullChars.slice(0, visibleChars).map((ch, i) => {
                if (ch === ' ') {
                  return <span key={i}> </span>;
                }
                return (
                  <span
                    key={i}
                    className={emotionClass}
                    style={
                      line.emotion !== 'normal'
                        ? { animationDelay: `${(i % 7) * 35}ms` }
                        : undefined
                    }
                  >
                    {ch}
                  </span>
                );
              })}
              {!isFinished && (
                <span className="inline-block w-1.5 h-3.5 bg-zinc-300 ml-0.5 align-middle" />
              )}
            </button>

            {/* Interactive choice buttons once finished */}
            {isFinished && choices && choices.length > 0 && onSelectChoice && (
              <div className="mt-2.5 pt-2 border-t border-zinc-800/90 flex flex-wrap gap-2">
                {choices.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      onSelectChoice(choice.id);
                    }}
                    className={`flex-1 min-w-[160px] text-left px-3 py-2 border text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                      choice.danger
                        ? 'bg-red-950/60 border-red-800/80 text-red-100 hover:bg-red-900/70'
                        : 'bg-zinc-900/90 border-zinc-700 text-zinc-100 hover:bg-zinc-800 hover:border-zinc-500'
                    }`}
                  >
                    <div className="font-semibold">{choice.label}</div>
                    {choice.sublabel && (
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        {choice.sublabel}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
