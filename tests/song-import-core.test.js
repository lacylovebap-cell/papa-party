// 12.28-IMP.1 批量匯入：整份歌單貼上來，認不認得出每一首、分堆分得對不對。只比對文字，不連網路。
import test from 'node:test';
import assert from 'node:assert/strict';
import {createSongIndex,readSongList,createSongSorter,guessDetails,officialArtist,metaOf,versionOf} from '../src/song-import-core.js';

const SONGS=[['告白氣球','周杰倫','','華語','男歌手',4],['晴天','周杰倫','','華語','男歌手',3],['稻香','周杰倫','','華語','男歌手',2],['小幸運','田馥甄','','華語','女歌手',4],['魔鬼中的天使','田馥甄','','華語','女歌手',2],['勇氣','梁靜茹','','華語','女歌手',3],['勇氣','棉子','','華語','女歌手',1],
 ['後來','劉若英','','華語','女歌手',3],['家後','江蕙','','台語','女歌手',2],['落雨聲','江蕙','','台語','女歌手',2],['給我一個理由忘記','A-Lin','','華語','女歌手',2],['摯友','A-Lin','','華語','女歌手',1],['溫柔','五月天','','華語','團體／樂團',2],['知足','五月天','','華語','團體／樂團',1],['在，也不見','孫燕姿','','華語','女歌手',1],
 ['小酒窩','林俊傑/蔡卓妍','','華語','男女合唱',1],['江南','林俊傑','','華語','男歌手',2],['聽海','張惠妹','','華語','女歌手',3],['情非得已','庾澄慶','','華語','男歌手',2],['離人','林志炫','翻唱','華語','男歌手',2],['唯舞','安心亞','','華語','女歌手',1],['Perfect','Ed Sheeran','','英語','男歌手',1],
 ['大風吹','王赫野','','華語','男歌手',1],['大風吹','王赫野','DJ版','華語','男歌手',1],['甲乙丙丁','李佳薇','','華語','女歌手',1],['存在','5566','','華語','團體／樂團',1],['36.5度','音闕詩聽','','華語','團體／樂團',1],['你的眼睛背叛你的心','鄭中基','','華語','男歌手',1]];
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const index=createSongIndex({v:SONGS.map((s,i)=>[id(i),...s]),a:{瘐澄慶:'庾澄慶',aMEI張惠妹:'張惠妹'}});
const read=text=>readSongList(text,index),pairs=text=>read(text).rows.map(r=>[r.title,r.artist]),one=text=>pairs(text)[0];

test('一行一首：用什麼隔開、誰先誰後、有沒有編號都認得',()=>{
 const want=['小幸運','田馥甄'];
 for(const line of ['小幸運 田馥甄','田馥甄 小幸運','小幸運-田馥甄','小幸運 - 田馥甄','田馥甄－小幸運','小幸運／田馥甄','小幸運/田馥甄','小幸運｜田馥甄','小幸運\t田馥甄','田馥甄：小幸運','小幸運（田馥甄）','小幸運(田馥甄)','《小幸運》田馥甄','田馥甄《小幸運》','小幸運、田馥甄','小幸運,田馥甄','小幸運　田馥甄','小幸運田馥甄','小幸運 by 田馥甄','小幸運 演唱：田馥甄',
  '1. 小幸運 田馥甄','01、小幸運-田馥甄','(3) 小幸運/田馥甄','① 小幸運 田馥甄','- 小幸運 田馥甄','• 小幸運／田馥甄','🎵 小幸運 / 田馥甄 ✨','小幸運 ♥ 田馥甄','**小幸運** – 田馥甄','小幸運 田馥甄 華語','小幸運／田馥甄／華語／抒情','小幸运 田馥甄','小幸運 田馥甄（電影主題曲）'])assert.deepEqual(one(line).map(x=>x.replace('小幸运','小幸運').replace('（電影主題曲）','').trim()),want,line);
});
test('名字裡本來就有的符號、數字、空格不會被切開',()=>{
 for(const [line,want] of [['A-Lin-摯友',['摯友','A-Lin']],['給我一個理由忘記 A-Lin',['給我一個理由忘記','A-Lin']],['36.5度 音闕詩聽',['36.5度','音闕詩聽']],['在，也不見 孫燕姿',['在，也不見','孫燕姿']],['小酒窩 林俊傑/蔡卓妍',['小酒窩','林俊傑/蔡卓妍']],['小酒窩 林俊傑＆蔡卓妍',['小酒窩','林俊傑＆蔡卓妍']],
  ['5566：存在',['存在','5566']],['Perfect  Ed Sheeran',['Perfect','Ed Sheeran']],['Ed Sheeran - Perfect',['Perfect','Ed Sheeran']],['Fly Away 梁靜茹',['Fly Away','梁靜茹']],['99次我愛他 元若藍',['99次我愛他','元若藍']],['是心動啊 某甲/某乙',['是心動啊','某甲/某乙']]])assert.deepEqual(one(line),want,line);
});
test('整份歌單的習慣會套到認不出來的行：歌手在前的，不認識的歌也照歌手在前',()=>{
 const rows=pairs('周杰倫 - 告白氣球\n田馥甄 - 小幸運\n江蕙 - 家後\n林小安 - 沒人聽過的歌\n陳大文 - 另外一首');assert.deepEqual(rows.slice(3),[['沒人聽過的歌','林小安'],['另外一首','陳大文']]);
 assert.deepEqual(pairs('告白氣球（周杰倫）\n小幸運（田馥甄）\n家後（江蕙）\n沒人聽過的歌（林小安）')[3],['沒人聽過的歌','林小安']);
 // 曲庫一首都不認識：同一邊一直重複的是歌手
 const list=Array.from({length:12},(_,i)=>['甲歌手','乙歌手','丙歌手'][i%3]+' 我的歌'+'一二三四五六七八九十甲乙'[i]).join('\n');assert.deepEqual(pairs(list)[4],['我的歌五','乙歌手']);
});
test('標題行：語言、歌手當標題，底下的歌照它的；標題和聊天的話不會變成歌，都留著給人看',()=>{
 const r=read('🎤 小新的歌單 🎤\n（陸續更新中～）\n\n【國語女】\n小幸運 田馥甄\n沒人聽過的歌 林小安\n\n== 台語 ==\n家後 江蕙\n阿母的話 某某人\n\n以上～歡迎大家點歌喔！');
 assert.deepEqual(r.rows.map(x=>[x.title,x.artist,x.lang,x.type]),[['小幸運','田馥甄','華語','女歌手'],['沒人聽過的歌','林小安','華語','女歌手'],['家後','江蕙','台語',''],['阿母的話','某某人','台語','']]);assert.deepEqual(r.skipped.map(x=>x.raw),['🎤 小新的歌單 🎤','（陸續更新中～）','【國語女】','== 台語 ==','以上～歡迎大家點歌喔！']);
 assert.deepEqual(pairs('周杰倫\n告白氣球\n晴天\n田馥甄\n小幸運\n五月天\n溫柔\n知足'),[['告白氣球','周杰倫'],['晴天','周杰倫'],['小幸運','田馥甄'],['溫柔','五月天'],['知足','五月天']]);
 // 一段一位歌手：不認識的歌手寫在第一行也算；空一行之後不會把上一位歌手套下去
 assert.deepEqual(pairs('周杰倫\n告白氣球\n晴天\n\n林小安\n我寫的歌\n\n田馥甄\n小幸運\n在，也不見'),[['告白氣球','周杰倫'],['晴天','周杰倫'],['我寫的歌','林小安'],['小幸運','田馥甄'],['在，也不見','田馥甄']]);
 assert.equal(read('【林小安】\n沒人聽過的歌').rows[0].hint,'林小安','不確定是不是歌手，只當提示');
});
test('一行好幾首、兩行一首、播放清單複製下來的',()=>{
 assert.deepEqual(pairs('A-Lin：給我一個理由忘記、摯友\n田馥甄：小幸運 魔鬼中的天使\n周杰倫：告白氣球/晴天/稻香'),[['給我一個理由忘記','A-Lin'],['摯友','A-Lin'],['小幸運','田馥甄'],['魔鬼中的天使','田馥甄'],['告白氣球','周杰倫'],['晴天','周杰倫'],['稻香','周杰倫']]);
 assert.deepEqual(pairs('我會唱的歌：告白氣球、小幸運、晴天'),[['告白氣球',''],['小幸運',''],['晴天','']]);assert.deepEqual(pairs('告白氣球(周杰倫) 小幸運(田馥甄) 晴天(周杰倫)'),[['告白氣球','周杰倫'],['小幸運','田馥甄'],['晴天','周杰倫']]);
 assert.deepEqual(pairs('告白氣球\n周杰倫\n小幸運\n田馥甄\n家後\n江蕙\n自己寫的歌\n林小安'),[['告白氣球','周杰倫'],['小幸運','田馥甄'],['家後','江蕙'],['自己寫的歌','林小安']]);
 assert.deepEqual(pairs('1\n告白氣球\n周杰倫\n某張專輯\n3:35\n2\n小幸運\n田馥甄\n另一張\n4:25\n3\n家後\n江蕙\n5:01'),[['告白氣球','周杰倫'],['小幸運','田馥甄'],['家後','江蕙']]);
});
test('表格：Excel、GPT 表格、CSV、網站原本的格式、合併儲存格、一欄一種語言',()=>{
 const want=[['告白氣球','周杰倫'],['小幸運','田馥甄'],['新的歌','林小安']];
 assert.deepEqual(pairs('編號\t歌手\t歌名\t語言\n1\t周杰倫\t告白氣球\t國語\n2\t田馥甄\t小幸運\t國語\n3\t林小安\t新的歌\t台語'),want);assert.equal(read('歌手\t歌名\t語言\n林小安\t新的歌\t台語').rows[0].lang,'台語');
 assert.deepEqual(pairs('| 歌名 | 歌手 |\n| --- | --- |\n| 告白氣球 | 周杰倫 |\n| 小幸運 | 田馥甄 |\n| 新的歌 | 林小安 |'),want);assert.deepEqual(pairs('歌名,歌手\n告白氣球,周杰倫\n小幸運,田馥甄\n新的歌,林小安'),want);
 assert.deepEqual(pairs('周杰倫\t告白氣球\n田馥甄\t小幸運\n江蕙\t家後\n林小安\t新的歌'),[want[0],want[1],['家後','江蕙'],want[2]],'沒有標題列也分得出哪一欄是歌手');
 const old=read('歌名｜歌手｜語言｜歌手類型｜標籤｜新練｜主播碎碎念｜版本\n告白氣球｜周杰倫｜國語｜男歌手｜抒情、甜｜是｜最愛這首｜\n新的歌｜林小安｜粵語｜女歌手｜｜｜｜DJ版').rows;
 assert.deepEqual([old[0].lang,old[0].type,old[0].tags,old[0].isNew,old[0].murmur],['華語','男歌手',['抒情','甜'],true,'最愛這首']);assert.deepEqual([old[1].lang,old[1].type,old[1].version],['粵語','女歌手','DJ版']);
 assert.deepEqual(pairs('歌手\t歌名\n周杰倫\t告白氣球\n\t晴天\n\t稻香\n田馥甄\t小幸運'),[['告白氣球','周杰倫'],['晴天','周杰倫'],['稻香','周杰倫'],['小幸運','田馥甄']]);
 assert.deepEqual(read('國語\t台語\n告白氣球\t家後\n小幸運\t落雨聲\n晴天\t沒聽過的').rows.map(r=>[r.title,r.lang]),[['告白氣球','華語'],['小幸運','華語'],['晴天','華語'],['家後','台語'],['落雨聲','台語'],['沒聽過的','台語']]);
});
test('翻唱、DJ 版、現場版挑出來；同一首貼兩次只算一次',()=>{
 const v=text=>{const r=read(text).rows[0];return [r.title,r.artist,r.version];};
 assert.deepEqual(v('離人 林志炫（cover張學友）'),['離人','林志炫','翻唱']);assert.deepEqual(v('離人 林志炫cover.張學友'),['離人','林志炫','翻唱']);assert.deepEqual(v('大風吹(DJ版) 王赫野'),['大風吹','王赫野','DJ版']);assert.deepEqual(v('告白氣球 周杰倫 Live'),['告白氣球','周杰倫','現場版']);assert.deepEqual(v('離人（原唱：張學友）'),['離人','張學友',''],'只寫原唱的，原唱就是歌手');
 const twice=read('告白氣球 周杰倫\n晴天 周杰倫\n周杰倫 告白氣球').rows;assert.deepEqual([twice.length,twice[0].times],[2,2]);
 assert.deepEqual([versionOf('原版'),versionOf('Remix'),versionOf('可愛版'),versionOf('抒情')],['','DJ版','可愛版',null]);assert.deepEqual([metaOf('華語女歌手'),metaOf('台語歌'),metaOf('小幸運')],[{lang:'華語',type:'女歌手'},{lang:'台語'},null]);
});

const mine=[{title:'晴天',artist:'周杰倫',version:'',catalogVariantId:id(1)},{title:'自己寫的歌',artist:'小新'}],sort=createSongSorter(index,mine),put=(title,artist='',more={})=>sort({title,artist,version:'',...more});
test('分堆：曲庫有的直接接上，打錯字、別人唱的、沒寫歌手的拿出來問，歌本已經有的跳過',()=>{
 const same=(...a)=>{const r=put(...a);return [r.state,r.match?.title,r.match?.artist,!!r.filled];};
 assert.deepEqual(same('告白氣球','周杰倫'),['same','告白氣球','周杰倫',false]);assert.deepEqual(same('告白气球','周杰伦'),['same','告白氣球','周杰倫',false],'簡體字');assert.deepEqual(same('情非得已','瘐澄慶'),['same','情非得已','庾澄慶',false],'改過一次的錯字');assert.deepEqual(same('聽海','aMEI張惠妹'),['same','聽海','張惠妹',false]);
 assert.deepEqual(same('小酒窩','林俊傑'),['same','小酒窩','林俊傑/蔡卓妍',false],'合唱只寫一位');assert.deepEqual(same('小幸運'),['same','小幸運','田馥甄',true],'只寫歌名，曲庫只有一位唱 → 補上歌手');
 const ask=(...a)=>{const r=put(...a);return [r.state,r.why,r.options.map(o=>o.title+'-'+o.artist)];};
 assert.deepEqual(ask('告白汽球','周杰倫'),['ask','title',['告白氣球-周杰倫']]);assert.deepEqual(ask('唯舞','蔡依林'),['ask','others',['唯舞-安心亞']],'同歌名、別人唱的不會硬接');assert.deepEqual(ask('甲乙丙丁','李佳微'),['ask','singer',['甲乙丙丁-李佳薇']]);assert.deepEqual(ask('勇氣'),['ask','which',['勇氣-梁靜茹','勇氣-棉子']],'比較多主播在唱的排前面');assert.deepEqual(ask('沒人聽過的歌'),['ask','artist',[]]);
 assert.equal(put('晴天','周杰倫').state,'have');assert.equal(put('自己寫的歌','小新').state,'have');assert.equal(put('自己寫的歌').state,'have');assert.equal(put('沒人聽過的歌','林小安').state,'new');
});
test('分堆：版本不一樣就是另一首；翻唱只是註明，同一位歌手的算同一首',()=>{
 assert.equal(put('大風吹','王赫野').match.version,'');assert.equal(put('大風吹','王赫野',{version:'DJ版'}).match.version,'DJ版');assert.equal(put('離人','林志炫').match.version,'翻唱');assert.equal(put('離人','林志炫',{version:'翻唱'}).state,'same');
 const dj=put('告白氣球','周杰倫',{version:'DJ版'});assert.deepEqual([dj.state,dj.version,dj.near.title],['new',true,'告白氣球']);assert.equal(put('晴天','周杰倫',{version:'現場版'}).state,'new','歌本有原版，現場版還是可以加');
});
test('新歌的語言、歌手類型：先照她寫的，再看文字，再看這位歌手平常唱什麼',()=>{
 const g=(title,artist,more={})=>{const d=guessDetails({title,artist,lang:'',type:'',...more},index);return [d.lang,d.type];};
 assert.deepEqual(g('新的台語歌','江蕙'),['台語','女歌手']);assert.deepEqual(g('新歌','周杰倫'),['華語','男歌手']);assert.deepEqual(g('Lemon の歌','某人'),['日語','其他']);assert.deepEqual(g('사랑','某人'),['韓語','其他']);assert.deepEqual(g('Hello','Adele'),['英語','其他']);assert.deepEqual(g('新歌','江蕙',{lang:'粵語',type:'男歌手'}),['粵語','男歌手']);
 assert.equal(officialArtist('aMEI張惠妹',index),'張惠妹');assert.equal(officialArtist('林俊傑＆蔡卓妍',index),'林俊傑/蔡卓妍');assert.equal(officialArtist('林小安 & 某人',index),'林小安 & 某人','不認識的不動');
});
test('空的、只有符號、亂貼的不會出錯',()=>{
 for(const text of ['','\n\n','-----\n=====','https://example.com/list','共 312 首'])assert.deepEqual(read(text).rows,[],JSON.stringify(text));
 assert.equal(read('大家好我是新來的主播，今天想分享一下最近生活裡面發生的一些小事情還有心情').rows.every(r=>r.odd),true);assert.deepEqual(read('\ufeff小幸運\u3000田馥甄\r\n\r\n\u200b晴天 周杰倫\r').rows.map(r=>r.title),['小幸運','晴天']);
});
