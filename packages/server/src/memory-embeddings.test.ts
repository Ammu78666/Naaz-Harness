import { describe,expect,it,vi,afterEach } from 'vitest';
import { cosineSimilarity,createTextEmbedding,rankEmbeddingMatches } from './memory-embeddings.js';

afterEach(()=>vi.unstubAllGlobals());

describe('semantic memory embeddings',()=>{
  it('computes cosine similarity and safely rejects mismatched dimensions',()=>{
    expect(cosineSimilarity([1,0],[1,0])).toBeCloseTo(1);
    expect(cosineSimilarity([1,0],[0,1])).toBeCloseTo(0);
    expect(cosineSimilarity([1,0],[1,0,0])).toBe(0);
  });

  it('ranks valid persisted embeddings by similarity and ignores corrupt vectors',()=>{
    const records=[
      {id:'close',model:'test',vector:JSON.stringify([1,0,0])},
      {id:'far',model:'test',vector:JSON.stringify([0,1,0])},
      {id:'broken',model:'test',vector:'not-json'}
    ];
    expect(rankEmbeddingMatches([1,0,0],records,10,0.7)).toEqual([{id:'close',score:1}]);
  });

  it('requests an OpenAI-compatible embedding and returns a normalized vector',async()=>{
    const fetchMock=vi.fn().mockResolvedValue(new Response(JSON.stringify({data:[{embedding:[3,4,0,0,0,0,0,0]}]}),{status:200,headers:{'content-type':'application/json'}}));
    vi.stubGlobal('fetch',fetchMock);
    const vector=await createTextEmbedding('project memory',{baseUrl:'http://127.0.0.1:11434/v1/',model:'nomic-embed-text'});
    expect(fetchMock).toHaveBeenCalledWith('http://127.0.0.1:11434/v1/embeddings',expect.objectContaining({method:'POST'}));
    expect(vector[0]).toBeCloseTo(0.6);expect(vector[1]).toBeCloseTo(0.8);
  });

  it('rejects malformed vectors from embedding providers',async()=>{
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(JSON.stringify({data:[{embedding:[0,0,0]}]}),{status:200})));
    await expect(createTextEmbedding('project memory',{baseUrl:'http://127.0.0.1:11434/v1',model:'bad'})).rejects.toThrow('invalid vector');
  });
});
