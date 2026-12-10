// 12.11-ABI.1 會動的阿碧：畫面全部是怕怕提供的阿碧原圖（不另外畫）。
// 正面這張拆成尾巴／身體／頭三層，頭有睜眼、眨眼、張嘴三格；其他表情各用一整張。只切換透明度與輕微晃動，不用影片。
// 表情：idle 平常、hello 打招呼、think 想事情、talk 說話、happy 找到歌、smile 摸摸、care 關心。
const base=new URL('../assets/abi/',import.meta.url).href;
const img=(name,cls,w,h,lazy)=>'<img class="'+cls+'" src="'+base+name+'.webp?v=2" alt="" width="'+w+'" height="'+h+'" draggable="false"'+(lazy?' decoding="async"':'')+'>';
export function catHtml({mood='idle',part='full',cls=''}={}){
 if(part==='head')return '<span class="abi-face '+cls+'" aria-hidden="true">'+img('face','af-open',180,190)+(cls==='still'?'':img('face-blink','af-blink',180,190))+'</span>';
 const pose=n=>img(n,'ac-pose ac-'+n,390,492,true);
 return '<span class="abi-cat '+cls+'" data-mood="'+mood+'" aria-hidden="true"><span class="ac-front">'+img('tail','ac-tail',390,492)+img('body','ac-body',390,492)+
  '<span class="ac-head">'+img('head','ac-h',390,492)+img('head-blink','ac-h ac-blink',390,492)+img('head-talk','ac-h ac-talk',390,492)+'</span></span>'+pose('hello')+pose('think')+pose('happy')+pose('smile')+'</span>';
}
