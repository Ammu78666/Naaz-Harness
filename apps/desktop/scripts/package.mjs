import { spawnSync } from 'node:child_process';

const platform=process.platform;
const target=platform==='win32'?['--win','nsis']:platform==='darwin'?['--mac','dmg']:platform==='linux'?['--linux','AppImage']:undefined;
if(!target){process.stderr.write('Naaz desktop packaging is supported on Windows, macOS and Linux.\\n');process.exit(2);}
const executable=process.platform==='win32'?'pnpm.cmd':'pnpm';
const publish=['release','workflow_dispatch'].includes(process.env.GITHUB_EVENT_NAME)?'always':'never';
const result=spawnSync(executable,['exec','electron-builder',...target,'--publish',publish],{stdio:'inherit',shell:process.platform==='win32',windowsHide:true});
if(result.error)throw result.error;
process.exit(result.status??1);
