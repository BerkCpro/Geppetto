import React from 'react';
import { ProductCategory } from '../../types/schema';

export const CategorySvg: React.FC<{ category: ProductCategory }> = ({ category }) => {
  if (category === 'Living Room') {
    return (
      <svg viewBox="0 0 280 180" className="w-full h-full object-cover" aria-hidden="true">
        <rect width="280" height="135" fill="#E6DFD5" />
        <rect y="135" width="280" height="45" fill="#CBB89D" />
        <ellipse cx="140" cy="152" rx="95" ry="12" fill="#9E8B73" opacity="0.35" />
        <rect x="108" y="24" width="64" height="44" rx="3" fill="#FAF7F2" stroke="#8B6542" strokeWidth="3" />
        <circle cx="140" cy="46" r="11" fill="#4A523B" opacity="0.65" />
        <rect x="46" y="88" width="188" height="46" rx="10" fill="#F5F0E6" stroke="#DCD2C2" strokeWidth="2" />
        <rect x="56" y="74" width="80" height="32" rx="8" fill="#EFE8DC" />
        <rect x="144" y="74" width="80" height="32" rx="8" fill="#EFE8DC" />
        <rect x="42" y="88" width="18" height="46" rx="6" fill="#E7DFD2" />
        <rect x="220" y="88" width="18" height="46" rx="6" fill="#E7DFD2" />
        <rect x="56" y="134" width="7" height="14" rx="2" fill="#7D5A38" />
        <rect x="217" y="134" width="7" height="14" rx="2" fill="#7D5A38" />
        <rect x="64" y="86" width="22" height="20" rx="5" fill="#4A523B" transform="rotate(-8 75 96)" />
        <rect x="94" y="140" width="92" height="8" rx="4" fill="#A67C52" />
        <rect x="106" y="148" width="5" height="14" fill="#7D5A38" />
        <rect x="169" y="148" width="5" height="14" fill="#7D5A38" />
      </svg>
    );
  }

  if (category === 'Study Room') {
    return (
      <svg viewBox="0 0 280 180" className="w-full h-full object-cover" aria-hidden="true">
        <rect width="280" height="135" fill="#E4E0D8" />
        <rect y="135" width="280" height="45" fill="#C7B69F" />
        <rect x="60" y="34" width="160" height="7" rx="2" fill="#9C7449" />
        <rect x="75" y="16" width="10" height="18" fill="#4A523B" />
        <rect x="88" y="20" width="9" height="14" fill="#C49A6C" />
        <circle cx="195" cy="24" r="9" fill="#5D6B4A" />
        <rect x="48" y="86" width="184" height="10" rx="3" fill="#B5895A" />
        <rect x="58" y="96" width="8" height="54" rx="2" fill="#8B6542" />
        <rect x="214" y="96" width="8" height="54" rx="2" fill="#8B6542" />
        <rect x="116" y="62" width="48" height="24" rx="3" fill="#3B3E42" />
        <rect x="108" y="84" width="64" height="3" rx="1" fill="#63666A" />
        <rect x="115" y="102" width="50" height="28" rx="8" fill="#4A523B" />
        <rect x="137" y="130" width="6" height="22" fill="#3A3C3E" />
        <rect x="120" y="150" width="40" height="5" rx="2" fill="#3A3C3E" />
      </svg>
    );
  }

  if (category === 'Bedroom') {
    return (
      <svg viewBox="0 0 280 180" className="w-full h-full object-cover" aria-hidden="true">
        <rect width="280" height="135" fill="#EAE3DA" />
        <rect y="135" width="280" height="45" fill="#C9B7A0" />
        <rect x="68" y="54" width="144" height="56" rx="10" fill="#B79878" />
        <rect x="82" y="76" width="52" height="22" rx="7" fill="#FAF8F4" />
        <rect x="146" y="76" width="52" height="22" rx="7" fill="#FAF8F4" />
        <rect x="56" y="96" width="168" height="46" rx="8" fill="#F2ECE2" stroke="#DCD3C4" strokeWidth="1.5" />
        <rect x="56" y="114" width="168" height="28" rx="6" fill="#4A523B" opacity="0.82" />
        <rect x="64" y="142" width="8" height="12" rx="2" fill="#7D5A38" />
        <rect x="208" y="142" width="8" height="12" rx="2" fill="#7D5A38" />
        <rect x="18" y="104" width="30" height="40" rx="4" fill="#A67C52" />
        <rect x="232" y="104" width="30" height="40" rx="4" fill="#A67C52" />
        <circle cx="33" cy="96" r="7" fill="#F6E9D2" />
        <circle cx="247" cy="96" r="7" fill="#F6E9D2" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 280 180" className="w-full h-full object-cover" aria-hidden="true">
      <rect width="280" height="135" fill="#E8E1D6" />
      <rect y="135" width="280" height="45" fill="#C4B097" />
      <line x1="140" y1="0" x2="140" y2="34" stroke="#4A4A4A" strokeWidth="2" />
      <path d="M116 48 Q140 24 164 48 Z" fill="#D5C7B2" />
      <rect x="82" y="76" width="32" height="34" rx="5" fill="#9A7248" />
      <rect x="166" y="76" width="32" height="34" rx="5" fill="#9A7248" />
      <rect x="54" y="96" width="172" height="11" rx="4" fill="#B98E62" />
      <path d="M72 107 L64 154 L72 154 L80 107 Z" fill="#8B6542" />
      <path d="M208 107 L216 154 L208 154 L200 107 Z" fill="#8B6542" />
      <ellipse cx="140" cy="88" rx="9" ry="9" fill="#4A523B" />
    </svg>
  );
};
