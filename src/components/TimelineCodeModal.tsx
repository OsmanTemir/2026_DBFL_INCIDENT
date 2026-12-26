import React, { useState } from 'react';
import { Delete, ShieldAlert, X } from 'lucide-react';
import { audioEngine } from '../utils/audioEngine';

interface TimelineCodeModalProps {
  expectedCode: string;
  sefaInRoom?: boolean;
  onSuccess: () => void;
  onClose: () => void;
}

export const TimelineCodeModal: React.FC<TimelineCodeModalProps> = ({
  expectedCode,
  sefaInRoom = false,
  onSuccess,
  onClose,
}) => {
  const [digits, setDigits] = useState('');
  const [error, setError] = useState<string | null>(null);

  const pushDigit = (d: string) => {
    audioEngine.playClick();
    setError(null);
    if (digits.length >= 4) return;
    const next = digits + d;
    setDigits(next);
    if (next.length === 4) {
      if (next === expectedCode) {
        audioEngine.playFlashBurst();
        onSuccess();
      } else {
        audioEngine.playLockedDoor();
        setError('GEÇERSİZ FREKANS — PERDEDEKİ 4 HANELİ KODU İNCELE');
        window.setTimeout(() => setDigits(''), 550);
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-label="DOSYA 00 Zaman Çizgisi Terminali"
      className="fixed inset-0 z-50 bg-black/88 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-sm bg-zinc-950 border border-cyan-500/70 p-5 shadow-[0_20px_60px_rgba(0,0,0,0.95)]">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 text-cyan-300 font-mono-tech text-xs font-bold tracking-wider">
            <ShieldAlert className="w-4 h-4" />
            <span>DOSYA #00 · FREKANS KİLİDİ</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="p-1 text-zinc-400 hover:text-zinc-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-zinc-400 mb-2.5">
          Projeksiyon perdesinde anlık beliren 4 haneli frekans kodunu girerek
          26 Aralık 2026 zaman döngüsünü kır.
        </p>

        {sefaInRoom && (
          <div className="mb-3 px-2.5 py-1.5 bg-cyan-950/60 border border-cyan-600/70 font-mono-tech text-[11px] text-cyan-200">
            SEFA ANALİZİ: Şifrenin ilk iki hanesi <strong>{expectedCode.slice(0, 2)}__</strong>
          </div>
        )}

        {/* 4-digit display */}
        <div className="grid grid-cols-4 gap-2 mb-3">
          {[0, 1, 2, 3].map((slot) => (
            <div
              key={slot}
              className="h-12 bg-black border border-cyan-800/80 flex items-center justify-center font-mono-tech text-2xl font-bold text-cyan-200"
            >
              {digits[slot] ?? '·'}
            </div>
          ))}
        </div>

        {error && (
          <p className="text-[11px] font-mono-tech text-red-400 mb-2.5 text-center">
            {error}
          </p>
        )}

        {/* Numeric keypad */}
        <div className="grid grid-cols-3 gap-1.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'DEL'].map(
            (key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  if (key === 'C') {
                    audioEngine.playClick();
                    setDigits('');
                    setError(null);
                  } else if (key === 'DEL') {
                    audioEngine.playClick();
                    setDigits((prev) => prev.slice(0, -1));
                  } else {
                    pushDigit(key);
                  }
                }}
                className="h-10 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 font-mono-tech text-sm font-semibold text-zinc-100 flex items-center justify-center cursor-pointer"
              >
                {key === 'DEL' ? <Delete className="w-4 h-4" /> : key}
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
};
