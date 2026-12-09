import jsPDF from "jspdf";

/** Lettera stampabile: solo presentazione, stesso stile del foglio invito. Riceve testi già compilati. */
export type LetterPdfData = {
  senderName: string;
  senderLines: string[];
  recipientName: string;
  recipientLines: string[];
  date: string;
  subject: string;
  body: string;
};

const MARGIN = 20;
const NAVY: [number, number, number] = [31, 42, 68];
const OCRA: [number, number, number] = [217, 155, 40];
const GRIGIO: [number, number, number] = [70, 74, 84];

function drawLetter(doc: jsPDF, data: LetterPdfData) {
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const content = width - MARGIN * 2;
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, width, 26, "F");
  doc.setFillColor(...OCRA);
  doc.rect(0, 26, width, 1.4, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(255, 255, 255);
  doc.text(data.senderName, MARGIN, 13);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  if (data.senderLines.length) doc.text(data.senderLines.join(" · "), MARGIN, 20);

  let y = 44;
  const rx = width / 2 + 10;
  doc.setTextColor(...GRIGIO);
  doc.setFontSize(9);
  doc.text("Spett.le", rx, y);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...NAVY);
  y += 6;
  const name = doc.splitTextToSize(data.recipientName, width - MARGIN - rx) as string[];
  doc.text(name, rx, y);
  y += name.length * 5.5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...GRIGIO);
  for (const line of data.recipientLines) { doc.text(line, rx, y); y += 5; }

  y = Math.max(y + 10, 80);
  doc.text(data.date, MARGIN, y);
  y += 10;
  if (data.subject.trim()) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...NAVY);
    const subject = doc.splitTextToSize(`Oggetto: ${data.subject}`, content) as string[];
    doc.text(subject, MARGIN, y);
    y += subject.length * 5.5 + 6;
  }
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(0, 0, 0);
  for (const paragraph of data.body.split("\n")) {
    const lines = paragraph.trim() ? (doc.splitTextToSize(paragraph, content) as string[]) : [""];
    for (const line of lines) {
      if (y > height - MARGIN) { doc.addPage(); y = MARGIN; }
      doc.text(line, MARGIN, y);
      y += 5.6;
    }
  }
}

/** Un unico PDF con una lettera per pagina iniziale (le lettere lunghe proseguono sulla pagina seguente). */
export function renderLettersPdf(items: LetterPdfData[]) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  items.forEach((item, index) => { if (index > 0) doc.addPage(); drawLetter(doc, item); });
  return doc;
}
export function downloadLettersPdf(items: LetterPdfData[], fileName: string) {
  renderLettersPdf(items).save(fileName);
}
