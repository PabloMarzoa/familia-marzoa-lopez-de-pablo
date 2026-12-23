interface TombstoneIconProps {
  className?: string;
}

export function TombstoneIcon({ className = 'w-3.5 h-3.5' }: TombstoneIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {/* Rounded tombstone silhouette */}
      <path d="M6 21V10a6 6 0 0 1 12 0v11" />
      {/* Base */}
      <path d="M3 21h18" />
      {/* Small cross on the headstone */}
      <path d="M12 8v6" />
      <path d="M9.5 10.5h5" />
    </svg>
  );
}
