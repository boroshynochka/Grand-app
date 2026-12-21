import { currentUser } from "@/lib/auth";
import { evaluate, getProject, interviewPrep } from "@/lib/service";
import { buildSummaryPdf } from "@/lib/export/pdf";
import { AiError } from "@/lib/ai/client";
import { safeFileName } from "../name";

export const maxDuration = 300;

export async function GET() {
  const user = await currentUser();
  if (!user) return new Response("Потрібно увійти", { status: 401 });
  const p = await getProject(user.id);
  if (!p?.draft) return new Response("Чернетки ще немає", { status: 404 });
  const ev = evaluate(p)!;
  let prep;
  try {
    prep = await interviewPrep(p);
  } catch (e) {
    // The summary still works without the AI part.
    console.error(e);
    prep = { summary: e instanceof AiError ? `Питання для співбесіди не згенеровано: ${e.userMessage}` : "", strengths: [], weakPoints: [], questions: [] };
  }
  const buf = await buildSummaryPdf(p.title, p.setup, p.draft, ev.metrics, ev.checks, prep);
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="summary.pdf"; filename*=UTF-8''${encodeURIComponent(safeFileName(`Підсумок_${p.title}`))}.pdf`,
      "Cache-Control": "no-store",
    },
  });
}
