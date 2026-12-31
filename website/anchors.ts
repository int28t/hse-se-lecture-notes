// PDF.js and the build index may disagree on spacing and line-end hyphens.
export const compact = (text: string) =>
  text.replace(/[\s\u00ad\u200b-]/gu, "");
export type Anchor = {
  page: number;
  quote: string;
  before: string;
  after: string;
  offset: number;
};
export function locate(anchor: Anchor, pages: Map<number, string>) {
  const needle = compact(anchor.quote);
  if (!needle) return;
  const candidates: { page: number; offset: number; score: number }[] = [];
  for (const [page, text] of pages) {
    for (
      let at = text.indexOf(needle);
      at !== -1;
      at = text.indexOf(needle, at + 1)
    ) {
      const end = at + needle.length;
      let left = 0,
        right = 0;
      while (
        left < anchor.before.length &&
        text[at - left - 1] === anchor.before.at(-1 - left)
      )
        left++;
      while (
        right < anchor.after.length &&
        text[end + right] === anchor.after[right]
      )
        right++;
      candidates.push({ page, offset: at, score: left + right });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const [best, runner] = candidates;
  if (
    !best ||
    (runner && best.score - runner.score < 8) ||
    (needle.length < 8 && best.score < 8)
  )
    return;
  return best;
}
