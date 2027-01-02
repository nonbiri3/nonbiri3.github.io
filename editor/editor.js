'use strict';
(() => {
  const A=ArticleEditor, {$,parse,escape,videoID,validID,videoMarkup,timecode,parseTime}=A;
  const body=$('body'), list=$('articles'), status=$('status'), vstatus=$('videoStatus');
  let series='dq1', items=[], path='', original='', baseBody='', originalTitle='', originalDesc='', slots=new Map(), slotNum=0, savedRange=null, dirty=false, suppress=false, player=null, activeVideo='', loadVersion=0, listVersion=0, playerVersion=0, apiPromise=null;
  let isNew=false,newSeries='';
  let pendingImages=new Map(), selectedImage=null, imageBusy=false;
  const setStatus=(s,error=false)=>{status.textContent=s;status.classList.toggle('error',error);};
  const setVideoStatus=(s,error=false)=>{vstatus.textContent=s;vstatus.classList.toggle('error',error);};
  const mark=()=>{if(!suppress){dirty=true;setStatus('未保存の変更があります。');}};
  const guard=()=>!dirty||confirm('未保存の変更があります。移動しますか？');
  const docPath = href => {try{const u=new URL(href,location.origin);if(u.origin!==location.origin)return null;if(A.PATH.test(u.pathname.slice(1)))return u.pathname.slice(1);return /^\/(?:dq[1234]|romasaga[12])\/[a-z0-9-]+\/$/.test(u.pathname)?u.pathname.slice(1)+'index.html':null;}catch{return null;}};
  async function loadList(next){
    const version=++listVersion;series=next;$('newArticle').disabled=!Object.hasOwn(A.GAME_SERIES,series);$('newHint').hidden=!$('newArticle').disabled;
    for(const b of $('series').querySelectorAll('button'))b.classList.toggle('selected',b.dataset.series===series);
    list.textContent='読み込み中…';$('search').value='';
    try {
      const urls=series==='other'?['/index.html','/english-fiction.html']:series==='ibo'?['/index.html']:['/'+series+'/index.html'];
      const docs=await Promise.all(urls.map(async url=>{const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error('記事一覧を読み込めません。');return {url,doc:parse(await r.text())};}));
      if(version!==listVersion)return;
      items=docs.flatMap(({url,doc})=>Array.from(doc.querySelectorAll(url==='/index.html'?'.articles a':'.article-list a')).map(a=>({path:docPath(new URL(a.getAttribute('href'),location.origin+url).href),title:a.querySelector('strong')?.textContent||a.textContent}))).filter(a=>a.path&&(series==='ibo'?a.path==='ibo.html':series==='other'?A.seriesFor(a.path)==='other':A.seriesFor(a.path)===series));
      renderList();
    }catch(e){if(version===listVersion)list.textContent=e.message;}
  }
  function renderList(){
    const q=$('search').value.normalize('NFKC').toLowerCase().trim(), found=items.filter(x=>x.title.normalize('NFKC').toLowerCase().includes(q));
    $('count').textContent=found.length+' / '+items.length+' 記事';list.replaceChildren();
    for(const x of found){const b=document.createElement('button');b.textContent=x.title;b.classList.toggle('active',x.path===path);b.onclick=()=>openArticle(x.path);list.append(b);}
  }
  function safeHref(s){try{const u=new URL(s,location.origin);return ['https:','http:','mailto:'].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}}
  function resetImages(files=[]){
    for(const f of pendingImages.values())URL.revokeObjectURL(f.url);pendingImages.clear();selectedImage=null;$('imageTools').hidden=true;$('imageStatus').textContent='';
    for(const f of files)if(A.validAsset(f.path)&&f.blob instanceof Blob)pendingImages.set(f.path,{...f,url:URL.createObjectURL(f.blob)});
  }
  function attachImage(img,asset,editing){
    const alt=img.getAttribute('alt')||'スクリーンショット',w=Number(img.getAttribute('width')),h=Number(img.getAttribute('height'));
    for(const attr of Array.from(img.attributes))img.removeAttribute(attr.name);
    img.className='article-image';img.alt=alt.slice(0,300);
    if(Number.isInteger(w)&&w>0&&w<=8192)img.width=w;
    if(Number.isInteger(h)&&h>0&&h<=8192)img.height=h;
    img.loading='lazy';img.decoding='async';
    if(editing){img.dataset.asset=asset;img.src=pendingImages.get(asset)?.url||asset;img.draggable=false;}else img.src=asset;
  }
  function imageAsset(img){const p=img.dataset.asset||img.getAttribute('src');return A.validAsset(p)?p:A.legacyImage(p,path);}
  const allowedTags=new Set('P BR DIV SPAN NAV H1 H2 H3 H4 H5 H6 UL OL LI BLOCKQUOTE PRE CODE B STRONG I EM U S DEL INS SUB SUP A TABLE CAPTION THEAD TBODY TFOOT TR TD TH COLGROUP COL FIGURE FIGCAPTION HR DL DT DD MARK SMALL DETAILS SUMMARY'.split(' '));
  function sanitize(root, keepSlots=false){
    for(const el of Array.from(root.querySelectorAll('*'))){
      if(!root.contains(el))continue;
      if(el.tagName==='IMG'){
        const asset=imageAsset(el);if(!asset){el.remove();continue;}
        attachImage(el,asset,keepSlots==='edit');continue;
      }
      if(keepSlots&&el.classList.contains('editor-video')&&slots.has(el.dataset.slot)){
        const id=el.dataset.slot;for(const a of Array.from(el.attributes))el.removeAttribute(a.name);
        el.className='editor-video';el.dataset.slot=id;el.setAttribute('contenteditable','false');el.textContent='▶ YouTube動画 · '+slots.get(id).video;continue;
      }
      if(!allowedTags.has(el.tagName)){
        if(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','IMG','SVG','MATH','VIDEO','AUDIO','LINK','META','FORM','INPUT','BUTTON','TEXTAREA','TEMPLATE'].includes(el.tagName))el.remove();
        else el.replaceWith(...el.childNodes);
        continue;
      }
      for(const a of Array.from(el.attributes)){
        const n=a.name.toLowerCase(),v=a.value;
        if(n==='href'&&el.tagName==='A'&&safeHref(v))continue;
        if(n==='class'&&/^[\w\s-]*$/.test(v))continue;
        if(n==='id'&&/^[\w-]+$/.test(v))continue;
        if(['title','colspan','rowspan','scope','start','reversed','value','open'].includes(n))continue;
        if(n==='data-video-id'&&el.tagName==='A'&&validID(v))continue;
        if(n==='data-seconds'&&el.tagName==='A'&&/^\d{1,5}$/.test(v))continue;
        el.removeAttribute(a.name);
      }
      if(el.classList.contains('video-scene')&&el.tagName==='A'){
        const id=el.dataset.videoId,t=Number(el.dataset.seconds);if(validID(id)&&Number.isInteger(t)&&t>=0&&t<=86400)el.setAttribute('href','https://www.youtube.com/watch?v='+id+'&t='+t+'s');else{el.classList.remove('video-scene');delete el.dataset.videoId;delete el.dataset.seconds;}
      }
    }
  }
  function makeSlot(id,vertical,markup){
    const key='v'+(++slotNum);slots.set(key,{video:id,vertical,markup:markup||videoMarkup(id,vertical)});
    const p=document.createElement('div');p.className='editor-video';p.dataset.slot=key;p.contentEditable='false';p.textContent='▶ YouTube動画 · '+id;return p;
  }
  function renderContent(html){
    slots.clear();slotNum=0;savedRange=null;
    const tmp=document.createElement('template');tmp.innerHTML=html;
    for(const f of Array.from(tmp.content.querySelectorAll('iframe'))){
      if(!tmp.content.contains(f))continue;
      const id=videoID(f.getAttribute('src'));if(!id)continue;
      const player=f.closest('.youtube-player')||f, fig=f.closest('figure.wp-block-embed');
      const wrapper=fig&&fig.querySelectorAll('iframe').length===1?fig:player;
      // Only the validated YouTube embed is recreated; surrounding WordPress wrapper is preserved.
      const safe=wrapper.cloneNode(true);
      for(const e of Array.from(safe.querySelectorAll('script,style,object,embed,img,svg,form')))e.remove();
      for(const e of [safe,...safe.querySelectorAll('*')])for(const a of Array.from(e.attributes))if(/^on/i.test(a.name)||a.name==='srcdoc'||a.name==='style')e.removeAttribute(a.name);
      const frame=safe.tagName==='IFRAME'?safe:safe.querySelector('iframe');const src=new URL(frame.getAttribute('src'),location.origin);const start=src.searchParams.get('start');
      frame.setAttribute('src','https://www.youtube-nocookie.com/embed/'+id+(start&&/^\d+$/.test(start)?'?start='+start:''));
      wrapper.replaceWith(makeSlot(id,player.classList.contains('shorts'),safe.outerHTML));
    }
    sanitize(tmp.content,'edit');body.replaceChildren(tmp.content.cloneNode(true));refreshVideos();
  }
  function currentSlots(){return Array.from(body.querySelectorAll('.editor-video[data-slot]')).map(n=>({node:n,key:n.dataset.slot,...slots.get(n.dataset.slot)})).filter(x=>validID(x.video));}
  function refreshVideos(preferred=''){
    const videos=currentSlots(),old=preferred||$('videoSelect').value;$('videoSelect').replaceChildren();
    if(!videos.length){const o=new Option('動画なし','');$('videoSelect').add(o);}
    videos.forEach((v,i)=>{$('videoSelect').add(new Option((i+1)+'. '+v.video+(v.vertical?'（縦長）':''),v.key));});
    if(videos.some(v=>v.key===old))$('videoSelect').value=old;
    const v=videos.find(v=>v.key===$('videoSelect').value);
    $('replaceVideo').disabled=!v;$('removeVideo').disabled=!v;$('capture').disabled=!v;$('insertScene').disabled=!v;$('insertEmbed').disabled=!v;
    if(!v){activeVideo='';destroyPlayer();$('playerBox').classList.remove('shorts');$('playerBox').textContent='動画を追加してください。';return;}
    $('videoUrl').value='https://youtu.be/'+v.video;$('vertical').checked=v.vertical;
    if(activeVideo!==v.key+':'+v.video+':'+v.vertical){activeVideo=v.key+':'+v.video+':'+v.vertical;showPlayer(v);}
  }
  function destroyPlayer(){playerVersion++;if(player){try{player.destroy();}catch{}player=null;}}
  function waitYouTube(){
    if(window.YT?.Player)return Promise.resolve();
    if(!apiPromise)apiPromise=new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.async=true;
      const timeout=setTimeout(()=>{apiPromise=null;reject(Error('YouTubeの時刻取得APIが読み込めません。時刻を手入力できます。'));},12000);
      window.onYouTubeIframeAPIReady=()=>{clearTimeout(timeout);resolve();};
      script.onerror=()=>{clearTimeout(timeout);apiPromise=null;reject(Error('時刻取得APIを読み込めません。時刻を手入力できます。'));};document.head.append(script);
    });
    return apiPromise;
  }
  async function showPlayer(v){
    destroyPlayer();const version=playerVersion,box=$('playerBox');box.classList.toggle('shorts',v.vertical);box.replaceChildren();
    const frame=document.createElement('iframe');frame.id='yt-editor-'+version;frame.title='YouTube動画プレビュー';frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';frame.src='https://www.youtube-nocookie.com/embed/'+v.video+'?enablejsapi=1&origin='+encodeURIComponent(location.origin);box.append(frame);
    setVideoStatus('動画の時刻を手入力することもできます。');$('capture').disabled=true;
    try{await waitYouTube();if(version!==playerVersion)return;player=new YT.Player(frame,{events:{onReady:()=>{if(version===playerVersion){$('capture').disabled=false;setVideoStatus('再生中・一時停止中の時刻を取得できます。');}},onError:()=>{if(version===playerVersion){$('capture').disabled=true;setVideoStatus('動画を再生できない場合は、時刻を手入力してください。',true);}}}});}catch(e){if(version===playerVersion)setVideoStatus(e.message,true);}
  }
  function renderArticle(html, draft=null){
    const doc=parse(html), h=doc.querySelector('article h1'), c=A.contentElement(doc);if(!h||!c)throw Error('記事の形式を確認できません。');
    originalTitle=h.textContent;originalDesc=doc.querySelector('meta[name="description"]')?.content||'';baseBody=c.innerHTML;
    suppress=true;$('title').value=draft?draft.title:originalTitle;$('description').value=draft?draft.description:originalDesc;
    renderContent(draft?draft.content:baseBody);body.dataset.initial=body.innerHTML;
    $('workHeading').textContent=isNew?'新規記事を作成':'記事を編集';$('public').hidden=isNew;$('fullPage').hidden=isNew;$('reloadArticle').hidden=isNew;$('empty').hidden=true;$('work').hidden=false;$('videoControls').hidden=false;$('path').textContent=A.articleURL(path);$('public').href=A.articleURL(path);$('fullPage').href='/editor/pages.html?page='+encodeURIComponent(path);suppress=false;dirty=false;renderList();setStatus(draft?'下書きを復元しました。':'記事を読み込みました。');
  }
  async function openArticle(p,restore=false){
    if(!A.PATH.test(p)||(!restore&&!guard()))return;
    const version=++loadVersion;setStatus('記事を読み込み中…');$('work').inert=true;
    try{
      const candidate=restore?A.readDraft():null,stored=candidate?.mode==='source'?null:candidate;
      let html, draftImages=[];
      if(stored&&stored.path===p){html=stored.original;draftImages=await A.loadImages(stored);}
      else {
        // Read the repository first so publish conflict detection compares exact source bytes.
        try{html=(await A.getFile(p)).html;}catch{const r=await fetch('/'+p,{cache:'no-store'});if(!r.ok)throw Error('記事を読み込めません。');html=await r.text();}
      }
      if(version!==loadVersion)return;
      path=p;isNew=stored?.path===p&&stored.mode==='new';original=html;activeVideo='';resetImages(draftImages);renderArticle(html,stored&&stored.path===p?stored:null);history.replaceState(null,'','/editor/?article='+encodeURIComponent(p));
      if(stored&&stored.path===p){body.dataset.initial='';dirty=true;}
    }catch(e){if(version===loadVersion)setStatus(e.message,true);}finally{if(version===loadVersion)$('work').inert=false;}
  }
  function getContent(){
    // Preserve untouched body exactly, including the source's original embeds.
    if(body.innerHTML===body.dataset.initial&&body.dataset.initial!=='')return baseBody;
    const tmp=document.createElement('template');tmp.innerHTML=body.innerHTML;sanitize(tmp.content,'save');
    for(const el of Array.from(tmp.content.querySelectorAll('.editor-video[data-slot]'))){const slot=slots.get(el.dataset.slot);if(!slot)throw Error('動画ブロックを確認できません。');const t=document.createElement('template');t.innerHTML=slot.markup;el.replaceWith(t.content);}
    return tmp.innerHTML;
  }
  function makeDraft(){
    if(!path)throw Error('記事を選んでください。');
    const title=$('title').value.trim(),description=$('description').value.trim(),content=getContent();if(!title)throw Error('タイトルを入力してください。');
    const doc=parse(content), ids=new Set(Array.from(doc.querySelectorAll('iframe')).map(x=>videoID(x.getAttribute('src'))));
    for(const scene of doc.querySelectorAll('a.video-scene'))if(!ids.has(scene.dataset.videoId))throw Error('場面リンクの動画が記事内にありません。リンクを削除するか動画を追加してください。');
    return {mode:isNew?'new':'article',path,original,title,description,content,oldTitle:originalTitle,generated:A.updateArticle(original,title,description,content)};
  }
  function filesFor(d){return A.imagePaths(d.content).filter(p=>pendingImages.has(p)).map(p=>({path:p,blob:pendingImages.get(p).blob}));}
  async function persist(d){await A.saveDraft(d,filesFor(d));}
  function imageNote(text,error=false){const el=$('imageStatus');el.textContent=text;el.classList.toggle('error',error);}
  function selectImage(img){
    if(selectedImage)selectedImage.classList.remove('selected-image');selectedImage=img&&body.contains(img)?img:null;
    $('imageTools').hidden=!selectedImage;
    if(selectedImage){selectedImage.classList.add('selected-image');$('imageAlt').value=selectedImage.alt;}
  }
  const imageSize=n=>n>=1000000?(n/1000000).toFixed(2)+' MB':Math.max(1,Math.round(n/1000))+' KB';
  async function prepareImage(file,articlePath){
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>30*1024*1024)throw Error('PNG・JPEG・WebP（30MB以下）の画像を選んでください。');
    let img;try{img=await createImageBitmap(file);}catch{throw Error('画像を読み込めません。スクリーンショットを撮り直して貼り付けてください。');}
    try{
      if(img.width*img.height>60000000)throw Error('画像が大きすぎます。');
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error('画像の変換に失敗しました。');
      const encode=(type,quality)=>new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('画像の変換に失敗しました。')),type,quality));
      const target=180000;let blob,w,h,current=0;
      // Start with readable screenshots, then adapt to the file-size target.
      const attempts=[[1280,.86],[1280,.80],[1280,.73],[1080,.80],[960,.76],[800,.72],[700,.68]];
      for(const [edge,quality] of attempts){
        const scale=Math.min(1,edge/Math.max(img.width,img.height));w=Math.max(1,Math.round(img.width*scale));h=Math.max(1,Math.round(img.height*scale));
        if(current!==w*10000+h){canvas.width=w;canvas.height=h;ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,w,h);current=w*10000+h;}
        blob=await encode('image/webp',quality);
        if(blob.type!=='image/webp'){blob=await encode('image/jpeg',quality);}
        if(blob.size<=target)break;
      }
      // Tiny PNGs can be smaller than WebP; keep a lossless re-encode when it wins.
      if(w===img.width&&h===img.height&&file.type==='image/png'&&file.size<blob.size){const png=await encode('image/png');if(png.size<blob.size)blob=png;}
      if(blob.size>500000)throw Error('画像を500KB以下に縮小できませんでした。');
      const ext=blob.type==='image/webp'?'webp':blob.type==='image/jpeg'?'jpg':'png';
      const id=await A.assetHash(blob),asset=A.imagePrefix(articlePath)+id+'.'+ext;
      return {path:asset,blob,w,h};
    }finally{img.close();}
  }
  async function compressSelected(){
    const img=selectedImage,asset=img&&imageAsset(img);if(!img||!asset||imageBusy||!body.contains(img))return;
    imageBusy=true;const startPath=path,version=loadVersion;imageNote('選択画像を軽量化しています…');
    try{
      let original=pendingImages.get(asset)?.blob;
      if(!original){const res=await fetch(asset,{cache:'no-store'});if(!res.ok)throw Error('画像を読み込めません。');original=await res.blob();}
      if(original.size<=180000&&Math.max(img.naturalWidth,img.naturalHeight)<=1280){imageNote('すでに軽量です（'+imageSize(original.size)+'）。');return;}
      const f=await prepareImage(original,startPath);
      if(startPath!==path||version!==loadVersion||!body.contains(img))throw Error('記事が切り替わったため中止しました。');
      if(f.blob.size>=original.size&&f.w===img.naturalWidth&&f.h===img.naturalHeight){imageNote('すでに最適なサイズです（'+imageSize(original.size)+'）。');return;}
      if(!pendingImages.has(f.path))pendingImages.set(f.path,{path:f.path,blob:f.blob,url:URL.createObjectURL(f.blob)});
      img.width=f.w;img.height=f.h;attachImage(img,f.path,true);selectImage(img);mark();
      imageNote('画像を軽量化しました：'+imageSize(original.size)+' → '+imageSize(f.blob.size)+'。公開すると反映されます。');
    }catch(e){imageNote(e.message,true);}finally{imageBusy=false;}
  }
  async function insertImages(files,altText="スクリーンショット"){
    if(!path||imageBusy||!files.length)return;
    imageBusy=true;const startPath=path,version=loadVersion,range=savedRange?.cloneRange();let count=0,inputBytes=0,outputBytes=0;
    imageNote('画像を軽量化しています…');
    try{
      for(const file of files){
        const f=await prepareImage(file,startPath);
        if(path!==startPath||version!==loadVersion)throw Error('記事が切り替わったため画像の挿入を中止しました。');
        if(!pendingImages.has(f.path)){
          // Count only draft files actually referenced by the current article.
          const used=new Set(Array.from(body.querySelectorAll('img[data-asset]')).map(imageAsset).filter(p=>pendingImages.has(p)));
          const size=[...pendingImages.values()].filter(x=>used.has(x.path)).reduce((a,x)=>a+x.blob.size,0);
          if(used.size>=25||size+f.blob.size>50*1024*1024)throw Error('新規画像は1回の公開につき25枚・50MBまでです。');
          pendingImages.set(f.path,{path:f.path,blob:f.blob,url:URL.createObjectURL(f.blob)});
        }
        const img=document.createElement('img');img.alt=altText;img.width=f.w;img.height=f.h;attachImage(img,f.path,true);
        // Place image after the current paragraph so captions and text remain editable.
        if(count===0&&range&&body.contains(range.commonAncestorContainer))savedRange=range;
        restoreSelection();const r=getSelection().getRangeAt(0);let anchor=r.commonAncestorContainer.nodeType===1?r.commonAncestorContainer:r.commonAncestorContainer.parentElement;
        while(anchor&&anchor!==body&&anchor.parentElement!==body)anchor=anchor.parentElement;
        const last=selectedImage&&count>0&&body.contains(selectedImage)?selectedImage:null;
        if(last)last.after(img);else if(anchor&&anchor!==body)anchor.after(img);else{r.collapse(false);r.insertNode(img);}
        const after=document.createRange();after.setStartAfter(img);after.collapse(true);getSelection().removeAllRanges();getSelection().addRange(after);savedRange=after.cloneRange();
        selectImage(img);count++;inputBytes+=file.size;outputBytes+=f.blob.size;mark();
      }
      imageNote(count+'枚の画像を挿入しました（'+imageSize(inputBytes)+' → '+imageSize(outputBytes)+'）。公開すると画像も一緒に保存されます。');
    }catch(e){imageNote((count?count+'枚を挿入済み。 ':'')+e.message,true);}finally{imageBusy=false;}
  }
  // A local source file is decoded entirely in the browser. No video data is uploaded.
  const frameDialog=$('frameDialog'),frameVideo=document.createElement('video');
  frameVideo.muted=true;frameVideo.preload='auto';frameVideo.playsInline=true;
  let frameObjectURL='',frameFile=null,frameBlob=null,frameBusy=false,frameVersion=0,framePath='',frameRange=null;
  function frameNote(s,error=false){const el=$('frameStatus');el.textContent=s;el.classList.toggle('error',error);}
  function dropFrame(){frameBlob=null;$('frameCanvas').hidden=true;$('insertFrame').disabled=true;}
  function releaseFrame(clearInput=true){
    frameVersion++;frameBusy=false;dropFrame();frameVideo.pause();frameVideo.removeAttribute('src');frameVideo.load();
    if(frameObjectURL)URL.revokeObjectURL(frameObjectURL);frameObjectURL='';frameFile=null;if(clearInput!==false)$('frameFile').value='';$('makeFrame').disabled=true;
  }
  function openFrame(){
    if(!path||imageBusy||frameDialog.open)return;
    storeSelection();framePath=path;frameRange=savedRange?.cloneRange();releaseFrame();
    $('frameURL').value=$('videoUrl').value.trim();$('frameTime').value=$('time').value||'0:00';
    frameNote('元動画を選択してください。静止画だけを保存します。');frameDialog.showModal();
  }
  function videoEvent(predicate,events,operation,timeout=15000){
    return new Promise((resolve,reject)=>{
      let finished=false;const ok=()=>{if(!finished&&predicate()){finish();resolve();}};
      const fail=()=>{if(!finished){finish();reject(Error('動画を読み込めません。対応するMP4またはWebMファイルを選択してください。'));}};
      const timer=setTimeout(()=>{if(!finished){finish();reject(Error('動画の読み込みに時間がかかっています。もう一度お試しください。'));}},timeout);
      const finish=()=>{if(finished)return;finished=true;clearTimeout(timer);for(const e of events)frameVideo.removeEventListener(e,ok);frameVideo.removeEventListener('error',fail);};
      for(const e of events)frameVideo.addEventListener(e,ok);frameVideo.addEventListener('error',fail);
      try{operation?.();ok();}catch(e){finish();reject(e);}
    });
  }
  async function loadFrameFile(file){
    releaseFrame(false);if(!file)return;
    if(!file.type.startsWith('video/')&&!/\.(mp4|webm|mov|m4v|ogv)$/i.test(file.name)){frameNote('動画ファイルを選択してください。',true);return;}
    frameFile=file;frameObjectURL=URL.createObjectURL(file);const v=frameVersion;
    frameBusy=true;frameNote('動画を端末内で読み込んでいます…');
    try{
      await videoEvent(()=>frameVideo.readyState>=1,['loadedmetadata','durationchange'],()=>{frameVideo.src=frameObjectURL;frameVideo.load();});
      if(v!==frameVersion||!frameDialog.open)return;
      if(!Number.isFinite(frameVideo.duration)||frameVideo.duration<=0||!frameVideo.videoWidth)throw Error('動画の長さまたは映像を確認できません。');
      frameBusy=false;$('makeFrame').disabled=false;
      await generateFrame();
    }catch(e){if(v===frameVersion)frameNote(e.message,true);}finally{if(v===frameVersion)frameBusy=false;}
  }
  async function generateFrame(){
    if(frameBusy||!frameFile||!frameDialog.open)return;
    const version=++frameVersion, timeText=$('frameTime').value;dropFrame();frameBusy=true;$('makeFrame').disabled=true;
    try{
      const seconds=parseTime(timeText);if(!Number.isFinite(frameVideo.duration)||seconds>=frameVideo.duration)throw Error('動画の長さは '+timecode(Math.floor(frameVideo.duration))+' です。範囲内の再生位置を指定してください。');
      frameNote('指定時刻の静止画を生成しています…');frameVideo.pause();
      await videoEvent(()=>!frameVideo.seeking&&frameVideo.readyState>=2&&Math.abs(frameVideo.currentTime-seconds)<.1,['seeked','loadeddata','canplay','timeupdate'],()=>{frameVideo.currentTime=seconds;});
      if(version!==frameVersion||!frameDialog.open)return;
      const canvas=$('frameCanvas'),scale=Math.min(1,1280/Math.max(frameVideo.videoWidth,frameVideo.videoHeight));
      canvas.width=Math.max(1,Math.round(frameVideo.videoWidth*scale));canvas.height=Math.max(1,Math.round(frameVideo.videoHeight*scale));const context=canvas.getContext('2d');if(!context)throw Error('画像を作成できません。');
      context.imageSmoothingQuality='high';context.drawImage(frameVideo,0,0,canvas.width,canvas.height);
      const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('静止画を作成できません。')),'image/png'));
      if(version!==frameVersion||!frameDialog.open||timeText!==$('frameTime').value)return;
      frameBlob=blob;canvas.hidden=false;$('insertFrame').disabled=false;frameNote(timecode(seconds)+' の静止画を生成しました。挿入時にWebP等で軽量化されます。');
    }catch(e){if(version===frameVersion)frameNote(e.message,true);}finally{if(version===frameVersion){frameBusy=false;$('makeFrame').disabled=!frameFile;}}
  }
  $('openFrame').onmousedown=e=>e.preventDefault();$('openFrame').onclick=openFrame;$('openFrameFromVideo').onclick=openFrame;
  $('closeFrame').onclick=()=>frameDialog.close();
  frameDialog.addEventListener('close',releaseFrame);
  $('frameFile').onchange=()=>{const file=$('frameFile').files?.[0];loadFrameFile(file);};
  $('frameTime').oninput=()=>{dropFrame();if(frameFile)frameNote('時刻を変更しました。「指定時刻の画像を確認」を押してください。');};
  $('showYouTubeFrame').onclick=()=>{
    try{const id=videoID($('frameURL').value);if(!id)throw Error('正しいYouTube URLまたは動画IDを入力してください。');const seconds=parseTime($('frameTime').value);
      window.open('https://www.youtube.com/watch?v='+encodeURIComponent(id)+'&t='+seconds+'s','_blank','noopener,noreferrer');
      frameNote('指定時刻をYouTubeで開きました。スクリーンショットを撮って本文に貼り付けることもできます。');
    }catch(e){frameNote(e.message,true);}
  };
  $('makeFrame').onclick=generateFrame;
  $('insertFrame').onclick=async()=>{
    if(!frameBlob||path!==framePath||frameBusy)return;
    const seconds=parseTime($('frameTime').value),file=new File([frameBlob],'video-frame.png',{type:'image/png'});
    if(frameRange&&body.contains(frameRange.commonAncestorContainer))savedRange=frameRange;
    frameDialog.close();await insertImages([file],'動画の場面 '+timecode(seconds));
  };
  function storeSelection(){const s=getSelection();if(s?.rangeCount&&body.contains(s.getRangeAt(0).commonAncestorContainer))savedRange=s.getRangeAt(0).cloneRange();}
  function restoreSelection(){body.focus();const s=getSelection();s.removeAllRanges();try{if(savedRange&&body.contains(savedRange.commonAncestorContainer)){s.addRange(savedRange);return;}}catch{}const r=document.createRange();r.selectNodeContents(body);r.collapse(false);s.addRange(r);}
  function addAtCursor(node){restoreSelection();const s=getSelection(),r=s.getRangeAt(0);if(r.commonAncestorContainer.parentElement?.closest('.editor-video')){r.selectNodeContents(body);r.collapse(false);}r.deleteContents();r.insertNode(node);r.setStartAfter(node);r.collapse(true);s.removeAllRanges();s.addRange(r);storeSelection();mark();}
  function chosen(){return currentSlots().find(v=>v.key===$('videoSelect').value);}
  function updateVideo(replace){
    const id=videoID($('videoUrl').value);if(!id){setVideoStatus('YouTubeのURLまたは動画IDを正しく入力してください。',true);return;}
    const v=chosen(),vertical=$('vertical').checked;const node=makeSlot(id,vertical);
    if(replace&&v){if(v.video!==id&&Array.from(body.querySelectorAll('.video-scene')).some(s=>s.dataset.videoId===v.video)){if(!confirm('元の動画の場面リンクも新しい動画に変更しますか？ 時刻はそのままです。'))return;for(const s of body.querySelectorAll('.video-scene'))if(s.dataset.videoId===v.video){s.dataset.videoId=id;s.href='https://www.youtube.com/watch?v='+id+'&t='+s.dataset.seconds+'s';}}v.node.replaceWith(node);}else body.prepend(node);
    refreshVideos(node.dataset.slot);mark();
  }
  function showNew(){
    if(!Object.hasOwn(A.GAME_SERIES,series)||!guard()||imageBusy)return;
    newSeries=series;$('newSeries').textContent=A.GAME_SERIES[series];$('newTitle').value='';
    $('newDate').value=A.today();$('newSlug').value='article-'+A.today().replaceAll('-','')+'-'+crypto.randomUUID().slice(0,8);
    $('newStatus').textContent='';updateNewURL();$('newDialog').showModal();$('newTitle').focus();
  }
  function updateNewURL(){$('newURL').textContent='/'+newSeries+'/'+$('newSlug').value+'/';}
  $('newArticle').onclick=showNew;$('cancelNew').onclick=()=>$('newDialog').close();$('newSlug').addEventListener('input',updateNewURL);
  $('newForm').addEventListener('submit',async event=>{
    event.preventDefault();const title=$('newTitle').value.trim(),slug=$('newSlug').value.trim(),date=$('newDate').value,p=newSeries+'/'+slug+'/index.html';
    if(!title||!A.NEW_PATH.test(p)){ $('newStatus').textContent='タイトルと記事URLを確認してください。';return; }
    if(items.some(x=>x.path===p)){ $('newStatus').textContent='このURLにはすでに記事があります。別のURLを指定してください。';return; }
    const existing=A.readDraft();if(existing&&existing.path!==p&&!confirm('このタブに保存した別の下書きがあります。新しい下書きに切り替えますか？'))return;
    $('createNew').disabled=true;$('newStatus').textContent='URLの重複を確認しています…';
    try{
      try{await A.getFile(p);throw Error('このURLにはすでに記事があります。別のURLを指定してください。');}catch(err){if(err.status!==404&&err.status!==403&&err.status!==429)throw err;}
      if(!$('newDialog').open)return;
      ++loadVersion;path=p;isNew=true;original=A.newArticle(p,title,date);activeVideo='';resetImages();renderArticle(original);dirty=true;
      history.replaceState(null,'','/editor/?article='+encodeURIComponent(p));$('newDialog').close();$('title').focus();setStatus('新規記事です。本文を書いて下書き保存または公開へ進んでください。');
    }catch(err){$('newStatus').textContent=err.message;}finally{$('createNew').disabled=false;}
  });
  $('series').addEventListener('click',e=>{const next=e.target.closest('button')?.dataset.series;if(next&&next!==series)loadList(next);});
  $('search').addEventListener('input',renderList);
  $('title').addEventListener('input',mark);$('description').addEventListener('input',mark);body.addEventListener('input',()=>{mark();const id=chosen()?.key; if(!currentSlots().some(v=>v.key===id))refreshVideos();});
  body.addEventListener('click',e=>{selectImage(e.target.tagName==='IMG'?e.target:null);const v=e.target.closest('.editor-video');if(v){$('videoSelect').value=v.dataset.slot;refreshVideos();}if(e.target.closest('a'))e.preventDefault();});
  body.addEventListener('paste',e=>{e.preventDefault();storeSelection();let files=Array.from(e.clipboardData?.items||[]).filter(x=>x.kind==='file'&&x.type.startsWith('image/')).map(x=>x.getAsFile()).filter(Boolean);if(!files.length)files=Array.from(e.clipboardData?.files||[]).filter(f=>f.type.startsWith('image/'));
    if(files.length){insertImages(files);return;}
    document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));mark();
  });
  body.addEventListener('drop',e=>e.preventDefault());
  document.addEventListener('selectionchange',storeSelection);
  for(const b of document.querySelectorAll('[data-command]')){b.onmousedown=e=>e.preventDefault();b.onclick=()=>{restoreSelection();document.execCommand(b.dataset.command,false,b.dataset.value||null);storeSelection();mark();};}
  $('link').onmousedown=e=>e.preventDefault();$('link').onclick=()=>{const url=prompt('リンク先URLを入力してください。');if(!url)return;if(!safeHref(url)){setStatus('このURLは使用できません。',true);return;}restoreSelection();if(getSelection().isCollapsed){const a=document.createElement('a');a.href=url;a.textContent=url;addAtCursor(a);}else{document.execCommand('createLink',false,url);mark();}};
  $('addImage').onmousedown=e=>e.preventDefault();$('addImage').onclick=()=>{$('imageFile').click();};
  $('imageFile').onchange=()=>{const files=Array.from($('imageFile').files||[]);$('imageFile').value='';insertImages(files);};
  $('imageAlt').oninput=()=>{if(selectedImage&&body.contains(selectedImage)){selectedImage.alt=$('imageAlt').value.trim();mark();}};
  $('compressImage').onclick=compressSelected;
  $('removeImage').onclick=()=>{if(selectedImage&&body.contains(selectedImage)){selectedImage.remove();selectImage(null);mark();imageNote('画像を本文から削除しました。');}};
  $('videoSelect').onchange=()=>refreshVideos();
  $('addVideo').onclick=()=>updateVideo(false);$('replaceVideo').onclick=()=>updateVideo(true);
  $('removeVideo').onclick=()=>{const v=chosen();if(!v||!confirm('選択した動画を記事から削除しますか？'))return;if(Array.from(body.querySelectorAll('.video-scene')).some(s=>s.dataset.videoId===v.video)&&!currentSlots().some(s=>s.key!==v.key&&s.video===v.video)){if(!confirm('この動画の場面リンクも削除しますか？'))return;for(const s of body.querySelectorAll('.video-scene'))if(s.dataset.videoId===v.video)s.remove();}v.node.remove();refreshVideos();mark();};
  $('capture').onclick=()=>{try{const n=Math.floor(player.getCurrentTime());if(!Number.isFinite(n))throw Error();$('time').value=timecode(n);setVideoStatus('時刻を取得しました。');}catch{setVideoStatus('動画を再生するか、時刻を手入力してください。',true);}};
  $('insertScene').onclick=()=>{try{const v=chosen();if(!v)throw Error('動画を選択してください。');const t=parseTime($('time').value);const a=document.createElement('a');a.className='video-scene';a.dataset.videoId=v.video;a.dataset.seconds=String(t);a.href='https://www.youtube.com/watch?v='+v.video+'&t='+t+'s';a.textContent='▶ '+timecode(t)+($('sceneLabel').value.trim()?' '+$('sceneLabel').value.trim():'');addAtCursor(a);setVideoStatus('場面リンクを本文に挿入しました。');}catch(e){setVideoStatus(e.message,true);}};
  $('reloadArticle').onclick=()=>{if(!path||!confirm('現在の編集内容と、このタブに保存した下書きを破棄して最新版を読み込みますか？'))return;const d=A.readDraft();if(d?.path===path){sessionStorage.removeItem(A.KEY);A.clearImages(d).catch(()=>{});}dirty=false;openArticle(path);};
  $('insertEmbed').onclick=()=>{try{const v=chosen();if(!v)throw Error('動画を選択してください。');const t=parseTime($('time').value);const markup=videoMarkup(v.video,v.vertical).replace('/embed/'+v.video+'"','/embed/'+v.video+'?start='+t+'"');const node=makeSlot(v.video,v.vertical,markup);restoreSelection();const r=getSelection().getRangeAt(0);let anchor=r.commonAncestorContainer.nodeType===1?r.commonAncestorContainer:r.commonAncestorContainer.parentElement;while(anchor&&anchor.parentElement!==body&&anchor!==body)anchor=anchor.parentElement;if(anchor&&anchor!==body)anchor.after(node);else body.append(node);refreshVideos(node.dataset.slot);mark();setVideoStatus('指定時刻から再生する動画を挿入しました。');}catch(e){setVideoStatus(e.message,true);}};
  $('draft').onclick=async()=>{if(imageBusy){setStatus('画像の処理が終わるまでお待ちください。');return;}$('work').inert=true;try{await persist(makeDraft());dirty=false;setStatus('このタブに下書きを保存しました。');}catch(e){setStatus(e.message,true);}finally{$('work').inert=false;}};
  $('publish').onclick=async()=>{if(imageBusy){setStatus('画像の処理が終わるまでお待ちください。');return;}$('work').inert=true;try{const d=makeDraft();if(!isNew&&d.content===baseBody&&d.title===originalTitle&&d.description===originalDesc){setStatus('公開する変更がありません。');return;}await persist(d);dirty=false;location.href='/editor/publish.html?v=10';}catch(e){setStatus(e.message,true);}finally{$('work').inert=false;}};
  $('preview').onclick=async()=>{try{const d=makeDraft(),doc=parse(d.generated);const base=doc.createElement('base');base.href=location.origin+A.articleURL(path);doc.head.prepend(base);for(const img of doc.querySelectorAll('img')){const f=pendingImages.get(img.getAttribute('src'));if(f)img.src=await A.dataURL(f.blob);}for(const frame of Array.from(doc.querySelectorAll('iframe'))){const id=videoID(frame.getAttribute('src')),p=doc.createElement('p');p.textContent='▶ YouTube動画 '+id+'（公開ページで再生）';p.style.cssText='color:white;text-align:center;padding:30px 10px';frame.replaceWith(p);}for(const s of doc.querySelectorAll('script'))s.remove();for(const a of doc.querySelectorAll('a'))a.removeAttribute('href');$('previewFrame').srcdoc=A.sourceHTML(doc);$('previewDialog').showModal();}catch(e){setStatus(e.message,true);}};
  $('closePreview').onclick=()=>$('previewDialog').close();
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
  const draft=A.readDraft(),stored=draft?.mode==='source'?null:draft,param=new URLSearchParams(location.search).get('article'),initial=A.PATH.test(param||'')?param:stored?.path;
  loadList(initial?A.seriesFor(initial):'dq1');if(initial)openArticle(initial,stored?.path===initial);
})();
