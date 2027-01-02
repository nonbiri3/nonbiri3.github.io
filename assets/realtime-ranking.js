'use strict';
(() => {
  if (window.top !== window.self || location.origin !== 'https://nonbiri3.github.io') return;
  const api = 'https://nonbiri3-ranking.kazdance.workers.dev';
  const pathname = location.pathname.replace(/\/index\.html$/, '/');
  const articlePattern = /^\/(?:((?:dq[1234]|romasaga[12])\/[a-z0-9-]+\/)|(?:ibo|english|english-fiction)\.html)$/;
  const categories = {dq1:'ドラクエ1',dq2:'ドラクエ2',dq3:'ドラクエ3',dq4:'ドラクエ4',romasaga1:'ロマサガ1',romasaga2:'ロマサガ2'};
  if (articlePattern.test(pathname)) {
    // Same browser and article: count at most once per 30 minutes.
    // No visitor ID, cookies, full URL, query string, referrer or IP is sent by our code.
    if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true) return;
    try { if (localStorage.getItem('nonbiri3-admin-mode-v1') === '1') return; } catch {}
    const key = 'nonbiri3-view-v1:' + pathname;
    let timer = null, done = false;
    const send = async () => {
      timer = null;
      if (done || document.visibilityState !== 'visible') return;
      try { const previous = Number(localStorage.getItem(key) || 0); if (Date.now()-previous < 1800000) {done=true;return;} } catch {}
      done = true;
      try {
        const response = await fetch(api + '/view',{method:'POST',mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:pathname,keepalive:true});
        if (!response.ok) {done=false;return;}
        const data=await response.json();
        if (data.ok === true) {try { localStorage.setItem(key,String(Date.now())); } catch {}}
      } catch {done=false;}
    };
    function schedule() {if(timer !== null)clearTimeout(timer);if(!done && document.visibilityState==='visible')timer=setTimeout(send,2500);}
    document.addEventListener('visibilitychange',schedule);schedule();return;
  }
  if (pathname !== '/') return;
  const list=document.querySelector('.popular-list'),label=document.querySelector('.popular-period');
  if(!list || !label)return;
  const fallbackLabel="直近24時間のPVを取得できませんでした。";
  const catalog = new Map();
  for(const a of document.querySelectorAll('.articles a')) {
    const path=new URL(a.href,location.origin).pathname;
    if(articlePattern.test(path))catalog.set(path,a.querySelector('strong')?.textContent.trim()||a.textContent.trim());
  }
  const loaded=new Map();
  async function categoryCatalog(series) {
    if(loaded.has(series))return loaded.get(series);
    const promise=(async()=>{
      const r=await fetch('/'+series+'/index.html');if(!r.ok)return;
      const d=new DOMParser().parseFromString(await r.text(),'text/html');
      for(const a of d.querySelectorAll('.article-list a')) {
        const path=new URL(a.getAttribute('href'),location.origin).pathname;
        if(articlePattern.test(path)){const title=a.querySelector('strong')?.textContent.trim();if(title)catalog.set(path,title);}
      }
    })().catch(()=>{loaded.delete(series);});
    loaded.set(series,promise);return promise;
  }
  async function titleFor(path) {
    if(catalog.has(path))return catalog.get(path);
    const series=path.split('/')[1];
    if(categories[series])await categoryCatalog(series);
    if(catalog.has(path))return catalog.get(path);
    try { const r=await fetch(path);if(r.ok){const d=new DOMParser().parseFromString(await r.text(),'text/html');const title=d.querySelector('h1')?.textContent.trim();if(title){catalog.set(path,title);return title;}} }catch{}
    return null;
  }
  let signature='',busy=false,hasLive=false;
  async function refresh() {
    if (busy || document.visibilityState !== 'visible') return;
    busy=true;
    try {
      const r=await fetch(api+'/ranking?period=24h',{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer'});
      if(!r.ok)throw new Error('API unavailable');
      const data=await r.json();
      if(data.periodHours!==24||!Array.isArray(data.items)||!Number.isFinite(Date.parse(data.from))||!Number.isFinite(Date.parse(data.to)))throw new Error('invalid data');
      const items=data.items.filter(x=>x&&typeof x.path==='string'&&articlePattern.test(x.path)&&Number.isSafeInteger(x.views)&&x.views>0).sort((a,b)=>b.views-a.views||a.path.localeCompare(b.path)).slice(0,10);
      if(!items.length){
        list.replaceChildren();signature='';hasLive=true;
        label.textContent='直近24時間の閲覧データはまだありません。30秒ごとに更新します。';
        return;
      }
      const names=await Promise.all(items.map(x=>titleFor(x.path)));
      const visible=items.map((x,i)=>({...x,title:names[i]})).filter(x=>x.title);
      if(!visible.length)throw new Error('catalog unavailable');
      const newSignature=JSON.stringify(visible);
      if(newSignature!==signature) {
        const fragment=document.createDocumentFragment();
        let previous=-1,rank=0;
        visible.forEach((x,i)=>{
          if(x.views!==previous)rank=i+1;
          previous=x.views;
          const li=document.createElement('li');li.value=rank;
          const a=document.createElement('a');a.href=x.path;
          const number=document.createElement('span');number.className='popular-rank';number.setAttribute('aria-hidden','true');number.textContent=String(rank);
          const name=document.createElement('span');name.className='popular-name';name.textContent=x.title;
          const category=categories[x.path.split('/')[1]];
          if(category){const c=document.createElement('span');c.className='popular-category';c.textContent=category;name.append(c);}
          const pv=document.createElement('span');pv.className='popular-pv';pv.textContent=x.views.toLocaleString('ja-JP')+' PV';
          a.append(number,name,pv);li.append(a);fragment.append(li);
        });
        list.replaceChildren(fragment);signature=newSignature;
      }
      hasLive=true;
      const date=value=>new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(value));
      label.textContent='直近24時間：'+date(data.from)+'〜'+date(data.to)+'（30秒ごとに更新）';
    } catch {label.textContent=hasLive?'ランキングの更新に一時的に失敗しました。'+ ' 最後の集計結果を表示中。':fallbackLabel+'（自動で再試行します）';}
    finally {busy=false;}
  }
  refresh();setInterval(refresh,30000);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refresh();});
})();
