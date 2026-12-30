import { spawn } from 'node:child_process';
import { access, mkdir, stat, writeFile } from 'node:fs/promises';
import { delimiter, dirname, resolve, sep } from 'node:path';
import { randomUUID } from 'node:crypto';
import { check, ensureChrome, render, snapshot } from 'givemotion';

export type GivemotionAnimeOptions = { script:string; compositionHtml:string; outputDir:string; projectRoot:string; durationSeconds?:number; width?:number; height?:number; fps?:number };
export type GivemotionAnimeResult = { status:'rendered'; engine:'givemotion'; outputPath:string; sourcePath:string; snapshotPath:string; durationSeconds:number; width:number; height:number; fps:number; codec:'h264'; audio:'present'|'not-present'; scenes:number; fileSizeBytes:number; renderSeconds:number; verified:true };

export function prepareAnimeComposition(html:string,durationSeconds:number,width=1280,height=720,fps=24):string {
  if(html.length<100||html.length>500_000)throw new Error('Composition HTML must be between 100 bytes and 500 KB.');
  if(!/^\s*<!doctype\s+html\b/i.test(html)||!/<html\b/i.test(html)||!/<body\b/i.test(html))throw new Error('Provide a complete HTML document with doctype, html and body elements.');
  const forbidden:Array<[RegExp,string]>=[
    [/https?:\/\//i,'Remote network URLs are not allowed in local video compositions.'],
    [/\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|importScripts)\s*\(/i,'Network APIs are not allowed in local video compositions.'],
    [/\bimport\s*\(/i,'Dynamic module imports are not allowed in local video compositions.'],
    [/<\s*(?:iframe|object|embed|form)\b/i,'Embedded frames, objects, embeds and forms are not allowed.'],
    [/\b(?:eval|Function)\s*\(/i,'Dynamic code evaluation is not allowed in video compositions.'],
    [/navigator\.serviceWorker|document\.cookie|localStorage|sessionStorage/i,'Browser storage and service workers are not allowed in video compositions.']
  ];
  for(const [pattern,message] of forbidden)if(pattern.test(html))throw new Error(message);
  const match=/<html\b[^>]*>/i.exec(html);
  if(!match)throw new Error('The composition is missing its html element.');
  const duration=Math.max(5,Math.min(600,Math.round(durationSeconds)));
  let tag=match[0];
  for(const [name,value] of [['data-duration',duration],['data-width',width],['data-height',height],['data-fps',fps]] as const){
    const pattern=new RegExp('\\s'+name+'=(["\'])[^"\']*\\1','i');
    tag=tag.replace(pattern,'');
    tag=tag.replace(/>$/,' '+name+'="'+value+'">');
  }
  return html.slice(0,match.index)+tag+html.slice(match.index+match[0].length);
}

function run(command:string,args:string[]):Promise<string>{
  return new Promise((resolvePromise,reject)=>{
    const child=spawn(command,args,{stdio:['ignore','pipe','pipe'],windowsHide:true});let stdout='',stderr='';
    child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8');
    child.stdout.on('data',chunk=>{stdout=(stdout+chunk).slice(-12000);});
    child.stderr.on('data',chunk=>{stderr=(stderr+chunk).slice(-12000);});
    child.once('error',error=>reject(new Error(command+' could not start: '+error.message)));
    child.once('close',code=>code===0?resolvePromise(stdout):reject(new Error(command+' exited with code '+code+': '+stderr.slice(-4000))));
  });
}
async function prepareFfmpegPath():Promise<void>{
  const custom=process.env.NAAZ_FFMPEG_PATH?.trim();
  if(custom)process.env.PATH=dirname(resolve(custom))+delimiter+(process.env.PATH??'');
  await run(process.env.NAAZ_FFMPEG_PATH?.trim()||'ffmpeg',['-version']);
  await run(process.env.NAAZ_FFPROBE_PATH?.trim()||'ffprobe',['-version']);
}
async function verifyMp4(filePath:string,width:number,height:number,durationExpected:number){
  const raw=await run(process.env.NAAZ_FFPROBE_PATH?.trim()||'ffprobe',['-v','error','-show_entries','format=duration:stream=codec_type,codec_name,width,height,r_frame_rate','-of','json',filePath]);
  const data=JSON.parse(raw) as {format?:{duration?:string};streams?:Array<{codec_type?:string;codec_name?:string;width?:number;height?:number;r_frame_rate?:string}>};
  const video=data.streams?.find(stream=>stream.codec_type==='video');const audio=data.streams?.find(stream=>stream.codec_type==='audio');const duration=Number(data.format?.duration);
  if(!video||video.codec_name!=='h264'||video.width!==width||video.height!==height||!Number.isFinite(duration)||Math.abs(duration-durationExpected)>1)throw new Error('Givemotion export failed verification: expected an H.264 MP4 with the requested dimensions and duration.');
  return {duration,audio:Boolean(audio)};
}
export async function renderAnimeVideo(options:GivemotionAnimeOptions):Promise<GivemotionAnimeResult>{
  const script=options.script.trim();if(script.length<20)throw new Error('Provide the original script (at least 20 characters).');
  const duration=Math.max(5,Math.min(600,Math.round(options.durationSeconds??150)));const width=options.width??1280;const height=options.height??720;const fps=options.fps??24;
  if(![1280,1920].includes(width)||![720,1080].includes(height)||(fps!==24&&fps!==30))throw new Error('Unsupported output settings. Use 720p or 1080p at 24 or 30 FPS.');
  const projectRoot=resolve(options.projectRoot);const outputDir=resolve(options.outputDir);
  if(outputDir!==projectRoot&&!outputDir.startsWith(projectRoot+sep))throw new Error('Video output must stay inside the current project.');
  const composition=prepareAnimeComposition(options.compositionHtml,duration,width,height,fps);
  await prepareFfmpegPath();await ensureChrome({install:true});
  const id=randomUUID().replace(/-/g,'').slice(0,8);const sourceDir=resolve(outputDir,'..','..','source');const previewDir=resolve(outputDir,'..','previews');
  await mkdir(sourceDir,{recursive:true});await mkdir(previewDir,{recursive:true});await mkdir(outputDir,{recursive:true});
  const sourcePath=resolve(sourceDir,'anime-'+id+'.html');const outputPath=resolve(outputDir,'anime-'+id+'.mp4');await writeFile(sourcePath,composition,'utf8');
  const startedAt=Date.now();const audit=await check(sourcePath,{workers:1});
  if(!audit.ok){const issues=audit.issues.filter(issue=>issue.severity==='error').slice(0,12).map(issue=>issue.code+': '+issue.message).join('; ');throw new Error('Givemotion composition checks failed: '+issues);}
  const preview=await snapshot(sourcePath,{output:previewDir,max:16,transitions:true,cols:4});
  if(preview.errors.length)throw new Error('Givemotion could not create a clean storyboard snapshot: '+preview.errors.map(error=>error.message).join('; '));
  const rendered=await render(sourcePath,{output:outputPath,codec:'h264',quality:'standard',fps,width,height,workers:1});
  if(!('bytes' in rendered))throw new Error('Givemotion returned an unexpected non-video render result.');
  await access(outputPath);const info=await verifyMp4(outputPath,width,height,duration);const file=await stat(outputPath);
  if(!file.isFile()||file.size<1024)throw new Error('Rendered MP4 is missing or too small.');
  return {status:'rendered',engine:'givemotion',outputPath,sourcePath,snapshotPath:preview.sheet,durationSeconds:info.duration,width,height,fps,codec:'h264',audio:info.audio?'present':'not-present',scenes:audit.info.clips,fileSizeBytes:file.size,renderSeconds:(Date.now()-startedAt)/1000,verified:true};
}
