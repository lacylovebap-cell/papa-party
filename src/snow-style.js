// 玩雪自己的樣式：放在 shadow root 裡，跟網站其他地方互不影響。顏色由 snow.js 照主播主題填進 --acc 等變數。
export const SNOW_CSS=`
:host{all:initial;--nav:0px;--safe:env(safe-area-inset-bottom,0px)}
*{box-sizing:border-box;min-width:0}
[hidden]{display:none!important}
.root{font:16px/1.6 "PingFang TC","Noto Sans TC","Microsoft JhengHei",system-ui,sans-serif;color:var(--text);-webkit-tap-highlight-color:transparent;text-align:left;-webkit-text-size-adjust:100%}
button,input{font:inherit;color:inherit;margin:0}
button{cursor:pointer;border:0;background:none;padding:0;white-space:nowrap}
button:focus-visible,input:focus-visible{outline:3px solid var(--acc);outline-offset:2px}
svg{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
b{color:var(--title)}
@media(max-width:700px){:host{--nav:calc(68px + var(--safe))}}
@media(max-width:700px) and (max-height:480px){:host{--nav:calc(56px + var(--safe))}}
/* 雪地 */
.stage{position:fixed;inset:auto 0 0;height:300px;z-index:7;pointer-events:none}
.on .stage{z-index:905;height:min(86dvh,640px)}
.on.build .stage{bottom:var(--nav);height:min(80dvh - var(--nav),620px)}
.stage>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.sky{opacity:0;-webkit-mask-image:linear-gradient(to top,#000 78%,transparent);mask-image:linear-gradient(to top,#000 78%,transparent)}
.on .sky{opacity:1;transition:opacity .25s}
.on .snow{pointer-events:auto;touch-action:none;-webkit-user-select:none;user-select:none}
.band{position:absolute;inset:auto 0 0;height:46px;pointer-events:auto;touch-action:pan-y;cursor:grab}
.on .band{pointer-events:none}
.tag{display:inline-flex;align-items:center;gap:5px;padding:3px 11px;border-radius:99px;background:var(--panel);border:1px solid var(--line);color:var(--title);font-size:13px;font-weight:700;line-height:1.5;white-space:nowrap}
.tag i,.who-is em{font-style:normal;font-size:11.5px;font-weight:700;padding:0 6px;border-radius:99px;background:var(--acc);color:var(--on)}
.say{position:relative;width:max-content;padding:4px 13px;border-radius:14px;background:#fff;color:#22345c;font-size:14.5px;font-weight:700;line-height:1.45;white-space:nowrap;box-shadow:0 3px 12px rgba(16,24,60,.28)}
.say::after{content:"";position:absolute;left:50%;top:100%;margin-left:-6px;border:6px solid transparent;border-top-color:#fff;border-bottom:0}
.stand{position:absolute;bottom:44px;pointer-events:none}
.stand .body{position:absolute;inset:0;width:100%;border-radius:20px;pointer-events:auto;touch-action:manipulation}
.over{position:absolute;left:50%;transform:translateX(-50%);display:grid;justify-items:center;gap:8px;pointer-events:none}
.stand .over{bottom:100%;padding-bottom:6px;transition:opacity .2s}
.plate{display:flex;gap:5px}
.stand .plate{width:max-content;max-width:calc(100vw - 16px);flex-wrap:wrap;justify-content:center}
.plate button{pointer-events:auto;min-height:32px;min-width:44px;justify-content:center;touch-action:manipulation}
.sunk .over{opacity:0}
.sunk .plate button{pointer-events:none}
.on .stand .body,.on .plate button,.build .stand{display:none}
.heart{width:15px;height:15px;stroke-width:2.4;flex:none}
[aria-pressed=true]>.heart{fill:#ff5d7d;stroke:#ff5d7d}
.tip{position:absolute;left:50%;bottom:6px;transform:translateX(-50%);margin:0;padding:5px 16px;border-radius:99px;background:#27406e;color:#fff;font-size:14.5px;font-weight:700;white-space:nowrap;box-shadow:0 6px 20px rgba(20,30,70,.35);animation:nudge 1.5s ease-in-out infinite alternate}
@keyframes nudge{from{transform:translateX(calc(-50% - 9px))}to{transform:translateX(calc(-50% + 9px))}}
.on .tip{display:none}
/* 堆雪時的視角按鈕：放大、縮小、看全身／回原本 */
.cam{display:none;position:absolute;right:8px;top:calc(var(--camtop,70px) + 40px);flex-direction:column;align-items:flex-end;gap:6px;pointer-events:auto}
.on.build .cam{display:flex}
.cam button{background:var(--panel);border:1px solid var(--line);box-shadow:0 4px 14px rgba(6,8,26,.28);touch-action:manipulation}
.cam .round{width:40px;height:40px}
.cam .chip{min-height:38px;padding:0 12px;font-size:14px}
.cam .chip.need{background:var(--acc);color:var(--on);border-color:transparent}
/* 這一個還能放多少：快滿才出現；2＝快滿了、3＝存不下 */
.room{display:none;position:absolute;left:max(8px,calc(50% - 380px));top:calc(var(--camtop,70px) + 40px);max-width:calc(100% - 130px);margin:0;padding:6px 13px;border-radius:99px;background:var(--panel);border:1px solid var(--line);color:var(--title);font-size:14px;font-weight:700;line-height:1.45;box-shadow:0 4px 14px rgba(6,8,26,.28);pointer-events:none}
.on.build .room{display:block}
.room[data-lv="2"]{background:#ffd35c;border-color:#ffd35c;color:#3a2600}
.room[data-lv="3"]{background:#d8344f;border-color:#d8344f;color:#fff}
/* 工具 */
.deck{display:none;position:absolute;inset:0 0 auto;margin:0 auto;width:min(100% - 16px,760px);padding:6px;border-radius:22px;background:var(--panel);border:1px solid var(--line);pointer-events:auto;box-shadow:0 10px 30px rgba(6,8,26,.35)}
.build .tools-deck,.fight .ring{display:block}
.acts{display:flex;align-items:center;gap:4px}
.acts .gap{flex:1}
.chip{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 13px;border-radius:99px;color:var(--title);font-size:14.5px;font-weight:700;background:color-mix(in srgb,var(--title) 9%,transparent)}
.chip[aria-disabled=true]{color:color-mix(in srgb,var(--title) 45%,transparent)}
.go{min-height:40px;padding:0 18px;border-radius:99px;background:var(--acc);color:var(--on);font-weight:800}
.go:disabled{opacity:.6}
.round{flex:none;width:42px;height:42px;border-radius:50%;display:grid;place-items:center;color:var(--title)}
.round svg{width:21px;height:21px}
.opts{display:flex;align-items:center;gap:6px;overflow-x:auto;scrollbar-width:none;padding:6px 2px 0}
.opts .chip{flex:none}
.opts button.dot{flex:none;width:36px;height:40px;display:grid;place-items:center}
.dot::before{content:"";width:25px;height:25px;border-radius:50%;background:var(--c);box-shadow:0 0 0 1px color-mix(in srgb,var(--title) 35%,transparent)}
.dot[aria-pressed=true]::before{box-shadow:0 0 0 2px var(--panel),0 0 0 4px var(--title)}
.opts button.pen{flex:none;width:42px;height:40px;border-radius:12px;display:grid;place-items:center}
.pen::before{content:"";width:var(--d);height:var(--d);border-radius:50%;background:var(--title)}
.pen[aria-pressed=true]{background:color-mix(in srgb,var(--acc) 34%,transparent)}
.opts hr{flex:none;width:1px;height:26px;border:0;margin:0 4px;background:var(--line)}
.opts button.part{flex:none;width:66px;padding:4px 2px;border-radius:14px;border:2px solid transparent;background:color-mix(in srgb,var(--title) 7%,transparent);color:var(--title);font-size:12.5px;line-height:1.3;text-align:center;touch-action:pan-x}
.part canvas{display:block;width:40px;height:40px;margin:0 auto 1px;border-radius:10px;background:#dfe8f8;pointer-events:none}
.part[aria-pressed=true]{border-color:var(--acc);background:color-mix(in srgb,var(--acc) 22%,transparent)}
.tools{display:grid;grid-template-columns:repeat(5,1fr);gap:2px}
.tools button{min-height:58px;padding:6px 2px 4px;border-radius:14px;color:var(--title);font-size:12.5px;font-weight:700;line-height:1.3}
.tools svg{display:block;width:24px;height:24px;margin:0 auto 1px}
.tools button[aria-pressed=true]{background:var(--acc);color:var(--on)}
.ring{padding:8px 8px 8px 14px}
.ring p{flex:1;margin:0;line-height:1.4;font-size:14px}
.ring b{display:block;font-size:17px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* 名字下面只有一句；放不下就只留後半「再幾下掉一顆」 */
.ring .left{display:flex;flex-wrap:wrap;align-content:flex-end;height:1.5em;overflow:hidden;font-size:14.5px;line-height:1.5;font-weight:700}
.left span{white-space:nowrap}
.drop{padding:2px 10px;border-radius:99px;background:var(--panel);border:1px solid var(--line);color:var(--title);font-size:12px;font-weight:700;line-height:1.5;white-space:nowrap}
.ring .opts{padding-top:8px}
@media(max-width:480px){.ring .opts{gap:4px}.ring .opts .chip{flex:1 0 auto;justify-content:center;padding:0 5px;font-size:13px}}
@media(max-width:700px){.tools{position:fixed;inset:auto 0 0;height:var(--nav);padding:4px 6px calc(4px + var(--safe));background:var(--panel);border-top:1px solid var(--line)}}
@media(min-width:701px){.tools{padding-bottom:4px}.tools button{min-height:44px;display:flex;align-items:center;justify-content:center;gap:7px;font-size:14.5px}.tools svg{margin:0}}
.hint{display:none;position:absolute;left:50%;top:var(--deck,150px);transform:translateX(-50%);width:max-content;max-width:calc(100% - 24px);margin:0;padding:5px 15px;border-radius:99px;background:rgba(18,22,48,.86);color:#fff;font-size:14.5px;text-align:center}
.on .hint:not(:empty){display:block}
@media(max-width:360px){.chip{padding:0 9px;font-size:14px}.go{padding:0 13px}.round{width:36px}}
@media(max-height:480px){.on .stage{height:96dvh}.on.build .stage{height:calc(96dvh - var(--nav))}.hint{display:none!important}}
/* 手機橫放：工具放左邊一欄，右邊整片留給雪 */
@media(max-height:480px) and (min-width:600px){.room{left:332px}.deck{inset:0 auto auto 8px;width:316px;max-height:calc(100% - 8px);overflow-y:auto;scrollbar-width:none}.tools button{display:block;min-height:50px;padding:5px 0 3px;font-size:12px}.tools svg{margin:0 auto 1px;width:21px;height:21px}.tools-deck .acts .chip{padding:0 10px;font-size:13.5px}.tools-deck .acts .go{padding:0 14px}.row1,.row2,.ring .opts{flex-wrap:wrap}.row2{overflow:visible}.row2 .part{width:56px;font-size:11.5px;touch-action:pan-y}.row2 .part canvas{width:34px;height:34px}}
/* 視窗 */
dialog{position:fixed;inset:auto 0 0;margin:0 auto;padding:0;border:1px solid var(--line);border-bottom:0;color:var(--text);background:var(--panel);overflow:hidden}
dialog::backdrop{background:rgba(5,7,18,.55)}
.sheet[open]{display:flex;flex-direction:column;width:min(100%,1080px);max-width:none;height:min(90dvh,740px);max-height:none;border-radius:26px 26px 0 0;animation:rise .34s cubic-bezier(.2,.9,.3,1)}
.sheet.small[open]{width:min(100%,560px);height:auto;max-height:90dvh}
@keyframes rise{from{transform:translateY(60px);opacity:0}}
.bar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 9px 9px 12px}
.bar h2{margin:0 0 0 6px;font-size:19px;line-height:1.4;color:var(--title);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tabs{display:flex;gap:4px;overflow-x:auto;scrollbar-width:none}
.tabs button{min-height:42px;padding:0 14px;border-radius:99px;color:var(--title);font-weight:700}
.tabs button[aria-selected=true]{background:var(--acc);color:var(--on)}
@media(max-width:430px){.bar{padding-left:8px;gap:4px}.tabs{gap:2px}.tabs button{padding:0 9px;font-size:14.5px}}
.all{position:relative;flex:1;min-height:0}
.all>canvas{position:absolute;inset:0;width:100%;height:100%}
.row{position:absolute;inset:0;display:flex;align-items:flex-end;overflow-x:auto;scroll-snap-type:x proximity;scrollbar-width:none;outline-offset:-3px}
.one{position:relative;flex:none;width:var(--w);height:100%;scroll-snap-align:center}
.one canvas{position:absolute;left:0;bottom:0;width:100%;height:100%;display:block}
.one .man{left:50%;width:var(--m);margin-left:calc(var(--m) / -2);pointer-events:none}
.one .over{z-index:1}
.one .flat{display:flex;align-items:center}
.past{pointer-events:auto;min-height:36px;padding:0 14px;border-radius:99px;background:var(--acc);color:var(--on);font-size:13.5px;font-weight:800;box-shadow:0 3px 12px rgba(10,16,44,.3);touch-action:manipulation}
.one .hold{position:absolute;inset:0 0 66px;width:100%;border-radius:18px;outline-offset:-3px}
.one .like{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);min-height:44px;padding:0 15px;font-size:15px;background:#fff;color:#22345c;border-color:#b9c9e6}
.like .heart{width:18px;height:18px}
.one.hop .man{animation:hop .5s ease}
@keyframes hop{35%{transform:translateY(-16px)}70%{transform:translateY(0) scaleY(.97)}}
.fly{position:fixed;z-index:30;width:20px;height:20px;color:#ff5d7d;pointer-events:none;animation:fly .9s ease-out forwards}
.fly svg{width:100%;height:100%;fill:currentColor}
@keyframes fly{to{transform:translate(var(--dx),-74px) scale(1.5);opacity:0}}
.arrow{position:absolute;bottom:40%;background:#27406e;color:#fff;box-shadow:0 4px 14px rgba(10,16,44,.3)}
.arrow.l{left:10px}.arrow.r{right:10px}
@media(hover:none){.arrow{display:none}}
.none{position:absolute;inset:0;display:grid;place-items:center;margin:0;padding:20px 20px 30%;color:var(--title);font-size:17px;font-weight:700;text-align:center;text-shadow:0 0 12px var(--panel)}
.foot{padding:12px 16px calc(12px + var(--safe));display:grid;gap:10px}
.foot p{margin:0;line-height:1.45;min-height:46px}.foot small{display:block;font-size:14px}
.btns{display:flex;gap:8px}
.btns:empty{display:none}
.btns>button{flex:1;min-height:46px;padding:0 10px;border-radius:99px;border:1px solid var(--line);color:var(--title);font-weight:700}
.btns>button.go{border:0;color:var(--on)}
.board{flex:1;min-height:0;overflow-y:auto;padding:0 14px 6px}
.lives{display:grid;gap:6px;padding:0 4px 8px}
.duo+.lives,.duo+.rule{margin-top:12px}
.life{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 8px;box-sizing:border-box;width:100%;min-height:44px;margin:0;padding:10px 14px;border-radius:14px;background:color-mix(in srgb,var(--title) 9%,transparent);font-size:14.5px;line-height:1.5;text-align:left;white-space:normal;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
.life b{color:var(--title)}
.life[aria-pressed=true]{background:var(--acc);color:var(--on)}
.life[aria-pressed=true] b{color:inherit}
.duo{display:flex;justify-content:center;gap:12px}
.duo .killer{position:absolute;left:50%;top:8px;transform:translateX(-50%);max-width:calc(100% - 12px);padding:4px 11px;border-radius:99px;background:#d8344f;color:#fff;font-size:13.5px;line-height:1.4;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.duo .killer.soft{background:var(--acc);color:var(--on)}
.duo figure{position:relative;margin:0;text-align:center;font-size:14px;line-height:1.45}
.duo canvas{display:block;border-radius:18px}
.duo figcaption{padding-top:6px}
.duo b{display:block;color:var(--title);font-size:16px}
.foot p .chip{margin-top:6px}
.toll{display:flex;align-items:center;justify-content:space-between;gap:10px;color:var(--title);font-weight:700}
.toll>span{word-break:keep-all;overflow-wrap:anywhere}
.toll .chip,.foot p .toll .chip{flex:none;margin:0;min-height:42px}
.more{display:grid;gap:5px;margin-top:8px;font-size:14.5px;line-height:1.45}
.more>span{padding-left:15px;position:relative}
.more>span::before{content:"";position:absolute;left:3px;top:.58em;width:5px;height:5px;border-radius:50%;background:var(--acc)}
.rule{margin:2px 6px 8px;font-size:14px}
.who-is{display:flex;align-items:center;gap:6px;font-size:16.5px;line-height:1.4}
.rk{display:grid;grid-template-columns:38px minmax(0,1fr) auto;align-items:center;gap:10px;width:100%;min-height:58px;padding:7px 12px 7px 8px;text-align:left;white-space:normal}
.rk+.rk{border-top:1px solid var(--line)}
.rk.me{border-radius:16px;border-color:transparent;background:color-mix(in srgb,var(--acc) 18%,transparent)}
.rk.me+.rk{border-color:transparent}
.no{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-weight:800;color:var(--title)}
.n1{background:#f6c94a;color:#3a2a00}.n2{background:#d3dae6;color:#26303f}.n3{background:#e0a476;color:#3b1e08}
.rk small{display:block;font-size:13.5px;line-height:1.4}
.rk strong{color:var(--title);font-size:18px;font-variant-numeric:tabular-nums;white-space:nowrap}
.rk .hit{min-height:42px;padding:0 15px;border-radius:99px;border:1px solid var(--line);color:var(--title);font-weight:700}
.pager{display:flex;align-items:center;justify-content:center;gap:8px;padding:10px 0 4px;color:var(--title);white-space:nowrap}
.pager input{width:52px;min-height:42px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--title);text-align:center}
.foot .pager{padding:0}
.keep{overflow-y:auto;margin:0;padding:0 16px calc(16px + var(--safe))}
.keep h3{margin:4px 0 8px;font-size:16px;line-height:1.5;color:var(--title)}
.picks{display:flex;gap:10px;overflow-x:auto;padding:3px 3px 8px;scrollbar-width:thin}
.picks button{flex:none;width:132px;padding:6px 6px 7px;border-radius:18px;border:2px solid var(--line);font-size:13.5px;line-height:1.35;white-space:normal;text-align:center;color:var(--text)}
.picks button[aria-checked=true]{border-color:var(--acc);background:color-mix(in srgb,var(--acc) 20%,transparent);color:var(--title)}
.picks canvas{display:block;width:116px;height:124px;margin-bottom:5px;border-radius:13px}
.picks b{display:block}
.keep label{display:block;margin:10px 0 6px;font-weight:700;color:var(--title)}
.field{display:flex;align-items:center;gap:10px;padding:0 14px;border-radius:16px;border:1px solid var(--line);background:var(--bg);color:var(--title)}
.field input{flex:1;min-height:50px;border:0;background:none;color:var(--title);font-size:17px;outline:0}
.field input::placeholder{color:color-mix(in srgb,var(--title) 62%,transparent);opacity:1}
.field:focus-within{outline:3px solid var(--acc);outline-offset:1px}
.sum{margin:12px 0}
.toobig{padding:10px 14px;border-radius:14px;background:#d8344f;color:#fff;font-weight:700;line-height:1.5}
.keep .go{width:100%;min-height:50px;font-size:17px}
.toast{position:fixed;inset:calc(env(safe-area-inset-top,0px) + 18px) auto auto 50%;transform:translateX(-50%);z-index:2147483000;width:max-content;max-width:calc(100% - 32px);margin:0;padding:11px 20px;border:0;border-radius:99px;background:#fff;color:#22345c;font-weight:700;box-shadow:0 8px 26px rgba(8,12,34,.4);text-align:center;pointer-events:none}
.toast:empty{display:none}
/* 教學 */
.card{inset:0;margin:auto;height:fit-content;width:min(100% - 32px,400px);max-width:none;max-height:94dvh;overflow-y:auto;padding:20px;border-radius:26px;border-bottom:1px solid var(--line)}
.card[open]{animation:rise .34s cubic-bezier(.2,.9,.3,1)}
.card h2{margin:0 0 12px;font-size:21px;line-height:1.3;color:var(--title);text-align:center}
.card ol{display:grid;gap:10px;margin:0 0 16px;padding:0;list-style:none}
.card li{display:grid;grid-template-columns:132px minmax(0,1fr);align-items:center;gap:14px}
.card canvas{display:block;width:132px;height:92px;border-radius:16px}
.card span{color:var(--title);font-size:16.5px;font-weight:700;line-height:1.5;white-space:pre-line}
.card .go{width:100%;min-height:50px;font-size:17px}
@media(max-width:360px){.card{padding:16px}.card li{grid-template-columns:112px minmax(0,1fr);gap:10px}.card canvas{width:112px;height:78px}.card span{font-size:15.5px}}
@media(max-height:480px){.sheet[open],.sheet.small[open]{height:96dvh;max-height:96dvh}.foot{grid-template-columns:1fr auto;align-items:center;padding:6px 14px}.btns>button{padding:0 20px}.card{width:min(100% - 32px,680px);padding:12px 16px}.card ol{grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin-bottom:10px}.card li{grid-template-columns:1fr;gap:6px}.card h2{margin-bottom:6px}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
`;
// 網站本身只加這兩條：玩的時候把右邊的泡泡先收起來；頁面最下面多留一點空，才不會被雪蓋住。
export const PAGE_CSS=`html.snow-on :is(.pm-fab,.abi-fab,.host-fab,#gm-bubble,.pm-panel,.abi-panel,.host-panel){visibility:hidden!important}
html.snow-ground body::after{content:"";display:block;height:46px}`;
