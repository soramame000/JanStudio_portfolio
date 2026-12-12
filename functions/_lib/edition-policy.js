export function validateEdition(policy) {
  if (!Number.isInteger(policy?.limit) || policy.limit < 1 || policy.limit > 200 || !Number.isInteger(policy.artistProofs) || policy.artistProofs < 0 || policy.artistProofs > 20 || !Array.isArray(policy.tiers) || !policy.tiers.length) throw new Error("全サイズ共通の限定数・AP・段階価格を確認してください。");
  let next = 1, previous = 0;
  for (const tier of policy.tiers) {
    if (tier.from !== next || !Number.isInteger(tier.to) || tier.to < tier.from || tier.to > policy.limit || !Number.isSafeInteger(tier.amount) || tier.amount < 1 || tier.amount > 10_000_000 || tier.amount < previous) throw new Error("段階価格は#1から最終部まで、重複や空きなく昇順で指定してください。");
    next = tier.to + 1; previous = tier.amount;
  }
  if (next !== policy.limit + 1) throw new Error("段階価格に最終部までの範囲を指定してください。");
  return policy;
}
export function editionAmount(policy, number) {
  const tier = policy.tiers.find(t => number >= t.from && number <= t.to);
  if (!tier) throw new Error("Edition number out of range");
  return tier.amount;
}
