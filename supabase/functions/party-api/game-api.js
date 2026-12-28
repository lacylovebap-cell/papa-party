// 12.25-GAME.3 阿碧遊戲屋。出題與記帳都在資料庫函式裡；這裡只檢查輸入、用伺服器驗過的身分呼叫。
// 12.28-GAME.8 多一個 gameHint：買提示花罐子裡的 10 條小魚（伺服器扣）。
// 12.29-BOARD.1 多一個 gameName：自己在小魚榜上的名字要公開還是匿名。
// 12.29-MUSEUM.1 多一個 gameMuseum：歷史博物館列每款遊戲有誰玩過（只讀）。
export const GAME_OPS=new Set(['gameHome','gameStart','gameFinish','gameHint','gameName','gameMuseum']);
export const GAME_MESSAGES={GAME_ACTOR_INVALID:'請重新登入後再玩',GAME_INPUT_INVALID:'遊戲資料不正確',GAME_PLAYER_ONLY:'這個遊戲只有玩家端能玩',GAME_ROOM_INVALID:'這位主播的歌本暫時不能出題',GAME_ROUND_LIMIT:'今天玩好多局了，休息一下明天再來喵',GAME_NOT_ENOUGH_SONGS:'這個範圍的歌還不夠出題，換一個試試',GAME_ROUND_MISSING:'找不到這一局，請重新開始',GAME_SCORE_INVALID:'分數資料不正確',GAME_ROUND_EXPIRED:'這一局放太久了，請重新開始',GAME_FISH_SHORT:'小魚不夠喔，提示要 10 條',GAME_ROUND_DONE:'這一局已經結束了'};
const SPACE='space-001';
const GAMES=new Set(['sneak','who','image','emoji','cat','mask','cards','chain','find','work','year']);
const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);

export function createGameApi({api}){
 // 身分只取伺服器驗證過的 who，請求內容裡的帳號、玩家編號一律不看。
 function actor(who){
  if(!who?.accountId)throw Error('請先登入');
  if(who.spaceId&&who.spaceId!==SPACE)throw Error('這個空間還沒開放小遊戲');
  if(who.role==='player'){if(!who.playerId)throw Error('請先登入玩家');return {role:'player',account_id:who.accountId,player_id:who.playerId};}
  if(who.role==='streamer_admin')return {role:'streamer_admin',account_id:who.accountId,streamer_id:who.streamer_id||''};
  if(who.role==='super_admin')return {role:'super_admin',account_id:who.accountId,streamer_id:'papa'};
  throw Error('請先登入');
 }
 async function handle(who,b){
  const common={requested_space:SPACE,actor:actor(who)};
  if(b.op==='gameHome')return api('/rest/v1/rpc/papa_game_home',common);
  if(b.op==='gameMuseum')return api('/rest/v1/rpc/papa_game_museum',common);
  if(b.op==='gameStart'){
   const mode=b.mode??'',target=b.target??'';
   if(!GAMES.has(b.game)||!['','easy','hard'].includes(mode)||typeof target!=='string'||target.length>80)throw Error(GAME_MESSAGES.GAME_INPUT_INVALID);
   return api('/rest/v1/rpc/papa_game_round_start',{...common,game:b.game,mode,target});
  }
  if(b.op==='gameFinish'){
   if(!uuid(b.round)||!Number.isSafeInteger(b.score)||b.score<0||b.score>140)throw Error(GAME_MESSAGES.GAME_SCORE_INVALID);
   return api('/rest/v1/rpc/papa_game_round_finish',{...common,requested_round:b.round,final_score:b.score});
  }
  if(b.op==='gameName'){
   if(typeof b.hidden!=='boolean')throw Error(GAME_MESSAGES.GAME_INPUT_INVALID);
   return api('/rest/v1/rpc/papa_game_name_set',{...common,want_hidden:b.hidden});
  }
  if(b.op==='gameHint'){
   if(!uuid(b.round)||!Number.isSafeInteger(b.seat)||b.seat<0||b.seat>19||!['hint','cut','place'].includes(b.hint))throw Error(GAME_MESSAGES.GAME_INPUT_INVALID);
   return api('/rest/v1/rpc/papa_game_hint',{...common,requested_round:b.round,seat:b.seat,hint:b.hint});
  }
  throw Error(GAME_MESSAGES.GAME_INPUT_INVALID);
 }
 return {handle};
}
