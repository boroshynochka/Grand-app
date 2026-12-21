import { redirect } from "next/navigation";
import { AuthForm } from "../AuthForm";
import { Logo } from "@/components/Logo";
import { currentUser } from "@/lib/auth";

export default async function Page() {
  if (await currentUser()) redirect("/app");
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-12">
      <Logo />
      <AuthForm mode="register" />
    </main>
  );
}
