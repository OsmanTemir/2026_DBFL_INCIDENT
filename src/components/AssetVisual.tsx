import React, { useState, useEffect } from 'react';

interface AssetVisualProps {
  src: string;
  alt: string;
  className?: string;
  variant?:
    | 'scene'
    | 'portrait'
    | 'logo'
    | 'afsin_uzak'
    | 'afsin_yakin'
    | 'afsin_saldiri'
    | 'afsin_dusmus'
    | 'map';
  label?: string;
  initials?: string;
}

/**
 * Doğrudan public/ altındaki /dosya_adi yolunu yükler.
 * Görsel henüz eklenmemişse veya yüklenemezse bozuk çerçeve yerine
 * analog korku temalı karanlık SVG fallback render eder.
 */
export const AssetVisual: React.FC<AssetVisualProps> = ({
  src,
  alt,
  className = '',
  variant = 'scene',
  label,
  initials,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!failed && src) {
    return (
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        draggable={false}
        onError={() => setFailed(true)}
        className={className}
      />
    );
  }

  // Fallback visuals tailored to asset type
  if (variant === 'logo') {
    return (
      <div
        aria-label={alt}
        className={`flex items-center justify-center bg-zinc-950 border border-zinc-800 ${className}`}
      >
        <svg viewBox="0 0 120 120" className="w-full h-full p-2">
          <rect
            x="6"
            y="6"
            width="108"
            height="108"
            fill="none"
            stroke="#52525b"
            strokeWidth="1.5"
          />
          <rect
            x="12"
            y="12"
            width="96"
            height="96"
            fill="#090a0c"
            stroke="#dc2626"
            strokeOpacity="0.5"
            strokeWidth="1"
          />
          <path
            d="M28 84 L42 36 L60 64 L78 36 L92 84"
            fill="none"
            stroke="#e4e4e7"
            strokeWidth="2.5"
            strokeLinecap="square"
          />
          <circle cx="60" cy="30" r="5" fill="#dc2626" />
          <line
            x1="22"
            y1="94"
            x2="98"
            y2="94"
            stroke="#71717a"
            strokeWidth="1"
          />
          <text
            x="60"
            y="105"
            textAnchor="middle"
            fill="#a1a1aa"
            fontSize="9"
            fontFamily="IBM Plex Mono, monospace"
            letterSpacing="2"
          >
            DBFL · 2026
          </text>
        </svg>
      </div>
    );
  }

  if (variant === 'portrait') {
    const code = initials || alt.slice(0, 2).toUpperCase();
    return (
      <div
        aria-label={alt}
        className={`relative overflow-hidden bg-zinc-950 border border-zinc-800 flex items-center justify-center ${className}`}
      >
        <svg viewBox="0 0 80 80" className="w-full h-full">
          <defs>
            <radialGradient id="portGrad" cx="50%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#27272a" />
              <stop offset="100%" stopColor="#09090b" />
            </radialGradient>
          </defs>
          <rect width="80" height="80" fill="url(#portGrad)" />
          {/* Silhouette bust */}
          <circle cx="40" cy="30" r="14" fill="#3f3f46" />
          <path
            d="M14 78 C16 56, 26 48, 40 48 C54 48, 64 56, 66 78 Z"
            fill="#27272a"
          />
          <line x1="0" y1="20" x2="80" y2="20" stroke="#000" strokeOpacity="0.25" />
          <line x1="0" y1="40" x2="80" y2="40" stroke="#000" strokeOpacity="0.25" />
          <line x1="0" y1="60" x2="80" y2="60" stroke="#000" strokeOpacity="0.25" />
          <text
            x="40"
            y="71"
            textAnchor="middle"
            fill="#d4d4d8"
            fontSize="11"
            fontWeight="600"
            fontFamily="IBM Plex Mono, monospace"
            letterSpacing="1.5"
          >
            {code}
          </text>
        </svg>
      </div>
    );
  }

  if (variant === 'afsin_uzak') {
    return (
      <div
        aria-label={alt}
        className={`pointer-events-none flex items-center justify-center ${className}`}
      >
        <svg viewBox="0 0 180 360" className="h-full w-auto drop-shadow-[0_0_24px_rgba(0,0,0,0.95)]">
          <g fill="#050507">
            <ellipse cx="90" cy="64" rx="22" ry="30" />
            <path d="M56 104 C56 88, 124 88, 124 104 L136 250 L114 252 L106 355 L92 355 L90 232 L88 355 L74 355 L66 252 L44 250 Z" />
          </g>
          {/* Hollow pale pinprick eyes */}
          <circle cx="82" cy="60" r="2.2" fill="#e4e4e7" opacity="0.88" />
          <circle cx="98" cy="60" r="2.2" fill="#e4e4e7" opacity="0.88" />
        </svg>
      </div>
    );
  }

  if (variant === 'afsin_yakin' || variant === 'afsin_saldiri' || variant === 'afsin_dusmus') {
    const isFallen = variant === 'afsin_dusmus';
    return (
      <div
        aria-label={alt}
        className={`pointer-events-none flex items-center justify-center ${className}`}
      >
        <svg viewBox="0 0 260 320" className="h-full w-auto">
          <defs>
            <radialGradient id="afsinFaceGlow" cx="50%" cy="42%" r="52%">
              <stop offset="0%" stopColor={isFallen ? '#27272a' : '#2a0808'} />
              <stop offset="70%" stopColor="#050507" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </radialGradient>
          </defs>
          <g transform={isFallen ? 'translate(0, 72) rotate(12 130 200)' : undefined}>
            <ellipse cx="130" cy="148" rx="95" ry="135" fill="url(#afsinFaceGlow)" />
            <path
              d="M35 320 C45 225, 76 205, 130 205 C184 205, 215 225, 225 320 Z"
              fill="#040406"
            />
            <ellipse cx="130" cy="126" rx="58" ry="78" fill="#09090b" stroke="#3f3f46" strokeWidth="1.5" />
            <ellipse cx="107" cy="112" rx="13" ry="8" fill="#000" />
            <ellipse cx="153" cy="112" rx="13" ry="8" fill="#000" />
            <circle cx="107" cy="112" r="3.2" fill={isFallen ? '#a1a1aa' : '#ef4444'} />
            <circle cx="153" cy="112" r="3.2" fill={isFallen ? '#a1a1aa' : '#ef4444'} />
            <path
              d={isFallen ? 'M110 166 Q130 156 150 166' : 'M100 156 Q130 190 160 156 Q130 170 100 156 Z'}
              fill="#000"
              stroke="#52525b"
              strokeWidth="1.2"
            />
          </g>
        </svg>
      </div>
    );
  }

  // Architectural dark analog scene fallback for scenes whose .jpg isn't dropped into public/ yet
  return (
    <div
      aria-label={alt}
      className={`relative overflow-hidden bg-zinc-950 ${className}`}
    >
      <svg
        viewBox="0 0 1280 720"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full"
      >
        <defs>
          <linearGradient id="wallBg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0c0e11" />
            <stop offset="55%" stopColor="#14171c" />
            <stop offset="100%" stopColor="#08090b" />
          </linearGradient>
          <linearGradient id="floorBg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0f1115" />
            <stop offset="100%" stopColor="#050608" />
          </linearGradient>
        </defs>
        <rect width="1280" height="720" fill="url(#wallBg)" />
        {/* Architectural perspective lines */}
        <polygon points="0,720 340,480 940,480 1280,720" fill="url(#floorBg)" />
        <line x1="0" y1="0" x2="340" y2="180" stroke="#27272a" strokeWidth="2" />
        <line x1="1280" y1="0" x2="940" y2="180" stroke="#27272a" strokeWidth="2" />
        <rect
          x="340"
          y="180"
          width="600"
          height="300"
          fill="#0b0d10"
          stroke="#27272a"
          strokeWidth="2"
        />
        {/* Central architectural doorway / focal wall */}
        <rect
          x="560"
          y="235"
          width="160"
          height="245"
          fill="#060709"
          stroke="#3f3f46"
          strokeWidth="2"
        />
        <rect
          x="575"
          y="250"
          width="60"
          height="110"
          fill="#11161d"
          stroke="#27272a"
          strokeWidth="1.5"
        />
        <rect
          x="645"
          y="250"
          width="60"
          height="110"
          fill="#11161d"
          stroke="#27272a"
          strokeWidth="1.5"
        />
        {/* Side doors */}
        <polygon
          points="140,145 270,210 270,530 140,615"
          fill="#0a0b0d"
          stroke="#27272a"
          strokeWidth="2"
        />
        <polygon
          points="1140,145 1010,210 1010,530 1140,615"
          fill="#0a0b0d"
          stroke="#27272a"
          strokeWidth="2"
        />
        {/* Ceiling emergency lamp */}
        <rect x="612" y="198" width="56" height="12" fill="#1e293b" stroke="#475569" />
        <rect x="620" y="201" width="40" height="6" fill="#64748b" opacity="0.6" />
        {label && (
          <text
            x="640"
            y="668"
            textAnchor="middle"
            fill="#52525b"
            fontSize="16"
            fontFamily="IBM Plex Mono, monospace"
            letterSpacing="4"
          >
            {label.toUpperCase()}
          </text>
        )}
      </svg>
    </div>
  );
};
