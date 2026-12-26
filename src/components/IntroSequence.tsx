import React, { useMemo, useState } from 'react';
import { FastForward, ShieldCheck } from 'lucide-react';
import type { DynamicMatchCodes, PasswordQuestion } from '../types/game';
import { buildIntroLines } from '../data/storyData';
import { AssetVisual } from './AssetVisual';
import { DialogueBox } from './DialogueBox';
import { audioEngine } from '../utils/audioEngine';

interface IntroSequenceProps {
  codes: DynamicMatchCodes;
  offeredPasswords: PasswordQuestion[];
  canSkip: boolean;
  onIntroFinished: () => void;
  onPasswordSelected: (passwordId: number) => void;
}

export const IntroSequence: React.FC<IntroSequenceProps> = ({
  codes,
  offeredPasswords,
  canSkip,
  onIntroFinished,
  onPasswordSelected,
}) => {
  const lines = useMemo(() => buildIntroLines(codes), [codes]);
  const [lineIndex, setLineIndex] = useState(0);
  const [phase, setPhase] = useState<'story' | 'password'>('story');

  const currentLine = lines[lineIndex];
  const stage = currentLine?.introStage ?? (lineIndex >= 4 ? 'outage' : 'pre_outage');
  const isPowerOut = stage === 'outage' || stage === 'broadcast';
  const isOathStage = stage === 'oath';

  const enterPasswordPhase = () => {
    onIntroFinished();
    setPhase('password');
  };

  const handleNextLine = () => {
    if (lineIndex + 1 < lines.length) {
      const nextIdx = lineIndex + 1;
      const nextStage = lines[nextIdx]?.introStage;
      if (nextStage === 'outage' || nextStage === 'broadcast') {
        audioEngine.playStaticGlitch();
      } else if (nextStage === 'oath' && lines[lineIndex]?.introStage !== 'oath') {
        audioEngine.playRadioOpen();
      }
      setLineIndex(nextIdx);
    } else {
      audioEngine.playRadioOpen();
      enterPasswordPhase();
    }
  };

  const handleSkip = () => {
    if (!canSkip) return;
    audioEngine.playClick();
    enterPasswordPhase();
  };

  return (
    <main className="relative w-screen h-[100dvh] overflow-hidden bg-black">
      {/* Intro VHS backdrop */}
      <AssetVisual
        src="/ekip_intro.jpg"
        alt="23:45 - 00:00 Ekip İntro Kaydı"
        variant="scene"
        className={`absolute inset-0 w-full h-full object-cover transition-all duration-500 ${
          isPowerOut
            ? 'brightness-[0.18] contrast-150 animate-projector-flicker'
            : isOathStage
              ? 'brightness-[0.68] contrast-110'
              : 'brightness-[0.88]'
        }`}
      />
      <div className="absolute inset-0 vhs-scanlines pointer-events-none opacity-65" />
      <div className="absolute inset-0 vhs-vignette pointer-events-none" />

      {/* 80.4 MHz Garbled Broadcast Warning Banner */}
      {phase === 'story' && stage === 'broadcast' && (
        <div className="absolute top-12 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1 bg-red-950/90 border border-red-500/80 font-mono-tech text-[11px] sm:text-xs text-red-200 tracking-widest animate-screen-shake pointer-events-none">
          80.4 MHz · KAYNAK BELİRSİZ YAYIN · GSM ŞEBEKESİ YOK
        </div>
      )}

      {/* Top VHS camera timestamp */}
      <div className="absolute top-3 left-5 right-5 z-20 flex items-center justify-between font-mono-tech text-xs text-zinc-300">
        <div className="flex items-center gap-3">
          <span className="text-red-500 font-bold">REC</span>
          <span>26.12.2026</span>
          <span aria-hidden="true">·</span>
          <span data-testid="intro-timestamp">{currentLine?.timestamp ?? '00:00'}</span>
          {stage === 'pre_outage' && (
            <span className="text-emerald-400/90 font-semibold">· ŞEBEKE AKTİF</span>
          )}
          {isPowerOut && (
            <span className="text-red-400 font-semibold">· ELEKTRİK &amp; ŞEBEKE KESİLDİ</span>
          )}
          {isOathStage && (
            <span className="text-amber-300 font-semibold">· PROTOKOL YEMİNİ</span>
          )}
        </div>
        <div className="text-zinc-400">
          {phase === 'story' ? `PROLOG · KAYIT ${lineIndex + 1}/${lines.length}` : 'GÜVENLİK PROTOKOLÜ'}
        </div>
      </div>

      {/* Smart Intro Lock: ATLA >> is strictly hidden when meta.introIzlendi === false */}
      {phase === 'story' && canSkip && (
        <button
          type="button"
          onClick={handleSkip}
          className="fixed bottom-4 right-5 z-50 flex items-center gap-1.5 px-3.5 py-2 bg-zinc-950/90 hover:bg-zinc-900 border border-zinc-700 text-zinc-200 font-mono-tech text-xs tracking-wider cursor-pointer transition-colors"
        >
          ATLA &gt;&gt;
          <FastForward className="w-3.5 h-3.5" />
        </button>
      )}

      {/* Story Dialogue */}
      {phase === 'story' && (
        <DialogueBox line={lines[lineIndex]} onNext={handleNextLine} />
      )}

      {/* Password Selection Phase (3 shuffled questions, ZERO difficulty labels shown) */}
      {phase === 'password' && (
        <div className="relative z-30 w-full h-full flex items-center justify-center px-5 py-12">
          <div className="w-full max-w-2xl bg-zinc-950/95 border border-zinc-700 p-5 sm:p-6 shadow-[0_20px_60px_rgba(0,0,0,0.92)]">
            <div className="flex items-center gap-2.5 mb-2">
              <ShieldCheck className="w-5 h-5 text-amber-400 shrink-0" />
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-zinc-100">
                GÜVENLİK PAROLASI SEÇİMİ
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-zinc-400 mb-4 leading-relaxed">
              Osman olarak bu gecenin telsiz doğrulama sorusunu seç. Gece boyunca
              ayrılan bir arkadaşın telsizden yardım istediğinde yalnızca bu soruyu
              sorabileceksin. Kodlar bir daha ekranda yazmayacak.
            </p>

            <div className="grid grid-cols-1 gap-2.5">
              {offeredPasswords.map((q, index) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    audioEngine.playRadioClose();
                    onPasswordSelected(q.id);
                  }}
                  className="group w-full text-left px-4 py-3 bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700/90 hover:border-amber-500/80 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono-tech text-xs text-zinc-500 group-hover:text-amber-400 shrink-0">
                      0{index + 1}
                    </span>
                    <span className="text-sm sm:text-base font-medium text-zinc-100">
                      {q.question}
                    </span>
                  </div>
                  <span className="font-mono-tech text-xs text-zinc-400 group-hover:text-zinc-100 whitespace-nowrap shrink-0">
                    SEÇ ▸
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
