import {describe,it,expect} from 'vitest';
import {compactMemoryFact,extractDurableMemoryCandidates,isSemanticallyDuplicate,MAX_AUTOMATIC_MEMORIES} from './memory-learning.js';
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
  });
  it('detects close duplicates but allows distinct facts',()=>{
    expect(isSemanticallyDuplicate('I prefer concise English responses',['Please give concise English responses'])).toBe(true);
    expect(isSemanticallyDuplicate('We deploy with Docker',['We write documentation in Markdown'])).toBe(false);
  });
});
