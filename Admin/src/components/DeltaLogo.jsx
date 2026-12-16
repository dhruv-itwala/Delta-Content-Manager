import React from 'react';

export default function DeltaLogo({ size = 36, variant = 'icon', className = '', style = {} }) {
  if (variant === 'full') {
    return (
      <img
        src="/Logo_main.png"
        alt="Social By SM CREATIVES"
        className={className}
        style={{
          height: size,
          width: 'auto',
          maxWidth: '100%',
          objectFit: 'contain',
          display: 'block',
          ...style,
        }}
      />
    );
  }

  return (
    <img
      src="/Favicon_Large.png"
      alt="Delta"
      width={size}
      height={size}
      className={className}
      style={{
        width: size,
        height: size,
        borderRadius: 8,
        objectFit: 'contain',
        display: 'block',
        ...style,
      }}
    />
  );
}
