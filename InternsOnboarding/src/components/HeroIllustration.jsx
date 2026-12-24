import heroImage from '@/assets/hero-onboarding.png'

export function HeroIllustration() {
  return (
    <div className="relative mx-auto w-full max-w-[26rem] sm:max-w-[28rem] lg:max-w-[31.25rem]">
      <div
        className="absolute top-1/2 left-1/2 h-[85%] w-[85%] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(124, 58, 237, 0.18) 0%, rgba(99, 102, 241, 0.08) 45%, transparent 70%)',
        }}
      />

      <div className="relative overflow-hidden rounded-2xl border border-indigo-100/80 shadow-xl shadow-indigo-500/15">
        <img
          src={heroImage}
          alt="Colleagues welcoming a new team member with a handshake in a modern office"
          className="h-[clamp(11rem,30svh,21rem)] w-full object-cover object-center"
          loading="eager"
          decoding="async"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-indigo-950/10 via-transparent to-violet-500/5" />
      </div>

      <div className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full border-2 border-indigo-200 bg-white px-4 py-1.5 text-sm font-semibold text-indigo-600 shadow-md shadow-indigo-500/20">
        Welcome!
      </div>
    </div>
  )
}
