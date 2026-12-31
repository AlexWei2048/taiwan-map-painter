'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function priorYunlinTownship(s){const {yunlin2005Township93Reference:pin,...old}=s;a.equal(s.countyCode,'10009');a.equal(s.year,2005);a.equal(s.office,'township');a.equal(s.ballot,'regional');a.equal(pin.proofFile,'reports/research-handoffs/20261231-2005-yunlin-township-stable93/proof.json');a.equal(hash(fs.readFileSync(path.resolve(__dirname,'../..',pin.proofFile))),pin.proofSHA256);a.equal(hash(JSON.stringify(old)+'\n'),pin.oldShardSHA256);a.equal(Object.keys(pin.unitCodes).length,93);a.equal(pin.exactElectionDayBoundary,false);return old;}
module.exports={priorYunlinTownship};
