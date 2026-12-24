// 測試共用：只抽出 app.js 部分函式來測的 UI 測試，常會用到後來新增的小工具函式。
// 把這包展開在 vm context 最前面（`{...appDeps, ...測試自己的替身}`），測試自己給的值仍然優先。
import fs from 'node:fs';
import {songSelection} from '../../src/core.js';
import {installImeSubmitGuard} from '../../src/search-ime.js';
import {posterConfig,cleanPosterSettings,POSTER_SIZES} from '../../src/song-poster.js';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('../../src/app.js',import.meta.url),'utf8');
// 從 app.js 取一個單行 const 箭頭函式的原文來執行，跟正式程式一模一樣。
function constArrow(name){
 const m=source.match(new RegExp('^const '+name+'=(.*);$','m'));
 if(!m)throw Error('app.js 找不到 '+name);
 return m[1];
}
const songArtistLabel=new Function('return '+constArrow('songArtistLabel'))();
const songLabel=new Function('songArtistLabel','return '+constArrow('songLabel'))(songArtistLabel);

export const appDeps={
 songArtistLabel,songLabel,songSelection,posterConfig,cleanPosterSettings,POSTER_SIZES,
 // 下面是畫面狀態的預設值：測試沒特別指定時，用一般玩家、沒有篩選的狀態。
 publicRouteContext:null,songUntaggedOnly:false,catalogPageBusy:false,
 managementPage:()=>false,balAfterLedger:()=>'',queueBal:()=>'',queueHostNoteLine:()=>'',
 installImeSubmitGuard,balNow:()=>'',
 isAdmin:()=>false,inNativeSpace:()=>false,nativeRoomSpace:()=>null,queueLinkable:()=>false
};

// 建一個 vm context：先放上面的預設，再放測試自己的東西；`$` 要在 context 裡面定義，才會用到測試給的 document。
export function appContext(sandbox={}){
 const ctx=vm.createContext({...appDeps,...sandbox});
 vm.runInContext("if(typeof $!=='function')globalThis.$=s=>typeof document==='undefined'?null:document.querySelector(s);",ctx);
 return ctx;
}
