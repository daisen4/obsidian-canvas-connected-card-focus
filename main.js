'use strict';
const {Plugin, Notice, PluginSettingTab, Setting}=require('obsidian');
const SELECTED='ccf-selected',NEIGHBOR='ccf-neighbor',EDGE='ccf-edge-focused';
const WEAK='ccf-strength-weak',STRONG='ccf-strength-strong';
const OWN=new Set([SELECTED,NEIGHBOR,EDGE,WEAK,STRONG]);
const DEFAULT_SETTINGS=Object.freeze({enabled:true,selectedStrength:'normal',neighborStrength:'normal',edgeStrength:'normal'});
function normalizeSettings(value) {
  const input=value&&typeof value==='object'&&!Array.isArray(value)?value:{};
  const result={enabled:typeof input.enabled==='boolean'?input.enabled:true};
  for(const key of ['selectedStrength','neighborStrength','edgeStrength'])result[key]=['weak','normal','strong'].includes(input[key])?input[key]:'normal';
  return result;
}
const OPERATIONS=['pointerup','keyup','focusin'];

// 保存APIやDOM上の位置から関係を推測せず、現在の直接接続だけを読む。
function getRoles(canvas) {
  if(typeof canvas?.nodes?.values!=='function'||typeof canvas?.edges?.values!=='function'||typeof canvas?.selection?.has!=='function')throw Error('Unsupported Canvas');
  const nodes=new Set(canvas.nodes.values()),selected=new Set(),neighbors=new Set(),focusedEdges=new Set();
  for(const node of nodes) {
    if(!node?.nodeEl?.classList)throw Error('Unsupported node');
    if(canvas.selection.has(node))selected.add(node);
  }
  for(const edge of canvas.edges.values()) {
    const from=edge?.from?.node,to=edge?.to?.node;
    if(!nodes.has(from)||!nodes.has(to))continue;
    if(selected.has(from)&&!selected.has(to))neighbors.add(to);
    if(selected.has(to)&&!selected.has(from))neighbors.add(from);
    if(selected.has(from)||selected.has(to)||canvas.selection.has(edge))focusedEdges.add(edge);
  }
  return {selected,neighbors,focusedEdges};
}
function externalClasses(value){return String(value||'').split(/\s+/).filter(c=>c&&!OWN.has(c)).sort().join(' ');}
function hasExternalMutation(records) {
  return records.some(r=>r.type!=='attributes'||r.attributeName!=='class'||externalClasses(r.oldValue)!==externalClasses(r.target.getAttribute('class')));
}
function supportedRoot(root) {
  const win=root?.ownerDocument?.defaultView;
  return !!root?.isConnected&&typeof root.addEventListener==='function'&&typeof root.removeEventListener==='function'&&typeof win?.MutationObserver==='function'&&typeof win.requestAnimationFrame==='function'&&typeof win.cancelAnimationFrame==='function';
}
class FocusController {
  constructor(settings=()=>DEFAULT_SETTINGS){this.elements=new Map();this.settings=settings;}
  clear(canvas){for(const el of this.elements.get(canvas)||[])el.classList.remove(...OWN);this.elements.delete(canvas);}
  clearAll(){for(const c of [...this.elements.keys()])this.clear(c);}
  render(canvas) {
    const settings=normalizeSettings(this.settings());
    if(!settings.enabled){this.clear(canvas);return;}
    let roles;
    try{roles=getRoles(canvas);}catch(error){this.clear(canvas);throw error;}
    const desired=new Map();
    const add=(el,role)=>{if(el?.classList)desired.set(el,role);};
    for(const n of roles.neighbors)add(n.nodeEl,NEIGHBOR);
    for(const n of roles.selected)add(n.nodeEl,SELECTED);
    for(const e of roles.focusedEdges) {
      if(!e.lineGroupEl?.classList)continue;
      add(e.lineGroupEl,EDGE);add(e.lineEndGroupEl,EDGE);
    }
    for(const el of this.elements.get(canvas)||[])if(!desired.has(el))el.classList.remove(...OWN);
    // 変更のない属性は再設定しない。自身のMutationObserverで更新が循環するのを防ぐ。
    for(const [el,role] of desired)for(const name of OWN) {
      const strength=settings[role===SELECTED?'selectedStrength':role===NEIGHBOR?'neighborStrength':'edgeStrength'];
      const want=name===role||(name===WEAK&&strength==='weak')||(name===STRONG&&strength==='strong');
      if(el.classList.contains(name)!==want)el.classList.toggle(name,want);
    }
    if(desired.size)this.elements.set(canvas,new Set(desired.keys()));else this.elements.delete(canvas);
  }
}
class ConnectedCardFocus extends Plugin {
  async onload() {
    this.stopped=false;this.ready=false;this.warned=false;this.refreshFrame=null;
    this.settings={...DEFAULT_SETTINGS};this.canSaveSettings=true;this.saveQueue=Promise.resolve();
    this.controller=new FocusController(()=>this.settings);this.pending=new Map();this.entries=new Map();
    try{this.settings=normalizeSettings(await this.loadData());}
    catch(_){this.canSaveSettings=false;if(!this.stopped)new Notice('Could not load settings. Defaults are in use; settings changes and saving are disabled.');}
    if(this.stopped)return;
    this.settingsTab=new FocusSettingsTab(this.app,this);this.addSettingTab(this.settingsTab);
    const ws=this.app.workspace;
    if(!this.ensureWorkspace())return;
    for(const event of ['layout-change','active-leaf-change','file-open'])this.registerEvent(ws.on(event,()=>this.queueRefresh()));
    ws.onLayoutReady(()=>{if(!this.stopped){this.ready=true;this.refresh();}});
  }
  updateSettings(patch) {
    const operation=async()=>{
      if(this.stopped||!this.canSaveSettings)return false;
      const next=normalizeSettings({...this.settings,...patch});
      try{await this.saveData(next);}
      catch(_){if(!this.stopped){new Notice('Could not save settings. Your previous settings have been kept.');this.settingsTab?.sync();}return false;}
      if(this.stopped)return false;
      this.settings=next;this.settingsTab?.sync();
      if(next.enabled)this.refresh();else this.stopDisplays();
      return true;
    };
    const result=this.saveQueue.then(operation);
    this.saveQueue=result.catch(()=>false);return result;
  }
  notifyOnce(){if(!this.warned&&!this.stopped){this.warned=true;new Notice('Canvas highlighting has stopped. Check compatibility with your Obsidian version.');}}
  ensureWorkspace() {
    const ws=this.app.workspace;
    if(['on','offref','onLayoutReady','getLeavesOfType'].every(k=>typeof ws?.[k]==='function'))return true;
    this.stopDisplays();this.notifyOnce();return false;
  }
  stopDisplays() {
    if(this.refreshFrame!==null)window.cancelAnimationFrame(this.refreshFrame);
    this.refreshFrame=null;
    for(const c of new Set([...this.entries.keys(),...this.pending.keys(),...this.controller.elements.keys()]))this.forget(c);
  }
  canvases() {
    try{return new Set(this.app.workspace.getLeavesOfType('canvas').map(l=>l.view?.canvas).filter(Boolean));}
    catch(_){this.stopDisplays();this.notifyOnce();return null;}
  }
  queueRefresh() {
    if(this.stopped||!this.ready||!this.ensureWorkspace()||this.refreshFrame!==null)return;
    this.refreshFrame=window.requestAnimationFrame(()=>{this.refreshFrame=null;this.refresh();});
  }
  refresh() {
    if(this.stopped||!this.ready||!this.ensureWorkspace())return;
    if(!this.settings.enabled){this.stopDisplays();return;}
    const live=this.canvases();if(!live)return;
    for(const canvas of this.entries.keys())if(!live.has(canvas))this.forget(canvas);
    for(const canvas of live) {
      const root=canvas.wrapperEl,win=root?.ownerDocument?.defaultView;
      if(!supportedRoot(root)) {
        this.forget(canvas);this.notifyOnce();continue;
      }
      if(this.entries.get(canvas)?.root!==root) {
        this.forget(canvas);
        try {
          const observer=new win.MutationObserver(records=>{if(!this.stopped&&hasExternalMutation(records))this.schedule(canvas);});
          const operation=()=>this.schedule(canvas);
          observer.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['class','d','points'],attributeOldValue:true});
          for(const event of OPERATIONS)root.addEventListener(event,operation,true);
          this.entries.set(canvas,{root,observer,operation});
        }catch(_){this.forget(canvas);this.notifyOnce();continue;}
      }
      this.schedule(canvas);
    }
  }
  schedule(canvas) {
    if(this.stopped||!this.settings.enabled||!this.ready||!this.ensureWorkspace()||this.pending.has(canvas)||!this.entries.has(canvas))return;
    if(!supportedRoot(canvas.wrapperEl)||this.entries.get(canvas).root!==canvas.wrapperEl){this.forget(canvas);if(!supportedRoot(canvas.wrapperEl))this.notifyOnce();return;}
    const win=this.entries.get(canvas).root.ownerDocument.defaultView;
    const id=win.requestAnimationFrame(()=>{
      this.pending.delete(canvas);
      if(this.stopped||!this.settings.enabled||!this.ensureWorkspace())return;
      const live=this.canvases();if(!live)return;
      if(!live.has(canvas)){this.forget(canvas);return;}
      if(!supportedRoot(canvas.wrapperEl)||this.entries.get(canvas)?.root!==canvas.wrapperEl){this.forget(canvas);if(!supportedRoot(canvas.wrapperEl))this.notifyOnce();return;}
      try{this.controller.render(canvas);}catch(_){this.forget(canvas);this.notifyOnce();}
    });
    this.pending.set(canvas,{win,id});
  }
  forget(canvas) {
    const entry=this.entries.get(canvas);
    if(entry) {
      entry.observer.disconnect();
      for(const event of OPERATIONS)entry.root.removeEventListener(event,entry.operation,true);
      this.entries.delete(canvas);
    }
    const queued=this.pending.get(canvas);
    if(queued){queued.win.cancelAnimationFrame(queued.id);this.pending.delete(canvas);}
    this.controller.clear(canvas);
  }
  onunload() {
    this.stopped=true;this.ready=false;
    this.stopDisplays();
  }
}
class FocusSettingsTab extends PluginSettingTab {
  constructor(app,plugin){super(app,plugin);this.plugin=plugin;this.controls=new Map();}
  display() {
    this.containerEl.empty();this.controls.clear();
    new Setting(this.containerEl).setName('Enable highlighting').setDesc('Keep the standard selection indicators unchanged.').addToggle(control=>{
      this.controls.set('enabled',control);control.onChange(value=>this.plugin.updateSettings({enabled:value}));
    });
    for(const [key,label] of [['selectedStrength','Selected card'],['neighborStrength','Directly connected cards'],['edgeStrength','Connecting lines and arrows']]) {
      new Setting(this.containerEl).setName(label).addDropdown(control=>{
        this.controls.set(key,control);
        control.addOption('weak','Weak').addOption('normal','Normal (default)').addOption('strong','Strong').onChange(value=>this.plugin.updateSettings({[key]:value}));
      });
    }
    new Setting(this.containerEl).setName('Reset to defaults').setDesc('Enable highlighting and set all strengths to Normal.').addButton(control=>{
      this.resetControl=control;control.setButtonText('Reset to defaults').onClick(()=>this.plugin.updateSettings(DEFAULT_SETTINGS));
    });
    this.sync();
  }
  sync() {
    if(this.plugin.stopped)return;
    for(const [key,control] of this.controls)control.setValue(this.plugin.settings[key]).setDisabled(!this.plugin.canSaveSettings);
    this.resetControl?.setDisabled(!this.plugin.canSaveSettings);
  }
}
module.exports=ConnectedCardFocus;
module.exports.normalizeSettings=normalizeSettings;
module.exports.getRoles=getRoles;
module.exports.FocusController=FocusController;
