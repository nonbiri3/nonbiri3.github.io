'use strict';
window.ArticleEditor = (() => {
  const REPO = 'nonbiri3/nonbiri3.github.io', API = 'https://api.github.com/repos/' + REPO;
  const PATH = /^(?:(?:ibo|health|english-fiction-[a-z0-9-]+)\.html|(?:dq[1234]|romasaga[12])\/[a-z0-9-]+\/index\.html)$/;
  const GAME_SERIES={dq1:'ドラゴンクエスト I',dq2:'ドラゴンクエスト II',dq3:'ドラゴンクエスト III',dq4:'ドラゴンクエスト IV',romasaga1:'ロマンシング サガ I',romasaga2:'ロマンシング サガ II'};
  const NEW_PATH=/^(?:dq[1234]|romasaga[12])\/[a-z0-9]+(?:-[a-z0-9]+)*\/index\.html$/;
  const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const PAGE_PATH = /^(?!(?:editor|assets)\/)(?:[\p{L}\p{N}\p{M}_-]+\/)*[\p{L}\p{N}\p{M}_-]+\.html$/u;
  const encodedPath=p=>p.split('/').map(encodeURIComponent).join('/');
  const isFiction=p=>/^english-fiction-[a-z0-9-]+\.html$/.test(p);
  const isStandalone=p=>!p.includes('/');
  const contentElement=doc=>doc.querySelector('article .content, article .english');
  const articleURL=p=>'/'+p.replace(/index\.html$/,'');
  const seriesFor=p=>p==='ibo.html'?'ibo':p==='health.html'||isFiction(p)?'other':p.split('/')[0];
  const listFile=p=>isFiction(p)?'english-fiction.html':isStandalone(p)?'index.html':seriesFor(p)+'/index.html';
  const imagePrefix=p=>'/assets/article-images/'+(isStandalone(p)?p.replace(/\.html$/,'')+'/':p.replace(/index\.html$/,''));
  const KEY = 'nonbiri3-editor-draft-v1';
  const $ = id => document.getElementById(id);
  const parse = html => new DOMParser().parseFromString(html,'text/html');
  const escape = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const validID = x => /^[\w-]{11}$/.test(x || '');
  function newArticle(path,title,date=today()){
    if(!NEW_PATH.test(path)||!title.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('新規記事の入力内容を確認してください。');
    const series=seriesFor(path),name=GAME_SERIES[series],url='https://nonbiri3.github.io'+articleURL(path),t=escape(title),n=escape(name);
    return '<!doctype html>\n<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
      '<title>'+t+'｜'+n+'｜のんびり3</title><meta name="description" content=""><link rel="stylesheet" href="/assets/game.css?v=6"><link rel="canonical" href="'+url+'">'+
      '<meta property="og:type" content="article"><meta property="og:site_name" content="のんびり3"><meta property="og:title" content="'+t+'｜'+n+'"><meta property="og:description" content=""><meta property="og:url" content="'+url+'"><meta property="og:locale" content="ja_JP"><meta property="article:published_time" content="'+date+'">'+
      '<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-WZ8475WH"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag("js",new Date());</script>'+
      '<script defer src="/assets/admin-mode.js?v=7"></script></head><body><main><nav aria-label="パンくずリスト" class="breadcrumbs"><a href="/">トップページ</a><span aria-hidden="true">›</span><a href="/'+series+'/">'+n+'</a></nav>'+
      '<article><header><h1>'+t+'</h1><p class="meta">'+n+' ・ <time datetime="'+date+'">'+date+'</time></p></header><div class="content"></div></article><nav class="article-nav" aria-label="前後の記事"><span></span><span></span></nav><p class="small"><a href="/'+series+'/">シリーズの記事一覧へ戻る</a>　|　<a href="/">トップページへ</a></p></main></body></html>';
  }
  function videoID(v) {
    v = String(v || '').trim(); if(validID(v)) return v;
    try { const u = new URL(v); if(u.protocol !== 'https:' && u.protocol !== 'http:')return null;
      const host=u.hostname.replace(/^www\./,''); let id;
      if(host==='youtu.be')id=u.pathname.split('/')[1];
      else if(['youtube.com','m.youtube.com','youtube-nocookie.com'].includes(host))id=u.searchParams.get('v') || ( /^\/(embed|shorts|live)\//.test(u.pathname) && u.pathname.split('/')[2]);
      return validID(id) ? id : null;
    }catch{return null;}
  }
  function videoMarkup(id, vertical=false) {
    if(!validID(id))throw Error('無効な動画IDです。');
    return '<div class="youtube-player'+(vertical?' shorts':'')+'"><iframe src="https://www.youtube-nocookie.com/embed/'+id+'" title="YouTube動画プレーヤー" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>';
  }
  function timecode(seconds) {const h=Math.floor(seconds/3600),m=Math.floor(seconds/60)%60,s=seconds%60;return (h?h+':'+String(m).padStart(2,'0'):String(m))+':'+String(s).padStart(2,'0');}
  function parseTime(str){const p=String(str).trim().split(':');if(!p.length||p.length>3||p.some(x=>!/^\d+$/.test(x)))throw Error('再生位置を 1:23 または 83 の形式で入力してください。');if(p.slice(1).some(x=>Number(x)>=60))throw Error('分・秒の値は60未満にしてください。');const n=p.reduce((a,x)=>a*60+Number(x),0);if(!Number.isSafeInteger(n)||n<0||n>86400)throw Error('再生位置が範囲外です。');return n;}
  function sourceHTML(doc){return '<!doctype html>\n'+doc.documentElement.outerHTML+'\n';}
  function updateArticle(original, title, description, content) {
    const doc=parse(original),h=doc.querySelector('article h1'),body=contentElement(doc);if(!h||!body)throw Error('記事の形式を確認できません。');
    const old=h.textContent;
    if(title!==old){
      h.textContent=title;
      doc.title=doc.title.startsWith(old)?title+doc.title.slice(old.length):title+'｜のんびり3';
      const og=doc.querySelector('meta[property="og:title"]');if(og)og.content=og.content.startsWith(old)?title+og.content.slice(old.length):title;
      for(const node of doc.querySelectorAll('script[type="application/ld+json"]')){try{const data=JSON.parse(node.textContent);if(data['@type']==='BreadcrumbList'){const list=data.itemListElement;if(list?.length){list[list.length-1].name=title;node.textContent=JSON.stringify(data).replace(/</g,'\\u003c');}}}catch{}}
    }
    for(const meta of doc.querySelectorAll('meta[name="description"],meta[property="og:description"]'))meta.content=description;
    body.innerHTML=content;
    if(body.querySelector('img.article-image')){const css=doc.querySelector('link[rel="stylesheet"][href^="/assets/game.css"]');if(css)css.href='/assets/game.css?v=6';}
    const scene=body.querySelector('.video-scene');
    if(scene&&!doc.querySelector('script[src="/assets/article-player.js"]')){const script=doc.createElement('script');script.src='/assets/article-player.js';script.defer=true;doc.head.append(script);}
    return sourceHTML(doc);
  }
  async function github(endpoint,token='',options={}) {
    const headers={Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};
    if(token)headers.Authorization='Bearer '+token;
    if(options.body)headers['Content-Type']='application/json';
    const response=await fetch(API+endpoint,{method:options.method||'GET',headers,cache:'no-store',credentials:'omit',redirect:'error',...(options.body?{body:JSON.stringify(options.body)}:{})});
    const result=await response.json();
    if(!response.ok){const error=Error('GitHub API '+response.status+'：'+(response.status===401?'認証情報を確認してください。':response.status===403?'トークンの権限・有効期限またはAPI制限を確認してください。':response.status===409||response.status===422?'変更の競合または入力内容を確認してください。':result.message||'通信エラー'));error.status=response.status;throw error;}
    return result;
  }
  async function getFile(path,ref='main',token=''){
    const x=await github('/contents/'+encodedPath(path)+'?ref='+encodeURIComponent(ref),token);
    if(x.type!=='file'||x.encoding!=='base64')throw Error('ファイルを読み込めません。');
    const bytes=Uint8Array.from(atob(x.content.replace(/\s/g,'')),c=>c.charCodeAt(0));return {sha:x.sha,html:new TextDecoder().decode(bytes)};
  }
  function readDraft(){try{const d=JSON.parse(sessionStorage.getItem(KEY));return d&&(d.mode==='source'?PAGE_PATH.test(d.path):PATH.test(d.path))&&typeof d.original==='string'&&typeof d.content==='string'&&typeof d.title==='string'?d:null;}catch{return null;}}
  const IMAGE_PATH=/^\/assets\/article-images\/(?:ibo|health|english-fiction-[a-z0-9-]+|(?:dq[1234]|romasaga[12])\/[a-z0-9-]+)\/[a-f0-9]{64}\.(png|webp|jpg)$/;
  // Preserve the original photos already published on ibo.html without re-uploading them.
  const IBO_IMAGES=new Set(['1-583x1024.jpg','2.png','image-9.png','3-768x1024.jpg','ibo2-1.jpg','ibo2-2.jpg','ibo2-3.jpg','ibo2-4.jpg','ibo4.png'].map(n=>'/images/'+n));
  function legacyImage(p,article){if(article!=='ibo.html'||typeof p!=='string')return null;const safe=p.startsWith('/')?p:'/'+p;return IBO_IMAGES.has(safe)?safe:null;}
  const validAsset=p=>typeof p==='string'&&IMAGE_PATH.test(p);
  function imagePaths(content){return [...new Set(Array.from(parse(content).querySelectorAll('img')).map(img=>img.getAttribute('src')).filter(validAsset))];}
  let dbPromise;
  function imageDB(){
    if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{const q=indexedDB.open('nonbiri3-editor-images-v1',1);q.onupgradeneeded=()=>q.result.createObjectStore('drafts');q.onsuccess=()=>resolve(q.result);q.onerror=()=>{dbPromise=null;reject(Error('画像の下書きを保存できません。ブラウザのストレージ設定を確認してください。'));};});
    return dbPromise;
  }
  async function imageRequest(mode, action){const db=await imageDB();return new Promise((resolve,reject)=>{const tx=db.transaction('drafts',mode),q=action(tx.objectStore('drafts'));tx.oncomplete=()=>resolve(q.result);tx.onabort=tx.onerror=()=>reject(Error('画像の下書きの読み書きに失敗しました。'));});}
  async function loadImages(d){
    if(!d?.imageDraftId)return [];
    const record=await imageRequest('readonly',s=>s.get(d.imageDraftId));
    if(!record||!Array.isArray(record.files))throw Error('下書き画像が見つかりません。画像を貼り付け直してください。');
    return record.files;
  }
  async function clearImages(d){if(d?.imageDraftId)await imageRequest('readwrite',s=>s.delete(d.imageDraftId));}
  async function saveDraft(d,files){
    const prev=readDraft();
    if(files.length){d.imageDraftId=crypto.randomUUID();d.images=files.map(f=>f.path);await imageRequest('readwrite',s=>s.put({files,created:Date.now()},d.imageDraftId));}
    try{sessionStorage.setItem(KEY,JSON.stringify(d));}catch(e){await clearImages(d).catch(()=>{});throw Error('下書きの保存容量を超えました。');}
    if(prev?.imageDraftId&&prev.imageDraftId!==d.imageDraftId)await clearImages(prev).catch(()=>{});
  }
  function dataURL(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('画像を読み込めません。'));r.readAsDataURL(blob);});}
  async function assetHash(blob){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');}
  return {REPO,API,PATH,PAGE_PATH,NEW_PATH,GAME_SERIES,today,newArticle,encodedPath,isStandalone,isFiction,contentElement,articleURL,seriesFor,listFile,imagePrefix,legacyImage,KEY,$,parse,escape,videoID,videoMarkup,validID,timecode,parseTime,sourceHTML,updateArticle,github,getFile,readDraft,validAsset,imagePaths,loadImages,clearImages,saveDraft,dataURL,assetHash};
})();
