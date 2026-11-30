// 玩家按過開啟通知後，重整不該再被歡迎彈窗要求開一次（2026-11-30 怕怕回報）。
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const n=readFileSync(new URL('../src/notifications.js',import.meta.url),'utf8');
test('綁定成功會在本機記住，重整後權限仍允許即視為已開啟；停用時忘記',()=>{
 assert.match(n,/boundDevice=key\+':'\+c\.deviceSessionId,rememberBound\(boundDevice\)/);
 assert.match(n,/boundDevice=bindingKey,rememberBound\(boundDevice\)/);
 assert.match(n,/const bound=permission\(\)==='granted'&&\(!!prefs\.pushEnabled&&boundDevice===key\+':'\+c\.deviceSessionId\|\|rememberedBound\(c\)\);/);
 assert.match(n,/forgetBound\(\);if\(sub\)await writePush\(\{op:'pushUnsubscribe'/);
});
