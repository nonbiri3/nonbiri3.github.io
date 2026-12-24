import {CONFIG_PATH,IMAGE_PREFIX,MAX_ADS,GROUPS,affiliateURL,officialImage,localImage,cleanConfig,createAdCard} from '/assets/amazon-ads.js?v=2';
const $=id=>document.getElementById(id), REPO='nonbiri3/nonbiri3.github.io', API='https://api.github.com/repos/'+REPO;
let cfg=null,baseline='',baselineConfig='',loaded=false,busy=false,imageBusy=false,formDirty=false,editId='',image='',token='',pending=new Map();
const tokenPattern=/^github_pat_[A-Za-z0-9_]+$/;
const pmSupported=window.isSecureContext&&typeof window.PasswordCredential==='function'&&!!navigator.credentials;
const canStore=pmSupported&&typeof navigator.credentials.store==='function',canGet=pmSupported&&typeof navigator.credentials.get==='function';
function note(id,message,kind=''){$(id).textContent=message;$(id).className=kind||'muted'}
const serialized=()=>JSON.stringify(cleanConfig(cfg),null,2)+'\n';
const dirty=()=>loaded&&serialized()!==baselineConfig;
const displayImage=src=>pending.get(src)?.objectURL||src;
const formatSize=n=>Math.max(1,Math.round(n/1024))+' KB';
function updateState(){
 const blocked=busy||imageBusy;
 $('adminContent').inert=busy;
 $('addAd').disabled=blocked;
 $('chooseImage').disabled=blocked;$('imageFile').disabled=blocked;$('newAd').disabled=blocked;
 $('save').disabled=!loaded||!dirty()||blocked||formDirty;
 $('saveState').textContent=busy?'GitHubへの保存中…':formDirty?'広告フォームの変更を追加・反映してください。':dirty()?'未公開の変更があります。':'保存済みの設定';
 $('disconnect').hidden=!token;$('token').placeholder=token?'接続済み（このタブ内）':'github_pat_…';
 $('useSavedToken').disabled=blocked;$('rememberToken').disabled=blocked;
}
function markForm(){formDirty=true;updateState();renderPreview()}
function makeRow(ad){
 const row=document.createElement('div');row.className='ad-row';
 const img=document.createElement('img');img.src=displayImage(ad.image);img.alt=ad.title||'広告画像';img.decoding='async';img.loading='lazy';img.referrerPolicy='no-referrer';
 const copy=document.createElement('div'),title=document.createElement('strong'),details=document.createElement('p');
 title.textContent=ad.title||'Amazonで商品を見る';details.textContent=new URL(ad.url).hostname;
 const actions=document.createElement('div');actions.className='row-actions';
 const label=document.createElement('label');label.className='check';
 const check=document.createElement('input');check.type='checkbox';check.checked=ad.enabled;check.setAttribute('aria-label',(ad.title||'広告')+'を表示');
 label.append(check,document.createTextNode('表示する'));
 check.addEventListener('change',()=>{if(busy||imageBusy){check.checked=ad.enabled;return}ad.enabled=check.checked;if(editId===ad.id)$('adEnabled').checked=ad.enabled;renderCount();updateState();renderPreview()});
 const edit=document.createElement('button');edit.type='button';edit.textContent='編集';edit.onclick=()=>{if(!busy&&!imageBusy&&discardForm())editAd(ad)};
 const remove=document.createElement('button');remove.type='button';remove.className='danger';remove.textContent='削除';remove.onclick=()=>{
  if(busy||imageBusy||!confirm('この広告を登録一覧から削除しますか？ GitHubに保存するまでは公開サイトに反映されません。'))return;
  cfg.ads=cfg.ads.filter(x=>x.id!==ad.id);if(editId===ad.id)resetForm();prunePending();renderList();updateState();
 };
 actions.append(label,edit,remove);copy.append(title,details,actions);row.append(img,copy);return row;
}
function renderCount(){$('adCount').textContent=cfg.ads.length+'件登録・'+cfg.ads.filter(a=>a.enabled).length+'件表示中（最大'+MAX_ADS+'件）'}
function renderList(){renderCount();$('adList').replaceChildren();if(!cfg.ads.length){const p=document.createElement('div');p.className='ad-empty';p.textContent='まだ広告が登録されていません。画像とURLを登録してください。';$('adList').append(p);return}for(const a of cfg.ads)$('adList').append(makeRow(a))}
function readControls(){
 cfg.enabled=$('globalEnabled').checked;cfg.maxPerPage=Number($('displayCount').value);
 for(const g of GROUPS)cfg.groups[g]=$(g).checked;updateState();
}
function renderSettings(){$('globalEnabled').checked=cfg.enabled;$('displayCount').value=String(cfg.maxPerPage);for(const g of GROUPS)$(g).checked=cfg.groups[g]}
function chosenImage(){return $('modeOfficial').checked?officialImage($('officialUrl').value.trim()):image}
function renderPreview(){
 $('uploadPanel').hidden=!$('modeUpload').checked;$('officialPanel').hidden=!$('modeOfficial').checked;
 const src=chosenImage(),url=affiliateURL($('affiliateUrl').value.trim());
 $('adPreview').replaceChildren();if(!src)return;
 const ad={title:$('adTitle').value.trim(),image:src,url:url||'https://www.amazon.co.jp/'};
 $('adPreview').append(createAdCard(ad,{src:displayImage(src),preview:true}));
}
function prunePending(){const used=new Set(cfg.ads.map(a=>a.image));if(image)used.add(image);for(const [path,p] of pending)if(!used.has(path)){URL.revokeObjectURL(p.objectURL);pending.delete(path)}}
function discardForm(){return !formDirty||confirm('追加・編集している未登録の変更を破棄しますか？')}
function resetForm(){
 editId='';image='';formDirty=false;$('adForm').reset();$('modeUpload').checked=true;$('adEnabled').checked=true;$('imageFile').value='';
 $('formTitle').textContent='広告を追加';$('addAd').textContent='広告を追加';$('cancelEdit').hidden=true;
 note('imageStatus','自動で圧縮し、軽量化した画像だけを保存します。');note('formStatus','');prunePending();renderPreview();updateState();
}
function editAd(ad){
 editId=ad.id;formDirty=false;$('adTitle').value=ad.title;$('affiliateUrl').value=ad.url;$('adEnabled').checked=ad.enabled;
 if(localImage(ad.image)){image=ad.image;$('modeUpload').checked=true;$('officialUrl').value='';note('imageStatus','登録済み画像。新しい画像に置き換えることもできます。')}
 else{image='';$('modeOfficial').checked=true;$('officialUrl').value=ad.image;note('imageStatus','画像を変更できます。')}
 $('formTitle').textContent='広告を編集';$('addAd').textContent='変更を反映';$('cancelEdit').hidden=false;note('formStatus','');renderPreview();updateState();$('formTitle').scrollIntoView({block:'nearest'});
}
async function encodeImage(file){
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>30*1024*1024)throw Error('PNG・JPEG・WebP画像（30MB以下）を選択してください。');
 const bm=await createImageBitmap(file);
 try{
  if(bm.width*bm.height>60000000)throw Error('画像の画素数が大きすぎます。');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error('画像を変換できません。');
  const attempts=[[1100,.86],[1000,.78],[900,.73],[750,.70],[600,.65]];
  let blob;
  for(const [edge,q] of attempts){
   const scale=Math.min(1,edge/Math.max(bm.width,bm.height));
   canvas.width=Math.max(1,Math.round(bm.width*scale));canvas.height=Math.max(1,Math.round(bm.height*scale));ctx.drawImage(bm,0,0,canvas.width,canvas.height);
   blob=await new Promise(r=>canvas.toBlob(r,'image/webp',q));if(!blob)throw Error('画像の圧縮に失敗しました。');
   if(blob.type==='image/png'&&blob.size>180*1024){blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg',q))}
   if(!blob)throw Error('画像の圧縮に失敗しました。');
   if(blob.size<=180*1024)break;
  }
  if(blob.size>500*1024||!['image/webp','image/jpeg','image/png'].includes(blob.type))throw Error('画像を500KB以下にできませんでした。小さい画像を選択してください。');
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
  const ext=blob.type==='image/webp'?'webp':blob.type==='image/jpeg'?'jpg':'png';
  return {path:IMAGE_PREFIX+hash+'.'+ext,blob};
 }finally{bm.close()}
}
async function acceptImage(file){
 if(!file||busy||imageBusy||!loaded)return;
 imageBusy=true;updateState();note('imageStatus','画像を軽量化しています…');
 try{
  const f=await encodeImage(file);
  if(!pending.has(f.path))pending.set(f.path,{blob:f.blob,objectURL:URL.createObjectURL(f.blob)});
  image=f.path;$('modeUpload').checked=true;formDirty=true;prunePending();
  note('imageStatus','軽量化：'+formatSize(file.size)+' → '+formatSize(f.blob.size)+'。圧縮画像のみ保存します。','success');
  renderPreview();
 }catch(e){note('imageStatus',e.message||'画像を読み込めませんでした。','error')}finally{imageBusy=false;updateState()}
}
$('adForm').addEventListener('submit',e=>{
 e.preventDefault();if(busy||imageBusy||!loaded)return;
 const url=affiliateURL($('affiliateUrl').value.trim()),src=chosenImage(),title=$('adTitle').value.trim();
 if(!url){note('formStatus','Amazonの HTTPS アフィリエイトURLを入力してください（amzn.to、link.amazon、amazon.co.jp など）。','error');return}
 if(!src){note('formStatus','利用許可のある画像、または正規提供のAmazon画像URLを登録してください。','error');return}
 if(!editId&&cfg.ads.length>=MAX_ADS){note('formStatus','登録できる広告は最大'+MAX_ADS+'件です。','error');return}
 const ad={id:editId||crypto.randomUUID(),title,url,image:src,enabled:$('adEnabled').checked};
 if(editId){const i=cfg.ads.findIndex(x=>x.id===editId);if(i<0)return;cfg.ads[i]=ad}else cfg.ads.push(ad);
 resetForm();renderList();note('formStatus','広告を登録しました。設定をGitHubに保存すると公開されます。','success');updateState();
});
$('newAd').onclick=()=>{if(!busy&&!imageBusy&&discardForm()){resetForm();$('adTitle').focus()}};
$('cancelEdit').onclick=()=>{if(!busy&&!imageBusy&&discardForm())resetForm()};
for(const id of ['adTitle','affiliateUrl','officialUrl','adEnabled','modeUpload','modeOfficial'])$(id).addEventListener('input',markForm);
$('chooseImage').onclick=()=>$('imageFile').click();$('imageFile').onchange=()=>{const f=$('imageFile').files[0];$('imageFile').value='';acceptImage(f)};
$('pasteZone').addEventListener('paste',e=>{const f=Array.from(e.clipboardData?.items||[]).find(i=>i.kind==='file'&&i.type.startsWith('image/'))?.getAsFile()||e.clipboardData?.files?.[0];if(f){e.preventDefault();acceptImage(f)}else note('imageStatus','画像をコピーして貼り付けてください。','error')});
for(const event of ['dragover','dragleave','drop'])$('pasteZone').addEventListener(event,e=>{e.preventDefault();$('pasteZone').classList.toggle('drag',event==='dragover');if(event==='drop')acceptImage(e.dataTransfer.files[0])});
for(const id of ['globalEnabled','displayCount',...GROUPS])$(id).addEventListener('change',readControls);
window.addEventListener('beforeunload',e=>{if(dirty()||formDirty){e.preventDefault();e.returnValue=''}});
async function api(endpoint,credential='',method='GET',data){
 const headers={Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};
 if(credential)headers.Authorization='Bearer '+credential;
 if(data)headers['Content-Type']='application/json';
 const response=await fetch(API+endpoint,{method,headers,cache:'no-store',credentials:'omit',redirect:'error',...(data?{body:JSON.stringify(data)}:{})});
 if(!response.ok){const err=Error('GitHub API '+response.status+'：'+(response.status===401?'認証情報を確認してください。':response.status===403?'権限・有効期限・API利用制限を確認してください。':response.status===409||response.status===422?'変更が競合しました。最新版を開き直してください。':'通信または設定エラー'));err.status=response.status;throw err}
 return response.json();
}
const decodeBase64=b64=>new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(b64.replace(/\s/g,'')),c=>c.charCodeAt(0)));
async function readConfig(ref='main',credential=''){
 const f=await api('/contents/'+CONFIG_PATH+'?ref='+encodeURIComponent(ref),credential);
 if(f.type!=='file'||f.encoding!=='base64')throw Error('広告設定を読み込めません。');
 return decodeBase64(f.content);
}
async function base64(blob){
 const u=new Uint8Array(await blob.arrayBuffer());let out='';for(let i=0;i<u.length;i+=8192)out+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(out)
}
async function requireMediation(){try{await navigator.credentials?.preventSilentAccess?.()}catch{}}
$('rememberOption').hidden=!canStore;$('useSavedToken').hidden=!canGet;
$('useSavedToken').onclick=async()=>{
 if(busy||!canGet)return;$('useSavedToken').disabled=true;note('credentialStatus','保存済みトークンを選択してください。');
 try{const c=await navigator.credentials.get({password:true,mediation:'required'});if(!c){note('credentialStatus','保存済みトークンが見つかりません。');return}if(c.type!=='password'||c.id!=='nonbiri3'||!tokenPattern.test(c.password||''))throw Error('nonbiri3用のトークンを選択してください。');$('token').value=c.password;note('credentialStatus','保存済みトークンを入力しました。');await requireMediation()}
 catch(e){note('credentialStatus','保存済みトークンを使用できません。nonbiri3用のトークンを入力してください。','error')}finally{updateState()}
};
$('disconnect').onclick=()=>{if(busy)return;token='';$('token').value='';note('credentialStatus','このタブの接続を解除しました。');requireMediation();updateState()};
$('publishForm').addEventListener('submit',async e=>{
 e.preventDefault();if(!loaded||busy||imageBusy||formDirty||!dirty())return;
 const credential=$('token').value.trim()||token;
 if(!tokenPattern.test(credential)){note('publishStatus','Fine-grained personal access token を入力してください。','error');return}
 const remember=canStore&&$('rememberToken').checked;
 if(!confirm('広告設定と圧縮画像をGitHubに保存・公開しますか？'))return;
 $('token').value='';$('commitLink').hidden=true;busy=true;updateState();
 try{
  const next=serialized(),current=cleanConfig(JSON.parse(next));
  note('publishStatus','GitHub上の最新版を確認しています…');
  const ref=await api('/git/ref/heads/main',credential),head=ref.object.sha;
  const latest=await readConfig(head,credential);
  if(latest!==baseline)throw Error('別の画面で広告設定が変更されています。内容を控えて再読み込みしてください。');
  const commit=await api('/git/commits/'+head,credential);
  const prior=new Set(cleanConfig(JSON.parse(baseline)).ads.map(a=>a.image));
  const entries=[{path:CONFIG_PATH,mode:'100644',type:'blob',content:next}];
  const used=[...new Set(current.ads.map(a=>a.image))].filter(p=>localImage(p)&&pending.has(p)&&!prior.has(p));
  for(let i=0;i<used.length;i++){
   const p=used[i],f=pending.get(p);
   note('publishStatus','圧縮画像を保存しています（'+(i+1)+' / '+used.length+'）…');
   const obj=await api('/git/blobs',credential,'POST',{content:await base64(f.blob),encoding:'base64'});
   entries.push({path:p.slice(1),mode:'100644',type:'blob',sha:obj.sha});
  }
  note('publishStatus','広告設定を一括保存しています…');
  const tree=await api('/git/trees',credential,'POST',{base_tree:commit.tree.sha,tree:entries});
  const saved=await api('/git/commits',credential,'POST',{message:'Update Amazon affiliate ads',tree:tree.sha,parents:[head]});
  const updated=await api('/git/refs/heads/main',credential,'PATCH',{sha:saved.sha,force:false});
  if(updated.object.sha!==saved.sha)throw Error('変更履歴をGitHubで確認してください。');
  baseline=next;baselineConfig=next;token=credential;
  $('commitLink').href='https://github.com/'+REPO+'/commit/'+saved.sha;$('commitLink').hidden=false;
  note('publishStatus','保存しました。公開サイトへの反映には数分かかる場合があります。','success');
  note('credentialStatus','GitHub接続済み。このタブ内ではトークンの再入力は不要です。','success');
  if(remember){try{await navigator.credentials.store(new PasswordCredential({id:'nonbiri3',name:'のんびり3 記事・広告編集',password:credential}));await requireMediation();note('credentialStatus','ブラウザの保存確認に従ってください。次回は保存済みトークンを使えます。','success')}catch{note('credentialStatus','公開は成功しましたが、ブラウザへのトークン保存はできませんでした。','error')}}
 }catch(err){if(err.status===401)token='';note('publishStatus','保存できませんでした：'+err.message,'error')}finally{busy=false;updateState()}
});
(async()=>{
 try{
  let raw;try{raw=await readConfig()}catch{const r=await fetch('/'+CONFIG_PATH,{cache:'no-store',credentials:'omit'});if(!r.ok)throw Error('広告データを読み込めません。');raw=await r.text()}
  cfg=cleanConfig(JSON.parse(raw));baseline=raw;baselineConfig=serialized();loaded=true;renderSettings();renderList();resetForm();
  $('adminContent').hidden=false;note('loadStatus','広告設定を読み込みました。');updateState();
 }catch(e){note('loadStatus',e.message,'error')}
})();
