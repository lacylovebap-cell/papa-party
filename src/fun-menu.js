// 1.01-EASY.1 「娛樂」只有一顆：小遊戲、玩雪、星座運勢都在裡面（主播首頁主圖、待播頁最下面那排、還沒開通的主播）。
// 聲瑪以外的空間沒有小遊戲和玩雪，維持原本一顆星座運勢。
export const FUN_ITEMS={game:'🐾 小遊戲',snow:'❄️ 玩雪',zodiac:'🔮 星座運勢'};
const attr={game:who=>'data-games="'+(who==='manager'?'manager':'auto')+'"',snow:()=>'data-snow-go',zodiac:who=>'data-zodiac="'+(who==='manager'?'manager':'player')+'"'};
export const funKinds=({games=true,snow=false}={})=>[...(games?['game']:[]),...(games&&snow?['snow']:[]),'zodiac'];
export function funMenuHtml(who,options){
 return '<div class="gm-fun-menu" hidden>'+funKinds(options).map(kind=>'<button type="button" '+attr[kind](who)+'>'+FUN_ITEMS[kind]+'</button>').join('')+'</div>';
}
// 待播頁最下面那排：跟旁邊的按鈕同一個樣子，按了往上冒出三個選項
export function funQueueHtml(options,cls='tiny qs-btn'){
 if(options?.games===false)return '<button type="button" class="'+cls+'" data-zodiac="manager">'+FUN_ITEMS.zodiac+'</button>';
 return '<span class="gm-fun-wrap"><button type="button" class="'+cls+'" data-gm-fun aria-expanded="false" aria-haspopup="true">🎠 娛樂</button>'+funMenuHtml('manager',options)+'</span>';
}
// 小選單不要跑出畫面：先照原本的位置打開，再往裡面推；上面放不下就改開在下面。
export function placeFunMenu(menu,view=globalThis){
 menu.style.translate='';menu.classList.remove('is-below');
 let box=menu.getBoundingClientRect?.();if(!box?.width)return;
 if(box.top<8){menu.classList.add('is-below');box=menu.getBoundingClientRect();}
 const width=view.innerWidth||0,shift=box.left<8?8-box.left:box.right>width-8?width-8-box.right:0;
 if(shift)menu.style.translate=Math.round(shift)+'px 0';
}
