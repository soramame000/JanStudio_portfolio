import { createHash } from "node:crypto";
import { esc } from "./catalog.mjs";

export const SITE_ORIGIN = "https://janstudio.app";
export const ARTIST_ID = `${SITE_ORIGIN}/about#itsuki-serikawa`;
export const ORGANIZATION_ID = `${SITE_ORIGIN}/#organization`;
export const WEBSITE_ID = `${SITE_ORIGIN}/#website`;

const hasType = (node, type) => [].concat(node?.["@type"] || []).includes(type);
const absoluteUrl = value => new URL(value || "/", SITE_ORIGIN).href;
const artistNames = ["Itsuki Serikawa", "糴川 樹", "糴川樹"];
const isArtist = node => hasType(node, "Person") && (node["@id"] === ARTIST_ID || node.url === `${SITE_ORIGIN}/about` || artistNames.includes(node.name));
const isStudio = node => hasType(node, "Organization") && (node["@id"] === ORGANIZATION_ID || node.name === "JAN STUDIO");
const isWebsite = node => hasType(node, "WebSite") && (node["@id"] === WEBSITE_ID || node.name === "JAN STUDIO");
const pageTypes = ["WebPage", "ProfilePage", "CollectionPage", "AboutPage", "ContactPage", "ItemPage"];

function imageData(image, caption) {
  const contentUrl = absoluteUrl(typeof image === "string" ? image : image.url || image.contentUrl);
  return {
    "@type": "ImageObject", "@id": `${contentUrl}#image`, contentUrl, url: contentUrl,
    ...(image.width ? { width: image.width } : {}), ...(image.height ? { height: image.height } : {}),
    caption, creator: { "@id": ARTIST_ID, "@type": "Person", name: "Itsuki Serikawa" },
    creditText: "Itsuki Serikawa / JAN STUDIO", copyrightNotice: "© Itsuki Serikawa"
  };
}

// Reuse one identity graph across the visible site and runtime artwork schema.
// No private receipt or checkout information is accepted into this graph.
export function siteStructuredData({ title, description, url, image, structured = {}, privatePage = false }) {
  if (privatePage) return {};
  const canonical = absoluteUrl(url);
  const incoming = structuredClone(structured);
  const originalNodes = Array.isArray(incoming) ? incoming : incoming["@graph"] || (incoming["@type"] ? [incoming] : []);
  const person = { "@type": "Person", "@id": ARTIST_ID, name: "Itsuki Serikawa", alternateName: ["糴川 樹", "糴川樹", "せりかわ いつき"], jobTitle: "写真作家", url: `${SITE_ORIGIN}/about`, image: `${SITE_ORIGIN}/assets/img/profile.webp`, affiliation: { "@id": ORGANIZATION_ID } };
  const organization = { "@type": "Organization", "@id": ORGANIZATION_ID, name: "JAN STUDIO", url: `${SITE_ORIGIN}/`, founder: { "@id": ARTIST_ID } };
  const website = { "@type": "WebSite", "@id": WEBSITE_ID, name: "JAN STUDIO", url: `${SITE_ORIGIN}/`, inLanguage: "ja", publisher: { "@id": ORGANIZATION_ID } };
  const normalize = (value, topLevel = false) => {
    if (Array.isArray(value)) return value.map(item => normalize(item));
    if (!value || typeof value !== "object") return value;
    const node = Object.fromEntries(Object.entries(value).filter(([key]) => key !== "@context").map(([key, child]) => [key, normalize(child)]));
    if (isArtist(node)) {
      const aliases = [...new Set([...artistNames, ...[].concat(person.alternateName || []), ...[].concat(node.alternateName || []), node.name].filter(Boolean))].filter(name => name !== "Itsuki Serikawa");
      Object.assign(person, node, { "@id": ARTIST_ID, name: "Itsuki Serikawa", alternateName: aliases, affiliation: { "@id": ORGANIZATION_ID } });
      return topLevel ? person : { "@id": ARTIST_ID };
    }
    if (isStudio(node)) {
      Object.assign(organization, node, { "@id": ORGANIZATION_ID, founder: { "@id": ARTIST_ID } });
      return topLevel ? organization : { "@id": ORGANIZATION_ID };
    }
    if (isWebsite(node)) {
      Object.assign(website, node, { "@id": WEBSITE_ID, publisher: { "@id": ORGANIZATION_ID } });
      return topLevel ? website : { "@id": WEBSITE_ID };
    }
    return node;
  };
  const nodes = originalNodes.map(node => normalize(node, true)).filter(node => ![ARTIST_ID, ORGANIZATION_ID, WEBSITE_ID].includes(node["@id"]));
  let currentPage = nodes.find(node => pageTypes.some(type => hasType(node, type)) && (!node.url || absoluteUrl(node.url) === canonical));
  if (!currentPage) {
    currentPage = { "@type": "WebPage", "@id": canonical, url: canonical, name: title, description, inLanguage: "ja" };
    nodes.unshift(currentPage);
  }
  currentPage["@id"] ||= canonical;
  currentPage.url ||= canonical;
  currentPage.name ||= title;
  currentPage.description ||= description;
  currentPage.inLanguage ||= "ja";
  currentPage.isPartOf = { "@id": WEBSITE_ID };
  currentPage.publisher = { "@id": ORGANIZATION_ID };
  currentPage.about ||= { "@id": ARTIST_ID };
  if (image) {
    const imageUrl = absoluteUrl(typeof image === "string" ? image : image.url || image.contentUrl);
    let existingImage;
    const findImage = value => {
      if (Array.isArray(value)) { for (const item of value) findImage(item); return; }
      if (!value || typeof value !== "object") return;
      if (hasType(value, "ImageObject") && (value.contentUrl === imageUrl || value.url === imageUrl)) existingImage ||= value;
      for (const child of Object.values(value)) findImage(child);
    };
    findImage(nodes);
    const primaryImage = existingImage || imageData(image, image.caption || image.alt || title);
    primaryImage["@id"] ||= `${imageUrl}#image`;
    currentPage.primaryImageOfPage = { "@id": primaryImage["@id"] };
    if (!nodes.some(node => node["@id"] === primaryImage["@id"])) nodes.push(primaryImage);
  }
  const unique = new Map();
  for (const node of [website, organization, person, ...nodes]) {
    const key = node["@id"] || node;
    unique.set(key, unique.has(key) ? { ...unique.get(key), ...node } : node);
  }
  return { "@context": "https://schema.org", "@graph": [...unique.values()] };
}

// Unknown historic dates stay absent. An unchanged rebuild keeps its original date.
export function updatePageMetadata(pages, previous = {}, now = new Date().toISOString()) {
  const date = new Date(now).toISOString();
  return Object.fromEntries(pages.map(({ url, html }) => {
    const hash = createHash("sha256").update(html.replace(/<meta\s+name=["']google-site-verification["'][^>]*>\s*/gi, "")).digest("hex");
    const old = previous[url];
    const lastmod = old?.hash === hash ? old.lastmod : (old || Object.keys(previous).length) ? date : undefined;
    return [url, { hash, ...(lastmod ? { lastmod } : {}) }];
  }));
}

export function sitemapXml(pages) {
  const entries = pages.map(({ url, lastmod, images = [], alternates = [] }) => {
    // Only the build's published preview allowlist is eligible for image discovery.
    const previews = [...new Set(images.map(image => typeof image === "string" ? image : image.url).filter(value => typeof value === "string" && /^\/assets\/previews\/[\w.-]+\.(?:jpe?g|png|webp|avif)$/i.test(value)))];
    return `  <url><loc>${SITE_ORIGIN}${esc(url)}</loc>${lastmod && Number.isFinite(Date.parse(lastmod)) ? `<lastmod>${esc(lastmod)}</lastmod>` : ""}${alternates.length > 1 ? alternates.map(item => `<xhtml:link rel="alternate" hreflang="${esc(item.lang)}" href="${SITE_ORIGIN}${esc(item.url)}"/>`).join("") : ""}${previews.map(image => `<image:image><image:loc>${SITE_ORIGIN}${esc(image)}</image:loc></image:image>`).join("")}</url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join("\n")}\n</urlset>\n`;
}

export function artworkSeo(work, shop) {
  const signed = work.sale?.signed && work.sale?.certificate;
  const title = `${work.title}｜国際写真賞受賞・${signed ? "サイン付き限定" : "額装"}プリント`;
  const print = `紙・額装版の限定エディション。価格・限定数は個別にご相談ください。${shop.status === "draft" ? "制作仕様を準備中。" : "制作仕様と受賞歴をご覧いただけます。"}`;
  return { title, description: `${work.description} 写真作家・糴川樹（Itsuki Serikawa）の国際写真賞受賞作品。${print}${signed ? "サイン・作品証明書（COA）付き。" : ""}作品の背景・受賞歴・販売準備状況をご案内します。` };
}

export function artworkStructuredData(work, shop) {
  const url = `${SITE_ORIGIN}/works/${work.id}`;
  const seo = artworkSeo(work, shop);
  const structured = { "@context": "https://schema.org", "@graph": [
    { "@type": "WebPage", "@id": url, url, name: artworkSeo(work, shop).title, description: artworkSeo(work, shop).description, inLanguage: "ja", mainEntity: { "@id": `${url}#artwork` }, breadcrumb: { "@id": `${url}#breadcrumb` } },
    { "@type": "VisualArtwork", "@id": `${url}#artwork`, name: work.title, description: work.description, url,
      image: work.images.map((image, index) => imageData(image, `${work.story?.imageAlt || work.description || work.title}${work.images.length > 1 ? `（${index + 1}/${work.images.length}）` : ""}`)),
      artform: "Photograph", creator: { "@id": ARTIST_ID },
      award: work.awards.map(a => `${a.name} ${a.year} — ${a.category} / ${a.rank}`),
      sameAs: [...new Set(work.awards.filter(a => (!a.sourceType || a.sourceType === "work") && a.sourceUrl).map(a => a.sourceUrl))] },
    { "@type": "BreadcrumbList", "@id": `${url}#breadcrumb`, itemListElement: [
      { "@type": "ListItem", position: 1, name: "JAN STUDIO", item: `${SITE_ORIGIN}/` },
      { "@type": "ListItem", position: 2, name: "Editions", item: `${SITE_ORIGIN}/works` },
      { "@type": "ListItem", position: 3, name: work.title, item: url }
    ] }
  ] };
  return siteStructuredData({ title: seo.title, description: seo.description, url, image: work.images[0], structured });
}
