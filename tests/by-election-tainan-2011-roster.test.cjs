'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),v=require('../scripts/by-election-tainan-2011-roster-audit.cjs');
const d=JSON.parse(fs.readFileSync(v.returns)),p=JSON.parse(fs.readFileSync(v.file));
test('Tainan March 2011 exact roster, not geometry',()=>{assert.equal(v.verify(d,p).administrativeUnits,99);assert.deepEqual(v.verify(d,p).fields,['election_date_roster']);assert.equal(v.verify(d,p).mapRenderable,false)});
test('Reject duplicate roster code or altered exact source key',()=>{let bad=structuredClone(p);bad.rows[0][0]=bad.rows[1][0];assert.throws(()=>v.verify(d,bad));bad=structuredClone(p);bad.rows[0][5]=bad.rows[1][5];assert.throws(()=>v.verify(d,bad))});
