// 測試共用：只抽出 app.js 部分函式來測的 UI 測試，常會用到後來新增的小工具函式。
// 把這包展開在 vm context 最前面（`{...appDeps, ...測試自己的替身}`），測試自己給的值仍然優先。
import fs from 'node:fs';
import {songSelection} from '../../src/core.js';
import {installImeSubmitGuard} from '../../src/search-ime.js';
import {posterConfig,cleanPosterSettings,POSTER_SIZES} from '../../src/song-poster.js';
import vm from 'node:vm';
import * as playerCenter from '../../src/player-center.js';
import {ownRowTitle,ownRowStage} from '../../src/own-bar.js';
import {listenedSongs} from '../../src/listening-history.js';
import {diceHtml} from '../../src/dice-cat.js';
import {homeHtml,switchHomePane} from '../../src/home-layout.js';
import {funMenuHtml,funQueueHtml} from '../../src/fun-menu.js';
import {adminTabsHtml} from '../../src/admin-tabs.js';

const source=fs.readFileSync(new URL('../../src/app.js',import.meta.url),'utf8');
// 從 app.js 取一個單行 const 箭頭函式的原文來執行，跟正式程式一模一樣。
function constArrow(name){
 const m=source.match(new RegExp('^const '+name+'=(.*);$','m'));
 if(!m)throw Error('app.js 找不到 '+name);
 return m[1];
}
const songArtistLabel=new Function('return '+constArrow('songArtistLabel'))();
const songLabel=new Function('songArtistLabel','return '+constArrow('songLabel'))(songArtistLabel);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const crossBookButton=new Function('h','button','return '+constArrow('crossBookButton'))(esc,(label,act,id='',cls='',extra='')=>'<button type="button" class="'+cls+'" data-act="'+act+'" data-id="'+esc(id)+'" '+extra+'>'+label+'</button>');

export const appDeps={
 songArtistLabel,songLabel,crossBookButton,diceHtml,songSelection,posterConfig,cleanPosterSettings,POSTER_SIZES,
 // 下面是畫面狀態的預設值：測試沒特別指定時，用一般玩家、沒有篩選的狀態。
 homeHtml,switchHomePane,homePane:{listen:'',more:''},funMenuHtml,funQueueHtml,funOptions:()=>({games:true,snow:false}),adminTabsHtml,
 publicRouteContext:null,songUntaggedOnly:false,catalogPageBusy:false,
 managementPage:()=>false,balAfterLedger:()=>'',queueBal:()=>'',queueHostNoteLine:()=>'',
 installImeSubmitGuard,balNow:()=>'',
 staleHint:false,roomCopy:{on:false,read:async()=>null,calm:()=>false,ready:()=>false,watch(){}},syncRoomLine(){},
 ...playerCenter,ownRowTitle,ownRowStage,listenedSongs,reservedCredits:()=>0,localStorage:{getItem:()=>null,setItem(){}},
 isAdmin:()=>false,inNativeSpace:()=>false,nativeRoomSpace:()=>null,queueLinkable:()=>false
};

// 依開頭取出 app.js 的完整一段（單行或多行都可以），直到語法完整為止；跟正式程式一模一樣。
export function takeApp(...prefixes){
 const lines=source.split(/\r?\n/);
 return prefixes.map(prefix=>{const start=lines.findIndex(l=>l.startsWith(prefix));if(start<0)throw Error('app.js 找不到 '+prefix);
  for(let end=start+1;end<=Math.min(lines.length,start+80);end++){const text=lines.slice(start,end).join('\n');try{new vm.Script(text);return text;}catch(error){if(!(error instanceof SyntaxError))throw error;}}
  throw Error('app.js 取不出完整的 '+prefix);}).join('\n');
}

// 建一個 vm context：先放上面的預設，再放測試自己的東西；`$` 要在 context 裡面定義，才會用到測試給的 document。
export function appContext(sandbox={}){
 const ctx=vm.createContext({...appDeps,...sandbox});
 vm.runInContext("if(typeof $!=='function')globalThis.$=s=>typeof document==='undefined'?null:document.querySelector(s);",ctx);
 return ctx;
}
