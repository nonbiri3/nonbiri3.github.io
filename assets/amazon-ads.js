// Shared validation and public rendering. No cookies, tracking or third-party scripts.
export const CONFIG_PATH='assets/amazon-ads/config.json';
export const IMAGE_PREFIX='/assets/amazon-ads/images/';
export const DISCLOSURE='Amazonのアソシエイトとして、のんびり3は適格販売により収入を得ています。';
export const GROUPS=['games','ibo','english'];
export const MAX_ADS=50;
const SHOP_HOSTS=new Set(['amazon.co.jp','www.amazon.co.jp','m.amazon.co.jp','amazon.com','www.amazon.com','amzn.to','amzn.asia','link.amazon']);
const IMAGE_HOSTS=new Set(['m.media-amazon.com','images-na.ssl-images-amazon.com','images-fe.ssl-images-amazon.com','images-eu.ssl-images-amazon.com','images.amazon.com','images.amazon.co.jp']);
function approvedHTTPS(raw,hosts){
 if(typeof raw!=='string'||raw.length>2500||raw!==raw.trim()||/[\x00-\x20\x7f]/.test(raw))return null;
 try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&hosts.has(u.hostname)&&u.pathname!=='/'?raw:null}catch{return null}
}
export const affiliateURL=raw=>approvedHTTPS(raw,SHOP_HOSTS);
export const localImage=raw=>typeof raw==='string'&&/^\/assets\/amazon-ads\/images\/[a-f0-9]{64}\.(?:webp|jpg|png)$/.test(raw);
export const officialImage=raw=>approvedHTTPS(raw,IMAGE_HOSTS);
export const imageURL=raw=>localImage(raw)?raw:officialImage(raw);
export function cleanConfig(raw){
 if(!raw||raw.version!==1||typeof raw.enabled!=='boolean'||![1,2,3].includes(raw.maxPerPage)||!raw.groups||GROUPS.some(g=>typeof raw.groups[g]!=='boolean')||!Array.isArray(raw.ads)||raw.ads.length>MAX_ADS)throw Error('広告設定の形式が正しくありません。');
 const ids=new Set();
 const ads=raw.ads.map(a=>{
  if(!a||typeof a.id!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(a.id)||ids.has(a.id)||typeof a.enabled!=='boolean'||typeof a.title!=='string'||a.title.length>100||!affiliateURL(a.url)||!imageURL(a.image))throw Error('広告データを確認してください。');
  ids.add(a.id);return {id:a.id,title:a.title.trim(),url:a.url,image:a.image,enabled:a.enabled};
 });
 return {version:1,enabled:raw.enabled,maxPerPage:raw.maxPerPage,groups:Object.fromEntries(GROUPS.map(x=>[x,raw.groups[x]])),ads};
}
export function articleGroup(path){
 if(/^\/(?:dq[1234]|romasaga[12])\/[a-z0-9-]+\/(?:index\.html)?$/.test(path))return 'games';
 if(path==='/ibo.html')return 'ibo';
 if(['/english.html','/english-fiction.html'].includes(path))return 'english';
 return null;
}
export function selectAds(config,group,longArticle,random=Math.random){
 if(!config.enabled||!group||config.groups[group]!==true)return [];
 const items=config.ads.filter(a=>a.enabled),limit=Math.min(items.length,config.maxPerPage,longArticle?3:1);
 for(let i=items.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[items[i],items[j]]=[items[j],items[i]]}
 const seen=new Set();return items.filter(a=>{if(seen.has(a.url))return false;seen.add(a.url);return true}).slice(0,limit);
}
export function createAdCard(ad,{src=ad.image,preview=false}={}){
 const el=document.createElement('aside');el.className='nb-amazon-ad';el.setAttribute('aria-label','広告（Amazonアソシエイト）');
 const title=ad.title||'Amazonで商品を見る';
 const link=(className)=>{const a=document.createElement(preview?'span':'a');a.className=className;if(!preview){a.href=ad.url;a.target='_blank';a.rel='sponsored nofollow noopener noreferrer'}return a};
 const imageLink=link('nb-ad-image-link');
 if(!preview)imageLink.setAttribute('aria-label','広告：'+title);
 const img=document.createElement('img');img.className='nb-ad-image';img.src=src;img.alt=title;img.loading=preview?'eager':'lazy';img.decoding='async';img.referrerPolicy='no-referrer';
 img.addEventListener('error',()=>{imageLink.hidden=true});
 imageLink.append(img);
 const textLink=link('nb-ad-text-link');textLink.textContent='広告：'+title;
 el.append(imageLink,textLink);
 return el;
}
// Required affiliate disclosure is separate from the two-line ad, once per page.
function appendDisclosure(){
 if(document.querySelector('.nb-ad-disclosure'))return;
 const p=document.createElement('p');p.className='nb-ad-disclosure';p.textContent=DISCLOSURE;
 const footer=document.querySelector('footer');
 if(footer)footer.append(p);else{
  const main=document.querySelector('main');
  if(main)main.after(p);else document.body.append(p);
 }
}
async function renderPublic(){
 if(window.top!==window.self||document.querySelector('.nb-amazon-ad'))return;
 const group=articleGroup(location.pathname),article=document.querySelector('main article');if(!group||!article)return;
 try{
  const response=await fetch('/'+CONFIG_PATH,{cache:'no-cache',credentials:'omit'});if(!response.ok)return;
  const config=cleanConfig(await response.json()),body=article.querySelector('.content')||article;
  const candidates=[...body.children].filter(e=>e.matches('p,ul,ol,figure,table,blockquote,section,div')&&!e.matches('.note,.toc,.lead,.youtube-player,.video-scene,.nb-amazon-ad')&&!e.querySelector('h1,iframe,nav,script,video,audio')&&(e.textContent.trim().length>=25||e.querySelector('img')));
  const longArticle=body.textContent.trim().length>=450&&candidates.length>=4;
  const ads=selectAds(config,group,longArticle);if(!ads.length)return;
  const css=document.createElement('link');css.rel='stylesheet';css.href='/assets/amazon-ads.css?v=2';document.head.append(css);
  // Place the last card at the end of the article, and earlier cards between content blocks.
  const anchors=ads.slice(0,-1).map((_,i)=>candidates[Math.min(candidates.length-1,Math.floor(candidates.length*(i+1)/ads.length)-1)]);
  ads.forEach((ad,i)=>{const card=createAdCard(ad);const anchor=anchors[i];if(anchor)anchor.after(card);else body.append(card)});
  appendDisclosure();
 }catch{/* No advertising is displayed if the settings are unavailable or invalid. */}
}
if(typeof window!=='undefined'&&typeof document!=='undefined'&&articleGroup(location.pathname)){
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',renderPublic,{once:true});else renderPublic();
}
