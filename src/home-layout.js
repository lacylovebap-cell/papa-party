// 1.01-EASY.1 玩家首頁 13 塊收成 7 塊：主圖、搜尋、今天聽什麼（四個小分頁）、我的存歌、許願池、一排四顆、說明書。
// 每一塊的名字都寫在外面，沒有「看更多」。主播自己調過順序或藏起來的照她的設定，只是同一組的會放在一起。
import {HOME_MODULES} from './home-settings.js?v=10.20-WEB.1';
export const LISTEN={fate:'🎲 抽一首',fresh:'✨ 新練',popular:'🔥 熱門',recommendations:'💜 推薦'};
export const MORE={crowns:['👑','冠歌'],cards:['🖼️','展示牆'],ranking:['🏆','排行榜'],recap:['🌙','回顧']};
const DEFAULT=Object.keys(HOME_MODULES);
// 回傳要畫的區塊：{type:'one',key}、{type:'listen'|'more',keys}、{type:'side',keys}（電腦版右邊疊兩塊）
export function homeBlocks(home){
 const order=home?.order?.length?home.order:DEFAULT,shown=key=>home?.visible?.[key]!==false;
 const plain=order.length===DEFAULT.length&&order.every((key,i)=>key===DEFAULT[i]);
 const group=(type,keys)=>keys.length>1?{type,keys}:{type:'one',key:keys[0]};
 const listen=Object.keys(LISTEN),more=Object.keys(MORE);
 if(plain){
  const pick=keys=>keys.filter(shown),side=pick(['credits','wishes']),blocks=[];
  for(const key of pick(['hero','search']))blocks.push({type:'one',key});
  if(pick(listen).length)blocks.push(group('listen',pick(listen)));
  if(side.length)blocks.push(side.length>1?{type:'side',keys:side}:{type:'one',key:side[0]});
  if(pick(more).length)blocks.push(group('more',pick(more)));
  if(shown('manual'))blocks.push({type:'one',key:'manual'});
  return blocks;
 }
 const blocks=[],done=new Set();
 for(const key of order){
  if(!shown(key)||done.has(key))continue;
  const type=Object.hasOwn(LISTEN,key)?'listen':Object.hasOwn(MORE,key)?'more':'one';
  if(type==='one'){blocks.push({type,key});continue;}
  const keys=order.filter(k=>shown(k)&&Object.hasOwn(type==='listen'?LISTEN:MORE,k));
  for(const k of keys)done.add(k);
  blocks.push(group(type,keys));
 }
 return blocks;
}
// modules：每一塊原本的整張卡；bodies：今天聽什麼那四個不含外框的內容；open：現在打開哪一個
export function homeHtml({home,modules,bodies,open={},card,button}){
 const cell=(key,html,extra='')=>'<div class="home-module home-module-'+key+extra+'" data-home-module="'+key+'">'+html+'</div>';
 return homeBlocks(home).map(block=>{
  if(block.type==='one')return cell(block.key,modules[block.key],block.key==='credits'?'':' wide');
  if(block.type==='side')return '<div class="home-stack home-side">'+block.keys.map(key=>cell(key,modules[key])).join('')+'</div>';
  const now=block.keys.includes(open[block.type])?open[block.type]:block.type==='listen'?block.keys[0]:'';
  const pane=(key,html)=>'<div class="home-pane home-module-'+key+'" data-home-module="'+key+'" data-home-pane="'+block.type+':'+key+'"'+(key===now?'':' hidden')+'>'+html+'</div>';
  if(block.type==='listen')return '<div class="home-module home-listen" data-home-group="listen">'+card('🎵 今天聽什麼？','<div class="tabs home-tabs" aria-label="今天聽什麼">'+block.keys.map(key=>button(LISTEN[key],'homePane','listen:'+key,key===now?'tiny active':'tiny','aria-pressed="'+(key===now)+'"')).join('')+'</div>'+block.keys.map(key=>pane(key,bodies[key])).join(''))+'</div>';
  return '<div class="home-module home-more wide" data-home-group="more"><div class="home-more-row">'+block.keys.map(key=>button('<span class="home-more-ic" aria-hidden="true">'+MORE[key][0]+'</span><span>'+MORE[key][1]+'</span>','homePane','more:'+key,key===now?'home-more-btn active':'home-more-btn','aria-expanded="'+(key===now)+'"')).join('')+'</div>'+block.keys.map(key=>pane(key,modules[key])).join('')+'</div>';
 }).join('');
}
// 按了換一塊：只切換看得到哪一塊，不重畫整頁、不多抓資料。「一排四顆」再按一次就收起來。
export function switchHomePane(root,open,spec){
 const [group,key]=String(spec).split(':');
 open[group]=group==='more'&&open.more===key?'':key;
 for(const pane of root.querySelectorAll('[data-home-pane]')){const [g,k]=pane.dataset.homePane.split(':');if(g===group)pane.hidden=k!==open[group];}
 for(const b of root.querySelectorAll('[data-act="homePane"]')){const [g,k]=String(b.dataset.id).split(':');if(g!==group)continue;const on=k===open[group];b.classList.toggle('active',on);b.setAttribute(group==='more'?'aria-expanded':'aria-pressed',String(on));}
 return open[group];
}
