'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),loader=require('../history-loader.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('village preload and script execution both use the same released cache keys',async()=>{
 const v=read('index.html').match(/history-loader[.]js[?]v=([^"']+)/)?.[1];
 // The page loader revision and independently cached village scripts need not share a stem.
 A.match(v??'',/^20\d{6}-[a-z0-9-]+$/);
 const files=['history-village-core.js','history-villages.js','history-coverage.js','history-early-workspace.js'];
 const actual=[],pre=[];
 const doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(n.href)},body:{append:n=>{actual.push(n.src);n.onload()}}};
 loader.domScriptPreloader(doc)(files);
 for(const f of files)await loader.domScriptLoader(doc)(f);
 const requiredVersions=['20261225-indigenous2016-whole-groups-v7-20261225-mayor1989-tenure-hualien-tainan-groups-v1-matsu2022-council-groups-mayor1989-remaining-v1-matsu2000-2005-groups-v1-legislative1989-initial-winners-v1-provincial1989-cityvotes-kaohsiung2016-v1-pingtung2009-single-v1-2020-zero-area-spur-v1-2018-zero-area-spur-v1-2018-rounded-spur-v1-matsu1992-group-v1-matsu1998-group-v1-hualien2008-shared-retrace-v1-hsinchu2026-six-v1-nantou2008-retrace-v1-yilan2026-141-v1-2012-shared-retrace-v1-tainan2026-eight-v1-taoyuan2026-bade47-v1-taoyuan2026-pingzhen43-v1-taoyuan2026-mountain137-v1-kaohsiung2026-mountain161-v1-kaohsiung2026-plains112-v1-metro2010-glyph18-v1-finalmetro2014-code-name-v1-taoyuan2012-stable157-v1-miaoli-changhua2012-stable69-v1-taoyuan2008-stable307-v1-miaoli-changhua2008-stable90-v1-lanyu1994-township-map-v1-hsinchu2008-stable22-v1-metro2008-stable226-v1-kaohsiung2008-office164-v1-chiayi2008-old106-v1-chiayi2009-old106-v1-matsu1991-topology3-v1-fuxing2008-scope22-v1-chiayi2024-rows1','20261225-indigenous2016-whole-groups-v7-20261225-mayor1989-tenure-hualien-tainan-groups-v1-matsu2022-council-groups-mayor1989-remaining-v1-matsu2000-2005-groups-v1-legislative1989-initial-winners-v1-provincial1989-cityvotes-kaohsiung2016-v1-matsu1992-group-v1-matsu1998-group-v1-hsinchu2026-six-v1-yilan2026-141-v1-tainan2026-eight-v1-taoyuan2026-bade47-v1-taoyuan2026-pingzhen43-v1-taoyuan2026-mountain137-v1-kaohsiung2026-mountain161-v1-kaohsiung2026-plains112-v1-metro2010-glyph18-v1-finalmetro2014-code-name-v1-taoyuan2012-stable157-v1-miaoli-changhua2012-stable69-v1-taoyuan2008-stable307-v1-miaoli-changhua2008-stable90-v1-lanyu1994-township-map-v1-hsinchu2008-stable22-v1-metro2008-stable226-v1-kaohsiung2008-office164-v1-chiayi2008-old106-v1-chiayi2009-old106-v1-matsu1991-topology3-v1-fuxing2008-scope22-v1-taoyuan2014-kanglang-display-v1-chiayi2024-rows1-sanhe2024-tv63-v1-town13-source1-council-rows1-lanyu-partial-count-v1-township-unknown-candidate-v1','20261224-taoyuan2009-longtan-v1-pr172-v2-chiayi-nomination-v1-20261225-mayor1989-tenure-hualien-tainan-groups-v1-matsu2022-council-groups-mayor1989-remaining-v1-matsu2000-2005-groups-v1-legislative1989-initial-winners-v1-provincial1989-cityvotes-kaohsiung2016-v1-mayor1989-variants-v1-taoyuan1989-gender-v1-kaohsiung1989-incumbency-v1-taipei1989-tenure-v1-assembly96-tainan-first-candidacy-v1-assembly96-tainan-county-first-candidacy-v1-assembly96-taichung-county-first-candidacy-v1-assembly96-pingtung-first-candidacy-v1-kaohsiung1989-initial-vote-correction-v1-jianshi1998-final-partial-v1','20261225-pr96-incumbent-recommendations-v1-legislative1989-initial-winners-v1-provincial1989-cityvotes-kaohsiung2016-v1-penghu1989-station92-v1'];
 // Runtime references and the exact Tainan election-data manifest both changed.
 const manifestVersion='20261224-verified-indigenous-v8-matsu1992-group-v1-matsu1998-group-v1-hsinchu2026-six-v1-yilan2026-141-v1-tainan2026-eight-v1-taoyuan2026-bade47-v1-taoyuan2026-pingzhen43-v1-taoyuan2026-mountain137-v1-kaohsiung2026-mountain161-v1-kaohsiung2026-plains112-v1-metro2010-glyph18-v1-taoyuan2012-stable157-v1-miaoli-changhua2012-stable69-v1-taoyuan2008-stable307-v1-miaoli-changhua2008-stable90-v1-lanyu1994-township-map-v1-hsinchu2008-stable22-v1-metro2008-stable226-v1-kaohsiung2008-office164-v1-chiayi2008-old106-v1-chiayi2009-old106-v1-matsu1991-topology3-v1-fuxing2008-scope22-v1';
 A.ok(read('history-villages.js').includes('manifest.json?v='+manifestVersion),'village manifest uses the newly released cache key');
 A.equal(read('map-v60.html').match(/history-loader[.]js[?]v=([^"']+)/)?.[1],v,'both entry pages use the same loader key');
 const expected=files.map((f,i)=>f+'?v='+requiredVersions[i]);
 const bootstrap=read('index.html');
 const repair=bootstrap.indexOf('<script defer src="village-geometry-repair.js?v=20261221-geometry-precision2">');
 const app=bootstrap.indexOf('<script defer src="app.js?v=20261224-export-layout-v4-scale">');
 A.ok(repair>=0&&app>repair,'versioned village repair runs before the app');
 A.deepEqual(pre,expected);A.deepEqual(actual,expected);
});


