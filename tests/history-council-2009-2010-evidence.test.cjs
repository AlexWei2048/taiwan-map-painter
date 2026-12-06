'use strict';
const {test}=require('node:test');
const {execFileSync}=require('node:child_process');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
for(const folder of ['2009-council-notice-scope-reconciliation','2010-five-cities-council-legal-scope-and-results','2009-council-printed-results'])test('archived 2009/2010 council evidence reconciles: '+folder,()=>{execFileSync('python3',[path.join(root,'sources/history-expansion/research',folder,'check.py')],{cwd:root,stdio:'pipe'});});
