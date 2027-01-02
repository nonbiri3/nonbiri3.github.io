'use strict';
(() => {
  if (window.__nonbiri3ArticleThumbs) return;
  window.__nonbiri3ArticleThumbs = true;
  const selector = '.series-picks a, .popular-list a, .other-grid a, #search-results-list a, .article-list a, .article-nav a';
  const pathPattern = /^\/(?:((?:dq[1234]|romasaga[12])\/[a-z0-9-]+\/)|(?:ibo|english|english-fiction)\.html)$/;
  // Article-specific choices based on the actual screenshots, captions and article topics.
  const preferred = {
  "/dq1/cursed-belt/": "/assets/article-images/dq1/cursed-belt/144c72504e3be1ca49602e66a0f1bb284cb3ed0f6e2106f09521fc786e49c027.webp",
  "/dq1/dragon-scale/": "/assets/article-images/dq1/dragon-scale/b09c589f6818cf24d6cf832d22a69024d5950a7f2fc172ad9174bbdf88c5aa32.webp",
  "/dq1/holy-shrine/": "/assets/article-images/dq1/holy-shrine/4fc247c1ea5dc8c130a5f02bd0be13852381cc7685febb4f03622493d1ffa42d.webp",
  "/dq1/ladatome-castle/": "/assets/article-images/dq1/ladatome-castle/2f7de53376901faae77ca3cbf01c38643dfabeba1353dec822dc387e6620c5a7.webp",
  "/dq1/ladatome-town/": "/assets/article-images/dq1/ladatome-town/eeccecde7948caab502de0c04287131c001cb6921c4542033001016144e2f220.webp",
  "/dq1/princess-lora-inn/": "/assets/article-images/dq1/princess-lora-inn/8dcbb0587442fbb4512cae164f6cb691ae2cd0f4207a1e63b761e5447a7e718d.webp",
  "/dq1/rainbow-drop/": "/assets/article-images/dq1/rainbow-drop/4126dd52d31a354ee1344d81cf3cc69d0e4b690e0cf85b09c11ec5134f8104ea.webp",
  "/dq1/rimuldar/": "/assets/article-images/dq1/rimuldar/cd95368086d03feae0078023bedc133c9dc36b1d2e2a3eb8603085f6484df501.webp",
  "/dq1/sunstone/": "/assets/article-images/dq1/sunstone/989c73252064fba8bdcb4c7996e36bab8d0ce13375b35aaed61bab680810dc35.webp",
  "/dq1/warriors-ring/": "/assets/article-images/dq1/warriors-ring/9a33e252a81e124460bd2aed812968e72ec0b249d1f7ddde05d4d417395f4a16.webp",
  "/dq2/belanul/": "/assets/article-images/dq2/belanul/3daaaa62499ecad8fe0052d8c79a8c81d8b4f042cf956c2dee0c1bb296ee5b72.webp",
  "/dq2/dragon-horns/": "/assets/article-images/dq2/dragon-horns/38451f5bf21e57a907371ff9754de7e6e129872fe6197a1306316150673060d9.webp",
  "/dq2/full-moon-tower/": "/assets/article-images/dq2/full-moon-tower/ffe80f76f90a0f90f9497e09324ea6caba7dbee50d7613d257b4b79799733e32.webp",
  "/dq2/tepa/": "/assets/article-images/dq2/tepa/6f43bf39709ca8064827e53fa2aab1549fba04bcb2c4c3beca86799df0fd52d6.webp",
  "/dq3/baramos-castle/": "/assets/article-images/dq3/baramos-castle/68c1df39870e674f6139dda06ff85571f4e7654031403ad0a7840b9192cffb28.webp",
  "/dq3/rubiss-tower/": "/assets/article-images/dq3/rubiss-tower/04e68bd604758ba50cc232218c3947d7a898f3334fe5fc240bec78a9ecb7426e.webp",
  "/romasaga1/kakram-desert-underground/": "/assets/article-images/romasaga1/kakram-desert-underground/5e857735c2c0ca1daf2b935a7d517595666fc39d0037b93a56e5a3c7cbeaac17.webp",
  "/romasaga2/watchman-den/": "/assets/article-images/romasaga2/watchman-den/a6cba72032e364fd54bd3b44a17cae7dd921dc02385869079ac8cd77e4922e2b.webp",
  "/ibo.html": "/images/2.png"
};
  const requests = new Map();
  const queue = [];
  let active = 0;
  function enqueue(fn) {
    return new Promise(resolve => {
      queue.push(async () => { try { resolve(await fn()); } catch { resolve([]); } });
      pump();
    });
  }
  function pump() {
    while (active < 5 && queue.length) {
      active++;
      queue.shift()().finally(() => { active--; pump(); });
    }
  }
  function pathOf(link) {
    try {
      const u = new URL(link.href, location.href);
      const path = u.pathname.replace(/\/index\.html$/, '/');
      return u.origin === location.origin && !u.hash && pathPattern.test(path) ? path : null;
    } catch { return null; }
  }
  async function readImages(path) {
    const response = await fetch(path, {signal: AbortSignal.timeout(10000)});
    if (!response.ok) return [];
    // Template content is inert: no scripts, analytics or article pageviews are triggered.
    const template = document.createElement('template');
    template.innerHTML = await response.text();
    const article = template.content.querySelector('main article');
    if (!article) return [];
    const title = (article.querySelector('h1')?.textContent || '').normalize('NFKC');
    const images = [];
    const seen = new Set();
    for (const [index, image] of [...article.querySelectorAll('img')].entries()) {
      const src = image.getAttribute('src') || image.getAttribute('data-src');
      if (!src || image.closest('.amazon-ad, .advertisement, .ad, [aria-label*="広告"]')) continue;
      let u;
      try { u = new URL(src, new URL(path, location.origin)); } catch { continue; }
      if (u.origin !== location.origin || !/\.(webp|png|jpe?g|gif|avif)$/i.test(u.pathname) || seen.has(u.href)) continue;
      const alt = (image.getAttribute('alt') || '').trim();
      const width = Number(image.getAttribute('width')), height = Number(image.getAttribute('height'));
      if (/ロゴ|アイコン|バナー|広告|アバター|logo|icon|banner|avatar/i.test(alt)) continue;
      if (width && height && (width < 120 || height < 80 || width/height > 3.2 || width/height < 0.4)) continue;
      // A non-graphic illustration is appropriate for the medical experience article.
      if (path === '/ibo.html' && !/イラスト|図解/.test(alt)) continue;
      let score = Math.max(0, 12 - index);
      if (alt && !/^(スクリーンショット|画像|写真)$/i.test(alt)) score += 12;
      const normalized = alt.normalize('NFKC');
      const tokens = title.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]{3,}|[A-Za-z0-9]{3,}/gu) || [];
      for (const token of tokens) if (normalized.includes(token)) score += 8;
      if (width >= 320 && height >= 180) score += 5;
      if (width && height && width/height >= 1.05 && width/height <= 2) score += 4;
      if (preferred[path] === u.pathname) score += 1000;
      seen.add(u.href); images.push({src:u.href,score,index});
    }
    return images.sort((a,b) => b.score-a.score || a.index-b.index).map(x=>x.src);
  }
  function imagesFor(path) {
    if (!requests.has(path)) requests.set(path, enqueue(() => readImages(path)));
    return requests.get(path);
  }
  function loadImage(box, sources, i=0) {
    if (!box.isConnected || i >= sources.length) return;
    const img = document.createElement('img');
    img.alt = ''; img.decoding = 'async'; img.loading = 'lazy';
    img.onload = () => { if (box.isConnected) box.classList.add('has-image'); };
    img.onerror = () => { img.remove(); box.classList.remove('has-image'); loadImage(box,sources,i+1); };
    box.append(img); img.src = sources[i];
  }
  function resolveBox(box) {
    const path=box.dataset.articlePath;
    // Selected images are already known: avoid waiting for an article HTML fetch.
    if (preferred[path]) {
      const img=document.createElement('img');
      img.alt='';img.decoding='async';img.loading='lazy';
      img.onload=()=>{if(box.isConnected)box.classList.add('has-image');};
      img.onerror=()=>{img.remove();imagesFor(path).then(sources=>loadImage(box,sources.filter(src=>new URL(src).pathname!==preferred[path])));};
      box.append(img);img.src=preferred[path];
    } else imagesFor(path).then(sources=>loadImage(box,sources));
  }
  const visible = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      visible.unobserve(entry.target); resolveBox(entry.target);
    }
  }, {rootMargin:'240px 0px'}) : null;
  function wrapCopy(link, nodes) {
    const copy = document.createElement('span');
    copy.className = 'article-thumb-copy';
    copy.append(...nodes); return copy;
  }
  function decorate(link) {
    if (link.classList.contains('article-thumb-link')) return;
    const path = pathOf(link);
    if (!path) return;
    link.classList.add('article-thumb-link');
    const box = document.createElement('span');
    box.className='article-thumb'; box.dataset.articlePath=path;
    box.setAttribute('aria-hidden','true');
    if (link.closest('.popular-list')) {
      const rank = link.querySelector('.popular-rank');
      if (rank) rank.after(box); else link.prepend(box);
    } else if (link.closest('.other-grid')) {
      const icon = link.querySelector('.other-icon');
      if (icon) icon.replaceWith(box); else link.prepend(box);
    } else if (link.closest('.series-picks')) {
      const arrow = link.querySelector('span[aria-hidden="true"]');
      const copy = wrapCopy(link,[...link.childNodes].filter(n=>n!==arrow));
      link.prepend(box,copy);
    } else {
      const copy = wrapCopy(link,[...link.childNodes]);
      link.append(box,copy);
    }
    if (visible) visible.observe(box); else resolveBox(box);
  }
  function scan() { document.querySelectorAll(selector).forEach(decorate); }
  scan();
  // Homepage search and ranking rows are replaced asynchronously.
  for (const list of document.querySelectorAll('.popular-list, #search-results-list')) {
    new MutationObserver(records => {
      if (records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1 && (n.matches?.('li,a') || n.querySelector?.('li,a'))))) scan();
    }).observe(list,{childList:true,subtree:true});
  }
})();
