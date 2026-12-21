import { currentUser } from "@/lib/auth";
import { evaluate, getProject } from "@/lib/service";
import { buildWorkbook } from "@/lib/export/excel";
import { safeFileName } from "../name";

export async function GET() {
  const user = await currentUser();
  if (!user) return new Response("Потрібно увійти", { status: 401 });
  const p = await getProject(user.id);
  if (!p?.draft) return new Response("Чернетки ще немає", { status: 404 });
  const ev = evaluate(p)!;
  const buf = await buildWorkbook(p.setup, p.draft, ev.pnl, ev.metrics);
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="business-plan.xlsx"; filename*=UTF-8''${encodeURIComponent(safeFileName(`БП_${p.title}_v${p.draft.version}`))}.xlsx`,
      "Cache-Control": "no-store",
    },
  });
}
