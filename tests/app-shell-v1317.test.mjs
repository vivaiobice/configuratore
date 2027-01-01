import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
for(const mobile of [false,true])test(`real app shell boots ${mobile?'mobile':'desktop'} with global history and restores field creation`,()=>{
 const result=spawnSync(process.execPath,[fileURLToPath(new URL('./fixtures/app-shell-v1317.mjs',import.meta.url)),...(mobile?['--mobile']:[])],{encoding:'utf8',timeout:15000});assert.equal(result.status,0,result.stderr||result.stdout);const receipt=JSON.parse(result.stdout.trim().split('\n').at(-1));assert.equal(receipt.ok,true);assert.equal(receipt.historyAcrossFields,true);
});

test('closing the actual Curvatura window finishes map editing without losing the saved points',()=>{
 const result=spawnSync(process.execPath,[fileURLToPath(new URL('./fixtures/app-shell-v1317.mjs',import.meta.url)),'--curve'],{encoding:'utf8',timeout:15000});
 assert.equal(result.status,0,result.stderr||result.stdout);
 assert.equal(JSON.parse(result.stdout.trim().split('\n').at(-1)).curveClosePreservesPoints,true);
});
