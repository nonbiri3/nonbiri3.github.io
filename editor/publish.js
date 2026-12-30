'use strict';
(() => {
  const A=ArticleEditor, {$,parse,github,getFile,sourceHTML}=A;
  const d=A.readDraft(), status=$('publishStatus');
  if(!d){$('summary').textContent='公開待ちの下書きがありません。記事編集画面から「公開へ進む」を選択してください。';return;}
  const sourceOnly=d.mode==='source',oldDoc=parse(d.original),oldTitle=sourceOnly?oldDoc.title:oldDoc.querySelector('article h1')?.textContent;
  if((!sourceOnly&&!oldTitle)||typeof d.description!=='string'||!d.title.trim()){$('summary').textContent='下書きの形式を確認できません。編集画面からやり直してください。';return;}
  const titleChanged=!sourceOnly&&d.title!==oldTitle, series=A.seriesFor(d.path), articleURL=A.articleURL(d.path), listing=A.listFile(d.path), standalone=sourceOnly||A.isStandalone(d.path);
  let generated;
  try{if(sourceOnly){if(!A.PAGE_PATH.test(d.path)||!/^\s*<!doctype\s+html\b/i.test(d.content)||!/<html[\s>]/i.test(d.content)||!/<\/html\s*>/i.test(d.content))throw Error('ページのHTML形式を確認してください。');generated=d.content;document.querySelector('header.top > a:last-child').href='/editor/pages.html?page='+encodeURIComponent(d.path);}else generated=A.updateArticle(d.original,d.title,d.description,d.content);}catch(e){$('summary').textContent=e.message;return;}
  const neighbors=standalone?[]:Array.from(new Set(Array.from(oldDoc.querySelectorAll('.article-nav a')).map(a=>{try{const u=new URL(a.getAttribute('href'),location.origin);const p=u.pathname.slice(1)+'index.html';return u.origin===location.origin&&A.PATH.test(p)&&p.startsWith(series+'/')&&p!==d.path?p:null;}catch{return null;}}).filter(Boolean)));
  const paths=titleChanged?[d.path,listing,...neighbors]:[d.path];
  const imagePaths=!sourceOnly&&Array.isArray(d.images)?[...new Set(d.images)]:[];
  const imagePrefix=A.imagePrefix(d.path);
  const referenced=new Set(sourceOnly?[]:A.imagePaths(d.content));
  if(imagePaths.some(p=>!A.validAsset(p)||!p.startsWith(imagePrefix)||!referenced.has(p))){$('summary').textContent='画像の保存先を確認できません。編集画面で下書きを作り直してください。';return;}
  const manualDisabled=titleChanged||imagePaths.length>0;
  $('summary').textContent=d.title;
  for(const p of paths){const li=document.createElement('li');li.textContent=p;$('changedFiles').append(li);}
  for(const p of imagePaths){const li=document.createElement('li');li.textContent=p.slice(1);$('changedFiles').append(li);}
  $('publishControls').hidden=false;$('githubEdit').href='https://github.com/'+A.REPO+'/edit/main/'+A.encodedPath(d.path);
  if(manualDisabled){$('copy').disabled=true;$('githubEdit').hidden=true;$('manualNote').textContent=imagePaths.length?'新しい画像は記事と一緒に保存する必要があるため、トークンによる保存を使用してください。':(standalone?'タイトル変更時は関連する一覧も更新するため、トークンによる保存を使用してください。':'タイトル変更時は一覧と前後の記事も同時に更新するため、トークンによる保存を使用してください。');}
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
      const current=await getFile(d.path,head,token);
      if(current.html!==d.original)throw Error('編集中にGitHub上の記事が変更されています。上書きを防ぐため公開を中止しました。編集画面で下書きの内容を控え、最新版を読み込んでからやり直してください。');
      const commit=await github('/git/commits/'+head,token);
      const entries=[{path:d.path,mode:'100644',type:'blob',content:generated}];
      if(titleChanged){for(const p of paths.slice(1)){const file=await getFile(p,head,token);entries.push({path:p,mode:'100644',type:'blob',content:updateLinks(file.html,p)});}}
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
      const next=await github('/git/commits',token,{method:'POST',body:{message:(sourceOnly?'ページを更新: ':'記事を更新: ')+d.title,tree:tree.sha,parents:[head]}});
      await github('/git/refs/heads/main',token,{method:'PATCH',body:{sha:next.sha,force:false}});
      sessionStorage.removeItem(A.KEY);await A.clearImages(d).catch(()=>{});
      message('GitHubへの保存が完了しました。公開サイトへの反映には数分かかることがあります。');
      $('commitLink').href='https://github.com/'+A.REPO+'/commit/'+next.sha;$('commitLink').hidden=false;$('confirm').disabled=true;$('token').disabled=true;
      if(remember)await saveBrowserCredential(token);
    }catch(e){message(e.message+'\nGitHubの変更履歴を確認してから再実行してください。',true);$('save').disabled=false;$('copy').disabled=manualDisabled;$('useSavedToken').disabled=false;$('rememberToken').disabled=false;}finally{token='';}
  });
})();
