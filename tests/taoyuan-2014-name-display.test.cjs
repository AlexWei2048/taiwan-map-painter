const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const sandbox={};vm.runInNewContext(fs.readFileSync(require.resolve('../history-villages.js'),'utf8'),sandbox);
const display=sandbox.HistoryVillages.presentationUnit;
const ballot=['mayor-regional','council-regional','council-plains','council-mountain'];
const fixture=k=>require('../assets/village-elections/2014-'+k+'/68000.json');
const target=s=>s.units.find(u=>u.sourceCode==='680001100020');
test('2014 Xinwu official glyph is visitor-only across exactly four original ballots',()=>{
 a.equal(typeof display,'function');
 for(const k of ballot){
  const s=fixture(k),u=target(s),raw=JSON.stringify(u),v=display(s,u);
  a.notEqual(v,u);a.equal(v.name,'槺榔里');a.equal(v.nameOfficial,'槊榔里');
  a.equal(v.villageDisplayNote,'投票日户政名槺榔村；2014-12-25 村改里');
  a.equal(v.votes,u.votes);a.equal(v.statistics,u.statistics);a.equal(v.sourceCode,u.sourceCode);a.equal(v.id,u.id);
  a.equal(JSON.stringify(u),raw);
  const {villageDisplayNote,...rest}=v;a.equal(JSON.stringify({...rest,name:u.name}),raw);
  for(const other of s.units.filter(x=>x!==u))a.equal(display(s,other),other);
 }
});
test('display correction declines wrong year, county, ballot, source identity, and other names',()=>{
 a.equal(typeof display,'function');
 const s=fixture('mayor-regional'),u=target(s);
 for(const change of [{year:2012},{year:2022},{countyCode:'67000'},{county:'台南市'},{office:'legislative'},{ballot:'mountain'},{nature:'by-election'},{electionDate:'2014-11-28'}])a.equal(display({...s,...change},u),u);
 for(const change of [{id:'68:000:00:110:0021'},{sourceCode:'680001100021'},{townCode:'68000120'},{countyCode:'67000'},{nameOfficial:'槺榔里'},{name:'槺榔里'},{unitType:'combined'}]){
  const wrong={...u,...change};a.equal(display(s,wrong),wrong);
 }
});
test('both entrypoints match the exact independent local, village and unchanged core script versions',async()=>{
 const read=p=>fs.readFileSync(require.resolve('../'+p),'utf8'),loader=require('../history-loader.js'),entries=['index.html','map-v60.html'].map(p=>read(p).match(/history-loader[.]js[?]v=([^"']+)/)?.[1]);
 a.equal(entries[0],entries[1]);a.ok(entries[0].endsWith('-taoyuan2012-stable157-v1-miaoli-changhua2012-stable69-v1-taoyuan2008-stable307-v1-miaoli-changhua2008-stable90-v1-keelung1994-wu-baoyu-v1-taoyuan2014-kanglang-display-v1-assembly96-tainan-first-candidacy-v1-assembly96-tainan-county-first-candidacy-v1-chiayi2024-rows1-sanhe2024-tv63-v1-town13-source1-council-rows1-penghu1989-station92-v1-lanyu1994-township-map-v1-hsinchu2008-stable22-v1-metro2008-stable226-v1-kaohsiung2008-office164-v1-chiayi2008-old106-v1-chiayi2009-old106-v1-matsu1991-topology3-v1-fuxing2008-scope22-v1-taidong-taixi2008-glyph-v1-kaohsiung2018-unlisted150-v1-taoyuan2018-unlisted44-v1-miaoli-taidong2020-stable14-v1-penghu2018-xiyu9-v1-namasia2012-town-code-v1-nantou2020-stable18-v1-lanyu-partial-count-v1-assembly96-taichung-county-first-candidacy-v1-township-unknown-candidate-v1-assembly96-pingtung-first-candidacy-v1-pingtung-by-winners-v1-kaohsiung1989-initial-vote-correction-v1-pr168-southeast-v1-pr291-chen-incumbent-v1-jianshi1998-final-partial-v1-taitung-lugu-winners-v1-dialog-null-v2-yunlin2022-source-replay-v1-kinmen2018-source-replay-v1-taipei1989-tenure5-v1-taipei1989-tenure3-v1-hsinchu1994-bridged-tenure6-v1-pr414-partial-township-count-v1-lienchiang2022-council-town-replay-v1-council-town-count-display-v1-penghu2022-council-town-replay-v1-keelung1994-nonincumbent2-v1-pingtung1998-2002-council-town-replay-v1'));
 const actual=[],pre=[],doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(n.href)},body:{append:n=>{actual.push(n.src);n.onload()}}};
 const files=['history-local.js','history-villages.js','history-village-core.js'];loader.domScriptPreloader(doc)(files);for(const f of files)await loader.domScriptLoader(doc)(f);
 const expected=["history-local.js?v=20261224-qigu1994-v1-guiren-v2-nantou-gender-v3-tainan-attend-v1-changhua-gender-v1-penghu1994-v1-hsinchu1994-township-v1-yilan1994-township-v1-pingtung1994-township-v1-tainan1994-township-v1-taichung1994-township-v1-chiayi1994-township-v1-taoyuan1994-township-v2-taitung1994-township-v1-yunlin1994-township-v1-dongyin1994-gender-v1-keelung1994-gender-v1-keelung1994-wu-baoyu-v1-jianshi1998-final-partial-v1-hsinchu1994-bridged-tenure6-v1-keelung1994-nonincumbent2-v1","history-villages.js?v=20261225-indigenous2016-whole-groups-v7-20261225-mayor1989-tenure-hualien-tainan-groups-v1-matsu2022-council-groups-mayor1989-remaining-v1-matsu2000-2005-groups-v1-legislative1989-initial-winners-v1-provincial1989-cityvotes-kaohsiung2016-v1-matsu1992-group-v1-matsu1998-group-v1-hsinchu2026-six-v1-yilan2026-141-v1-tainan2026-eight-v1-taoyuan2026-bade47-v1-taoyuan2026-pingzhen43-v1-taoyuan2026-mountain137-v1-kaohsiung2026-mountain161-v1-kaohsiung2026-plains112-v1-metro2010-glyph18-v1-finalmetro2014-code-name-v1-taoyuan2012-stable157-v1-miaoli-changhua2012-stable69-v1-taoyuan2008-stable307-v1-miaoli-changhua2008-stable90-v1-lanyu1994-township-map-v1-hsinchu2008-stable22-v1-metro2008-stable226-v1-kaohsiung2008-office164-v1-chiayi2008-old106-v1-chiayi2009-old106-v1-matsu1991-topology3-v1-fuxing2008-scope22-v1-taidong-taixi2008-glyph-v1-kaohsiung2018-unlisted150-v1-taoyuan2018-unlisted44-v1-miaoli-taidong2020-stable14-v1-penghu2018-xiyu9-v1-namasia2012-town-code-v1-nantou2020-stable18-v1-taoyuan2014-kanglang-display-v1-chiayi2024-rows1-sanhe2024-tv63-v1-town13-source1-council-rows1-lanyu-partial-count-v1-township-unknown-candidate-v1","history-village-core.js?v=20261225-indigenous2016-whole-groups-v7-20261225-mayor1989-tenure-hualien-tainan-groups-v1-matsu2022-council-groups-mayor1989-remaining-v1-matsu2000-2005-groups-v1-legislative1989-initial-winners-v1-provincial1989-cityvotes-kaohsiung2016-v1-pingtung2009-single-v1-2020-zero-area-spur-v1-2018-zero-area-spur-v1-2018-rounded-spur-v1-matsu1992-group-v1-matsu1998-group-v1-hualien2008-shared-retrace-v1-hsinchu2026-six-v1-nantou2008-retrace-v1-yilan2026-141-v1-2012-shared-retrace-v1-tainan2026-eight-v1-taoyuan2026-bade47-v1-taoyuan2026-pingzhen43-v1-taoyuan2026-mountain137-v1-kaohsiung2026-mountain161-v1-kaohsiung2026-plains112-v1-metro2010-glyph18-v1-finalmetro2014-code-name-v1-taoyuan2012-stable157-v1-miaoli-changhua2012-stable69-v1-taoyuan2008-stable307-v1-miaoli-changhua2008-stable90-v1-lanyu1994-township-map-v1-hsinchu2008-stable22-v1-metro2008-stable226-v1-kaohsiung2008-office164-v1-chiayi2008-old106-v1-chiayi2009-old106-v1-matsu1991-topology3-v1-fuxing2008-scope22-v1-taidong-taixi2008-glyph-v1-kaohsiung2018-unlisted150-v1-taoyuan2018-unlisted44-v1-miaoli-taidong2020-stable14-v1-penghu2018-xiyu9-v1-namasia2012-town-code-v1-nantou2020-stable18-v1-chiayi2024-rows1"];
 a.deepEqual(actual,expected);a.deepEqual(pre,expected);
 a.ok(read('history-local.js').includes('keelung1994-gender-v1-keelung1994-wu-baoyu-v1'));
 a.ok(read('history-villages.js').includes('10003-2012-stable-roster-reference.json'));
});
