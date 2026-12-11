import React, { useId } from 'react';
import { CustomizationOption, FurnitureSvgType, WoodPalette } from '../../types/schema';

const DEFAULT_PALETTE: WoodPalette = {
  main: '#C49A6C',
  light: '#D9B58C',
  dark: '#9C7449',
  grain: '#8C643B',
};

function resolvePalette(options: readonly CustomizationOption[]): WoodPalette {
  const colorWithPalette = options.find((o) => o.option_group === 'COLOR' && o.woodPalette);
  if (colorWithPalette?.woodPalette) return colorWithPalette.woodPalette;
  const materialWithPalette = options.find((o) => o.option_group === 'MATERIAL' && o.woodPalette);
  if (materialWithPalette?.woodPalette) return materialWithPalette.woodPalette;

  // Heuristic fallback for custom user-added options
  const joined = options.map((o) => o.option_value.toLowerCase()).join(' ');
  if (joined.includes('walnut') || joined.includes('espresso') || joined.includes('dark brown')) {
    return { main: '#6E4A30', light: '#8A6042', dark: '#4D321F', grain: '#3E2616' };
  }
  if (joined.includes('beech') || joined.includes('birch') || joined.includes('pale') || joined.includes('sand')) {
    return { main: '#E3CFAF', light: '#F0E2CA', dark: '#C4AD89', grain: '#B59B74' };
  }
  if (joined.includes('pine')) {
    return { main: '#DFBA88', light: '#EDD1A8', dark: '#B8915E', grain: '#A47D4A' };
  }
  if (joined.includes('mdf') || joined.includes('plywood')) {
    return { main: '#D8BD97', light: '#E8D3B3', dark: '#B29671', grain: '#9C805C' };
  }
  if (joined.includes('charcoal') || joined.includes('black') || joined.includes('ebonized')) {
    return { main: '#2E2F31', light: '#45474A', dark: '#1C1D1E', grain: '#141516' };
  }
  if (joined.includes('anthracite') || joined.includes('grey') || joined.includes('gray')) {
    return { main: '#6B7280', light: '#9CA3AF', dark: '#4B5563', grain: '#374151' };
  }
  if (joined.includes('white')) {
    return { main: '#F3EFE6', light: '#FAF8F3', dark: '#DDD5C7', grain: '#C7BDAE' };
  }
  return DEFAULT_PALETTE;
}

export interface FurnitureSvgProps {
  svgType: FurnitureSvgType;
  name: string;
  selectedOptions?: readonly CustomizationOption[];
  className?: string;
}

export const FurnitureSvg: React.FC<FurnitureSvgProps> = ({
  svgType,
  name,
  selectedOptions = [],
  className = 'w-full h-full max-h-[280px] select-none',
}) => {
  const rawId = useId().replace(/:/g, '');
  const mat = resolvePalette(selectedOptions);
  const features = new Set(
    selectedOptions
      .map((o) => o.svgFeature)
      .filter((f): f is string => Boolean(f))
  );

  const hasMetalLegs = features.has('metal-legs');
  const hasOilSheen = features.has('natural-oil');
  const legColor = hasMetalLegs ? '#252628' : mat.dark;
  const legHighlight = hasMetalLegs ? '#45484C' : mat.main;

  const woodMainId = `woodMain-${rawId}`;
  const woodTopId = `woodTop-${rawId}`;
  const woodGrainId = `woodGrain-${rawId}`;
  const shadowId = `softShadow-${rawId}`;

  const cx = 200;

  return (
    <svg viewBox="0 0 400 265" className={className} role="img" aria-label={name}>
      <defs>
        <linearGradient id={woodMainId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={mat.light} />
          <stop offset="55%" stopColor={mat.main} />
          <stop offset="100%" stopColor={mat.dark} />
        </linearGradient>
        <linearGradient id={woodTopId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={mat.light} />
          <stop offset="100%" stopColor={mat.main} />
        </linearGradient>
        <pattern id={woodGrainId} width="40" height="12" patternUnits="userSpaceOnUse">
          <path
            d="M0 4 Q10 2 20 4 T40 4 M0 9 Q15 11 30 9 T40 9"
            stroke={mat.grain}
            strokeWidth="0.7"
            fill="none"
            opacity="0.24"
          />
        </pattern>
        <filter id={shadowId} x="-15%" y="-10%" width="130%" height="130%">
          <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#2C2C2C" floodOpacity="0.14" />
        </filter>
      </defs>

      {svgType === 'dining-table' && (() => {
        const tw = 224;
        const th = 98;
        const x1 = cx - tw / 2;
        const x2 = cx + tw / 2;
        const yTop = 195 - th;
        const yBottom = 212;
        const hasExtension = features.has('extension');
        return (
          <>
            <ellipse cx={cx} cy={yBottom + 2} rx={tw * 0.46} ry="10" fill="#2C2C2C" opacity="0.12" />
            <g filter={`url(#${shadowId})`}>
              <path
                d={`M${x1 + 36} ${yTop + 20} L${x1 + 26} ${yBottom - 10} L${x1 + 36} ${yBottom - 10} L${x1 + 46} ${yTop + 20} Z`}
                fill={legColor}
                opacity="0.78"
              />
              <path
                d={`M${x2 - 36} ${yTop + 20} L${x2 - 26} ${yBottom - 10} L${x2 - 36} ${yBottom - 10} L${x2 - 46} ${yTop + 20} Z`}
                fill={legColor}
                opacity="0.78"
              />
              <rect x={x1 + 18} y={yTop + 20} width={tw - 36} height="12" rx="2" fill={mat.dark} />
              <path
                d={`M${x1 + 24} ${yTop + 22} L${x1 + 12} ${yBottom} L${x1 + 24} ${yBottom} L${x1 + 36} ${yTop + 22} Z`}
                fill={legHighlight}
              />
              <path
                d={`M${x2 - 24} ${yTop + 22} L${x2 - 12} ${yBottom} L${x2 - 24} ${yBottom} L${x2 - 36} ${yTop + 22} Z`}
                fill={legHighlight}
              />
              <polygon
                points={`${x1 + 16},${yTop} ${x2 - 16},${yTop} ${x2},${yTop + 18} ${x1},${yTop + 18}`}
                fill={`url(#${woodTopId})`}
              />
              <polygon
                points={`${x1 + 16},${yTop} ${x2 - 16},${yTop} ${x2},${yTop + 18} ${x1},${yTop + 18}`}
                fill={`url(#${woodGrainId})`}
              />
              <rect x={x1} y={yTop + 18} width={tw} height="10" rx="2" fill={`url(#${woodMainId})`} />
              {hasExtension && (
                <>
                  <line x1={cx - 18} y1={yTop} x2={cx - 22} y2={yTop + 28} stroke={mat.dark} strokeWidth="1.4" strokeDasharray="3 2" />
                  <line x1={cx + 18} y1={yTop} x2={cx + 22} y2={yTop + 28} stroke={mat.dark} strokeWidth="1.4" strokeDasharray="3 2" />
                </>
              )}
              {hasOilSheen && (
                <polygon
                  points={`${x1 + 40},${yTop + 3} ${x1 + 115},${yTop + 3} ${x1 + 96},${yTop + 15} ${x1 + 26},${yTop + 15}`}
                  fill="#FFFFFF"
                  opacity="0.25"
                />
              )}
            </g>
          </>
        );
      })()}

      {svgType === 'bookshelf' && (() => {
        const bw = 152;
        const bh = 186;
        const x1 = cx - bw / 2;
        const x2 = cx + bw / 2;
        const yBottom = 232;
        const yTop = yBottom - bh;
        const shelfCount = features.has('extra-shelf') ? 5 : 4;
        const hasCabinet = features.has('bottom-cabinet');
        const frameColor = hasMetalLegs ? '#252628' : mat.dark;
        const usableH = bh - 12;
        const step = usableH / shelfCount;
        const bookY1 = yTop + step - 24;
        const bookY2 = yTop + step * 2 - 22;

        return (
          <>
            <ellipse cx={cx} cy={yBottom + 3} rx={bw * 0.52} ry="8" fill="#2C2C2C" opacity="0.12" />
            <g filter={`url(#${shadowId})`}>
              <rect x={x1 + 6} y={yTop + 6} width={bw - 12} height={bh - 14} fill="#EFECE6" opacity="0.65" />
              <line x1={x1 + 8} y1={yTop + 10} x2={x2 - 8} y2={yBottom - 16} stroke={frameColor} strokeWidth="2" opacity="0.22" />
              <line x1={x2 - 8} y1={yTop + 10} x2={x1 + 8} y2={yBottom - 16} stroke={frameColor} strokeWidth="2" opacity="0.22" />
              <rect x={x1} y={yTop} width={bw} height="9" rx="2" fill={`url(#${woodMainId})`} />
              {Array.from({ length: shelfCount - 1 }, (_, idx) => {
                const sy = yTop + (idx + 1) * step;
                return (
                  <g key={idx}>
                    <rect x={x1 + 5} y={sy} width={bw - 10} height="8" fill={`url(#${woodMainId})`} />
                    <rect x={x1 + 5} y={sy} width={bw - 10} height="8" fill={`url(#${woodGrainId})`} />
                  </g>
                );
              })}
              <rect x={x1} y={yBottom - 16} width={bw} height="9" rx="2" fill={`url(#${woodMainId})`} />
              <rect x={x1 + 18} y={bookY1} width="8" height="24" rx="1" fill="#4A523B" />
              <rect x={x1 + 28} y={bookY1 + 4} width="7" height="20" rx="1" fill="#8B6542" />
              <rect x={x1 + 37} y={bookY1 + 2} width="8" height="22" rx="1" fill="#D5C5AE" />
              <circle cx={x2 - 28} cy={bookY1 + 14} r="10" fill="#5D6B4A" opacity="0.85" />
              <rect x={x2 - 48} y={bookY2} width="9" height="22" rx="1" fill="#4A523B" opacity="0.8" />
              <rect x={x2 - 37} y={bookY2 + 3} width="8" height="19" rx="1" fill="#C49A6C" />
              {hasCabinet && (
                <>
                  <rect
                    x={x1 + 7}
                    y={yBottom - step - 6}
                    width={bw - 14}
                    height={step - 8}
                    rx="2"
                    fill={`url(#${woodMainId})`}
                    stroke={mat.dark}
                    strokeWidth="1"
                  />
                  <rect
                    x={x1 + 7}
                    y={yBottom - step - 6}
                    width={bw - 14}
                    height={step - 8}
                    rx="2"
                    fill={`url(#${woodGrainId})`}
                  />
                  <line x1={cx} y1={yBottom - step - 6} x2={cx} y2={yBottom - 14} stroke={mat.dark} strokeWidth="1.5" />
                  <rect x={cx - 10} y={yBottom - step / 2 - 14} width="3.5" height="12" rx="1.5" fill={frameColor} />
                  <rect x={cx + 6.5} y={yBottom - step / 2 - 14} width="3.5" height="12" rx="1.5" fill={frameColor} />
                </>
              )}
              <rect x={x1} y={yTop} width="7" height={bh} rx="2" fill={frameColor} />
              <rect x={x2 - 7} y={yTop} width="7" height={bh} rx="2" fill={frameColor} />
            </g>
          </>
        );
      })()}

      {svgType === 'wardrobe' && (() => {
        const gw = 178;
        const gh = 188;
        const x1 = cx - gw / 2;
        const x2 = cx + gw / 2;
        const yBottom = 232;
        const yTop = yBottom - gh;
        const doorW = (gw - 12) / 3;
        const hasMirror = features.has('mirror-door');
        const hasDrawer = features.has('extra-drawer');

        return (
          <>
            <ellipse cx={cx} cy={yBottom + 3} rx={gw * 0.52} ry="9" fill="#2C2C2C" opacity="0.13" />
            <g filter={`url(#${shadowId})`}>
              <rect x={x1} y={yTop} width={gw} height={gh - 8} rx="4" fill={mat.dark} />
              <rect x={x1 + 4} y={yBottom - 10} width={gw - 8} height="10" rx="2" fill={mat.dark} />
              <rect x={x1 + 4} y={yTop + 4} width={doorW - 2} height={gh - 18} rx="2" fill={`url(#${woodMainId})`} />
              <rect x={x1 + 4} y={yTop + 4} width={doorW - 2} height={gh - 18} rx="2" fill={`url(#${woodGrainId})`} />

              {hasMirror ? (
                <>
                  <rect
                    x={x1 + 6 + doorW}
                    y={yTop + 4}
                    width={doorW - 2}
                    height={gh - 18}
                    rx="2"
                    fill="#DCE6EB"
                    stroke={mat.main}
                    strokeWidth="3"
                  />
                  <polygon
                    points={`${x1 + 10 + doorW},${yTop + 8} ${x1 + 32 + doorW},${yTop + 8} ${x1 + 10 + doorW},${yTop + 65}`}
                    fill="#FFFFFF"
                    opacity="0.55"
                  />
                </>
              ) : (
                <>
                  <rect x={x1 + 6 + doorW} y={yTop + 4} width={doorW - 2} height={gh - 18} rx="2" fill={`url(#${woodMainId})`} />
                  <rect x={x1 + 6 + doorW} y={yTop + 4} width={doorW - 2} height={gh - 18} rx="2" fill={`url(#${woodGrainId})`} />
                </>
              )}

              <rect x={x1 + 8 + doorW * 2} y={yTop + 4} width={doorW - 2} height={gh - 18} rx="2" fill={`url(#${woodMainId})`} />
              <rect x={x1 + 8 + doorW * 2} y={yTop + 4} width={doorW - 2} height={gh - 18} rx="2" fill={`url(#${woodGrainId})`} />

              {hasDrawer && (
                <>
                  <rect x={x1 + 8 + doorW * 2} y={yBottom - 68} width={doorW - 2} height="18" rx="1.5" fill={mat.light} stroke={mat.dark} strokeWidth="1" />
                  <rect x={x1 + 8 + doorW * 2} y={yBottom - 48} width={doorW - 2} height="18" rx="1.5" fill={mat.light} stroke={mat.dark} strokeWidth="1" />
                  <rect x={x1 + 8 + doorW * 2} y={yBottom - 28} width={doorW - 2} height="18" rx="1.5" fill={mat.light} stroke={mat.dark} strokeWidth="1" />
                  <line x1={x1 + 16 + doorW * 2} y1={yBottom - 59} x2={x1 + doorW * 3 - 10} y2={yBottom - 59} stroke={mat.dark} strokeWidth="2" strokeLinecap="round" />
                  <line x1={x1 + 16 + doorW * 2} y1={yBottom - 39} x2={x1 + doorW * 3 - 10} y2={yBottom - 39} stroke={mat.dark} strokeWidth="2" strokeLinecap="round" />
                  <line x1={x1 + 16 + doorW * 2} y1={yBottom - 19} x2={x1 + doorW * 3 - 10} y2={yBottom - 19} stroke={mat.dark} strokeWidth="2" strokeLinecap="round" />
                </>
              )}

              <rect x={x1 + doorW - 6} y={yTop + gh * 0.38} width="3.5" height="38" rx="1.8" fill="#2C2C2C" opacity="0.7" />
              <rect x={x1 + doorW + 10} y={yTop + gh * 0.38} width="3.5" height="38" rx="1.8" fill="#2C2C2C" opacity="0.7" />
              <rect x={x1 + doorW * 2 + 12} y={yTop + gh * 0.38} width="3.5" height="38" rx="1.8" fill="#2C2C2C" opacity="0.7" />
              {hasOilSheen && (
                <rect x={x1 + 6} y={yTop + 8} width="12" height={gh - 26} rx="2" fill="#FFFFFF" opacity="0.16" />
              )}
              {hasDrawer && <circle cx={x2 - 14} cy={yTop + 16} r="7" fill="#4A523B" />}
            </g>
          </>
        );
      })()}

      {svgType === 'tv-unit' && (() => {
        const uw = 230;
        const uh = 78;
        const x1 = cx - uw / 2;
        const x2 = cx + uw / 2;
        const yBottom = 216;
        const yTop = yBottom - uh;
        const bodyH = uh - 26;
        const hasCable = features.has('cable-channel');

        return (
          <>
            <rect x={cx - 64} y={yTop - 76} width="128" height="68" rx="4" fill="#2C2E31" opacity="0.9" />
            <rect x={cx - 60} y={yTop - 72} width="120" height="60" rx="2" fill="#3C4045" />
            <rect x={cx - 8} y={yTop - 8} width="16" height="8" fill="#2C2E31" />
            <rect x={cx - 28} y={yTop - 2} width="56" height="3" rx="1.5" fill="#2C2E31" />
            <ellipse cx={cx} cy={yBottom + 2} rx={uw * 0.48} ry="8" fill="#2C2C2C" opacity="0.12" />
            <g filter={`url(#${shadowId})`}>
              <path d={`M${x1 + 22} ${yTop + bodyH} L${x1 + 14} ${yBottom} L${x1 + 22} ${yBottom} L${x1 + 30} ${yTop + bodyH} Z`} fill={legColor} />
              <path d={`M${x2 - 22} ${yTop + bodyH} L${x2 - 14} ${yBottom} L${x2 - 22} ${yBottom} L${x2 - 30} ${yTop + bodyH} Z`} fill={legColor} />
              <rect x={cx - 3.5} y={yTop + bodyH} width="7" height={yBottom - (yTop + bodyH) - 2} fill={legColor} opacity="0.8" />
              <rect x={x1} y={yTop} width={uw} height={bodyH} rx="6" fill={`url(#${woodMainId})`} />
              <rect x={x1} y={yTop} width={uw} height={bodyH} rx="6" fill={`url(#${woodGrainId})`} />
              <rect x={x1 + 6} y={yTop + 6} width={uw * 0.3} height={bodyH - 12} rx="3" fill={mat.light} stroke={mat.dark} strokeWidth="1" />
              <rect x={x2 - uw * 0.3 - 6} y={yTop + 6} width={uw * 0.3} height={bodyH - 12} rx="3" fill={mat.light} stroke={mat.dark} strokeWidth="1" />
              <circle cx={x1 + uw * 0.3 - 4} cy={yTop + bodyH / 2} r="3" fill={legColor} />
              <circle cx={x2 - uw * 0.3 + 4} cy={yTop + bodyH / 2} r="3" fill={legColor} />
              <rect x={x1 + uw * 0.33} y={yTop + 6} width={uw * 0.34} height={bodyH - 12} rx="2" fill={mat.dark} opacity="0.72" />
              <rect x={x1 + uw * 0.33} y={yTop + bodyH / 2 - 2} width={uw * 0.34} height="5" fill={mat.main} />
              {hasCable && <circle cx={cx} cy={yTop + bodyH * 0.28} r="5.5" fill="#1F2022" stroke="#6B7075" strokeWidth="1.5" />}
            </g>
          </>
        );
      })()}

      {svgType === 'study-desk' && (() => {
        const dw = 212;
        const dh = 104;
        const x1 = cx - dw / 2;
        const x2 = cx + dw / 2;
        const yBottom = 218;
        const yTop = yBottom - dh;
        const hasDrawer = features.has('extra-drawer');
        const hasCable = features.has('cable-channel');

        return (
          <>
            <ellipse cx={cx} cy={yBottom + 2} rx={dw * 0.47} ry="9" fill="#2C2C2C" opacity="0.12" />
            <g filter={`url(#${shadowId})`}>
              <rect x={x1 + 14} y={yTop + 16} width="10" height={dh - 16} rx="2" fill={legColor} />
              <rect x={x2 - 24} y={yTop + 16} width="10" height={dh - 16} rx="2" fill={legColor} />
              {hasMetalLegs && <rect x={x1 + 14} y={yBottom - 16} width={dw - 28} height="4" fill="#252628" opacity="0.8" />}
              <rect x={x1 + 24} y={yTop + 16} width={dw - 48} height="18" fill={mat.main} stroke={mat.dark} strokeWidth="1" />
              <line x1={cx - 18} y1={yTop + 25} x2={cx + 18} y2={yTop + 25} stroke={mat.dark} strokeWidth="2.5" strokeLinecap="round" />
              {hasDrawer && (
                <>
                  <rect x={x2 - 74} y={yTop + 16} width="54" height="58" rx="2" fill={`url(#${woodMainId})`} stroke={mat.dark} strokeWidth="1.2" />
                  <line x1={x2 - 74} y1={yTop + 45} x2={x2 - 20} y2={yTop + 45} stroke={mat.dark} strokeWidth="1.2" />
                  <rect x={x2 - 55} y={yTop + 28} width="16" height="3.5" rx="1.5" fill={legColor} />
                  <rect x={x2 - 55} y={yTop + 57} width="16" height="3.5" rx="1.5" fill={legColor} />
                </>
              )}
              <polygon points={`${x1 + 10},${yTop} ${x2 - 10},${yTop} ${x2},${yTop + 12} ${x1},${yTop + 12}`} fill={`url(#${woodTopId})`} />
              <rect x={x1} y={yTop + 12} width={dw} height="8" rx="2" fill={`url(#${woodMainId})`} />
              <rect x={x1} y={yTop + 12} width={dw} height="8" rx="2" fill={`url(#${woodGrainId})`} />
              {hasCable && (
                <>
                  <rect x={cx - 18} y={yTop + 3} width="36" height="6" rx="2" fill="#2C2E31" />
                  <circle cx={cx - 8} cy={yTop + 6} r="1.5" fill="#9CA3AF" />
                  <circle cx={cx + 8} cy={yTop + 6} r="1.5" fill="#9CA3AF" />
                </>
              )}
              {hasOilSheen && (
                <polygon points={`${x1 + 26},${yTop + 2} ${x1 + 88},${yTop + 2} ${x1 + 74},${yTop + 10} ${x1 + 16},${yTop + 10}`} fill="#FFFFFF" opacity="0.22" />
              )}
            </g>
          </>
        );
      })()}

      {svgType === 'modular-sofa' && (() => {
        const sw = 230;
        const sh = 104;
        const x1 = cx - sw / 2;
        const x2 = cx + sw / 2;
        const yBottom = 216;
        const yTop = yBottom - sh;
        const hasLinen = features.has('linen-fabric');
        const hasOttoman = features.has('ottoman-module');
        const fabricMain = hasLinen ? '#EDE6DA' : '#F4F1EA';
        const fabricDark = hasLinen ? '#D8CEBC' : '#DFD9CE';

        return (
          <>
            <ellipse cx={cx} cy={yBottom + 4} rx={sw * 0.5} ry="10" fill="#2C2C2C" opacity="0.13" />
            <g filter={`url(#${shadowId})`}>
              <rect x={x1 + 18} y={yBottom - 18} width="9" height="18" rx="2" fill={legColor} />
              <rect x={x2 - 27} y={yBottom - 18} width="9" height="18" rx="2" fill={legColor} />
              <rect x={cx - 4} y={yBottom - 18} width="8" height="16" rx="2" fill={legColor} />
              <rect x={x1 + 4} y={yBottom - 32} width={sw - 8} height="16" rx="4" fill={`url(#${woodMainId})`} />
              <rect x={x1 + 4} y={yBottom - 32} width={sw - 8} height="16" rx="4" fill={`url(#${woodGrainId})`} />
              <rect x={x1 + 22} y={yTop} width={(sw - 48) / 2} height={sh * 0.56} rx="12" fill={fabricDark} stroke="#CFC6B8" strokeWidth="1.2" />
              <rect x={cx + 2} y={yTop} width={(sw - 48) / 2} height={sh * 0.56} rx="12" fill={fabricDark} stroke="#CFC6B8" strokeWidth="1.2" />
              <rect x={x1 + 20} y={yBottom - 62} width={(sw - 44) / 2} height="32" rx="9" fill={fabricMain} stroke="#D5CCBE" strokeWidth="1.2" />
              <rect x={cx + 2} y={yBottom - 62} width={(sw - 44) / 2} height="32" rx="9" fill={fabricMain} stroke="#D5CCBE" strokeWidth="1.2" />
              <rect x={x1} y={yTop + 26} width="24" height={sh - 46} rx="9" fill={fabricMain} stroke="#D5CCBE" strokeWidth="1.2" />
              <rect x={x2 - 24} y={yTop + 26} width="24" height={sh - 46} rx="9" fill={fabricMain} stroke="#D5CCBE" strokeWidth="1.2" />
              <rect x={x1 + 28} y={yTop + 18} width="28" height="26" rx="6" fill="#4A523B" opacity="0.88" transform={`rotate(-7 ${x1 + 42} ${yTop + 31})`} />
              <rect x={x2 - 56} y={yTop + 18} width="28" height="26" rx="6" fill={mat.main} opacity="0.85" transform={`rotate(8 ${x2 - 42} ${yTop + 31})`} />
              {hasOttoman && (
                <>
                  <rect x={x2 - 78} y={yBottom - 44} width="74" height="24" rx="8" fill={fabricMain} stroke="#CFC6B8" strokeWidth="1.4" />
                  <rect x={x2 - 75} y={yBottom - 20} width="68" height="10" rx="3" fill={`url(#${woodMainId})`} />
                  <rect x={x2 - 70} y={yBottom - 10} width="7" height="10" rx="1.5" fill={legColor} />
                  <rect x={x2 - 18} y={yBottom - 10} width="7" height="10" rx="1.5" fill={legColor} />
                </>
              )}
            </g>
          </>
        );
      })()}

      {svgType === 'coffee-table' && (() => {
        const tw = 210;
        const x1 = cx - tw / 2;
        const x2 = cx + tw / 2;
        const yTop = 136;
        const yBottom = 212;
        return (
          <>
            <ellipse cx={cx} cy={yBottom + 2} rx={tw * 0.45} ry="9" fill="#2C2C2C" opacity="0.12" />
            <g filter={`url(#${shadowId})`}>
              <path d={`M${x1 + 26} ${yTop + 20} L${x1 + 16} ${yBottom} L${x1 + 26} ${yBottom} L${x1 + 36} ${yTop + 20} Z`} fill={legColor} />
              <path d={`M${x2 - 26} ${yTop + 20} L${x2 - 16} ${yBottom} L${x2 - 26} ${yBottom} L${x2 - 36} ${yTop + 20} Z`} fill={legColor} />
              <rect x={x1 + 22} y={yBottom - 26} width={tw - 44} height="8" rx="3" fill={mat.dark} opacity="0.85" />
              <polygon
                points={`${x1 + 16},${yTop} ${x2 - 16},${yTop} ${x2},${yTop + 16} ${x1},${yTop + 16}`}
                fill={`url(#${woodTopId})`}
              />
              <polygon
                points={`${x1 + 16},${yTop} ${x2 - 16},${yTop} ${x2},${yTop + 16} ${x1},${yTop + 16}`}
                fill={`url(#${woodGrainId})`}
              />
              <rect x={x1} y={yTop + 16} width={tw} height="11" rx="4" fill={`url(#${woodMainId})`} />
              {hasOilSheen && (
                <polygon
                  points={`${x1 + 36},${yTop + 3} ${x1 + 108},${yTop + 3} ${x1 + 90},${yTop + 13} ${x1 + 24},${yTop + 13}`}
                  fill="#FFFFFF"
                  opacity="0.25"
                />
              )}
            </g>
          </>
        );
      })()}

      {svgType === 'bed-frame' && (() => {
        const bw = 232;
        const x1 = cx - bw / 2;
        const x2 = cx + bw / 2;
        const yBottom = 216;
        return (
          <>
            <ellipse cx={cx} cy={yBottom + 4} rx={bw * 0.48} ry="9" fill="#2C2C2C" opacity="0.12" />
            <g filter={`url(#${shadowId})`}>
              {/* Headboard */}
              <rect x={x1 + 8} y={66} width={bw - 16} height="92" rx="6" fill={`url(#${woodMainId})`} />
              <rect x={x1 + 8} y={66} width={bw - 16} height="92" rx="6" fill={`url(#${woodGrainId})`} />
              <line x1={x1 + 18} y1={96} x2={x2 - 18} y2={96} stroke={mat.dark} strokeWidth="1.5" opacity="0.55" />
              {/* Pillows & Mattress */}
              <rect x={x1 + 24} y={114} width="82" height="32" rx="8" fill="#F4F1EA" stroke="#D5CCBE" strokeWidth="1.2" />
              <rect x={cx + 8} y={114} width="82" height="32" rx="8" fill="#F4F1EA" stroke="#D5CCBE" strokeWidth="1.2" />
              <rect x={x1 + 12} y={138} width={bw - 24} height="34" rx="6" fill="#FAF8F3" stroke="#DDD5C7" strokeWidth="1.2" />
              <rect x={x1 + 12} y={152} width={bw - 24} height="22" rx="4" fill="#5D6B4A" opacity="0.85" />
              {/* Timber Side Rails & Legs */}
              <rect x={x1} y={170} width={bw} height="22" rx="4" fill={`url(#${woodMainId})`} />
              <rect x={x1 + 10} y={192} width="12" height="24" rx="2" fill={legColor} />
              <rect x={x2 - 22} y={192} width="12" height="24" rx="2" fill={legColor} />
              {hasOilSheen && (
                <rect x={x1 + 16} y={74} width="24" height="60" rx="3" fill="#FFFFFF" opacity="0.14" />
              )}
            </g>
          </>
        );
      })()}

      {svgType === 'bespoke-console' && (() => {
        const cw = 200;
        const ch = 100;
        const x1 = cx - cw / 2;
        const x2 = cx + cw / 2;
        const yBottom = 216;
        const yTop = yBottom - ch;
        return (
          <>
            <ellipse cx={cx} cy={yBottom + 2} rx={cw * 0.45} ry="9" fill="#2C2C2C" opacity="0.12" />
            <g filter={`url(#${shadowId})`}>
              <rect x={x1 + 16} y={yTop + 56} width="10" height="44" rx="2" fill={legColor} />
              <rect x={x2 - 26} y={yTop + 56} width="10" height="44" rx="2" fill={legColor} />
              <rect x={x1} y={yTop} width={cw} height="56" rx="6" fill={`url(#${woodMainId})`} />
              <rect x={x1} y={yTop} width={cw} height="56" rx="6" fill={`url(#${woodGrainId})`} />
              <line x1={cx} y1={yTop + 6} x2={cx} y2={yTop + 50} stroke={mat.dark} strokeWidth="1.5" />
              <rect x={x1 + 14} y={yTop + 10} width="74" height="36" rx="3" fill={mat.light} opacity="0.55" />
              <rect x={cx + 12} y={yTop + 10} width="74" height="36" rx="3" fill={mat.light} opacity="0.55" />
              <circle cx={cx - 18} cy={yTop + 28} r="3.5" fill={legColor} />
              <circle cx={cx + 18} cy={yTop + 28} r="3.5" fill={legColor} />
            </g>
          </>
        );
      })()}
    </svg>
  );
};
