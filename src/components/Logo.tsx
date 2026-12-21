import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 font-bold text-brand">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand text-sm text-white">ГП</span>
      <span>Грант-план</span>
    </Link>
  );
}
