// party-api 部署時跟 webpush.ts 一起放進函式：給小阿碧比對同音字（12.24-ABI.4 起）。
import {pinyin} from 'npm:pinyin-pro@3.29.5';
globalThis.__papaPinyin=(c:string)=>pinyin(String(c),{toneType:'none'});
