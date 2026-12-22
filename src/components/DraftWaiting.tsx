"use client";

/** Waiting window shown while the plan draft is being written: a cat typing on a laptop, in a loop. */
export function DraftWaiting({ title = "Пишемо ваш план…", note = "Це займе 2–4 хвилини. Не закривайте сторінку." }: { title?: string; note?: string }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-labelledby="draft-wait-title">
      <div className="w-full max-w-sm rounded-2xl bg-brand-light p-6 text-center shadow-xl">
        <TypingCat />
        <h2 id="draft-wait-title" className="mt-4 text-lg font-bold text-brand">{title}</h2>
        <p className="mt-1 text-sm text-slate-600">{note}</p>
      </div>
    </div>
  );
}

const C = "#1F3A68";
const BG = "#e8eef6";

function TypingCat() {
  return (
    <svg viewBox="0 0 200 150" className="mx-auto h-48 w-auto" aria-hidden="true">
      {/* tail */}
      <path className="cat-tail" d="M58 118 C34 118 26 100 34 86" stroke={C} strokeWidth="7" strokeLinecap="round" fill="none" />
      {/* body */}
      <ellipse cx="80" cy="104" rx="30" ry="26" fill={C} />
      {/* head */}
      <g className="cat-head">
        <path d="M58 58 L62 36 L76 50 Z" fill={C} />
        <path d="M102 58 L98 36 L84 50 Z" fill={C} />
        <circle cx="80" cy="64" r="22" fill={C} />
        <g className="cat-eyes">
          <ellipse cx="72" cy="62" rx="3.2" ry="3.6" fill={BG} />
          <ellipse cx="88" cy="62" rx="3.2" ry="3.6" fill={BG} />
        </g>
        <path d="M77 70 L80 73 L83 70" stroke={BG} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </g>
      {/* laptop */}
      <path d="M150 74 L172 74 L160 124 L128 124 Z" fill={C} opacity="0.9" />
      <rect x="104" y="124" width="76" height="6" rx="3" fill={C} />
      <circle cx="153" cy="99" r="3" fill={BG} />
      {/* paws */}
      <ellipse className="cat-paw-a" cx="108" cy="121" rx="8" ry="5" fill={C} />
      <ellipse className="cat-paw-b" cx="122" cy="121" rx="8" ry="5" fill={C} />
      {/* typed dots */}
      <g fill={C}>
        <circle className="cat-dot cat-dot-1" cx="150" cy="40" r="3.5" />
        <circle className="cat-dot cat-dot-2" cx="162" cy="40" r="3.5" />
        <circle className="cat-dot cat-dot-3" cx="174" cy="40" r="3.5" />
      </g>
    </svg>
  );
}
