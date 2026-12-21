import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 text-brand">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand text-base font-bold text-white">Г</span>
      <span className="text-lg font-bold">Грантик</span>
      <span className="hidden border-l border-slate-300 pl-3 text-sm text-slate-600 md:inline">Ваш бізнес-план за годину, без консультантів</span>
    </Link>
  );
}
