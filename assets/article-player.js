'use strict';
(() => {
  document.addEventListener('click',e=>{
    if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    const a=e.target.closest('.video-scene[data-video-id][data-seconds]');
    if(!a)return;
    const id=a.dataset.videoId, seconds=Number(a.dataset.seconds);
    if(!/^[\w-]{11}$/.test(id)||!Number.isInteger(seconds)||seconds<0||seconds>86400)return;
    const frame=Array.from(document.querySelectorAll('article .youtube-player iframe')).find(f=>{try{const u=new URL(f.src);return ['www.youtube-nocookie.com','www.youtube.com'].includes(u.hostname)&&u.pathname==='/embed/'+id;}catch{return false;}});
    if(!frame)return; // The regular YouTube timestamp link remains usable.
    e.preventDefault();
    const u=new URL(frame.src);u.searchParams.set('start',String(seconds));u.searchParams.set('autoplay','1');u.searchParams.delete('end');
    frame.loading='eager';frame.src=u.href;
    frame.closest('.youtube-player').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'center'});
  });
})();
