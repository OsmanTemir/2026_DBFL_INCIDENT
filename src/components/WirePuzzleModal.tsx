import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Cpu, X, Zap } from 'lucide-react';
import { audioEngine } from '../utils/audioEngine';

interface WirePuzzleModalProps {
  targetLabel: string;
  targetMemberName: string;
  secondsLeft: number;
  sefaInRoom: boolean;
  onSolved: () => void;
  onCancel: () => void;
}

interface WireSpec {
  id: 'red' | 'blue' | 'yellow' | 'green';
  label: string;
  hex: string;
  bgClass: string;
  borderClass: string;
}

const WIRES: WireSpec[] = [
  {
    id: 'red',
    label: 'KIRMIZI',
    hex: '#ef4444',
    bgClass: 'bg-red-600',
    borderClass: 'border-red-400',
  },
  {
    id: 'blue',
    label: 'MAVİ',
    hex: '#3b82f6',
    bgClass: 'bg-blue-600',
    borderClass: 'border-blue-400',
  },
  {
    id: 'yellow',
    label: 'SARI',
    hex: '#eab308',
    bgClass: 'bg-amber-500',
    borderClass: 'border-amber-300',
  },
  {
    id: 'green',
    label: 'YEŞİL',
    hex: '#22c55e',
    bgClass: 'bg-emerald-600',
    borderClass: 'border-emerald-400',
  },
];

const RIGHT_SHUFFLE_ORDER: WireSpec['id'][] = ['yellow', 'red', 'green', 'blue'];

export const WirePuzzleModal: React.FC<WirePuzzleModalProps> = ({
  targetLabel,
  targetMemberName,
  secondsLeft,
  sefaInRoom,
  onSolved,
  onCancel,
}) => {
  // If Sefa (Archive & Cipher Analyst) is in the same room, 1 wire starts pre-connected!
  const [connected, setConnected] = useState<WireSpec['id'][]>(() =>
    sefaInRoom ? ['red'] : []
  );
  const [selectedLeft, setSelectedLeft] = useState<WireSpec['id'] | null>(null);
  const [wrongFlash, setWrongFlash] = useState(false);

  const rightWires = useMemo(
    () =>
      RIGHT_SHUFFLE_ORDER.map(
        (id) => WIRES.find((w) => w.id === id) ?? WIRES[0]
      ),
    []
  );

  const handleSelectLeft = (id: WireSpec['id']) => {
    if (connected.includes(id)) return;
    audioEngine.playClick();
    setSelectedLeft(id);
    setWrongFlash(false);
  };

  const handleSelectRight = (id: WireSpec['id']) => {
    if (!selectedLeft || connected.includes(id)) return;
    if (selectedLeft === id) {
      audioEngine.playWireConnect();
      const next = [...connected, id];
      setConnected(next);
      setSelectedLeft(null);
      setWrongFlash(false);

      if (next.length >= WIRES.length) {
        audioEngine.playPickup();
        window.setTimeout(() => {
          onSolved();
        }, 280);
      }
    } else {
      audioEngine.playLockedDoor();
      setWrongFlash(true);
      setSelectedLeft(null);
    }
  };

  // Compute y coordinates in SVG (viewBox 0 0 320 180)
  const getLeftY = (id: WireSpec['id']) => {
    const idx = WIRES.findIndex((w) => w.id === id);
    return 24 + idx * 44;
  };
  const getRightY = (id: WireSpec['id']) => {
    const idx = rightWires.findIndex((w) => w.id === id);
    return 24 + idx * 44;
  };

  const isUrgent = secondsLeft <= 12;

  return (
    <div
      role="dialog"
      aria-label="Kablo bağlama kurtarma bulmacası"
      data-testid="wire-puzzle-modal"
      className="fixed inset-0 z-50 bg-black/88 flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto"
    >
      <div className="w-full max-w-xl my-auto bg-zinc-950 border border-amber-500/80 shadow-[0_24px_70px_rgba(0,0,0,0.95)] p-3.5 sm:p-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-zinc-800">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 font-mono-tech text-[10px] sm:text-xs text-amber-400 tracking-wider">
              <Zap className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                KAPI ELEKTRİK PANOSU · {targetLabel.toUpperCase()}
              </span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-100 leading-tight">
              {targetMemberName} İÇİN KABLOLARI EŞLEŞTİR ({connected.length}/4)
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              data-testid="wire-puzzle-timer"
              className={`flex items-center gap-1 px-2 py-1 border font-mono-tech text-xs font-bold ${
                isUrgent
                  ? 'bg-red-950 border-red-500 text-red-200 animate-pulse'
                  : 'bg-zinc-900 border-amber-500/70 text-amber-300'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{secondsLeft}s</span>
            </div>
            <button
              type="button"
              onClick={onCancel}
              aria-label="Panoyu kapat"
              className="p-1 text-zinc-400 hover:text-zinc-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sefa Active Role Assist Banner */}
        {sefaInRoom && (
          <div
            data-testid="sefa-wire-assist"
            className="mb-2.5 px-2.5 py-1 bg-cyan-950/70 border border-cyan-500/70 flex items-center gap-2 font-mono-tech text-[10px] sm:text-xs text-cyan-200"
          >
            <Cpu className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span>
              SEFA YANINDA: Kırmızı hat otomatik bağlandı — kalan 3 rengi eşleştir!
            </span>
          </div>
        )}

        <p className="font-mono-tech text-[10px] text-zinc-400 mb-2">
          Soldan bir kablo ucuna dokun, ardından sağdaki aynı renk sokete tıkla.
          {wrongFlash && (
            <span className="text-red-400 font-bold ml-2">
              KISA DEVRE! AYNI RENGİ SEÇ!
            </span>
          )}
        </p>

        {/* Interactive Wire Panel */}
        <div className="relative bg-zinc-900/80 border border-zinc-800 p-3 flex items-center justify-between gap-2">
          {/* Left Terminals */}
          <div className="flex flex-col gap-2.5 w-28 sm:w-32 z-10">
            {WIRES.map((wire) => {
              const isDone = connected.includes(wire.id);
              const isSelected = selectedLeft === wire.id;
              return (
                <button
                  key={wire.id}
                  type="button"
                  disabled={isDone}
                  data-testid={`wire-left-${wire.id}`}
                  onClick={() => handleSelectLeft(wire.id)}
                  className={`h-9 px-2.5 border flex items-center justify-between font-mono-tech text-[10px] sm:text-xs font-bold transition-all cursor-pointer disabled:cursor-default ${
                    isDone
                      ? 'bg-zinc-950/90 border-zinc-700 text-zinc-400 opacity-75'
                      : isSelected
                        ? `${wire.bgClass} ${wire.borderClass} text-white scale-105 shadow-[0_0_14px_rgba(255,255,255,0.35)]`
                        : 'bg-zinc-950 border-zinc-700 hover:border-zinc-500 text-zinc-100'
                  }`}
                >
                  <span>{wire.label}</span>
                  <span
                    className={`w-3.5 h-3.5 rounded-full border ${wire.bgClass} ${wire.borderClass}`}
                  />
                </button>
              );
            })}
          </div>

          {/* Center SVG Wire Connections */}
          <div className="flex-1 h-[180px] relative pointer-events-none">
            <svg
              viewBox="0 0 320 180"
              preserveAspectRatio="none"
              className="w-full h-full"
            >
              {/* Faint dark background conduits */}
              {[24, 68, 112, 156].map((y) => (
                <line
                  key={y}
                  x1="0"
                  y1={y}
                  x2="320"
                  y2={y}
                  stroke="#27272a"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
              ))}

              {/* Connected glowing cables */}
              {connected.map((id) => {
                const wire = WIRES.find((w) => w.id === id);
                if (!wire) return null;
                const y1 = getLeftY(id);
                const y2 = getRightY(id);
                return (
                  <g key={id}>
                    <path
                      d={`M 4 ${y1} C 110 ${y1}, 210 ${y2}, 316 ${y2}`}
                      fill="none"
                      stroke={wire.hex}
                      strokeWidth="6"
                      strokeOpacity="0.28"
                    />
                    <path
                      d={`M 4 ${y1} C 110 ${y1}, 210 ${y2}, 316 ${y2}`}
                      fill="none"
                      stroke={wire.hex}
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Right Terminals */}
          <div className="flex flex-col gap-2.5 w-28 sm:w-32 z-10">
            {rightWires.map((wire) => {
              const isDone = connected.includes(wire.id);
              return (
                <button
                  key={wire.id}
                  type="button"
                  disabled={isDone || !selectedLeft}
                  data-testid={`wire-right-${wire.id}`}
                  onClick={() => handleSelectRight(wire.id)}
                  className={`h-9 px-2.5 border flex items-center justify-between font-mono-tech text-[10px] sm:text-xs font-bold transition-all cursor-pointer disabled:cursor-default ${
                    isDone
                      ? 'bg-zinc-950/90 border-emerald-700/70 text-emerald-300'
                      : selectedLeft
                        ? 'bg-zinc-950 border-amber-400/70 hover:bg-zinc-800 text-zinc-100'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-500'
                  }`}
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-full border ${wire.bgClass} ${wire.borderClass}`}
                  />
                  <span className="flex items-center gap-1">
                    {isDone && <CheckCircle2 className="w-3 h-3 text-emerald-400" />}
                    {wire.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
