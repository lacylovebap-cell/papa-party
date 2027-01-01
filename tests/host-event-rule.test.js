// 1.2-RULE.1 活動「規則」只改樣子：標題五個、字和數字跟 12.27 那版一模一樣（分隔用的「：」「｜」改成版面）
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import {RULES, rulesHtml} from '../src/host-event.js';
const OLD = '骰子：金牌、全麥歌單（1–8 麥都刷）、冠歌、盲盒 10 連加總大於 25000，各有 1 次，骰 1 顆或骰 3 顆選一種。骰 1 顆：收集到 1、2、2、5 → 一鹿有你卡。其他數字算失敗，失敗 3 次可換 1 個數字。骰 3 顆：骰出 1、2、5 兩次，或失敗累積 12 次 → 一鹿有你卡；豹子 → 雙費半價 1 次（最多 10 首）。盲盒：開出 5000 以上 → 雙費半價 1 次；9990 以上 → 免雙費 1 次（都最多 10 首）。辦卡加碼骰 1 顆：1 再骰一次｜2 送 30 首存歌｜3 送 50 首存歌｜4 聲瑪 VIP 鑽金卡｜5 提歌權或至尊冠歌｜6 每月 25 號點歌雙費半價（無上限）。';
const bare = s => s.replace(/<[^>]+>/g, '').replace(/[\s：｜▴▾]/g, '').replace(/。$/, ''), all = ['骰子', '骰 1 顆', '骰 3 顆', '盲盒', '辦卡加碼'];
test('全部展開：字、數字、順序跟以前一模一樣', () => assert.equal(bare(rulesHtml(all)), bare(OLD)));
test('沒點開只有三個大標題', () => { assert.deepEqual(RULES.map(r => r[0]), ['骰子', '盲盒', '辦卡加碼']); assert.equal(bare(rulesHtml([])), '骰子盲盒辦卡加碼'); });
test('點骰子：說明和骰 1 顆、骰 3 顆兩個小標題放在一起，小標題點了才展開', () => { const h = rulesHtml(['骰子']); assert.deepEqual(RULES[0][2].map(r => r[0]), ['骰 1 顆', '骰 3 顆']); assert.equal((h.match(/class="s"/g) || []).length, 2); assert.ok(h.includes('25000') && !h.includes('收集到') && !h.includes('豹子')); const g = rulesHtml(['骰子', '骰 3 顆']); assert.ok(g.includes('豹子') && !g.includes('收集到')); assert.ok(!rulesHtml(['骰 1 顆']).includes('收集到'), '骰子收起來，裡面的就不顯示'); });
test('辦卡加碼 1～6 一個一格', () => assert.deepEqual([...rulesHtml(['辦卡加碼']).matchAll(/<li><b>(\d)<\/b>/g)].map(m => +m[1]), [1, 2, 3, 4, 5, 6]));
test('看板和主播活動頁用同一份規則', () => { const t = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), v = f => /host-event\.js\?v=([^'"]+)/.exec(t(f))[1]; assert.equal(v('src/host-page.js'), v('src/event-page.js')); });
