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
const stopWords = new Set(['i','me','my','we','us','our','that','this','with','from','your','have','will','please','into','about','when','what','where','which','their','there','then','than','also','just','only','some','more','very','been','being','were','them','they','you','the','and','for','are','but','not','prefer','like','give','written','in','of']);
const synonymGroups = [
  ['brief','concise','short'],
  ['answer','answers','response','responses','reply','replies'],
  ['plain','simple'],
  ['application','applications','app','apps'],
];
const synonymMap = new Map(synonymGroups.flatMap(group => group.map(word => [word, group[0]] as const)));
function words(value: string): string[] {
  return (value.toLowerCase().match(/[\\p{L}\\p{N}]{2,}/gu) ?? []).filter(word => !stopWords.has(word)).map(word => synonymMap.get(word) ?? word);
}
function vector(value: string, documentFrequency: Map<string, number>, documentCount: number): Map<string, number> {
  const tokens = words(value);
  const counts = new Map<string, number>();
  for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
  const result = new Map<string, number>();
  for (const [token, count] of counts) {
    const idf = Math.log(1 + documentCount / (1 + (documentFrequency.get(token) ?? 0)));
    result.set(token, (1 + Math.log(count)) * idf);
  }
  return result;
}
function cosine(left: Map<string, number>, right: Map<string, number>): number {
  let dot = 0; let leftNorm = 0; let rightNorm = 0;
  for (const value of left.values()) leftNorm += value * value;
  for (const value of right.values()) rightNorm += value * value;
  for (const [token, value] of left) dot += value * (right.get(token) ?? 0);
  return leftNorm && rightNorm ? dot / Math.sqrt(leftNorm * rightNorm) : 0;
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
/** TF-IDF cosine similarity with a small transparent synonym map; this is not an embedding model. */
export function isSemanticallyDuplicate(candidate: string, existing: string[]): boolean {
  const docs = [candidate, ...existing];
  const documentFrequency = new Map<string, number>();
  for (const doc of docs) for (const token of new Set(words(doc))) documentFrequency.set(token, (documentFrequency.get(token) ?? 0) + 1);
  const left = vector(candidate, documentFrequency, docs.length);
  if (!left.size) return false;
  return existing.some(value => {
    const right = vector(value, documentFrequency, docs.length);
    const similarity = cosine(left, right);
    const leftTerms = new Set(words(candidate));
    const rightTerms = new Set(words(value));
    const overlap = [...leftTerms].filter(term => rightTerms.has(term)).length;
    const containment = overlap / Math.max(1, Math.min(leftTerms.size, rightTerms.size));
    return similarity >= 0.78 || (Math.min(leftTerms.size, rightTerms.size) >= 3 && containment >= 0.88);
  });
}
export function compactMemoryFact(value: string): string { return value.replace(/\s+/g, ' ').trim().slice(0, 500); }
/** Extractive summary: keeps the most informative, non-redundant sentences without inventing facts. */
export function summariseMemoryFacts(facts: string[], maxChars = 4000): string {
  const candidates = facts.flatMap(fact => fact.split(/(?<=[.!?])\s+/).map(sentence => sentence.trim())).filter(sentence => sentence.length >= 12);
  if (!candidates.length) return '';
  const df = new Map<string, number>();
  for (const sentence of candidates) for (const token of new Set(words(sentence))) df.set(token, (df.get(token) ?? 0) + 1);
  const scored = candidates.map((sentence, index) => {
    const tokens = words(sentence);
    const score = tokens.reduce((sum, token) => sum + Math.log(1 + candidates.length / (1 + (df.get(token) ?? 0))), 0) / Math.sqrt(Math.max(1, tokens.length));
    return { sentence, index, score };
  }).sort((a, b) => b.score - a.score || a.index - b.index);
  const selected: string[] = [];
  for (const item of scored) {
    if (selected.some(value => isSemanticallyDuplicate(item.sentence, [value]))) continue;
    if (selected.join(' ').length + item.sentence.length + 2 > maxChars) continue;
    selected.push(item.sentence);
  }
  return selected.join(' ');
}
export const MAX_AUTOMATIC_MEMORIES = 500;
export const MEMORY_COMPACTION_BATCH = 100;
