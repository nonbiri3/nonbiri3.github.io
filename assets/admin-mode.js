'use strict';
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
          ? 'オン：このブラウザの記事下部に編集リンクを表示します。'
          : 'オフ：公開記事に編集リンクを表示しません。';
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

  const match = location.pathname.match(/^\/((?:dq[123]|romasaga[12])\/[a-z0-9-]+)\/(?:index\.html)?$/);
  const main = document.querySelector('main');
  if ((!match && location.pathname!=='/ibo.html') || !main || !main.querySelector('article')) return;
  const articlePath = match ? match[1] + '/index.html' : 'ibo.html';
  const ranking = document.createElement('script');
  ranking.src = '/assets/realtime-ranking.js?v=1';
  ranking.async = true;
  document.head.append(ranking);
  // Public article advertising is independent of the private management-mode preference.
  const adScript = document.createElement('script');
  adScript.type = 'module'; adScript.src = '/assets/amazon-ads.js?v=2';
  document.head.append(adScript);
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
    link.href = '/editor/?article=' + encodeURIComponent(articlePath);
    link.textContent = '記事を編集';
    row.append(link);
    main.append(row);
  }
  window.addEventListener('storage', e => { if (e.key===KEY || e.key===null) refreshLink(); });
  window.addEventListener('pageshow', refreshLink);
  refreshLink();
})();
