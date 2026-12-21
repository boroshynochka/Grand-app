import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getProject } from "@/lib/service";

export default async function AppHome() {
  const user = await requireUser();
  const p = await getProject(user.id);
  if (!p) redirect("/app/new");
  redirect(p.draft ? "/app/project/plan" : "/app/project");
}
