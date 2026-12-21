import Link from "next/link";
import "@fontsource/nunito/cyrillic-900.css";

const BRAND = "#1F3A68";

/** Sprout mark on its own (same drawing as src/app/icon.svg, the favicon). */
export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="-10 4 104 104" className={className} aria-hidden="true">
      <SproutPaths />
    </svg>
  );
}

function SproutPaths() {
  return (
    <>
      <path d="M22 102 C22 80 18 60 26 40" stroke={BRAND} strokeWidth="12" strokeLinecap="round" fill="none" />
      <path d="M25 40 C34 14 58 6 82 12 C72 34 48 44 25 40 Z" fill={BRAND} />
      <path d="M22 62 C8 62 0 50 2 34 C16 34 24 46 22 62 Z" fill={BRAND} />
    </>
  );
}

/** Wordmark: the sprout stands in for the letter Г, followed by "рантик" in Nunito Black. */
export function Logo() {
  return (
    <Link href="/" className="flex items-end gap-3" aria-label="Грантик">
      <svg viewBox="0 0 270 122" className="h-12 w-auto" aria-hidden="true">
        <SproutPaths />
        <text x="42" y="102" fontFamily="Nunito, Verdana, sans-serif" fontWeight="900" fontSize="60" fill={BRAND}>
          рантик
        </text>
      </svg>
      {/* Bottom-aligned so the tagline shares the baseline of "рантик". */}
      <span className="mb-px hidden text-base leading-6 text-slate-600 md:inline">Ваш бізнес-план за годину, без консультантів</span>
    </Link>
  );
}
