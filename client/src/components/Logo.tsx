export function Logo({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-label="Compass logo"
      className={className}
    >
      <circle cx="16" cy="16" r="14" stroke="currentColor" strokeWidth="1.6" fill="none" />
      <path d="M16 5.5 L19 16 L16 26.5 L13 16 Z" fill="currentColor" opacity="0.95" />
      <path d="M5.5 16 L16 13 L26.5 16 L16 19 Z" fill="currentColor" opacity="0.45" />
      <circle cx="16" cy="16" r="1.5" fill="hsl(var(--background))" />
    </svg>
  );
}
