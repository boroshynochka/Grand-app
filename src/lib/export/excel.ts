// Fills a copy of the official template. Only input cells are written; formulas,
// the "Загальні відомості" block and the reference tabs stay as they are.

import ExcelJS from "exceljs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { BONUSES, PROJECT_TYPE_LABEL, TAX_SYSTEM_LABEL, TERM_LABEL } from "../rules";
import { GRANT_ROWS, OWN_ROWS, PLAN_FIELDS } from "../template/fields";
import type { Metrics } from "../plan/metrics";
import { INPUT_ROWS, MONTHS, type Pnl } from "../plan/pnl";
import type { Draft, ProjectSetup } from "../plan/types";

export const TEMPLATE_PATH = path.join(process.cwd(), "templates", "bp-2026.xlsx");

/** Column letter for month m (1 → E). */
export function monthColumn(m: number): string {
  return colLetter(4 + m);
}
function colLetter(n: number): string {
  let s = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

const yesNo = (b: boolean) => (b ? "Так" : "Ні");
const vatLabel = (b: boolean) => (b ? "Платник ПДВ" : "Неплатник ПДВ");

export async function buildWorkbook(setup: ProjectSetup, draft: Draft, pnl: Pnl, m: Metrics): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load((await readFile(TEMPLATE_PATH)) as unknown as ArrayBuffer);
  const bp = wb.getWorksheet("Бізнес план")!;
  const pl = wb.getWorksheet("Прибутки та збитки")!;

  // Grant matrix.
  bp.getCell("B22").value = TERM_LABEL[setup.term];
  bp.getCell("B24").value = PROJECT_TYPE_LABEL[setup.type];
  bp.getCell("C26").value = setup.requestedGrant;
  for (const b of BONUSES) {
    bp.getCell(b.cell).value = b.id === "vat" ? vatLabel(setup.vatPayer) : yesNo(setup.bonuses[b.id]);
  }
  bp.getCell("B41").value = TAX_SYSTEM_LABEL[setup.taxSystem];
  bp.getCell("B43").value = vatLabel(setup.vatPayer);

  // Text fields.
  const codeValues: Record<string, string | number> = {
    version: `Версія ${draft.version}`,
    date: formatDate(draft.updatedAt),
    newJobs: m.newJobs,
  };
  for (const f of PLAN_FIELDS) {
    const value = f.source === "code" ? codeValues[f.id] : draft.texts[f.id];
    if (value === undefined || value === "") continue;
    const cell = bp.getCell(f.cell);
    if (typeof value === "number") {
      cell.value = value;
      continue;
    }
    if (f.mode === "append") {
      const label = String(cell.value ?? f.label).replace(/\s+$/, "");
      cell.value = `${label}\n${value}`;
    } else if (f.mode === "prefix") {
      cell.value = `${f.prefix ?? ""}${value}`;
    } else {
      cell.value = value;
    }
    cell.alignment = { ...(cell.alignment ?? {}), wrapText: true, vertical: "top" };
    fitRowHeight(bp, cell.row, String(cell.value), 130);
  }

  // Investment plan.
  const grantItems = draft.assumptions.investments.filter((x) => x.funding === "grant");
  const ownItems = draft.assumptions.investments.filter((x) => x.funding === "own");
  fillInvestments(bp, GRANT_ROWS, grantItems);
  fillInvestments(bp, OWN_ROWS, ownItems);

  // Прибутки та збитки: input rows, months 1..60 (0 after the term).
  for (const r of INPUT_ROWS) {
    const values = pnl.rows[r];
    if (!values) continue;
    const always = r === 66 || r === 67; // template has stray formulas here that double-count taxes
    const anyValue = values.some((v) => v !== 0);
    if (!anyValue && !always && pl.getCell(`E${r}`).value === null) continue;
    for (let mo = 1; mo <= MONTHS; mo++) {
      pl.getCell(`${monthColumn(mo)}${r}`).value = round2(values[mo - 1]);
    }
  }
  for (const [row, text] of Object.entries(pnl.descriptions)) {
    if (!text) continue;
    const c = pl.getCell(`C${row}`);
    c.value = text.length > 250 ? text.slice(0, 247) + "…" : text;
    c.alignment = { ...(c.alignment ?? {}), wrapText: true, vertical: "top" };
  }
  pl.getCell("D76").value = round2(pnl.openingCash);
  if (draft.assumptions.notes) {
    const n = pl.getCell("C83");
    n.value = draft.assumptions.notes;
    n.alignment = { wrapText: true, vertical: "top" };
  }

  // Every text cell wraps, and rows grow to fit, so no text is cut off.
  wrapAllText(bp);
  wrapAllText(pl);

  // Ask Excel to recalculate all formulas when the file is opened.
  wb.calcProperties = { ...(wb.calcProperties ?? {}), fullCalcOnLoad: true };
  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}

function fillInvestments(ws: ExcelJS.Worksheet, rows: number[], items: Draft["assumptions"]["investments"]) {
  rows.forEach((row, i) => {
    const it = items[i];
    if (!it) return;
    ws.getCell(`B${row}`).value = it.name;
    ws.getCell(`E${row}`).value = round2(it.amount);
    ws.getCell(`F${row}`).value = it.justification;
    for (const col of ["B", "F"]) {
      const c = ws.getCell(`${col}${row}`);
      c.alignment = { ...(c.alignment ?? {}), wrapText: true, vertical: "top" };
    }
    fitRowHeight(ws, Number(row), it.name, 60);
    fitRowHeight(ws, Number(row), it.justification, 60);
  });
}

/** Merged cells don't grow in Excel, so set the row height from the text length. */
function fitRowHeight(ws: ExcelJS.Worksheet, row: number | string, text: string, charsPerLine: number) {
  const lines = text.split("\n").reduce((s, p) => s + Math.max(1, Math.ceil(p.length / charsPerLine)), 0);
  const needed = Math.min(409, lines * 16 + 6);
  const r = ws.getRow(Number(row));
  if (!r.height || r.height < needed) r.height = needed;
}

/** Turn on "Wrap text" for every cell holding text and raise row heights so the text fits. */
export function wrapAllText(ws: ExcelJS.Worksheet) {
  // Merged ranges: width of the whole range, and skip ranges that span several rows (their height is shared).
  const mergeOf = new Map<string, { cols: number[]; multiRow: boolean }>();
  const merges: string[] = ((ws.model as unknown as { merges?: string[] }).merges ?? []) as string[];
  for (const m of merges) {
    const [a, b] = m.split(":");
    const ca = ws.getCell(a), cb = ws.getCell(b ?? a);
    const cols: number[] = [];
    for (let c = Number(ca.col); c <= Number(cb.col); c++) cols.push(c);
    mergeOf.set(ca.address, { cols, multiRow: Number(cb.row) > Number(ca.row) });
  }
  const colWidth = (c: number) => ws.getColumn(c).width ?? 9;
  ws.eachRow({ includeEmpty: false }, (row) => {
    let needed = 0;
    row.eachCell({ includeEmpty: false }, (cell) => {
      if (cell.isMerged && cell.master.address !== cell.address) return;
      const v = cell.value;
      const str =
        typeof v === "string" ? v : v && typeof v === "object" && "richText" in v ? v.richText.map((t) => t.text).join("") : null;
      if (str === null || str.trim() === "") return;
      cell.alignment = { ...(cell.alignment ?? {}), wrapText: true };
      const m = mergeOf.get(cell.address);
      if (m?.multiRow) return;
      const width = (m ? m.cols : [Number(cell.col)]).reduce((t, c) => t + colWidth(c), 0);
      const size = cell.font?.size ?? 11;
      const charsPerLine = Math.max(4, Math.floor((width * 1.1 * 11) / size));
      const lines = str.split("\n").reduce((t, part) => t + Math.max(1, Math.ceil(part.length / charsPerLine)), 0);
      needed = Math.max(needed, lines * size * 1.4 + 4);
    });
    if (needed > 0) {
      const h = Math.min(409, needed);
      if (!row.height || row.height < h) row.height = h;
    }
  });
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

function formatDate(iso: string) {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`;
}
