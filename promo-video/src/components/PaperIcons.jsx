import React from 'react';
import { THEME } from '../theme';

const stroke = THEME.border;

export const GraduationCapIcon = ({ size = 44, color = THEME.paper }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
    <path
      d="M24 8L4 18L24 28L44 18L24 8Z"
      fill={color}
      stroke={stroke}
      strokeWidth="3"
      strokeLinejoin="round"
    />
    <path
      d="M12 22V33C12 36.5 17.4 40 24 40C30.6 40 36 36.5 36 33V22"
      fill={THEME.paperDeep}
      stroke={stroke}
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path d="M40 20V34" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
    <circle cx="40" cy="36" r="3" fill={THEME.gold} stroke={stroke} strokeWidth="2.5" />
  </svg>
);

export const CalculatorIcon = ({ size = 44, color = THEME.paper }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
    <rect x="9" y="5" width="30" height="38" rx="6" fill={color} stroke={stroke} strokeWidth="3" />
    <rect x="14" y="10" width="20" height="9" rx="2" fill={THEME.teal} stroke={stroke} strokeWidth="2.5" />
    <circle cx="17" cy="26" r="2.2" fill={stroke} />
    <circle cx="24" cy="26" r="2.2" fill={stroke} />
    <circle cx="31" cy="26" r="2.2" fill={stroke} />
    <circle cx="17" cy="34" r="2.2" fill={stroke} />
    <circle cx="24" cy="34" r="2.2" fill={stroke} />
    <rect x="29" y="31.5" width="4.5" height="5" rx="1.5" fill={THEME.orange} stroke={stroke} strokeWidth="1.5" />
  </svg>
);

export const CompassRulerIcon = ({ size = 44, color = THEME.paper }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
    <path d="M24 6L11 40H16L24 19L32 40H37L24 6Z" fill={color} stroke={stroke} strokeWidth="3" strokeLinejoin="round" />
    <circle cx="24" cy="11" r="4" fill={THEME.gold} stroke={stroke} strokeWidth="2.8" />
    <path d="M13 28H35" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
  </svg>
);

export const ResumeDocIcon = ({ size = 44, color = THEME.paper }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
    <path d="M10 6H30L38 14V42H10V6Z" fill={color} stroke={stroke} strokeWidth="3" strokeLinejoin="round" />
    <path d="M30 6V14H38" fill={THEME.paperDeep} stroke={stroke} strokeWidth="3" strokeLinejoin="round" />
    <circle cx="19" cy="18" r="4" fill={THEME.orange} stroke={stroke} strokeWidth="2.5" />
    <path d="M15 28H33M15 34H28" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
  </svg>
);

export const PdfPageIcon = ({ size = 44, color = THEME.paper }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
    <path d="M10 6H29L38 15V42H10V6Z" fill={color} stroke={stroke} strokeWidth="3" strokeLinejoin="round" />
    <path d="M29 6V15H38" fill={THEME.paperDeep} stroke={stroke} strokeWidth="3" strokeLinejoin="round" />
    <rect x="14" y="23" width="20" height="10" rx="3" fill={THEME.orange} stroke={stroke} strokeWidth="2.2" />
    <path d="M18 28H30" stroke={THEME.paper} strokeWidth="2.5" strokeLinecap="round" />
  </svg>
);

export const ImageFrameIcon = ({ size = 44, color = THEME.paper }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
    <rect x="6" y="9" width="36" height="30" rx="5" fill={color} stroke={stroke} strokeWidth="3" />
    <circle cx="16" cy="18" r="3.5" fill={THEME.gold} stroke={stroke} strokeWidth="2.2" />
    <path d="M8 34L18 23L26 31L32 25L40 34" fill={THEME.teal} stroke={stroke} strokeWidth="2.8" strokeLinejoin="round" />
  </svg>
);

export const CropSlidersIcon = ({ size = 44, color = THEME.paper }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
    <path d="M14 6V34H42" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M6 14H34V42" stroke={THEME.orange} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="18" y="18" width="12" height="12" rx="2" fill={color} stroke={stroke} strokeWidth="2.5" />
  </svg>
);

export const CodeBracketsIcon = ({ size = 44, color = THEME.paper }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
    <rect x="5" y="8" width="38" height="32" rx="6" fill={color} stroke={stroke} strokeWidth="3" />
    <path d="M17 19L11 24L17 29" stroke={THEME.orange} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M31 19L37 24L31 29" stroke={THEME.orange} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M26 16L22 32" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
  </svg>
);

export const TerminalIcon = ({ size = 44, color = THEME.paper }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
    <rect x="6" y="8" width="36" height="32" rx="6" fill={color} stroke={stroke} strokeWidth="3" />
    <path d="M14 19L21 24L14 29" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M24 29H34" stroke={THEME.teal} strokeWidth="3.4" strokeLinecap="round" />
  </svg>
);

export const WrenchGearIcon = ({ size = 44, color = THEME.paper }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
    <circle cx="24" cy="24" r="10" fill={color} stroke={stroke} strokeWidth="3" />
    <circle cx="24" cy="24" r="4" fill={THEME.orange} stroke={stroke} strokeWidth="2.5" />
    <path
      d="M24 7V12M24 36V41M7 24H12M36 24H41M12 12L15.5 15.5M32.5 32.5L36 36M36 12L32.5 15.5M15.5 32.5L12 36"
      stroke={stroke}
      strokeWidth="3.2"
      strokeLinecap="round"
    />
  </svg>
);
