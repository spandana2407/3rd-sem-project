interface FinPulseLogoProps {
  inverted?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function FinPulseLogo({ inverted = false, size = 'md' }: FinPulseLogoProps) {
  const iconSize = size === 'sm' ? 28 : size === 'lg' ? 40 : 32;
  const textClass =
    size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <span className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="36"
          height="36"
          rx="10"
          fill={inverted ? '#ffffff' : '#0a1f3d'}
        />
        <path
          d="M7 22.5H12L15.2 13L19.4 25L22.8 16.5L25 19.5H29"
          stroke={inverted ? '#0a1f3d' : '#22c55e'}
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className={`font-bold tracking-tight ${textClass} ${
          inverted ? 'text-white' : 'text-navy-900 dark:text-white'
        }`}
        style={{ fontFamily: 'var(--font-display)' }}
      >
        Fin<span className={inverted ? 'text-emerald-400' : 'text-emerald-600 dark:text-emerald-400'}>Pulse</span>
      </span>
    </span>
  );
}
