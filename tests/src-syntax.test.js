// 任何 src/*.js 語法錯誤都會讓整站卡在「歌本準備中」，這裡逐檔做語法檢查（2026-11-30 事故）。
import test from 'node:test';import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';import {execFileSync} from 'node:child_process';
const dir=new URL('../src/',import.meta.url);
test('src 內所有 .js 都能通過 node --check',()=>{
 const bad=[];for(const f of readdirSync(dir).filter(f=>f.endsWith('.js'))){try{execFileSync(process.execPath,['--check',new URL(f,dir).pathname],{stdio:'pipe'});}catch(e){bad.push(f+': '+String(e.stderr).split('\n').find(l=>/Error/.test(l)));}}
 assert.deepEqual(bad,[]);
});
