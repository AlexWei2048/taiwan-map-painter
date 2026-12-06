'use strict';
const {test}=require('node:test');
const {execFileSync}=require('node:child_process');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
for(const folder of ["2010-new-taipei-council-candidate-returns","2010-kaohsiung-council-candidate-returns"])test('local council candidate evidence: '+folder,()=>execFileSync('python3',[path.join(root,'sources/history-expansion/research',folder,'check.py')],{cwd:root,stdio:'pipe'}));
for(const folder of ["2010-taichung-council-town-returns","2010-taipei-council-returns","2010-new-taipei-town-returns"])test('local election town evidence: '+folder,()=>execFileSync('python3',[path.join(root,'sources/history-expansion/research',folder,'check.py')],{cwd:root,stdio:'pipe'}));
for(const folder of ["2009-mayor-township-printed-results","2010-tainan-council-returns","2010-kaohsiung-mayor-town-returns"])test('local election original return evidence: '+folder,()=>execFileSync('python3',[path.join(root,'sources/history-expansion/research',folder,'check.py')],{cwd:root,stdio:'pipe'}));
