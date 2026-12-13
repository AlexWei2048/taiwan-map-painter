'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('history-2022.js','utf8'),start=source.indexOf(' function historicalVoteRange('),end=source.indexOf(' function analyze(){',start);
assert.ok(start>=0&&end>start);
const range=new Function('ElectionCore',source.slice(start,end)+';return historicalVoteRange')(require('../election-core.js'));
test('Single-election share maps adapt while cross-election comparisons retain an absolute domain',()=>{
 for(const [values,max] of [[[35,36,42],45],[[0,100],100],[[0],5],[[],5],[[null,NaN],5],[[62,63,64],70]])assert.deepEqual(range('share',values),{min:0,max});
 assert.match(source,/const \{min,max\}=historicalVoteRange\(metric,values\)/);
 assert.match(fs.readFileSync('history-compare.js','utf8'),/ElectionCore\.shade\(color\(selected\),share,0,100\)/);
});
test('Absolute vote maps keep a zero baseline and actual finite maximum',()=>{
 assert.deepEqual(range('votes',[10,40,100000]),{min:0,max:100000});
 assert.deepEqual(range('votes',[0,null,NaN,-1]),{min:0,max:1});
});
test('Public save status opens the existing local backup and is hidden when browsing history',()=>{
 const html=fs.readFileSync('index.html','utf8'),css=fs.readFileSync('style.css','utf8'),plan=fs.readFileSync('plan-ui.js','utf8');
 assert.match(html,/<button type="button" class="save-status save-status-action" id="saved" aria-haspopup="dialog"/);
 assert.match(css,/body\.history-mode \.save-status,body\.history-mode \.sidebar \.sidebar-save-note\{display:none\}/);
 assert.match(plan,/\$\('saved'\)\?\.addEventListener\('click',\(\)=>\{if\(!window\.History2022View\?\.active\(\)\)\$\('managePlans'\)\.click\(\)\}\)/);
});
