import test from 'node:test';import assert from 'node:assert/strict';
import {posterTitle,posterConfig,cleanPosterSettings,paginate,posterOrder,posterPalette} from '../src/song-poster.js';
test('poster title carries language and tag filters',()=>{assert.equal(posterTitle('樹兒'),'樹兒 歌單');assert.equal(posterTitle('樹兒',{tags:['古風']}),'樹兒 #古風歌單');assert.equal(posterTitle('樹兒',{language:'台語',tags:['甜蜜']}),'樹兒 台語 #甜蜜歌單');});
test('config falls back to theme colour, theme image and safe page size',()=>{
 const c=posterConfig({theme:{colors:{button:'#123456',background:'#101010'},images:{background:{url:'https://x.supabase.co/storage/v1/object/public/papa-photos/a.webp'}}},songPoster:{perPage:999,bgUrl:'javascript:alert(1)'}});
 assert.equal(c.color,'#123456');assert.equal(c.perPage,100);assert.equal(c.tone,'dark');assert.match(c.bg,/^https:\/\/x\.supabase\.co\//);
 const own=posterConfig({songPoster:{perPage:60,color:'#ABCDEF',tone:'light'}});assert.equal(own.color,'#ABCDEF');assert.equal(own.cols*own.rows,60);assert.equal(own.tone,'light');});
test('clean settings drop invalid values',()=>{assert.deepEqual(cleanPosterSettings({perPage:'120',color:'red',bgUrl:'http://evil',tone:'x'}),{tone:'auto',perPage:120,color:'',bgUrl:''});});
test('order short titles first and paginate',()=>{const s=posterOrder([{title:'長長的歌名'},{title:'愛'},{title:'雨愛'}]);assert.deepEqual(s.map(x=>x.title),['愛','雨愛','長長的歌名']);assert.equal(paginate(new Array(250).fill(0),100).length,3);assert.deepEqual(paginate([],100),[[]]);assert.ok(posterPalette('#000000','dark').dark);});
