import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptsDir=path.dirname(fileURLToPath(import.meta.url));
const desktopRoot=path.resolve(scriptsDir,'..');
await fs.mkdir(path.join(desktopRoot,'dist'),{recursive:true});
await fs.copyFile(path.join(desktopRoot,'src','preload.cjs'),path.join(desktopRoot,'dist','preload.cjs'));

const platform=process.platform;
const target=platform==='win32'?['--win','nsis']:platform==='darwin'?['--mac','dmg','zip']:platform==='linux'?['--linux','AppImage']:undefined;
if(!target){process.stderr.write('Naaz desktop packaging is supported on Windows, macOS and Linux.\\n');process.exit(2);}
const executable=process.platform==='win32'?'pnpm.cmd':'pnpm';
// Manual runs build downloadable artifacts only. Release workflows upload updater files to the pre-created draft GitHub Release, then publish it after all platforms succeed.
const publish=process.env.GITHUB_EVENT_NAME==='release'||process.env.GITHUB_REF_TYPE==='tag'||process.env.NAAZ_PUBLISH_RELEASE==='1'?'always':'never';
const result=spawnSync(executable,['exec','electron-builder',...target,'--publish',publish],{stdio:'inherit',shell:process.platform==='win32',windowsHide:true});
if(result.error)throw result.error;
process.exit(result.status??1);
