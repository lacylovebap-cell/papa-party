// 打包：party-api 同一份規則＋worker.js → dist/worker.mjs（不用裝任何套件）。party-api 每次改版都要重跑一次。
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';import {stripTypeScriptTypes} from 'node:module';import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'room-copy-')),raw=path.join(dir,'bundle.ts');
execFileSync(process.execPath,['build-edge.mjs'],{cwd:root,env:{...process.env,PAPA_EDGE_BUNDLE_OUT:raw},stdio:'ignore'});
const quiet=process.emitWarning;process.emitWarning=()=>{};
let party=stripTypeScriptTypes(fs.readFileSync(raw,'utf8'),{mode:'strip'}).replace(/^import webpush.*$/m,'');process.emitWarning=quiet;
// party-api 還沒放指紋之前（試用期間）就記成 trial，這時 wrangler.jsonc 的 RULES_CHECK 要關著
const rules=/rules:'([a-f0-9]{16})'/.exec(party)?.[1]||'trial';if(/^\s*import /m.test(party))throw Error('打包結果不對');
const worker=fs.readFileSync(path.join(here,'worker.js'),'utf8'),wrap='const PARTY_RULES='+JSON.stringify(rules)+';\nfunction makeParty({fetch,Deno,EdgeRuntime,globalThis,console}){const webpush={setVapidDetails(){},sendNotification(){}};\n'+party+'\n}\n';
if(worker.split('/*PARTY*/').length!==2)throw Error('PARTY anchor');
fs.mkdirSync(path.join(here,'dist'),{recursive:true});fs.writeFileSync(path.join(here,'dist/worker.mjs'),worker.replace('/*PARTY*/',()=>wrap));fs.rmSync(dir,{recursive:true});
console.log('room-copy worker built, rules '+rules);
