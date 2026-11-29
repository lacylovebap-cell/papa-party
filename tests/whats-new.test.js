import test from 'node:test';import assert from 'node:assert/strict';
import {entriesFor,latestFor} from '../src/whats-new.js';
const L=[{id:'2026-11-30-a',date:'2026-11-30',aud:'player',title:'p',text:'t'},{id:'2026-11-30-b',date:'2026-11-30',aud:'streamer',title:'s',text:'t'},{id:'2026-11-20-c',date:'2026-11-20',aud:'player',title:'p2',text:'t'}];
test('players never see streamer entries',()=>{assert.ok(entriesFor('player',L).main.every(e=>e.aud==='player'));assert.equal(entriesFor('player',L).extra.length,0);});
test('streamer sees streamer first, players below',()=>{const r=entriesFor('streamer',L);assert.deepEqual(r.main.map(e=>e.aud),['streamer']);assert.equal(r.extra.length,2);});
test('popup is only the newest unseen entry',()=>{assert.equal(latestFor('player','',L).id,'2026-11-30-a');assert.equal(latestFor('player','2026-11-30-a',L),null);assert.equal(latestFor('streamer','',L).id,'2026-11-30-b');});
import {creditText} from '../src/whats-new.js';
test('credit line formats role, name and optional id',()=>{assert.equal(creditText({role:'玩家',name:'紫云',id:'123'}),'玩家 紫云（ID 123）');assert.equal(creditText({role:'主播',name:'素兒'}),'主播 素兒');assert.equal(creditText({name:'怕怕'}),'怕怕');assert.equal(creditText(null),'');});
