import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
// Independently replayed original map/gray-location counts from the frozen
// 58eaba5 tree. These are exact scope pins, not inferred map denominators.
const proofs={
  "late1990LocalGlyphReference": "reports/research-handoffs/20261227-1996-1998-local-glyph-reference/proof.json",
  "preMillenniumMetroGlyphReference": "reports/research-handoffs/20261227-1996-1998-metro-glyph-reference/proof.json",
  "millenniumHistoricalGlyphReference": "reports/research-handoffs/20261227-1995-2000-historical-glyph24/proof.json",
  "preMillenniumCentralGlyphReference": "reports/research-handoffs/20261227-1996-1998-central-glyph-reference/proof.json"
};
const cases={
  "10007:1997-mayor-regional": {
    "field": "late1990LocalGlyphReference",
    "oldMaps": 146,
    "oldDisplay": 133,
    "groups": 0,
    "pins": [
      [
        "nccu:1997:10007:source:10007150:3760b781ae434c95",
        "10007150013"
      ],
      [
        "nccu:1997:10007:source:10007150:65d1ad28bab0c72b",
        "10007150020"
      ],
      [
        "nccu:1997:10007:source:10007150:b1cf954b9cab94dc",
        "10007150014"
      ],
      [
        "nccu:1997:10007:source:10007150:22e3c45418985d5f",
        "10007150012"
      ]
    ]
  },
  "10009:1997-mayor-regional": {
    "field": "late1990LocalGlyphReference",
    "oldMaps": 180,
    "oldDisplay": 181,
    "groups": 0,
    "pins": [
      [
        "nccu:1997:10009:source:10009180:a7170b1c0d25befe",
        "10009180016"
      ],
      [
        "nccu:1997:10009:source:10009180:b724b179f5a6d9c9",
        "10009180021"
      ]
    ]
  },
  "10007:1998-township-regional": {
    "field": "late1990LocalGlyphReference",
    "oldMaps": 297,
    "oldDisplay": 231,
    "groups": 0,
    "pins": [
      [
        "03:007:00:015:3760b781ae434c",
        "10007150013"
      ],
      [
        "03:007:00:015:65d1ad28bab0c7",
        "10007150020"
      ],
      [
        "03:007:00:015:b1cf954b9cab94",
        "10007150014"
      ],
      [
        "03:007:00:015:22e3c45418985d",
        "10007150012"
      ]
    ]
  },
  "10009:1998-township-regional": {
    "field": "late1990LocalGlyphReference",
    "oldMaps": 180,
    "oldDisplay": 195,
    "groups": 0,
    "pins": [
      [
        "03:009:00:018:a7170b1c0d25be",
        "10009180016"
      ],
      [
        "03:009:00:018:b724b179f5a6d9",
        "10009180021"
      ]
    ]
  },
  "10007:1998-council-regional": {
    "field": "late1990LocalGlyphReference",
    "oldMaps": 202,
    "oldDisplay": 178,
    "groups": 0,
    "pins": [
      [
        "01:007:05:015:3760b781ae434c",
        "10007150013"
      ],
      [
        "01:007:05:015:65d1ad28bab0c7",
        "10007150020"
      ],
      [
        "01:007:05:015:b1cf954b9cab94",
        "10007150014"
      ],
      [
        "01:007:05:015:22e3c45418985d",
        "10007150012"
      ]
    ]
  },
  "10009:1998-council-regional": {
    "field": "late1990LocalGlyphReference",
    "oldMaps": 180,
    "oldDisplay": 195,
    "groups": 0,
    "pins": [
      [
        "01:009:05:017:a7170b1c0d25be",
        "10009180016"
      ],
      [
        "01:009:05:017:b724b179f5a6d9",
        "10009180021"
      ]
    ]
  },
  "10007:1996-national-assembly-regional": {
    "field": "late1990LocalGlyphReference",
    "oldMaps": 297,
    "oldDisplay": 231,
    "groups": 0,
    "pins": [
      [
        "03:007:02:012:3760b781ae434c",
        "10007150013"
      ],
      [
        "03:007:02:012:65d1ad28bab0c7",
        "10007150020"
      ],
      [
        "03:007:02:012:b1cf954b9cab94",
        "10007150014"
      ],
      [
        "03:007:02:012:22e3c45418985d",
        "10007150012"
      ]
    ]
  },
  "10009:1996-national-assembly-regional": {
    "field": "late1990LocalGlyphReference",
    "oldMaps": 192,
    "oldDisplay": 182,
    "groups": 0,
    "pins": [
      [
        "03:009:02:018:a7170b1c0d25be",
        "10009180016"
      ],
      [
        "03:009:02:018:b724b179f5a6d9",
        "10009180021"
      ]
    ]
  },
  "10001:1996-president-regional": {
    "field": "preMillenniumMetroGlyphReference",
    "oldMaps": 92,
    "oldDisplay": 655,
    "groups": 0,
    "pins": [
      [
        "10:001:00:010:0024",
        "10001010021"
      ],
      [
        "10:001:00:120:0695",
        "10001120027"
      ],
      [
        "10:001:00:120:0694",
        "10001120028"
      ],
      [
        "10:001:00:280:0934",
        "10001280008"
      ]
    ]
  },
  "10011:1996-president-regional": {
    "field": "preMillenniumMetroGlyphReference",
    "oldMaps": 265,
    "oldDisplay": 129,
    "groups": 0,
    "pins": [
      [
        "10:011:00:140:0257",
        "10011140004"
      ]
    ]
  },
  "10001:1998-legislative-regional": {
    "field": "preMillenniumMetroGlyphReference",
    "oldMaps": 234,
    "oldDisplay": 531,
    "groups": 0,
    "pins": [
      [
        "03:001:01:001:0026",
        "10001010021"
      ],
      [
        "03:001:03:026:0961",
        "10001120027"
      ],
      [
        "03:001:03:026:0960",
        "10001120028"
      ],
      [
        "03:001:02:017:0631",
        "10001280008"
      ]
    ]
  },
  "10011:1998-legislative-regional": {
    "field": "preMillenniumMetroGlyphReference",
    "oldMaps": 265,
    "oldDisplay": 132,
    "groups": 0,
    "pins": [
      [
        "03:011:01:014:0259",
        "10011140004"
      ]
    ]
  },
  "10001:2000-president-regional": {
    "field": "millenniumHistoricalGlyphReference",
    "oldMaps": 234,
    "oldDisplay": 573,
    "groups": 0,
    "pins": [
      [
        "10:001:00:010:0025",
        "10001010021"
      ],
      [
        "10:001:00:120:0825",
        "10001120027"
      ],
      [
        "10:001:00:120:0824",
        "10001120028"
      ],
      [
        "10:001:00:280:0995",
        "10001280008"
      ]
    ]
  },
  "10007:2000-president-regional": {
    "field": "millenniumHistoricalGlyphReference",
    "oldMaps": 326,
    "oldDisplay": 209,
    "groups": 0,
    "pins": [
      [
        "10:007:00:150:0363",
        "10007150013"
      ],
      [
        "10:007:00:150:0370",
        "10007150020"
      ],
      [
        "10:007:00:150:0364",
        "10007150014"
      ],
      [
        "10:007:00:150:0362",
        "10007150012"
      ],
      [
        "10:007:00:240:0572",
        "10007240011"
      ]
    ]
  },
  "10008:2000-president-regional": {
    "field": "millenniumHistoricalGlyphReference",
    "oldMaps": 192,
    "oldDisplay": 60,
    "groups": 0,
    "pins": [
      [
        "10:008:00:040:0116",
        "10008040005"
      ]
    ]
  },
  "10009:2000-president-regional": {
    "field": "millenniumHistoricalGlyphReference",
    "oldMaps": 215,
    "oldDisplay": 160,
    "groups": 0,
    "pins": [
      [
        "10:009:00:180:0335",
        "10009180016"
      ],
      [
        "10:009:00:180:0336",
        "10009180021"
      ]
    ]
  },
  "10011:2000-president-regional": {
    "field": "millenniumHistoricalGlyphReference",
    "oldMaps": 265,
    "oldDisplay": 134,
    "groups": 0,
    "pins": [
      [
        "10:011:00:140:0259",
        "10011140004"
      ]
    ]
  },
  "10013:2000-president-regional": {
    "field": "millenniumHistoricalGlyphReference",
    "oldMaps": 277,
    "oldDisplay": 152,
    "groups": 0,
    "pins": [
      [
        "10:013:00:170:0313",
        "10013170001"
      ]
    ]
  },
  "10001:1995-legislative-regional": {
    "field": "millenniumHistoricalGlyphReference",
    "oldMaps": 92,
    "oldDisplay": 622,
    "groups": 0,
    "pins": [
      [
        "03:001:01:013:0737",
        "10001120027"
      ],
      [
        "03:001:01:013:0736",
        "10001120028"
      ],
      [
        "03:001:01:028:0935",
        "10001280008"
      ]
    ]
  },
  "10007:1995-legislative-regional": {
    "field": "millenniumHistoricalGlyphReference",
    "oldMaps": 297,
    "oldDisplay": 238,
    "groups": 0,
    "pins": [
      [
        "03:007:01:015:0367",
        "10007150020"
      ],
      [
        "03:007:01:001:0030",
        "10007010030"
      ],
      [
        "03:007:01:025:0569",
        "10007240011"
      ]
    ]
  },
  "10008:1995-legislative-regional": {
    "field": "millenniumHistoricalGlyphReference",
    "oldMaps": 155,
    "oldDisplay": 98,
    "groups": 0,
    "pins": [
      [
        "03:008:01:004:0116",
        "10008040005"
      ]
    ]
  },
  "10009:1995-legislative-regional": {
    "field": "millenniumHistoricalGlyphReference",
    "oldMaps": 191,
    "oldDisplay": 170,
    "groups": 0,
    "pins": [
      [
        "03:009:01:018:0334",
        "10009180016"
      ],
      [
        "03:009:01:018:0335",
        "10009180021"
      ]
    ]
  },
  "10011:1995-legislative-regional": {
    "field": "millenniumHistoricalGlyphReference",
    "oldMaps": 265,
    "oldDisplay": 132,
    "groups": 0,
    "pins": [
      [
        "03:011:01:014:0257",
        "10011140004"
      ]
    ]
  },
  "10007:1996-president-regional": {
    "field": "preMillenniumCentralGlyphReference",
    "oldMaps": 297,
    "oldDisplay": 231,
    "groups": 0,
    "pins": [
      [
        "10:007:00:150:0358",
        "10007150013"
      ],
      [
        "10:007:00:150:0365",
        "10007150020"
      ],
      [
        "10:007:00:150:0359",
        "10007150014"
      ],
      [
        "10:007:00:150:0357",
        "10007150012"
      ],
      [
        "10:007:00:240:0550",
        "10007240011"
      ]
    ]
  },
  "10009:1996-president-regional": {
    "field": "preMillenniumCentralGlyphReference",
    "oldMaps": 215,
    "oldDisplay": 160,
    "groups": 0,
    "pins": [
      [
        "10:009:00:180:0335",
        "10009180016"
      ],
      [
        "10:009:00:180:0336",
        "10009180021"
      ]
    ]
  },
  "10007:1998-legislative-regional": {
    "field": "preMillenniumCentralGlyphReference",
    "oldMaps": 326,
    "oldDisplay": 205,
    "groups": 0,
    "pins": [
      [
        "03:007:01:015:0363",
        "10007150013"
      ],
      [
        "03:007:01:015:0370",
        "10007150020"
      ],
      [
        "03:007:01:015:0364",
        "10007150014"
      ],
      [
        "03:007:01:015:0362",
        "10007150012"
      ],
      [
        "03:007:01:025:0572",
        "10007240011"
      ]
    ]
  },
  "10009:1998-legislative-regional": {
    "field": "preMillenniumCentralGlyphReference",
    "oldMaps": 201,
    "oldDisplay": 160,
    "groups": 0,
    "pins": [
      [
        "03:009:01:018:0335",
        "10009180016"
      ],
      [
        "03:009:01:018:0336",
        "10009180021"
      ]
    ]
  }
};
export async function glyphBrowserScope(shard){
 const key=shard.countyCode+':'+[shard.year,shard.office,shard.ballot].join('-'),cfg=cases[key],present=Object.keys(proofs).filter(f=>shard[f]);
 if(!cfg){assert.deepEqual(present,[],key+' unexpected glyph scope');return null;}
 assert.deepEqual(present,[cfg.field]);const proof=JSON.parse(await readFile(new URL('../../'+proofs[cfg.field],import.meta.url))),scope=proof.shards[key];assert.ok(scope,key);assert.equal(scope.oldSingles,cfg.oldMaps);assert.equal(scope.oldGroups,cfg.groups);if(scope.oldDisplayOnly!==null&&scope.oldDisplayOnly!==undefined)assert.equal(scope.oldDisplayOnly,cfg.oldDisplay);
 assert.equal(Object.keys(shard.historicalReferenceScope.unitCodes).length,cfg.oldMaps);assert.deepEqual(scope.rows.map(z=>[z.unit.id,z.geoId]),cfg.pins);assert.deepEqual(Object.entries(shard[cfg.field].unitCodes).sort(),cfg.pins.slice().sort());
 return {...cfg,scope,newMaps:cfg.oldMaps+cfg.pins.length};
}
export async function assertGlyphBrowser(p,shard,cfg){
 const {field,scope,pins,oldMaps,oldDisplay,groups,newMaps}=cfg;
 await p.waitForFunction(({co,year,m,d,g})=>{const a=HistoryVillages.getData();return a?.shards?.[0]?.countyCode===co&&a.shards[0].year===year&&a.matches.size===m&&a.displayOnly.size===d&&a.combined.size===g&&document.querySelectorAll('#villageMap path[data-unit]').length===m+d+g},{co:shard.countyCode,year:shard.year,m:newMaps,d:oldDisplay,g:groups});
 const result=await p.evaluate(async({co,scope,pins,field})=>{
  const d=HistoryVillages.getData(),C=HistoryVillageCore,s=d.shards.find(s=>s.countyCode===co),registry=await fetch('assets/village-geography.json').then(r=>{if(!r.ok)throw Error('registry');return r.json()}),old={...s,[field]:undefined},oldPlan=C.shardGeometrySelection(registry,old),f=C.usableVillageFeatures(old,(await Promise.all(oldPlan.files.map(x=>fetch(x).then(r=>{if(!r.ok)throw Error(x);return r.json()})))).flat()).filter(x=>x.county===s.county),m=C.shardReferenceMatches(old,f),g=C.shardCombinedReferences(old,f),display=C.displayLocations(old,oldPlan,f,m,g,registry),newIds=new Set(pins.map(x=>x[0])),eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
  return {old:[m.size,display.size,g.size],current:[d.matches.size,d.displayOnly.size,d.combined.size],oldMatchesSame:eq([...m],[...d.matches].filter(([id])=>!newIds.has(id))),oldDisplaySame:eq([...display],[...d.displayOnly]),oldGroupsSame:eq([...g],[...d.combined]),oldPlanSame:eq(oldPlan,scope.oldPlan),planFiles:d.geometryByCounty.get(co).files,exact:d.geometryByCounty.get(co).exactElectionDayBoundary,oldNewExcluded:pins.every(([id])=>!m.has(id)&&!display.has(id)&&!g.has(id)),allDisplayDisjoint:[...d.displayOnly.keys()].every(id=>!d.matches.has(id)&&!d.combined.has(id)),rows:scope.rows.map(z=>{const u=s.units.find(x=>x.id===z.unit.id),match=d.matches.get(u.id);return [eq(u,z.unit),match.id,match.nameOfficial,match.townId,match.sourceReportingKey,match.exactElectionDayBoundary,!d.displayOnly.has(u.id),!d.combined.has(u.id)]}),dom:[...document.querySelectorAll('#villageMap path[data-unit]')].map(el=>[el.dataset.unit,el.dataset.locationOnly==='true'])};
 },{co:shard.countyCode,scope,pins,field});
 assert.deepEqual(result.old,[oldMaps,oldDisplay,groups]);assert.deepEqual(result.current,[newMaps,oldDisplay,groups]);assert.ok(result.oldMatchesSame&&result.oldDisplaySame&&result.oldGroupsSame&&result.oldPlanSame&&result.oldNewExcluded&&result.allDisplayDisjoint);
 assert.equal(result.exact,false);assert.deepEqual(result.planFiles,[...scope.oldPlan.files,...(scope.extraFile?[scope.extraFile]:[])]);
 assert.deepEqual(result.rows,scope.rows.map(z=>[true,z.geoId,z.unit.nameOfficial,z.unit.townCode.replace(/^source:/,''),z.unit.originalReportingKey,false,true,true]));
 assert.equal(result.dom.length,newMaps+oldDisplay+groups);assert.equal(result.dom.filter(x=>x[1]).length,oldDisplay);assert.equal(new Set(result.dom.map(x=>x[0])).size,result.dom.length);for(const [id] of pins)assert.deepEqual(result.dom.find(x=>x[0]===id),[id,false]);
 for(const z of scope.rows){const u=z.unit;await p.selectOption('#villageTownFilter',u.townCode);const shape=p.locator('#villageMap path[data-unit="'+u.id+'"][tabindex="0"]');await shape.waitFor();assert.notEqual(await shape.getAttribute('data-location-only'),'true');const fill=await shape.getAttribute('fill');assert.ok(fill&&fill!=='none'&&fill!=='transparent');await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor({timeout:6000});assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));const votes=await p.locator('#historyDialogRows tr').evaluateAll(rows=>rows.map(r=>Number(r.cells[5].textContent.replace(/,/g,'').trim())).sort((a,b)=>a-b));assert.deepEqual(votes,u.votes.map(x=>x[1]).sort((a,b)=>a-b));assert.equal(votes.reduce((a,b)=>a+b,0),u.statistics.valid_votes);await p.locator('#closeHistoryResult').click();}
 await p.selectOption('#villageTownFilter','');await p.waitForFunction(n=>document.querySelectorAll('#villageMap path[data-unit]').length===n,newMaps+oldDisplay+groups);
}
