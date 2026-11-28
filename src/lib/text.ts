// Small formatting helpers shared by screens and replies.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_HI = ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"];

/** "22 Oct 2026" */
export function fmtDate(iso: string, withYear = true): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${withYear ? ` ${d.getFullYear()}` : ""}`;
}
/** "22 October" */
export function fmtDayMonth(iso: string | Date): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS_LONG[d.getMonth()]}`;
}
export function monthName(iso: string, hindi = false): string {
  const m = new Date(iso).getMonth();
  return hindi ? MONTHS_HI[m] : MONTHS_LONG[m];
}
/** "20:41" */
export function fmtTime(iso: string | number | Date): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
export function fmtDateTime(iso: string): string {
  return `${fmtDate(iso, false)}, ${fmtTime(iso)}`;
}
export function fmtNumber(n: number): string {
  return n.toLocaleString("en-IN");
}
export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}
export function sexWord(sex: "M" | "F"): string {
  return sex === "M" ? "male" : "female";
}
/** "ramesh sharma" matches "Ramesh Sharma"; every spoken word must be in the name. */
export function nameMatches(name: string, query: string): boolean {
  const n = name.toLowerCase();
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return words.length > 0 && words.every((w) => n.includes(w));
}
