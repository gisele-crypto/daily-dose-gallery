/**
 * Document action "Vertaal naar Engels": translates every text field of the
 * open document to English with DeepL, via /api/translate on the website.
 * Names, addresses, web addresses, numbers and choice lists are left alone.
 * Text that is already English stays English (DeepL detects the language).
 */
import { useState } from "react";
import {
  useClient,
  useDocumentOperation,
  useSchema,
  type DocumentActionComponent,
  type SchemaType,
} from "sanity";

/** Fields that are never translated, wherever they appear. */
const SKIP_ANYWHERE = new Set([
  "name", "email", "street", "postalCode", "city", "legalName", "kvk", "btw",
  "productBackground", "instagram", "link", "href", "maker", "dimensions",
  "period", "exhibitions", "format", "status", "medium",
]);
/** Document types whose own `title` is a name (a work, a product, a project). */
const NAME_TITLE = new Set(["artwork", "product", "interiorProject"]);
const SKIP_TYPES = new Set(["url", "slug", "reference", "email", "date", "datetime", "number", "boolean", "file", "geopoint"]);

type Item = { path: string; xml: string; spans?: string[] };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

function typeChain(type: SchemaType | undefined): string[] {
  const names: string[] = [];
  for (let t: SchemaType | undefined = type; t; t = t.type as SchemaType | undefined) names.push(t.name);
  return names;
}

function collect(value: unknown, type: SchemaType | undefined, path: string, docType: string, out: Item[]) {
  if (value == null || !type) return;
  const chain = typeChain(type);
  if (chain.some((n) => SKIP_TYPES.has(n))) return;
  if ((type.options as { list?: unknown } | undefined)?.list) return;

  if (chain.includes("block")) {
    const block = value as { children?: { _key: string; _type: string; text?: string }[] };
    const spans = (block.children ?? []).filter((c) => c._type === "span" && c.text);
    if (spans.length === 0) return;
    out.push({
      path,
      xml: spans.map((s, i) => `<x i="${i}">${esc(s.text!)}</x>`).join(""),
      spans: spans.map((s) => `${path}.children[_key=="${s._key}"].text`),
    });
    return;
  }
  if (type.jsonType === "string") {
    if (typeof value === "string" && value.trim()) out.push({ path, xml: esc(value) });
    return;
  }
  if (type.jsonType === "array" && Array.isArray(value)) {
    const of = (type as { of?: SchemaType[] }).of ?? [];
    value.forEach((item, i) => {
      const member =
        of.find((m) => typeof item === "object" && item && m.name === (item as { _type?: string })._type) ??
        (of.length === 1 ? of[0] : undefined);
      const key = typeof item === "object" && item ? (item as { _key?: string })._key : undefined;
      collect(item, member, key ? `${path}[_key=="${key}"]` : `${path}[${i}]`, docType, out);
    });
    return;
  }
  if (type.jsonType === "object") {
    const fields = (type as { fields?: { name: string; type: SchemaType }[] }).fields ?? [];
    for (const f of fields) {
      if (SKIP_ANYWHERE.has(f.name)) continue;
      if (!path && f.name === "title" && NAME_TITLE.has(docType)) continue;
      collect((value as Record<string, unknown>)[f.name], f.type, path ? `${path}.${f.name}` : f.name, docType, out);
    }
  }
}

export const translateAction: DocumentActionComponent = (props) => {
  const schema = useSchema();
  const client = useClient({ apiVersion: "2024-01-01" });
  const { patch } = useDocumentOperation(props.id, props.type);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const doc = props.draft ?? props.published;

  return {
    label: busy ? "Bezig met vertalen…" : "Vertaal naar Engels",
    disabled: busy || !doc,
    title: "Zet alle teksten van dit document om naar het Engels (met DeepL)",
    dialog: message ? { type: "dialog", header: "Vertalen", content: message, onClose: () => setMessage(null) } : null,
    onHandle: async () => {
      const items: Item[] = [];
      collect(doc, schema.get(props.type), "", props.type, items);
      if (items.length === 0) {
        setMessage("Er staat nog geen tekst in om te vertalen.");
        return;
      }
      setBusy(true);
      try {
        const res = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${client.config().token ?? ""}` },
          body: JSON.stringify({ texts: items.map((i) => i.xml) }),
        });
        const data = (await res.json().catch(() => ({}))) as { texts?: string[]; error?: string };
        if (!res.ok || !data.texts) throw new Error(data.error ?? `Fout ${res.status}`);
        const set: Record<string, string> = {};
        items.forEach((item, n) => {
          const out = data.texts![n] ?? "";
          if (item.spans) {
            const parts = [...out.matchAll(/<x i="(\d+)">([\s\S]*?)<\/x>/g)];
            if (parts.length !== item.spans.length) {
              // Formatting got lost: keep the whole sentence in the first piece.
              item.spans.forEach((p, i) => (set[p] = i === 0 ? unesc(out.replace(/<[^>]+>/g, "")) : ""));
            } else {
              parts.forEach((m) => (set[item.spans![Number(m[1])]] = unesc(m[2])));
            }
          } else {
            set[item.path] = unesc(out);
          }
        });
        patch.execute([{ set }]);
        setMessage("Klaar. Kijk de Engelse tekst even na en klik dan op Publiceren.");
      } catch (error) {
        setMessage(`Vertalen lukte niet: ${(error as Error).message}`);
      } finally {
        setBusy(false);
      }
    },
  };
};
