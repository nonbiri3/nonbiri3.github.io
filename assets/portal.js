'use strict';
(() => {
 const form=document.getElementById('portal-search'),input=document.getElementById('portal-query'),panel=document.getElementById('search-results'),status=document.getElementById('search-status'),list=document.getElementById('search-results-list'),more=document.getElementById('more-results'),clear=document.getElementById('clear-search');
 if(!form||!input||!panel)return;
 const groups={dq1:'ドラクエ1',dq2:'ドラクエ2',dq3:'ドラクエ3',dq4:'ドラクエ4',romasaga1:'ロマサガ1',romasaga2:'ロマサガ2'};
 const safe=/^\/(?:((?:dq[1234]|romasaga[12])\/[a-z0-9-]+\/)|(?:ibo|english|english-fiction|health)\.html)$/;
 const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[\u30a1-\u30f6]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
 let promise=null, revision=0, timer=null, results=[],limit=12;
 function load(){
   if(promise)return promise;
   promise=(async()=>{
     const entries=[];let failures=0;
     for(const a of document.querySelectorAll('.other-grid a')){const u=new URL(a.href,location.origin);const title=a.querySelector('strong')?.textContent.trim();if(u.origin===location.origin&&safe.test(u.pathname)&&title)entries.push({path:u.pathname,title,category:'その他'});}
     await Promise.all(Object.entries(groups).map(async([slug,category])=>{try{
       const r=await fetch('/'+slug+'/index.html');if(!r.ok)throw Error('not available');
       const d=new DOMParser().parseFromString(await r.text(),'text/html');
       for(const a of d.querySelectorAll('.article-list a')){const u=new URL(a.getAttribute('href'),location.origin);const title=a.querySelector('strong')?.textContent.trim();if(u.origin!==location.origin||!safe.test(u.pathname)||!title)continue;entries.push({path:u.pathname,title,category});}
     }catch{failures++;}}));
     return {entries:[...new Map(entries.map(e=>[e.path,e])).values()],failures};
   })();
   return promise;
 }
 function render(){
   list.replaceChildren();for(const x of results.slice(0,limit)){const li=document.createElement('li'),a=document.createElement('a'),title=document.createElement('span'),category=document.createElement('span');a.href=x.path;title.textContent=x.title;category.className='search-category';category.textContent=x.category;a.append(title,category);li.append(a);list.append(li);}
   more.hidden=results.length<=limit;
 }
 async function search(){
   const q=input.value.trim(),version=++revision;limit=12;
   if(!q){panel.hidden=true;return;}
   panel.hidden=false;status.textContent='記事を検索しています…';list.replaceChildren();more.hidden=true;
   const {entries,failures}=await load();if(version!==revision)return;
   const terms=normalize(q).split(/\s+/).filter(Boolean);
   results=entries.filter(x=>{const value=normalize(x.title+' '+x.category);return terms.every(t=>value.includes(t));}).sort((a,b)=>{const qn=normalize(q),at=normalize(a.title),bt=normalize(b.title);return Number(bt.startsWith(qn))-Number(at.startsWith(qn))||a.title.localeCompare(b.title,'ja');});
   status.textContent=(results.length?results.length+'件の記事が見つかりました。':'該当する記事が見つかりません。')+(failures?' 一部のシリーズを読み込めませんでした。':'');render();
 }
 form.addEventListener('submit',e=>{e.preventDefault();clearTimeout(timer);search();});
 input.addEventListener('input',()=>{clearTimeout(timer);++revision;timer=setTimeout(search,180);});
 input.addEventListener('focus',()=>{load();},{once:true});
 more.addEventListener('click',()=>{limit+=12;render();});
 clear.addEventListener('click',()=>{input.value='';++revision;clearTimeout(timer);panel.hidden=true;input.focus();});
})();