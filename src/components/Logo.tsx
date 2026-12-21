import Link from "next/link";

/** Brand mark: a dark blue sprout. Same drawing as src/app/icon.svg (the favicon). */
export function LogoMark({ className = "h-9 w-9", viewBox = "0 0 100 100" }: { className?: string; viewBox?: string }) {
  return (
    <svg viewBox={viewBox} className={className} aria-hidden="true">
      <path d="M42 88 C42 66 40 48 48 38" stroke="#1F3A68" strokeWidth="8" strokeLinecap="round" fill="none" />
      <path d="M48 38 C56 22 76 18 88 24 C80 40 60 44 48 38 Z" fill="#1F3A68" />
      <path d="M43 62 C30 62 20 52 18 40 C32 38 42 48 43 62 Z" fill="#1F3A68" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-3 text-brand" aria-label="Грантик">
      <span className="flex items-end leading-none" aria-hidden="true">
        {/* The sprout stands in for the letter Г; the viewBox is cropped so it sits tight against "рантик". */}
        <LogoMark className="-mr-0.5 mb-0.5 h-[34px] w-[30px]" viewBox="14 18 76 72" />
        <span className="text-[28px] font-bold tracking-tight">рантик</span>
      </span>
      <span className="hidden border-l border-slate-300 pl-3 text-base text-slate-600 md:inline">Ваш бізнес-план за годину, без консультантів</span>
    </Link>
  );
}
