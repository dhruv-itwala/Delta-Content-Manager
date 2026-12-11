import React from 'react';

export default function DeltaLogo({ size = 36, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="1" y="1" width="38" height="38" rx="10" fill="#14213D" />
      <rect x="12.5" y="6.5" width="3" height="5" rx="1.5" fill="#FCA311" />
      <rect x="24.5" y="6.5" width="3" height="5" rx="1.5" fill="#FCA311" />
      <rect
        x="8"
        y="10"
        width="24"
        height="22"
        rx="4.5"
        fill="#FFFFFF"
        fillOpacity="0.06"
        stroke="#FFFFFF"
        strokeWidth="1.8"
      />
      <path
        d="M20 14.2L26.8 26.8H13.2L20 14.2Z"
        fill="#FCA311"
      />
      <circle cx="20" cy="23" r="1.9" fill="#14213D" />
    </svg>
  );
}
