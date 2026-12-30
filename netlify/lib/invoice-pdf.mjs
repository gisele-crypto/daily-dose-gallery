/**
 * The invoice as an A4 PDF (attached to the invoice e-mail), in the
 * website's style: white page, black type, Archivo for headings, Inter
 * Tight for text, thin black rules.
 */
import PDFDocument from "pdfkit";
import { asset } from "./invoice-assets.mjs";
import { invoiceLines, vat } from "./invoice.mjs";
import { env, SITE } from "./shop.mjs";

const eur = (n) =>
  "€ " + Number(n).toLocaleString("nl-NL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const date = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Amsterdam" });

const BLACK = "#111111";

/** "Studio DSGNN is part of Rocking Roses · KvK … · VAT …" for the footer. */
export const legal = (studio) =>
  [
    studio.legalName ? `${studio.name} is part of ${studio.legalName}` : "",
    studio.kvk ? `KvK ${studio.kvk}` : "",
    studio.btw ? `VAT ${studio.btw}` : "",
  ]
    .filter(Boolean)
    .join("   ·   ");
const MUTED = "#555555";
const LINE = "#d9d5ce";

export function renderInvoicePdf({ order, studio, number, test }) {
  const rate = Number(env("VAT_RATE") ?? 21);
  const lines = invoiceLines(order);
  const { excl, vat: vatAmount } = vat(order.amount, rate);
  const paid = order.paidAt ?? new Date().toISOString();

  const doc = new PDFDocument({
    size: "A4",
    margin: 0,
    info: { Title: `Invoice ${number}`, Author: studio.legalName ?? "Studio DSGNN", Subject: order.itemTitle },
  });
  doc.registerFont("display", asset("archivo-800.woff"));
  doc.registerFont("text", asset("inter-tight-400.woff"));
  doc.registerFont("semi", asset("inter-tight-600.woff"));
  doc.registerFont("bold", asset("inter-tight-700.woff"));

  const W = 595.28;
  const H = 841.89;
  const L = 56;
  const R = W - 56;
  const mid = 320;

  const rule = (y, color = BLACK, width = 0.8) =>
    doc.moveTo(L, y).lineTo(R, y).lineWidth(width).strokeColor(color).stroke();
  const label = (t, x, y, opts = {}) =>
    doc.font("semi").fontSize(7.5).fillColor(MUTED).text(t.toUpperCase(), x, y, { characterSpacing: 1.2, ...opts });
  const body = (t, x, y, opts = {}) => doc.font("text").fontSize(10).fillColor(BLACK).text(t, x, y, { lineGap: 2.5, ...opts });

  if (test) {
    doc.rect(0, 0, W, 22).fill(BLACK);
    doc.font("semi").fontSize(7.5).fillColor("#ffffff")
      .text("TEST PAYMENT — NOT A REAL INVOICE", L, 8, { characterSpacing: 1.2 });
  }

  // Header: logo left, INVOICE right.
  doc.image(asset("logo.png"), L, 56, { width: 150 });
  doc.font("display").fontSize(30).fillColor(BLACK).text("INVOICE", mid, 62, { width: R - mid, align: "right" });
  rule(126);

  // Number, date, parties.
  let y = 150;
  label("Invoice number", L, y);
  label("Invoice date", mid, y);
  body(number, L, y + 14);
  body(date(paid), mid, y + 14);

  y = 206;
  label("Billed to", L, y);
  label("From", mid, y);
  body([order.name, order.address, order.email, order.phone].filter(Boolean).join("\n"), L, y + 14, { width: mid - L - 20 });
  body(
    [
      studio.name,
      studio.street,
      `${studio.postalCode ?? ""} ${studio.city ?? ""}`.trim(),
    ]
      .filter(Boolean)
      .join("\n"),
    mid,
    y + 14,
    { width: R - mid },
  );

  // Lines.
  y = 290;
  label("Description", L, y);
  label("Amount", mid, y, { width: R - mid, align: "right" });
  y += 18;
  rule(y);
  const row = (left, right, { font = "text", color = BLACK, size = 10 } = {}) => {
    doc.font(font).fontSize(size).fillColor(color).text(left, L, y + 11, { width: mid - L });
    doc.font(font).fontSize(size).fillColor(color).text(right, mid, y + 11, { width: R - mid, align: "right" });
    y += 34;
    rule(y, LINE, 0.6);
  };
  for (const l of lines) row(l.label, eur(l.amount));
  row(`Subtotal excl. VAT`, eur(excl), { color: MUTED });
  row(`VAT ${rate}%`, eur(vatAmount), { color: MUTED });
  rule(y);
  row("Total paid", eur(order.amount), { font: "bold", size: 12 });

  doc.font("text").fontSize(8.5).fillColor(MUTED)
    .text(`Paid on ${date(paid)} via Mollie. ${order.delivery ?? ""}.`, L, y + 14, {
      width: R - L,
    });

  // Thank-you line.
  doc.font("display").fontSize(16).fillColor(BLACK).text("THANK YOU FOR YOUR PURCHASE", L, y + 60);

  // Footer: black band like the website.
  // A black box within the page margins, like the footer block in the e-mail.
  const boxH = 72;
  const boxY = H - 56 - boxH;
  doc.rect(L, boxY, R - L, boxH).fill(BLACK);
  // As much as fits on the first line, the rest centred below it.
  const SEP = "        "; // just space between the parts, as in the e-mail
  const parts = [
    "studiodsgnn.com",
    studio.email,
    `${studio.street ?? ""}, ${studio.postalCode ?? ""} ${studio.city ?? ""}`,
    studio.legalName ? `${studio.name} is part of ${studio.legalName}` : "",
    studio.kvk ? `KvK ${studio.kvk}` : "",
    studio.btw ? `VAT ${studio.btw}` : "",
  ].filter(Boolean);
  doc.fontSize(8.5);
  const width = (t) => doc.font("text").widthOfString(t);
  const sepW = doc.font("text").widthOfString(SEP);
  const max = R - L - 40;
  const rows = [[]];
  let used = 0;
  parts.forEach((t, i) => {
    const w = width(t, i) + (rows.at(-1).length ? sepW : 0);
    if (rows.at(-1).length && used + w > max) {
      rows.push([]);
      used = 0;
    }
    rows.at(-1).push(i);
    used += width(t, i) + (rows.at(-1).length > 1 ? sepW : 0);
  });
  const top = boxY + boxH / 2 - 5 - (rows.length - 1) * 8;
  rows.forEach((row, r) => {
    const total = row.reduce((sum, i, k) => sum + width(parts[i], i) + (k ? sepW : 0), 0);
    let x = (W - total) / 2;
    const y = top + r * 16;
    row.forEach((i, k) => {
      if (k) {
        x += sepW;
      }
      const w = width(parts[i], i);
      doc.font("text").fillColor("#ffffff")
        .text(parts[i], x, y, { width: w + 1, lineBreak: false, ...(i === 0 ? { link: `${SITE}/` } : {}) });
      x += w;
    });
  });

  doc.end();
  return new Promise((resolve, reject) => {
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
}
