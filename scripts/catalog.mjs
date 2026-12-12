import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const GENRES = ["american-football", "music-event", "portrait", "fine art"];
export const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const jsonScript = (value) => JSON.stringify(value).replace(/</g, "\\u003c");
const idPattern = /^[a-z0-9_-]{1,80}$/;
const previewPattern = /^\/assets\/previews\/[a-z0-9_.-]+\.(?:jpg|jpeg|png|webp)$/;
const boundedText = (value, max = 1000) => typeof value === "string" && value.length <= max;

export function imageDimensions(buffer) {
  if (buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) && buffer.length >= 24) {
    return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20), type: "png" };
  }
  if (buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") {
    for (let at = 12; at + 8 <= buffer.length;) {
      const kind = buffer.toString("ascii", at, at + 4), length = buffer.readUInt32LE(at + 4), p = at + 8;
      if (p + length > buffer.length) break;
      if (kind === "VP8X" && length >= 10) return { width: buffer.readUIntLE(p + 4, 3) + 1, height: buffer.readUIntLE(p + 7, 3) + 1, type: "webp" };
      if (kind === "VP8 " && length >= 10 && buffer.toString("hex", p + 3, p + 6) === "9d012a") return { width: buffer.readUInt16LE(p + 6) & 16383, height: buffer.readUInt16LE(p + 8) & 16383, type: "webp" };
      if (kind === "VP8L" && length >= 5 && buffer[p] === 47) {
        const bits = buffer.readUInt32LE(p + 1);
        return { width: (bits & 16383) + 1, height: ((bits >>> 14) & 16383) + 1, type: "webp" };
      }
      at = p + length + (length & 1);
    }
  }
  if (buffer[0] === 255 && buffer[1] === 216) {
    for (let at = 2; at + 4 < buffer.length;) {
      if (buffer[at] !== 255) break;
      while (buffer[at] === 255) at++;
      const marker = buffer[at++];
      if (marker === 217 || marker === 218) break;
      if (marker === 1 || (marker >= 208 && marker <= 215)) continue;
      const length = buffer.readUInt16BE(at);
      if (length < 2 || at + length > buffer.length) break;
      if ([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker) && length >= 7) {
        return { width: buffer.readUInt16BE(at + 5), height: buffer.readUInt16BE(at + 3), type: "jpeg" };
      }
      at += length;
    }
  }
  throw new Error("JPEG・PNG・WebP形式の画像を選んでください。");
}

export function validatePreviewBytes(buffer) {
  if (buffer.length > 8_000_000) throw new Error("展示用画像は8MB以下にしてください。");
  const dimensions = imageDimensions(buffer);
  if (!dimensions.width || !dimensions.height || Math.max(dimensions.width, dimensions.height) > 2000) throw new Error("展示用画像は長辺2000px以下にしてください。");
  return dimensions;
}

export function validateCatalog(gallery, collection) {
  if (gallery?.version !== 1 || !Array.isArray(gallery.photos) || gallery.photos.length > 5000) throw new Error("写真台帳の形式が正しくありません。");
  if (collection?.version !== 1 || !Array.isArray(collection.works) || collection.works.length > 500) throw new Error("受賞作台帳の形式が正しくありません。");
  function uniqueIds(items) {
    const ids = new Set();
    for (const item of items) {
      if (!idPattern.test(item?.id) || ids.has(item.id)) throw new Error("作品IDに重複または使用できない文字があります。");
      ids.add(item.id);
      if (!boundedText(item.title, 240) || typeof item.published !== "boolean") throw new Error("作品名と公開設定を確認してください。");
    }
  }
  function image(value) {
    if (!previewPattern.test(value?.url) || value.url.includes("..") || !Number.isInteger(value.width) || !Number.isInteger(value.height) || value.width < 1 || value.height < 1 || Math.max(value.width, value.height) > 2000) throw new Error("画像にはローカルの展示用プレビューを指定してください。");
  }
  uniqueIds(gallery.photos); uniqueIds(collection.works);
  if (collection.series !== undefined && (collection.series?.id !== "after-the-rite" || !boundedText(collection.series.title, 240) || !boundedText(collection.series.description, 5000) || collection.series.status !== "preparing" || !Array.isArray(collection.series.chapters) || collection.series.chapters.length !== 4 || collection.series.chapters.some(v => !boundedText(v, 240) || !v))) throw new Error("連作の章名・準備状況を確認してください。");
  for (const item of gallery.photos) {
    image(item.image);
    if (!Array.isArray(item.genre) || !item.genre.length || item.genre.some((g) => !GENRES.includes(g))) throw new Error("写真のジャンルを選んでください。");
    for (const key of ["caption", "eventDate", "createdAt", "projectId"]) if (!boundedText(item[key] ?? "", key === "caption" ? 5000 : 240)) throw new Error("写真情報が長すぎます。");
  }
  for (const item of collection.works) {
    if (item.priorEditionNote !== undefined && !boundedText(item.priorEditionNote, 1000)) throw new Error("別仕様版の記録は1,000文字以内で入力してください。");
    if (item.relatedEditionIds !== undefined && (!Array.isArray(item.relatedEditionIds) || item.relatedEditionIds.length > 12 || item.relatedEditionIds.some(id => !idPattern.test(id) || id === item.id || !collection.works.some(w => w.id === id)))) throw new Error("同じ写真を含む別エディションの参照先を確認してください。");
    if (!item.title || !boundedText(item.description ?? "", 5000) || !Array.isArray(item.images) || (item.published && item.images.length < 1) || item.images.length > 12) throw new Error("受賞作の作品名・写真を確認してください。");
    item.images.forEach(image);
    if (!Array.isArray(item.awards) || item.awards.length < 1 || item.awards.length > 30) throw new Error("受賞歴を入力してください。");
    for (const award of item.awards) {
      if (![award.name, award.rank, award.category].every((v) => boundedText(v, 300) && (!item.published || v)) || !Number.isInteger(award.year) || award.year < 1900 || award.year > 2200) throw new Error("受賞歴の名称・年・賞・部門を確認してください。");
      if (award.sourceUrl && !validHttps(award.sourceUrl)) throw new Error("確認用URLはhttpsで指定してください。");
      if (award.sourceType !== undefined && !["work", "gallery", "site"].includes(award.sourceType)) throw new Error("公式リンクの種類を確認してください。");
    }
    if (item.sourceUrl && !validHttps(item.sourceUrl)) throw new Error("作品の参照URLが正しくありません。");
    if (item.story !== undefined) {
      if (!item.story || typeof item.story !== "object" || Array.isArray(item.story) || !["headingJa", "statementJa", "statementEn", "backgroundJa", "imageAlt"].every(key => boundedText(item.story[key] ?? "", key === "imageAlt" ? 300 : key === "headingJa" ? 120 : 5000))) throw new Error("作品のステートメント・制作背景・画像説明を確認してください。");
      for (const key of ["sourceUrl", "backgroundSourceUrl"]) if (item.story[key] && !validHttps(item.story[key])) throw new Error("ステートメントの出典はhttpsで指定してください。");
    }
    if (!["inquiry", "prints"].includes(item.sale?.mode)) throw new Error("販売方法はプリント作品を指定してください。");
    if (["prices", "editionLimits", "stripe", "checkoutUrl"].some(k => item.sale[k] !== undefined)) throw new Error("旧サイズ別価格・限定数・Payment Linkは使用できません。全サイズ共有の設定へ移行してください。");
    if (item.sale.prices !== undefined && (!item.sale.prices || typeof item.sale.prices !== "object" || Array.isArray(item.sale.prices) || Object.keys(item.sale.prices).length > 6 || Object.entries(item.sale.prices).some(([id, amount]) => !/^[a-z0-9-]{1,60}$/.test(id) || !Number.isSafeInteger(amount) || amount < 1 || amount > 10_000_000))) throw new Error("作品ごとの税込価格には1〜10,000,000円の整数を入力してください。");
    if (item.sale.editionLimits !== undefined && (!item.sale.editionLimits || typeof item.sale.editionLimits !== "object" || Array.isArray(item.sale.editionLimits) || Object.keys(item.sale.editionLimits).length > 6 || Object.entries(item.sale.editionLimits).some(([id, limit]) => !/^[a-z0-9-]{1,60}$/.test(id) || !Number.isSafeInteger(limit) || limit < 1 || limit > 2000))) throw new Error("作品ごとの限定数には1〜2,000の整数を入力してください。");
    for (const key of ["signed", "certificate"]) if (item.sale[key] !== undefined && typeof item.sale[key] !== "boolean") throw new Error("サイン・作品証明書の設定を確認してください。");
    if (item.sale.checkoutUrl && !validHttps(item.sale.checkoutUrl)) throw new Error("決済リンクはhttpsで指定してください。");
  }
  return { gallery, collection };
}

function validHttps(value) {
  try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password && value.length < 2000; } catch { return false; }
}

export async function readCatalog() {
  const [gallery, collection] = await Promise.all(["gallery", "collection"].map(async (name) => JSON.parse(await fs.readFile(path.join(ROOT, "content", `${name}.json`), "utf8"))));
  return validateCatalog(gallery, collection);
}

export async function validatePreviewFiles(gallery, collection) {
  const images = [...gallery.photos.map((p) => p.image), ...collection.works.flatMap((w) => w.images)];
  const checked = new Map();
  for (const image of images) {
    let dimensions = checked.get(image.url);
    if (!dimensions) {
      dimensions = validatePreviewBytes(await fs.readFile(path.join(ROOT, image.url.slice(1))));
      checked.set(image.url, dimensions);
    }
    if (dimensions.width !== image.width || dimensions.height !== image.height) throw new Error(`画像の寸法が台帳と一致しません: ${image.url}`);
  }
}

export function orderedPhotos(photos, isHome) {
  const items = photos.filter((p) => p.published);
  if (!isHome) return items;
  const selected = [...new Map(GENRES.map((g) => items.find((p) => p.genre.includes(g))).filter(Boolean).map((p) => [p.id,p])).values()];
  const ids = new Set(selected.map((p) => p.id));
  return [...selected, ...items.filter((p) => !ids.has(p.id))];
}
