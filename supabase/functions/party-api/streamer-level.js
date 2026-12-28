// 主播三種狀態：open 已開通、trial 還沒開通（只開待播頁）、closed 停用。
// 還沒開通的主播本人只能用下面這些；沒列到的一律擋，之後新加的功能預設也是鎖住。
export const LOCKED_MESSAGE='這個功能還沒開通，請找總裁開通';
const allowed=new Set([
 // 登入、換裝置、看自己的待播頁
 'read','roomSyncHead','login','logout','streamerLogin','adminLogin','refreshAdmin','changeManagerPassword','platformManagementSession',
 'deviceStart','deviceRegister','deviceRefresh','deviceLogout','deviceSwitchSpace','deviceSpacePreferences','spaces','spaceEntry','spaceResolve',
 'entryLegacyRooms','portalDirectory','publicHallTheme','visitPing','joinCreate','joinStatus',
 // 提醒跟推播
 'messageCenter','messageCenterCounts','messageCenterRead','messageCenterPreferences','notifications','noticeDelta','noticeRead','noticePreferences','noticeTest','noticeTarget',
 'pushKey','pushDiagnostic','pushSubscribe','pushUnsubscribe','nativePushRegister','nativePushDisable','annFeed','annRead',
 // 星座運勢；玩雪、小遊戲在下面用開頭判斷
 'zodiacDaily','catFound']);
export const trialAllows=body=>{const op=body?.op;return allowed.has(op)||typeof op==='string'&&/^(snow|game)[A-Z][A-Za-z]*$/.test(op);};
export function roomLevel(room){return !room?'closed':room.active!==false?'open':room.trial===true?'trial':'closed';}
export const LEVEL_MESSAGES={STREAMER_LEVEL_INVALID:'開通狀態不正確',STREAMER_NOT_FOUND:'找不到這位主播，請重新整理',STREAMER_ARCHIVED:'這位主播已封存，請先還原',STREAMER_PROTECTED:'怕怕的主頁不能關'};
// 總裁按「開通」「改回還沒開通」「停用」。
export async function saveStreamerLevel(api,body,subject){
 if(!subject)throw Error('平台管理中心僅限總裁帳號');
 if(typeof body.streamerId!=='string'||!body.streamerId||body.streamerId.length>200||!['open','trial','closed'].includes(body.level))throw Error('開通狀態不正確');
 const result=await api('/rest/v1/rpc/papa_streamer_open_level',{subject,requested_streamer:body.streamerId,requested_level:body.level});
 if(result?.streamerId!==body.streamerId||result.level!==body.level)throw Error('開通狀態尚未確認，請重新整理');
 return {streamerId:result.streamerId,name:result.name,before:result.before,level:result.level};
}
