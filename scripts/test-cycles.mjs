import { spawnSync } from 'node:child_process';

const pnpmCli=process.env.npm_execpath;
const executable=pnpmCli?process.execPath:(process.platform==='win32'?'pnpm.cmd':'pnpm');
const args=pnpmCli?[pnpmCli,'test']:['test'];
for(let cycle=1;cycle<=10;cycle++){
  process.stdout.write('\n========== TEST CYCLE '+cycle+'/10 ==========\n');
  const result=spawnSync(executable,args,{
    stdio:'inherit',
    windowsHide:true,
    timeout:180000,
    ...(!pnpmCli&&process.platform==='win32'?{shell:true}:{})
  });
  if(result.error){
    process.stderr.write('Test cycle '+cycle+' failed: '+result.error.message+'\n');
    process.exit(1);
  }
  if(result.status!==0){
    process.stderr.write('Test cycle '+cycle+' failed with exit code '+String(result.status)+'. Stopping so the failure can be diagnosed.\n');
    process.exit(result.status??1);
  }
  process.stdout.write('Test cycle '+cycle+'/10 passed.\n');
}
process.stdout.write('\nAll 10 test cycles passed.\n');
