'use strict';
(() => {
  const A=ArticleEditor, {$,parse,github,getFile,sourceHTML}=A;
  const d=A.readDraft(), status=$('publishStatus');
  if(!d){$('summary').textContent='公開待ちの下書きがありません。記事編集画面から「公開へ進む」を選択してください。';return;}
  const isNew=d.mode==='new',sourceOnly=d.mode==='source',oldDoc=parse(d.original),oldTitle=sourceOnly?oldDoc.title:oldDoc.querySelector('article h1')?.textContent;
  if((!sourceOnly&&!oldTitle)||typeof d.description!=='string'||!d.title.trim()){$('summary').textContent='下書きの形式を確認できません。編集画面からやり直してください。';return;}
  if(isNew&&!A.NEW_PATH.test(d.path)){$('summary').textContent='新規記事のURLが無効です。';return;}
  const titleChanged=!sourceOnly&&!isNew&&d.title!==oldTitle, series=A.seriesFor(d.path), articleURL=A.articleURL(d.path), listing=A.listFile(d.path), standalone=sourceOnly||A.isStandalone(d.path);
  let generated;
  try{if(sourceOnly){if(!A.PAGE_PATH.test(d.path)||!/^\s*<!doctype\s+html\b/i.test(d.content)||!/<html[\s>]/i.test(d.content)||!/<\/html\s*>/i.test(d.content))throw Error('ページのHTML形式を確認してください。');generated=d.content;document.querySelector('header.top > a:last-child').href='/editor/pages.html?page='+encodeURIComponent(d.path);}else generated=A.updateArticle(d.original,d.title,d.description,d.content);}catch(e){$('summary').textContent=e.message;return;}
  const neighbors=standalone?[]:Array.from(new Set(Array.from(oldDoc.querySelectorAll('.article-nav a')).map(a=>{try{const u=new URL(a.getAttribute('href'),location.origin);const p=u.pathname.slice(1)+'index.html';return u.origin===location.origin&&A.PATH.test(p)&&p.startsWith(series+'/')&&p!==d.path?p:null;}catch{return null;}}).filter(Boolean)));
  const paths=isNew?[d.path,listing,'index.html','sitemap.xml','editor/pages-manifest.json']:titleChanged?[d.path,listing,...neighbors]:[d.path];
  const updateHomeTitle=titleChanged&&Object.hasOwn(A.GAME_SERIES,series);
  const imagePaths=!sourceOnly&&Array.isArray(d.images)?[...new Set(d.images)]:[];
  const imagePrefix=A.imagePrefix(d.path);
  const referenced=new Set(sourceOnly?[]:A.imagePaths(d.content));
  if(imagePaths.some(p=>!A.validAsset(p)||!p.startsWith(imagePrefix)||!referenced.has(p))){$('summary').textContent='画像の保存先を確認できません。編集画面で下書きを作り直してください。';return;}
  const manualDisabled=isNew||titleChanged||imagePaths.length>0;
  $('summary').textContent=(isNew?'新規記事：':'')+d.title;if(isNew){$('publishNotice').textContent='新規記事と記事一覧、トップページ、サイトマップ、ページ管理情報を同じコミットで公開します。既存記事がある場合は前後のリンクも追加します。';$('confirmLabel').textContent='新規記事と関連ページを GitHub の main ブランチに反映する';}
  for(const p of paths){const li=document.createElement('li');li.textContent=p;$('changedFiles').append(li);}
  if(updateHomeTitle){const li=document.createElement('li');li.textContent='index.html（トップページ掲載時のみ）';$('changedFiles').append(li);}
  for(const p of imagePaths){const li=document.createElement('li');li.textContent=p.slice(1);$('changedFiles').append(li);}
  $('publishControls').hidden=false;$('githubEdit').href='https://github.com/'+A.REPO+'/edit/main/'+A.encodedPath(d.path);
  if(manualDisabled){$('copy').disabled=true;$('githubEdit').hidden=true;$('manualNote').textContent=isNew?'新規記事は記事一覧なども同時に更新するため、トークンによる保存を使用してください。':imagePaths.length?'新しい画像は記事と一緒に保存する必要があるため、トークンによる保存を使用してください。':(standalone?'タイトル変更時は関連する一覧も更新するため、トークンによる保存を使用してください。':'タイトル変更時は一覧と前後の記事も同時に更新するため、トークンによる保存を使用してください。');}
  $('copy').onclick=async()=>{try{await navigator.clipboard.writeText(generated);$('manualNote').textContent='HTMLをコピーしました。GitHubの編集画面で既存の内容全体を置き換えてコミットしてください。';}catch{$('manualNote').textContent='コピーできませんでした。トークンによる保存をご利用ください。';}};
  function message(s,error=false){status.textContent=s;status.classList.toggle('error',error);}
  function updateLinks(html,file){
    const doc=parse(html);let count=0;
    const anchors=file===listing?doc.querySelectorAll(standalone&&!A.isFiction(d.path)?'.articles a':'.article-list a'):doc.querySelectorAll('.article-nav a');
    for(const a of anchors){const u=new URL(a.getAttribute('href'),location.origin+'/'+file);if(u.origin!==location.origin||u.pathname!==articleURL)continue;
      if(file===listing){const strong=a.querySelector('strong');if(!strong)throw Error('一覧のタイトルを確認できません。');strong.textContent=d.title;}
      else {const dir=a.querySelector('.direction');if(!dir)throw Error('前後記事のリンク形式を確認できません。');a.replaceChildren(dir,doc.createTextNode(d.title));}
      count++;
    }
    if(count!==1)throw Error('関連リンクの更新を確認できません：'+file);return sourceHTML(doc);
  }
  function navLink(doc,url,title,type){
    const a=doc.createElement('a'),span=doc.createElement('span');a.setAttribute('href',url);a.rel=type;if(type==='next')a.className='next';
    span.className='direction';span.textContent=type==='prev'?'← 前の記事':'次の記事 →';a.append(span,doc.createTextNode(title));return a;
  }
  async function newEntries(head,token){
    // A 404 for the exact destination is the only acceptable proof it does not exist.
    try{await getFile(d.path,head,token);throw Error('このURLにはすでに記事があります。既存の記事は上書きしません。');}catch(e){if(e.status!==404)throw e;}
    const date=oldDoc.querySelector('article time')?.getAttribute('datetime');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date||''))throw Error('記事の日付を確認してください。');
    const listDoc=parse((await getFile(listing,head,token)).html),list=listDoc.querySelector('main .article-list'),count=listDoc.querySelector('main .meta');
    if(!list||!count)throw Error('記事一覧の形式を確認できません。');
    const anchors=[...list.querySelectorAll('li > a')];
    if(anchors.some(a=>new URL(a.getAttribute('href'),location.origin).pathname===articleURL))throw Error('記事一覧に同じURLが登録されています。');
    const last=anchors.at(-1),li=listDoc.createElement('li'),a=listDoc.createElement('a'),strong=listDoc.createElement('strong'),small=listDoc.createElement('div');
    a.setAttribute('href',articleURL);strong.textContent=d.title;small.className='small';small.textContent=date;a.append(strong,small);li.append(a);list.append(li);count.textContent=(anchors.length+1)+'記事';listDoc.querySelector('main .series-empty')?.remove();
    const articleDoc=parse(generated),entries=[];
    if(last){
      const previous=new URL(last.getAttribute('href'),location.origin),prevPath=previous.pathname+'index.html',p=prevPath.slice(1);
      if(previous.origin!==location.origin||!A.PATH.test(p)||!p.startsWith(series+'/'))throw Error('直前の記事URLを確認できません。');
      const prevTitle=last.querySelector('strong')?.textContent;if(!prevTitle)throw Error('直前の記事タイトルを確認できません。');
      const prevDoc=parse((await getFile(p,head,token)).html),prevNav=prevDoc.querySelector('.article-nav'),newNav=articleDoc.querySelector('.article-nav');
      if(!prevNav||!newNav||prevNav.querySelector('a[rel="next"],a.next'))throw Error('直前の記事リンク形式を確認できません。');
      const blank=prevNav.lastElementChild;if(!blank||blank.tagName!=='SPAN')throw Error('直前の記事リンクの空き欄がありません。');
      blank.replaceWith(navLink(prevDoc,articleURL,d.title,'next'));newNav.replaceChildren(navLink(articleDoc,previous.pathname,prevTitle,'prev'),articleDoc.createElement('span'));
      entries.push({path:p,mode:'100644',type:'blob',content:sourceHTML(prevDoc)});
    }
    const home=parse((await getFile('index.html',head,token)).html),card=[...home.querySelectorAll('.series-card')].find(x=>x.querySelector('.series-main')?.getAttribute('href')==='/'+series+'/'),homeCount=card?.querySelector('.series-count'),picks=card?.querySelector('.series-picks');
    if(!homeCount||!picks)throw Error('トップページのシリーズ欄を確認できません。');
    homeCount.textContent=(anchors.length+1)+'記事';
    if(picks.querySelectorAll('li').length<2){const item=home.createElement('li'),link=home.createElement('a'),arrow=home.createElement('span');link.setAttribute('href',articleURL);arrow.setAttribute('aria-hidden','true');arrow.textContent='›';link.append(home.createTextNode(d.title),arrow);item.append(link);picks.append(item);}
    card.querySelector('.series-empty')?.remove();
    const more=card.querySelector('.series-more');if(more?.textContent.includes('記事一覧を見る'))more.firstChild.textContent='すべての記事を見る ';
    const sitemap=(await getFile('sitemap.xml',head,token)).html,loc='<url><loc>https://nonbiri3.github.io'+articleURL+'</loc></url>';
    if(!sitemap.includes('</urlset>')||sitemap.includes('https://nonbiri3.github.io'+articleURL+'</loc>'))throw Error('サイトマップを確認できません。');
    const manifest=JSON.parse((await getFile('editor/pages-manifest.json',head,token)).html);
    if(!Array.isArray(manifest.paths)||manifest.paths.includes(d.path))throw Error('ページ管理一覧を確認できません。');
    manifest.paths.push(d.path);manifest.paths.sort();
    for(const [path,content] of [[d.path,sourceHTML(articleDoc)],[listing,sourceHTML(listDoc)],['index.html',sourceHTML(home)],['sitemap.xml',sitemap.replace('</urlset>','  '+loc+'\n</urlset>')],['editor/pages-manifest.json',JSON.stringify(manifest,null,2)+'\n']])entries.push({path,mode:'100644',type:'blob',content});
    return entries;
  }
  // Browser-managed credentials only: never put credentials in a draft, storage, URL or Git commit.
  const pmSupported=typeof window.PasswordCredential==='function'&&!!navigator.credentials;
  const tokenPattern=/^github_pat_[A-Za-z0-9_]+$/;
  const credentialNote=(s,error=false)=>{const el=$('credentialStatus');el.textContent=s;el.classList.toggle('error',error);};
  $('rememberOption').hidden=!pmSupported||typeof navigator.credentials?.store!=='function';
  $('useSavedToken').hidden=!pmSupported||typeof navigator.credentials?.get!=='function';
  $('useSavedToken').onclick=async()=>{
    if(!pmSupported||$('save').disabled)return;
    $('useSavedToken').disabled=true;
    try{
      const credential=await navigator.credentials.get({password:true,mediation:'required'});
      if(!credential){credentialNote('保存済みのトークンが見つかりません。初回は入力して保存してください。');return;}
      if(credential.type!=='password'||credential.id!=='nonbiri3'||!tokenPattern.test(credential.password||'')){credentialNote('nonbiri3 用の Fine-grained token を選択してください。',true);return;}
      $('token').value=credential.password;credentialNote('保存済みトークンを入力しました。内容を確認して公開してください。');
    }catch{credentialNote('パスワードマネージャーから取得できません。ブラウザの自動入力または手動入力を使ってください。',true);}
    finally{$('useSavedToken').disabled=false;}
  };
  async function saveBrowserCredential(token){
    if(!pmSupported||typeof navigator.credentials.store!=='function')return;
    try{
      await navigator.credentials.store(new PasswordCredential({id:'nonbiri3',name:'のんびり3 記事編集',password:token}));
      // Ask for mediation on API retrieval rather than permitting silent access.
      if(typeof navigator.credentials.preventSilentAccess==='function')await navigator.credentials.preventSilentAccess().catch(()=>{});
      credentialNote('ブラウザの保存確認に従ってください。次回から自動入力または保存済みトークンを選択できます。');
    }catch{credentialNote('GitHubへの公開は成功しましたが、ブラウザへの保存はできませんでした。自動入力の設定を確認してください。',true);}
  }
  $('publishForm').addEventListener('submit',async(event)=>{
    event.preventDefault();
    if($('save').disabled)return;
    if(!$('confirm').checked){message('公開の確認にチェックを入れてください。',true);return;}
    let token=$('token').value.trim();
    if(!tokenPattern.test(token)){message('Fine-grained personal access token を入力してください。',true);return;}
    const remember=pmSupported&&$('rememberToken').checked;
    $('token').value='';$('save').disabled=true;$('copy').disabled=true;$('useSavedToken').disabled=true;$('rememberToken').disabled=true;credentialNote('');
    try{
      message('GitHub上の最新版を確認しています…');
      const ref=await github('/git/ref/heads/main',token),head=ref.object.sha;
      const current=isNew?null:await getFile(d.path,head,token);
      if(!isNew&&current.html!==d.original)throw Error('編集中にGitHub上の記事が変更されています。上書きを防ぐため公開を中止しました。編集画面で下書きの内容を控え、最新版を読み込んでからやり直してください。');
      const commit=await github('/git/commits/'+head,token);
      const entries=isNew?await newEntries(head,token):[{path:d.path,mode:'100644',type:'blob',content:generated}];
      if(titleChanged){for(const p of paths.slice(1)){const file=await getFile(p,head,token);entries.push({path:p,mode:'100644',type:'blob',content:updateLinks(file.html,p)});}}
      if(updateHomeTitle){const home=parse((await getFile('index.html',head,token)).html);let changed=false;for(const link of home.querySelectorAll('.series-picks a')){if(link.getAttribute('href')!==articleURL)continue;const arrow=link.querySelector('span[aria-hidden]');link.replaceChildren(home.createTextNode(d.title));if(arrow)link.append(arrow);changed=true;}if(changed)entries.push({path:'index.html',mode:'100644',type:'blob',content:sourceHTML(home)});}
      if(imagePaths.length){
        message('画像の下書きを確認しています…');
        const files=await A.loadImages(d),map=new Map(files.map(f=>[f.path,f.blob]));
        for(let i=0;i<imagePaths.length;i++){
          const p=imagePaths[i],blob=map.get(p);
          if(!(blob instanceof Blob)||!['image/png','image/webp','image/jpeg'].includes(blob.type)||blob.size>4*1024*1024)throw Error('画像データを確認できません：'+p);
          const hash=await A.assetHash(blob);if(!p.endsWith('/'+hash+'.'+(blob.type==='image/webp'?'webp':blob.type==='image/jpeg'?'jpg':'png')))throw Error('画像データの整合性を確認できません。');
          message('画像を保存しています（'+(i+1)+' / '+imagePaths.length+'）…');
          const content=(await A.dataURL(blob)).split(',')[1];
          const created=await github('/git/blobs',token,{method:'POST',body:{content,encoding:'base64'}});
          entries.push({path:p.slice(1),mode:'100644',type:'blob',sha:created.sha});
        }
      }
      message('変更をコミットしています…');
      const tree=await github('/git/trees',token,{method:'POST',body:{base_tree:commit.tree.sha,tree:entries}});
      const next=await github('/git/commits',token,{method:'POST',body:{message:(isNew?'記事を追加: ':sourceOnly?'ページを更新: ':'記事を更新: ')+d.title,tree:tree.sha,parents:[head]}});
      await github('/git/refs/heads/main',token,{method:'PATCH',body:{sha:next.sha,force:false}});
      sessionStorage.removeItem(A.KEY);await A.clearImages(d).catch(()=>{});
      message('GitHubへの保存が完了しました。公開サイトへの反映には数分かかることがあります。');
      if(isNew){$('newPublishedLink').href=articleURL;$('newPublishedLink').hidden=false;}
      $('commitLink').href='https://github.com/'+A.REPO+'/commit/'+next.sha;$('commitLink').hidden=false;$('confirm').disabled=true;$('token').disabled=true;
      if(remember)await saveBrowserCredential(token);
    }catch(e){message(e.message+'\nGitHubの変更履歴を確認してから再実行してください。',true);$('save').disabled=false;$('copy').disabled=manualDisabled;$('useSavedToken').disabled=false;$('rememberToken').disabled=false;}finally{token='';}
  });
})();
