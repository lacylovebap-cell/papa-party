// 12.26-FATE.1：首頁「今天聽什麼？」用後台那張抽歌卡片；記錄骰到的歌時，伺服器順便回上次唱的時間。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {startDraw,runDraw,drawCardClass,drawCardInner,noteChips} from '../src/draw-card.js';
import {ROLL_MS} from '../src/dice-cat.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('抽歌卡片：滾的時候不說是哪一首、按鈕之外都收起來；停下來才有歌名、歌手、小標籤；文字都有跳脫',()=>{
 const draw=startDraw({songId:'a',names:['別首<b>'],from:3,random:()=>0});assert.equal(draw.rolling,true);assert.equal(draw.face,1);
 const content={title:'秘密<歌>',by:'歌手&甲',chips:noteChips([['past','7 天前唱過'],['tag','甜<歌']]),note:'💬 碎碎念',actions:'<button>提歌</button>'},rolling=drawCardInner(draw,content);
 assert.match(drawCardClass(draw),/is-rolling/);assert.match(rolling,/骰子滾滾滾/);assert.match(rolling,/別首&lt;b&gt;/);assert.match(rolling,/--dicecat-since:-\d+ms/,'重畫時接著滾');assert.doesNotMatch(rolling,/秘密|歌手|天前唱過|碎碎念/);
 draw.rolling=false;draw.at=Date.now();const done=drawCardInner(draw,content);assert.match(drawCardClass(draw),/is-fresh/);assert.match(done,/秘密&lt;歌&gt;/);assert.match(done,/歌手&amp;甲/);assert.match(done,/<i class="is-past">7 天前唱過<\/i><i class="is-tag">甜&lt;歌<\/i>/);assert.match(done,/碎碎念/);assert.match(done,/is-happy/,'停在阿碧那面會笑');
 draw.at-=5000;assert.equal(drawCardClass(draw),'qd-card','過一下再重畫，不會又跳一次');assert.doesNotMatch(drawCardInner(draw,content),/qd-sparks|is-landed/);
 assert.equal(startDraw({songId:'a',still:true}).rolling,false,'系統關動畫就直接出結果');
});
test('滾完才算數；中途換掉（重抽、換標籤）舊的那次就作廢，不會蓋掉新的畫面',()=>{
 const timers=[],window={setTimeout:(fn,ms)=>timers.push([ms,fn])},draw=startDraw({songId:'a',names:['一','二']}),el={textContent:''};let now=draw,landed=0;
 runDraw(draw,{window,alive:()=>now===draw,name:()=>el,done:()=>landed++});assert.equal(el.textContent,'一');timers.find(t=>t[0]!==ROLL_MS)[1]();assert.equal(el.textContent,'二');
 timers.find(t=>t[0]===ROLL_MS)[1]();assert.equal(landed,1);assert.equal(draw.rolling,false);
 const old=startDraw({songId:'b',names:['三']});now=old;const rest=[];runDraw(old,{window:{setTimeout:(fn,ms)=>rest.push([ms,fn])},alive:()=>now===old,name:()=>el,done:()=>landed++});now=null;for(const [,fn] of rest)fn();assert.equal(landed,1);assert.equal(old.rolling,true);
});
test('首頁和後台用同一張卡；首頁的骰子不再走舊的動畫；唱過幾天由記錄骰歌時順便帶回',()=>{
 const app=read('src/app.js'),queue=read('src/queue-add.js'),fx=read('src/fun-fx.js'),edge=read('supabase/functions/party-api/index.ts');
 for(const source of [app,queue])assert.match(source,/from '\.\/draw-card\.js\?v=/);assert.match(fx,/b\.dataset\.act==='fate'/);
 assert.match(app,/case 'fate':\{if\(fateDraw\?\.rolling\)break;/,'正在滾的時候再按不會重複抽');assert.match(app,/if\(!r\?\.sungAt\)return;draw\.sungAt=r\.sungAt;/);
 assert.match(edge,/typeof r\?\.sungAt==='string'&&Number\.isFinite\(Date\.parse\(r\.sungAt\)\)\?\{sungAt:r\.sungAt\}/);
});
test('資料庫：骰到的歌回上次唱完的時間（只看這位主播、14 天內、真的唱完）；避開清單跟原本一樣',async t=>{
 const db=new PGlite();t.after(()=>db.close());await db.exec('create role anon;create role authenticated;create role service_role;create table papa_v2_entities(kind text,id text,data jsonb,primary key(kind,id));');
 await db.exec(read('supabase/migrations/202612110003_song_draw_avoid.sql'));const call=async(...args)=>(await db.query('select papa_draw_avoid('+args.map((_,i)=>'$'+(i+1)).join(',')+') r',args)).rows[0].r,ago=h=>new Date(Date.now()-h*3600000).toISOString();
 const rows=[['1','papa','a','completed',200],['2','papa','a','completed',180],['3','papa','a','cancelled',5],['4','michelle','a','completed',2],['5','papa','b','completed',20*24],['6','papa','c','waiting',1]];
 for(const [id,room,songId,status,h] of rows)await db.query("insert into papa_v2_entities values('queue',$1,$2)",[id,{streamer_id:room,songId,status,at:ago(h),created_at:ago(h),...(status==='completed'?{completedAt:ago(h)}:{})}]);
 const before=await call('papa');await db.exec(read('supabase/migrations/202612260001_draw_sung_at.sql'));const after=await call('papa');assert.deepEqual({avoid:after.avoid.sort(),block:after.block.sort()},{avoid:before.avoid.sort(),block:before.block.sort()});assert.deepEqual(after.block,['c']);
 const hit=await call('papa','a');assert.equal(hit.recorded,true);assert.ok(Math.abs(Date.now()-Date.parse(hit.sungAt)-180*3600000)<60000,'取最近一次');assert.deepEqual(Object.keys(hit).sort(),['recorded','sungAt'],'只有時間，不帶是誰');
 assert.deepEqual(await call('papa','b'),{recorded:true},'超過 14 天不說');assert.deepEqual(await call('papa','c'),{recorded:true},'還在待播不算唱過');
 await db.exec(read('ops/draw-sung-at-rollback-20261226.sql'));assert.deepEqual(await call('papa','a'),{recorded:true});
});
