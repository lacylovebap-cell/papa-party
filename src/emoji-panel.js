// 12.05-EMOJI.1 私訊用 Emoji＋顏文字面板。純前端：只把文字插進輸入框，不碰資料庫與傳送流程。
// 不引入外部套件（專案沒有打包工具），資料直接寫在這裡；搜尋用中文關鍵字。
const E=(list)=>list.trim().split(/\n+/).map(line=>{const [ch,...kw]=line.trim().split(/\s+/);return {ch,kw:kw.join(' ')};});
const CATS=[
 {id:'face',icon:'😀',name:'笑臉人物',items:E(`
😀 笑 開心
😁 笑 露齒
😂 笑哭 大笑
🤣 笑翻 大笑
😊 微笑 害羞 開心
😇 天使 乖
🥰 愛 喜歡 愛心
😍 愛 喜歡 心眼
😘 親親 飛吻
😋 好吃 吐舌
😜 調皮 眨眼
🤪 瘋 搞笑
😎 酷 墨鏡
🤩 崇拜 星星眼
🥳 慶祝 派對 生日
😏 得意 壞笑
😌 放鬆 安心
😴 睡覺 想睡
🤔 思考 疑問
🤫 噓 安靜
🤭 偷笑 摀嘴
😶 無言
🙄 翻白眼 無奈
😬 尷尬
😮 驚訝 哇
😱 嚇到 驚恐
😳 害羞 臉紅
🥺 可憐 拜託
😢 哭 難過
😭 大哭 難過
😤 生氣 哼
😡 生氣 怒
🤬 罵 生氣
😵 暈
🤒 生病 發燒
😷 口罩 生病
🤗 抱抱 擁抱
🫶 愛心手 比心
🥹 感動 忍淚
😈 惡魔 壞
👻 鬼 嚇
💩 便便 大便
🤡 小丑
👶 寶寶 嬰兒
👧 女生 女孩
👦 男生 男孩
👩 女人
👨 男人
👵 奶奶 阿嬤
👴 爺爺 阿公
🧑‍🎤 歌手 唱歌
`)},
 {id:'hand',icon:'👍',name:'手勢身體',items:E(`
👍 讚 好
👎 爛 不好
👏 鼓掌 拍手
🙌 萬歲 歡呼
🙏 拜託 感謝 祈禱
🤝 握手 合作
👋 嗨 揮手 掰掰
✌️ 耶 勝利
🤞 祈禱 好運
🤟 愛你
🤘 搖滾
👌 OK 好
🤌 義大利
👉 指 右
👈 指 左
👆 指 上
👇 指 下
☝️ 第一
✋ 停 手
👊 拳頭 加油
✊ 加油 握拳
💪 加油 肌肉 強壯
🫰 比心 愛心
🖐️ 手掌
💅 指甲 美甲
👀 看 眼睛
👂 耳朵 聽
👄 嘴 親
💋 吻 唇印
🧠 腦 聰明
`)},
 {id:'nature',icon:'🐱',name:'動物自然',items:E(`
🐱 貓 貓咪
🐈 貓
🐶 狗 狗狗
🐰 兔子
🐻 熊
🐼 熊貓
🐨 無尾熊
🐯 老虎
🦁 獅子
🐷 豬
🐸 青蛙
🐵 猴子
🐔 雞
🐧 企鵝
🐤 小雞
🦄 獨角獸
🐝 蜜蜂
🦋 蝴蝶
🐢 烏龜
🐟 魚
🐳 鯨魚
🐬 海豚
🌸 櫻花 花
🌹 玫瑰 花 愛
🌻 向日葵 花
🌷 鬱金香 花
💐 花束 送花
🍀 幸運草 好運
🌈 彩虹
☀️ 太陽 晴天
🌙 月亮 晚安
⭐ 星星
✨ 閃亮 亮晶晶
🔥 火 熱 讚
❄️ 雪 冷
🌧️ 下雨
⚡ 閃電
🌊 海浪
`)},
 {id:'food',icon:'🍰',name:'食物',items:E(`
🍰 蛋糕
🎂 生日蛋糕 生日
🧁 杯子蛋糕
🍩 甜甜圈
🍪 餅乾
🍫 巧克力
🍬 糖果 糖
🍭 棒棒糖 糖
🍦 冰淇淋
🍓 草莓
🍉 西瓜
🍑 桃子
🍒 櫻桃
🍌 香蕉
🍎 蘋果
🍕 披薩
🍔 漢堡
🍟 薯條
🍜 拉麵 麵
🍣 壽司
🍱 便當
🍚 飯
🥟 水餃
🍗 雞腿
🧋 珍奶 珍珠奶茶 奶茶
☕ 咖啡
🍵 茶
🍺 啤酒 乾杯
🍻 乾杯 啤酒
🥂 乾杯 香檳
🍷 紅酒
🧃 果汁
`)},
 {id:'activity',icon:'🎤',name:'活動',items:E(`
🎤 麥克風 唱歌 K歌
🎧 耳機 聽歌
🎵 音符 音樂 歌
🎶 音樂 歌
🎹 鋼琴
🎸 吉他
🥁 鼓
🎻 小提琴
🎷 薩克斯風
🎬 電影 影片
🎮 遊戲 電玩
🎲 骰子
🎯 目標 命中
🏆 冠軍 獎盃
🥇 第一名 金牌
🏅 勳章 獎牌
🎉 慶祝 派對 拉炮
🎊 慶祝 彩球
🎁 禮物
🎈 氣球
🎀 蝴蝶結
⚽ 足球
🏀 籃球
⚾ 棒球
🏸 羽球
🎳 保齡球
💃 跳舞 女
🕺 跳舞 男
`)},
 {id:'travel',icon:'✈️',name:'旅行地點',items:E(`
✈️ 飛機 出國
🚗 車 開車
🚕 計程車
🚌 公車
🚄 高鐵
🚇 捷運 地鐵
🛵 機車
🚲 腳踏車
🚀 火箭 衝
🏠 家 房子
🏫 學校
🏢 公司 上班
🏥 醫院
🏖️ 海邊 度假
⛰️ 山 爬山
🗼 鐵塔
🎡 摩天輪
🎢 雲霄飛車
🌃 夜景
🌅 日出
🗺️ 地圖
🧳 行李 旅行
`)},
 {id:'object',icon:'💡',name:'物品',items:E(`
📱 手機
💻 電腦 筆電
⌚ 手錶
📷 相機 拍照
📸 拍照
🎥 攝影機 錄影
📺 電視
📻 收音機 電台
💡 燈泡 點子
🔔 鈴鐺 通知
📢 廣播 公告
📣 大聲公
✉️ 信 訊息
📩 收信
📝 筆記 寫
📌 圖釘 置頂
📎 迴紋針 附件
🔑 鑰匙
🔒 鎖
💰 錢 錢袋
💎 鑽石
👑 皇冠 冠歌
💄 口紅
👗 洋裝
🎩 帽子
🕯️ 蠟燭
⏰ 鬧鐘 時間
⌛ 沙漏 等
`)},
 {id:'symbol',icon:'❤️',name:'符號',items:E(`
❤️ 愛心 紅心 愛
🧡 橘心
💛 黃心
💚 綠心
💙 藍心
💜 紫心 紫色
🖤 黑心
🤍 白心
💕 愛心 兩顆心
💖 閃亮愛心
💗 愛心
💘 邱比特 愛心
💔 心碎 失戀
💯 一百分 滿分
💢 生氣
💥 爆炸
💫 頭暈 星星
💤 睡覺 ZZZ
💬 對話 訊息
💭 想 思考
✅ 完成 打勾 好
❌ 錯 不要
⭕ 對 圈
❗ 驚嘆號 注意
❓ 問號 疑問
⚠️ 注意 警告
🆗 OK
🆕 新
🔞 十八禁
♾️ 無限
`)},
 {id:'flag',icon:'🏳️',name:'旗幟',items:E(`
🇹🇼 台灣
🇯🇵 日本
🇰🇷 韓國
🇺🇸 美國
🇬🇧 英國
🇫🇷 法國
🇩🇪 德國
🇹🇭 泰國
🇻🇳 越南
🇲🇾 馬來西亞
🇸🇬 新加坡
🇭🇰 香港
🇦🇺 澳洲
🇨🇦 加拿大
🏁 終點 賽車
🚩 紅旗
🏳️‍🌈 彩虹旗
`)},
];
const K=(group,list)=>list.trim().split(/\n+/).map(ch=>({ch:ch.trim(),kw:group,kao:true}));
const KAO={id:'kao',icon:'(^_^)',name:'顏文字',groups:[
 ['開心',K('開心 笑',`
(*´▽\`*)
(≧▽≦)
ヽ(✿ﾟ▽ﾟ)ノ
(๑˃̵ᴗ˂̵)و
٩(◕‿◕｡)۶
(｡•̀ᴗ-)✧
o(*￣▽￣*)ブ
(￣▽￣)ノ
(^▽^)
╰(*°▽°*)╯
`)],
 ['愛心',K('愛心 喜歡 愛',`
(♡˙︶˙♡)
(づ￣ 3￣)づ
(*/ω＼*)
( ˘ ³˘)♥
♡(ˊ͈ ꒳ ˋ͈)
(｡♥‿♥｡)
(≧◡≦) ♡
`)],
 ['害羞',K('害羞 臉紅',`
(〃∀〃)
(*/ω＼*)
(⁄ ⁄•⁄ω⁄•⁄ ⁄)
(///▽///)
(〃▽〃)
`)],
 ['哭哭',K('哭 難過 哭哭',`
(╥﹏╥)
(ಥ﹏ಥ)
(T▽T)
(｡•́︿•̀｡)
。･ﾟ･(つд\`ﾟ)･ﾟ･
(っ˘̩╭╮˘̩)っ
`)],
 ['生氣',K('生氣 怒',`
(╬ Ò﹏Ó)
(｀へ´)
(ﾉ｀Д´)ﾉ彡┻━┻
(＃｀д´)ﾉ
ヽ(#\`Д´)ﾉ
`)],
 ['驚訝',K('驚訝 嚇',`
Σ(°△°|||)
(ﾟДﾟ;)
(⊙_⊙)
(ﾟoﾟ;)
∑(っ °Д °;)っ
`)],
 ['打招呼',K('嗨 打招呼 掰掰 晚安',`
(￣▽￣)ノ
ヾ(•ω•\`)o
( ´ ▽ \` )ﾉ
(｡･ω･)ﾉﾞ
(˘ω˘)zzZ
(*￣3￣)╭
`)],
 ['無奈',K('無奈 傻眼 攤手',`
┐(￣ヘ￣)┌
¯\\_(ツ)_/¯
(￣_￣|||)
(；´д｀)ゞ
(-_-;)
`)],
 ['動物',K('動物 貓 狗 熊',`
(=^･ω･^=)
ฅ^•ﻌ•^ฅ
U・ᴥ・U
ʕ•ᴥ•ʔ
(・(ｪ)・)
(•ө•)♡
`)],
 ['唱歌',K('唱歌 音樂 歌',`
♪(´▽｀)
ヽ(°〇°)ﾉ♪
(￣▽￣)/♫•*¨*•.¸¸♪
♬♩♪♩ ヾ(*´∀ ˋ*)ﾉ
`)],
]};
const RECENT='papa-emoji-recent';
const readRecent=()=>{try{const v=JSON.parse(localStorage.getItem(RECENT)||'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string').slice(0,24):[];}catch{return [];}};
const saveRecent=t=>{try{localStorage.setItem(RECENT,JSON.stringify([t,...readRecent().filter(x=>x!==t)].slice(0,24)));}catch{}};
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const allEmoji=CATS.flatMap(c=>c.items),allKao=KAO.groups.flatMap(([,items])=>items);

// 把面板掛到私訊輸入表單；回傳 close()。textarea 必須在 form 裡。
export function attachEmojiPanel(form,textarea,{stickers=[],onSticker=null}={}){
 if(!form||!textarea||form.querySelector('.emo-toggle'))return {close(){}};
 const hasStk=stickers.length&&typeof onSticker==='function';
 let tab=hasStk?'sticker':readRecent().length?'recent':'face',query='';
 const toggle=document.createElement('button');toggle.type='button';toggle.className='emo-toggle';toggle.setAttribute('aria-label','表情符號與顏文字');toggle.setAttribute('aria-expanded','false');toggle.textContent='😊';
 const panel=document.createElement('div');panel.className='emo-panel';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-label','表情符號與顏文字');
 form.prepend(toggle);form.append(panel);form.classList.add('emo-ready');
 const tabs=()=>[...(hasStk?[{id:'sticker',icon:'🐱',name:'貓貓貼圖',img:stickers[0].url}]:[]),{id:'recent',icon:'🕘',name:'最近使用'},...CATS.map(c=>({id:c.id,icon:c.icon,name:c.name})),{id:KAO.id,icon:KAO.icon,name:KAO.name}];
 const cell=it=>'<button type="button" class="emo-cell'+(it.kao?' emo-kao':'')+'" data-emo="'+esc(it.ch)+'" title="'+esc(it.kw||it.ch)+'">'+esc(it.ch)+'</button>';
 function body(){
  const q=query.trim();
  if(q){const hit=[...allEmoji,...allKao].filter(it=>it.kw.includes(q)||it.ch.includes(q)).slice(0,80);return hit.length?'<div class="emo-grid">'+hit.map(cell).join('')+'</div>':'<p class="emo-empty">找不到「'+esc(q)+'」，換個字試試（例如：笑、哭、愛心、貓）</p>';}
  if(tab==='sticker'&&hasStk)return '<div class="emo-grid emo-grid-stk">'+stickers.map(st=>'<button type="button" class="emo-stk" data-stk="'+esc(st.slug)+'" title="'+esc(st.name)+'" aria-label="貼圖：'+esc(st.name)+'"><img src="'+esc(st.url)+'" alt="'+esc(st.name)+'" loading="lazy" decoding="async"></button>').join('')+'</div><p class="emo-note">點一下就直接送出</p>';
  if(tab==='recent'){const r=readRecent();return r.length?'<div class="emo-grid">'+r.map(ch=>cell({ch,kw:'最近使用',kao:!allEmoji.some(e=>e.ch===ch)})).join('')+'</div>':'<p class="emo-empty">還沒有最近使用的表情</p>';}
  if(tab==='kao')return KAO.groups.map(([name,items])=>'<div class="emo-sub">'+esc(name)+'</div><div class="emo-grid emo-grid-kao">'+items.map(cell).join('')+'</div>').join('');
  const c=CATS.find(x=>x.id===tab)||CATS[0];return '<div class="emo-grid">'+c.items.map(cell).join('')+'</div>';
 }
 function render(){
  panel.innerHTML='<div class="emo-top"><input type="search" class="emo-search" placeholder="🔍 搜尋表情（笑、哭、愛心、貓…）" value="'+esc(query)+'" aria-label="搜尋表情"><button type="button" class="emo-close" aria-label="關閉表情面板">✕</button></div>'
   +'<div class="emo-tabs" role="tablist">'+tabs().map(t=>'<button type="button" role="tab" class="emo-tab'+(t.id==='kao'?' emo-tab-kao':'')+'" data-emo-tab="'+t.id+'" aria-selected="'+(!query&&tab===t.id)+'" title="'+esc(t.name)+'">'+(t.img?'<img src="'+esc(t.img)+'" alt="" class="emo-tab-img">':esc(t.icon))+'</button>').join('')+'</div>'
   +'<div class="emo-body">'+body()+'</div>';
 }
 function refreshBody(){const b=panel.querySelector('.emo-body');if(b)b.innerHTML=body();for(const t of panel.querySelectorAll('[data-emo-tab]'))t.setAttribute('aria-selected',String(!query&&tab===t.dataset.emoTab));}
 function open(){render();panel.hidden=false;toggle.setAttribute('aria-expanded','true');form.classList.add('emo-open');}
 function close(){panel.hidden=true;toggle.setAttribute('aria-expanded','false');form.classList.remove('emo-open');}
 function insert(t){
  if(textarea.disabled)return;
  const s=textarea.selectionStart??textarea.value.length,e=textarea.selectionEnd??s,max=Number(textarea.maxLength)||0;
  if(max>0&&textarea.value.length-(e-s)+t.length>max)return;
  textarea.setRangeText(t,s,e,'end');textarea.dispatchEvent(new Event('input',{bubbles:true}));saveRecent(t);
 }
 toggle.addEventListener('click',e=>{e.preventDefault();if(textarea.disabled)return;panel.hidden?open():close();});
 panel.addEventListener('mousedown',e=>{if(!e.target.closest('.emo-search'))e.preventDefault();});
 panel.addEventListener('click',e=>{
  const k=e.target.closest('[data-stk]');if(k){e.preventDefault();const st=stickers.find(x=>x.slug===k.dataset.stk);if(st&&!textarea.disabled){close();onSticker(st);}return;}
  const c=e.target.closest('[data-emo]');if(c){e.preventDefault();insert(c.dataset.emo);return;}
  const t=e.target.closest('[data-emo-tab]');if(t){e.preventDefault();tab=t.dataset.emoTab;query='';const s=panel.querySelector('.emo-search');if(s)s.value='';refreshBody();panel.querySelector('.emo-body').scrollTop=0;return;}
  if(e.target.closest('.emo-close')){e.preventDefault();close();}
 });
 panel.addEventListener('input',e=>{if(e.target.classList.contains('emo-search')){query=e.target.value;refreshBody();}});
 panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();textarea.focus();}if(e.key==='Enter'&&e.target.classList.contains('emo-search'))e.preventDefault();});
 const outside=e=>{if(!form.isConnected){document.removeEventListener('pointerdown',outside,true);return;}if(!panel.hidden&&!form.contains(e.target))close();};
 document.addEventListener('pointerdown',outside,true);
 form.addEventListener('submit',()=>close());
 return {close};
}
