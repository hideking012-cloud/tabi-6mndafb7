/* Short-film player: keep the user's trusted click in the same document. */
(() => {
'use strict';
const style=document.createElement('style');
style.textContent=`
#psyShortOverlay{position:fixed!important;inset:0!important;margin:0!important;padding:0!important;border:0!important;max-width:none!important;max-height:none!important;width:100vw!important;height:100vh!important;width:100dvw!important;height:100dvh!important;background:#050d0b;color:#e6f3db;overflow:hidden;box-sizing:border-box;color-scheme:dark}
#psyShortOverlay::backdrop{background:#050d0b}
#psyShortOverlay .psy-short-shell{box-sizing:border-box;display:grid;grid-template-rows:auto minmax(0,1fr);width:100%;height:100%;background:#050d0b;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
#psyShortOverlay .psy-short-shell:fullscreen{width:100%;height:100%}
#psyShortOverlay .psy-short-bar{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:8px;align-items:center;padding:6px 10px;background:#112d29;border-bottom:1px solid #62887a}
#psyShortOverlay .psy-short-bar h2{font:700 clamp(13px,2.2vw,20px)/1.25 system-ui,sans-serif;text-align:center;color:#e9dbab;min-width:0;margin:0;letter-spacing:normal}
#psyShortOverlay .psy-short-bar button{min-height:44px;border:1px solid #8bb7a0;background:#183e35;color:#e6f3db;font:700 14px/1.2 system-ui,sans-serif;padding:8px 12px;white-space:nowrap;cursor:pointer}
#psyShortOverlay .psy-short-bar button:focus-visible{outline:3px solid #f4da97;outline-offset:2px}
#psyShortOverlay .psy-short-stage{position:relative;min-height:0;width:100%;height:100%;overflow:hidden}
#psyShortOverlay video{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-width:100%!important;max-height:100%!important;object-fit:contain!important;background:#050d0b}
#psyShortOverlay video::cue{font-size:clamp(12px,2.5vmin,22px);line-height:1.25}
#psyShortOverlay .psy-short-error{position:absolute;left:12px;right:12px;top:12px;color:#e9dbab;text-align:center;font:14px system-ui,sans-serif;background:#112d29;padding:8px}
@media(max-width:520px){#psyShortOverlay .psy-short-bar{gap:5px;padding:5px 6px}#psyShortOverlay .psy-short-bar button{font-size:12px;padding:8px}}
`;
document.head.append(style);
let active=null;
function nativeElement(){return document.fullscreenElement||document.webkitFullscreenElement||null}
function open(lesson,trigger){
  if(!lesson?.video||active||typeof HTMLDialogElement==='undefined'||typeof HTMLDialogElement.prototype.showModal!=='function')return false;
  const dialog=document.createElement('dialog');dialog.id='psyShortOverlay';dialog.setAttribute('aria-labelledby','psyShortTitle');
  const shell=document.createElement('div');shell.className='psy-short-shell';
  const bar=document.createElement('header');bar.className='psy-short-bar';
  const back=document.createElement('button');back.type='button';back.textContent='← 戻る';
  const title=document.createElement('h2');title.id='psyShortTitle';title.textContent=lesson.title+'｜短編動画';
  const full=document.createElement('button');full.type='button';full.textContent='全画面表示';
  const stage=document.createElement('div');stage.className='psy-short-stage';
  const v=document.createElement('video');v.controls=true;v.preload='auto';v.autoplay=true;v.muted=false;v.volume=1;v.poster=lesson.poster||'';v.setAttribute('aria-label',lesson.title+'の短編動画');
  const request=shell.requestFullscreen||shell.webkitRequestFullscreen;
  // On iPhone the media player can enter native fullscreen automatically on play.
  // Other platforms retain inline playback in the full-viewport theatre shell.
  const nativeVideoOnly=!request&&typeof v.webkitEnterFullscreen==='function';
  v.playsInline=!nativeVideoOnly;
  if(!nativeVideoOnly)v.setAttribute('playsinline','');
  if(lesson.vtt&&!lesson.captionsBurned){const track=document.createElement('track');track.kind='captions';track.label='日本語';track.srclang='ja';track.src=lesson.vtt;v.append(track)}
  v.src=lesson.video;
  const error=document.createElement('p');error.className='psy-short-error';error.hidden=true;error.setAttribute('role','status');error.textContent='動画を読み込めませんでした。戻ってもう一度開いてください。';
  bar.append(back,title,full);stage.append(v,error);shell.append(bar,stage);dialog.append(shell);document.body.append(dialog);
  try{dialog.showModal()}catch(_){dialog.remove();return false}
  active=dialog;let closing=false;
  function syncFull(){const entered=nativeElement()===shell;full.textContent=entered?'全画面を終了':'全画面表示';full.setAttribute('aria-pressed',String(entered));}
  function exitNative(){
    try{if(nativeElement()===shell){const exit=document.exitFullscreen||document.webkitExitFullscreen;if(exit)Promise.resolve(exit.call(document)).catch(()=>{})}}catch(_){}
    try{if(v.webkitDisplayingFullscreen&&v.webkitExitFullscreen)v.webkitExitFullscreen()}catch(_){}
  }
  function close(){
    if(closing)return;closing=true;
    document.removeEventListener('fullscreenchange',syncFull);document.removeEventListener('webkitfullscreenchange',syncFull);
    v.pause();exitNative();if(dialog.open)dialog.close();dialog.remove();active=null;
    v.removeAttribute('src');try{v.load()}catch(_){}
    if(trigger?.isConnected)trigger.focus({preventScroll:true});
  }
  function fullscreen(){
    if(nativeElement()===shell){exitNative();return}
    try{if(request){Promise.resolve(request.call(shell)).catch(()=>{});return}}
    catch(_){}
    try{if(v.webkitEnterFullscreen)v.webkitEnterFullscreen()}catch(_){}
  }
  back.onclick=close;full.onclick=fullscreen;
  dialog.addEventListener('cancel',e=>{e.preventDefault();close()});dialog.addEventListener('close',close);
  v.addEventListener('ended',close,{once:true});v.addEventListener('error',()=>{if(!closing)error.hidden=false});
  document.addEventListener('fullscreenchange',syncFull);document.addEventListener('webkitfullscreenchange',syncFull);syncFull();
  // No await before play: the same user gesture grants audible playback permission.
  // If a browser or OS overrides it, native video controls remain available.
  try{const result=v.play();if(result?.catch)result.catch(()=>{})}catch(_){}
  if(request)fullscreen();
  return true;
}
window.PsyShort={open};
document.addEventListener('click',e=>{
  if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const link=e.target.closest?.('a[href]');if(!link||link.hasAttribute('download')||link.target==='_blank')return;
  let u;try{u=new URL(link.href,location.href)}catch(_){return}
  if(u.origin!==location.origin)return;
  let theme;
  if(u.pathname.endsWith('/view.html')&&u.searchParams.get('mode')==='short')theme=Number(u.searchParams.get('theme'));
  else if(location.pathname.endsWith('/lesson.html')&&u.pathname===location.pathname&&u.hash==='#short')theme=Number(new URLSearchParams(location.search).get('theme'))||1;
  else return;
  const lesson=typeof LESSONS!=='undefined'?LESSONS.find(x=>x.no===theme):null;
  if(open(lesson,link))e.preventDefault();
},true);
})();
