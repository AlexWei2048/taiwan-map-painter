'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('compact scope initializes without a missing listener and follows actual selections and route commits',()=>{
 class El{constructor(){this.attrs={};this.events={};this.classList={set:new Set(),contains(k){return this.set.has(k)},toggle(k,on){if(on===undefined)on=!this.set.has(k);if(on)this.set.add(k);else this.set.delete(k);return on}};this.value='';this.hidden=false;this.selectedOptions=[];this.textContent=''}
 setAttribute(k,v){this.attrs[k]=String(v)}getAttribute(k){return this.attrs[k]??null}removeAttribute(k){delete this.attrs[k]}addEventListener(k,f){(this.events[k]??=[]).push(f)}dispatchEvent(e){for(const f of this.events[e.type]||[])f(e)}click(){this.dispatchEvent({type:'click'})}closest(){return this.hidden?this:null}before(e){els[e.id]=e}after(){}querySelector(){return null}focus(){}}
 const ids=['categoryFuture','categoryHistory','categoryAnalysis','futureModes','historyControls','historyOffice','historyNature','historyNatureBox','historyYear','historyCounty','historyScale','villageTown','mobileSettingsJump','workspacePrediction','workspaceFree'];const els=Object.fromEntries(ids.map(k=>[k,new El]));const body=new El,root=new El,win=new El;root.classList.toggle('atlas-boot',true);for(const [id,label] of [['historyOffice','县市长'],['historyYear','2026'],['historyCounty','全台'],['historyScale','县市']])els[id].selectedOptions=[{textContent:label}];
 const document={body,documentElement:root,getElementById:id=>els[id]||null,createElement:()=>new El,querySelector:()=>null};
 vm.runInNewContext(fs.readFileSync('workspace-categories.js','utf8'),{window:win,document,Event:class{constructor(type){this.type=type}}});
 const c=els.compactScope;assert.equal(c.getAttribute('aria-controls'),'historyControls');assert.equal(c.getAttribute('aria-expanded'),'false');assert.match(c.textContent,/展开筛选.*县市长.*2026.*全台/);c.click();assert.equal(c.getAttribute('aria-expanded'),'true');assert.equal(body.classList.contains('scope-expanded'),true);
 els.historyCounty.selectedOptions=[{textContent:'高雄市'}];els.historyControls.dispatchEvent({type:'change'});assert.match(c.textContent,/收起筛选.*高雄市/);
 els.historyYear.selectedOptions=[{textContent:'2022'}];win.dispatchEvent({type:'site-route-commit'});assert.match(c.textContent,/2022.*高雄市/);
 c.click();assert.equal(c.getAttribute('aria-expanded'),'false');assert.equal(body.classList.contains('scope-expanded'),false);els.mobileSettingsJump.click();assert.equal(c.getAttribute('aria-expanded'),'true');
 els.historyCounty.selectedOptions=[{textContent:'屏东县'}];win.dispatchEvent({type:'historysnapshotready'});assert.match(c.textContent,/屏东县/);assert.equal(c.getAttribute('aria-expanded'),'true');
});
