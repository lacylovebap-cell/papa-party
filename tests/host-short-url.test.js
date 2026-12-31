// 1.01-SHARE.108 主持看板、活動登記的網址最後少打斜線也要打得開（以前會跳英文錯誤）
// 原因：網站主機遇到「有資料夾、沒斜線」會回轉址，前面的網址小幫手不收轉址就報錯。放一個同名的網頁，主機就直接給那一頁，再帶到有斜線的
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {createPublicRouteWorker} from '../ops/public-route-worker.mjs';
const O='https://paparty.app',env={ASSET_MODE:'route-origin',ROUTE_ORIGIN_CONFIRMED:'true',PUBLISHABLE_KEY:'sb_publishable_test_only_1234'};
// 照網站主機的規則：有檔案給檔案；沒斜線先找同名 .html，再來才是資料夾轉址；有斜線給 index.html
function origin(skip=[]){return async input=>{
 const url=new URL(input.url||input);if(url.origin!==O)return Response.json(null);
 const p='.'+url.pathname,file=f=>!skip.includes(f)&&fs.existsSync(f)&&fs.statSync(f).isFile();
 const ok=f=>new Response(fs.readFileSync(f),{status:200,headers:{'content-type':'text/html; charset=utf-8'}});
 if(p.endsWith('/'))return file(p+'index.html')?ok(p+'index.html'):new Response('404',{status:404});
 if(file(p))return ok(p);if(file(p+'.html'))return ok(p+'.html');
 if(fs.existsSync(p))return new Response(null,{status:301,headers:{location:url.href+'/'}});
 return new Response('404',{status:404});
};}
const get=(path,skip)=>createPublicRouteWorker({fetch:origin(skip)}).fetch(new Request(O+path),env);
test('少打斜線：打得開，而且帶到有斜線的那一頁',async()=>{
 for(const dir of ['SM','sm'])for(const [page,name] of [['host','主持看板'],['event','活動登記']]){
  const bad=await get(`/${dir}/${page}`,[`./${dir}/${page}.html`]);assert.equal(bad.status,503); // 沒有這個檔時就是現在的錯誤
  const r=await get(`/${dir}/${page}?k=1`),html=await r.text();assert.equal(r.status,200);assert.match(html,new RegExp(name));
  const go=/location\.replace\(([^;]+)\);/.exec(html)[1];
  assert.equal(new Function('location','return '+go)({search:'?k=1',hash:'#a'}),`/sm/${page}/?k=1#a`);
  assert.match(html,new RegExp(`http-equiv="refresh" content="0;url=/sm/${page}/"`));
  const full=await get(`/sm/${page}/`);assert.equal(full.status,200);assert.match(await full.text(),new RegExp(page==='host'?'host-page\\.js':'event-page\\.js'));
 }
});
