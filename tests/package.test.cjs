// 入力を壊すfixture操作は一時領域のみ。検査処理は読取専用。
// テストが作る異常値は合成値。実額ではない。書き戻さないこと。
// 配布ファイルはそのまま検査するが、公開著者の実値は本ファイルへ複製しない。
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const crypto=require('node:crypto');
const ROOT=path.resolve(__dirname,'..');
const FILES=[".github/workflows/canvas-connected-card-focus-ci.yml", ".gitignore", "LICENSE", "README.md", "main.js", "manifest.json", "package-lock.json", "package.json", "styles.css", "tests/focus.test.cjs", "tests/package.test.cjs", "versions.json"];
// 候補の完全性基準。manifest・LICENSEは承認済み。README変更は公開前に本人確認する。
const HASHES={
  "main.js": "8c4cd1d1ae1018924cdb445b1b3891efb0d6f54eebee7c9aed29cc5c8dc15958",
  "styles.css": "8ac125022312a338a505a719868e6ac1c7351de5f46ddccb22a0c709186eda9c",
  "manifest.json": "f781aba1e3f614915be1ed517986a6c45402fa513939006fbbe574adb89f5dbc",
  "README.md": "ebd17f2329ce2984349eb81f798534a0b542f5163d6941ad0760ac2d8c22a696",
  "LICENSE": "eb531846264663e49f5d67878ca0a5d81b0b6959304745efdab1a32c56ddde68",
  "versions.json": "d7803023bfcba1e82b83987ad50e134abd3924eae82f4c74f02306a07b0160af",
  "package.json": "2bbdde15e7b17cf1c9552c057e0745e8a017e92c266710ee6b4ec0cdf5251b3a",
  "package-lock.json": "cce0d287fd53b0213e19b7626cb3c7b3601ad6239c6e84924f7d701401b97518",
  "tests/focus.test.cjs": "bf0ce0ab944adc9549be094c65ee643c6a60e3504bf14c863c02cd6acdfe8363"
};
const WORKFLOW="name: Canvas Connected Card Focus tests\non: [push, pull_request]\npermissions:\n  contents: read\njobs:\n  test:\n    runs-on: ubuntu-latest\n    timeout-minutes: 10\n    steps:\n      - uses: actions/checkout@d23441a48e516b6c34aea4fa41551a30e30af803 # v6\n        with:\n          persist-credentials: false\n      - uses: actions/setup-node@249970729cb0ef3589644e2896645e5dc5ba9c38 # v6\n        with:\n          node-version: '24'\n      - run: npm ci --ignore-scripts\n      - run: npx --no-install playwright install --with-deps chromium\n      - run: npm test\n";
const IGNORE="node_modules/\nplaywright-report/\ntest-results/\n.DS_Store\n";
const SHA=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
function check(root){
 const dirs=new Set(['tests','.github','.github/workflows']);const found=[];
 const rootStat=fs.lstatSync(root);assert.ok(rootStat.isDirectory()&&!rootStat.isSymbolicLink(),'root must be a real directory');
 function walk(dir,prefix=''){
  for(const name of fs.readdirSync(dir).sort()){
   const p=path.join(dir,name),relative=prefix+name,s=fs.lstatSync(p);
   assert.ok(!s.isSymbolicLink(),'symbolic links are not allowed');
   if(!prefix&&['.git','node_modules'].includes(name)){assert.ok(s.isDirectory(),'local generated entries must be directories');continue;}
   if(s.isDirectory()){assert.ok(dirs.has(relative),'unknown directory');walk(p,relative+'/');}
   else{assert.ok(s.isFile()&&s.nlink===1,'only single-link regular files are allowed');found.push(relative);}
  }
 }
 walk(root);assert.deepEqual(found.sort(),FILES,'exactly the approved twelve source files are required');
 const read=n=>fs.readFileSync(path.join(root,n));const json=n=>JSON.parse(read(n));
 const m=json('manifest.json');
 assert.equal(m.id,'canvas-connected-card-focus');assert.equal(m.name,'Canvas Connected Card Focus');assert.equal(m.version,'0.3.2');assert.equal(m.minAppVersion,'1.15.1');assert.equal(m.isDesktopOnly,true);
 assert.ok(typeof m.author==='string'&&m.author.trim()===m.author&&m.author.length>0&&!/[\p{Cc}\p{Cf}]/u.test(m.author),'valid public author required');
 assert.ok(typeof m.description==='string'&&m.description.trim()&&[...m.description].length<=250&&m.description.endsWith('.')&&!/obsidian/i.test(m.description),'valid description required');assert.ok(!('fundingUrl' in m),'funding is not enabled for this candidate');
 assert.deepEqual(json('versions.json'),{'0.3.2':'1.15.1'});
 const license=read('LICENSE').toString();assert.ok(license.startsWith('MIT License\n\nCopyright (c) 2026 '+m.author+'\n'),'MIT author must match');
 const p=json('package.json'),l=json('package-lock.json');
 assert.deepEqual(p,{name:'canvas-connected-card-focus-tests',version:'0.3.2',private:true,scripts:{test:'node --test tests/*.test.cjs'},devDependencies:{playwright:'1.62.1'}});
 assert.equal(l.lockfileVersion,3);assert.equal(l.name,p.name);assert.equal(l.version,p.version);assert.deepEqual(l.packages[''],{name:p.name,version:p.version,devDependencies:p.devDependencies});
 assert.deepEqual(Object.keys(l.packages).sort(),['','node_modules/fsevents','node_modules/playwright','node_modules/playwright-core']);
 assert.equal(l.packages['node_modules/playwright'].version,'1.62.1');assert.equal(l.packages['node_modules/playwright-core'].version,'1.62.1');
 assert.equal(read('.github/workflows/canvas-connected-card-focus-ci.yml').toString(),WORKFLOW,'CI must match the read-only pinned workflow');
 assert.equal(read('.gitignore').toString(),IGNORE,'generated files must be ignored');
 for(const [n,want] of Object.entries(HASHES))assert.equal(SHA(read(n)),want,'approved bytes changed: '+n);
 return true;
}
function fixture(t){const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ccf-package-test-'));t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));for(const n of FILES){const target=path.join(tmp,n);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(path.join(ROOT,n),target);}return tmp;}
function edit(root,n,fn){const p=path.join(root,n);fs.writeFileSync(p,JSON.stringify(fn(JSON.parse(fs.readFileSync(p)))));}
function bytes(root){return Object.fromEntries(FILES.map(n=>[n,fs.readFileSync(path.join(root,n)).toString('base64')]));}

test('FR-014・016・017 12件の公開構成と掲載済み状態・導入・添付案内を検証する',()=>{
 assert.equal(check(ROOT),true);
 const readme=fs.readFileSync(path.join(ROOT,'README.md'),'utf8');
 assert.match(readme,/## Status and compatibility/);
 assert.match(readme,/This plugin is listed in the Obsidian community directory/);
 assert.doesNotMatch(readme,/not yet listed in the Obsidian community directory/);
 assert.match(readme,/## Community installation/);
 assert.ok(readme.indexOf('## Community installation')<readme.indexOf('## Manual installation'));
 assert.match(readme,/Settings > Community plugins > Browse/);
 assert.match(readme,/Search for \*\*Canvas Connected Card Focus\*\*/);
 assert.match(readme,/Select \*\*Install\*\*, then \*\*Enable\*\*/);
 assert.doesNotMatch(readme,/local release candidate/);
 assert.match(readme,/For versioned downloads, use the assets attached to a GitHub release/);
 assert.match(readme,/`main\.js`, `manifest\.json`, and `styles\.css`/);
 assert.match(readme,/Source code archives are not the three-file installation bundle/);
});
test('FR-017 各必須ファイルの欠落を拒否する',t=>{for(const n of FILES){const r=fixture(t);fs.unlinkSync(path.join(r,n));assert.throws(()=>check(r));}});
test('FR-017 未知ファイルと空の未知ディレクトリを拒否する',t=>{for(const directory of [false,true]){const r=fixture(t);if(directory)fs.mkdirSync(path.join(r,'unknown'));else fs.writeFileSync(path.join(r,'data.json'),'合成値。実額ではない。書き戻さないこと。');assert.throws(()=>check(r));}});
test('FR-017 ファイル・ディレクトリ・rootのシンボリックリンクを拒否する',t=>{
 for(const target of ['main.js','tests','node_modules']){const r=fixture(t),p=path.join(r,target);if(fs.existsSync(p))fs.rmSync(p,{recursive:true});fs.symlinkSync(target==='main.js'?path.join(ROOT,'main.js'):path.join(ROOT,'tests'),p);assert.throws(()=>check(r),/symbolic/);}
 const r=fixture(t),link=r+'-link';t.after(()=>fs.unlinkSync(link));fs.symlinkSync(r,link);assert.throws(()=>check(link),/real directory/);
});
test('FR-017 ハードリンクと通常ファイルの代わりのディレクトリを拒否する',t=>{for(const hard of [true,false]){const r=fixture(t),p=path.join(r,'main.js');fs.unlinkSync(p);if(hard)fs.linkSync(path.join(ROOT,'main.js'),p);else fs.mkdirSync(p);assert.throws(()=>check(r));}});
test('FR-017 不正なmanifestと版対応を拒否する',t=>{
 for(const patch of [{id:'synthetic-other'},{version:'0.3.1'},{minAppVersion:'1.14.0'},{isDesktopOnly:false},{author:''},{author:'synthetic\nname'},{description:''},{description:'x'.repeat(250)+'.'},{description:'Missing period'},{description:'Use oBsIdIaN.'},{fundingUrl:'synthetic'},{extra:true}]){const r=fixture(t);edit(r,'manifest.json',m=>({...m,...patch}));assert.throws(()=>check(r));}
 const r=fixture(t);edit(r,'versions.json',v=>({...v,'0.3.1':'1.14.0'}));assert.throws(()=>check(r));
});
test('FR-017 authorとMIT表記の同時改変も承認済みハッシュで拒否する',t=>{
 const r=fixture(t);edit(r,'manifest.json',m=>({...m,author:'Synthetic Other Author'}));const p=path.join(r,'LICENSE');fs.writeFileSync(p,fs.readFileSync(p,'utf8').replace(/Copyright \(c\) 2026 .*/, 'Copyright (c) 2026 Synthetic Other Author'));assert.throws(()=>check(r),/approved bytes changed/);
});
test('FR-017 scripts・依存・lock・CIの改変を拒否する',t=>{
 for(const mutate of [r=>edit(r,'package.json',p=>({...p,scripts:{...p.scripts,postinstall:'echo synthetic'}})),r=>edit(r,'package.json',p=>({...p,devDependencies:{playwright:'^1.62.1'}})),r=>edit(r,'package-lock.json',p=>({...p,lockfileVersion:2})),r=>edit(r,'package-lock.json',p=>{p.packages['node_modules/playwright'].integrity='synthetic';return p;}),r=>fs.appendFileSync(path.join(r,'.github/workflows/canvas-connected-card-focus-ci.yml'),'# synthetic modification\n')]){const r=fixture(t);mutate(r);assert.throws(()=>check(r));}
});
test('FR-017 配布JS・CSS・README・LICENSEなどのバイト改変を拒否する',t=>{for(const n of Object.keys(HASHES)){const r=fixture(t);fs.appendFileSync(path.join(r,n),'\nsynthetic change\n');assert.throws(()=>check(r));}});
test('FR-017 検査は成功時も失敗時もファイルを書き換えない',t=>{
 const r=fixture(t),before=bytes(r);assert.equal(check(r),true);assert.deepEqual(bytes(r),before);fs.appendFileSync(path.join(r,'README.md'),'synthetic');const invalid=bytes(r);assert.throws(()=>check(r));assert.deepEqual(bytes(r),invalid);
 fs.mkdirSync(path.join(r,'node_modules'));fs.mkdirSync(path.join(r,'.git'));fs.writeFileSync(path.join(r,'README.md'),Buffer.from(before['README.md'],'base64'));assert.equal(check(r),true);
});
