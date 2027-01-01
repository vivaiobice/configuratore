import test from 'node:test';
import assert from 'node:assert/strict';
import * as budgets from '../src/terrain-budget.js';

test('native cut verification carries worker charges and permits only its fixed additional allowance',()=>{
 assert.equal(typeof budgets.createTerrainCutVerificationBudget,'function');
 const budget=budgets.createTerrainCutVerificationBudget({initialNodeCount:361421,deadlineMs:24000,clock:()=>0});
 assert.equal(budget.usage().nodeCount,361421);
 budget.check(200000);assert.equal(budget.usage().nodeCount,561421);
 assert.throws(()=>budget.check(1),{status:'budget-exceeded',budgetReason:'work'});
});

test('verification never grants more computation work or additional wall time',()=>{
 const worker=budgets.createTerrainBudget({kind:'cut',clock:()=>0});
 worker.check(500000);assert.throws(()=>worker.check(1),{status:'budget-exceeded',budgetReason:'work'});
 let now=0;const verification=budgets.createTerrainCutVerificationBudget({initialNodeCount:499999,deadlineMs:12,clock:()=>now});
 verification.check(1);assert.equal(verification.usage().nodeCount,500000);
 now=12;assert.throws(()=>verification.check(),{status:'budget-exceeded',budgetReason:'time'});
});

test('verification requires bounded authentic worker usage and a finite remaining deadline',()=>{
 for(const initialNodeCount of [-1,.5,NaN,Infinity,500001,'1',null,undefined]){
  assert.throws(()=>budgets.createTerrainCutVerificationBudget({initialNodeCount,deadlineMs:1,clock:()=>0}),RangeError);
 }
 for(const deadlineMs of [-1,NaN,Infinity,60001,null,undefined]){
  assert.throws(()=>budgets.createTerrainCutVerificationBudget({initialNodeCount:1,deadlineMs,clock:()=>0}),RangeError);
 }
 const zero=budgets.createTerrainCutVerificationBudget({initialNodeCount:0,deadlineMs:0,clock:()=>0});
 assert.throws(()=>zero.check(),{status:'budget-exceeded',budgetReason:'time'});
});
