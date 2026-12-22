import { currentUser } from "@/lib/auth";
import { evaluate, getProject } from "@/lib/service";
import { buildPlanPdf } from "@/lib/export/pdf";
import { safeFileName } from "../name";

export async function GET() {
  const user = await currentUser();
  if (!user) return new Response("Потрібно увійти", { status: 401 });
  const p = await getProject(user.id);
  if (!p?.draft) return new Response("Чернетки ще немає", { status: 404 });
  const ev = evaluate(p)!;
  const buf = await buildPlanPdf(p.title, p.setup, p.draft, ev.pnl, ev.metrics);
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="plan.pdf"; filename*=UTF-8''${encodeURIComponent(safeFileName(`Бізнес-план_${p.title}`))}.pdf`,
      "Cache-Control": "no-store",
    },
  });
}
