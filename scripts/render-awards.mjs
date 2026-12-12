import { esc } from "./catalog.mjs";

const sourceLabels = { work: "公式掲載ページ", gallery: "公式受賞一覧", site: "主催者公式サイト" };
const sourceLabel = (award) => sourceLabels[award.sourceType || "work"];
const sourceUrl = (award) => {
  if (!award.sourceUrl) return "";
  const url = new URL(award.sourceUrl);
  return url.protocol === "https:" && url.hostname !== "janstudio.app" && url.hostname !== "www.janstudio.app" ? award.sourceUrl : "";
};

export function awardSourceLink(award) {
  const url = sourceUrl(award);
  return url ? `<a class="award-source" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(`${award.name} ${award.year} / ${award.category} / ${award.rank} — ${sourceLabel(award)}（新しいタブ）`)}">${sourceLabel(award)}を見る ↗</a>` : "";
}

export function officialPublications(awards) {
  const groups = new Map();
  for (const award of awards) {
    const url = sourceUrl(award);
    if (!url) continue;
    if (!groups.has(url)) groups.set(url, []);
    groups.get(url).push(award);
  }
  if (!groups.size) return "";
  return `<section class="artwork-publications" id="official-publications" aria-labelledby="publications-heading"><h2 id="publications-heading">公式掲載・主催者サイト</h2><ul>${[...groups.entries()].map(([url, items]) => `<li><a href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(`${items[0].name} ${items[0].year} / ${items.map(a => `${a.category} / ${a.rank}`).join("、")} — ${sourceLabel(items[0])}（新しいタブ）`)}"><span>${esc(items[0].name)} ${items[0].year}</span><small>${sourceLabel(items[0])} ↗</small></a><p>${esc(items.map(a => `${a.category} / ${a.rank}`).join("、"))}</p></li>`).join("")}</ul></section>`;
}
