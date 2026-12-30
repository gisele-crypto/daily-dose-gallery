/**
 * Invoice e-mail, sent to the buyer (and a copy to the studio) once an
 * order is paid. Styled like the website: white, black, Archivo/Inter
 * Tight (with Arial fallbacks, since most mail apps load no web fonts).
 *
 * Mail goes out over SMTP from the studio's own mailbox. Netlify variables:
 *
 *   SMTP_PASSWORD   password of the mailbox (secret)
 *   SMTP_HOST       mail server of the mailbox, e.g. from YourHosting
 *   SMTP_PORT       optional, default 465 (SSL)
 *   SMTP_USER       optional, default the studio e-mail address
 *   VAT_RATE        optional, default 21 (prices include VAT)
 */
import nodemailer from "nodemailer";
import { env, SITE, sanityMutate, sanityQuery } from "./shop.mjs";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const eur = (n) =>
  "€ " + Number(n).toLocaleString("nl-NL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const date = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Amsterdam" });

export function mailConfigured() {
  return Boolean(env("SMTP_HOST") && env("SMTP_PASSWORD"));
}

/** Next invoice number, gapless per year: 2027-0001. Test payments count separately (TEST-2027-0001). */
export async function nextInvoiceNumber(year, test) {
  const id = `counters.invoice-${test ? "test-" : ""}${year}`;
  const res = await sanityMutate(
    [
      { createIfNotExists: { _id: id, _type: "counter", last: 0 } },
      { patch: { id, inc: { last: 1 } } },
    ],
    { returnDocuments: true },
  );
  const doc = res.results?.find((r) => r.id === id && r.document)?.document;
  const n = doc?.last ?? (await sanityQuery(`*[_id == $id][0].last`, { id }));
  return `${test ? "TEST-" : ""}${year}-${String(n).padStart(4, "0")}`;
}

/** Splits a VAT-inclusive amount. */
export function vat(total, rate) {
  const excl = Math.round((total / (1 + rate / 100)) * 100) / 100;
  return { excl, vat: Math.round((total - excl) * 100) / 100 };
}

export function invoiceLines(order) {
  const shipping = typeof order.shipping === "number" ? order.shipping : 0;
  const price = typeof order.itemPrice === "number" ? order.itemPrice : order.amount - shipping;
  const lines = [{ label: order.itemTitle, amount: price }];
  if (shipping > 0) lines.push({ label: "Delivery", amount: shipping });
  return lines;
}

/** Black footer band: short lines, each part kept whole so it never breaks mid-phrase. */
function footer(studio) {
  // Each part is a little block with space either side: no separator dots,
  // so nothing dangles at the end of a line when the mail app wraps.
  const seg = (t) => `<span style="display:inline-block;white-space:nowrap;margin:0 9px">${t}</span>`;
  const link = (href, t, bold = false) =>
    `<a href="${href}" style="color:#ffffff;text-decoration:none;${bold ? "font-weight:600;" : ""}">${t}</a>`;
  // One centred paragraph: the mail app fills the first line, the rest wraps centred below.
  const parts = [
    seg(link(`${SITE}/`, "studiodsgnn.com", true)),
    seg(link(`mailto:${esc(studio.email)}`, esc(studio.email))),
    seg(esc(`${studio.street ?? ""}, ${studio.postalCode ?? ""} ${studio.city ?? ""}`)),
    studio.legalName ? seg(`${esc(studio.name)} is part of ${esc(studio.legalName)}`) : "",
    studio.kvk ? seg(`KvK ${esc(studio.kvk)}`) : "",
    studio.btw ? seg(`VAT ${esc(studio.btw)}`) : "",
  ].filter(Boolean);
  return `<div style="font:400 12px/1.9 'Inter Tight',Helvetica,Arial,sans-serif;color:#bbbbbb;text-align:center">${parts.join(" ")}</div>`;
}

export function renderInvoice({ order, studio, number, test }) {
  const rate = Number(env("VAT_RATE") ?? 21);
  const lines = invoiceLines(order);
  const { excl, vat: vatAmount } = vat(order.amount, rate);
  const paid = order.paidAt ?? new Date().toISOString();
  const first = String(order.name ?? "").split(" ")[0];
  const pickup = !order.address;

  const nw = (t) => `<span style="white-space:nowrap">${t}</span>`;
  const label = (t) =>
    `<div style="font:600 11px/1.4 'Inter Tight',Helvetica,Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#555555;margin:0 0 6px">${t}</div>`;
  const p = (t, extra = "") =>
    `<div style="font:400 15px/1.55 'Inter Tight',Helvetica,Arial,sans-serif;color:#111111;${extra}">${t}</div>`;
  const row = (l, r, bold = false) =>
    `<tr><td style="padding:12px 0;border-bottom:1px solid #e4e1db;font:${bold ? 700 : 400} 15px/1.4 'Inter Tight',Helvetica,Arial,sans-serif;color:#111111">${l}</td>` +
    `<td align="right" style="padding:12px 0;border-bottom:1px solid #e4e1db;font:${bold ? 700 : 400} 15px/1.4 'Inter Tight',Helvetica,Arial,sans-serif;color:#111111;white-space:nowrap">${r}</td></tr>`;

  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>Invoice ${esc(number)}</title></head>
<body style="margin:0;padding:0;background:#f2f0ec">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f0ec"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#ffffff">
${test ? `<tr><td style="background:#111111;color:#ffffff;padding:8px 28px;font:600 11px/1.4 Helvetica,Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase">Test payment — not a real invoice</td></tr>` : ""}
<tr><td style="padding:36px 28px 28px;border-bottom:1px solid #111111">
  <a href="${SITE}/"><img src="${SITE}/email/logo.png" width="180" alt="Studio DSGNN — Art · Interior · Design" style="display:block;border:0;width:180px;height:auto"></a>
</td></tr>
<tr><td style="padding:36px 28px 8px">
  <h1 style="margin:0 0 18px;font:800 30px/1.1 'Archivo','Arial Black',Arial,sans-serif;letter-spacing:-.01em;text-transform:uppercase;color:#111111">Thank you${first ? `, ${esc(first)}` : ""}</h1>
  ${p(`We have received your payment for <strong>${esc(order.itemTitle)}</strong>. Your invoice is below and attached as a PDF.`)}
  ${p(
    pickup
      ? `We will contact you to arrange the pick-up at our studio in Blaricum.`
      : `We will contact you to arrange the delivery.`,
    "margin-top:12px",
  )}
</td></tr>
<tr><td style="padding:28px 28px 0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td valign="top" width="50%" style="padding:0 8px 22px 0">${label("Invoice")}${p(nw(esc(number)))}</td>
    <td valign="top" width="50%" style="padding:0 0 22px 8px">${label("Date")}${p(nw(esc(date(paid))))}</td>
  </tr><tr>
    <td valign="top" width="50%" style="padding:0 8px 22px 0">${label("Billed to")}${p(
      [order.name, order.address, order.email].filter(Boolean).map((t) => nw(esc(t))).join("<br>"),
    )}</td>
    <td valign="top" width="50%" style="padding:0 0 22px 8px">${label("From")}${p(
      [
        nw(esc(studio.name)),
        nw(esc(studio.street)),
        nw(esc(`${studio.postalCode ?? ""} ${studio.city ?? ""}`.trim())),
      ]
        .filter(Boolean)
        .join("<br>"),
    )}</td>
  </tr></table>
</td></tr>
<tr><td style="padding:8px 28px 0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #111111">
    ${lines.map((l) => row(esc(l.label), eur(l.amount))).join("")}
    ${row(`<span style="color:#555555">Subtotal excl. VAT</span>`, `<span style="color:#555555">${eur(excl)}</span>`)}
    ${row(`<span style="color:#555555">VAT ${rate}%</span>`, `<span style="color:#555555">${eur(vatAmount)}</span>`)}
    ${row("Total paid", eur(order.amount), true)}
  </table>
  ${p(`Paid on ${esc(date(paid))} via Mollie.`, "font-size:13px;color:#555555;margin-top:12px")}
</td></tr>
<tr><td style="padding:28px 28px 36px">
  ${p(
    `Questions? Reply to this e-mail or write to <a href="mailto:${esc(studio.email)}" style="color:#111111;text-decoration:underline">${esc(studio.email)}</a>.`,
    "font-size:14px;color:#555555",
  )}
</td></tr>
<tr><td align="center" style="padding:28px 24px;background:#111111;text-align:center">
  ${footer(studio)}
</td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    test ? "TEST PAYMENT — NOT A REAL INVOICE\n" : "",
    `Thank you${first ? `, ${first}` : ""}. Your payment has been received.`,
    "",
    `Invoice ${number} — ${date(paid)}`,
    "",
    `Billed to: ${[order.name, order.address, order.email].filter(Boolean).join(", ")}`,
    `From: ${studio.name}, ${studio.street}, ${studio.postalCode} ${studio.city}`,
    "",
    ...lines.map((l) => `${l.label}: ${eur(l.amount)}`),
    `Subtotal excl. VAT: ${eur(excl)}`,
    `VAT ${rate}%: ${eur(vatAmount)}`,
    `Total paid: ${eur(order.amount)}`,
    "",
    `Questions? ${studio.email} — ${SITE}`,
    [studio.legalName ? `${studio.name} is part of ${studio.legalName}` : "", studio.kvk ? `KvK ${studio.kvk}` : "", studio.btw ? `VAT ${studio.btw}` : ""]
      .filter(Boolean)
      .join(" · "),
  ].join("\n");

  return { html, text, subject: `${test ? "[TEST] " : ""}Your invoice ${number} — Studio DSGNN` };
}

/** Numbers, renders and sends the invoice; marks the order as mailed. */
export async function sendInvoice(orderId, { test = false } = {}) {
  const order = await sanityQuery(`*[_id == $id][0]`, { id: `orders.${orderId}` });
  if (!order?.email || order.mailedAt) return false;
  const studio = (await sanityQuery(`*[_id == "settings"][0]`)) ?? {};
  const year = new Date(order.paidAt ?? Date.now()).getFullYear();
  const number = order.invoiceNumber ?? (await nextInvoiceNumber(year, test));
  if (!order.invoiceNumber) {
    await sanityMutate([{ patch: { id: `orders.${orderId}`, set: { invoiceNumber: number } } }]);
  }

  const { html, text, subject } = renderInvoice({ order, studio, number, test });
  const from = env("SMTP_USER") ?? studio.email ?? "hello@studiodsgnn.com";
  const port = Number(env("SMTP_PORT") ?? 465);
  const transport = nodemailer.createTransport({
    host: env("SMTP_HOST"),
    port,
    secure: port === 465,
    auth: { user: from, pass: env("SMTP_PASSWORD") },
  });
  const { renderInvoicePdf } = await import("./invoice-pdf.mjs");
  const pdf = await renderInvoicePdf({ order, studio, number, test });
  await transport.sendMail({
    from: { name: "Studio DSGNN", address: from },
    to: order.email,
    bcc: studio.email ?? from,
    replyTo: studio.email ?? from,
    subject,
    text,
    html,
    attachments: [{ filename: `Invoice ${number} Studio DSGNN.pdf`, content: pdf, contentType: "application/pdf" }],
  });
  await sanityMutate([{ patch: { id: `orders.${orderId}`, set: { mailedAt: new Date().toISOString() } } }]);
  return true;
}
