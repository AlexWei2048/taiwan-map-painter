'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),L=require('../history-loader.js');
test('Yunlin 1996 source review changes only assembly and coverage script cache versions',async()=>{
 const seen=[],pre=[],doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(n.href)},body:{append:n=>{seen.push(n.src);n.onload()}}},files=L.HISTORY_SCRIPTS;
 L.domScriptPreloader(doc)(files);for(const f of files)await L.domScriptLoader(doc)(f);a.deepEqual(pre,seen);
 a.deepEqual(seen.filter(p=>p.endsWith('-assembly96-yunlin-first-candidacy-v1-assembly96-nantou-single-term-v1')).map(p=>p.split('?')[0]).sort(),['history-assembly-1996.js','history-coverage.js']);
 const entries=['index.html','map-v60.html'].map(p=>fs.readFileSync(p,'utf8').match(/history-loader[.]js[?]v=([^"']+)/)[1]);a.equal(entries[0],entries[1]);a.ok(entries[0].endsWith('-assembly96-yunlin-first-candidacy-v1-2009-central-glyph43-v1-tp-hc89-v1-kh8990-v1-mayor1989-rosters4-v1-2012-south-central-glyph25-v1-assembly96-nantou-single-term-v1'));
});
