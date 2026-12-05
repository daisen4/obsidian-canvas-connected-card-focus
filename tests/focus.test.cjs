// 全データは合成値。実額ではない。書き戻さないこと。
const {test,before,after,beforeEach}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
let browser,page;
before(async()=>{browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH||undefined});});
after(async()=>{await browser?.close();});
beforeEach(async()=>{
 await page?.close();page=await browser.newPage();
 await page.setContent('<style>:root{--color-accent:rgb(150,80,240)}.canvas-node{position:relative;width:200px;height:100px}.canvas-wrapper{--zoom-multiplier:1;--canvas-color:rgb(90,100,110)}.canvas-edges path.canvas-display-path{stroke:var(--canvas-color);stroke-width:calc(2px * var(--zoom-multiplier));fill:none}.canvas-edges path.canvas-interaction-path{stroke:transparent;stroke-width:calc(24px * var(--zoom-multiplier));pointer-events:stroke}.canvas-edges polygon.canvas-path-end{stroke:var(--canvas-color);fill:var(--canvas-color);stroke-width:1px}</style>');
 await page.addStyleTag({content:fs.readFileSync(path.join(__dirname,'../styles.css'),'utf8')});
 await page.evaluate(source=>{
  window.notices=[];
  class Component {
   constructor(){this._children=[];this._events=[];this._loaded=false;}
   async load(){this._loaded=true;await this.onload?.();}
   unload(){if(!this._loaded)return;this._loaded=false;this.onunload?.();for(const child of [...this._children])child.unload();for(const f of this._events)f();this._events=[];}
   addChild(child){this._children.push(child);if(this._loaded)child.load();return child;}
   removeChild(child){this._children=this._children.filter(c=>c!==child);child.unload();return child;}
  }
  window.Component=Component;
  window.callbacks=new Map();window.ready=[];
  window.workspace={on:(name,fn)=>{const ref={name,fn};if(!callbacks.has(name))callbacks.set(name,new Set());callbacks.get(name).add(ref);return ref;},offref:ref=>callbacks.get(ref.name)?.delete(ref),trigger:(name,...args)=>{for(const ref of [...(callbacks.get(name)||[])])ref.fn(...args);},onLayoutReady:fn=>ready.push(fn),getLeavesOfType:()=>leaves};
  window.saved=null;window.writes=[];window.tabs=[];
  class Plugin extends Component {
   registerEvent(ref){this._events.push(()=>workspace.offref(ref));}
   async loadData(){return saved;}
   async saveData(value){writes.push(structuredClone(value));saved=structuredClone(value);}
   addSettingTab(tab){tabs.push(tab);}
  }
  class PluginSettingTab {constructor(app,plugin){this.app=app;this.plugin=plugin;this.containerEl=document.createElement('div');this.containerEl.empty=()=>this.containerEl.replaceChildren();}}
  class Setting {
   constructor(container){this.el=container.appendChild(document.createElement('label'));}
   setName(name){this.el.append(document.createTextNode(name));return this;}
   setDesc(){return this;}
   control(tag,type,fn){const input=this.el.appendChild(document.createElement(tag));if(type)input.type=type;const control={setValue:v=>{if(type==='checkbox')input.checked=v;else input.value=v;return control;},setDisabled:v=>{input.disabled=v;return control;},onChange:f=>{input.addEventListener('change',()=>f(type==='checkbox'?input.checked:input.value));return control;},addOption:(v,t)=>{input.add(new Option(t,v));return control;},setButtonText:t=>{input.textContent=t;return control;},onClick:f=>{input.addEventListener('click',f);return control;}};fn(control);return this;}
   addToggle(fn){return this.control('input','checkbox',fn);}
   addDropdown(fn){return this.control('select',null,fn);}
   addButton(fn){return this.control('button',null,fn);}
  }
  const module={exports:{}};new Function('module','require',source)(module,()=>({Plugin,Component,PluginSettingTab,Setting,Notice:class{constructor(message){notices.push(message);}}}));
  window.exports=module.exports;window.PluginClass=module.exports;
  window.app={workspace,plugins:{plugins:{}}};window.leaves=[];
  window.signal=c=>c.wrapperEl.dispatchEvent(new Event('pointerup',{bubbles:true}));
  window.makeCanvas=()=>{
   const wrapper=document.body.appendChild(document.createElement('div'));wrapper.className='canvas-wrapper';
   const nodes=new Map(['A','B','C','D'].map(id=>{const nodeEl=wrapper.appendChild(document.createElement('div'));nodeEl.className='canvas-node existing';nodeEl.style.backgroundColor='rgb(40,50,60)';return [id,{id,nodeEl}];}));
   const svg=wrapper.appendChild(document.createElementNS('http://www.w3.org/2000/svg','svg'));svg.classList.add('canvas-edges');
   const edge=(a,b)=>{const lineGroupEl=svg.appendChild(document.createElementNS(svg.namespaceURI,'g'));lineGroupEl.innerHTML='<path class="canvas-interaction-path" d="M0 0 L100 0"/><path class="canvas-display-path" d="M0 0 L100 0"/>';const lineEndGroupEl=svg.appendChild(document.createElementNS(svg.namespaceURI,'g'));lineEndGroupEl.innerHTML='<g><polygon class="canvas-path-end" points="0,0 6.5,10.4 -6.5,10.4"/></g>';return {from:{node:nodes.get(a)},to:{node:nodes.get(b)},lineGroupEl,lineEndGroupEl};};
   const canvas={wrapperEl:wrapper,nodes,edges:new Map([['AB',edge('A','B')],['CA',edge('C','A')],['BD',edge('B','D')]]),selection:new Set(),setData:()=>{throw Error('保存APIを呼んだ');},selectOnly:()=>{throw Error('選択APIを呼んだ');},setViewport:()=>{throw Error('視点APIを呼んだ');}};
   leaves.push({view:{canvas}});return canvas;
  };
  window.roles=c=>Object.fromEntries([...c.nodes].map(([id,n])=>[id,[...n.nodeEl.classList].filter(v=>v.startsWith('ccf-')).sort()]));
  window.canvas=makeCanvas();window.plugin=new PluginClass();plugin.app=app;
 },fs.readFileSync(path.join(__dirname,'../main.js'),'utf8'));
});
const frame=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
async function start(){await page.evaluate(async()=>{await plugin.load();for(const f of ready.splice(0))f();});await frame();}

test('FR-001・002 出入り両方向の直接相手だけを強調し2本先を除外する',async()=>{
 await page.evaluate(()=>canvas.selection.add(canvas.nodes.get('A')));await start();
 assert.deepEqual(await page.evaluate(()=>roles(canvas)),{A:['ccf-selected'],B:['ccf-neighbor'],C:['ccf-neighbor'],D:[]});
 const style=await page.evaluate(()=>{const a=getComputedStyle(canvas.nodes.get('A').nodeEl),b=getComputedStyle(canvas.nodes.get('B').nodeEl);return {a:a.outlineWidth,b:b.outlineWidth,color:a.outlineColor,shadow:a.boxShadow,width:canvas.nodes.get('A').nodeEl.getBoundingClientRect().width};});
 assert.equal(style.a,'6px');assert.equal(style.b,'4px');assert.equal(style.color,'rgb(150, 80, 240)');assert.notEqual(style.shadow,'none');assert.equal(style.width,200);
});
test('FR-002 複数選択の和集合・自己接続・重複・不正端点・線だけ選択を扱う',async()=>{
 await start();await page.evaluate(()=>{const A=canvas.nodes.get('A'),B=canvas.nodes.get('B');canvas.edges.set('self',{from:{node:A},to:{node:A}});canvas.edges.set('duplicate',{from:{node:A},to:{node:B}});canvas.edges.set('broken',{from:{node:A},to:{node:{id:'missing'}}});canvas.edges.set('null',null);canvas.selection=new Set([A,B]);signal(canvas);});await frame();
 assert.deepEqual(await page.evaluate(()=>roles(canvas)),{A:['ccf-selected'],B:['ccf-selected'],C:['ccf-neighbor'],D:['ccf-neighbor']});
 await page.evaluate(()=>{canvas.selection=new Set([canvas.edges.get('AB')]);signal(canvas);});await frame();assert.deepEqual(await page.evaluate(()=>roles(canvas)),{A:[],B:[],C:[],D:[]});
});
test('FR-001・002 孤立カードは自身のみ、グループ内や本文リンクは暗黙に辿らない',async()=>{
 await page.evaluate(()=>{canvas.edges.clear();canvas.nodes.get('A').getData=()=>({type:'group'});canvas.nodes.get('B').getData=()=>({type:'text',text:'[[合成ノート]]'});canvas.selection.add(canvas.nodes.get('A'));});await start();
 assert.deepEqual(await page.evaluate(()=>roles(canvas)),{A:['ccf-selected'],B:[],C:[],D:[]});
});
test('FR-003 接続変更・DOM再生成・削除に追従して旧要素のクラスを撤去する',async()=>{
 await page.evaluate(()=>canvas.selection.add(canvas.nodes.get('A')));await start();
 await page.evaluate(()=>{window.oldElement=canvas.nodes.get('B').nodeEl;const fresh=oldElement.cloneNode();fresh.className='canvas-node existing';oldElement.replaceWith(fresh);canvas.nodes.get('B').nodeEl=fresh;canvas.edges.delete('CA');signal(canvas);});await frame();
 assert.deepEqual(await page.evaluate(()=>({roles:roles(canvas),old:oldElement.className})),{roles:{A:['ccf-selected'],B:['ccf-neighbor'],C:[],D:[]},old:'canvas-node existing'});
 await page.evaluate(()=>{canvas.nodes.delete('B');signal(canvas);});await frame();assert.deepEqual(await page.evaluate(()=>roles(canvas)),{A:['ccf-selected'],C:[],D:[]});
});
test('FR-003 複数Canvasは同じIDでも独立し同一フレーム通知をまとめる',async()=>{
 await page.evaluate(()=>{window.second=makeCanvas();canvas.selection.add(canvas.nodes.get('A'));second.selection.add(second.nodes.get('D'));});await start();
 assert.deepEqual(await page.evaluate(()=>roles(second)),{A:[],B:['ccf-neighbor'],C:[],D:['ccf-selected']});
 const count=await page.evaluate(()=>{let count=0;const original=canvas.edges.values.bind(canvas.edges);canvas.edges.values=()=>{count++;return original();};for(let i=0;i<20;i++)signal(canvas);return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(count))));});assert.equal(count,1);
 await page.evaluate(()=>{leaves=leaves.filter(l=>l.view.canvas!==canvas);workspace.trigger('layout-change');});await frame();assert.deepEqual(await page.evaluate(()=>roles(canvas)),{A:[],B:[],C:[],D:[]});assert.deepEqual(await page.evaluate(()=>roles(second)),{A:[],B:['ccf-neighbor'],C:[],D:['ccf-selected']});
});
test('FR-004 選択解除と無効化で復元し元クラス・inline style・選択を維持する',async()=>{
 const before=await page.evaluate(()=>{canvas.selection.add(canvas.nodes.get('A'));return [...canvas.nodes].map(([id,n])=>[id,n.nodeEl.className,n.nodeEl.getAttribute('style')]);});await start();
 await page.evaluate(()=>{canvas.selection.clear();signal(canvas);});await frame();assert.deepEqual(await page.evaluate(()=>roles(canvas)),{A:[],B:[],C:[],D:[]});
 await page.evaluate(()=>{canvas.selection.add(canvas.nodes.get('A'));signal(canvas);plugin.unload();});await frame();
 assert.deepEqual(await page.evaluate(()=>[...canvas.nodes].map(([id,n])=>[id,n.nodeEl.className,n.nodeEl.getAttribute('style')])),before);
 assert.equal(await page.evaluate(()=>canvas.selection.has(canvas.nodes.get('A'))),true);assert.equal(await page.evaluate(()=>[...callbacks.values()].reduce((n,s)=>n+s.size,0)),0);assert.equal(await page.evaluate(()=>plugin.entries.size),0);
});
test('FR-004 レイアウト準備前の無効化で復活せず再有効化で監視が重複しない',async()=>{
 await page.evaluate(async()=>{canvas.selection.add(canvas.nodes.get('A'));await plugin.load();plugin.unload();for(const f of ready.splice(0))f();workspace.trigger('layout-change');});await frame();assert.deepEqual(await page.evaluate(()=>roles(canvas)),{A:[],B:[],C:[],D:[]});
 await page.evaluate(async()=>{plugin=new PluginClass();plugin.app=app;await plugin.load();for(const f of ready.splice(0))f();});await frame();assert.equal(await page.evaluate(()=>plugin.entries.size),1);
});
test('FR-003・005 Advanced Canvas未導入でも動作し依存通知と定期監視を使わない',async()=>{
 await page.evaluate(()=>{delete app.plugins;window.setInterval=()=>{throw Error('定期監視は禁止');};canvas.selection.add(canvas.nodes.get('A'));});await start();
 assert.deepEqual(await page.evaluate(()=>roles(canvas)),{A:['ccf-selected'],B:['ccf-neighbor'],C:['ccf-neighbor'],D:[]});
 assert.equal(await page.evaluate(()=>[...callbacks.keys()].some(k=>k.startsWith('advanced-canvas:'))),false);assert.equal(await page.evaluate(()=>notices.length),0);
});
test('FR-003・004 自身のクラス変化で再帰せず待機中に更新し続けない',async()=>{
 await start();await page.evaluate(()=>{window.renders=0;const render=plugin.controller.render.bind(plugin.controller);plugin.controller.render=c=>{renders++;render(c);};canvas.selection.add(canvas.nodes.get('A'));canvas.nodes.get('A').nodeEl.classList.add('is-selected');});await frame();
 await page.waitForTimeout(150);assert.equal(await page.evaluate(()=>renders),1);
 await page.evaluate(()=>{canvas.selection.clear();canvas.nodes.get('A').nodeEl.classList.remove('is-selected');});await frame();await page.waitForTimeout(150);assert.equal(await page.evaluate(()=>renders),2);
 assert.deepEqual(await page.evaluate(()=>roles(canvas)),{A:[],B:[],C:[],D:[]});
});
test('FR-005 不正なCanvasだけ解除し正常な別Canvasは維持する',async()=>{
 await page.evaluate(()=>{window.second=makeCanvas();canvas.selection.add(canvas.nodes.get('A'));second.selection.add(second.nodes.get('D'));});await start();await page.evaluate(()=>{window.savedNodes=canvas.nodes;canvas.nodes=null;signal(canvas);});await frame();
 assert.equal(await page.evaluate(()=>document.querySelectorAll('.ccf-selected').length),1);assert.deepEqual(await page.evaluate(()=>roles(second)),{A:[],B:['ccf-neighbor'],C:[],D:['ccf-selected']});assert.equal(await page.evaluate(()=>notices.length),1);
 await page.evaluate(()=>{canvas.nodes=savedNodes;workspace.trigger('layout-change');});await frame();assert.deepEqual(await page.evaluate(()=>roles(canvas)),{A:['ccf-selected'],B:['ccf-neighbor'],C:['ccf-neighbor'],D:[]});
});

test('FR-003 別documentのCanvasでも所有ウィンドウで更新し混在するMapとSetを扱う',async()=>{
 await page.evaluate(()=>{const iframe=document.body.appendChild(document.createElement('iframe'));window.otherWindow=iframe.contentWindow;window.second=makeCanvas();otherWindow.document.body.appendChild(second.wrapperEl);second.nodes=new otherWindow.Map(second.nodes);second.edges=new otherWindow.Map(second.edges);second.selection=new otherWindow.Set([second.nodes.get('A')]);});await start();
 await page.waitForFunction(()=>second.nodes.get('A').nodeEl.classList.contains('ccf-selected'));
 assert.deepEqual(await page.evaluate(()=>roles(second)),{A:['ccf-selected'],B:['ccf-neighbor'],C:['ccf-neighbor'],D:[]});
 await page.evaluate(()=>plugin.unload());assert.deepEqual(await page.evaluate(()=>roles(second)),{A:[],B:[],C:[],D:[]});
});

test('FR-005 workspace API欠落も例外を漏らさず通知し安全に停止する',async()=>{
 const result=await page.evaluate(async()=>{workspace.onLayoutReady=null;let error=null;try{await plugin.load();}catch(e){error=e.message;}return {error,notices:notices.length,callbacks:[...callbacks.values()].reduce((n,s)=>n+s.size,0)};});
 assert.deepEqual(result,{error:null,notices:1,callbacks:0});
});

test('FR-003 DOMのclass・d・子要素変更だけでも選択と接続へ追従する',async()=>{
 await start();await page.evaluate(()=>{canvas.selection.add(canvas.nodes.get('A'));canvas.nodes.get('A').nodeEl.classList.add('is-selected');});await frame();
 assert.deepEqual(await page.evaluate(()=>roles(canvas)),{A:['ccf-selected'],B:['ccf-neighbor'],C:['ccf-neighbor'],D:[]});
 await page.evaluate(()=>{canvas.edges.get('AB').to.node=canvas.nodes.get('D');canvas.edges.get('AB').lineGroupEl.querySelector('.canvas-display-path').setAttribute('d','M0 0 L200 0');});await frame();
 assert.deepEqual(await page.evaluate(()=>roles(canvas)),{A:['ccf-selected'],B:[],C:['ccf-neighbor'],D:['ccf-neighbor']});
 await page.evaluate(()=>{canvas.edges.get('CA').lineGroupEl.remove();canvas.edges.delete('CA');});await frame();assert.deepEqual(await page.evaluate(()=>roles(canvas)),{A:['ccf-selected'],B:[],C:[],D:['ccf-neighbor']});
});
test('FR-003・004 wrapper再生成とCanvas閉鎖で古い監視と表示を片付ける',async()=>{
 await page.evaluate(()=>canvas.selection.add(canvas.nodes.get('A')));await start();
 await page.evaluate(()=>{window.oldRoot=canvas.wrapperEl;const replacement=document.createElement('div');replacement.className='canvas-wrapper';document.body.append(replacement);while(oldRoot.firstChild)replacement.append(oldRoot.firstChild);canvas.wrapperEl=replacement;workspace.trigger('layout-change');});await frame();
 assert.equal(await page.evaluate(()=>plugin.entries.get(canvas).root===canvas.wrapperEl),true);
 await page.evaluate(()=>{leaves=[];workspace.trigger('layout-change');});await frame();assert.equal(await page.evaluate(()=>plugin.entries.size),0);assert.deepEqual(await page.evaluate(()=>roles(canvas)),{A:[],B:[],C:[],D:[]});
});
test('FR-007 線と矢印は両方向の直接接続だけ強調しズーム補正を維持する',async()=>{
 await page.evaluate(()=>canvas.selection.add(canvas.nodes.get('A')));await start();
 for(const zoom of [1,Math.sqrt(2)]) {
  const state=await page.evaluate(z=>{canvas.wrapperEl.style.setProperty('--zoom-multiplier',z);const style=e=>{const s=getComputedStyle(e);return {width:parseFloat(s.strokeWidth),stroke:s.stroke,fill:s.fill,filter:s.filter,pointer:s.pointerEvents}};return Object.fromEntries([...canvas.edges].map(([id,e])=>[id,{line:style(e.lineGroupEl.querySelector('.canvas-display-path')),arrow:style(e.lineEndGroupEl.querySelector('polygon')),hit:style(e.lineGroupEl.querySelector('.canvas-interaction-path'))}]));},zoom);
  for(const id of ['AB','CA']) {assert.ok(Math.abs(state[id].line.width-9*zoom)<.03);assert.equal(state[id].line.stroke,'rgb(150, 80, 240)');assert.match(state[id].line.filter,/drop-shadow/);assert.equal(state[id].arrow.fill,'rgb(150, 80, 240)');assert.equal(state[id].arrow.width,2);assert.ok(Math.abs(state[id].hit.width-24*zoom)<.03);assert.equal(state[id].hit.pointer,'stroke');assert.equal(state[id].hit.stroke,'rgba(0, 0, 0, 0)');}
  assert.ok(Math.abs(state.BD.line.width-2*zoom)<.03);assert.equal(state.BD.line.stroke,'rgb(90, 100, 110)');assert.equal(state.BD.line.filter,'none');
 }
});
test('FR-007 線だけの選択と解除・無効化でカードと線を適切に戻す',async()=>{
 await page.evaluate(()=>canvas.selection.add(canvas.edges.get('AB')));await start();assert.deepEqual(await page.evaluate(()=>roles(canvas)),{A:[],B:[],C:[],D:[]});
 assert.equal(await page.evaluate(()=>canvas.edges.get('AB').lineGroupEl.classList.contains('ccf-edge-focused')),true);
 const cleared=()=>page.evaluate(()=>({groups:[...canvas.edges.values()].every(e=>!e.lineGroupEl.classList.contains('ccf-edge-focused')&&!e.lineEndGroupEl.classList.contains('ccf-edge-focused')),width:getComputedStyle(canvas.edges.get('AB').lineGroupEl.querySelector('.canvas-display-path')).strokeWidth,color:getComputedStyle(canvas.edges.get('AB').lineEndGroupEl.querySelector('polygon')).fill}));
 await page.evaluate(()=>{canvas.selection.clear();signal(canvas);});await frame();assert.deepEqual(await cleared(),{groups:true,width:'2px',color:'rgb(90, 100, 110)'});
 await page.evaluate(()=>{canvas.selection.add(canvas.nodes.get('A'));signal(canvas);});await frame();await page.evaluate(()=>plugin.unload());assert.deepEqual(await cleared(),{groups:true,width:'2px',color:'rgb(90, 100, 110)'});
});
test('FR-007 無関係なCanvas外SVG・既存is-focused・線データを変更しない',async()=>{
 const before=await page.evaluate(()=>{const e=canvas.edges.get('AB');e.lineGroupEl.classList.add('is-focused');window.originalMarkup=e.lineGroupEl.innerHTML;const svg=document.body.appendChild(document.createElementNS('http://www.w3.org/2000/svg','svg'));svg.classList.add('canvas-edges');svg.innerHTML='<g class="ccf-edge-focused"><path id="outside-line" class="canvas-display-path"/></g>';canvas.selection.add(canvas.nodes.get('A'));return e.lineGroupEl.innerHTML;});await start();
 assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('#outside-line')).filter),'none');assert.equal(await page.evaluate(()=>canvas.edges.get('AB').lineGroupEl.classList.contains('is-focused')),true);
 await page.evaluate(()=>plugin.unload());assert.equal(await page.evaluate(()=>canvas.edges.get('AB').lineGroupEl.innerHTML),before);assert.equal(await page.evaluate(()=>canvas.edges.get('AB').lineGroupEl.className.baseVal),'is-focused');
});

test('FR-005 root欠落は当該Canvasの監視を外し通知を集約して復帰できる',async()=>{
 await page.evaluate(()=>canvas.selection.add(canvas.nodes.get('A')));await start();
 await page.evaluate(()=>{window.savedRoot=canvas.wrapperEl;canvas.wrapperEl=null;workspace.trigger('layout-change');});await frame();assert.equal(await page.evaluate(()=>plugin.entries.size),0);assert.deepEqual(await page.evaluate(()=>roles(canvas)),{A:[],B:[],C:[],D:[]});
 await page.evaluate(()=>workspace.trigger('layout-change'));await frame();assert.equal(await page.evaluate(()=>notices.length),1);
 await page.evaluate(()=>{canvas.wrapperEl=savedRoot;workspace.trigger('layout-change');});await frame();assert.deepEqual(await page.evaluate(()=>roles(canvas)),{A:['ccf-selected'],B:['ccf-neighbor'],C:['ccf-neighbor'],D:[]});
});
test('FR-007 矢印なし・表示DOM欠落・自己接続・重複線でも端点判定を維持する',async()=>{
 await page.evaluate(()=>{canvas.selection.add(canvas.nodes.get('A'));canvas.edges.get('AB').lineEndGroupEl.remove();delete canvas.edges.get('AB').lineEndGroupEl;canvas.edges.get('CA').lineGroupEl.remove();delete canvas.edges.get('CA').lineGroupEl;canvas.edges.set('self',{from:{node:canvas.nodes.get('A')},to:{node:canvas.nodes.get('A')}});canvas.edges.set('duplicate',{from:{node:canvas.nodes.get('A')},to:{node:canvas.nodes.get('B')}});});await start();
 assert.deepEqual(await page.evaluate(()=>roles(canvas)),{A:['ccf-selected'],B:['ccf-neighbor'],C:['ccf-neighbor'],D:[]});assert.equal(await page.evaluate(()=>canvas.edges.get('AB').lineGroupEl.classList.contains('ccf-edge-focused')),true);assert.equal(await page.evaluate(()=>notices.length),0);
});

test('FR-005 古いrootからの操作でも現在rootの欠落を検出して解除する',async()=>{
 await page.evaluate(()=>canvas.selection.add(canvas.nodes.get('A')));await start();
 await page.evaluate(()=>{window.savedRoot=canvas.wrapperEl;canvas.wrapperEl=null;savedRoot.dispatchEvent(new Event('pointerup',{bubbles:true}));});await frame();assert.equal(await page.evaluate(()=>plugin.entries.size),0);assert.deepEqual(await page.evaluate(()=>roles(canvas)),{A:[],B:[],C:[],D:[]});assert.equal(await page.evaluate(()=>notices.length),1);
});
test('FR-005 有効化後のworkspace API欠落も全表示を安全停止して復帰する',async()=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.evaluate(()=>canvas.selection.add(canvas.nodes.get('A')));await start();
 await page.evaluate(()=>{window.savedGetter=workspace.getLeavesOfType;workspace.getLeavesOfType=null;workspace.trigger('layout-change');});await frame();assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>plugin.entries.size),0);assert.deepEqual(await page.evaluate(()=>roles(canvas)),{A:[],B:[],C:[],D:[]});
 await page.evaluate(()=>{workspace.getLeavesOfType=savedGetter;workspace.trigger('layout-change');});await frame();assert.deepEqual(await page.evaluate(()=>roles(canvas)),{A:['ccf-selected'],B:['ccf-neighbor'],C:['ccf-neighbor'],D:[]});
});
test('FR-007 表示DOM付きの自己接続と重複線も個々の線と矢印を強調する',async()=>{
 await page.evaluate(()=>{const model=canvas.edges.get('AB');const clone=(a,b)=>{const lineGroupEl=model.lineGroupEl.cloneNode(true),lineEndGroupEl=model.lineEndGroupEl.cloneNode(true);model.lineGroupEl.parentNode.append(lineGroupEl,lineEndGroupEl);return {from:{node:canvas.nodes.get(a)},to:{node:canvas.nodes.get(b)},lineGroupEl,lineEndGroupEl};};canvas.edges.set('self',clone('A','A'));canvas.edges.set('duplicate',clone('A','B'));canvas.selection.add(canvas.nodes.get('A'));});await start();
 const edges=await page.evaluate(()=>['AB','self','duplicate'].map(id=>{const e=canvas.edges.get(id);return {line:e.lineGroupEl.classList.contains('ccf-edge-focused'),arrow:e.lineEndGroupEl.classList.contains('ccf-edge-focused'),width:getComputedStyle(e.lineGroupEl.querySelector('.canvas-display-path')).strokeWidth};}));assert.deepEqual(edges,[{line:true,arrow:true,width:'9px'},{line:true,arrow:true,width:'9px'},{line:true,arrow:true,width:'9px'}]);
});

test('FR-001 12.5%から200%でもカードと相手の枠・光彩の画面上の強さを保つ',async()=>{
 const originalOutside=await page.evaluate(()=>{const s=getComputedStyle(canvas.nodes.get('D').nodeEl);return {outline:parseFloat(s.outlineWidth),style:s.outlineStyle,shadow:s.boxShadow};});
 await page.evaluate(()=>canvas.selection.add(canvas.nodes.get('A')));await start();
 for(const zoom of [.125,.25,.5,1,2]) {
  const state=await page.evaluate(v=>{canvas.wrapperEl.style.setProperty('--zoom-multiplier',String(Math.sqrt(1/v)));canvas.wrapperEl.style.transform=`scale(${v})`;canvas.wrapperEl.style.transformOrigin='0 0';const read=id=>{const el=canvas.nodes.get(id).nodeEl,s=getComputedStyle(el);return {outline:parseFloat(s.outlineWidth),style:s.outlineStyle,offset:parseFloat(s.outlineOffset),shadow:s.boxShadow,width:el.getBoundingClientRect().width};};return {a:read('A'),b:read('B'),outside:read('D')};},zoom);
  assert.ok(Math.abs(state.a.outline*zoom-6)<.04,`自身:倍率${zoom} 実測${state.a.outline}`);assert.ok(Math.abs(state.b.outline*zoom-4)<.04,`相手:倍率${zoom} 実測${state.b.outline}`);
  assert.ok(Math.abs(state.a.offset*zoom-2)<.04);assert.ok(Math.abs(state.b.offset*zoom-2)<.04);
  assert.ok(state.a.shadow.includes(`0px 0px 0px ${3/zoom}px`));assert.ok(state.a.shadow.includes(` ${18/zoom}px 0px`));assert.ok(state.b.shadow.includes(`0px 0px 0px ${2/zoom}px`));assert.ok(state.b.shadow.includes(` ${12/zoom}px 0px`));
  assert.deepEqual({outline:state.outside.outline,style:state.outside.style,shadow:state.outside.shadow},originalOutside);assert.equal(state.outside.style,'none');assert.ok(Math.abs(state.a.width-200*zoom)<.04);
 }
});
test('FR-001 グループでも同じ枠補正となり倍率変数なしと解除も安全',async()=>{
 const readOriginal=()=>page.evaluate(()=>{const s=getComputedStyle(canvas.nodes.get('A').nodeEl);return {outline:s.outlineWidth,style:s.outlineStyle,shadow:s.boxShadow};});
 const original=await readOriginal();
 await page.evaluate(()=>{canvas.nodes.get('A').nodeEl.classList.add('canvas-node-group');canvas.selection.add(canvas.nodes.get('A'));});await start();
 const result=await page.evaluate(()=>{canvas.wrapperEl.style.setProperty('--zoom-multiplier','2');const el=canvas.nodes.get('A').nodeEl;return {outline:getComputedStyle(el).outlineWidth,width:el.getBoundingClientRect().width};});assert.deepEqual(result,{outline:'24px',width:200});
 await page.evaluate(()=>canvas.wrapperEl.style.setProperty('--zoom-multiplier','initial'));assert.equal(await page.evaluate(()=>getComputedStyle(canvas.nodes.get('A').nodeEl).outlineWidth),'6px');
 await page.evaluate(()=>{canvas.selection.clear();signal(canvas);});await frame();assert.deepEqual(await readOriginal(),original);assert.equal((await readOriginal()).style,'none');
});

// 設定値・保存先アダプターも合成値。実額ではない。書き戻さないこと。
test('FR-008・009 設定UIから個別の強さを保存し反映、失敗は元に戻し初期値へ復元する',async()=>{
 await page.evaluate(()=>canvas.selection.add(canvas.nodes.get('A')));await start();
 assert.equal(await page.evaluate(()=>writes.length),0);
 await page.evaluate(()=>{tabs[0].display();document.body.append(tabs[0].containerEl);});
 assert.equal(await page.locator('select').count(),3);
 await page.locator('select').nth(0).selectOption('strong');await page.waitForFunction(()=>writes.length===1);await frame();
 assert.equal(await page.evaluate(()=>getComputedStyle(canvas.nodes.get('A').nodeEl).outlineWidth),'9px');
 assert.equal(await page.evaluate(()=>getComputedStyle(canvas.nodes.get('B').nodeEl).outlineWidth),'4px');
 await page.locator('select').nth(1).selectOption('weak');await page.waitForFunction(()=>writes.length===2);await frame();
 assert.equal(await page.evaluate(()=>getComputedStyle(canvas.nodes.get('B').nodeEl).outlineWidth),'2px');
 await page.locator('select').nth(2).selectOption('strong');await page.waitForFunction(()=>writes.length===3);await frame();
 assert.deepEqual(await page.evaluate(()=>{const e=canvas.edges.get('AB');return [getComputedStyle(e.lineGroupEl.querySelector('.canvas-display-path')).strokeWidth,getComputedStyle(e.lineEndGroupEl.querySelector('polygon')).strokeWidth,getComputedStyle(e.lineGroupEl.querySelector('.canvas-interaction-path')).strokeWidth];}),['13.5px','3px','24px']);
 await page.evaluate(()=>{plugin.saveData=async()=>{throw Error('合成保存失敗');};});
 await page.locator('select').nth(0).selectOption('weak');await page.waitForFunction(()=>notices.length===1);await frame();
 assert.equal(await page.locator('select').nth(0).inputValue(),'strong');
 assert.equal(await page.evaluate(()=>plugin.settings.selectedStrength),'strong');
 await page.evaluate(()=>{plugin.saveData=async v=>{saved=structuredClone(v);writes.push(saved);};});
 await page.locator('input[type=checkbox]').uncheck();await page.waitForFunction(()=>!plugin.settings.enabled);await frame();
 assert.equal(await page.evaluate(()=>plugin.entries.size),0);assert.deepEqual(await page.evaluate(()=>roles(canvas)),{A:[],B:[],C:[],D:[]});
 await page.locator('button').click();await page.waitForFunction(()=>plugin.settings.enabled&&plugin.settings.selectedStrength==='normal');await frame();
 assert.equal(await page.evaluate(()=>getComputedStyle(canvas.nodes.get('A').nodeEl).outlineWidth),'6px');
 assert.deepEqual(await page.evaluate(()=>saved),{enabled:true,selectedStrength:'normal',neighborStrength:'normal',edgeStrength:'normal'});
});
test('FR-009 型違い・未知値・配列を項目別に初期値へ戻し読取時に保存しない',async()=>{
 const result=await page.evaluate(()=>[null,[],{enabled:'false',selectedStrength:'invalid',neighborStrength:'weak',edgeStrength:'strong',unknown:'discard'}].map(v=>exports.normalizeSettings(v)));
 assert.deepEqual(result,[{enabled:true,selectedStrength:'normal',neighborStrength:'normal',edgeStrength:'normal'},{enabled:true,selectedStrength:'normal',neighborStrength:'normal',edgeStrength:'normal'},{enabled:true,selectedStrength:'normal',neighborStrength:'weak',edgeStrength:'strong'}]);
 await page.evaluate(()=>{saved={enabled:false,selectedStrength:'strong'};});await start();
 assert.equal(await page.evaluate(()=>plugin.entries.size),0);assert.equal(await page.evaluate(()=>writes.length),0);
 await page.evaluate(async()=>{await plugin.updateSettings({enabled:true});plugin.unload();plugin=new PluginClass();plugin.app=app;await plugin.load();for(const f of ready.splice(0))f();});await frame();
 assert.equal(await page.evaluate(()=>plugin.settings.selectedStrength),'strong');assert.equal(await page.evaluate(()=>writes.length),1);
});
test('FR-009 読取失敗は初期値で動作し設定をロックして既存値を上書きしない',async()=>{
 await page.evaluate(()=>{plugin.loadData=async()=>{throw Error('合成読取失敗');};canvas.selection.add(canvas.nodes.get('A'));});await start();
 assert.equal(await page.evaluate(()=>notices.length),1);assert.equal(await page.evaluate(()=>getComputedStyle(canvas.nodes.get('A').nodeEl).outlineWidth),'6px');
 await page.evaluate(()=>{tabs[0].display();document.body.append(tabs[0].containerEl);});
 assert.equal(await page.locator('select:disabled').count(),3);
 assert.equal(await page.evaluate(()=>plugin.updateSettings({enabled:false})),false);assert.equal(await page.evaluate(()=>writes.length),0);
});
test('FR-009 保存は直列化し前の成功値へ統合、アンロード後は待機保存や表示を再開しない',async()=>{
 await start();
 await page.evaluate(()=>{window.release=null;plugin.saveData=async v=>{writes.push(structuredClone(v));if(writes.length===1)await new Promise(r=>release=r);saved=structuredClone(v);};window.first=plugin.updateSettings({selectedStrength:'strong'});window.second=plugin.updateSettings({neighborStrength:'weak'});});
 await page.waitForFunction(()=>writes.length===1);assert.equal(await page.evaluate(()=>plugin.settings.selectedStrength),'normal');
 await page.evaluate(()=>release());await page.evaluate(()=>Promise.all([first,second]));
 assert.deepEqual(await page.evaluate(()=>writes[1]),{enabled:true,selectedStrength:'strong',neighborStrength:'weak',edgeStrength:'normal'});
 await page.evaluate(()=>{plugin.saveData=async v=>{writes.push(v);await new Promise(r=>release=r);};window.first=plugin.updateSettings({enabled:false});window.second=plugin.updateSettings({edgeStrength:'strong'});});await page.waitForFunction(()=>writes.length===3);
 await page.evaluate(()=>{plugin.unload();release();});await page.evaluate(()=>Promise.all([first,second]));await frame();
 assert.equal(await page.evaluate(()=>writes.length),3);assert.equal(await page.evaluate(()=>plugin.entries.size),0);
});
test('FR-009 遅い読取中のアンロードは設定タブも監視も復活させない',async()=>{
 await page.evaluate(()=>{plugin.loadData=()=>new Promise(r=>window.release=r);window.loading=plugin.load();plugin.unload();release({enabled:true});});await page.evaluate(()=>loading);await frame();
 assert.equal(await page.evaluate(()=>tabs.length),0);assert.equal(await page.evaluate(()=>plugin.entries.size),0);assert.equal(await page.evaluate(()=>[...callbacks.values()].reduce((n,s)=>n+s.size,0)),0);
});
test('FR-008 3段階それぞれの枠・光彩・線・矢印を倍率どおり変え余白・色を保つ',async()=>{
 await page.evaluate(()=>canvas.selection.add(canvas.nodes.get('A')));await start();
 for(const [strength,factor] of [['weak',.5],['normal',1],['strong',1.5]]) {
  await page.evaluate(async value=>{await plugin.updateSettings({selectedStrength:value,neighborStrength:value,edgeStrength:value});},strength);await frame();
  const s=await page.evaluate(()=>{const a=getComputedStyle(canvas.nodes.get('A').nodeEl),b=getComputedStyle(canvas.nodes.get('B').nodeEl),e=canvas.edges.get('AB'),line=getComputedStyle(e.lineGroupEl.querySelector('.canvas-display-path')),arrow=getComputedStyle(e.lineEndGroupEl.querySelector('polygon'));return {a:parseFloat(a.outlineWidth),b:parseFloat(b.outlineWidth),offset:a.outlineOffset,color:a.outlineColor,shadow:a.boxShadow,bShadow:b.boxShadow,line:parseFloat(line.strokeWidth),glow:line.filter,arrow:parseFloat(arrow.strokeWidth)};});
  assert.equal(s.a,6*factor);assert.equal(s.b,4*factor);assert.equal(s.line,9*factor);assert.equal(s.arrow,2*factor);assert.equal(s.offset,'2px');assert.equal(s.color,'rgb(150, 80, 240)');
  assert.ok(s.shadow.includes(`0px 0px 0px ${3*factor}px`));assert.ok(s.shadow.includes(` ${18*factor}px 0px`));assert.ok(s.bShadow.includes(` ${12*factor}px 0px`));assert.ok(s.glow.includes(` ${3*factor}px`));
 }
 await page.evaluate(()=>plugin.unload());assert.equal(await page.evaluate(()=>document.querySelectorAll('[class*="ccf-strength"]').length),0);
});
test('FR-011 設定名・説明・選択肢・全通知とmanifest説明を英語にする',async()=>{
 const existing={enabled:true,selectedStrength:'strong',neighborStrength:'weak',edgeStrength:'normal'};
 await page.evaluate(v=>{saved=v;},existing);
 await start();assert.deepEqual(await page.evaluate(()=>plugin.settings),existing);assert.equal(await page.evaluate(()=>writes.length),0);await page.evaluate(()=>{tabs[0].display();document.body.append(tabs[0].containerEl);});
 assert.equal(await page.locator('label').nth(0).textContent(),'Enable highlighting');
 assert.deepEqual(await page.locator('select').nth(0).locator('option').allTextContents(),['Weak','Normal (default)','Strong']);
 const labels=await page.locator('label').allTextContents();
 assert.ok(labels[1].startsWith('Selected card'));assert.ok(labels[2].startsWith('Directly connected cards'));assert.ok(labels[3].startsWith('Connecting lines and arrows'));assert.equal(await page.locator('button').textContent(),'Reset to defaults');
 await page.evaluate(async()=>{plugin.saveData=async()=>{throw Error('synthetic failure');};await plugin.updateSettings({enabled:false});plugin.notifyOnce();plugin.unload();plugin=new PluginClass();plugin.app=app;plugin.loadData=async()=>{throw Error('synthetic failure');};await plugin.load();});
 const notices=await page.evaluate(()=>window.notices);
 assert.equal(notices.length,3);for(const text of notices){assert.doesNotMatch(text,/[\u3040-\u30ff\u3400-\u9fff]/);assert.match(text,/[A-Za-z]/);}
 const manifest=JSON.parse(fs.readFileSync(path.join(__dirname,'../manifest.json'),'utf8'));
 assert.equal(manifest.version,'0.3.2');assert.equal(manifest.description,'Highlight selected cards, directly connected cards, and connecting lines and arrows with adjustable strength.');
 const source=fs.readFileSync(path.join(__dirname,'../main.js'),'utf8');
 for(const match of source.matchAll(/\.setDesc\('([^']*)'\)/g)){assert.doesNotMatch(match[1],/[\u3040-\u30ff\u3400-\u9fff]/);assert.match(match[1],/[A-Za-z]/);}
});
