'use strict';
(() => {
  const A=ArticleEditor, {$,parse,github,getFile,sourceHTML}=A;
  const d=A.readDraft(), status=$('publishStatus');
  if(!d){$('summary').textContent='公開待ちの下書きがありません。記事編集画面から「公開へ進む」を選択してください。';return;}
  const oldDoc=parse(d.original),oldTitle=oldDoc.querySelector('article h1')?.textContent;
  if(!oldTitle||typeof d.description!=='string'||!d.title.trim()){$('summary').textContent='下書きの形式を確認できません。編集画面からやり直してください。';return;}
  const titleChanged=d.title!==oldTitle, series=d.path.split('/')[0], articleURL='/'+d.path.replace(/index\.html$/,'');
  let generated;
  try{generated=A.updateArticle(d.original,d.title,d.description,d.content);}catch(e){$('summary').textContent=e.message;return;}
  const neighbors=Array.from(new Set(Array.from(oldDoc.querySelectorAll('.article-nav a')).map(a=>{try{const u=new URL(a.getAttribute('href'),location.origin);const p=u.pathname.slice(1)+'index.html';return u.origin===location.origin&&A.PATH.test(p)&&p.startsWith(series+'/')&&p!==d.path?p:null;}catch{return null;}}).filter(Boolean)));
  const paths=titleChanged?[d.path,series+'/index.html',...neighbors]:[d.path];
  $('summary').textContent=d.title;
  for(const p of paths){const li=document.createElement('li');li.textContent=p;$('changedFiles').append(li);}
  $('publishControls').hidden=false;$('githubEdit').href='https://github.com/'+A.REPO+'/edit/main/'+d.path;
  if(titleChanged){$('copy').disabled=true;$('githubEdit').hidden=true;$('manualNote').textContent='タイトル変更時は一覧と前後の記事も同時に更新するため、トークンによる保存を使用してください。';}
  $('copy').onclick=async()=>{try{await navigator.clipboard.writeText(generated);$('manualNote').textContent='HTMLをコピーしました。GitHubの編集画面で既存の内容全体を置き換えてコミットしてください。';}catch{$('manualNote').textContent='コピーできませんでした。トークンによる保存をご利用ください。';}};
  function message(s,error=false){status.textContent=s;status.classList.toggle('error',error);}
  function updateLinks(html,file){
    const doc=parse(html);let count=0;
    const anchors=file===series+'/index.html'?doc.querySelectorAll('.article-list a'):doc.querySelectorAll('.article-nav a');
    for(const a of anchors){const u=new URL(a.getAttribute('href'),location.origin);if(u.origin!==location.origin||u.pathname!==articleURL)continue;
      if(file===series+'/index.html'){const strong=a.querySelector('strong');if(!strong)throw Error('一覧のタイトルを確認できません。');strong.textContent=d.title;}
      else {const dir=a.querySelector('.direction');if(!dir)throw Error('前後記事のリンク形式を確認できません。');a.replaceChildren(dir,doc.createTextNode(d.title));}
      count++;
    }
    if(count!==1)throw Error('関連リンクの更新を確認できません：'+file);return sourceHTML(doc);
  }
  $('save').onclick=async()=>{
    if(!$('confirm').checked){message('公開の確認にチェックを入れてください。',true);return;}
    let token=$('token').value.trim();
    if(!/^github_pat_[A-Za-z0-9_]+$/.test(token)){message('Fine-grained personal access token を入力してください。',true);return;}
    $('token').value='';$('save').disabled=true;$('copy').disabled=true;
    try{
      message('GitHub上の最新版を確認しています…');
      const ref=await github('/git/ref/heads/main',token),head=ref.object.sha;
      const current=await getFile(d.path,head,token);
      if(current.html!==d.original)throw Error('編集中にGitHub上の記事が変更されています。上書きを防ぐため公開を中止しました。編集画面で下書きの内容を控え、最新版を読み込んでからやり直してください。');
      const commit=await github('/git/commits/'+head,token);
      const entries=[{path:d.path,mode:'100644',type:'blob',content:generated}];
      if(titleChanged){for(const p of paths.slice(1)){const file=await getFile(p,head,token);entries.push({path:p,mode:'100644',type:'blob',content:updateLinks(file.html,p)});}}
      message('変更をコミットしています…');
      const tree=await github('/git/trees',token,{method:'POST',body:{base_tree:commit.tree.sha,tree:entries}});
      const next=await github('/git/commits',token,{method:'POST',body:{message:'記事を更新: '+d.title,tree:tree.sha,parents:[head]}});
      await github('/git/refs/heads/main',token,{method:'PATCH',body:{sha:next.sha,force:false}});
      sessionStorage.removeItem(A.KEY);
      message('GitHubへの保存が完了しました。公開サイトへの反映には数分かかることがあります。');
      $('commitLink').href='https://github.com/'+A.REPO+'/commit/'+next.sha;$('commitLink').hidden=false;$('confirm').disabled=true;$('token').disabled=true;
    }catch(e){message(e.message+'\nGitHubの変更履歴を確認してから再実行してください。',true);$('save').disabled=false;$('copy').disabled=titleChanged;}finally{token='';}
  };
})();
