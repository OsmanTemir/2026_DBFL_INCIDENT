import React, { useEffect, useState } from 'react';
import { Home, Radio, RotateCcw, Star } from 'lucide-react';
import { ENDINGS } from '../data/storyData';
import type {
  BossFinaleChoice,
  EndingId,
  MetaState,
  SaveState,
  SquadMemberId,
} from '../types/game';
import { formatGameClock } from '../game/engine';
import { AssetVisual } from './AssetVisual';
import { audioEngine } from '../utils/audioEngine';

interface EndingScreenProps {
  endingId: EndingId;
  finalState: SaveState;
  meta: MetaState;
  bossChoice?: BossFinaleChoice | null;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export const EndingScreen: React.FC<EndingScreenProps> = ({
  endingId,
  finalState,
  meta,
  bossChoice = null,
  onPlayAgain,
  onMainMenu,
}) => {
  const def = ENDINGS[endingId];
  const aliveCount = (['osman', 'kerem', 'ebubekir', 'sefa'] as SquadMemberId[]).filter(
    (id) => finalState.squad[id].alive
  ).length;
  const [fleePulseVisible, setFleePulseVisible] = useState(false);

  useEffect(() => {
    if (bossChoice === 'shoot_kill' || bossChoice === 'forgive_bitter') {
      // Cold / heavy silence — no celebratory bell
      return;
    }
    if (endingId === 'pacifist' || endingId === 'sole_survivor') {
      audioEngine.playMorningBell();
    } else if (endingId === 'betrayal') {
      audioEngine.playStaticGlitch();
    } else if (endingId === 'signal_lost') {
      audioEngine.playJumpscare();
    } else if (endingId === 'timeline_reset') {
      audioEngine.playFlashBurst();
    }
  }, [endingId, bossChoice]);

  // KAÇ (Açık / Belirsiz Son): 2 saniye sonra ekranda tek bir kez kırmızı nabız/telsiz sinyali yanıp söner
  useEffect(() => {
    if (bossChoice !== 'flee') return;
    const showTimer = window.setTimeout(() => {
      setFleePulseVisible(true);
      audioEngine.playBreathStatic();
    }, 2000);
    const hideTimer = window.setTimeout(() => {
      setFleePulseVisible(false);
    }, 4300);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, [bossChoice]);

  const effectiveTitle =
    bossChoice === 'forgive_pacifist'
      ? 'Gerçek Merhamet'
      : bossChoice === 'forgive_bitter'
        ? 'Buruk Bağışlama'
        : bossChoice === 'shoot_kill'
          ? 'Soğuk Sessizlik'
          : bossChoice === 'flee'
            ? 'Şafakta Kaçış'
            : def.title;

  const effectiveSubtitle =
    bossChoice === 'forgive_pacifist'
      ? '06:00 — Gerçek Duygusal Son (Pacifist)'
      : bossChoice === 'forgive_bitter'
        ? '06:00 — Karanlık Bağışlama'
        : bossChoice === 'shoot_kill'
          ? 'AFŞİN · 0 BPM · [SİNYAL PARÇALANDI]'
          : bossChoice === 'flee'
            ? '06:00 — Açık / Belirsiz Son'
            : def.subtitle;

  const effectiveEpilogue =
    bossChoice === 'forgive_pacifist'
      ? [
          'Kırmızı parazit halı sahanın üzerinden yavaşça çekildi; telsizdeki uğultu yerini sabah rüzgarına bıraktı.',
          '"Herkes kaçtı, herkes vurmak istedi... Beni gerçekten durup dinleyen tek kişi sendin Osman."',
          '80.4 MHz frekansı son kez titreyip huzurla söndü. Gece boyunca tek bir arkadaşına bile tetik çekmedin.',
          'Saat tam 06:00. Devlet Bahçeli Fen Lisesi kapısı gün ışığına açıldı.',
        ]
      : bossChoice === 'forgive_bitter'
        ? [
            'Afşin karanlığın içinde acı bir kahkahayla geri çekildi.',
            '"Kendi arkadaşını gözünü kırpmadan vurdun Osman... Şimdi bana mı merhamet ediyorsun?"',
            'Projektörler söndü; sahada yalnızca soğuk bir rüzgar ve susturduğun telsizin ağırlığı kaldı.',
            'Sabah 06:00 geldi ama bu gecenin izi asla silinmeyecek.',
          ]
        : bossChoice === 'shoot_kill'
          ? [
              'Tek bir kurşun halı sahanın sessizliğini yırttı. Beyaz parıltı dağıldığında karşıda kimse kalmamıştı.',
              'AFŞİN · 0 BPM · [SİNYAL PARÇALANDI].',
              'Zafer çığlığı yoktu; yalnızca sıcak namlu, yere düşen boş kovan ve ağır bir sessizlik.',
              'Sabah 06:00. Tehdit bitti ama ellerindeki soğukluk hiç geçmedi.',
            ]
          : bossChoice === 'flee'
            ? [
                'Arkanı dönüp sağ kalanlarla birlikte tel örgülerden dışarı koştun; şafak kampüsün üzerine söktü.',
                'Saat 06:00. Devlet Bahçeli Fen Lisesi kapısından çıkıp kurtuldunuz.',
                'Kimse geriye bakmadı... ama telsizin frekans ibresi hâlâ 80.4 MHz üzerinde ince ince titriyor.',
              ]
            : def.epilogueLines;

  const accentStyles: Record<typeof def.accent, string> = {
    gold: 'border-amber-400/80 text-amber-300',
    slate: 'border-zinc-500/80 text-zinc-200',
    crimson: 'border-red-600/85 text-red-400',
    blood: 'border-red-700/90 text-red-400',
    cyan: 'border-cyan-400/80 text-cyan-300',
  };

  return (
    <main
      className={`relative w-[100vw] h-[100dvh] overflow-y-auto py-3 px-6 flex flex-col items-center ${
        endingId === 'sole_survivor' || bossChoice === 'shoot_kill'
          ? 'bg-zinc-950 grayscale'
          : 'bg-black'
      }`}
    >
      <div className="fixed inset-0 vhs-scanlines pointer-events-none opacity-65" />

      {/* KAÇ sonu: 2 sn sonra tek bir kez yanıp sönen kırmızı Afşin nabız/telsiz sinyali */}
      {fleePulseVisible && (
        <div
          data-testid="ending-flee-crimson-pulse"
          style={{ top: 'max(1rem, env(safe-area-inset-top))' }}
          className="fixed right-4 z-30 pointer-events-none animate-single-crimson-pulse px-3 py-1.5 bg-red-950/95 border border-red-500 shadow-[0_0_28px_rgba(239,68,68,0.85)] flex items-center gap-2 font-mono-tech text-[10px] sm:text-xs text-red-200"
        >
          <Radio className="w-3.5 h-3.5 text-red-400 animate-pulse" />
          <span className="tracking-wider font-bold">
            80.4 MHz · KIRMIZI SİNYAL HÂLÂ AKTİF
          </span>
        </div>
      )}

      {endingId === 'betrayal' && (
        <div className="fixed right-8 bottom-0 h-[70dvh] opacity-30 pointer-events-none">
          <AssetVisual
            src="/afsin_yakin.png"
            alt="Afşin"
            variant="afsin_yakin"
            className="h-full w-auto"
          />
        </div>
      )}

      {/* Compact scrollable-safe ending card using my-auto so header NEVER clips at top */}
      <div
        className={`relative z-10 w-full max-w-2xl my-auto bg-zinc-950/95 border p-4 sm:p-5 shadow-[0_20px_70px_rgba(0,0,0,0.95)] ${
          accentStyles[def.accent].split(' ')[0]
        }`}
      >
        <div className="flex items-start justify-between gap-3 mb-2">
          <div className="min-w-0">
            <p
              className={`font-mono-tech text-[10px] sm:text-xs font-bold tracking-widest mb-0.5 ${
                accentStyles[def.accent].split(' ')[1]
              }`}
            >
              {def.number} · {def.badgeText}
            </p>
            <h1
              data-testid="ending-title"
              className="font-display text-2xl sm:text-4xl font-bold text-zinc-100 leading-tight"
            >
              {effectiveTitle}
            </h1>
            <p className="font-mono-tech text-[10px] sm:text-xs text-zinc-400 mt-0.5">
              {effectiveSubtitle}
            </p>
          </div>

          {(endingId === 'pacifist' || bossChoice === 'forgive_pacifist') && (
            <div className="w-10 h-10 border border-amber-400/70 bg-amber-400/15 flex items-center justify-center shrink-0">
              <Star className="w-6 h-6 text-amber-400 fill-amber-400" />
            </div>
          )}
        </div>

        {endingId === 'signal_lost' && (
          <div className="grid grid-cols-4 gap-1.5 mb-2.5">
            {(['osman', 'kerem', 'ebubekir', 'sefa'] as SquadMemberId[]).map(
              (id) => (
                <div
                  key={id}
                  className="bg-red-950/80 border border-red-700/80 px-1.5 py-1 text-center"
                >
                  <div className="font-display text-[11px] font-bold text-red-100">
                    {finalState.squad[id].name.toUpperCase()}
                  </div>
                  <div className="font-mono-tech text-[8px] text-red-300">
                    [SİNYAL KESİLDİ]
                  </div>
                </div>
              )
            )}
          </div>
        )}

        <div className="space-y-1 my-2.5 border-y border-zinc-800/90 py-2.5 text-xs sm:text-sm text-zinc-200 leading-snug">
          {effectiveEpilogue.map((line, i) => (
            <p
              key={i}
              className={
                (endingId === 'betrayal' && i === 1) ||
                (bossChoice === 'shoot_kill' && i === 1)
                  ? 'text-red-300 font-mono-tech font-semibold'
                  : endingId === 'signal_lost' && i === 3
                    ? 'text-red-400 font-display text-base font-bold tracking-wider'
                    : bossChoice === 'forgive_pacifist' && i === 1
                      ? 'text-amber-200 italic'
                      : ''
              }
            >
              {line}
            </p>
          ))}
        </div>

        <div className="grid grid-cols-4 gap-1.5 mb-3 font-mono-tech text-center">
          <div className="bg-zinc-900/90 border border-zinc-800 py-1.5">
            <div className="text-[9px] text-zinc-500">SAAT</div>
            <div className="text-xs sm:text-sm font-bold text-zinc-100">
              {endingId === 'pacifist' || endingId === 'sole_survivor'
                ? '06:00'
                : endingId === 'betrayal'
                  ? '05:55'
                  : formatGameClock(finalState.minutesSinceMidnight)}
            </div>
          </div>
          <div className="bg-zinc-900/90 border border-zinc-800 py-1.5">
            <div className="text-[9px] text-zinc-500">KARA KUTU</div>
            <div className="text-xs sm:text-sm font-bold text-amber-300">
              {finalState.blackBoxes.length}/5
            </div>
          </div>
          <div className="bg-zinc-900/90 border border-zinc-800 py-1.5">
            <div className="text-[9px] text-zinc-500">SAĞ EKİP</div>
            <div className="text-xs sm:text-sm font-bold text-zinc-100">
              {endingId === 'signal_lost' ? '0/4' : `${aliveCount}/4`}
            </div>
          </div>
          <div className="bg-zinc-900/90 border border-zinc-800 py-1.5">
            <div className="text-[9px] text-zinc-500">ARŞİV</div>
            <div className="text-xs sm:text-sm font-bold text-zinc-100">
              {meta.unlockedEndings.length}/5
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onMainMenu();
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-display text-sm sm:text-base font-semibold tracking-wider cursor-pointer"
          >
            <Home className="w-4 h-4" />
            ANA MENÜ
          </button>

          <button
            type="button"
            data-start="true"
            onClick={() => {
              audioEngine.playRadioOpen();
              onPlayAgain();
            }}
            className="flex items-center gap-1.5 px-4 py-2 bg-red-700 hover:bg-red-600 border border-red-500 text-zinc-50 font-display text-sm sm:text-base font-bold tracking-wider cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            YENİ KEŞİF
          </button>
        </div>
      </div>
    </main>
  );
};
