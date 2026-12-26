import React from 'react';
import { AlertTriangle, DoorOpen, Shield, Undo2, User } from 'lucide-react';
import type {
  SquadMemberId,
  SquadMemberState,
  SuspiciousDoorPrompt,
} from '../types/game';
import { AssetVisual } from './AssetVisual';
import { audioEngine } from '../utils/audioEngine';

interface SuspiciousDoorModalProps {
  prompt: SuspiciousDoorPrompt;
  companionsInRoom: SquadMemberState[];
  onEnterSelf: () => void;
  onSendCompanion: (memberId: SquadMemberId) => void;
  onRetreat: () => void;
}

export const SuspiciousDoorModal: React.FC<SuspiciousDoorModalProps> = ({
  prompt,
  companionsInRoom,
  onEnterSelf,
  onSendCompanion,
  onRetreat,
}) => {
  return (
    <div
      role="dialog"
      aria-label="Şüpheli kapı seçimi"
      className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 overflow-y-auto"
    >
      <div className="w-full max-w-xl my-auto bg-zinc-950 border border-amber-500/75 shadow-[0_24px_70px_rgba(0,0,0,0.95)] p-4">
        <div className="flex items-start gap-2.5 pb-2.5 mb-3 border-b border-zinc-800">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="font-mono-tech text-[10px] text-amber-400 tracking-widest">
              ŞÜPHELİ GEÇİŞ · DİKKAT
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-zinc-100 leading-tight">
              {prompt.doorLabel}
            </h2>
            <p className="text-xs text-zinc-300 mt-1 leading-snug">
              {prompt.soundHint}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          {/* Choice 1: Enter yourself */}
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onEnterSelf();
            }}
            className="w-full text-left px-3 py-2 bg-zinc-900 hover:bg-zinc-800 border border-emerald-700/70 hover:border-emerald-500 transition-colors flex items-center justify-between gap-2 cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <DoorOpen className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <div className="font-display text-sm sm:text-base font-bold text-zinc-100 tracking-wide">
                  1. KENDİN ÖNDEN GİR (OSMAN)
                </div>
                <div className="font-mono-tech text-[10px] text-zinc-400">
                  Ekibin güveni artar · İçeride tehdit varsa ilk darbeyi sen alırsın
                </div>
              </div>
            </div>
            <span className="font-mono-tech text-[10px] text-emerald-300 shrink-0">
              GİR ▸
            </span>
          </button>

          {/* Choice 2: Send a companion currently in the same room */}
          {companionsInRoom.length > 0 ? (
            <div className="space-y-1.5">
              <div className="font-mono-tech text-[10px] text-zinc-400 tracking-wider px-0.5">
                2. YANINDAKİ BİRİNİ ÖNDEN YOLLA
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {companionsInRoom.map((member) => {
                  const isTank = member.id === 'ebubekir';
                  const refusesOrder = member.trust < 40;
                  return (
                    <button
                      key={member.id}
                      type="button"
                      disabled={refusesOrder}
                      onClick={() => {
                        if (refusesOrder) return;
                        audioEngine.playClick();
                        onSendCompanion(member.id);
                      }}
                      className={`text-left px-2.5 py-2 border transition-colors flex items-center gap-2 ${
                        refusesOrder
                          ? 'bg-zinc-950/80 border-red-900/60 opacity-60 cursor-not-allowed'
                          : isTank
                            ? 'bg-zinc-900 hover:bg-zinc-800 border-amber-500/70 cursor-pointer'
                            : 'bg-zinc-900/80 hover:bg-red-950/50 border-zinc-700 hover:border-red-600/80 cursor-pointer'
                      }`}
                    >
                      <div className="w-8 h-8 shrink-0 border border-zinc-700 overflow-hidden bg-black">
                        <AssetVisual
                          src={member.portrait}
                          alt={member.name}
                          variant="portrait"
                          initials={member.name.slice(0, 2).toUpperCase()}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 font-display text-sm font-bold text-zinc-100 leading-tight">
                          {isTank ? (
                            <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          ) : (
                            <User className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                          )}
                          <span className="truncate">
                            {refusesOrder
                              ? `${member.name} reddediyor`
                              : isTank
                                ? `${member.name}, önden kontrol et`
                                : `${member.name}, kapıyı arala`}
                          </span>
                        </div>
                        <div
                          className={`font-mono-tech text-[9px] leading-tight ${
                            refusesOrder
                              ? 'text-red-400'
                              : isTank
                                ? 'text-amber-300'
                                : 'text-red-300/90'
                          }`}
                        >
                          {refusesOrder
                            ? 'Güveni kırıldı — önden gitmeyi reddediyor'
                            : isTank
                              ? 'Öncü & Kalkan · Yüksek refleks'
                              : 'Riskli · Yaralanabilir, güven düşer'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="px-3 py-2 bg-zinc-900/50 border border-zinc-800 font-mono-tech text-[10px] text-zinc-500">
              2. ODADA YANINDA KİMSE YOK — ÖNDEN YOLLAYABİLECEĞİN ARKADAŞIN BURADA DEĞİL.
            </div>
          )}

          {/* Choice 3: Retreat */}
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onRetreat();
            }}
            className="w-full text-left px-3 py-2 bg-zinc-950 hover:bg-zinc-900 border border-zinc-700 transition-colors flex items-center justify-between gap-2 cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Undo2 className="w-4 h-4 text-zinc-400" />
              <span className="font-display text-sm sm:text-base font-semibold text-zinc-200 tracking-wide">
                3. GERİ ÇEKİL (KAPIYI AÇMA)
              </span>
            </div>
            <span className="font-mono-tech text-[10px] text-zinc-500">İPTAL</span>
          </button>
        </div>
      </div>
    </div>
  );
};
