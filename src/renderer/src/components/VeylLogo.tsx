import React from 'react'

interface VeylLogoProps {
  size?: number
  className?: string
  accentColor?: string
}

export const VeylLogo: React.FC<VeylLogoProps> = ({
  size = 20,
  className = '',
  accentColor = 'var(--veyl-accent)'
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 256 256"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Veyl Logo"
    >
      <rect
        x="12"
        y="12"
        width="232"
        height="232"
        rx="52"
        fill="#0D1017"
        stroke="#252B38"
        strokeWidth="10"
      />
      <path d="M62 76L114 180H136L84 76H62Z" fill="#F3F5FA" />
      <path d="M158 76L118 156L130 180L180 76H158Z" fill={accentColor} />
      <rect x="150" y="156" width="44" height="24" rx="6" fill={accentColor} />
    </svg>
  )
}
