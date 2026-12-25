import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
const fn=prefix=>source.split(/\r?\n/).find(l=>l.startsWith(prefix));
test('all / missing / added preserve independent pages and selected rows',()=>{
 const view={membership:'missing',membershipViews:new Map(),page:3,selected:new Set(['v']),selectedRows:new Map([['v',{}]]),generation:0};
 const c=vm.createContext({view});vm.runInContext(fn('function switchCatalogMembership('),c);
 vm.runInContext("switchCatalogMembership(view,'all')",c);assert.equal(view.membership,'all');assert.equal(view.page,0);assert.equal(view.selected.size,0);
 vm.runInContext("switchCatalogMembership(view,'added');switchCatalogMembership(view,'missing')",c);assert.equal(view.page,3);assert.ok(view.selected.has('v'));
});
