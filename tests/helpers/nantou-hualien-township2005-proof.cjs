'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const proof=require('../../reports/research-handoffs/20261230-2005-nantou-hualien-township-sameday117/proof.json');
function priorSameDay2005Township(s){const {sameDay2005TownshipReference:pin,...old}=s;a.ok(['10008','10015'].includes(s.countyCode));a.equal(s.year,2005);a.equal(s.office,'township');a.equal(s.ballot,'regional');a.deepEqual(pin,proof.pins[s.countyCode]);a.equal(hash(JSON.stringify(old)+'\n'),pin.oldShardSHA256);a.equal(Object.keys(pin.unitCodes).length,s.countyCode==='10008'?60:57);return old;}
module.exports={priorSameDay2005Township};
