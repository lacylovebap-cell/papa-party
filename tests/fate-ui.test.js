import {newPracticeSongs,newPracticeSongTags} from '../src/new-practice.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {fateCategories,drawSong} from '../src/fate.js';
import {venuePolicySettings} from '../src/venue-policy.js';
import {startDraw,runDraw,drawCardClass,drawCardInner,noteChips} from '../src/draw-card.js';
import {ROLL_MS} from '../src/dice-cat.js';
import {queueAddNotes} from '../src/queue-add.js';
import {appDeps} from './support/app-deps.js';

const app=fs.readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
const rendering=app.slice(app.indexOf('function fateResultHtml()'),app.indexOf('\nfunction recommendSongs('));
const change=app.split(/\r?\n/).find(line=>line.startsWith("document.addEventListener('change'")&&line.includes("'fate-category'"));
const drawStart=app.indexOf("case 'fate':{"),draw=app.slice(drawStart,app.indexOf('\ncase ',drawStart+5));
function ui(){
 const nodes={'#app':{innerHTML:''},'#fate-result':{innerHTML:''},'#fate-category':{value:'all'}};
 let onChange;
 const ctx=vm.createContext({...appDeps,startDraw,runDraw,drawCardClass,drawCardInner,noteChips,queueAddNotes,ROLL_MS,window:{matchMedia:()=>({matches:true})},session:null,songFavorites:null,fateSound:{roll(){}},songArtistLabel:s=>s.artist,playerName:id=>id,song:id=>null,inNativeSpace:()=>false,homeSearchIdle:()=>'',crossRoomsOpen:()=>false,isAdmin:()=>false,homePane:{listen:'',more:''},fateCategories,drawSong,venuePolicySettings,newPracticeSongs,newPracticeSongTags,structuredClone,document:{addEventListener:(type,fn)=>{if(type==='change')onChange=fn;}},$:selector=>nodes[selector]});
 vm.runInContext(`
  var state={settings:{status:'空閒中',tags:['古風','甜歌'],home:{},manual:''},songs:[{songId:'g',title:'古風歌曲',artist:'歌手甲',tags:['古風']},{songId:'s',title:'甜歌歌曲',artist:'歌手乙',tags:['甜歌']}],players:[],queue:[],crowns:[],cards:[],streamers:[],currentStreamer:{display_name:'QA'}},fateCategory='all',fateSeen=[],fateId=null,fateDraw=null,streamerSlug='qa',offset=0;
  function h(x){return String(x??'');}function themeBannerUrl(){return '';}function themeBannerImageStyle(){return '';}function clock(){return '2026-09-28T10:00:00Z';}function me(){return null;}function hostName(){return 'QA';}function hostText(x){return x;}function plays(){return 0;}function recommendSongs(){return [];}function normalizeHome(){return {order:['fate'],visible:{fate:true},imageMode:'none',fieldOrder:[],fields:{}};}function stats(){return {};}function currentAccounting(){return {};}function accountingDay(){return '2026-09-28';}function hour(){return '';}function blank(){return '';}function songRows(){return '';}function photoCarousel(){return '';}function crownsHtml(){return '';}function dayLabel(){return '';}function statsHtml(){return '';}function homeAccounting(){return '';}function crownFor(){return null;}function toast(){return '';}function switchStreamer(){}function card(title,body){return body;}function button(label,action,id=''){return '<button data-act="'+action+'" data-id="'+id+'">'+label+'</button>';}
 `+rendering+'\n'+change+'\nfunction clickDraw(){switch("fate"){'+draw+'}}',ctx);
 return {ctx,nodes,select(value){nodes['#fate-category'].value=value;onChange({target:{id:'fate-category',value}});},run(code){return vm.runInContext(code,ctx);}};
}
test('choosing a draw tag survives a home refresh before clicking draw, and the chosen result survives later refreshes',()=>{
 const u=ui();u.run('renderHome()');u.select('tag:古風');u.run('renderHome()');
 assert.match(u.nodes['#app'].innerHTML,/<option value="tag:古風" selected>/);assert.equal(u.run('fateCategory'),'tag:古風');
 u.run('clickDraw()');assert.equal(u.run('fateId'),'g');assert.match(u.nodes['#fate-result'].innerHTML,/古風歌曲/);
 u.run('state=structuredClone(state);renderHome()');assert.match(u.nodes['#app'].innerHTML,/古風歌曲/);assert.match(u.nodes['#app'].innerHTML,/<option value="tag:古風" selected>/);
});
test('changing tags clears the previous result and the next draw uses only the newly selected tag',()=>{
 const u=ui();u.select('tag:古風');u.run('clickDraw()');u.select('tag:甜歌');
 assert.equal(u.run('fateId'),null);assert.equal(u.run('fateSeen.length'),0);assert.doesNotMatch(u.nodes['#fate-result'].innerHTML,/古風歌曲/);
 u.run('renderHome();clickDraw();renderHome()');assert.equal(u.run('fateId'),'s');assert.match(u.nodes['#app'].innerHTML,/甜歌歌曲/);
});
test('a result whose song no longer has the chosen tag is removed on refreshed catalog data',()=>{
 const u=ui();u.select('tag:古風');u.run('clickDraw();state.songs[0].tags=["甜歌"];renderHome()');assert.doesNotMatch(u.nodes['#app'].innerHTML,/古風歌曲/);assert.match(u.nodes['#app'].innerHTML,/讓命運幫你選一首/);
});

test('a drawn song keeps saved/live confirmation paths while carrying the requested self-provided provenance',()=>{
 const source=app.split(/\r?\n/).find(line=>line.startsWith('function fateResultHtml()'));
 assert.match(source,/button\('🎤 提歌','request',fateId,'tiny','data-kind="saved" data-self="true"'\)/);
 assert.match(source,/button\('🎁 現點','request',fateId,'tiny','data-kind="live" data-self="true"'\)/);
 assert.doesNotMatch(source,/streamerDraw|dispatch\(/);
});

test('legacy undated new-practice flags appear as a draw tag and their results survive refresh without mutating old tags',()=>{
 const u=ui();u.run('state.songs[0].new=true;state.songs[0].tags=[];renderHome()');
 assert.match(u.nodes['#app'].innerHTML,/<option value="tag:新練"/);u.select('tag:新練');u.run('clickDraw();renderHome()');
 assert.equal(u.run('fateId'),'g');assert.match(u.nodes['#app'].innerHTML,/古風歌曲/);assert.deepEqual(JSON.parse(u.run('JSON.stringify(state.songs[0].tags)')),[]);
 u.run('state=structuredClone(state);renderHome()');assert.match(u.nodes['#app'].innerHTML,/古風歌曲/);
 u.run('state.songs[0].new=false;renderHome()');assert.doesNotMatch(u.nodes['#app'].innerHTML,/qd-card/);
});

test('the homepage result shows how long ago the streamer sang the song, its units and its tags',()=>{
 const u=ui();u.run('state.songs[0].creditCost=2;fateId="g"');u.ctx.sungAt=new Date(Date.parse('2026-09-28T10:00:00Z')-7*86400000).toISOString();
 u.run('fateResultHtml();fateDraw.sungAt=sungAt');const html=u.run('fateResultHtml()');
 assert.match(html,/7 天前唱過/);assert.match(html,/占 2 首/);assert.match(html,/<i class="is-tag">古風<\/i>/);assert.match(html,/這命我不要/);
});
