'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js');
const base='../sources/history-expansion/';
const t=require(base+'council-taipei-1990-turnout.json'),y=require(base+'council-yilan-1990-official.json'),k=require(base+'council-kaohsiung-1990-official.json'),r=require(base+'council-taipei-1990-official.json');
const run=(p=r)=>C.council1990Coverage(y,t,undefined,k,p);
test('Taipei County 1990 adds 152 candidate results but does not duplicate 87 township profiles or districts',()=>{
 const out=run(),local=out.counties[1],ds=local.candidateArchive.groups,rows=ds.flatMap(d=>d.candidates);
 a.equal(out.all.candidates,328);a.equal(out.all.contests,31);
 a.equal(out.counties[0].candidates,60);a.equal(out.counties[2].candidates,116);a.equal(out.counties[2].status,'conflict');
 a.equal(local.turnoutArchive.groups.flatMap(d=>d.towns).length,87);a.equal(local.townRows,0);
 a.equal(rows.length,152);a.equal(rows.reduce((n,c)=>n+c.votes,0),1126306);
 a.equal(rows.filter(c=>c.elected).length,65);a.equal(rows.filter(c=>c.nomination).length,68);
 a.equal(rows.filter(c=>c.nameUnclear).length,0);
 a.equal(rows.filter(c=>c.remark_as_printed==='婦女保障').length,3);
 a.equal(ds[10].electorate,'plains');a.equal(ds[11].electorate,'mountain');
 a.equal(r.districts[7].candidates[5].name_as_printed,'周祥淑');
 a.equal(r.districts[7].candidates[5].name,'周雅淑');
 a.equal(r.districts[0].candidates[3].affiliation_as_printed,'中國國民黨');
 a.equal(r.districts[0].candidates[3].nomination,null);
 a.equal(r.districts[1].candidates[2].nomination,'中國民眾黨');
 a.equal(r.districts[1].candidates[11].name,'梁鎗銓');
 a.equal(r.districts[4].candidates[4].name,'王銓榮');
 a.equal(r.districts[7].candidates[6].name,'郭宗麟');
});
test('Taipei 1990 validation rejects wrong vote, winner link, party scope, names and scope cutoff',()=>{
 for(const damage of [p=>p.date='1987-07-15',p=>p.districts[2].candidates[0].votes++,p=>p.districts[6].candidates[1].winner_pdf_page=1,p=>p.districts[1].candidates[0].nomination='中國國民黨',p=>p.districts[7].candidates[6].name='猜测']){
  const p=structuredClone(r);damage(p);a.throws(()=>run(p),/台北县议员/);
 }
});
