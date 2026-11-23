import React from 'react';
import { useI18n } from '../../i18n/I18nContext';

export interface HeroBannerProps {
  onExploreCatalog: () => void;
  onJumpHowItWorks: () => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({ onExploreCatalog, onJumpHowItWorks }) => {
  const { t } = useI18n();

  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-[#EFEAE2] via-[#E5DDD2] to-[#D6C9B8]">
      {/* Architectural Interior Showroom SVG Illustration */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
        {/* Desktop Room Scene: 1440x560 wide angle */}
        <svg viewBox="0 0 1440 560" preserveAspectRatio="xMidYMid slice" className="hidden md:block w-full h-full opacity-95" aria-hidden="true">
          <defs>
            <linearGradient id="heroWall" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#DDD5C8" />
              <stop offset="55%" stopColor="#D0C5B6" />
              <stop offset="100%" stopColor="#C0B3A1" />
            </linearGradient>
            <linearGradient id="heroFloor" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#BFA98E" />
              <stop offset="100%" stopColor="#A89074" />
            </linearGradient>
            <linearGradient id="heroWood" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#B98E62" />
              <stop offset="100%" stopColor="#8B6542" />
            </linearGradient>
            <linearGradient id="heroSofa" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F6F2EB" />
              <stop offset="100%" stopColor="#DFD6C7" />
            </linearGradient>
            <linearGradient id="sunlight" x1="1" y1="0" x2="0.2" y2="1">
              <stop offset="0%" stopColor="#FFFDF8" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#FFFDF8" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="textScrim" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#2E2A25" stopOpacity="0.72" />
              <stop offset="65%" stopColor="#2E2A25" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#2E2A25" stopOpacity="0" />
            </linearGradient>
          </defs>

          <rect width="1440" height="410" fill="url(#heroWall)" />
          <rect y="410" width="1440" height="150" fill="url(#heroFloor)" />
          <line x1="0" y1="410" x2="1440" y2="410" stroke="#A69783" strokeWidth="2" />

          <polygon points="1440,0 1180,0 740,560 1440,560" fill="url(#sunlight)" />
          <rect x="1340" y="30" width="100" height="360" fill="#F9F6F0" opacity="0.85" />
          <rect x="1340" y="30" width="10" height="360" fill="#8B6542" opacity="0.4" />

          <path d="M1070 320 L1070 155 A70 70 0 0 1 1210 155 L1210 320 Z" fill="#C6BAAB" opacity="0.8" />
          <ellipse cx="1140" cy="295" rx="22" ry="26" fill="#E9E2D8" />
          <rect x="1132" y="255" width="16" height="18" rx="4" fill="#E9E2D8" />
          <path d="M1140 255 Q1132 220 1118 205 M1140 255 Q1148 215 1162 200" stroke="#5A6349" strokeWidth="2.5" fill="none" strokeLinecap="round" />

          <g transform="translate(740, 75)" opacity="0.92">
            <rect x="0" y="0" width="240" height="335" fill="none" stroke="url(#heroWood)" strokeWidth="10" rx="2" />
            <line x1="80" y1="0" x2="80" y2="335" stroke="url(#heroWood)" strokeWidth="7" />
            <line x1="160" y1="0" x2="160" y2="335" stroke="url(#heroWood)" strokeWidth="7" />
            <line x1="0" y1="85" x2="240" y2="85" stroke="url(#heroWood)" strokeWidth="7" />
            <line x1="0" y1="170" x2="240" y2="170" stroke="url(#heroWood)" strokeWidth="7" />
            <line x1="0" y1="255" x2="240" y2="255" stroke="url(#heroWood)" strokeWidth="7" />
            <rect x="16" y="42" width="12" height="40" fill="#4A523B" rx="1" />
            <rect x="30" y="48" width="10" height="34" fill="#D9CBB8" rx="1" />
            <rect x="42" y="45" width="11" height="37" fill="#8B6542" rx="1" />
            <circle cx="120" cy="65" r="16" fill="#EAE3D8" />
            <rect x="180" y="130" width="44" height="36" fill="#C49A6C" rx="3" opacity="0.7" />
            <rect x="96" y="135" width="14" height="32" fill="#4A523B" rx="1" />
            <rect x="112" y="140" width="12" height="27" fill="#A67C52" rx="1" />
          </g>

          <ellipse cx="1020" cy="485" rx="340" ry="48" fill="#E6DEC8" opacity="0.7" />

          <g transform="translate(765, 290)">
            <ellipse cx="255" cy="172" rx="260" ry="18" fill="#5A4A3A" opacity="0.22" />
            <rect x="28" y="148" width="10" height="22" rx="2" fill="#6E4A30" />
            <rect x="472" y="148" width="10" height="22" rx="2" fill="#6E4A30" />
            <rect x="250" y="148" width="10" height="20" rx="2" fill="#6E4A30" />
            <rect x="10" y="96" width="490" height="58" rx="12" fill="url(#heroSofa)" />
            <rect x="36" y="26" width="142" height="80" rx="14" fill="#F2ECE2" stroke="#DFD5C5" strokeWidth="1.5" />
            <rect x="184" y="26" width="142" height="80" rx="14" fill="#F2ECE2" stroke="#DFD5C5" strokeWidth="1.5" />
            <rect x="332" y="26" width="142" height="80" rx="14" fill="#F2ECE2" stroke="#DFD5C5" strokeWidth="1.5" />
            <rect x="34" y="88" width="146" height="44" rx="10" fill="#F9F6F0" stroke="#E5DDD0" strokeWidth="1.5" />
            <rect x="182" y="88" width="146" height="44" rx="10" fill="#F9F6F0" stroke="#E5DDD0" strokeWidth="1.5" />
            <rect x="330" y="88" width="146" height="44" rx="10" fill="#F9F6F0" stroke="#E5DDD0" strokeWidth="1.5" />
            <rect x="4" y="60" width="38" height="92" rx="12" fill="#EBE4D8" stroke="#DDD4C5" strokeWidth="1.5" />
            <rect x="468" y="60" width="38" height="92" rx="12" fill="#EBE4D8" stroke="#DDD4C5" strokeWidth="1.5" />
            <rect x="48" y="48" width="46" height="42" rx="8" fill="#4A523B" opacity="0.85" transform="rotate(-7 70 70)" />
            <rect x="415" y="48" width="46" height="42" rx="8" fill="#B88B5E" opacity="0.8" transform="rotate(8 438 70)" />
          </g>

          <g transform="translate(875, 442)">
            <ellipse cx="140" cy="54" rx="135" ry="12" fill="#4A3C2E" opacity="0.22" />
            <rect x="42" y="18" width="12" height="36" rx="3" fill="#7D5A38" />
            <rect x="226" y="18" width="12" height="36" rx="3" fill="#7D5A38" />
            <rect x="10" y="4" width="260" height="18" rx="9" fill="url(#heroWood)" />
            <rect x="18" y="6" width="244" height="5" rx="2.5" fill="#D5AE82" opacity="0.45" />
            <rect x="85" y="-4" width="60" height="8" rx="2" fill="#F5F1E8" />
            <circle cx="176" cy="-6" r="10" fill="#4A523B" />
          </g>

          <g transform="translate(1285, 325)">
            <path d="M10 95 L18 140 L52 140 L60 95 Z" fill="#C49A6C" />
            <rect x="6" y="88" width="58" height="10" rx="4" fill="#AE8254" />
            <path d="M35 88 Q20 45 5 25 Q28 42 35 65 Z" fill="#4A523B" />
            <path d="M35 88 Q52 45 68 20 Q46 42 35 65 Z" fill="#5C664A" />
            <path d="M35 88 Q35 35 32 5 Q44 35 35 68 Z" fill="#3E4631" />
          </g>

          <rect width="820" height="560" fill="url(#textScrim)" />
        </svg>

        {/* Mobile Room Scene: 420x680 portrait framing, sofa & table fully centered at bottom, no cutoffs */}
        <svg viewBox="0 0 420 680" preserveAspectRatio="xMidYMid slice" className="md:hidden w-full h-full opacity-95" aria-hidden="true">
          <defs>
            <linearGradient id="mHeroWall" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#DDD5C8" />
              <stop offset="60%" stopColor="#D0C5B6" />
              <stop offset="100%" stopColor="#C0B3A1" />
            </linearGradient>
            <linearGradient id="mHeroFloor" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#BFA98E" />
              <stop offset="100%" stopColor="#A89074" />
            </linearGradient>
            <linearGradient id="mHeroWood" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#B98E62" />
              <stop offset="100%" stopColor="#8B6542" />
            </linearGradient>
            <linearGradient id="mHeroSofa" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F6F2EB" />
              <stop offset="100%" stopColor="#DFD6C7" />
            </linearGradient>
            <linearGradient id="mSunlight" x1="1" y1="0" x2="0.1" y2="1">
              <stop offset="0%" stopColor="#FFFDF8" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#FFFDF8" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="mTextScrim" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#24211D" stopOpacity="0.82" />
              <stop offset="55%" stopColor="#24211D" stopOpacity="0.65" />
              <stop offset="78%" stopColor="#24211D" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#24211D" stopOpacity="0.05" />
            </linearGradient>
          </defs>

          <rect width="420" height="510" fill="url(#mHeroWall)" />
          <rect y="510" width="420" height="170" fill="url(#mHeroFloor)" />
          <line x1="0" y1="510" x2="420" y2="510" stroke="#A69783" strokeWidth="2" />

          {/* Sunlight */}
          <polygon points="420,0 260,0 60,680 420,680" fill="url(#mSunlight)" />

          {/* Decorative Wall Art / Shelf */}
          <g transform="translate(45, 95)" opacity="0.85">
            <rect x="0" y="0" width="110" height="150" fill="none" stroke="url(#mHeroWood)" strokeWidth="6" rx="2" />
            <line x1="0" y1="75" x2="110" y2="75" stroke="url(#mHeroWood)" strokeWidth="5" />
            <circle cx="55" cy="40" r="14" fill="#EAE3D8" />
            <rect x="18" y="95" width="12" height="32" fill="#4A523B" rx="1" />
            <rect x="34" y="98" width="10" height="28" fill="#B98E62" rx="1" />
            <rect x="70" y="105" width="22" height="20" fill="#D9CBB8" rx="2" />
          </g>

          {/* Wall Niche with botanical vase on right */}
          <path d="M315 200 L315 110 A35 35 0 0 1 385 110 L385 200 Z" fill="#C6BAAB" opacity="0.75" />
          <ellipse cx="350" cy="185" rx="15" ry="18" fill="#E9E2D8" />
          <path d="M350 167 Q345 135 335 120 M350 167 Q356 130 368 115" stroke="#5A6349" strokeWidth="2" fill="none" strokeLinecap="round" />

          {/* Natural Rug underneath sofa */}
          <ellipse cx="210" cy="580" rx="190" ry="34" fill="#E6DEC8" opacity="0.75" />

          {/* Modern Keten Koltuk (Entire sofa centered at bottom, 100% visible) */}
          <g transform="translate(35, 435)">
            <ellipse cx="175" cy="120" rx="170" ry="14" fill="#5A4A3A" opacity="0.22" />
            {/* Legs */}
            <rect x="22" y="105" width="8" height="16" rx="2" fill="#6E4A30" />
            <rect x="320" y="105" width="8" height="16" rx="2" fill="#6E4A30" />
            <rect x="171" y="105" width="8" height="14" rx="2" fill="#6E4A30" />
            {/* Sofa base */}
            <rect x="6" y="68" width="338" height="42" rx="10" fill="url(#mHeroSofa)" />
            {/* Back cushions */}
            <rect x="24" y="18" width="96" height="58" rx="10" fill="#F2ECE2" stroke="#DFD5C5" strokeWidth="1.2" />
            <rect x="126" y="18" width="96" height="58" rx="10" fill="#F2ECE2" stroke="#DFD5C5" strokeWidth="1.2" />
            <rect x="228" y="18" width="96" height="58" rx="10" fill="#F2ECE2" stroke="#DFD5C5" strokeWidth="1.2" />
            {/* Seat cushions */}
            <rect x="22" y="62" width="100" height="32" rx="8" fill="#F9F6F0" stroke="#E5DDD0" strokeWidth="1.2" />
            <rect x="124" y="62" width="100" height="32" rx="8" fill="#F9F6F0" stroke="#E5DDD0" strokeWidth="1.2" />
            <rect x="226" y="62" width="100" height="32" rx="8" fill="#F9F6F0" stroke="#E5DDD0" strokeWidth="1.2" />
            {/* Armrests */}
            <rect x="2" y="42" width="26" height="68" rx="9" fill="#EBE4D8" stroke="#DDD4C5" strokeWidth="1.2" />
            <rect x="322" y="42" width="26" height="68" rx="9" fill="#EBE4D8" stroke="#DDD4C5" strokeWidth="1.2" />
            {/* Pillows */}
            <rect x="32" y="34" width="32" height="30" rx="6" fill="#4A523B" opacity="0.85" transform="rotate(-6 48 49)" />
            <rect x="284" y="34" width="32" height="30" rx="6" fill="#B88B5E" opacity="0.8" transform="rotate(7 300 49)" />
          </g>

          {/* Coffee Table in front of Sofa */}
          <g transform="translate(120, 560)">
            <ellipse cx="90" cy="38" rx="85" ry="9" fill="#4A3C2E" opacity="0.2" />
            <rect x="26" y="14" width="8" height="26" rx="2" fill="#7D5A38" />
            <rect x="146" y="14" width="8" height="26" rx="2" fill="#7D5A38" />
            <rect x="6" y="4" width="168" height="13" rx="6.5" fill="url(#mHeroWood)" />
            <rect x="55" y="-1" width="38" height="6" rx="1.5" fill="#F5F1E8" />
            <circle cx="115" cy="-2" r="7" fill="#4A523B" />
          </g>

          {/* Full vertical text scrim ensuring typography contrast on mobile */}
          <rect width="420" height="680" fill="url(#mTextScrim)" />
        </svg>
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 bg-white/15 backdrop-blur-md border border-white/25 text-white text-xs sm:text-sm font-medium px-3.5 py-1.5 rounded-full mb-5">
            <span className="w-2 h-2 rounded-full bg-wood-oak" aria-hidden="true" />
            {t.hero.badge}
          </span>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-[1.12] drop-shadow-sm">
            {t.hero.title}
          </h1>
          <p className="mt-4 text-base sm:text-lg text-white/90 leading-relaxed max-w-xl font-normal">
            {t.hero.subtitle}
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              onClick={onExploreCatalog}
              className="inline-flex items-center justify-center gap-2 bg-olive hover:bg-olive-hover text-white font-semibold px-7 py-3.5 rounded-full shadow-lg shadow-black/15 transition-all hover:-translate-y-0.5 text-sm sm:text-base"
            >
              {t.hero.browseCta}
            </button>
            <button
              type="button"
              onClick={onJumpHowItWorks}
              className="inline-flex items-center justify-center gap-2 bg-white/15 hover:bg-white/25 backdrop-blur-md text-white border border-white/40 font-semibold px-7 py-3.5 rounded-full transition-all text-sm sm:text-base"
            >
              {t.hero.howItWorksCta}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
