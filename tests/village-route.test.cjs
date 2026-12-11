const test=require('node:test');const assert=require('node:assert/strict');const {parse,format,canvasRoute}=require('../site-routing.js');
test('village canvas round-trips geographic scope without paint data',()=>{const r={mode:'free',level:'village',county:'台北市',villageTown:'63000010'};assert.deepEqual(canvasRoute(parse(format(r))),r)});
