// Run at repository root: node path/to/reconcile.cjs OFFICIAL_PDF [--write]
const fs = require('node:fs');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const path = require('node:path');
const c = require(path.resolve('assets/opencc.js')).Converter({from:'t',to:'cn'});
const norm = s => c(s).replaceAll('臺','台').replace(/[．‧・]/g,'·').replace(/\s/g,'');
const pdf = process.argv[2];
assert.equal(crypto.createHash('sha256').update(fs.readFileSync(pdf)).digest('hex'),
  '79925bf3329bc52f794f6bef49c8175e230d4e5492c5b563cfd4f629318f1377');
const pages = execFileSync('pdftotext',['-layout',pdf,'-'],{encoding:'utf8'}).split('\f');
const asset = JSON.parse(fs.readFileSync('assets/history-legislative-2004.json'));
const by = new Map();
const keys = ['一','二','三'];
const group = (county,district,kind,name) => [county,district,kind,norm(name)].join('|');
for (const r of asset.candidacies) {
  const [, ,kind,county,district] = r.contest_id.split(':');
  if (kind === 'party') continue;
  const d = district.match(/第([1-3])选/)?.[1] ?? '';
  const k = group(kind==='regional'?county:'',d,kind,r.candidate_name);
  const groupRows = by.get(k) ?? []; groupRows.push(r);
  by.set(k,groupRows);
}
const evidence = new Map(), unmatched = [];
let originalRows = 0;
for (const [i,p] of pages.slice(0,9).entries()) {
  for (const l of p.split('\n')) {
    const a = l.trim().split(/\s+/);
    const n = a.findIndex(x => ['M','F'].includes(x));
    if (n < 0) continue;
    originalRows++;
    assert(n>=1,l); const district = /^第[一二三]選舉區$/.test(a[1]) ? a[1] : ''; const name=a.slice(district?2:1,n).join(' ');
    const kind = a[0]==='平地原住民'?'plains':a[0]==='山地原住民'?'mountain':'regional';
    const county = kind==='regional'?norm(a[0]):'';
    const d = district?String(keys.indexOf(district[1])+1):'';
    const party = a.slice(n+1).join('');
    let matchedName=name;
    if(i===2 && county==='台北县' && d==='2' && name==='劉ㄧ德') matchedName='劉一德';
    if(i===4 && county==='彰化县' && !name && party==='親民黨') matchedName='謝章捷';
    const k = group(county,d,kind,matchedName);
    const gender = a[n]==='M'?'男':'女';
    const row=[i+1,kind,a[0],district,name,gender,party];
    if (!by.has(k)) {unmatched.push(row);continue;}
    const e=evidence.get(k) ?? [];
    e.push(row); evidence.set(k,e);
  }
}
const missed = [...by].filter(([k])=>!evidence.has(k));
console.log({originalRows, matched:evidence.size});
console.log('unmatched original:', unmatched);
console.log('unmatched main:', missed.map(([k,r])=>[k,r.map(x=>[x.candidacy_id,x.party_name])]));
console.log('multiple source entries:', [...evidence].filter(([, es])=>es.length>1));
assert.equal(originalRows,387);
assert.equal(missed.length,0);
assert.deepEqual(unmatched, [[1,'regional','臺北市','第一選舉區','吳文中','男','']]);
const records = [];
const cParty = party => norm(party).replace(/及未经政党推荐$/,'');
for (const [k,cs] of by) {
  const es=evidence.get(k);
  assert.equal(cs.length,es.length,k);
  for (const r of cs) {
    assert.equal(r.gender,null);
    const possible=cs.length===1?es:es.filter(e=>cParty(e[6])===cParty(r.party_name));
    assert.equal(possible.length,1,k);
    const [page,kind,county,district,printedName,gender,printedParty]=possible[0];
    const name = !printedName ? '謝章' : printedName;
    records.push({
      id:r.candidacy_id,page,kind,county,district,name,gender,printedParty,mainParty:r.party_name,
      partyStatus:!printedParty?'blank_original':cParty(printedParty)===cParty(r.party_name)?'match':'different',
      nameStatus:!printedName?'character_missing_on_page_and_identity_corroborated':printedName==='劉ㄧ德'?'glyph_checked_on_image':'normalised_match',
    });
  }
}
assert.deepEqual(Object.fromEntries(['regional','plains','mountain'].map(k=>[k,records.filter(r=>r.kind===k).length])),
  {regional:368,plains:9,mountain:9});
assert.equal(new Set(records.map(r=>r.id)).size,386);
assert.equal(records.filter(r=>r.nameStatus!=='normalised_match').length,2);
records.sort((a,b)=>a.page-b.page||a.id.localeCompare(b.id,'zh'));
const q = s => '"'+String(s).replaceAll('"','""')+'"';
const header = 'candidacy_id,pdf_page,electorate,county_original,district_original,name_original,gender,nomination_original,party_main,party_status,name_status\n';
for (let first=1;first<=9;first+=3) {
  const name=`registry-p${first}-${first+2}.csv`;
  const result=header+records.filter(r=>r.page>=first&&r.page<=first+2)
    .map(r=>[r.id,r.page,r.kind,r.county,r.district,r.name,r.gender,r.printedParty,r.mainParty,r.partyStatus,r.nameStatus].map(q).join(',')).join('\n')+'\n';
  const out=path.join(__dirname,name);
  if(process.argv.includes('--write')) fs.writeFileSync(out,result);
  else assert.equal(fs.readFileSync(out,'utf8'),result);
}
console.log('gender:',Object.fromEntries(['男','女'].map(g=>[g,records.filter(r=>r.gender===g).length])));
console.log('party:',Object.fromEntries(['match','blank_original','different'].map(m=>[m,records.filter(r=>r.partyStatus===m).length])));
console.log('party differences:',records.filter(r=>r.partyStatus==='different').map(r=>[r.page,r.name,r.printedParty,r.mainParty]));
