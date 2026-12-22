import { redirect } from "next/navigation";
import { AuthForm } from "../AuthForm";
import { Logo } from "@/components/Logo";
import { currentUser, safeNext } from "@/lib/auth";

export default async function Page({ searchParams }: PageProps<"/register">) {
  const next = safeNext((await searchParams).next);
  if (await currentUser()) redirect(next);
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-12">
      <Logo />
      <AuthForm mode="register" next={next === "/app" ? undefined : next} />
    </main>
  );
}
