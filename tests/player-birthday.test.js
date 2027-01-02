// 1.3-BDAY 主播也能改玩家生日，玩家第一次還是要自己填（雙重確認）
import test from 'node:test';import assert from 'node:assert/strict';
import {empty,mutate,publicView} from '../src/core.js';
import {prepareManagerAction,authorizeManagerOperation,coreActor,managementView} from '../src/access-policy.js';
import {birthdayEditHtml,birthdayEditValue,upcomingBirthdays,mdText} from '../src/birthday.js';
import {welcomeNeeds} from '../src/welcome.js';
import {eventDescription} from '../src/catalog-tools.js';
const t='2027-01-02T12:00:00Z',streamer={role:'streamer_admin',streamer_id:'papa'};
const start=()=>mutate(empty(),{type:'player',data:{name:'測試人員',ids:['id-1'],password:'secret',note:'備註'},streamer:'papa'},{role:'admin'},t);
const host=(s,data)=>{const action={type:'player',data,streamer:'papa'};authorizeManagerOperation(streamer,{op:'mutate',action},'papa');return mutate(s,prepareManagerAction(streamer,action,s),coreActor(streamer),t);};
const self=(s,data)=>mutate(s,{type:'self',data,streamer:'papa'},{role:'player',playerId:s.players[0].playerId},t);
const row=(s,who)=>publicView(s,who,t,'papa').players[0],mine=s=>row(s,{role:'player',playerId:s.players[0].playerId});
const edit=(s,birthday)=>host(s,{playerId:s.players[0].playerId,name:'測試人員',birthday});
test('主播先填：生日馬上生效，但玩家第一次進來還是會被問',()=>{
 const s=edit(start(),'08-15');assert.equal(s.players[0].birthday,'08-15');assert.equal(s.players[0].birthdayAsk,true);
 assert.equal(s.players[0].password,'secret');assert.equal(s.players[0].note,'備註');
 const me=mine(s);assert.equal(me.birthday,'08-15');assert.equal(me.birthdayAsk,true);
 assert.equal(welcomeNeeds({birthday:me.birthday,ask:me.birthdayAsk,localDone:false}).needBirthday,true);
 const view=managementView(publicView(s,coreActor(streamer),t,'papa'),streamer).players[0];assert.equal(view.birthdayAsk,true);assert.equal(view.password,undefined);
 assert.equal(edit(s,'08-16').players[0].birthdayAsk,true,'主播再改，還是要等玩家自己填');
});
test('玩家自己填過就不再問；不一樣以玩家的為準；之後主播改了直接換掉',()=>{
 let s=self(edit(start(),'08-15'),{birthday:'08-16',welcomeDone:true});assert.equal(s.players[0].birthday,'08-16');assert.equal('birthdayAsk' in s.players[0],false);
 assert.equal('birthdayAsk' in mine(s),false);assert.equal(welcomeNeeds({birthday:mine(s).birthday,localDone:false}).needBirthday,false);
 s=edit(s,'08-17');assert.equal(s.players[0].birthday,'08-17');assert.equal('birthdayAsk' in s.players[0],false);
});
test('以前自己填過的玩家、沒填過的玩家都照舊',()=>{
 let s=self(start(),{birthday:'03-04'});assert.equal('birthdayAsk' in s.players[0],false);
 assert.equal(welcomeNeeds({birthday:'',localDone:false}).needBirthday,true);assert.equal(welcomeNeeds({birthday:'',localDone:true}).needBirthday,false);assert.equal(welcomeNeeds({birthday:'03-04',localDone:false}).needBirthday,false);
 assert.equal(JSON.stringify(mine(s)).includes('birthdayAsk'),false);
});
test('只改名字不會動到生日，也不會把玩家剛填的蓋掉',()=>{
 const s=self(start(),{birthday:'03-04'}),next=host(s,{playerId:s.players[0].playerId,name:'改名'});assert.equal(next.players[0].birthday,'03-04');assert.equal(next.players[0].name,'改名');
 const action=prepareManagerAction(streamer,{type:'player',data:{playerId:s.players[0].playerId,name:'改名'}},s);assert.equal('birthday' in action.data,false);
});
test('不存在的日期、亂填都擋下來；玩家自己填過的不能清空，主播填錯人可以清掉',()=>{
 const s=start(),before=structuredClone(s);
 for(const bad of ['02-30','13-01','00-10','8-15','2000-08-15',null,true,{},'08-15 '])assert.throws(()=>edit(s,bad),/生日格式不正確|日期不存在/,String(bad));
 assert.deepEqual(s,before);assert.equal(edit(s,'02-29').players[0].birthday,'02-29');
 const cleared=edit(edit(s,'08-15'),'');assert.equal('birthday' in cleared.players[0],false);assert.equal('birthdayAsk' in cleared.players[0],false);
 assert.throws(()=>edit(self(s,{birthday:'03-04'}),''),/不能清空/);
});
test('別人看不到這個記號，玩家也不能自己送',()=>{
 const s=edit(start(),'08-15');assert.equal(JSON.stringify(publicView(s,null,t,'papa')).includes('birthdayAsk'),false);
 assert.equal(self(s,{birthdayAsk:false,name:'改名'}).players[0].birthdayAsk,true);assert.throws(()=>host(s,{playerId:s.players[0].playerId,name:'x',birthdayAsk:false}),/只能修改/);
});
test('「最近要生日」照新的日期算，測試帳號照舊不列',()=>{
 const s=edit(start(),'01-05');assert.equal(upcomingBirthdays(s.players,Date.parse(t))[0].days,3);
 assert.equal(upcomingBirthdays([{...s.players[0],test:true}],Date.parse(t)).length,0);
});
test('編輯視窗：沒改不送、改了才送、只選一半會講',()=>{
 const f=(m,d)=>new Map([['pbM',String(m)],['pbD',String(d)]]);
 assert.equal(birthdayEditValue(f('',''),{}),undefined);assert.equal(birthdayEditValue(f(8,15),{}),'08-15');assert.equal(birthdayEditValue(f(8,15),{birthday:'08-15'}),undefined);
 assert.equal(birthdayEditValue(f('',''),{birthday:'08-15',birthdayAsk:true}),'');
 assert.throws(()=>birthdayEditValue(f(8,''),{}),/月和日都要選/);assert.throws(()=>birthdayEditValue(f(2,30),{}),/2 月沒有 30 日/);
 const mineFilled=birthdayEditHtml({birthday:'08-15'}),hostFilled=birthdayEditHtml({birthday:'08-15',birthdayAsk:true});
 assert.ok(!mineFilled.includes('value=""'));assert.ok(hostFilled.includes('value=""'));assert.ok(hostFilled.includes('第一次進來'));assert.equal(mdText('08-05'),'8 月 5 日');
});
test('操作紀錄看得出誰把生日改成幾號',()=>{
 const text=eventDescription({entity_kind:'players',action:'player',actor_role:'streamer_admin',actor_display_name_snapshot:'甲主播',before_data:{name:'小明',birthday:'08-14'},after_data:{name:'小明',birthday:'08-15'}});
 assert.equal(text,'甲主播編輯玩家小明的基本資料（生日 8/14 → 8/15）');
 assert.equal(eventDescription({entity_kind:'players',action:'player',actor_role:'streamer_admin',actor_display_name_snapshot:'甲主播',before_data:{name:'小明'},after_data:{name:'小明'}}),'甲主播編輯玩家小明的基本資料');
});
