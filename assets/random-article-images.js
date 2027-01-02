'use strict';
(() => {
  const list = document.getElementById('random-images');
  const status = document.getElementById('random-status');
  const button = document.getElementById('random-refresh');
  if (!list || !status || !button) return;
  const categories = {dq1:'ドラクエ1',dq2:'ドラクエ2',dq3:'ドラクエ3',dq4:'ドラクエ4',romasaga1:'ロマサガ1',romasaga2:'ロマサガ2'};
  const articlePath = /^\/(?:dq[1234]|romasaga[12])\/[a-z0-9-]+\/$/;
  const shuffle = values => {
    const a = [...values];
    for (let i=a.length-1;i>0;i--) {const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
    return a;
  };
  // Known image-bearing articles accelerate the first display; also sample new articles from the sitemap.
  const imageArticles=new Set(["/dq1/cursed-belt/","/dq1/dragon-scale/","/dq1/holy-shrine/","/dq1/ladatome-castle/","/dq1/princess-lora-inn/","/dq1/rainbow-drop/","/dq1/rimuldar/","/dq1/sunstone/","/dq1/warriors-ring/","/dq2/belanul/","/dq2/dragon-horns/","/dq2/full-moon-tower/","/dq2/tepa/","/dq3/baramos-castle/","/dq3/rubiss-tower/","/romasaga1/kakram-desert-underground/","/romasaga2/watchman-den/"]);
  let catalog,previous=new Set();
  async function getCatalog() {
    if (catalog) return catalog;
    const r=await fetch('/sitemap.xml',{signal:AbortSignal.timeout(10000)});
    if (!r.ok) throw Error('sitemap unavailable');
    const xml=new DOMParser().parseFromString(await r.text(),'application/xml');
    catalog=[...new Set([...xml.querySelectorAll('loc')].map(el=>{
      try {const u=new URL(el.textContent.trim());return u.origin===location.origin&&articlePath.test(u.pathname)?u.pathname:null;} catch{return null;}
    }).filter(Boolean))];
    if (!catalog.length) {catalog=null;throw Error('empty catalog');}
    return catalog;
  }
  async function getCard(path) {
    try {
      const r=await fetch(path,{signal:AbortSignal.timeout(10000)});
      if(!r.ok)return null;
      const template=document.createElement('template');
      template.innerHTML=await r.text();
      const article=template.content.querySelector('article');
      const title=article?.querySelector('h1')?.textContent.trim();
      if(!title)return null;
      const images=shuffle([...article.querySelectorAll('.content img.article-image, .content img')]);
      for(const source of images){
        const src=source.getAttribute('src');
        if(!src)continue;
        const u=new URL(src,location.origin+path);
        if(u.origin!==location.origin||!/^\/(?:assets\/article-images\/|images\/)/.test(u.pathname)||!/\.(?:webp|png|jpe?g|gif|avif)$/i.test(u.pathname))continue;
        const image=document.createElement('img');
        image.alt=source.getAttribute('alt')||'';
        image.decoding='async';
        const ok=await new Promise(resolve=>{
          const timer=setTimeout(()=>{image.onload=image.onerror=null;resolve(false);},6000);
          image.onload=()=>{clearTimeout(timer);resolve(true);};
          image.onerror=()=>{clearTimeout(timer);resolve(false);};
          image.src=u.href;
        });
        if(!ok)continue;
        const li=document.createElement('li'),a=document.createElement('a'),caption=document.createElement('span'),category=document.createElement('span');
        a.href=path;a.setAttribute('aria-label',title+' の記事を読む');
        caption.className='random-card-text';category.className='random-category';category.textContent=categories[path.split('/')[1]];
        caption.append(category,document.createTextNode(title));
        a.append(image,caption);li.append(a);return {path,li};
      }
    }catch{}
    return null;
  }
  async function refresh(){
    button.disabled=true;status.hidden=false;status.textContent='記事の画像を読み込み中…';
    try{
      const all=await getCatalog();
      const known=all.filter(p=>imageArticles.has(p)), other=all.filter(p=>!imageArticles.has(p));
      const candidates=[...shuffle(other.filter(p=>!previous.has(p))).slice(0,2),...shuffle(known.filter(p=>!previous.has(p))),...shuffle(known.filter(p=>previous.has(p))),...shuffle(other).slice(0,6)];
      const unique=[...new Set(candidates)];
      const cards=[];
      for(let i=0;i<Math.min(unique.length,24)&&cards.length<4;i+=4){
        const batch=await Promise.all(unique.slice(i,i+4).map(getCard));
        const found=batch.filter(Boolean);found.forEach(card=>imageArticles.add(card.path));cards.push(...found.slice(0,4-cards.length));
      }
      if(!cards.length)throw Error('no images');
      list.replaceChildren(...cards.map(x=>x.li));
      previous=new Set(cards.map(x=>x.path));
      status.hidden=true;
    }catch{status.textContent='画像を読み込めませんでした。もう一度お試しください。';}
    finally{button.disabled=false;}
  }
  button.addEventListener('click',refresh);
  refresh();
})();
