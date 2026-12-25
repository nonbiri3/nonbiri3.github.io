'use strict';
(() => {
  const list=document.getElementById('random-images'), status=document.getElementById('random-status'), button=document.getElementById('random-refresh'), pause=document.getElementById('random-pause');
  if(!list||!status||!button||!pause)return;
  const categories={dq1:'ドラクエ1',dq2:'ドラクエ2',dq3:'ドラクエ3',romasaga1:'ロマサガ1',romasaga2:'ロマサガ2'};
  const articlePath=/^\/(?:dq[123]|romasaga[12])\/[a-z0-9-]+\/$/;
  const imagePath=/^\/(?:assets\/article-images\/|images\/).+\.(?:webp|png|jpe?g|gif|avif)$/i;
  // Snapshot of image-bearing articles: render immediately without waiting for any article HTML.
  const initial=[{"path":"/dq1/cursed-belt/","title":"のろいのベルト 効果","images":[{"src":"/assets/article-images/dq1/cursed-belt/144c72504e3be1ca49602e66a0f1bb284cb3ed0f6e2106f09521fc786e49c027.webp","alt":"のろいのベルトを装備して呪われた場面（動画0:19）"},{"src":"/assets/article-images/dq1/cursed-belt/0ec87e75e47b12114deece3c5ae15ea231626619c88cad894805addcb5eefdfa.webp","alt":"のろいのベルトの動画でHPが0になった場面"},{"src":"/assets/article-images/dq1/cursed-belt/f94d932e0e88a1cd559258909779059c4dcd310d1a7eede423a41fddc64ac153.webp","alt":"ラダトームで呪いを解いてもらう場面（動画2:20）"}]},{"path":"/dq1/dragon-scale/","title":"「りゅうのうろこ」の効果とは？","images":[{"src":"/assets/article-images/dq1/dragon-scale/b09c589f6818cf24d6cf832d22a69024d5950a7f2fc172ad9174bbdf88c5aa32.webp","alt":"りゅうのうろこ使用後：守備力12（動画0:38）"},{"src":"/assets/article-images/dq1/dragon-scale/605280e9604f910768acd323713d25c3d1caaf65341db551c93adccb1d2e4c6a.webp","alt":"りゅうのうろこ使用前：守備力10（動画0:08）"},{"src":"/assets/article-images/dq1/dragon-scale/04fcded70978cebb66a02965149f465b44a4af3bf425dab2dd6ace31c88db99c.webp","alt":"りゅうのうろこを売った後、所持金が30ゴールドになった場面"}]},{"path":"/dq1/holy-shrine/","title":"せいなるほこら（リムルダールから南）","images":[{"src":"/assets/article-images/dq1/holy-shrine/4fc247c1ea5dc8c130a5f02bd0be13852381cc7685febb4f03622493d1ffa42d.webp","alt":"せいなるほこらの入り口付近"},{"src":"/assets/article-images/dq1/holy-shrine/d376318ac99f9546680f68bb45b8c9b896178ac8f4a684c9ae40bb8aae3b67d9.webp","alt":"スクリーンショット"},{"src":"/assets/article-images/dq1/holy-shrine/546175d459b4e04146817bed55cc600f124ebc619d7586f0742379f507853d03.webp","alt":"せいなるほこらの内部にいる老人"}]},{"path":"/dq1/ladatome-castle/","title":"ドラクエⅠ始めます！ラダトーム城","images":[{"src":"/assets/article-images/dq1/ladatome-castle/2f7de53376901faae77ca3cbf01c38643dfabeba1353dec822dc387e6620c5a7.webp","alt":"スクリーンショット"},{"src":"/assets/article-images/dq1/ladatome-castle/449887107e9c6e550caa7db3ac2b60dce95c9885a4f299e6854afb5c3d23921d.webp","alt":"スクリーンショット"},{"src":"/assets/article-images/dq1/ladatome-castle/738672a7bb83a6a54eab5917dedd660ee8fd8c766cf789351120877dc3ee0ad6.webp","alt":"スクリーンショット"}]},{"path":"/dq1/ladatome-town/","title":"ラダトームの町でお買い物","images":[{"src":"/assets/article-images/dq1/ladatome-town/eeccecde7948caab502de0c04287131c001cb6921c4542033001016144e2f220.webp","alt":"スクリーンショット"},{"src":"/assets/article-images/dq1/ladatome-town/a46416cbb6239d86aaa88939a73d891adfeee9ab0bb57e892bcbe8f46c122e01.webp","alt":"スクリーンショット"},{"src":"/assets/article-images/dq1/ladatome-town/77f1b127d5204a5b8689833bd564c9c68346ee8b89cdb6a025a5c69d67db7d56.webp","alt":"スクリーンショット"}]},{"path":"/dq1/princess-lora-inn/","title":"ローラ姫を抱えた状態で宿屋に泊まると","images":[{"src":"/assets/article-images/dq1/princess-lora-inn/8dcbb0587442fbb4512cae164f6cb691ae2cd0f4207a1e63b761e5447a7e718d.webp","alt":"ローラ姫を抱えたまま宿屋の前にいる場面"},{"src":"/assets/article-images/dq1/princess-lora-inn/62bb6b8e8649d90d382cea20c124a0b3990fbd7b5beab5ddf56ae5f25ab9a889.webp","alt":"ローラ姫を抱えた状態で移動する場面"},{"src":"/assets/article-images/dq1/princess-lora-inn/28b8f46daa5e53ca230a6e606cb59b1bf928308f0f90e0c56591a681c156f375.webp","alt":"宿屋で翌朝の会話が表示された場面（動画0:48）"}]},{"path":"/dq1/rainbow-drop/","title":"にじのしずくで魔王の島まで橋をかける","images":[{"src":"/assets/article-images/dq1/rainbow-drop/4126dd52d31a354ee1344d81cf3cc69d0e4b690e0cf85b09c11ec5134f8104ea.webp","alt":"魔王の島まで橋がかかった場面"},{"src":"/assets/article-images/dq1/rainbow-drop/06e8711e145bcdf28c3f92bdc17ea7836a772fbb528f4ba0a469a3b411990c32.webp","alt":"せいなるほこらで老人に会う場面"},{"src":"/assets/article-images/dq1/rainbow-drop/8d97b506708c777bfc007130951f63ca0adbe5e57172941529a5f8dae86c5184.webp","alt":"にじのしずくを使い、海の色が変わる場面"}]},{"path":"/dq1/rimuldar/","title":"洞窟を抜けてリムルダールへ","images":[{"src":"/assets/article-images/dq1/rimuldar/cd95368086d03feae0078023bedc133c9dc36b1d2e2a3eb8603085f6484df501.webp","alt":"スクリーンショット"},{"src":"/assets/article-images/dq1/rimuldar/827583bc2bd779bd996fab8bbdd408d13789158c7da31c77ae2e12e0ecc5052e.webp","alt":"スクリーンショット"},{"src":"/assets/article-images/dq1/rimuldar/c6fbfae45d72994f78f08ad57adedfd0fbe6ae8c098c91d559f110eb6366fd00.webp","alt":"スクリーンショット"}]},{"path":"/dq1/sunstone/","title":"たいようのいし ラダトーム城の地下室","images":[{"src":"/assets/article-images/dq1/sunstone/989c73252064fba8bdcb4c7996e36bab8d0ce13375b35aaed61bab680810dc35.webp","alt":"まほうのかぎで城内を探索する場面"},{"src":"/assets/article-images/dq1/sunstone/99c3b91fd8c9eb6ea07b1c3bdb1cf3879b0904ae1f77e7dfc79ae0640c74e30e.webp","alt":"ラダトーム城の入り口付近"},{"src":"/assets/article-images/dq1/sunstone/6dab62ebec3c9f24e1b308397bc41f14d332980c68bc875a2363545c676043c0.webp","alt":"ラダトーム城内のダメージ床付近"}]},{"path":"/dq1/warriors-ring/","title":"せんしのゆびわ","images":[{"src":"/assets/article-images/dq1/warriors-ring/9a33e252a81e124460bd2aed812968e72ec0b249d1f7ddde05d4d417395f4a16.webp","alt":"スクリーンショット"},{"src":"/assets/article-images/dq1/warriors-ring/d1ffe40533203b8f1ee0f1ea3a27cd7009f4d66057e64fdf798e61d2fb94b803.webp","alt":"スクリーンショット"},{"src":"/assets/article-images/dq1/warriors-ring/7b5df3f183b70bcbdea37934ef16801b42c17b72d0e1a6261c74b984bc393f43.webp","alt":"リムルダールを目指してフィールドを移動する場面"}]},{"path":"/dq2/belanul/","title":"水の都ベラヌール","images":[{"src":"/assets/article-images/dq2/belanul/3daaaa62499ecad8fe0052d8c79a8c81d8b4f042cf956c2dee0c1bb296ee5b72.webp","alt":"水路と建物が並ぶベラヌールの町"},{"src":"/assets/article-images/dq2/belanul/026b4851dd45ad9b6112bab3dc31a50c7f9eb0490b0e9dd4f75faab400d7bd8e.webp","alt":"ベラヌールへ向かう道中のフィールド"},{"src":"/assets/article-images/dq2/belanul/3da5aa983f32ccdec72cc283f040bfc6f3e128c625a1ab017d485d904546408b.webp","alt":"スクリーンショット"}]},{"path":"/dq2/dragon-horns/","title":"ドラゴンの角～港町ルプガナへ","images":[{"src":"/assets/article-images/dq2/dragon-horns/38451f5bf21e57a907371ff9754de7e6e129872fe6197a1306316150673060d9.webp","alt":"スクリーンショット"}]},{"path":"/dq2/full-moon-tower/","title":"満月の塔で「つきのかけら」GET！","images":[{"src":"/assets/article-images/dq2/full-moon-tower/ffe80f76f90a0f90f9497e09324ea6caba7dbee50d7613d257b4b79799733e32.webp","alt":"満月の塔の入り口付近"},{"src":"/assets/article-images/dq2/full-moon-tower/afa07068ed5b7c0b8813ae2c5a6b0c64537adc58ab65fde191268ffb68bfe335.webp","alt":"スクリーンショット"},{"src":"/assets/article-images/dq2/full-moon-tower/a8c7a3fee530d8e49ef49ae0047d46af23e1ac6b63851f7433962eae1ccd94b7.webp","alt":"満月の塔の上層の階段付近"}]},{"path":"/dq2/tepa/","title":"テパの村","images":[{"src":"/assets/article-images/dq2/tepa/6f43bf39709ca8064827e53fa2aab1549fba04bcb2c4c3beca86799df0fd52d6.webp","alt":"テパの村の町並み"},{"src":"/assets/article-images/dq2/tepa/727def12cece29d15239e6c570ba003f4d4f8e5bd7020a2dca2274911df9f1db.webp","alt":"スクリーンショット"},{"src":"/assets/article-images/dq2/tepa/7b9a4ed938877fb4a68bb686652b98aece24d98cd0713e1068e6ae79652b3d44.webp","alt":"水に囲まれた水門付近で船を移動する場面"}]},{"path":"/dq3/baramos-castle/","title":"いざバラモス城！","images":[{"src":"/assets/article-images/dq3/baramos-castle/68c1df39870e674f6139dda06ff85571f4e7654031403ad0a7840b9192cffb28.webp","alt":"バラモス戦で呪文を選ぶ場面"},{"src":"/assets/article-images/dq3/baramos-castle/bf7dd71fb9f0966be8d4a25be803804118072d0694b3c210cd8912c15687c401.webp","alt":"バラモス戦でHPが減っていくパーティの状態"},{"src":"/assets/article-images/dq3/baramos-castle/61faebb3428af696c46ccce9cbab4ec51b8084bffedf948403d905c590818189.webp","alt":"バラモスのメラゾーマでダメージを受ける場面"}]},{"path":"/dq3/rubiss-tower/","title":"ルビスの塔で「せいなるまもり」GET！","images":[{"src":"/assets/article-images/dq3/rubiss-tower/04e68bd604758ba50cc232218c3947d7a898f3334fe5fc240bec78a9ecb7426e.webp","alt":"スクリーンショット"}]},{"path":"/romasaga1/kakram-desert-underground/","title":"カクラム砂漠から地下に入る方法","images":[{"src":"/assets/article-images/romasaga1/kakram-desert-underground/5e857735c2c0ca1daf2b935a7d517595666fc39d0037b93a56e5a3c7cbeaac17.webp","alt":"カクラム砂漠で木が並ぶ場所"}]},{"path":"/romasaga2/watchman-den/","title":"ウォッチマンの巣","images":[{"src":"/assets/article-images/romasaga2/watchman-den/a6cba72032e364fd54bd3b44a17cae7dd921dc02385869079ac8cd77e4922e2b.webp","alt":"ウォッチマンとゲットーとの戦闘"},{"src":"/assets/article-images/romasaga2/watchman-den/52231866fea26c21bbb5d9570491b39da8dbd5a5a4fad6087a171991a9cad6b6.webp","alt":"ウォッチマンの巣の暗い洞窟内を探索する場面"},{"src":"/assets/article-images/romasaga2/watchman-den/2f1c08951dd908b4bbcd7457d66c481963d0bdfc7d0c21ea9008910bf21fc0b8.webp","alt":"クジンシーと倒れたヴィクトールの場面"}]}];
  const pool=new Map(initial.map(x=>[x.path,x]));
  const shuffle=values=>{const a=[...values];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  const key='nonbiri3-random-discovery-v3';
  try { const cached=JSON.parse(sessionStorage.getItem(key)||'[]'); for(const x of cached){if(x&&articlePath.test(x.path)&&typeof x.title==='string'&&Array.isArray(x.images)&&x.images.length&&x.images.every(y=>y&&typeof y.src==='string'&&imagePath.test(y.src)))pool.set(x.path,x);} }catch{}
  const secondsPerCard=3;
  let paused=false, rendered=0, livePaths=new Set();
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  function makeCard(entry,copy=false,index=0){
    const li=document.createElement('li'),a=document.createElement('a'),img=document.createElement('img'),caption=document.createElement('span'),category=document.createElement('span');
    a.href=entry.path;a.setAttribute('aria-label',entry.title+' の記事を読む');
    if(copy){li.setAttribute('aria-hidden','true');a.tabIndex=-1;}
    img.alt='';img.decoding='async';img.loading=index<7?'eager':'lazy';
    const rest=entry.images.filter(x=>x.src!==entry.image.src);
    let sources=[entry.image,...rest], next=0;
    function loadNext(){
      if(next>=sources.length){img.removeAttribute('src');img.classList.add('random-missing');return;}
      img.src=sources[next++].src;
    }
    img.addEventListener('error',loadNext);
    loadNext();
    caption.className='random-card-text';category.className='random-category';category.textContent=categories[entry.path.split('/')[1]];
    caption.append(category,document.createTextNode(entry.title));
    a.append(img,caption);li.append(a);return li;
  }
  function render(){
    const entries=shuffle([...pool.values()]).map(x=>({...x,image:shuffle(x.images)[0]}));
    if(entries.length<4)return;
    const cards=entries.map((x,i)=>makeCard(x,false,i));
    const copies=entries.map((x,i)=>makeCard(x,true,i+entries.length));
    list.style.setProperty('--card-count',String(entries.length));
    list.style.setProperty('--scroll-duration',entries.length*secondsPerCard+'s');
    list.replaceChildren(...cards,...copies);
    rendered=entries.length;livePaths=new Set(entries.map(x=>x.path));
    status.hidden=true;
  }
  function syncPause(){
    list.classList.toggle('is-paused',paused);
    pause.textContent=paused?'再生 ▶':'一時停止 Ⅱ';
    pause.setAttribute('aria-pressed',String(paused));
    pause.hidden=motion.matches;
  }
  function next(){
    // Jump several cards without stopping the ongoing animation.
    if(pool.size!==rendered||[...pool.keys()].some(path=>!livePaths.has(path))){render();return;}
    const animation=list.getAnimations().find(x=>x.animationName==='random-image-scroll');
    if(animation&&typeof animation.currentTime==='number'&&!motion.matches){
      animation.currentTime+=secondsPerCard*1000*(innerWidth<=780?2:4);return;
    }
    // With reduced motion, the manual button still provides new random choices.
    render();
  }
  button.addEventListener('click',next);
  pause.addEventListener('click',()=>{paused=!paused;syncPause();});
  motion.addEventListener?.('change',syncPause);
  render();syncPause();
  // Discover newly illustrated articles in the background; never block the moving carousel.
  async function findArticle(path){
    try{
      const r=await fetch(path,{signal:AbortSignal.timeout(5000)});if(!r.ok)return;
      const t=document.createElement('template');t.innerHTML=await r.text();
      const article=t.content.querySelector('article'),title=article?.querySelector('h1')?.textContent.trim();
      if(!title)return;
      const images=[...article.querySelectorAll('.content img')].map(img=>{
        try{const u=new URL(img.getAttribute('src'),location.origin+path);return u.origin===location.origin&&imagePath.test(u.pathname)?{src:u.pathname,alt:img.getAttribute('alt')||''}:null;}catch{return null;}
      }).filter(Boolean);
      if(images.length)pool.set(path,{path,title,images});
    }catch{}
  }
  async function discover(){
    try{
      const r=await fetch('/sitemap.xml',{signal:AbortSignal.timeout(5000)});if(!r.ok)return;
      const d=new DOMParser().parseFromString(await r.text(),'application/xml');
      const paths=[...new Set([...d.querySelectorAll('loc')].map(x=>{try{const u=new URL(x.textContent.trim());return u.origin===location.origin&&articlePath.test(u.pathname)?u.pathname:null;}catch{return null;}}).filter(Boolean))];
      const newPaths=shuffle(paths.filter(path=>!pool.has(path))).slice(0,4);
      await Promise.all(newPaths.map(findArticle));
      const initialPaths=new Set(initial.map(x=>x.path));
      sessionStorage.setItem(key,JSON.stringify([...pool.values()].filter(x=>!initialPaths.has(x.path))));
    }catch{}
  }
  if(typeof requestIdleCallback==='function')requestIdleCallback(()=>discover(),{timeout:3000});else setTimeout(discover,1000);
})();
