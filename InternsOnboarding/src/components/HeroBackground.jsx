export function HeroBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-[#f8f9ff] via-background to-white" />
      <div className="absolute inset-0 bg-gradient-to-br from-indigo-50/50 via-transparent to-violet-50/40" />

      <svg
        className="absolute inset-0 h-full w-full opacity-[0.28]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="dot-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" fill="currentColor" className="text-indigo-300/60" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#dot-grid)" />
      </svg>

      <div className="absolute top-1/3 right-[15%] h-64 w-64 rounded-full bg-violet-500/[0.12] blur-3xl" />
      <div className="absolute top-20 right-[10%] h-40 w-40 rounded-full bg-indigo-200/25 blur-2xl" />
      <div className="absolute bottom-32 left-[8%] h-48 w-48 rounded-full bg-violet-200/25 blur-2xl" />
      <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-violet-400/10 blur-3xl" />
    </div>
  )
}
