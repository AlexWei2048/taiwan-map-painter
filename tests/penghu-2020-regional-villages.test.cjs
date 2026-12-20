'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../history-village-core.js'),V=require('../scripts/village-reconciliation.cjs');
const s=require('../assets/village-elections/2020-legislative-regional/10016.json');
test('official 96 villages reconcile to six towns and county',()=>{assert.deepEqual(C.validate(s),[]);const r=V.reconcile(s);assert.deepEqual(r.issues,[]);assert.equal(r.checks,49);assert.equal(s.units.length,96);assert.equal(s.mapRenderable,false)});
test('an changed parent vote or geometry gate fails the receipt',()=>{const a=structuredClone(s);a.mapRenderable=true;assert.ok(V.reconcile(a).issues.some(z=>z.field==='stable_scope_or_roster'));a.mapRenderable=false;a.units[0].votes[0][1]++;assert.ok(V.reconcile(a).issues.length);assert.equal(C.geometryLabel({status:'boundary_pending'}),'当届边界待核')});
