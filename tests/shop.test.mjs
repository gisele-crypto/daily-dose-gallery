// Run with: npm test   (fetch is mocked: no real Sanity or Mollie calls)
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import checkout from "../netlify/functions/checkout.mjs";
import webhook from "../netlify/functions/mollie-webhook.mjs";
import orderStatusFn from "../netlify/functions/order-status.mjs";

process.env.SANITY_STUDIO_PROJECT_ID = "proj";
process.env.SANITY_WRITE_TOKEN = "sanity-token";
process.env.MOLLIE_API_KEY = "test_key";

let calls;
let db;
let payment;

beforeEach(() => {
  calls = [];
  payment = undefined;
  db = {
    item: { _id: "artwork-school", title: "School", price: 1200, shippingCost: 50, status: "available", stock: null, slug: "school" },
    holds: 0,
    order: undefined,
    ids: ["artwork-school"],
  };
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url);
    const body = init.body ? JSON.parse(init.body) : undefined;
    calls.push({ url: u, method: init.method ?? "GET", body, headers: init.headers });
    const reply = (data, status = 200) => new Response(JSON.stringify(data), { status });
    if (u.hostname === "proj.api.sanity.io" && u.pathname.includes("/query/")) {
      const q = u.searchParams.get("query");
      if (q.startsWith("count(")) return reply({ result: db.holds });
      if (q.includes("_type == $type")) return reply({ result: db.item });
      if (q.includes("._id")) return reply({ result: db.ids });
      if (q.includes("].status")) return reply({ result: db.order?.status ?? null });
      return reply({ result: db.order ?? null });
    }
    if (u.hostname === "proj.api.sanity.io" && u.pathname.includes("/mutate/")) return reply({ results: [] });
    if (u.hostname === "api.mollie.com" && init.method === "POST") {
      payment = { id: "tr_abc123", metadata: body.metadata, _links: { checkout: { href: "https://www.mollie.com/checkout/x" } } };
      return reply(payment, 201);
    }
    if (u.hostname === "api.mollie.com") return reply(payment);
    throw new Error(`Unexpected fetch ${url}`);
  };
});

function form(fields) {
  const body = new URLSearchParams({
    kind: "artwork",
    id: "artwork-school",
    delivery: "pickup",
    name: "Ann Buyer",
    email: "ann@example.com",
    phone: "0612345678",
    terms: "yes",
    ...fields,
  });
  return new Request("https://www.studiodsgnn.com/api/checkout", {
    method: "POST",
    body,
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });
}

const mutations = () => calls.filter((c) => c.url.pathname.includes("/mutate/")).flatMap((c) => c.body.mutations);

test("checkout creates an order and a Mollie payment with the price from Sanity", async () => {
  const res = await checkout(form({ price: "1" }));
  assert.equal(res.status, 303);
  assert.equal(res.headers.get("location"), "https://www.mollie.com/checkout/x");
  const created = mutations()[0].create;
  assert.match(created._id, /^orders\.[a-f0-9-]{36}$/);
  assert.equal(created.amount, 1200);
  assert.equal(created.status, "open");
  const mollieCall = calls.find((c) => c.url.hostname === "api.mollie.com");
  assert.deepEqual(mollieCall.body.amount, { currency: "EUR", value: "1200.00" });
  assert.equal(mollieCall.headers.Authorization, "Bearer test_key");
  assert.equal(mollieCall.body.webhookUrl, "https://www.studiodsgnn.com/api/mollie-webhook");
  assert.equal(mollieCall.body.redirectUrl, `https://www.studiodsgnn.com/order/?id=${created._id.slice(7)}`);
  assert.equal(mutations()[1].patch.set.paymentId, "tr_abc123");
});

test("delivery adds the shipping cost and needs an address", async () => {
  let res = await checkout(form({ delivery: "delivery" }));
  assert.match(res.headers.get("location"), /\/art\/school\/\?checkout=invalid/);
  res = await checkout(form({ delivery: "delivery", street: "Main 1", postalCode: "1234 AB", city: "Laren" }));
  assert.equal(res.status, 303);
  assert.equal(mutations()[0].create.amount, 1250);
});

test("a sold or price-less work cannot be bought", async () => {
  db.item.status = "sold";
  let res = await checkout(form());
  assert.match(res.headers.get("location"), /checkout=unavailable/);
  db.item.status = "available";
  db.item.price = null;
  res = await checkout(form());
  assert.match(res.headers.get("location"), /checkout=unavailable/);
  assert.equal(mutations().length, 0);
});

test("a work someone is paying for right now is held", async () => {
  db.holds = 1;
  const res = await checkout(form());
  assert.match(res.headers.get("location"), /checkout=reserved/);
});

test("missing terms or bad email is rejected; bots are ignored", async () => {
  assert.match((await checkout(form({ terms: "" }))).headers.get("location"), /checkout=invalid/);
  assert.match((await checkout(form({ email: "nope" }))).headers.get("location"), /checkout=invalid/);
  const bot = await checkout(form({ website: "spam" }));
  assert.equal(bot.headers.get("location"), "https://www.studiodsgnn.com/art/school/");
  assert.equal(mutations().length, 0);
});

test("when Sanity is down the buyer goes back to the page with an error", async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) =>
    new URL(url).hostname === "proj.api.sanity.io" ? new Response("down", { status: 503 }) : realFetch(url, init);
  const req = form();
  req.headers.set("referer", "https://www.studiodsgnn.com/art/school/");
  const res = await checkout(req);
  assert.equal(res.headers.get("location"), "https://www.studiodsgnn.com/art/school/?checkout=error#buy");
});

test("webhook: an unknown payment id is answered with 200", async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) =>
    new URL(url).hostname === "api.mollie.com" ? new Response("{}", { status: 404 }) : realFetch(url, init);
  assert.equal((await hook("tr_unknown1")).status, 200);
  assert.equal(mutations().length, 0);
});

test("bad ids are refused", async () => {
  assert.equal((await checkout(form({ id: "drafts.artwork-school" }))).status, 400);
  assert.equal((await checkout(form({ kind: "order" }))).status, 400);
});

const hook = (id) =>
  webhook(
    new Request("https://www.studiodsgnn.com/api/mollie-webhook", {
      method: "POST",
      body: new URLSearchParams({ id }),
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    }),
  );
const ORDER = "123e4567-e89b-12d3-a456-426614174000";

test("webhook: paid marks the order paid and the work sold (also its draft)", async () => {
  payment = { id: "tr_abc123", status: "paid", paidAt: "2026-12-17T10:00:00Z", metadata: { orderId: ORDER } };
  db.order = { status: "open", itemId: "artwork-school", itemType: "artwork", paymentId: "tr_abc123" };
  db.ids = ["artwork-school", "drafts.artwork-school"];
  const res = await hook("tr_abc123");
  assert.equal(res.status, 200);
  const m = mutations();
  assert.deepEqual(m[0].patch, { id: `orders.${ORDER}`, set: { status: "paid", paidAt: "2026-12-17T10:00:00Z" } });
  assert.deepEqual(m.slice(1).map((x) => x.patch), [
    { id: "artwork-school", set: { status: "sold" } },
    { id: "drafts.artwork-school", set: { status: "sold" } },
  ]);
});

test("webhook: a paid product lowers the stock by one", async () => {
  payment = { id: "tr_abc123", status: "paid", metadata: { orderId: ORDER } };
  db.order = { status: "open", itemId: "product-golden-face", itemType: "product", paymentId: "tr_abc123" };
  db.ids = ["product-golden-face"];
  await hook("tr_abc123");
  assert.deepEqual(mutations()[1].patch, { id: "product-golden-face", dec: { stock: 1 } });
});

test("webhook: cancelled payment only updates the order; paid orders are never undone", async () => {
  payment = { id: "tr_abc123", status: "canceled", metadata: { orderId: ORDER } };
  db.order = { status: "open", itemId: "artwork-school", itemType: "artwork", paymentId: "tr_abc123" };
  await hook("tr_abc123");
  assert.deepEqual(mutations().map((x) => x.patch.set.status), ["canceled"]);
  calls = [];
  db.order.status = "paid";
  await hook("tr_abc123");
  assert.equal(mutations().length, 0);
});

test("webhook: ignores unknown ids and payments that do not match the order", async () => {
  assert.equal((await hook("bogus")).status, 200);
  payment = { id: "tr_other", status: "paid", metadata: { orderId: ORDER } };
  db.order = { status: "open", itemId: "artwork-school", itemType: "artwork", paymentId: "tr_abc123" };
  await hook("tr_other");
  assert.equal(mutations().length, 0);
});

test("order status returns only the status", async () => {
  db.order = { status: "paid" };
  const res = await orderStatusFn(new Request(`https://www.studiodsgnn.com/api/order-status?id=${ORDER}`));
  assert.deepEqual(await res.json(), { status: "paid" });
  const bad = await orderStatusFn(new Request("https://www.studiodsgnn.com/api/order-status?id=x"));
  assert.equal(bad.status, 404);
});

// ---- /api/translate ----
import translate from "../netlify/functions/translate.mjs";

function translateReq(body, token = "member-token-123456789012345") {
  return new Request("https://www.studiodsgnn.com/api/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
}

test("translate: only CMS members, texts go to DeepL free", async () => {
  process.env.DEEPL_API_KEY = "abc:fx";
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    const u = new URL(url);
    calls.push(u.hostname);
    if (u.hostname === "api.sanity.io")
      return new Response("{}", { status: init.headers.Authorization === "Bearer member-token-123456789012345" ? 200 : 401 });
    if (u.hostname === "api-free.deepl.com") {
      const b = JSON.parse(init.body);
      assert.equal(b.target_lang, "EN-GB");
      return new Response(JSON.stringify({ translations: b.text.map((t) => ({ text: `EN:${t}` })) }));
    }
    return realFetch(url, init);
  };
  try {
    const ok = await translate(translateReq({ texts: ["Mooie vaas", '<x i="0">Hallo</x>'] }));
    assert.equal(ok.status, 200);
    assert.deepEqual((await ok.json()).texts, ["EN:Mooie vaas", 'EN:<x i="0">Hallo</x>']);
    const denied = await translate(translateReq({ texts: ["x"] }, "someone-else-token-1234567890"));
    assert.equal(denied.status, 401);
    assert.ok(!calls.slice(2).includes("api-free.deepl.com"));
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.DEEPL_API_KEY;
  }
});

test("invoice: VAT split and lines with delivery", async () => {
  const { renderInvoice, vat } = await import("../netlify/lib/invoice.mjs");
  assert.deepEqual(vat(121, 21), { excl: 100, vat: 21 });
  const { html, subject } = renderInvoice({
    order: { itemTitle: "Vase <b>", amount: 750, itemPrice: 700, shipping: 50, name: "Ann Buyer", email: "a@b.nl", address: "Street 1", paidAt: "2027-01-02T10:00:00Z" },
    studio: { name: "Studio DSGNN", legalName: "Rocking Roses", email: "hello@studiodsgnn.com", street: "Meentweg 37 B", postalCode: "1261 XS", city: "Blaricum", kvk: "1", btw: "NL1" },
    number: "TEST-2027-0001",
    test: true,
  });
  assert.match(html, /Vase &lt;b&gt;/);
  assert.match(html, /Delivery/);
  assert.match(html, /€ 50,00/);
  assert.match(subject, /^\[TEST\]/);
});
