import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { ROOT } from "./catalog.mjs";
import { validateEdition, editionAmount } from "../functions/_lib/edition-policy.js";
const text = (v, limit = 3000) => typeof v === "string" && v.length <= limit;
export const yen = value => `¥${Number(value).toLocaleString("ja-JP")}`;
export function missingTerms(shop) {
  return [...["paper", "frame", "dispatch", "dimensions", "weight", "damage", "paymentDeadline"].filter(k => !shop.specification?.[k]?.trim()).map(k => `specification.${k}`), ...["name", "shopName", "email", "address", "phone", "returns"].filter(k => !shop.seller?.[k]?.trim()).map(k => `seller.${k}`), ...(shop.shipping?.amount === null ? ["shipping.amount"] : [])];
}
export function validateShop(shop) {
  if (shop?.version !== 2 || !["draft", "live"].includes(shop.status) || shop.currency !== "JPY" || !Array.isArray(shop.variants) || !shop.variants.length || shop.variants.length > 6) throw new Error("エディション設定の形式を確認してください。");
  validateEdition(shop.edition);
  const ids = new Set();
  for (const v of shop.variants) {
    if (!/^[a-z0-9-]{1,60}$/.test(v.id) || ids.has(v.id) || !text(v.label, 100) || !v.label) throw new Error("プリント仕様のID・名称を確認してください。");
    ids.add(v.id);
    for (const k of ["paperWidthMm", "paperHeightMm"]) if (!Number.isSafeInteger(v[k]) || v[k] < 1 || v[k] > 2000) throw new Error("用紙サイズには正の整数を入力してください。");
    if (v.amount !== undefined || v.editionLimit !== undefined) throw new Error("価格と限定数は全サイズ共通のエディション設定で管理します。");
  }
  if (!shop.specification || !["paper", "frame", "dispatch", "dimensions", "weight", "damage", "paymentDeadline"].every(k => text(shop.specification[k]))) throw new Error("制作・配送条件を確認してください。");
  if (!shop.seller || !["name", "shopName", "email", "address", "phone", "returns"].every(k => text(shop.seller[k]))) throw new Error("販売者情報を確認してください。");
  if (!["unconfirmed", "registered", "unregistered"].includes(shop.invoiceStatus)) throw new Error("適格請求書の登録状況を確認してください。");
  if (shop.invoiceStatus === "registered" && !/^T\d{13}$/.test(shop.invoiceNumber || "")) throw new Error("確認済みの登録番号を入力してください。");
  if (shop.shipping?.countries?.length !== 1 || shop.shipping.countries[0] !== "JP" || (shop.shipping.amount !== null && (!Number.isSafeInteger(shop.shipping.amount) || shop.shipping.amount < 0 || shop.shipping.amount > 100_000))) throw new Error("国内送料を確認してください。");
  if (shop.status === "live" && (missingTerms(shop).length || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(shop.seller.email) || !/\d/.test(shop.seller.phone))) throw new Error("受付開始前に、制作仕様・発送時期・送料・販売者情報・返品交換・支払期限を確定してください。");
  return shop;
}
export async function readShop() { return validateShop(JSON.parse(await fs.readFile(path.join(ROOT, "content/shop.json"), "utf8"))); }
export function saleFingerprint(shop, work) {
  return createHash("sha256").update(JSON.stringify({ id: work.id, title: work.title, images: work.images, related: work.relatedEditionIds || [], signed: !!work.sale?.signed, certificate: !!work.sale?.certificate, edition: shop.edition, sizes: shop.variants, specification: shop.specification, shipping: shop.shipping, seller: shop.seller })).digest("hex");
}
export function printOffers(shop, work) {
  if (work.sale?.prices || work.sale?.editionLimits || work.sale?.stripe || work.sale?.checkoutUrl) throw new Error(`${work.title}: 旧サイズ別価格・Payment Linkを削除してください。`);
  return shop.variants.map(v => ({ ...v, amount: editionAmount(shop.edition, 1), editionLimit: shop.edition.limit, printCount: work.images.length, checkoutUrl: "", editionText: `全サイズ合計${shop.edition.limit}部 + AP ${shop.edition.artistProofs}部` }));
}
