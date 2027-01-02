'use strict';const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'../..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p))),S=require('../../scripts/council-reporting-changhua-20270102-sixteen.cjs');
function verifyAndPriorChanghua16(s){return s?.changhua2026SixWholeOriginalReference?S.check(read,s,read('assets/history-2026.json')).base:s;}
module.exports={verifyAndPriorChanghua16};
