"use client";

import React from "react";

interface IconProps {
  className?: string;
  color?: string;
  active?: boolean;
}

interface Icon3DImgProps {
  src: string;
  alt: string;
  className?: string;
  active?: boolean;
  badgeColor?: string;
}

const Icon3DImg: React.FC<Icon3DImgProps> = ({
  src,
  alt,
  className = "w-6 h-6",
  active,
  badgeColor,
}) => (
  <span
    className={`relative inline-flex items-center justify-center shrink-0 ${className}`}
  >
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img
      src={src}
      alt={alt}
      draggable={false}
      className={`w-full h-full object-contain select-none pointer-events-none icon-3d-shadow ${
        active ? "scale-110" : "group-hover:scale-105"
      }`}
    />
    {badgeColor && (
      <span
        aria-hidden="true"
        className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-[1.5px] border-white shadow-sm ${
          badgeColor === "transparent"
            ? "bg-[linear-gradient(45deg,#94a3b8_25%,transparent_25%,transparent_75%,#94a3b8_75%)] bg-[length:4px_4px] bg-white"
            : ""
        }`}
        style={
          badgeColor === "transparent"
            ? undefined
            : { backgroundColor: badgeColor }
        }
      />
    )}
  </span>
);

/* -------------------------------------------------------------------------- */
/*  3dicons.co CC0 Blender-Rendered Studio Assets                             */
/* -------------------------------------------------------------------------- */

export const PenToolIcon: React.FC<IconProps> = ({
  className = "w-6 h-6",
  color = "#2563eb",
  active,
}) => (
  <Icon3DImg
    src="/icons/3d/pencil.png"
    alt="Pen"
    className={className}
    active={active}
    badgeColor={color}
  />
);

export const HighlighterToolIcon: React.FC<IconProps> = ({
  className = "w-6 h-6",
  color = "#eab308",
  active,
}) => (
  <Icon3DImg
    src="/icons/3d/paint-brush.png"
    alt="Highlighter"
    className={className}
    active={active}
    badgeColor={color}
  />
);

export const FillBucketToolIcon: React.FC<IconProps> = ({
  className = "w-6 h-6",
  color = "#3b82f6",
  active,
}) => (
  <Icon3DImg
    src="/icons/3d/bucket.png"
    alt="Fill Bucket"
    className={className}
    active={active}
    badgeColor={color}
  />
);

export const TextToolIcon: React.FC<IconProps> = ({
  className = "w-6 h-6",
  active,
}) => (
  <Icon3DImg
    src="/icons/3d/text.png"
    alt="Text Note"
    className={className}
    active={active}
  />
);

export const Cube3DToolIcon: React.FC<IconProps> = ({
  className = "w-6 h-6",
  active,
}) => (
  <Icon3DImg
    src="/icons/3d/cube.png"
    alt="3D Models"
    className={className}
    active={active}
  />
);

export const LaserToolIcon: React.FC<IconProps> = ({
  className = "w-6 h-6",
  active,
}) => (
  <Icon3DImg
    src="/icons/3d/target.png"
    alt="Laser Pointer"
    className={className}
    active={active}
  />
);

export const Folder3DIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
  active,
}) => (
  <Icon3DImg
    src="/icons/3d/folder.png"
    alt="Boards"
    className={className}
    active={active}
  />
);

export const Pdf3DIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
  active,
}) => (
  <Icon3DImg
    src="/icons/3d/file-text.png"
    alt="PDF"
    className={className}
    active={active}
  />
);

export const NewSlide3DIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
  active,
}) => (
  <Icon3DImg
    src="/icons/3d/file-plus.png"
    alt="New Slide"
    className={className}
    active={active}
  />
);

export const Play3DIcon: React.FC<IconProps> = ({
  className = "w-4 h-4",
  active,
}) => (
  <Icon3DImg
    src="/icons/3d/play.png"
    alt="Present"
    className={className}
    active={active}
  />
);

export const Palette3DIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
  active,
}) => (
  <Icon3DImg
    src="/icons/3d/color-palette.png"
    alt="Palette"
    className={className}
    active={active}
  />
);

export const Spotlight3DIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
  active,
}) => (
  <Icon3DImg
    src="/icons/3d/bulb.png"
    alt="Spotlight"
    className={className}
    active={active}
  />
);

export const Calculator3DIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
  active,
}) => (
  <Icon3DImg
    src="/icons/3d/calculator.png"
    alt="Scratchpad"
    className={className}
    active={active}
  />
);

export const PaintKit3DIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
  active,
}) => (
  <Icon3DImg
    src="/icons/3d/paint-kit.png"
    alt="Geometry Studio"
    className={className}
    active={active}
  />
);

export const Shield3DIcon: React.FC<IconProps> = ({
  className = "w-7 h-7",
  active,
}) => (
  <Icon3DImg
    src="/icons/3d/sheild.png"
    alt="AxiomBoard"
    className={className}
    active={active}
  />
);

export const Copy3DIcon: React.FC<IconProps> = ({
  className = "w-4 h-4",
  active,
}) => (
  <Icon3DImg
    src="/icons/3d/copy.png"
    alt="Duplicate"
    className={className}
    active={active}
  />
);

export const Trash3DIcon: React.FC<IconProps> = ({
  className = "w-4 h-4",
  active,
}) => (
  <Icon3DImg
    src="/icons/3d/trash-can.png"
    alt="Delete"
    className={className}
    active={active}
  />
);

export const Zoom3DIcon: React.FC<IconProps> = ({
  className = "w-4 h-4",
  active,
}) => (
  <Icon3DImg
    src="/icons/3d/zoom.png"
    alt="Zoom"
    className={className}
    active={active}
  />
);

/* -------------------------------------------------------------------------- */
/*  Matching Blender-Clay Glossy 3D SVG Tool Icons                            */
/* -------------------------------------------------------------------------- */

export const SelectToolIcon: React.FC<IconProps> = ({
  className = "w-6 h-6",
  active,
}) => (
  <svg viewBox="0 0 32 32" className={`${className} icon-3d-shadow`} fill="none">
    <defs>
      <linearGradient id="sel-clay" x1="6" y1="4" x2="24" y2="27" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor={active ? "#34d399" : "#60a5fa"} />
        <stop offset="55%" stopColor={active ? "#059669" : "#2563eb"} />
        <stop offset="100%" stopColor={active ? "#064e3b" : "#1e3a8a"} />
      </linearGradient>
      <linearGradient id="sel-rim" x1="7" y1="5" x2="18" y2="16" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
        <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
      </linearGradient>
    </defs>
    {/* Extruded dark edge */}
    <path
      d="M8.5 5.2L24.5 14.8C25.4 15.3 25.2 16.7 24.2 17L17.4 19L21 26.2C21.3 26.9 21 27.7 20.3 28L17.8 29.1C17.1 29.4 16.3 29.1 16 28.4L12.5 21.1L7.9 25.3C7.1 26 5.8 25.4 5.8 24.3V6.3C5.8 5.2 7.5 4.6 8.5 5.2Z"
      fill="#0f172a"
      fillOpacity="0.28"
    />
    {/* 3D sculpted cursor body */}
    <path
      d="M7.5 4L23.5 13.6C24.4 14.1 24.2 15.5 23.2 15.8L16.4 17.8L20 25C20.3 25.7 20 26.5 19.3 26.8L16.8 27.9C16.1 28.2 15.3 27.9 15 27.2L11.5 19.9L6.9 24.1C6.1 24.8 4.8 24.2 4.8 23.1V5.1C4.8 4 6.5 3.4 7.5 4Z"
      fill="url(#sel-clay)"
      stroke="#ffffff"
      strokeOpacity="0.65"
      strokeWidth="1"
      strokeLinejoin="round"
    />
    {/* Specular highlight */}
    <path
      d="M6.8 6.4L19 13.7L14 15.2L6.8 21.6V6.4Z"
      fill="url(#sel-rim)"
    />
  </svg>
);

export const PanToolIcon: React.FC<IconProps> = ({
  className = "w-6 h-6",
}) => (
  <svg viewBox="0 0 32 32" className={`${className} icon-3d-shadow`} fill="none">
    <defs>
      <linearGradient id="hand-clay" x1="8" y1="5" x2="24" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fde68a" />
        <stop offset="55%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#b45309" />
      </linearGradient>
    </defs>
    {/* Extruded bottom */}
    <path
      d="M8.5 16.5C8.5 15.2 9.9 14.6 10.9 15.4L12 16.3V9.5C12 8.4 12.9 7.5 14 7.5C15.1 7.5 16 8.4 16 9.5V8C16 6.9 16.9 6 18 6C19.1 6 20 6.9 20 8V9.2C20 8.1 20.9 7.2 22 7.2C23.1 7.2 24 8.1 24 9.2V12.5C24 11.7 24.7 11 25.5 11C26.3 11 27 11.7 27 12.5V20C27 25 23.2 28.5 18 28.5C13.6 28.5 10.4 25.9 9.1 22.1L8.5 16.5Z"
      fill="#78350f"
      fillOpacity="0.28"
    />
    {/* 3D Clay Hand */}
    <path
      d="M7.5 15.2C7.5 13.9 8.9 13.3 9.9 14.1L11 15V8.2C11 7.1 11.9 6.2 13 6.2C14.1 6.2 15 7.1 15 8.2V6.7C15 5.6 15.9 4.7 17 4.7C18.1 4.7 19 5.6 19 6.7V7.9C19 6.8 19.9 5.9 21 5.9C22.1 5.9 23 6.8 23 7.9V11.2C23 10.4 23.7 9.7 24.5 9.7C25.3 9.7 26 10.4 26 11.2V18.7C26 23.7 22.2 27.2 17 27.2C12.6 27.2 9.4 24.6 8.1 20.8L7.5 15.2Z"
      fill="url(#hand-clay)"
      stroke="#fffbeb"
      strokeOpacity="0.7"
      strokeWidth="0.9"
      strokeLinejoin="round"
    />
    {/* Soft palm highlight */}
    <ellipse cx="17.5" cy="19.5" rx="4.5" ry="3.2" fill="#ffffff" fillOpacity="0.28" />
  </svg>
);

export const EraserToolIcon: React.FC<IconProps> = ({
  className = "w-6 h-6",
}) => (
  <svg viewBox="0 0 32 32" className={`${className} icon-3d-shadow`} fill="none">
    <defs>
      <linearGradient id="er-pink" x1="5" y1="15" x2="18" y2="26" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fda4af" />
        <stop offset="60%" stopColor="#f43f5e" />
        <stop offset="100%" stopColor="#be123c" />
      </linearGradient>
      <linearGradient id="er-body" x1="12" y1="6" x2="26" y2="18" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="70%" stopColor="#cbd5e1" />
        <stop offset="100%" stopColor="#94a3b8" />
      </linearGradient>
    </defs>
    {/* Sleeve */}
    <path
      d="M14.8 6.4C15.9 5.3 17.7 5.3 18.8 6.4L25.6 13.2C26.7 14.3 26.7 16.1 25.6 17.2L19.6 23.2L8.8 12.4L14.8 6.4Z"
      fill="url(#er-body)"
      stroke="#ffffff"
      strokeOpacity="0.8"
      strokeWidth="0.8"
      strokeLinejoin="round"
    />
    {/* Pink rubber tip */}
    <path
      d="M8.8 12.4L19.6 23.2L17.4 25.4C16.3 26.5 14.5 26.5 13.4 25.4L6.6 18.6C5.5 17.5 5.5 15.7 6.6 14.6L8.8 12.4Z"
      fill="url(#er-pink)"
      stroke="#ffe4e6"
      strokeOpacity="0.7"
      strokeWidth="0.8"
      strokeLinejoin="round"
    />
    {/* Metallic/shadow band */}
    <path
      d="M9.6 13.2L18.8 22.4"
      stroke="#334155"
      strokeOpacity="0.32"
      strokeWidth="1.4"
    />
    {/* Gloss specular on body */}
    <path
      d="M16.2 8.2L22.8 14.8"
      stroke="#ffffff"
      strokeOpacity="0.75"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

export const LineToolIcon: React.FC<IconProps> = ({
  className = "w-6 h-6",
}) => (
  <svg viewBox="0 0 32 32" className={`${className} icon-3d-shadow`} fill="none">
    <defs>
      <linearGradient id="line-rod" x1="6" y1="26" x2="26" y2="6" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#6366f1" />
        <stop offset="100%" stopColor="#06b6d4" />
      </linearGradient>
      <radialGradient id="line-node" cx="35%" cy="30%" r="65%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="45%" stopColor="#34d399" />
        <stop offset="100%" stopColor="#065f46" />
      </radialGradient>
    </defs>
    <line
      x1="8"
      y1="24"
      x2="24"
      y2="8"
      stroke="url(#line-rod)"
      strokeWidth="3.8"
      strokeLinecap="round"
    />
    <line
      x1="8"
      y1="23.4"
      x2="23.4"
      y2="8"
      stroke="#ffffff"
      strokeOpacity="0.45"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
    <circle cx="8" cy="24" r="4.1" fill="url(#line-node)" stroke="#ffffff" strokeWidth="1" />
    <circle cx="24" cy="8" r="4.1" fill="url(#line-node)" stroke="#ffffff" strokeWidth="1" />
  </svg>
);

export const ArrowToolIcon: React.FC<IconProps> = ({
  className = "w-6 h-6",
}) => (
  <svg viewBox="0 0 32 32" className={`${className} icon-3d-shadow`} fill="none">
    <defs>
      <linearGradient id="arr-3d" x1="6" y1="26" x2="26" y2="6" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#f97316" />
        <stop offset="50%" stopColor="#ec4899" />
        <stop offset="100%" stopColor="#8b5cf6" />
      </linearGradient>
    </defs>
    <path
      d="M7.5 24.5L23.5 8.5M23.5 8.5L13.5 9.2M23.5 8.5L22.8 18.5"
      stroke="url(#arr-3d)"
      strokeWidth="3.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M8.5 23.2L22.5 9.2"
      stroke="#ffffff"
      strokeOpacity="0.45"
      strokeWidth="1.1"
      strokeLinecap="round"
    />
    <circle cx="7.5" cy="24.5" r="3.4" fill="#fb923c" stroke="#ffffff" strokeWidth="1" />
  </svg>
);

export const ShapesToolIcon: React.FC<IconProps> = ({
  className = "w-6 h-6",
}) => (
  <svg viewBox="0 0 32 32" className={`${className} icon-3d-shadow`} fill="none">
    <defs>
      <linearGradient id="shp-sq" x1="4" y1="12" x2="18" y2="27" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#60a5fa" />
        <stop offset="100%" stopColor="#1d4ed8" />
      </linearGradient>
      <radialGradient id="shp-sph" cx="35%" cy="30%" r="65%">
        <stop offset="0%" stopColor="#fde68a" />
        <stop offset="55%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#b45309" />
      </radialGradient>
      <linearGradient id="shp-tri" x1="15" y1="4" x2="26" y2="19" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#34d399" />
        <stop offset="100%" stopColor="#047857" />
      </linearGradient>
    </defs>
    {/* Back 3D Rounded Cube/Square */}
    <rect
      x="4.5"
      y="12.5"
      width="13.5"
      height="13.5"
      rx="3.8"
      fill="url(#shp-sq)"
      stroke="#ffffff"
      strokeOpacity="0.7"
      strokeWidth="0.9"
    />
    {/* Top-right 3D Pyramid/Triangle */}
    <path
      d="M20.5 5.2L27.8 18.2C28.2 18.9 27.7 19.8 26.8 19.8H14.2C13.3 19.8 12.8 18.9 13.2 18.2L20.5 5.2Z"
      fill="url(#shp-tri)"
      stroke="#ffffff"
      strokeOpacity="0.7"
      strokeWidth="0.9"
    />
    {/* Front glowing amber sphere */}
    <circle
      cx="20.5"
      cy="21"
      r="6.2"
      fill="url(#shp-sph)"
      stroke="#fffbeb"
      strokeOpacity="0.75"
      strokeWidth="0.9"
    />
    <ellipse cx="18.6" cy="18.6" rx="1.8" ry="1" transform="rotate(-30 18.6 18.6)" fill="#ffffff" fillOpacity="0.65" />
  </svg>
);

export const RulerInstrumentIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
}) => (
  <svg viewBox="0 0 32 32" className={`${className} icon-3d-shadow`} fill="none">
    <defs>
      <linearGradient id="rul-wood" x1="4" y1="9" x2="28" y2="23" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fde68a" />
        <stop offset="55%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#d97706" />
      </linearGradient>
    </defs>
    {/* Beveled bottom shadow */}
    <rect x="3" y="10.8" width="26" height="12.2" rx="3" fill="#78350f" fillOpacity="0.35" />
    {/* Ruler body */}
    <rect
      x="3"
      y="9"
      width="26"
      height="12"
      rx="3"
      fill="url(#rul-wood)"
      stroke="#fffbeb"
      strokeOpacity="0.8"
      strokeWidth="0.9"
    />
    <path
      d="M7.5 9V14M11.5 9V12.5M15.5 9V14.5M19.5 9V12.5M23.5 9V14"
      stroke="#78350f"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
);

export const ProtractorInstrumentIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
}) => (
  <svg viewBox="0 0 32 32" className={`${className} icon-3d-shadow`} fill="none">
    <defs>
      <linearGradient id="pro-glass" x1="4" y1="9" x2="28" y2="24" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#bfdbfe" />
        <stop offset="60%" stopColor="#3b82f6" />
        <stop offset="100%" stopColor="#1d4ed8" />
      </linearGradient>
    </defs>
    <path
      d="M4 23C4 16.4 9.4 11 16 11C22.6 11 28 16.4 28 23H4Z"
      fill="#1e3a8a"
      fillOpacity="0.3"
      transform="translate(0 1.6)"
    />
    <path
      d="M4 23C4 16.4 9.4 11 16 11C22.6 11 28 16.4 28 23H4Z"
      fill="url(#pro-glass)"
      stroke="#eff6ff"
      strokeOpacity="0.8"
      strokeWidth="0.9"
      strokeLinejoin="round"
    />
    <path
      d="M10.5 23C10.5 19.9 13 17.5 16 17.5C19 17.5 21.5 19.9 21.5 23H10.5Z"
      fill="#ffffff"
      fillOpacity="0.28"
    />
    <path d="M16 23L22.5 14.5" stroke="#ef4444" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="16" cy="23" r="2.2" fill="#ffffff" stroke="#1e40af" strokeWidth="1" />
  </svg>
);

export const CompassInstrumentIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
}) => (
  <svg viewBox="0 0 32 32" className={`${className} icon-3d-shadow`} fill="none">
    <defs>
      <linearGradient id="cmp-arm" x1="10" y1="6" x2="22" y2="27" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#c4b5fd" />
        <stop offset="55%" stopColor="#7c3aed" />
        <stop offset="100%" stopColor="#4c1d95" />
      </linearGradient>
    </defs>
    <path
      d="M14.5 11.5L8.5 26.5M17.5 11.5L23.5 26.5"
      stroke="url(#cmp-arm)"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    <path d="M10 19.5H22" stroke="#ddd6fe" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="16" cy="8.5" r="3.4" fill="#a78bfa" stroke="#ffffff" strokeWidth="1.1" />
    <circle cx="23.5" cy="26.5" r="2.2" fill="#10b981" stroke="#ffffff" strokeWidth="0.9" />
  </svg>
);

export const Slides3DIcon: React.FC<IconProps> = ({
  className = "w-4 h-4",
}) => (
  <svg viewBox="0 0 24 24" className={`${className} icon-3d-shadow`} fill="none">
    <defs>
      <linearGradient id="sld-top" x1="3" y1="3" x2="21" y2="14" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#34d399" />
        <stop offset="100%" stopColor="#059669" />
      </linearGradient>
    </defs>
    <rect x="4" y="12.5" width="16" height="8" rx="2.2" fill="#065f46" fillOpacity="0.4" />
    <rect x="3" y="8" width="18" height="9" rx="2.4" fill="#10b981" fillOpacity="0.72" />
    <rect x="2.5" y="3.5" width="19" height="9.5" rx="2.6" fill="url(#sld-top)" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="0.8" />
  </svg>
);

export const RevealShade3DIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
}) => (
  <svg viewBox="0 0 32 32" className={`${className} icon-3d-shadow`} fill="none">
    <defs>
      <linearGradient id="shd-card" x1="4" y1="5" x2="28" y2="27" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#94a3b8" />
        <stop offset="100%" stopColor="#334155" />
      </linearGradient>
      <linearGradient id="shd-curt" x1="4" y1="5" x2="28" y2="18" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#34d399" />
        <stop offset="100%" stopColor="#0F5C3A" />
      </linearGradient>
    </defs>
    <rect x="5" y="6" width="22" height="20" rx="4" fill="url(#shd-card)" stroke="#ffffff" strokeOpacity="0.5" strokeWidth="0.9" />
    <rect x="5" y="6" width="22" height="11" rx="4" fill="url(#shd-curt)" stroke="#ecfdf5" strokeOpacity="0.75" strokeWidth="0.9" />
    <rect x="12" y="14.5" width="8" height="2.2" rx="1.1" fill="#ffffff" fillOpacity="0.85" />
  </svg>
);

export const Export3DIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
}) => (
  <svg viewBox="0 0 32 32" className={`${className} icon-3d-shadow`} fill="none">
    <defs>
      <linearGradient id="exp-arr" x1="16" y1="4" x2="16" y2="20" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#38bdf8" />
        <stop offset="100%" stopColor="#0284c7" />
      </linearGradient>
    </defs>
    <rect x="5" y="20" width="22" height="7" rx="3" fill="#475569" stroke="#ffffff" strokeOpacity="0.6" strokeWidth="0.8" />
    <path d="M16 5V19M16 19L10.5 13.5M16 19L21.5 13.5" stroke="url(#exp-arr)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const Undo3DIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
  color,
}) => (
  <svg viewBox="0 0 28 28" className={`${className} icon-3d-shadow`} fill="none">
    <path
      d="M9 10H16.5C19.8 10 22.5 12.7 22.5 16C22.5 19.3 19.8 22 16.5 22H12"
      stroke={color ?? "currentColor"}
      strokeWidth="3"
      strokeLinecap="round"
    />
    <path
      d="M11 6.5L6.5 10L11 13.5"
      stroke={color ?? "currentColor"}
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M9.5 9.2H16.5C19.4 9.2 21.8 11.4 22.3 14.2"
      stroke="#ffffff"
      strokeOpacity="0.4"
      strokeWidth="1"
      strokeLinecap="round"
    />
  </svg>
);

export const Redo3DIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
  color,
}) => (
  <svg viewBox="0 0 28 28" className={`${className} icon-3d-shadow`} fill="none">
    <path
      d="M19 10H11.5C8.2 10 5.5 12.7 5.5 16C5.5 19.3 8.2 22 11.5 22H16"
      stroke={color ?? "currentColor"}
      strokeWidth="3"
      strokeLinecap="round"
    />
    <path
      d="M17 6.5L21.5 10L17 13.5"
      stroke={color ?? "currentColor"}
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M18.5 9.2H11.5C8.6 9.2 6.2 11.4 5.7 14.2"
      stroke="#ffffff"
      strokeOpacity="0.4"
      strokeWidth="1"
      strokeLinecap="round"
    />
  </svg>
);
