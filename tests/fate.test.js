import test from 'node:test';import assert from 'node:assert/strict';
import {fateCategories,drawSong} from '../src/fate.js';
test('draw categories follow catalog and song tag edits without a fixed vocabulary',()=>{
 let songs=[{songId:'a',tags:['古風']},{songId:'b',tags:['甜歌']}];
 assert.deepEqual(fateCategories({tags:['古風','新分類','古風']},songs),['古風','新分類','甜歌']);
 songs=songs.map(s=>({...s,tags:s.tags.map(t=>t==='古風'?'古典':t)}));
 assert.deepEqual(fateCategories({tags:['古典']},songs),['古典','甜歌']);
 assert.equal(drawSong(songs,'tag:古風').song,null);assert.equal(drawSong(songs,'tag:古典').song.songId,'a');
});
test('draw cycle exhausts candidates, avoids immediate repeat and supports a single-song tag',()=>{
 const songs=[{songId:'a',tags:['慢歌']},{songId:'b',tags:['慢歌']},{songId:'c',tags:['快歌']}];
 const a=drawSong(songs,'tag:慢歌',[],null,()=>0),b=drawSong(songs,'tag:慢歌',a.seen,a.song.songId,()=>0);
 assert.equal(a.song.songId,'a');assert.equal(b.song.songId,'b');
 assert.equal(drawSong(songs,'tag:慢歌',b.seen,'b',()=>0).song.songId,'a');
 assert.equal(drawSong(songs,'tag:快歌',['c'],'c',()=>0).song.songId,'c');
});
test('all and fate include untagged songs; absent tags/rooms cannot use stale candidates',()=>{
 const songs=[{songId:'new',tags:[]}];
 for(const category of ['all','fate'])assert.equal(drawSong(songs,category,['old'],'old',()=>0).song.songId,'new');
 assert.equal(drawSong(songs,'tag:舊分類',['old']).song,null);assert.equal(drawSong([],'all').song,null);
 assert.deepEqual(fateCategories({},songs),[]);
});

test('骰子 8 成骰最近沒唱過、沒骰過的歌，2 成才會骰到唱過的',async()=>{
 const {drawSong:d}=await import('../src/fate.js');
 const songs=Array.from({length:20},(_,i)=>({songId:'s'+i,tags:[]}));
 const sung=songs.slice(0,10).map(s=>s.songId);
 let hit=0;for(let k=0;k<2000;k++){const r=d(songs,'all',[],null,Math.random,sung);if(sung.includes(r.song.songId))hit++;}
 assert.ok(hit>250&&hit<550,'約 20% 會抽到唱過的歌：'+hit);
 assert.ok(sung.includes(d(songs,'all',[],null,()=>0.1,sung).song.songId));
 assert.ok(!sung.includes(d(songs,'all',[],null,()=>0.5,sung).song.songId));
});

test('3 天內唱過的完全不骰；全部都唱過才放行',async()=>{
 const {drawSong:d}=await import('../src/fate.js');
 const songs=Array.from({length:10},(_,i)=>({songId:'s'+i,tags:[]})),block=['s0','s1','s2'];
 for(let k=0;k<300;k++){const r=d(songs,'all',[],null,Math.random,block,block);assert.ok(!block.includes(r.song.songId));}
 assert.ok(d(songs.slice(0,2),'all',[],null,Math.random,[],['s0','s1']).song);
});
