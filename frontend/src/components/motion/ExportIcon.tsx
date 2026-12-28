/** The arrow keeps dropping into its tray while a file is made. */
export function ExportIcon({ size = 16 }: { size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className="shrink-0 overflow-hidden">
      <path d="M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4" />
      <path d="M12 3v12M7 10l5 5 5-5" className="animate-export" />
    </svg>
  );
}
