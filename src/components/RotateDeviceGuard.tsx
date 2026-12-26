import React, { useEffect, useState } from 'react';
import { Smartphone } from 'lucide-react';

/**
 * Yatay (landscape) mobil zorunluluk ekranı.
 * Ekran dikey tutulduğunda (height > width) şık bir çevirme uyarısı gösterir.
 */
export const RotateDeviceGuard: React.FC = () => {
  const [isPortrait, setIsPortrait] = useState(false);

  useEffect(() => {
    const check = () => {
      setIsPortrait(window.innerHeight > window.innerWidth * 1.05);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  if (!isPortrait) return null;

  return (
    <div
      role="alert"
      aria-label="Yatay ekran uyarısı"
      className="fixed inset-0 z-[100] bg-zinc-950 flex flex-col items-center justify-center px-8 text-center"
    >
      <div className="absolute inset-0 vhs-scanlines pointer-events-none opacity-60" />
      <div className="relative z-10 flex flex-col items-center max-w-xs">
        <div className="w-16 h-16 border border-zinc-700 bg-zinc-900/90 flex items-center justify-center mb-5">
          <Smartphone className="w-8 h-8 text-amber-400 rotate-90 transition-transform" />
        </div>
        <p className="font-mono-tech text-xs text-red-400 tracking-widest mb-2">
          2026 DBFL INCIDENT
        </p>
        <h2 className="font-display text-3xl font-bold text-zinc-100 tracking-wide mb-2">
          Lütfen telefonu yatay çevirin
        </h2>
        <p className="text-sm text-zinc-400 leading-relaxed">
          Kampüs haritası ve el feneri keşif kontrolleri 16:9 yatay ekran için
          tasarlanmıştır.
        </p>
      </div>
    </div>
  );
};
