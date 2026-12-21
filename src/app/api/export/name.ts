export function safeFileName(s: string) {
  return s.replace(/[\\/:*?"<>|\n\r]+/g, " ").replace(/\s+/g, "_").slice(0, 80);
}
