import { spawnSync } from 'node:child_process';

const executable=process.platform==='win32'?'pnpm.cmd':'pnpm';
for(let cycle=1;cycle<=10;cycle++){
  process.stdout.write('\n========== TEST CYCLE '+cycle+'/10 ==========\n');
  const result=spawnSync(executable,['test'],{stdio:'inherit',shell:process.platform==='win32',windowsHide:true});
  if(result.error)throw result.error;
  if(result.status!==0){
    process.stderr.write('Test cycle '+cycle+' failed with exit code '+String(result.status)+'. Stopping so the failure can be diagnosed.\n');
    process.exit(result.status??1);
  }
}
process.stdout.write('\nAll 10 test cycles passed.\n');
