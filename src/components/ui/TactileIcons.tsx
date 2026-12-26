"use client";

import React from "react";

interface IconProps {
  className?: string;
  color?: string;
  active?: boolean;
}

export const SelectToolIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
  active,
}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <path
      d="M5.5 3.5L18.5 11.2L12.6 13.1L15.4 19.2L13.1 20.2L10.3 14.1L5.5 18.2V3.5Z"
      fill={active ? "#ffffff" : "currentColor"}
      fillOpacity={active ? 0.95 : 0.14}
      stroke={active ? "#ffffff" : "currentColor"}
      strokeWidth="1.75"
      strokeLinejoin="round"
    />
  </svg>
);

export const PanToolIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
  active,
}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <path
      d="M12 4.5V12M9 6V12M15 6.5V12M6 10.5V14.5C6 17.8 8.7 20.5 12 20.5C15.3 20.5 18 17.8 18 14.5V9.5"
      stroke={active ? "#ffffff" : "currentColor"}
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M6.5 13.5C6.5 17 9 19.8 12 19.8C15 19.8 17.5 17 17.5 13.5H6.5Z"
      fill={active ? "#ffffff" : "currentColor"}
      fillOpacity={active ? 0.25 : 0.12}
    />
  </svg>
);

export const PenToolIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
  color = "#2563eb",
  active,
}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    {/* Barrel */}
    <path
      d="M15.8 3.6L20.4 8.2L9.8 18.8L4.2 19.8L5.2 14.2L15.8 3.6Z"
      fill={active ? "#ffffff" : "#f8fafc"}
      stroke={active ? "#ffffff" : "#334155"}
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    {/* Metallic collar */}
    <path
      d="M13.5 5.9L18.1 10.5"
      stroke={active ? "#0F5C3A" : "#94a3b8"}
      strokeWidth="2.2"
    />
    {/* Live ink color band + nib */}
    <path
      d="M5.2 14.2L9.8 18.8L4.2 19.8L5.2 14.2Z"
      fill={color}
      stroke={color}
      strokeWidth="0.75"
      strokeLinejoin="round"
    />
    <path
      d="M15.8 3.6L20.4 8.2L18.5 10.1L13.9 5.5L15.8 3.6Z"
      fill={color}
      fillOpacity="0.88"
    />
  </svg>
);

export const HighlighterToolIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
  color = "#eab308",
  active,
}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <path
      d="M14.5 3.5L20.5 9.5L11.5 18.5L5.5 12.5L14.5 3.5Z"
      fill={active ? "#ffffff" : "#f1f5f9"}
      stroke={active ? "#ffffff" : "#334155"}
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    {/* Chisel marker glowing nib */}
    <path
      d="M5.5 12.5L11.5 18.5L8.2 20.5L3.8 16.1L5.5 12.5Z"
      fill={color}
      fillOpacity="0.9"
      stroke={active ? "#ffffff" : "#475569"}
      strokeWidth="1.1"
      strokeLinejoin="round"
    />
    {/* Color stripe */}
    <path
      d="M12.2 5.8L18.2 11.8"
      stroke={color}
      strokeWidth="3.2"
      strokeLinecap="round"
    />
  </svg>
);

export const EraserToolIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
  active,
}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    {/* Sleeve */}
    <path
      d="M12.5 5.2L19.2 11.9C19.8 12.5 19.8 13.5 19.2 14.1L14.6 18.7H8.8L4.8 14.7C4.2 14.1 4.2 13.1 4.8 12.5L12.5 5.2Z"
      fill={active ? "#ffffff" : "#e2e8f0"}
      stroke={active ? "#ffffff" : "#334155"}
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    {/* Pink rubber tip */}
    <path
      d="M4.8 12.5L9.2 8.3L15.9 15L14.6 18.7H8.8L4.8 14.7C4.2 14.1 4.2 13.1 4.8 12.5Z"
      fill="#fb7185"
      fillOpacity="0.88"
    />
    <path
      d="M8 18.7H20"
      stroke={active ? "#ffffff" : "#475569"}
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
);

export const FillBucketToolIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
  color = "#3b82f6",
  active,
}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    {/* Pouring paint droplet */}
    <path
      d="M18.6 13.6C18.6 13.6 21 16.4 21 18.1C21 19.4 19.9 20.5 18.6 20.5C17.3 20.5 16.2 19.4 16.2 18.1C16.2 16.4 18.6 13.6 18.6 13.6Z"
      fill={color}
      stroke={active ? "#ffffff" : color}
      strokeWidth="1"
    />
    {/* Bucket body */}
    <path
      d="M4.5 11.8L11.6 4.7L18.4 11.5L11.3 18.6C10.5 19.4 9.2 19.4 8.4 18.6L4.5 14.7C3.7 13.9 3.7 12.6 4.5 11.8Z"
      fill={active ? "#ffffff" : "#f8fafc"}
      stroke={active ? "#ffffff" : "#334155"}
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    {/* Paint fill inside bucket rim */}
    <path
      d="M9.6 6.7L16.4 13.5L13.5 16.4L6.7 9.6L9.6 6.7Z"
      fill={color}
      fillOpacity="0.82"
    />
    {/* Handle */}
    <path
      d="M9 5.5C9 3.8 10.4 2.5 12 2.5C13.6 2.5 15 3.8 15 5.5"
      stroke={active ? "#ffffff" : "#475569"}
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

export const LineToolIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
  active,
}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <line
      x1="5"
      y1="19"
      x2="19"
      y2="5"
      stroke={active ? "#ffffff" : "currentColor"}
      strokeWidth="2"
      strokeLinecap="round"
    />
    <circle
      cx="5"
      cy="19"
      r="2.3"
      fill={active ? "#0F5C3A" : "#ffffff"}
      stroke={active ? "#ffffff" : "currentColor"}
      strokeWidth="1.6"
    />
    <circle
      cx="19"
      cy="5"
      r="2.3"
      fill={active ? "#0F5C3A" : "#ffffff"}
      stroke={active ? "#ffffff" : "currentColor"}
      strokeWidth="1.6"
    />
  </svg>
);

export const ArrowToolIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
  active,
}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <path
      d="M5 19L18.5 5.5M18.5 5.5H11.5M18.5 5.5V12.5"
      stroke={active ? "#ffffff" : "currentColor"}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle
      cx="5"
      cy="19"
      r="2"
      fill={active ? "#ffffff" : "currentColor"}
      fillOpacity="0.35"
    />
  </svg>
);

export const ShapesToolIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
  active,
}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <rect
      x="3.5"
      y="9.5"
      width="10.5"
      height="10.5"
      rx="2.2"
      fill={active ? "#ffffff" : "#3b82f6"}
      fillOpacity={active ? 0.28 : 0.16}
      stroke={active ? "#ffffff" : "#334155"}
      strokeWidth="1.6"
    />
    <circle
      cx="15.5"
      cy="8.5"
      r="5.2"
      fill={active ? "#a7f3d0" : "#10b981"}
      fillOpacity={active ? 0.45 : 0.22}
      stroke={active ? "#ffffff" : "#0F5C3A"}
      strokeWidth="1.6"
    />
  </svg>
);

export const TextToolIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
  active,
}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <path
      d="M5 6.5V5H19V6.5M12 5V19M9 19H15"
      stroke={active ? "#ffffff" : "currentColor"}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const Cube3DToolIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
  active,
}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    {/* Top face */}
    <path
      d="M12 3.2L20 7.6L12 12L4 7.6L12 3.2Z"
      fill={active ? "#a7f3d0" : "#60a5fa"}
      fillOpacity={active ? 0.85 : 0.55}
    />
    {/* Left face */}
    <path
      d="M4 7.6L12 12V20.8L4 16.4V7.6Z"
      fill={active ? "#ffffff" : "#3b82f6"}
      fillOpacity={active ? 0.45 : 0.35}
    />
    {/* Right shaded face */}
    <path
      d="M20 7.6L12 12V20.8L20 16.4V7.6Z"
      fill={active ? "#064e3b" : "#1d4ed8"}
      fillOpacity={active ? 0.45 : 0.65}
    />
    {/* Crisp cube edges */}
    <path
      d="M12 3.2L20 7.6V16.4L12 20.8L4 16.4V7.6L12 3.2ZM12 12L20 7.6M12 12L4 7.6M12 12V20.8"
      stroke={active ? "#ffffff" : "#0f172a"}
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  </svg>
);

export const LaserToolIcon: React.FC<IconProps> = ({
  className = "w-5 h-5",
  active,
}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <path
      d="M4 20L14 10"
      stroke={active ? "#dc2626" : "#475569"}
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <circle cx="16.5" cy="7.5" r="4.5" fill="#ef4444" fillOpacity="0.28" />
    <circle cx="16.5" cy="7.5" r="2.1" fill="#ef4444" />
  </svg>
);

export const RulerInstrumentIcon: React.FC<IconProps> = ({
  className = "w-4 h-4",
  active,
}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <rect
      x="2.5"
      y="7.5"
      width="19"
      height="9"
      rx="1.8"
      fill={active ? "#fde68a" : "#fef3c7"}
      stroke={active ? "#ffffff" : "#b45309"}
      strokeWidth="1.5"
    />
    <path
      d="M6 7.5V11M9.5 7.5V10M13 7.5V11.5M16.5 7.5V10M19 7.5V11"
      stroke="#92400e"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
  </svg>
);

export const ProtractorInstrumentIcon: React.FC<IconProps> = ({
  className = "w-4 h-4",
  active,
}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <path
      d="M3 18C3 13 7 9 12 9C17 9 21 13 21 18H3Z"
      fill={active ? "#bfdbfe" : "#dbeafe"}
      stroke={active ? "#ffffff" : "#1d4ed8"}
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path
      d="M12 18L16.5 11.5"
      stroke="#dc2626"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    <circle cx="12" cy="18" r="1.4" fill="#1e40af" />
  </svg>
);

export const CompassInstrumentIcon: React.FC<IconProps> = ({
  className = "w-4 h-4",
  active,
}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none">
    <circle
      cx="12"
      cy="6.5"
      r="2.2"
      fill={active ? "#ffffff" : "#ddd6fe"}
      stroke={active ? "#ffffff" : "#6d28d9"}
      strokeWidth="1.5"
    />
    <path
      d="M11 8.5L6.5 19.5M13 8.5L17.5 19.5M7.5 14.5H16.5"
      stroke={active ? "#ffffff" : "#5b21b6"}
      strokeWidth="1.7"
      strokeLinecap="round"
    />
    <circle cx="17.5" cy="19.5" r="1.4" fill="#10b981" />
  </svg>
);
