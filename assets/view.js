(() => {'use strict';
const q=new URLSearchParams(location.search),theme=Number(q.get('theme')),mode=q.get('mode'),L=LESSONS.find(x=>x.no===theme);
const stage=document.getElementById('stage'),back=document.getElementById('back'),title=document.getElementById('viewTitle'),full=document.getElementById('full');
if(!L||!['short','long','report'].includes(mode)){location.replace('index.html#themes');return}
document.body.dataset.mode=mode;back.href='index.html#t'+theme;back.setAttribute('aria-label','テーマ一覧へ戻る');title.textContent=L.title+'｜'+({short:'短編動画',long:'長編説明',report:'詳細レポート'})[mode];document.title=title.textContent+'｜心理の星';
// Route navigation cannot carry a trusted fullscreen gesture across documents.
 // Start every viewer in an edge-to-edge theatre layout; its single control
 // requests real fullscreen when the browser allows it, or toggles the CSS
 // theatre fallback (including Safari/iOS).
 let priority=false, theatre=true, wasNative=false, busy=false, nativeUnavailable=false;
 const root=document.documentElement;
 const nativeElement=()=>document.fullscreenElement||document.webkitFullscreenElement||null;
 const enterNative=()=>root.requestFullscreen||root.webkitRequestFullscreen;
 const exitNative=()=>document.exitFullscreen||document.webkitExitFullscreen;
 const hasNative=()=>!nativeUnavailable&&!!enterNative();
 const wideLong=()=>mode==='long'&&window.matchMedia('(orientation:landscape) and (max-height:520px) and (min-aspect-ratio: 21/10)').matches;
 const priorityOn=()=>priority&&wideLong()&&theatre&&!nativeElement();
 function updateEmbedded(){
   try{
     const b=stage.querySelector('iframe')?.contentDocument?.body;if(!b)return;
     b.classList.toggle('psy-embedded-theatre',!!nativeElement()||theatre);
     b.classList.toggle('psy-diagram-priority',priorityOn());
   }catch(e){}
 }
 function updateViewport(){
   const vp=window.visualViewport;
   if(vp&&Math.abs(vp.scale-1)<.01){
     root.style.setProperty('--psy-vw',vp.width+'px');
     root.style.setProperty('--psy-vh',vp.height+'px');
   }else{
     root.style.removeProperty('--psy-vw');root.style.removeProperty('--psy-vh');
   }
 }
 updateViewport();
 window.addEventListener('resize',()=>{updateViewport();updateFull()},{passive:true});
 window.visualViewport?.addEventListener('resize',()=>{updateViewport();updateFull()},{passive:true});
 function updateFull(){
   const native=!!nativeElement(),focus=priorityOn(),cssOnly=!hasNative(),on=native||focus||(cssOnly&&theatre&&!wideLong());
   document.body.classList.toggle('psy-native-full',native);
   document.body.classList.toggle('psy-theatre',native||theatre);
   document.body.classList.toggle('psy-diagram-priority',focus);
   full.textContent=native?'全画面を終了':focus?'通常表示に戻る':cssOnly&&wideLong()&&theatre?'図解を拡大':cssOnly&&theatre?'拡大表示を終了':cssOnly?'拡大表示':'全画面表示';
   full.title=full.textContent;
   full.setAttribute('aria-label',full.textContent);
   full.setAttribute('aria-pressed',String(on));
   updateViewport();
   if(mode!=='short')updateEmbedded();
 }
 function nativeChanged(){
   const native=!!nativeElement();
   if(wasNative&&!native){theatre=false;priority=false;try{screen.orientation?.unlock?.()}catch(e){}}
   wasNative=native;updateFull();
 }
 document.addEventListener('fullscreenchange',nativeChanged);
 document.addEventListener('webkitfullscreenchange',nativeChanged);
 updateFull();
 full.onclick=async()=>{
   if(busy)return;busy=true;
   try{
     if(nativeElement()){
       const exit=exitNative();if(exit)await exit.call(document);
       theatre=false;priority=false;return;
     }
     if(priorityOn()){priority=false;return;}priority=false;
     if(!hasNative()&&!wideLong()){theatre=!theatre;return;}
     if(wideLong()&&!hasNative()){if(!theatre){theatre=true;return;}priority=true;return;}
     const wasTheatre=theatre;theatre=true;
     try{
       const enter=hasNative()?enterNative():null;
       if(enter){
         await enter.call(root);
         if(nativeElement()){wasNative=true;return;}
       }
     }catch(e){}
     // iPhone Safari denies arbitrary-element fullscreen; the page still
     // maximizes to the actual available visual viewport.
     nativeUnavailable=true;
     if(wideLong()){priority=true;}else{theatre=!wasTheatre;}
   }finally{busy=false;updateFull();}
 };
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!nativeElement()){if(priority)priority=false;else theatre=false;updateFull();}});
let returning=false;async function returnToTheme(){if(returning)return;returning=true;try{if(nativeElement()&&exitNative())await Promise.race([Promise.resolve(exitNative().call(document)),new Promise(r=>setTimeout(r,300))]);const video=stage.querySelector('video');if(video?.webkitDisplayingFullscreen&&video.webkitExitFullscreen)video.webkitExitFullscreen()}catch(e){}location.replace(back.href);}

if(mode==='short'){
 const v=document.createElement('video');v.controls=true;v.playsInline=true;v.preload='auto';v.poster=L.poster;v.setAttribute('aria-label',L.title+'の短編動画');v.src=L.video;
 if(L.vtt&&!L.captionsBurned){const track=document.createElement('track');track.kind='captions';track.label='日本語';track.srclang='ja';track.src=L.vtt;v.append(track);}
 // Direct URL access may be subject to browser autoplay policy. Keep the native
 // controls rather than presenting a second mandatory start button.
 v.autoplay=true;v.muted=false;v.volume=1;stage.append(v);
 v.addEventListener('ended',returnToTheme);
 try{const result=v.play();if(result?.catch)result.catch(()=>{})}catch(_){}

}else{
 const f=document.createElement('iframe');f.title=title.textContent;f.allow='autoplay; fullscreen';f.allowFullscreen=true;f.src=L.file+(mode==='long'?'_animation.html?present=1':'_report.html');
 if(mode==='report'){f.addEventListener('load',()=>{try{const d=f.contentDocument,style=d.createElement('style');style.textContent='body.mandala-report>.psy-related,body.mandala-report>.atlas-return{display:none!important}body.mandala-report .wrap{width:min(100%,1440px)!important;max-width:1440px!important;margin-inline:auto!important;box-sizing:border-box}body.mandala-report main{padding:clamp(8px,2vw,28px)!important}body.mandala-report.psy-embedded-theatre{padding-top:48px!important}';d.head.append(style);updateEmbedded();for(const a of d.querySelectorAll('a[href]')){if(a.getAttribute('href').startsWith('#'))continue;const u=new URL(a.getAttribute('href'),f.contentWindow.location.href);if(u.origin!==location.origin)continue;const other=LESSONS.find(x=>u.pathname.endsWith('/'+x.file+'_animation.html')||u.pathname.endsWith('/'+x.file+'_report.html'));let route=null;if(other)route='view.html?theme='+other.no+'&mode='+(u.pathname.endsWith('_animation.html')?'long':'report');else if(u.pathname.endsWith('/lesson.html')&&u.searchParams.has('theme'))route='view.html?theme='+u.searchParams.get('theme')+'&mode=short';if(route){a.href=new URL(route,location.href).href;a.target='_top';if(route.endsWith('&mode=short'))a.addEventListener('click',ev=>{if(ev.defaultPrevented||ev.button!==0||ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;const lesson=LESSONS.find(x=>x.no===Number(new URL(a.href).searchParams.get('theme')));if(window.PsyShort?.open(lesson,a))ev.preventDefault()})}}}catch(e){}})}
 if(mode==='long'){
  f.addEventListener('load',()=>{try{const d=f.contentDocument,bar=d.querySelector('.hs-bar'),chips=d.querySelector('.hs-chips');const css=Array.from(d.querySelectorAll('link[rel=stylesheet]')).find(el=>el.href.includes('/assets/presentation.css'));if(css)css.href=new URL('assets/presentation.css?v=20270101-diagram-v1',location.href).href;updateEmbedded();const safeStyle=d.createElement('style');safeStyle.textContent='@media (orientation:portrait), (min-height:521px), (min-width:1201px){body.psy-presentation.psy-embedded-theatre>.psy-present-safety{padding-inline:54px!important;min-height:48px}}';d.head.append(safeStyle);if(!bar||!chips)return;const b=d.createElement('button');b.type='button';b.className='psy-chapter-toggle';b.textContent='章';b.setAttribute('aria-label','章一覧を開く');b.setAttribute('aria-expanded','false');const set=open=>{d.body.classList.toggle('psy-chapters-open',open);b.setAttribute('aria-expanded',String(open));b.setAttribute('aria-label',open?'章一覧を閉じる':'章一覧を開く')};b.onclick=()=>set(!d.body.classList.contains('psy-chapters-open'));chips.addEventListener('click',e=>{if(e.target.closest('.hs-chip'))set(false)});bar.insertBefore(b,bar.querySelector('.hs-track'));}catch(e){}});
 }
 if(mode==='long')window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===f.contentWindow&&e.data?.type==='psyche:lesson-ended')returnToTheme()});
 stage.append(f);
}
})();
