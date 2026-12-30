'use strict';
(() => {
  const A=ArticleEditor,{$,parse,sourceHTML}=A;
  let items=[],path='',original='',source='',doc=null,dirty=false,mode='text',version=0;
  const status=(s,error=false)=>{$('pageStatus').textContent=s;$('pageStatus').classList.toggle('error',error);};
  const guard=()=>!dirty||confirm('未保存の変更があります。移動しますか？');
  const safePage=p=>typeof p==='string'&&A.PAGE_PATH.test(p);
  const isRedirect=p=>p.includes('/')&&!p.endsWith('/index.html');
  const group=p=>isRedirect(p)?'redirect':p.split('/').length<3?'main':p.split('/')[0];
  const URLfor=p=>'/'+A.encodedPath(p).replace(/(^|\/)index\.html$/,'$1');
  const display=p=>p.replace(/\/index\.html$/,'').replace(/-/g,' ');
  function renderList(){
    const filter=$('pageGroup').value,q=$('pageSearch').value.trim().normalize('NFKC').toLowerCase();
    const found=items.filter(i=>(filter==='all'?group(i.path)!=='redirect':filter===group(i.path))&&((i.title+' '+i.path).normalize('NFKC').toLowerCase().includes(q)));
    $('pageCount').textContent=found.length+' / '+items.length+' ページ（旧URLは種類から選択）';
    $('pageList').replaceChildren();
    const list=document.createDocumentFragment();
    for(const i of found){
      const b=document.createElement('button'),s=document.createElement('small');b.type='button';b.textContent=i.title;s.textContent=i.path;b.append(s);
      b.classList.toggle('active',path===i.path);b.addEventListener('click',()=>openPage(i.path));list.append(b);
    }
    $('pageList').append(list);
  }
  function indexData(paths,labels){
    items=[...new Set(paths.filter(safePage))].map(p=>({path:p,title:labels[p]||display(p)})).sort((a,b)=>(a.path==='index.html'?-1:b.path==='index.html'?1:group(a.path)==='main'&&group(b.path)!=='main'?-1:group(b.path)==='main'&&group(a.path)!=='main'?1:a.path.localeCompare(b.path,'ja')));
    renderList();
  }
  async function loadList(){
    let manifest={paths:[],labels:{}};
    try{const r=await fetch('/editor/pages-manifest.json',{cache:'no-store'});if(r.ok)manifest=await r.json();}catch{}
    indexData(manifest.paths||[],manifest.labels||{});
    // A live, read-only tree includes newly created public HTML files; the bundled list is a fallback.
    try{
      const t=await A.github('/git/trees/main?recursive=1');
      if(!t.truncated&&Array.isArray(t.tree))indexData(t.tree.filter(x=>x.type==='blob').map(x=>x.path),manifest.labels||{});
    }catch{}
    if(!items.length)$('pageCount').textContent='ページ一覧を取得できません。URLで開き直してください。';
  }
  function changed(){dirty=source!==original;status(dirty?'未保存の変更があります。':'変更はありません。');}
  function updateText(){source=sourceHTML(doc);$('pageSource').value=source;changed();}
  function field(caption,value,setter){
    const wrap=document.createElement('div'),label=document.createElement('label'),input=document.createElement(value.length>75?'textarea':'input');
    input.id='textField'+$('textFields').children.length;label.htmlFor=input.id;label.textContent=caption;input.value=value;if(input.tagName==='TEXTAREA')input.rows=Math.min(7,Math.max(2,Math.ceil(value.length/75)));
    wrap.className='text-field';wrap.append(label,input);$('textFields').append(wrap);
    input.addEventListener('input',()=>{setter(input.value);updateText();});
  }
  function buildText(){
    doc=parse(source);$('textFields').replaceChildren();
    const title=doc.querySelector('title');if(title)field('ページタイトル（ブラウザ表示）',title.textContent,v=>title.textContent=v);
    const meta=doc.querySelector('meta[name="description"]');if(meta)field('検索結果向けの説明文',meta.content,v=>meta.content=v);
    const root=doc.querySelector('main')||doc.body;
    const walker=doc.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    let n;
    while((n=walker.nextNode())){
      const originalValue=n.nodeValue,value=originalValue.trim(),parent=n.parentElement;
      if(!value||!parent||parent.closest('script,style,noscript,template,svg,iframe,textarea,[hidden]'))continue;
      const node=n,lead=originalValue.match(/^\s*/)[0],tail=originalValue.match(/\s*$/)[0];
      const kind=parent.closest('h1,h2,h3,h4,h5,h6,a,button,li,p,strong,caption')?.tagName||parent.tagName;
      field(({H1:'見出し',H2:'見出し',H3:'小見出し',A:'リンクの文字',BUTTON:'ボタンの文字',LI:'箇条書き',P:'本文',STRONG:'強調テキスト'}[kind]||'テキスト'),value,v=>node.nodeValue=lead+v+tail);
    }
    if(!$('textFields').children.length){const p=document.createElement('p');p.textContent='表示テキストのないページです。HTML編集で変更できます。';$('textFields').append(p);}
  }
  function switchMode(next){
    if(next==='text'&&mode!=='text')buildText();
    mode=next;
    $('sourcePanel').hidden=mode!=='source';$('textPanel').hidden=mode!=='text';
    for(const [k,v] of [['textTab','text'],['sourceTab','source']]){$(k).classList.toggle('selected',mode===v);$(k).setAttribute('aria-pressed',String(mode===v));}
  }
  async function openPage(p,restore=false){
    if(!safePage(p)||(!restore&&!guard()))return;
    const current=++version;status('ページを読み込み中…');$('pageWork').inert=true;
    try{
      const draft=restore?A.readDraft():null;
      let html;
      if(draft?.mode==='source'&&draft.path===p)html=draft.original;
      else {try{html=(await A.getFile(p)).html;}catch{const r=await fetch('/'+A.encodedPath(p),{cache:'no-store'});if(!r.ok)throw Error('ページを取得できません。');html=await r.text();}}
      if(current!==version)return;
      path=p;original=html;source=draft?.mode==='source'&&draft.path===p?draft.content:html;dirty=false;
      $('pageSource').value=source;$('pagePath').textContent=p;$('pageTitle').textContent=parse(source).title||p;$('openPublic').href=URLfor(p);
      $('richEdit').hidden=!A.PATH.test(p);$('richEdit').href='/editor/?article='+encodeURIComponent(p);
      $('pageEmpty').hidden=true;$('pageWork').hidden=false;
      if(isRedirect(p)){mode='text';switchMode('source');}else{mode='source';switchMode('text');}
      history.replaceState(null,'','/editor/pages.html?page='+encodeURIComponent(path));
      if(isRedirect(p))$('pageGroup').value='redirect';else if($('pageGroup').value==='redirect')$('pageGroup').value='all';
      renderList();status(draft?.mode==='source'&&draft.path===p?'下書きを復元しました。':'ページを読み込みました。');
    }catch(e){if(current===version)status(e.message,true);}finally{if(current===version)$('pageWork').inert=false;}
  }
  function makeDraft(){
    if(!path||!safePage(path))throw Error('ページを選んでください。');
    if(!/^\s*<!doctype\s+html\b/i.test(source)||!/<html[\s>]/i.test(source)||!/<\/html\s*>/i.test(source))throw Error('完全なHTML文書を入力してください。');
    const d=parse(source);return {mode:'source',path,original,content:source,generated:source,title:d.title||path,description:d.querySelector('meta[name="description"]')?.content||''};
  }
  async function save(publish){
    try{const d=makeDraft();if(publish&&source===original){status('公開する変更はありません。');return;}await A.saveDraft(d,[]);dirty=false;if(publish)location.href='/editor/publish.html?v=9';else status('このタブに下書きを保存しました。');}catch(e){status(e.message,true);}
  }
  function preview(){
    try{
      const d=parse(makeDraft().content);for(const x of d.querySelectorAll('script,iframe,object,embed,base,meta[http-equiv="refresh" i]'))x.remove();
      for(const x of d.querySelectorAll('a'))x.removeAttribute('href');
      const base=d.createElement('base');base.href=location.origin+URLfor(path);d.head.prepend(base);
      $('pagePreviewFrame').srcdoc=sourceHTML(d);$('pagePreviewDialog').showModal();
    }catch(e){status(e.message,true);}
  }
  $('pageGroup').addEventListener('change',renderList);$('pageSearch').addEventListener('input',renderList);
  $('pageSource').addEventListener('input',()=>{source=$('pageSource').value;changed();});
  $('textTab').onclick=()=>switchMode('text');$('sourceTab').onclick=()=>switchMode('source');
  $('pagePreview').onclick=preview;$('pagePreviewClose').onclick=()=>$('pagePreviewDialog').close();
  $('pageDraft').onclick=()=>save(false);$('pagePublish').onclick=()=>save(true);
  $('pageReload').onclick=()=>{if(!path||!confirm('現在の編集と下書きを破棄して最新版を読み込みますか？'))return;const d=A.readDraft();if(d?.mode==='source'&&d.path===path)sessionStorage.removeItem(A.KEY);dirty=false;openPage(path);};
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
  const param=new URLSearchParams(location.search).get('page'),draft=A.readDraft();
  loadList();if(safePage(param))openPage(param,draft?.mode==='source'&&draft.path===param);else if(draft?.mode==='source')openPage(draft.path,true);
})();
