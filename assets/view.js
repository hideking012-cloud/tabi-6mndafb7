(() => {'use strict';
const q=new URLSearchParams(location.search),theme=Number(q.get('theme')),mode=q.get('mode'),L=LESSONS.find(x=>x.no===theme);
const stage=document.getElementById('stage'),back=document.getElementById('back'),title=document.getElementById('viewTitle'),full=document.getElementById('full');
if(!L||!['short','long','report'].includes(mode)){location.replace('index.html#themes');return}
document.body.dataset.mode=mode;back.href='index.html#t'+theme;back.setAttribute('aria-label','テーマ一覧へ戻る');title.textContent=L.title+'｜'+({short:'短編動画',long:'長編説明',report:'詳細レポート'})[mode];document.title=title.textContent+'｜心理の星';
let pseudoFull=false;
function updateFull(){const on=!!document.fullscreenElement||pseudoFull;document.body.classList.toggle('psy-native-full',!!document.fullscreenElement);document.body.classList.toggle('psy-theatre',pseudoFull);full.textContent=on?'全画面を終了':'全画面表示';full.setAttribute('aria-label',on?'全画面を終了':'全画面表示');}
full.onclick=async()=>{
 if(mode!=='long'){try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else full.textContent='画面いっぱいで表示中'}catch(e){full.textContent='画面いっぱいで表示中'}return;}
 if(document.fullscreenElement){await document.exitFullscreen();return;}
 if(pseudoFull){pseudoFull=false;updateFull();return;}
 try{if(document.documentElement.requestFullscreen){await document.documentElement.requestFullscreen();try{await screen.orientation?.lock?.('landscape')}catch(e){}updateFull();return;}}catch(e){}
 pseudoFull=true;updateFull();
 if(matchMedia('(orientation:portrait) and (max-width:767px)').matches){full.textContent='横向きで最大表示';full.setAttribute('aria-label','横向きで最大表示。再度押すと終了');}
};
document.addEventListener('fullscreenchange',()=>{if(mode==='long'){updateFull();if(!document.fullscreenElement)try{screen.orientation?.unlock?.()}catch(e){}}else full.textContent=document.fullscreenElement?'全画面を終了':'全画面表示'});
let returning=false;async function returnToTheme(){if(returning)return;returning=true;try{if(document.fullscreenElement&&document.exitFullscreen)await Promise.race([document.exitFullscreen(),new Promise(r=>setTimeout(r,300))]);const video=stage.querySelector('video');if(video?.webkitDisplayingFullscreen&&video.webkitExitFullscreen)video.webkitExitFullscreen()}catch(e){}location.replace(back.href);}

if(mode==='short'){
 const v=document.createElement('video');v.controls=true;v.playsInline=true;v.preload='auto';v.poster=L.poster;v.setAttribute('aria-label',L.title+'の短編動画');v.src=L.video;
 const track=document.createElement('track');track.kind='captions';track.label='日本語';track.srclang='ja';track.src=L.vtt;v.append(track);
 const start=document.createElement('button');start.className='view-start';start.type='button';start.textContent='▶ 音声付きで再生';start.hidden=true;stage.append(v,start);
 let initial=true;async function begin(){try{if(initial)v.currentTime=0;v.muted=false;await v.play();initial=false;start.hidden=true}catch(e){if(initial)v.currentTime=0;v.pause();start.hidden=false;start.focus({preventScroll:true})}};
 start.onclick=begin;v.addEventListener('playing',()=>{initial=false;start.hidden=true});v.addEventListener('ended',returnToTheme);v.addEventListener('error',()=>{start.hidden=false;start.textContent='動画を再読み込み';start.onclick=()=>location.reload()});
 begin();
}else{
 const f=document.createElement('iframe');f.title=title.textContent;f.allow='autoplay; fullscreen';f.allowFullscreen=true;f.src=L.file+(mode==='long'?'_animation.html?present=1':'_report.html');
 if(mode==='report'){f.addEventListener('load',()=>{try{const d=f.contentDocument,style=d.createElement('style');style.textContent='body.mandala-report>.psy-related,body.mandala-report>.atlas-return{display:none!important}body.mandala-report .wrap{width:min(100%,1440px)!important;max-width:1440px!important;margin-inline:auto!important;box-sizing:border-box}body.mandala-report main{padding:clamp(8px,2vw,28px)!important}';d.head.append(style);for(const a of d.querySelectorAll('a[href]')){const u=new URL(a.getAttribute('href'),f.contentWindow.location.href);if(u.origin!==location.origin)continue;const other=LESSONS.find(x=>u.pathname.endsWith('/'+x.file+'_animation.html')||u.pathname.endsWith('/'+x.file+'_report.html'));let route=null;if(other)route='view.html?theme='+other.no+'&mode='+(u.pathname.endsWith('_animation.html')?'long':'report');else if(u.pathname.endsWith('/lesson.html')&&u.searchParams.has('theme'))route='view.html?theme='+u.searchParams.get('theme')+'&mode=short';if(route){a.href=new URL(route,location.href).href;a.target='_top'}}}catch(e){}})}
 if(mode==='long'){
  f.addEventListener('load',()=>{try{const d=f.contentDocument,bar=d.querySelector('.hs-bar'),chips=d.querySelector('.hs-chips');if(!bar||!chips)return;const b=d.createElement('button');b.type='button';b.className='psy-chapter-toggle';b.textContent='章';b.setAttribute('aria-label','章一覧を開く');b.setAttribute('aria-expanded','false');const set=open=>{d.body.classList.toggle('psy-chapters-open',open);b.setAttribute('aria-expanded',String(open));b.setAttribute('aria-label',open?'章一覧を閉じる':'章一覧を開く')};b.onclick=()=>set(!d.body.classList.contains('psy-chapters-open'));chips.addEventListener('click',e=>{if(e.target.closest('.hs-chip'))set(false)});bar.insertBefore(b,bar.querySelector('.hs-track'));}catch(e){}});
 }
 if(mode==='long')window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===f.contentWindow&&e.data?.type==='psyche:lesson-ended')returnToTheme()});
 stage.append(f);
}
})();
