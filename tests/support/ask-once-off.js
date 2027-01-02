// 這些檔案測的是「一句一句問」的原本做法（1.3-ONCE.1 沒打開、或退回來的時候走的那條路）：把「一次問完」關著載入。
// 一次問完的那條路在 tests/ask-once.test.js 測，兩條路的結果在那裡對照。
import {stripTypeScriptTypes as strip} from 'node:module';
export const stripTypeScriptTypes=(code,...rest)=>strip(code.replace('let onceRest=0;','let onceRest=Infinity;'),...rest);
