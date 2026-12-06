/** The project's mark: a brass lantern. */
export function Lantern({ size = 72, lit = true }: { size?: number; lit?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" aria-hidden="true">
      {lit && <circle cx="48" cy="52" r="40" fill="var(--brass)" opacity=".13" />}
      <g stroke="var(--ink, #1e1a17)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
        <path d="M36 20 a12 11 0 0 1 24 0" fill="none" stroke="var(--brass)" />
        <rect x="33" y="21" width="30" height="8" rx="2.5" fill="var(--brass)" />
        <path d="M36 29 h24 l3 38 h-30 z" fill={lit ? '#ffcf6b' : '#3a4452'} />
        <path d="M42 33 v30 M54 33 v30" stroke="var(--brass)" stroke-width="2.5" />
        <rect x="30" y="67" width="36" height="11" rx="3" fill="var(--brass)" />
      </g>
    </svg>
  )
}
