// Demand-driven keyset reads: publish the cursor only after the entire batch succeeds.
const timeKey=value=>{
 const ms=Date.parse(value);
 if(!Number.isFinite(ms))throw Error('通知時間不正確');
 const fraction=String(value).match(/\.(\d+)(?:Z|[+-]\d\d(?::?\d\d)?)$/i)?.[1]||'';
 return BigInt(ms)*1000n+BigInt(fraction.padEnd(6,'0').slice(3,6));
};
const newer=(a,b)=>timeKey(a.created_at)>timeKey(b.created_at)||(timeKey(a.created_at)===timeKey(b.created_at)&&a.id>b.id);
export function createNoticeDelta(){
 let cursor=null,revision=0;
 return {
  reset(){cursor=null;revision++;},
  seed(rows){if(cursor)return;for(const row of rows){if(row?.id&&row.created_at&&(!cursor||newer(row,cursor)))cursor={id:row.id,created_at:row.created_at};}},
  // 1.3-ONCE.1 剛拿到的這一頁已經接得到上次看到的那一則（中間沒有漏）：直接用這一頁的，不用再問一次。接不到回 null，照原本去問
  take(rows){
   const at=cursor?rows.findIndex(row=>row?.id===cursor.id):-1;if(at<0)return null;
   const fresh=rows.slice(0,at).filter(row=>row?.id&&row.created_at&&newer(row,cursor)).reverse();
   if(fresh.length){const last=fresh[fresh.length-1];cursor={id:last.id,created_at:last.created_at};}
   return fresh;
  },
  async read(api,valid){
   if(!cursor)return {rows:[],more:false};
   const generation=revision,rows=[];let next={...cursor};
   const finish=more=>{if(generation!==revision||!valid())return {rows:[],more:false};cursor=next;return {rows,more};};
   for(let page=0;page<4;page++){
    const result=await api({op:'noticeDelta',afterTime:next.created_at,afterId:next.id});
    if(generation!==revision||!valid())return {rows:[],more:false};
    if(!Array.isArray(result)||result.length>51)throw Error('通知同步結果不正確');
    for(const row of result){if(!row?.id||!row.created_at||!newer(row,next))throw Error('通知同步游標未前進');next={id:row.id,created_at:row.created_at};}
    rows.push(...result);
    if(result.length<51)return finish(false);
   }
   return finish(true);
  }
 };
}
