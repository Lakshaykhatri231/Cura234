import type { Doctor, Patient, Prescription } from './types';
import { fmtDate, fmtTime, sexLabel } from './records';

// Builds the prescription PDF as real text (selectable, small). jsPDF is loaded only when asked for.
export async function downloadPrescriptionPdf(rx: Prescription, p: Patient, d: Doctor) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, M = 18;
  let y = 20;
  const pine: [number, number, number] = [29, 84, 68], ink: [number, number, number] = [18, 29, 26], quiet: [number, number, number] = [82, 94, 89], clay: [number, number, number] = [162, 51, 31];
  const text = (s: string, x: number, size = 10, style: 'normal' | 'bold' | 'italic' = 'normal', color = ink, opts: { align?: 'left' | 'right' | 'center'; maxWidth?: number } = {}) => {
    doc.setFont('helvetica', style); doc.setFontSize(size); doc.setTextColor(...color);
    const clean = s.replace(/[–—]/g, '-').replace(/[₂]/g, '2').replace(/[^\x20-\x7E\n]/g, '');
    const lines = opts.maxWidth ? doc.splitTextToSize(clean, opts.maxWidth) : [clean];
    doc.text(lines, x, y, { align: opts.align });
    return lines.length;
  };

  text(d.clinic, M, 18, 'bold', pine);
  text(`${d.name}, ${d.qualification}`, W - M, 10, 'bold', ink, { align: 'right' });
  y += 6; text(d.address, M, 9, 'normal', quiet); text(d.registration, W - M, 9, 'normal', quiet, { align: 'right' });
  y += 4.5; text(`Phone ${d.phone}`, M, 9, 'normal', quiet);
  y += 4; doc.setDrawColor(...pine); doc.setLineWidth(0.6); doc.line(M, y, W - M, y);
  y += 8;
  text(`${p.name}`, M, 12, 'bold'); text(`Date: ${fmtDate(rx.approvedAt)}`, W - M, 10, 'normal', ink, { align: 'right' });
  y += 5.5; text(`${p.age} years · ${sexLabel(p.sex)} · Patient ID ${p.id}`.replace(/·/g, '|'), M, 10, 'normal', quiet); text(`Prescription ${rx.id}`, W - M, 10, 'normal', quiet, { align: 'right' });
  y += 5.5; text(`Allergies: ${p.allergies.length ? p.allergies.map((a) => a.substance).join(', ') : 'No known drug allergies'}`, M, 10, 'bold', p.allergies.length ? clay : quiet);
  y += 9; text('DIAGNOSIS', M, 8, 'bold', quiet); y += 5; y += (text(rx.diagnosis || 'Not recorded', M, 11, 'normal', ink, { maxWidth: W - 2 * M }) - 1) * 5;
  y += 10; text('Rx', M, 16, 'bold', pine); y += 7;
  doc.setFontSize(8); doc.setFont('helvetica', 'bold'); doc.setTextColor(...quiet);
  const cols = [M, M + 8, M + 70, M + 96, M + 138];
  ['#', 'MEDICINE', 'DOSE', 'FREQUENCY', 'DURATION'].forEach((h, i) => doc.text(h, cols[i], y));
  y += 2; doc.setDrawColor(220, 214, 200); doc.setLineWidth(0.2); doc.line(M, y, W - M, y); y += 5;
  rx.items.forEach((it, i) => {
    doc.setFontSize(10); doc.setTextColor(...ink);
    doc.setFont('helvetica', 'normal'); doc.text(String(i + 1), cols[0], y);
    doc.setFont('helvetica', 'bold'); const nm = doc.splitTextToSize(`${it.form} ${it.name}`, 60); doc.text(nm, cols[1], y);
    doc.setFont('helvetica', 'normal'); doc.text(it.dose, cols[2], y);
    const fq = doc.splitTextToSize(it.frequency, 40); doc.text(fq, cols[3], y); doc.text(it.duration, cols[4], y);
    let h = Math.max(nm.length, fq.length) * 4.6;
    if (it.generic) { doc.setFontSize(8.5); doc.setTextColor(...quiet); doc.text(`(${it.generic})`, cols[1], y + h); h += 4; }
    if (it.instructions) { doc.setFontSize(8.5); doc.setTextColor(...quiet); doc.text(it.instructions, cols[1], y + h); h += 4; }
    if (it.override) { doc.setFontSize(8.5); doc.setTextColor(...clay); doc.text(`Allergy override: ${it.override}`.slice(0, 110), cols[1], y + h); h += 4; }
    y += h + 3; doc.line(M, y - 2, W - M, y - 2); y += 3;
  });
  if (!rx.items.length) { text('No medicines.', M, 10, 'italic', quiet); y += 6; }
  const block = (title: string, body: string[]) => {
    if (!body.filter(Boolean).length) return;
    y += 4; text(title, M, 8, 'bold', quiet); y += 5;
    body.filter(Boolean).forEach((b) => { const n = text(`- ${b}`, M, 10, 'normal', ink, { maxWidth: W - 2 * M }); y += n * 5; });
  };
  block('INVESTIGATIONS', rx.tests);
  block('ADVICE', rx.advice);
  block('FOLLOW-UP', [rx.followUp]);
  y = Math.max(y + 14, 240);
  doc.setDrawColor(...ink); doc.line(W - M - 60, y, W - M, y); y += 5;
  text(d.name, W - M, 10, 'bold', ink, { align: 'right' }); y += 4.5;
  text(`Approved digitally ${fmtDate(rx.approvedAt)}, ${fmtTime(rx.approvedAt)}`, W - M, 8.5, 'normal', quiet, { align: 'right' });
  y = 284; text('Generated with Cura. Demonstration with fictional data: not valid for dispensing.', W / 2, 8, 'italic', quiet, { align: 'center' });
  doc.save(`${rx.id}-${p.name.replace(/\s+/g, '-')}.pdf`);
}
