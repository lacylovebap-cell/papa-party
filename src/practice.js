// 12.12-PRACTICE.1 歌詞／練歌筆記視窗（共同曲庫 2.0 第一批）。
// 只給主播後台；筆記預設私人，分享要主播自己打開。顏色全部跟主播主題（--home-*），深淺色都適用。
import {POINT,CHAR,DYN,HL,STATUS,SECTIONS,WAYS,chars,lyricHash,reanchor,applyTool,clearRange,lineStart,lineEnd,renderLyrics,legend} from './practice-core.js?v=12.12-PRACTICE.1';
import {zhuyin} from './practice-zhuyin.js?v=12.12-PRACTICE.1';
const V='12.12-PRACTICE.1';
const PINYIN_URL=new URL('./vendor/pinyin-pro.js?v=3.26.0',import.meta.url).href;
const COLORS=['#e5487a','#f08a24','#d7a800','#2fa37a','#2b8fd6','#7a5cf0','#c04fd0','#6b7280'];
const CUSTOM_PICKS=['💧','😊','🔥','🎯','💪','👂','🫁','🎤','✨','⚡','🌙','❗'];
let cssLoaded=false,pinyinLib=null;
const store={get(k,d){try{const v=localStorage.getItem('pt.'+k);return v==null?d:JSON.parse(v);}catch{return d;}},set(k,v){try{localStorage.setItem('pt.'+k,JSON.stringify(v));}catch{}}};
function loadCss(){if(cssLoaded)return;cssLoaded=true;const l=document.createElement('link');l.rel='stylesheet';l.href=new URL('./practice.css?v='+V,import.meta.url).href;document.head.append(l);}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const seg=(name,list,on)=>'<span class="pt-seg">'+list.map(([v,l])=>'<button type="button" data-pt="'+name+'" data-v="'+esc(v)+'" class="'+(String(v)===String(on)?'active':'')+'">'+l+'</button>').join('')+'</span>';
const privacy=(name,shared,id='')=>'<span class="pt-seg">'+[[false,'🔒 只有我'],[true,'👥 分享給主播']].map(([v,l])=>'<button type="button" data-pt="'+name+'" data-v="'+v+'" data-id="'+esc(id)+'" class="'+(v===!!shared?'active':'')+'">'+l+'</button>').join('')+'</span>';
const day=d=>d?String(d).slice(5,10).replace('-','/'):'還沒練過';

export async function openPractice(ctx,songId,startTab='lyrics'){
 const {api,modal,toast,song}=ctx,chosen=song(songId);if(!chosen)return;
 loadCss();
 modal('歌詞／練歌筆記 · '+chosen.title,'<div id="pt-root" class="pt-root"><p class="muted">讀取中…</p></div>');
 const root=document.getElementById('pt-root'),dialog=root.closest('dialog');
 const S={songId,song:chosen,tab:startTab,mode:'view',group:'char',sel:null,anchor:null,pop:'',undo:[],editing:null,peerOpen:'',lost:0,status:'',timer:0};
 const offline=ctx.demo||ctx.draft;
 try{
  const [lyr,data]=await Promise.all([offline?{linked:false,body:chosen.lyrics||'',mode:'own'}:api({op:'catalogLyrics',streamerSongId:songId,management:true}).catch(e=>{if(!chosen.lyrics)throw e;return {linked:false,body:chosen.lyrics,mode:'own'};}),
   offline?null:api({op:'practiceGet',songId,management:true}).catch(e=>({error:e.message}))]);
  S.lyr=lyr;S.data=data||{doc:{stars:0,status:'',practice_count:0,marks:[]},notes:[],profile:[],peers:[],mood:null,shareLyrics:false};
 }catch(e){root.innerHTML='<p class="error">'+esc(e.message)+'</p>';return;}
 S.body=String(S.lyr.body??S.lyr.lyrics??chosen.lyrics??'');
 const doc=S.data.doc||{};S.doc=doc;S.custom=S.data.profile||[];S.notes=S.data.notes||[];
 S.marks=Array.isArray(doc.marks)?doc.marks:[];
 if(doc.lyric_hash&&doc.lyric_hash!==lyricHash(S.body)){const r=reanchor(S.marks,S.body);S.marks=r.marks;S.lost=r.lost;}
 const alive=()=>root.isConnected;
 const save=async(patch,quiet)=>{if(offline)throw Error('預覽模式無法儲存');const r=await api({op:'practiceSave',songId,patch,management:true});Object.assign(S.doc,r||{});if(!quiet)toast('已儲存');return r;};
 const saveMarks=()=>{clearTimeout(S.timer);S.status='儲存中…';paintStatus();S.timer=setTimeout(async()=>{try{await save({marks:S.marks,lyricHash:lyricHash(S.body)},true);S.status='已儲存 ✓';S.lost=0;}catch(e){S.status='⚠ '+e.message;}if(alive())paintStatus();},700);};
 const paintStatus=()=>{const el=root.querySelector('#pt-save');if(el)el.textContent=S.status;};
 const setMarks=next=>{S.anchor=null;S.undo.push(S.marks);if(S.undo.length>30)S.undo.shift();S.marks=next;saveMarks();paint();};

 // ---------- 畫面 ----------
 const tabs=()=>'<div class="pt-tabs" role="tablist">'+[['lyrics','歌詞'],['notes','我的練歌筆記'],['photos','照片'],['ai','AI 分析']].map(([k,l])=>'<button type="button" role="tab" data-pt="tab" data-v="'+k+'" class="'+(S.tab===k?'active':'')+'">'+l+'</button>').join('')+'</div>';
 function lyricsPanel(){
  const linked=!!S.lyr.linked,mode=S.lyr.mode||'shared';
  return '<form id="pt-lyric-form" class="pt-panel" data-panel="lyrics">'
   +(linked?ctx.nativeSelect('mode','歌詞來源',[['shared','跟隨共同歌詞'],['copy','複製後自行修改'],['own','使用本主播歌詞']],mode):'<p class="muted">這首尚未關聯共同曲庫，歌詞只屬於本主播。</p>')
   +ctx.area('body','歌詞',S.body)
   +(linked?'<div class="pt-share-lyric" data-share-lyric><span class="muted">我自己的歌詞要不要提供給共同歌詞（總裁審核後才會公開給其他主播）：</span>'+seg('lyricShare',[[false,'🔒 只有我'],[true,'📤 提供審核']],!!S.data.shareLyrics)+'</div>':'')
   +ctx.field('hostNote','📝 主播註記（被點時會彈窗提醒、顯示在待播；只有主播看得到）',S.song.hostNote||'','text','maxlength="60" placeholder="例：升3KEY"')
   +(linked?ctx.area('privateNote','只屬於本主播的演唱註記',S.lyr.privateNote||''):'')
   +'<p class="error" id="pt-lyric-error"></p><div class="actions"><button type="submit" class="primary">儲存歌詞</button></div></form>';
 }
 function prof(){
  const d=S.doc,stars=d.stars||0;
  return '<section class="pt-box"><div class="pt-row pt-between"><b>🎯 我的練唱狀態</b><span class="pt-badge pt-lock">🔒 只有我</span></div>'
   +'<div class="pt-row pt-between"><span class="pt-stars" aria-label="熟練度">'+[1,2,3,4,5].map(n=>'<button type="button" data-pt="star" data-v="'+n+'" class="'+(n<=stars?'on':'')+'" aria-label="'+n+' 顆星">★</button>').join('')+'</span><span class="muted">熟練度 '+stars+'／5</span></div>'
   +'<div class="pt-status">'+seg('status',STATUS,d.status||'')+'</div>'
   +'<div class="pt-row pt-between"><span class="muted">上次練：'+day(d.last_practiced)+' · 練過 '+(d.practice_count||0)+' 天</span><button type="button" class="tiny primary" data-pt="practiced">✓ 今天練過</button></div>'
   +'<p class="muted pt-small">「今天練過」只更新日期和天數，同一天按多次只算一次，不會一筆一筆存紀錄。</p></section>';
 }
 function toolbar(){
  const btn=(t,i,n,extra='')=>'<button type="button" data-pt="tool" data-t="'+t+'" '+extra+'>'+esc(i)+'<small>'+esc(n)+'</small></button>';
  const mine=S.custom.map(c=>'<button type="button" data-pt="tool" data-t="u" data-k="'+esc(c.id)+'" style="--mc:'+esc(c.color)+'"><span class="pt-cm">'+esc(c.icon||c.label.slice(0,1))+'</span><small>'+esc(c.label)+'</small></button>').join('');
  const groups=[['point','游標處',POINT.map(([t,i,n])=>btn(t,i,n)).join('')],['char','每字',CHAR.map(([t,i,n])=>btn(t,i,n)).join('')],['dyn','強弱',DYN.map(([t,i,n])=>btn(t,i,n)).join('')],
   ['mine','我的',mine+'<button type="button" data-pt="pop" data-v="custom">＋<small>'+(S.custom.length?'管理':'新增')+'</small></button>'],
   ['tools','工具','<button type="button" data-pt="pop" data-v="hl">🖍<small>螢光</small></button><button type="button" data-pt="pop" data-v="sec">🗂<small>段落名</small></button><button type="button" data-pt="pop" data-v="way">📝<small>區段唱法</small></button><button type="button" data-pt="pop" data-v="py">ㄅ<small>讀音</small></button><button type="button" data-pt="clear">⌫<small>清除</small></button>']];
  const cur=groups.find(g=>g[0]===S.group)||groups[1];
  return '<div class="pt-tb">'+pop()+'<div class="pt-row pt-between"><span class="muted pt-small">'+(S.sel?'已選 '+(S.sel[1]-S.sel[0])+' 字'+(S.anchor!=null?'，再點一個字可選一段':''):'點歌詞裡的字來選取，再按下面的標記')+'</span><span class="pt-row"><button type="button" class="tiny" data-pt="line"'+(S.sel?'':' disabled')+'>整行</button><button type="button" class="tiny" data-pt="undo"'+(S.undo.length?'':' disabled')+'>↶ 復原</button></span></div>'
   +'<div class="pt-gtabs">'+seg('group',groups.map(g=>[g[0],g[1]]),cur[0])+'</div><div class="pt-tg"><div>'+cur[2]+'</div></div></div>';
 }
 function pop(){
  if(!S.pop)return '';
  const need=S.pop!=='custom'&&!S.sel?'<p class="muted">先點歌詞選字。</p>':'';
  if(S.pop==='hl')return '<div class="pt-pop"><b>螢光筆</b>'+need+'<div class="pt-row">'+HL.map(([s,n])=>'<button type="button" class="tiny pt-hl-'+s+'" data-pt="hl" data-v="'+s+'">'+n+'</button>').join('')+'<button type="button" class="tiny" data-pt="hl" data-v="">取消螢光</button></div></div>';
  if(S.pop==='sec')return '<div class="pt-pop"><b>段落名（標在這一行的開頭）</b>'+need+'<div class="pt-row">'+SECTIONS.map(n=>'<button type="button" class="tiny" data-pt="secPick" data-v="'+n+'">'+n+'</button>').join('')+'</div><div class="pt-row"><input id="pt-sec-in" maxlength="20" placeholder="自訂，例：副歌 2"><button type="button" class="tiny primary" data-pt="secSave">套用</button><button type="button" class="tiny" data-pt="secPick" data-v="">移除</button></div></div>';
  if(S.pop==='way')return '<div class="pt-pop"><b>區段唱法（框住選取的字）</b>'+need+'<div class="pt-row">'+WAYS.map(n=>'<button type="button" class="tiny" data-pt="wayPick" data-v="'+n+'">'+n+'</button>').join('')+'</div><div class="pt-row"><input id="pt-way-in" maxlength="40" placeholder="這段怎麼唱"><button type="button" class="tiny primary" data-pt="waySave">套用</button><button type="button" class="tiny" data-pt="wayPick" data-v="">移除</button></div></div>';
  if(S.pop==='py'){
   const list=chars(S.body),cur=S.sel?list.slice(S.sel[0],S.sel[1]).filter(c=>c!=='\n'):[];
   return '<div class="pt-pop"><b>讀音（顯示在字的上方）</b>'+need+(S.sel?'<p class="muted">選取：'+esc(cur.join(''))+'</p><div class="pt-row"><button type="button" class="tiny" data-pt="pyAuto" data-v="zy">自動注音</button><button type="button" class="tiny" data-pt="pyAuto" data-v="py">自動拼音</button><button type="button" class="tiny" data-pt="pyClear">移除讀音</button></div><div id="pt-py-alt" class="pt-row"></div><div class="pt-row"><input id="pt-py-in" maxlength="200" placeholder="手動：台語羅馬字、日文等；多字用空白隔開"><button type="button" class="tiny primary" data-pt="pySave">套用</button></div><p class="muted pt-small">自動讀音用免費字典在你的裝置上轉換，破音字可以點下面的選項改。</p>':'')+'</div>';
  }
  if(S.pop==='custom')return '<div class="pt-pop"><b>我的標記（最多 12 個，只有你看得到，分享標記時其他主播也看得到圖示）</b><div class="pt-row">'+(S.custom.map(c=>'<span class="pt-chip" style="--mc:'+esc(c.color)+'"><span class="pt-cm">'+esc(c.icon||'')+'</span>'+esc(c.label)+' <button type="button" class="tiny" data-pt="customDel" data-v="'+esc(c.id)+'" aria-label="刪除">✕</button></span>').join('')||'<span class="muted">還沒有自訂標記</span>')+'</div>'
   +(S.custom.length<12?'<div class="pt-row"><input id="pt-cu-label" maxlength="8" placeholder="名稱，例：哭腔"><input id="pt-cu-icon" maxlength="4" placeholder="圖示" class="pt-short"></div><div class="pt-row">'+CUSTOM_PICKS.map(i=>'<button type="button" class="tiny" data-pt="cuIcon" data-v="'+i+'">'+i+'</button>').join('')+'</div><div class="pt-row">'+COLORS.map((c,n)=>'<button type="button" class="pt-dot'+(n===0?' active':'')+'" data-pt="cuColor" data-v="'+c+'" style="--mc:'+c+'" aria-label="顏色"></button>').join('')+'</div><div class="pt-row">'+seg('cuPlace',[['above','字上方'],['inline','字後面'],['below','字下方']],'above')+'<button type="button" class="tiny primary" data-pt="customAdd">新增</button></div>':'')+'</div>';
  return '';
 }
 function marksBox(){
  const has=S.body.trim(),sing=S.mode==='sing',view=store.get('sing',{size:20,marks:true,py:true,way:true,sec:true});
  let body='';
  if(!has)body='<p class="muted">這首還沒有歌詞。先到「歌詞」分頁貼上歌詞，才能做標記。</p>';
  else if(sing){
   body='<div class="pt-row pt-sing-tools"><button type="button" class="tiny" data-pt="font" data-v="-2">A－</button><button type="button" class="tiny" data-pt="font" data-v="2">A＋</button>'
    +[['marks','標記'],['py','讀音'],['way','唱法'],['sec','段落']].map(([k,l])=>'<label class="pt-check"><input type="checkbox" data-pt="singShow" data-v="'+k+'"'+(view[k]?' checked':'')+'> '+l+'</label>').join('')
    +'<button type="button" class="tiny" data-pt="full">'+(dialog?.classList.contains('pt-full')?'縮小':'⛶ 全螢幕')+'</button></div>'
    +'<div class="pt-singview" style="--pt-size:'+view.size+'px">'+renderLyrics(S.body,S.marks,{custom:S.custom,show:view})+'</div>';
   const lg=legend(S.marks,S.custom);if(lg.length)body+='<div class="pt-legend">'+lg.map(([i,n,c,col])=>'<span><b class="'+c+'"'+(col?' style="--mc:'+esc(col)+'"':'')+'>'+esc(i)+'</b> '+esc(n)+'</span>').join('')+'</div>';
  }else{
   body='<div class="pt-lyricview'+(S.mode==='mark'?' is-marking':'')+'">'+renderLyrics(S.body,S.marks,{custom:S.custom,sel:S.mode==='mark'?S.sel:null})+'</div>'+(S.mode==='mark'?toolbar():'');
   const lg=legend(S.marks,S.custom);if(lg.length&&S.mode==='view')body+='<div class="pt-legend">'+lg.map(([i,n,c,col])=>'<span><b class="'+c+'"'+(col?' style="--mc:'+esc(col)+'"':'')+'>'+esc(i)+'</b> '+esc(n)+'</span>').join('')+'</div>';
  }
  return '<section class="pt-box"><div class="pt-row pt-between"><b>🎵 歌詞標記</b>'+(has?seg('mode',[['view','瀏覽'],['mark','標記模式'],['sing','唱歌時看']],S.mode):'')+'</div>'
   +(S.lost?'<p class="pt-warn">歌詞改過，有 '+S.lost+' 個標記對不上原本的字，已先拿掉（下次儲存標記後生效）。</p>':'')
   +(has?'<div class="pt-row pt-between pt-small"><span class="muted">標記分享：</span>'+privacy('marksShared',S.doc.marks_shared)+'<span class="muted" id="pt-save">'+esc(S.status)+'</span></div>':'')
   +body+'</section>';
 }
 function noteItem(n){
  if(S.editing===n.id)return noteEditor(n);
  return '<div class="pt-note"><div class="pt-row pt-between"><b>'+(n.kind==='section'?'<span class="pt-chip">'+esc(n.section||'段落')+'</span> ':'')+esc(n.title||'')+'</b><span class="pt-badge '+(n.shared?'pt-share':'pt-lock')+'">'+(n.shared?'👥 分享':'🔒 私人')+'</span></div>'
   +'<p>'+esc(n.body)+'</p><div class="pt-row"><span class="muted pt-small">更新於 '+esc(String(n.updatedAt||'').slice(5,16).replace('T',' ').replace('-','/'))+'</span><button type="button" class="tiny" data-pt="noteEdit" data-v="'+esc(n.id)+'">編輯</button><button type="button" class="tiny danger" data-pt="noteDel" data-v="'+esc(n.id)+'">刪除</button></div></div>';
 }
 function noteEditor(n){
  const secNames=[...new Set([...S.marks.filter(m=>m.t==='sec').map(m=>m.x),...SECTIONS])];
  return '<div class="pt-note pt-editing" data-note="'+esc(n.id||'')+'" data-kind="'+n.kind+'">'
   +(n.kind==='section'?'<label>段落<input list="pt-sec-list" data-f="section" maxlength="40" value="'+esc(n.section)+'" placeholder="例：副歌"></label><datalist id="pt-sec-list">'+secNames.map(s=>'<option value="'+esc(s)+'">').join('')+'</datalist>':'')
   +'<label>標題（可空白）<input data-f="title" maxlength="100" value="'+esc(n.title)+'"></label><label>內容<textarea data-f="body" maxlength="5000" rows="4">'+esc(n.body)+'</textarea></label>'
   +'<div class="pt-row pt-between">'+privacy('noteShared',n.shared,n.id||'new')+'<span class="pt-row"><button type="button" class="tiny" data-pt="noteCancel">取消</button><button type="button" class="tiny primary" data-pt="noteSave">儲存筆記</button></span></div></div>';
 }
 function notesBox(){
  const list=[...S.notes].sort((a,b)=>(a.kind===b.kind?0:a.kind==='section'?-1:1));
  const draft=S.editing&&S.editing.startsWith('new:')?noteEditor({id:'',kind:S.editing.slice(4),title:'',section:'',body:'',shared:false}):'';
  return '<section class="pt-box"><div class="pt-row pt-between"><b>📝 我的筆記</b><span class="pt-row"><button type="button" class="tiny" data-pt="noteNew" data-v="section">＋段落筆記</button><button type="button" class="tiny" data-pt="noteNew" data-v="text">＋文字筆記</button></span></div>'
   +draft+(list.map(noteItem).join('')||(draft?'':'<p class="muted">還沒有筆記。段落筆記可以寫「副歌怎麼唱」，文字筆記可以寫進歌時機、KEY、心情。</p>'))
   +'<p class="muted pt-small">筆記預設只有你看得到；按「分享給主播」後，同空間有同一首歌的主播可以看，但不能修改。</p></section>';
 }
 function peersBox(){
  const peers=S.data.peers||[];if(!peers.length)return '';
  return '<section class="pt-box"><b>👥 其他主播分享的筆記</b>'+peers.map(p=>'<div class="pt-note"><div class="pt-row pt-between"><b>'+esc(p.name)+'</b><span class="pt-badge pt-share">唯讀</span></div>'
   +(p.notes||[]).map(n=>'<p>'+(n.kind==='section'?'<span class="pt-chip">'+esc(n.section||'段落')+'</span> ':'')+(n.title?'<b>'+esc(n.title)+'</b>\n':'')+esc(n.body)+'</p>').join('')
   +(p.marks&&S.body.trim()?'<button type="button" class="tiny" data-pt="peerMarks" data-v="'+esc(p.streamerId)+'">'+(S.peerOpen===p.streamerId?'收起標記':'看他的標記（對到你的歌詞）')+'</button>'+(S.peerOpen===p.streamerId?'<div class="pt-lyricview">'+renderLyrics(S.body,reanchor(p.marks.marks,S.body).marks,{custom:p.marks.profile||[]})+'</div>':''):'')+'</div>').join('')+'</section>';
 }
 function aiPanel(){
  const m=S.data.mood;
  if(!m)return '<section class="pt-box"><p class="muted">'+(S.lyr.linked?'這首還沒有 AI 分析。新加入的歌會在之後陸續分析。':'這首尚未關聯共同曲庫，所以沒有 AI 分析。')+'</p></section>';
  const chip=a=>(a||[]).map(x=>'<span class="pt-chip">'+esc(x)+'</span>').join('');
  const moods=Object.entries(m.moods||{}).sort((a,b)=>b[1]-a[1]);
  return '<section class="pt-box"><div class="pt-row pt-between"><b>🤖 阿碧的歌曲分析</b><span class="pt-badge '+(m.status==='ok'?'pt-share':'pt-lock')+'">'+(m.status==='ok'?'完整':'部分推測')+'</span></div>'
   +(m.caution?'<p class="pt-warn">'+esc(m.caution)+'</p>':'')
   +(m.story?'<p><b>在唱什麼</b><br>'+esc(m.story)+'</p>':'')+(m.theme?'<p><b>主題</b>　'+esc(m.theme)+'</p>':'')
   +(m.feel&&(m.feel.lyric||m.feel.melody)?'<p><b>感覺</b>　歌詞：'+esc(m.feel.lyric||'—')+'　旋律：'+esc(m.feel.melody||'—')+(m.feel.gap&&m.feel.gap!=='一致'?'（'+esc(m.feel.gap)+'）':'')+'</p>':'')
   +(moods.length?'<div class="pt-moods">'+moods.map(([k,v])=>'<div class="pt-bar"><span>'+esc(k)+'</span><i style="--w:'+Math.max(0,Math.min(5,v))*20+'%"></i><span>'+v+'</span></div>').join('')+'</div>':'')
   +'<p class="pt-row">'+(m.tempo?'<span class="pt-chip">'+esc(m.tempo)+'</span>':'')+(m.energy?'<span class="pt-chip">能量 '+esc(m.energy)+'／5</span>':'')+chip(m.vibes)+chip(m.genres)+'</p>'
   +(m.scenes?.length?'<p><b>適合</b>　'+chip(m.scenes)+'</p>':'')+(m.images?.length?'<p><b>意象</b>　'+chip(m.images)+'</p>':'')
   +(m.tips?'<p><b>演唱提示</b><br>'+esc(m.tips)+'</p>':'')
   +'<p class="muted pt-small">'+(m.status==='ok'?'完整：有對照歌詞或內容確定。':'部分推測：沒有對照歌詞，內容可能不準。')+'AI 分析是給大家共用的，不會讀取任何人的私人筆記。</p></section>';
 }
 function paint(){
  if(!alive())return;
  const scroller=dialog?.querySelector('.dialog-body'),top=scroller?.scrollTop||0;
  if(!root.querySelector('[data-panel=lyrics]'))root.innerHTML=tabs()+(S.data.error?'<p class="pt-warn">練歌筆記暫時讀不到：'+esc(S.data.error)+'（歌詞仍可編輯）</p>':'')+lyricsPanel()+'<div class="pt-panel" data-panel="notes"></div><div class="pt-panel" data-panel="photos"></div><div class="pt-panel" data-panel="ai"></div>';
  root.querySelector('.pt-tabs').outerHTML=tabs();
  for(const p of root.querySelectorAll('[data-panel]'))p.hidden=p.dataset.panel!==S.tab;
  const panel=root.querySelector('[data-panel='+S.tab+']');
  if(S.tab==='notes')panel.innerHTML=S.data.error?'':prof()+marksBox()+notesBox()+peersBox();
  if(S.tab==='photos')panel.innerHTML='<section class="pt-box"><b>📷 實體筆記照片</b><p class="muted">下一批開放：拍下紙本筆記、在照片上畫重點，每位主播 50 MB，預設私人。</p></section>';
  if(S.tab==='ai')panel.innerHTML=aiPanel();
  if(S.tab==='lyrics')syncLyricForm();
  if(scroller)scroller.scrollTop=top;
 }
 function syncLyricForm(){
  const form=root.querySelector('#pt-lyric-form');if(!form)return;
  const select=form.querySelector('[name=mode]'),body=form.querySelector('[name=body]'),share=form.querySelector('[data-share-lyric]');
  if(select){body.readOnly=select.value==='shared';body.title=body.readOnly?'跟隨共同歌詞；切換成自訂後才可編輯':'';}
  if(share)share.hidden=!select||select.value==='shared';
 }

 // ---------- 動作 ----------
 const fail=e=>toast(e.message||String(e));
 async function onClick(e){
  const pc=e.target.closest('.pt-lyricview.is-marking [data-i]');
  if(pc&&S.mode==='mark'){const i=Number(pc.dataset.i);if(S.anchor!=null&&S.sel&&i!==S.anchor){S.sel=[Math.min(S.anchor,i),Math.max(S.anchor,i)+1];S.anchor=null;}else if(S.sel&&S.sel[1]-S.sel[0]===1&&S.sel[0]===i){S.sel=null;S.anchor=null;}else{S.sel=[i,i+1];S.anchor=i;}paint();return;}
  const b=e.target.closest('[data-pt]');if(!b||!root.contains(b))return;
  const a=b.dataset.pt,v=b.dataset.v,list=chars(S.body);
  try{
   if(a==='tab'){S.tab=v;paint();return;}
   if(a==='lyricShare'){for(const x of b.parentNode.children)x.classList.toggle('active',x===b);return;}
   if(a==='mode'){S.mode=v;S.pop='';if(v!=='mark'){S.sel=null;S.anchor=null;}if(v!=='sing')dialog?.classList.remove('pt-full');paint();return;}
   if(a==='star'){const n=Number(v),next=n===S.doc.stars?n-1:n;await save({stars:next},true);paint();return;}
   if(a==='status'){await save({status:v===S.doc.status?'':v},true);paint();return;}
   if(a==='practiced'){await save({practiced:true},true);toast('記下了，今天練過 ✓');paint();return;}
   if(a==='marksShared'){await save({marksShared:v==='true',...(S.lost?{marks:S.marks,lyricHash:lyricHash(S.body)}:{})},true);toast(v==='true'?'標記已分享給同空間主播（唯讀）':'標記改回只有你看得到');paint();return;}
   if(a==='undo'){if(S.undo.length){S.marks=S.undo.pop();saveMarks();paint();}return;}
   if(a==='line'){if(S.sel){S.sel=[lineStart(list,S.sel[0]),lineEnd(list,S.sel[0])];S.anchor=null;paint();}return;}
   if(a==='pop'){S.pop=S.pop===v?'':v;paint();return;}
   if(a==='group'){S.group=v;S.pop='';paint();return;}
   if(a==='tool'){if(!S.sel)return toast('先點歌詞選字');setMarks(applyTool(S.marks,list,S.sel,{t:b.dataset.t,k:b.dataset.k}));return;}
   if(a==='clear'){if(!S.sel)return toast('先點歌詞選字');setMarks(clearRange(S.marks,S.sel));return;}
   if(a==='hl'){if(!S.sel)return toast('先點歌詞選字');S.pop='';setMarks(applyTool(S.marks,list,S.sel,{t:'hl',s:v||null}));return;}
   if(a==='secPick'||a==='secSave'){if(!S.sel)return toast('先點歌詞選字');const x=a==='secSave'?root.querySelector('#pt-sec-in').value.trim():v;S.pop='';setMarks(applyTool(S.marks,list,S.sel,{t:'sec',x}));return;}
   if(a==='wayPick'||a==='waySave'){if(!S.sel)return toast('先點歌詞選字');const x=a==='waySave'?root.querySelector('#pt-way-in').value.trim():v;if(a==='waySave'&&!x)return toast('寫一下這段怎麼唱');S.pop='';setMarks(x?applyTool(S.marks,list,S.sel,{t:'way',x}):S.marks.filter(m=>!(m.t==='way'&&m.a<S.sel[1]&&m.b>S.sel[0])));return;}
   if(a==='pyClear'){if(S.sel)setMarks(S.marks.filter(m=>!(m.t==='py'&&m.a>=S.sel[0]&&m.a<S.sel[1])));return;}
   if(a==='pyAuto'){if(!S.sel)return;b.disabled=true;b.textContent='轉換中…';
    pinyinLib||=await import(PINYIN_URL).catch(()=>null);if(!pinyinLib){b.disabled=false;b.textContent=v==='zy'?'自動注音':'自動拼音';return toast('讀音字典暫時載入失敗，請稍後或改用手動');}
    const [s,e2]=S.sel,start=lineStart(list,s),lineChars=list.slice(start,lineEnd(list,s)),han=/\p{Script=Han}/u;
    // 整行只拿漢字一起轉（破音字看前後文比較準），再一個一個對回原本的位置；英文、空白不標。
    const arr=pinyinLib.pinyin(lineChars.filter(c=>han.test(c)).join(''),{type:'array',toneType:v==='zy'?'num':'symbol',v:v==='zy'});
    const pairs=[];let k=0;
    for(let i=0;i<lineChars.length;i++)if(han.test(lineChars[i])){const r=arr[k++],idx=start+i;if(r&&idx>=s&&idx<e2)pairs.push([idx,v==='zy'?zhuyin(r):r]);}
    setMarks(applyTool(S.marks,list,S.sel,{t:'py',x:pairs}));
    if(e2-s===1&&/\p{Script=Han}/u.test(list[s])){const alts=pinyinLib.pinyin(list[s],{multiple:true,type:'array',toneType:v==='zy'?'num':'symbol',v:v==='zy'});const uniq=[...new Set(alts)];if(uniq.length>1){const el=root.querySelector('#pt-py-alt');if(el)el.innerHTML='<span class="muted">破音字：</span>'+uniq.map(r=>{const t=v==='zy'?zhuyin(r):r;return '<button type="button" class="tiny" data-pt="pyPick" data-v="'+esc(t)+'">'+esc(t)+'</button>';}).join('');}}
    return;}
   if(a==='pyPick'){if(S.sel)setMarks(applyTool(S.marks,list,S.sel,{t:'py',x:[[S.sel[0],v]]}));return;}
   if(a==='pySave'){if(!S.sel)return;const raw=root.querySelector('#pt-py-in').value.trim();if(!raw)return toast('先輸入讀音');const parts=raw.split(/\s+/),idx=[];for(let i=S.sel[0];i<S.sel[1];i++)if(list[i]&&list[i].trim())idx.push(i);
    const pairs=parts.length===idx.length?idx.map((i,n)=>[i,parts[n]]):[[idx[0]??S.sel[0],raw]];setMarks(applyTool(S.marks,list,S.sel,{t:'py',x:pairs}));return;}
   if(a==='cuIcon'){root.querySelector('#pt-cu-icon').value=v;return;}
   if(a==='cuColor'||a==='cuPlace'){for(const x of b.parentNode.children)x.classList.toggle('active',x===b);return;}
   if(a==='customAdd'){const label=root.querySelector('#pt-cu-label').value.trim(),icon=root.querySelector('#pt-cu-icon').value.trim()||label.slice(0,1),color=root.querySelector('[data-pt=cuColor].active')?.dataset.v||COLORS[0],place=root.querySelector('[data-pt=cuPlace].active')?.dataset.v||'above';
    if(!label)return toast('幫標記取個名字');const next=[...S.custom,{id:'c'+Date.now().toString(36),label,icon,color,place}];
    if(offline)throw Error('預覽模式無法儲存');S.custom=(await api({op:'practiceProfileSave',marks:next,management:true})).marks;paint();return;}
   if(a==='customDel'){if(S.marks.some(m=>m.t==='u'&&m.k===v)&&!confirm('歌詞裡還有這個標記，刪掉後所有歌都不會再顯示它。確定刪除？'))return;
    S.custom=(await api({op:'practiceProfileSave',marks:S.custom.filter(c=>c.id!==v),management:true})).marks;paint();return;}
   if(a==='font'){const s=store.get('sing',{size:20,marks:true,py:true,way:true,sec:true});s.size=Math.max(14,Math.min(44,s.size+Number(v)));store.set('sing',s);paint();return;}
   if(a==='full'){dialog?.classList.toggle('pt-full');paint();return;}
   if(a==='noteNew'){S.editing='new:'+v;paint();root.querySelector('.pt-editing textarea')?.focus();return;}
   if(a==='noteEdit'){S.editing=v;paint();return;}
   if(a==='noteCancel'){S.editing=null;paint();return;}
   if(a==='noteShared'){for(const x of b.parentNode.children)x.classList.toggle('active',x===b);return;}
   if(a==='noteSave'){const box=b.closest('.pt-editing'),f=k=>box.querySelector('[data-f='+k+']')?.value||'';
    const note={id:box.dataset.note||undefined,kind:box.dataset.kind,title:f('title').trim(),section:f('section').trim(),body:f('body'),shared:box.querySelector('[data-pt=noteShared].active')?.dataset.v==='true'};
    if(offline)throw Error('預覽模式無法儲存');b.disabled=true;
    const saved=await api({op:'practiceNoteSave',songId,note,management:true});S.notes=[...S.notes.filter(n=>n.id!==saved.id),saved];S.editing=null;toast('筆記已儲存');paint();return;}
   if(a==='noteDel'){if(!confirm('刪除這則筆記？刪除後無法復原。'))return;await api({op:'practiceNoteDelete',songId,noteId:v,management:true});S.notes=S.notes.filter(n=>n.id!==v);paint();return;}
   if(a==='peerMarks'){S.peerOpen=S.peerOpen===v?'':v;paint();return;}
  }catch(err){fail(err);paint();}
 }
 function onChange(e){
  const t=e.target;
  if(t.matches?.('[data-pt=singShow]')){const s=store.get('sing',{size:20,marks:true,py:true,way:true,sec:true});s[t.dataset.v]=t.checked;store.set('sing',s);paint();return;}
  if(t.matches?.('#pt-lyric-form [name=mode]'))onMode(t);
 }
 async function onMode(select){
  const form=select.form,body=form.querySelector('[name=body]');
  if(['shared','copy'].includes(select.value)){try{const shared=await api({op:'catalogLyrics',streamerSongId:songId,sharedOnly:true,management:true});if(body.isConnected)body.value=shared.body||'';}catch(e){fail(e);}}
  syncLyricForm();
 }
 async function onSubmit(e){
  if(e.target.id!=='pt-lyric-form')return;e.preventDefault();
  const form=e.target,f=new FormData(form),btn=form.querySelector('[type=submit]'),err=form.querySelector('#pt-lyric-error');err.textContent='';
  try{
   if(offline)throw Error('預覽模式無法儲存');btn.disabled=true;btn.textContent='⏳ 儲存中…';
   const hostNote=String(f.get('hostNote')||'').trim(),noteChanged=hostNote!==String(S.song.hostNote||''),linked=!!S.lyr.linked,mode=linked?f.get('mode'):'own';
   if(linked){
    await api({op:'catalogLyricChoice',streamerSongId:songId,mode,body:mode==='shared'?undefined:f.get('body'),privateNote:f.get('privateNote'),management:true});
    const want=form.querySelector('[data-pt=lyricShare].active')?.dataset.v==='true';
    if(mode!=='shared'&&want!==!!S.data.shareLyrics){await api({op:'practiceLyricShare',songId,share:want,management:true});S.data.shareLyrics=want;}
    if(noteChanged)await ctx.dispatch('song',{...S.song,hostNote});
   }else await ctx.dispatch('song',{...S.song,lyrics:f.get('body'),hostNote});
   S.lyr={...S.lyr,mode,privateNote:f.get('privateNote')};S.song={...S.song,hostNote};
   const nextBody=String(f.get('body')||'');
   if(nextBody!==S.body){const r=reanchor(S.marks,nextBody);S.body=nextBody;if(r.marks.length!==S.marks.length||S.marks.length){S.marks=r.marks;S.lost=r.lost;if(S.marks.length||r.lost)saveMarks();}}
   await ctx.refresh(true);toast('歌詞設定已儲存');
  }catch(x){err.textContent=x.message;}
  finally{btn.disabled=false;btn.textContent='儲存歌詞';}
 }
 root.addEventListener('click',onClick);root.addEventListener('change',onChange);root.addEventListener('submit',onSubmit);
 dialog?.addEventListener('close',()=>{dialog.classList.remove('pt-full');clearTimeout(S.timer);if(S.status==='儲存中…'&&!offline)save({marks:S.marks,lyricHash:lyricHash(S.body)},true).catch(()=>toast('標記沒有存到，請再開一次確認'));},{once:true});
 paint();
}

// 待播「歌詞」：有練歌標記或段落筆記就一起顯示（唱歌時看的樣式）。
export async function practiceQuick(ctx,songId,body){
 loadCss();
 let d;try{d=await ctx.api({op:'practiceGet',songId,management:true});}catch{return '';}
 const marks=Array.isArray(d?.doc?.marks)?reanchor(d.doc.marks,body).marks:[],notes=(d?.notes||[]).filter(n=>n.kind==='section'||n.title);
 const doc=d?.doc||{},st=STATUS.find(s=>s[0]===doc.status)?.[1];
 if(!marks.length&&!notes.length&&!doc.stars&&!st)return '';
 const view=store.get('sing',{size:20,marks:true,py:true,way:true,sec:true});
 return '<div class="pt-quick">'+(doc.stars||st?'<p class="muted">'+(doc.stars?'★'.repeat(doc.stars)+' ':'')+(st||'')+'</p>':'')
  +(marks.length&&String(body||'').trim()?'<div class="pt-singview" style="--pt-size:'+Math.min(view.size,22)+'px">'+renderLyrics(body,marks,{custom:d.profile||[],show:view})+'</div>':'')
  +(notes.length?'<div class="pt-quick-notes">'+notes.slice(0,6).map(n=>'<p>'+(n.kind==='section'?'<span class="pt-chip">'+esc(n.section||'段落')+'</span> ':'')+(n.title?'<b>'+esc(n.title)+'</b> ':'')+esc(String(n.body).slice(0,200))+'</p>').join('')+'</div>':'')
  +'</div>';
}
