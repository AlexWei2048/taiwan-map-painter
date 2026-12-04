'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const verify2005=function verify2005(d){
 const errors=[],add=s=>errors.push(s),sum=(a,f)=>a.reduce((n,x)=>n+f(x),0),safe=x=>Number.isSafeInteger(x)&&x>=0,keys=["eligible_voters","ballots_cast","valid_votes","invalid_votes"];
 if(d.office!=="national-assembly"||d.year!==2005||d.date!=="2005-05-14"||d.category!=="party-list")add("wrong election");
 const ids=d.lists.map(x=>x.number),unique=a=>new Set(a).size===a.length;
 if(ids.length!==12||!unique(ids)||ids.some(n=>!Number.isInteger(n)||n<1||n>12)||d.lists.some(x=>!x.name||!safe(x.votes)||!safe(x.seats))||sum(d.lists,x=>x.seats)!==300||d.national.seats!==300)add("list coverage or seats");
 if(d.counties.length!==25||d.towns.length!==368||!unique(d.counties.map(x=>x.county))||!unique(d.towns.map(x=>JSON.stringify([x.county,x.town]))))add("geographic coverage");
 const count=new Map(d.counties.map(c=>[c.county,c])),value=(r,n)=>r.votes.find(v=>v.number===n)?.votes;
 for(const r of [d.national,...d.counties,...d.towns])if(keys.some(k=>!safe(r[k]))||r.valid_votes+r.invalid_votes!==r.ballots_cast||r.ballots_cast>r.eligible_voters||r.votes.length!==12||!unique(r.votes.map(v=>v.number))||ids.some(n=>!safe(value(r,n)))||sum(r.votes,v=>v.votes)!==r.valid_votes)add("invalid profile "+r.county+"/"+r.town);
 if(d.towns.some(t=>!count.has(t.county)||!t.town))add("orphan township");
 function compare(parent,children){if(!children.length||keys.some(k=>sum(children,r=>r[k])!==parent[k])||ids.some(n=>sum(children,r=>value(r,n))!==value(parent,n)))add("rollup "+parent.county);}
 for(const c of d.counties)compare(c,d.towns.filter(t=>t.county===c.county));compare(d.national,d.counties);
 if(d.lists.some(l=>l.votes!==value(d.national,l.number)))add("list vote totals");
 const base=d.lists.map(l=>({number:l.number,seats:Math.floor(l.votes*300/d.national.valid_votes),remainder:l.votes*300%d.national.valid_votes})).sort((a,b)=>b.remainder-a.remainder);
 const remaining=300-sum(base,x=>x.seats);
 if(remaining<0||remaining>base.length||(remaining>0&&remaining<base.length&&base[remaining-1].remainder===base[remaining].remainder))add("seat remainder requires adjudication");
 else{for(let i=0;i<remaining;i++)base[i].seats++;if(base.some(s=>d.lists.find(l=>l.number===s.number).seats!==s.seats))add("official list seat mismatch");}
 return errors;
};
const data=require('../sources/history-expansion/national-assembly-2005-party-list-staging.json');
const minority=require('../sources/history-expansion/national-assembly-1996-minority-raw-reconciled.json');
test('2005 assembly list votes and statistics reconcile at each reporting level, seats use largest remainders',()=>assert.deepEqual(verify2005(data),[]));
test('reject damaged town vote, duplicated region, wrong seat allocation',()=>{for(const mutate of [d=>d.towns[0].votes[0].votes++,d=>d.towns[1]=d.towns[0],d=>{d.lists[0].seats++;d.lists[1].seats--}]){const d=JSON.parse(JSON.stringify(data));mutate(d);assert.ok(verify2005(d).length);}});
test('1996 minority raw candidates and legal seats close; geographic data are not invented',()=>{for(const c of minority.ballots){assert.equal(c.candidates.reduce((s,x)=>s+x.votes,0),c.stats.valid_votes);assert.equal(c.candidates.filter(x=>x.elected).length,c.stats.seats);assert.equal(c.stats.valid_votes+c.stats.invalid_votes,c.stats.ballots_cast);assert.equal(c.audit.geographicBreakdown,'missing');}assert.equal(minority.ballots.reduce((s,x)=>s+x.candidates.length,0),12);assert.equal(minority.ballots.reduce((s,x)=>s+x.stats.seats,0),6);});
