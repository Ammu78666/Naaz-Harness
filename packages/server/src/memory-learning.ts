const durableCues = [
  /\bremember that\b/i, /\bplease remember\b/i, /\balways\b/i, /\bnever\b/i,
  /\bi prefer\b/i, /\bi use\b/i, /\bour project\b/i, /\bthis project\b/i,
  /\bwe use\b/i, /\bthe project uses\b/i, /\bmust not\b/i, /\bdo not\b/i, /\bdon't\b/i
];
const sensitivePatterns = [
  /\b(api[_ -]?key|access[_ -]?token|password|secret|private[_ -]?key|recovery code)\b/i,
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
  /\b(?:\+?\d[\d .()-]{7,}\d)\b/
];
function words(value: string): Set<string> {
  return new Set((value.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? []).filter(word => !['that','this','with','from','your','have','will','please'].includes(word)));
}
export function extractDurableMemoryCandidates(message: string): string[] {
  const sentences = message.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+|\n+/).map(value => value.trim()).filter(Boolean);
  const candidates: string[] = [];
  for (const sentence of sentences) {
    if (sentence.length < 12 || sentence.length > 1600 || !durableCues.some(cue => cue.test(sentence))) continue;
    if (sensitivePatterns.some(pattern => pattern.test(sentence))) continue;
    const compact = sentence.replace(/^(?:please\s+)?remember that\s+/i, '').replace(/\s+/g, ' ').trim().slice(0, 500);
    if (compact.length >= 12 && !candidates.some(item => isSemanticallyDuplicate(compact, [item]))) candidates.push(compact);
    if (candidates.length >= 3) break;
  }
  return candidates;
}
export function isSemanticallyDuplicate(candidate: string, existing: string[]): boolean {
  const left = words(candidate);
  if (!left.size) return false;
  return existing.some(value => {
    const right = words(value);
    if (!right.size) return false;
    let overlap = 0;
    for (const word of left) if (right.has(word)) overlap++;
    const union = new Set([...left, ...right]).size;
    return overlap / union >= 0.72 || (Math.min(left.size, right.size) >= 3 && overlap / Math.min(left.size, right.size) >= 0.9);
  });
}
export function compactMemoryFact(value: string): string { return value.replace(/\s+/g, ' ').trim().slice(0, 500); }
export const MAX_AUTOMATIC_MEMORIES = 500;
