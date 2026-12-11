'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const app=fs.readFileSync('app.js','utf8');
const source=app.slice(app.indexOf('function exportTextWidth('),app.indexOf('// Pack complete constituencies'));
const svgEl=(tag,attrs)=>({tag,attrs,textContent:'',children:[],append(...x){this.children.push(...x)}});
const {exportNoteLayout,appendExportNote}=new Function('svgEl',source+';return {exportNoteLayout,appendExportNote}')(svgEl);
test('Map export annotation uses actual body width and preserves all text within margins',()=>{
 for(const width of [1049,1120,1800,3400])for(const value of ['','说明：这是地图的注释。'.repeat(45),'W'.repeat(500),'第一行\n\n第三行']){
  const root=svgEl('svg',{}),layout=exportNoteLayout(value,width),height=appendExportNote(root,layout,72);
  assert.equal(height,layout.height);
  if(!value){assert.equal(root.children.length,0);continue}
  const group=root.children[0],rect=group.children[0],lines=group.children.slice(2);
  assert.equal(group.attrs['data-export-note'],'true');
  assert.equal(rect.attrs.width,width);
  assert.equal(rect.attrs.x+rect.attrs.width,40+width);
  assert.ok(lines.every(l=>l.attrs.x+Array.from(l.textContent).length*layout.font<=40+width-20));
  assert.ok(lines.at(-1).attrs.y<=72+height-10);
  assert.equal(layout.lines.join('').replace(/\s/g,''),value.replace(/\s/g,''));
 }
 assert.match(app,/exportNoteLayout\(state\.exportSettings\.note,contentWidth\)/);
 assert.match(app,/mapY=\(noteLayout\.height\?88\+noteLayout\.height:78\)\+titleExtra/);
});
