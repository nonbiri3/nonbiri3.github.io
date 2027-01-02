'use strict';
/* Shared public interior-page chrome. No changes to article content or admin permissions. */
(() => {
  const main = document.querySelector('main');
  const path = location.pathname;
  if (!main || path === '/' || path === '/index.html' || path === '/health.html' || path.startsWith('/editor/') || document.querySelector('.site-header')) return;
  const series = {
    dq1: ['DQ I', 'ドラクエ1'], dq2: ['DQ II', 'ドラクエ2'], dq3: ['DQ III', 'ドラクエ3'], dq4: ['DQ IV', 'ドラクエ4'],
    romasaga1: ['RS I', 'ロマサガ1'], romasaga2: ['RS II', 'ロマサガ2']
  };
  const key = path.split('/')[1];
  const category = Object.hasOwn(series, key) ? key : (
    path === '/ibo.html' ? 'ibo' : path === '/english-fiction.html' ? 'fiction' : 'english'
  );
  const article = main.querySelector(':scope > article');
  const list = main.querySelector(':scope > .article-list');
  if (!article && !list) return;
  document.body.dataset.series = category;
  if (!main.id) main.id = 'main';
  main.insertAdjacentHTML('beforebegin', "<a class=\"skip-link\" href=\"#main\">本文に移動</a>\n<header class=\"site-header\">\n  <div class=\"header-inner\">\n    <a href=\"/\" class=\"brand\"><span class=\"brand-icon\" aria-hidden=\"true\">✦</span><span class=\"brand-name\">のんびり<span>3</span></span></a>\n    <p class=\"header-description\">レトロゲーム攻略・プレイ記録と日々の体験記</p>\n    <a class=\"channel-link\" href=\"https://www.youtube.com/@%E3%81%AE%E3%82%93%E3%81%B3%E3%82%8A%E3%83%96%E3%83%AD%E3%82%B0\" rel=\"noopener\"><span aria-hidden=\"true\">▶</span> YouTube</a>\n  </div>\n  <nav class=\"nav-wrap\" aria-label=\"ゲームシリーズ\"><div class=\"nav-inner\">\n    <a href=\"/\" class=\"home-nav\">ホーム</a><a href=\"/dq1/\">ドラクエ1</a><a href=\"/dq2/\">ドラクエ2</a><a href=\"/dq3/\">ドラクエ3</a><a href=\"/dq4/\">ドラクエ4</a><a href=\"/romasaga1/\">ロマサガ1</a><a href=\"/romasaga2/\">ロマサガ2</a><a href=\"/#popular-title\">人気記事</a><a href=\"/#other\">その他の記事</a>\n  </div></nav>\n</header>");
  main.insertAdjacentHTML('afterend', "<footer class=\"site-footer\"><div><a href=\"/\" class=\"footer-brand\">のんびり3</a><span>レトロゲーム攻略・プレイ記録</span><a href=\"#main\">ページ上部へ ↑</a></div></footer>");
  const nav = document.querySelector('.site-header .nav-inner');
  if (nav) {
    const activeHref = Object.hasOwn(series, key) ? '/' + key + '/' : '/#other';
    const active = [...nav.querySelectorAll('a')].find(a => a.getAttribute('href') === activeHref);
    if (active && (article || Object.hasOwn(series, key))) {
      active.dataset.active = '';
      active.setAttribute('aria-current', !article && path.replace(/index\.html$/, '') === activeHref ? 'page' : 'location');
    }
  }
  if (list) {
    main.classList.add('series-index');
    const heading = main.querySelector(':scope > h1');
    const count = main.querySelector(':scope > .meta');
    if (heading && count && Object.hasOwn(series, key)) {
      const hero = document.createElement('section');
      hero.className = 'series-title';
      const emblem = document.createElement('span');
      emblem.className = 'series-emblem';
      emblem.setAttribute('aria-hidden', 'true');
      emblem.textContent = series[key][0];
      const title = document.createElement('div');
      heading.before(hero);
      title.append(heading, count);
      hero.append(emblem, title);
    }
  }
  if (article && !article.querySelector(':scope > header')) {
    const h1 = article.querySelector(':scope > h1');
    if (h1) {
      const hero = document.createElement('header');
      const eyebrow = article.querySelector(':scope > .category');
      h1.before(hero);
      if (eyebrow) hero.append(eyebrow);
      hero.append(h1);
    }
  }
})();

(() => {
  if (window.top !== window.self) return;
  const KEY = 'nonbiri3-admin-mode-v1';
  function readMode() {
    try { return {available:true, enabled:localStorage.getItem(KEY)==='1'}; }
    catch { return {available:false, enabled:false}; }
  }

  // A display preference only. It does not grant GitHub permissions.
  const control = document.getElementById('adminMode');
  if (control && /^\/editor\/(?:index\.html)?$/.test(location.pathname)) {
    const status = document.getElementById('adminModeStatus');
    function refreshControl() {
      const mode = readMode();
      control.disabled = !mode.available;
      control.checked = mode.enabled;
      status.textContent = !mode.available
        ? 'このブラウザでは管理モードを利用できません。'
        : mode.enabled
          ? 'オン：このブラウザのページ下部に編集リンクを表示します。'
          : 'オフ：公開ページに編集リンクを表示しません。';
    }
    control.addEventListener('change', () => {
      try {
        if (control.checked) localStorage.setItem(KEY, '1');
        else localStorage.removeItem(KEY);
        refreshControl();
      } catch {
        refreshControl();
        control.disabled = true;
        status.textContent = '管理モードの設定を保存できませんでした。';
      }
    });
    window.addEventListener('storage', e => { if (e.key===KEY || e.key===null) refreshControl(); });
    window.addEventListener('pageshow', refreshControl);
    refreshControl();
    return;
  }

  const main = document.querySelector('main');
  let pagePath;
  try {pagePath=decodeURIComponent(location.pathname).slice(1);}catch{return;}
  if(!pagePath || pagePath.endsWith('/'))pagePath+='index.html';
  if(document.title.startsWith('ページが見つかりません'))pagePath='404.html';
  if(!main || !/^(?!(?:editor|assets)\/)(?:[\p{L}\p{N}\p{M}_-]+\/)*[\p{L}\p{N}\p{M}_-]+\.html$/u.test(pagePath))return;
  const game=/^(?:dq[1234]|romasaga[12])\/[a-z0-9-]+\/index\.html$/.test(pagePath);
  const rich=game||/^(?:ibo|health|english-fiction-[a-z0-9-]+)\.html$/.test(pagePath);
  if((game||pagePath==='ibo.html')&&main.querySelector('article')){
    if(!document.querySelector('script[src*="/assets/realtime-ranking.js"]')){const ranking=document.createElement('script');ranking.src='/assets/realtime-ranking.js?v=1';ranking.async=true;document.head.append(ranking);}
    if(!document.querySelector('script[src*="/assets/amazon-ads.js"]')){const adScript=document.createElement('script');adScript.type='module';adScript.src='/assets/amazon-ads.js?v=2';document.head.append(adScript);}
  }
  let row = null;
  function refreshLink() {
    if (!readMode().enabled) {
      if (row) { row.remove(); row=null; }
      return;
    }
    if (row) return;
    row = document.createElement('p');
    row.className = 'small admin-edit-link';
    const link = document.createElement('a');
    link.href = rich?'/editor/?article='+encodeURIComponent(pagePath):'/editor/pages.html?page='+encodeURIComponent(pagePath);
    link.textContent = rich?'記事を編集':'ページを編集';
    row.append(link);
    main.append(row);
  }
  window.addEventListener('storage', e => { if (e.key===KEY || e.key===null) refreshLink(); });
  window.addEventListener('pageshow', refreshLink);
  refreshLink();
})();

/* Thumbnails on article navigation and category lists. */
(() => {
  if (!document.querySelector('main .article-nav a, main .article-list a') || document.querySelector('script[src*="/assets/article-thumbnails.js"]')) return;
  const css=document.createElement('link'); css.rel='stylesheet';css.href='/assets/article-thumbnails.css?v=1';document.head.append(css);
  const script=document.createElement('script');script.src='/assets/article-thumbnails.js?v=2';script.defer=true;document.head.append(script);
})();
