import React from 'react';
import { Check } from 'lucide-react';

export const PLATFORMS = [
  { id: 'instagram', label: 'Instagram' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'youtube', label: 'YouTube' },
];

export function PlatformGlyph({ platform, size = 16 }) {
  switch (platform) {
    case 'linkedin':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
        </svg>
      );
    case 'facebook':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2.04c-5.5 0-10 4.49-10 10.02 0 5 3.66 9.15 8.44 9.9v-7H7.9v-2.9h2.54V9.85c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.23.19 2.23.19v2.47h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.78l-.45 2.9h-2.33v7a10 10 0 0 0 8.44-9.9c0-5.53-4.5-10.02-10-10.02Z" />
        </svg>
      );
    case 'youtube':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.95C17.93 4.78 12 4.78 12 4.78s-5.93 0-7.64.46a2.75 2.75 0 0 0-1.94 1.95A28.7 28.7 0 0 0 2 12a28.7 28.7 0 0 0 .42 4.81 2.75 2.75 0 0 0 1.94 1.95c1.71.46 7.64.46 7.64.46s5.93 0 7.64-.46a2.75 2.75 0 0 0 1.94-1.95A28.7 28.7 0 0 0 22 12a28.7 28.7 0 0 0-.42-4.81ZM10 15.1V8.9l5.35 3.1L10 15.1Z" />
        </svg>
      );
    case 'instagram':
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
        </svg>
      );
  }
}

export function PlatformMultiSelect({ value = ['instagram'], onChange, disabled = false }) {
  const selected = Array.isArray(value) && value.length > 0 ? value : ['instagram'];

  const toggle = (platformId) => {
    if (disabled) return;
    if (selected.includes(platformId)) {
      if (selected.length === 1) return; // Must keep at least 1 platform selected
      onChange(selected.filter((id) => id !== platformId));
    } else {
      onChange([...selected, platformId]);
    }
  };

  return (
    <div
      role="group"
      aria-label="Target Platforms"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
        gap: '8px',
      }}
    >
      {PLATFORMS.map((p) => {
        const isActive = selected.includes(p.id);
        return (
          <button
            key={p.id}
            type="button"
            disabled={disabled}
            aria-pressed={isActive}
            onClick={() => toggle(p.id)}
            style={{
              minHeight: '42px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              padding: '8px 10px',
              borderRadius: '10px',
              border: isActive ? '1.5px solid #14213D' : '1px solid rgba(20, 33, 61, 0.2)',
              backgroundColor: isActive ? '#FCA311' : '#FFFFFF',
              color: isActive ? '#14213D' : 'rgba(20, 33, 61, 0.78)',
              fontWeight: isActive ? 700 : 600,
              fontSize: '0.8rem',
              cursor: disabled ? 'not-allowed' : 'pointer',
              transition: 'all 150ms ease',
            }}
          >
            <PlatformGlyph platform={p.id} size={15} />
            <span>{p.label}</span>
            {isActive && <Check size={13} strokeWidth={2.8} />}
          </button>
        );
      })}
    </div>
  );
}
