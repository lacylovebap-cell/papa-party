#!/usr/bin/env node
// party-api 一鍵部署小工具（12.24 起）。照 ops/edge-release/README.md 的固定流程打包，避免手動出錯。
//
//   node ops/deploy-edge.mjs build <版本> "<一句說明>"   打包目前的程式 → ops/edge-release/party-api-<版本>.js，並列出跟上一版差幾行
//   node ops/deploy-edge.mjs verify [<版本或檔案>]        重新打包並比對某個 release 檔（預設最新一個），確認一模一樣
//   node ops/deploy-edge.mjs files <版本>                 commit 並 push 之後執行：產生要部署的三個檔（index.ts、webpush.ts、pinyin.ts）
//
// files 會寫到 ops/edge-deploy/supabase/functions/party-api/，有 Supabase CLI 的話：
//   cd ops/edge-deploy && supabase functions deploy party-api --project-ref zwhcgqwbtummydapuori --no-verify-jwt
// 用 Supabase MCP 部署時，把印出來的 JSON 當 files 傳入（verify_jwt 一定要 false）。
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const releases=path.join(root,'ops','edge-release');
const REPO='lacylovebap-cell/papa-party';
const WEBPUSH_IMPORT="import webpush from 'npm:web-push@3.6.7';";
const WEBPUSH_CONST='const webpush = globalThis.__papaPartyWebpush;\n';
const WEBPUSH_GUARD='if (!webpush)\n  throw Error("web-push loader missing");\n';
const SHIMS={
 'webpush.ts':"import webpush from 'npm:web-push@3.6.7';\nglobalThis.__papaPartyWebpush = webpush;\n",
 'pinyin.ts':"// party-api 部署時跟 webpush.ts 一起放進函式：給小阿碧比對同音字（12.24-ABI.4 起）。\nimport {pinyin} from 'npm:pinyin-pro@3.29.5';\nglobalThis.__papaPinyin=(c:string)=>pinyin(String(c),{toneType:'none'});\n"
};
const fail=msg=>{console.error('✗ '+msg);process.exit(1);};
const run=(cmd,args,opts={})=>execFileSync(cmd,args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe'],...opts});
const releaseFile=v=>path.join(releases,'party-api-'+v+'.js');
const headerCount=text=>{let n=0;for(const line of text.split('\n')){if(line.startsWith('// PA Party'))n++;else break;}return n;};
const body=text=>text.split('\n').slice(headerCount(text)).join('\n');
const headers=text=>text.split('\n').slice(0,headerCount(text));

function latestRelease(){
 const files=fs.readdirSync(releases).filter(f=>/^party-api-.+\.js$/.test(f)).map(f=>({f,t:fs.statSync(path.join(releases,f)).mtimeMs}));
 // 以 git 最後一次 commit 時間為準；沒 commit 的才看檔案時間。
 for(const x of files){try{const t=Number(run('git',['log','-1','--format=%ct','--',path.join('ops','edge-release',x.f)]).trim());if(t)x.t=t*1000;}catch{}}
 files.sort((a,b)=>b.t-a.t);
 return files[0]?path.join(releases,files[0].f):null;
}

// 打包目前的程式碼，回傳 release 本體（不含開頭的說明行）。
function bundle(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'papa-edge-'));
 const raw=path.join(dir,'bundle.ts'),input=path.join(dir,'input.ts'),out=path.join(dir,'out.js');
 run(process.execPath,['build-edge.mjs'],{env:{...process.env,PAPA_EDGE_BUNDLE_OUT:raw}});
 const src=fs.readFileSync(raw,'utf8');
 if(!src.includes(WEBPUSH_IMPORT))fail('打包結果找不到 web-push 那一行，流程可能變了，請先看 ops/edge-release/README.md');
 fs.writeFileSync(input,src.replace(WEBPUSH_IMPORT,WEBPUSH_CONST.trimEnd()));
 const bun=['bun',path.join(os.homedir(),'.bun','bin','bun')].find(b=>{try{execFileSync(b,['--version'],{stdio:'ignore'});return true;}catch{return false;}});
 if(!bun)fail('找不到 bun（用來去掉 TypeScript 型別）。安裝：npm i -g bun');
 run(bun,['build','--no-bundle',input,'--outfile',out]);
 let js=fs.readFileSync(out,'utf8');
 if(!js.includes(WEBPUSH_CONST))fail('bun 輸出找不到 web-push 那一行');
 js=js.replace(WEBPUSH_CONST,WEBPUSH_CONST+WEBPUSH_GUARD);
 fs.rmSync(dir,{recursive:true,force:true});
 return js;
}
function changedLines(a,b){
 // 只算數量，不需要真正的 diff：用行的多重集合差。
 const count=new Map();for(const l of a.split('\n'))count.set(l,(count.get(l)||0)+1);
 let added=0;for(const l of b.split('\n')){const n=count.get(l)||0;if(n)count.set(l,n-1);else added++;}
 let removed=0;for(const n of count.values())removed+=n;
 return {added,removed};
}

const [cmd,arg,note]=process.argv.slice(2);
if(cmd==='build'){
 if(!arg||!/^[0-9]{2}\.[0-9]{2}-[A-Z0-9]+\.[0-9]+$/.test(arg))fail('版本格式像 12.24-ABI.5');
 if(!note)fail('請給一句說明，例如："ABI.4 加上小阿碧簡單問答"');
 const target=releaseFile(arg);if(fs.existsSync(target))fail(path.basename(target)+' 已經存在，換一個版本號');
 const prev=latestRelease(),prevText=prev?fs.readFileSync(prev,'utf8'):'';
 const js=bundle();
 const text=['// PA Party '+arg+': '+note.replace(/\n/g,' '),...headers(prevText),''].join('\n').replace(/\n$/,'\n')+js;
 fs.writeFileSync(target,text);
 const d=changedLines(body(prevText),js);
 console.log('✓ 寫好 '+path.relative(root,target));
 if(prev)console.log('  跟上一版 '+path.basename(prev)+' 比：新增 '+d.added+' 行、拿掉 '+d.removed+' 行');
 console.log('  下一步：commit、push，再跑 node ops/deploy-edge.mjs files '+arg);
}else if(cmd==='verify'){
 const file=arg?(fs.existsSync(arg)?path.resolve(arg):releaseFile(arg)):latestRelease();
 if(!file||!fs.existsSync(file))fail('找不到 release 檔');
 const want=body(fs.readFileSync(file,'utf8')),got=bundle(),d=changedLines(want,got);
 if(want===got)console.log('✓ 目前的程式打包出來跟 '+path.basename(file)+' 一模一樣');
 else{console.log('✗ 跟 '+path.basename(file)+' 不一樣：新增 '+d.added+' 行、拿掉 '+d.removed+' 行');process.exit(2);}
}else if(cmd==='files'){
 if(!arg)fail('請給版本，例如 12.24-ABI.5');
 const rel=path.join('ops','edge-release','party-api-'+arg+'.js');
 const head=run('git',['rev-parse','HEAD']).trim();
 try{run('git',['cat-file','-e',head+':'+rel]);}catch{fail(rel+' 還沒 commit');}
 run('git',['fetch','-q','origin','main']);
 try{run('git',['merge-base','--is-ancestor',head,'origin/main']);}catch{fail('HEAD 還沒 push 到 main，Supabase 抓不到這個 commit');}
 const files={
  'index.ts':"import './webpush.ts';\nimport './pinyin.ts';\nimport 'https://raw.githubusercontent.com/"+REPO+'/'+head+'/'+rel.split(path.sep).join('/')+"';\n",
  ...SHIMS
 };
 const out=path.join(root,'ops','edge-deploy','supabase','functions','party-api');
 fs.mkdirSync(out,{recursive:true});
 for(const [name,content] of Object.entries(files))fs.writeFileSync(path.join(out,name),content);
 console.log('✓ 部署檔寫在 '+path.relative(root,out)+'（commit '+head.slice(0,7)+'）');
 console.log('  CLI：cd ops/edge-deploy && supabase functions deploy party-api --project-ref zwhcgqwbtummydapuori --no-verify-jwt');
 console.log('  MCP：deploy_edge_function name=party-api entrypoint_path=index.ts verify_jwt=false files=');
 console.log(JSON.stringify(Object.entries(files).map(([name,content])=>({name,content}))));
}else{
 console.log('用法：\n  node ops/deploy-edge.mjs build <版本> "<說明>"\n  node ops/deploy-edge.mjs verify [<版本或檔案>]\n  node ops/deploy-edge.mjs files <版本>');
 process.exit(cmd?1:0);
}
