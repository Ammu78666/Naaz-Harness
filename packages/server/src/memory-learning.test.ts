import {describe,it,expect} from 'vitest';
import {compactMemoryFact,extractDurableMemoryCandidates,isSemanticallyDuplicate,MAX_AUTOMATIC_MEMORIES,MEMORY_COMPACTION_BATCH,summariseMemoryFacts} from './memory-learning.js';
describe('background memory learning',()=>{
  it('extracts explicit durable preferences and rules',()=>{
    expect(extractDurableMemoryCandidates('I prefer concise English responses. The weather is nice today.')).toEqual(['I prefer concise English responses.']);
  });
  it('does not store secret-bearing statements',()=>{
    expect(extractDurableMemoryCandidates('Always use this API key: sk-example-secret-value.')).toEqual([]);
  });
  it('limits extraction and compacts facts',()=>{
    expect(extractDurableMemoryCandidates('Always use short answers. Never invent test results. I prefer English.')).toHaveLength(3);
    expect(compactMemoryFact('  we   use   TypeScript  ')).toBe('we use TypeScript');
    expect(MAX_AUTOMATIC_MEMORIES).toBe(500);
    expect(MEMORY_COMPACTION_BATCH).toBe(100);
  });
  it('detects close duplicates but allows distinct facts',()=>{
    expect(isSemanticallyDuplicate('I prefer concise English responses',['Please give concise English responses'])).toBe(true);
    expect(isSemanticallyDuplicate('We deploy with Docker',['We write documentation in Markdown'])).toBe(false);
  });
  it('uses weighted semantic similarity rather than requiring exact token overlap',()=>{
    expect(isSemanticallyDuplicate('I like brief answers in plain English',['I prefer concise responses written in simple English'])).toBe(true);
    expect(isSemanticallyDuplicate('I prefer Python for scripts',['I prefer TypeScript for web applications'])).toBe(false);
  });
  it('summarises older facts extractively without inventing new statements',()=>{
    const facts=['The project uses TypeScript and pnpm.','Always run tests before merging.','The project uses TypeScript with pnpm.','Never commit API keys.'];
    const summary=summariseMemoryFacts(facts,1000);
    expect(summary).toContain('TypeScript');
    expect(summary).toContain('run tests');
    expect(summary).toContain('API keys');
    expect(summary.length).toBeLessThanOrEqual(1000);
  });
});
