import "server-only";
import ExcelJS from "exceljs";

export const MAX_FILE_BYTES = 4 * 1024 * 1024;
export const MAX_FILES = 15;

export const ACCEPTED: Record<string, string> = {
  "application/pdf": "PDF",
  "image/jpeg": "фото",
  "image/png": "фото",
  "image/webp": "фото",
  "text/plain": "текст",
  "text/csv": "таблиця",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "Excel",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "Word",
};

export { ACCEPT_ATTR } from "./fileTypes";

export function normalizeMime(name: string, mime: string): string {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  const byExt: Record<string, string> = {
    pdf: "application/pdf",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    txt: "text/plain",
    csv: "text/csv",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  };
  return ACCEPTED[mime] ? mime : byExt[ext] ?? mime;
}

/** Text for the AI from spreadsheets, Word files and plain text. PDFs and photos go to the AI as they are. */
export async function extractText(mime: string, data: Buffer): Promise<string | null> {
  if (mime === "text/plain" || mime === "text/csv") return data.toString("utf8").slice(0, 60_000);
  if (mime.includes("wordprocessingml")) {
    const mammoth = await import("mammoth");
    const r = await mammoth.extractRawText({ buffer: data });
    return r.value.slice(0, 60_000);
  }
  if (mime.includes("spreadsheetml")) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(data as unknown as ArrayBuffer);
    const out: string[] = [];
    wb.eachSheet((ws) => {
      out.push(`## Аркуш «${ws.name}»`);
      ws.eachRow({ includeEmpty: false }, (row) => {
        const cells: string[] = [];
        row.eachCell({ includeEmpty: false }, (c) => {
          const v = c.text?.trim();
          if (v) cells.push(v);
        });
        if (cells.length) out.push(cells.join(" | "));
      });
    });
    return out.join("\n").slice(0, 60_000);
  }
  return null;
}
