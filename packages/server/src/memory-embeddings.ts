export type EmbeddingConfig = { baseUrl:string; model:string; apiKey?:string; timeoutMs?:number };
export type EmbeddingRecord = { id:string; model:string; vector:string };

export async function createTextEmbedding(text:string,config:EmbeddingConfig):Promise<number[]>{
  if(!text.trim()||text.length>10000)throw new Error('Embedding input must contain 1–10,000 characters.');
  const baseUrl=new URL(config.baseUrl);
  if(!['http:','https:'].includes(baseUrl.protocol)||baseUrl.username||baseUrl.password)throw new Error('Embedding endpoint must be an HTTP(S) URL without embedded credentials.');
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),config.timeoutMs??20000);
  try{
    const endpoint=baseUrl.toString().endsWith('/')?baseUrl.toString().slice(0,-1):baseUrl.toString();
    const response=await fetch(endpoint+'/embeddings',{
      method:'POST',headers:{'content-type':'application/json',...(config.apiKey?{authorization:'Bearer '+config.apiKey}:{})},
      body:JSON.stringify({model:config.model,input:text}),signal:controller.signal
    });
    if(!response.ok)throw new Error('Embedding request failed ('+response.status+'): '+(await response.text()).slice(0,300));
    const payload=await response.json() as {data?:Array<{embedding?:unknown}>};
    const raw=payload.data?.[0]?.embedding;
    if(!Array.isArray(raw)||raw.length<8||raw.length>8192||raw.some(value=>typeof value!=='number'||!Number.isFinite(value)))throw new Error('Embedding provider returned an invalid vector.');
    const values=raw as number[];const norm=Math.sqrt(values.reduce((sum,value)=>sum+value*value,0));
    if(!Number.isFinite(norm)||norm===0)throw new Error('Embedding provider returned a zero-length vector.');
    return values.map(value=>value/norm);
  }finally{clearTimeout(timer);}
}

export function cosineSimilarity(left:number[],right:number[]):number{
  if(left.length!==right.length||left.length===0)return 0;
  let dot=0,leftNorm=0,rightNorm=0;
  for(let index=0;index<left.length;index++){const a=left[index]??0;const b=right[index]??0;dot+=a*b;leftNorm+=a*a;rightNorm+=b*b;}
  return leftNorm&&rightNorm?dot/Math.sqrt(leftNorm*rightNorm):0;
}

export function rankEmbeddingMatches(query:number[],records:EmbeddingRecord[],limit=10,threshold=0.72):Array<{id:string;score:number}>{
  const matches:Array<{id:string;score:number}>=[];
  for(const record of records){
    try{const vector=JSON.parse(record.vector) as unknown;if(!Array.isArray(vector)||vector.some(value=>typeof value!=='number'||!Number.isFinite(value)))continue;
      const score=cosineSimilarity(query,vector as number[]);if(score>=threshold)matches.push({id:record.id,score});
    }catch{/* Ignore malformed persisted vectors and continue ranking valid records. */}
  }
  return matches.sort((a,b)=>b.score-a.score).slice(0,Math.max(1,Math.min(100,limit)));
}
