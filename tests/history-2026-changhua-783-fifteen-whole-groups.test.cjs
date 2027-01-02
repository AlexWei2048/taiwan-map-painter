const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const d='reports/research-handoffs/20270101-changhua-783-fifteen-whole-groups',root=path.resolve(__dirname,'..');
const read=n=>fs.readFileSync(path.join(root,n)),j=n=>JSON.parse(read(n)),h=b=>crypto.createHash('sha256').update(b).digest('hex');
const p=j(d+'/proof.json'),K=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const C=require('../history-village-core.js'),view=f=>{const current=j(f),x=require('../scripts/council-reporting-changhua-20270102-sixteen.cjs').check(j,current).base;return C.changhua2026OfficialCodesPrior(x)??x};
const v={plains:view('assets/village-elections/2026-council-plains/10007.json'),mountain:view('assets/village-elections/2026-council-mountain/10007.json')};
function agg(rows){const m={};for(const r of rows)for(const [k,v] of [...K.map(k=>[k,r.statistics[k]]),...('candidateVotes' in r?Object.entries(r.candidateVotes):r.votes.map(z=>[z[0],z.length===4?z[2]:z[1]]))])m[k]=(m[k]??0)+v;return m}
test('old complete production object reconstructed exactly in both ballots, no map or raw regression',()=>{
 for(const b of Object.keys(v)){const x=v[b],n=p.oldFormalUnitCounts[b],rows=p.rows[b],old=JSON.parse(JSON.stringify(x));a.equal(x.units.length,n+rows.length);old.units=old.units.slice(0,n);delete old.acceptance.fifteenWholeGroupEvidence;delete old.acceptance.fifteenWholeGroupRows;for(const r of rows)delete old.wholeGroupReference2026.unitCodes[r.unit.id];a.equal(h(Buffer.from(JSON.stringify(old,null,2)+'\n')),p.oldFormalCanonicalSha256[b]);a.equal(x.wholeGroupReference2026.electionDayLegalBoundary,false);a.equal(Object.keys(x.wholeGroupReference2026.unitCodes).length-Object.keys(old.wholeGroupReference2026.unitCodes).length,rows.length)}
});
test('every new original group exact, independent TV candidate vectors and signed member closure; retain 32 zeros',()=>{
 let zc=0,cell=0,stats=0;for(const b of Object.keys(v)){const x=v[b],n=p.oldFormalUnitCounts[b],oldStations=new Set(x.units.slice(0,n).flatMap(u=>u.stationIds??[])),seen=new Set();
 p.rows[b].forEach((r,i)=>{const u=x.units[n+i];a.deepEqual(u,r.unit);a.equal(u.unitType,'combined');a.equal(u.sourceCode,null);a.deepEqual(agg([u]),agg(r.allOriginalStations));a.deepEqual(Object.fromEntries(u.votes),r.originalTaiwanVotes.candidateVotes);a.deepEqual(u.statistics,r.originalTaiwanVotes.fullyMappedStatistics);const sm=new Set();
 for(const st of r.allOriginalStations){a(!oldStations.has(st.station));a(!seen.has(st.station));seen.add(st.station);if(st.statistics.registered_voters){a(u.stationIds.includes(st.station));const sr=r.signedScope.find(z=>z.station===st.station);for(const k of sr[b])sm.add(k)}else{zc++;a(!u.stationIds.includes(st.station));a(Object.values(st.statistics).every(z=>z===0));a(Object.values(st.candidateVotes).every(z=>z===0))}}a.deepEqual([...sm].sort(),[...u.printedVillageLabels].sort());cell+=u.votes.length;stats+=K.length})}
 a.equal(zc,32);a.equal(cell,90);a.equal(stats,60);
});
test('actual touched parent candidates and raw totals remain exact, residuals nonnegative',()=>{
 for(const [k,r] of Object.entries(p.parentChecks)){const b=k.startsWith('plains:')||k.endsWith(':09')?'plains':'mountain';const t=k.startsWith('council:')?v[b].units:v[b].units.filter(u=>u.townOfficial===k.split(':')[1]);a.deepEqual(agg(t),r.newFormal);for(const [name,n] of Object.entries(r.raw)){a.equal(n-(r.newFormal[name]??0),r.remaining[name]);a(r.remaining[name]>=0)}}
 a(Object.values(p.parentChecks['plains:秀水鄉'].remaining).every(z=>!z));a(Object.values(p.parentChecks['plains:大村鄉'].remaining).every(z=>!z));
});
test('original TV and directory bytes match; every exact current SVG feature and old map pin preserved nonlegal',()=>{
 a.equal(h(read(d+'/taiwanvotes-original-village-units.json.gz')),p.sources.TV.sha256);a.equal(h(read(d+'/official-directory.json')),p.sources.dir.sha256);
 const mapCache={};let paths=0;
 for(const b of Object.keys(v))for(const r of p.rows[b]){a.deepEqual(v[b].wholeGroupReference2026.unitCodes[r.unit.id],r.referenceMembers);for(const m of r.mapProof){if(!mapCache[m.part]){const buf=read(m.part);a.equal(h(buf),m.sha256);mapCache[m.part]=JSON.parse(buf)}a.deepEqual(mapCache[m.part].filter(z=>z.id===m.code),[m.feature]);a(m.feature.d.startsWith('M'));a(m.feature.d.includes('Z'));paths++}}
 a.equal(paths,31);
});
