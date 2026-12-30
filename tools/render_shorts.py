"""Render FHD no-BGM educational microfilms; model/voices pre-installed locally.
Requires Python PIL, numpy, scipy, ffmpeg; Kokoro ONNX int8 and Japanese g2p.
Narration text uses data in assets/lessons.json; captions synchronized to generated phrases.
"""
from pathlib import Path
import json, math, re, subprocess, os, sys, random, wave
from PIL import Image, ImageDraw, ImageFont
import numpy as np
from concurrent.futures import ProcessPoolExecutor
ROOT=Path(__file__).resolve().parents[1]
DATA=json.loads((ROOT/'assets/lessons.json').read_text())
OUT=ROOT/'assets/shorts'
WORK=Path(os.getenv('PSY_WORK','/tmp/psy_render'))
WORK.mkdir(exist_ok=True,parents=True);OUT.mkdir(exist_ok=True,parents=True)
W,H=1920,1080;FPS=30; SR=24000
GOLD=(231,199,145);JADE=(140,226,191);INK=(244,237,218);MUTE=(168,199,184);TERRA=(199,113,106);DARK=(10,26,29)
FONT='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
BOLD='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
SERIF='/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc'
fonts={}
def font(n,bold=False,serif=False):
 key=(n,bold,serif)
 if key not in fonts:fonts[key]=ImageFont.truetype(SERIF if serif else BOLD if bold else FONT,n,index=0)
 return fonts[key]
def label(d,xy,txt,size=46,fill=INK,bold=True,anchor='mm',serif=False):
 d.text(xy,txt,font=font(size,bold,serif),fill=fill,anchor=anchor)
def wrapped(t,n=18):
 # favor punctuation and avoid starting a line at punctuation where possible
 rows=[]
 while len(t)>n:
  cut=n
  for i in range(n-1,max(n-7,0),-1):
   if t[i] in '、。？。！':cut=i+1;break
  if cut<len(t) and t[cut] in '、。！？）』」':cut+=1
  rows.append(t[:cut]);t=t[cut:]
 if t:rows.append(t)
 return rows
def base(theme,idx):
 ys,xs=np.mgrid[:H,:W]
 rr=np.sqrt(((xs-W*.72)/W)**2+((ys-H*.55)/H)**2)
 glow=np.maximum(0,1-rr*2.0)[...,None]
 arr=np.clip(np.array([7,18,24])[None,None,:]+glow*np.array([10,27,21]),0,255).astype(np.uint8)
 im=Image.fromarray(arr,'RGB');d=ImageDraw.Draw(im)
 # illuminated thin frame, background chart, quiet contrast
 for x in [72,W-72]:
  d.line((x,80,x,1000),fill='#34584a',width=2)
 for y in [80,H-80]:
  d.line((72,y,W-72,y),fill='#34584a',width=2)
 for x,y,dx,dy in [(72,80,1,1),(W-72,80,-1,1),(72,H-80,1,-1),(W-72,H-80,-1,-1)]:
  d.line((x,y,x+dx*45,y),fill=GOLD,width=4);d.line((x,y,x,y+dy*45),fill=GOLD,width=4)
 for r in (246,270,290,332):
  d.ellipse((1280-r,495-r,1280+r,495+r),outline='#244a43',width=2)
 for a in range(0,360,15):
  ra=math.radians(a);d.line((1280+292*math.cos(ra),495+292*math.sin(ra),1280+306*math.cos(ra),495+306*math.sin(ra)),fill='#55705e',width=2)
 rng=random.Random(31+theme['no'])
 for j in range(115):
  x,y=rng.randint(85,W-85),rng.randint(90,H-95)
  if x<790:continue
  r=rng.choice([1,2,2,3]);d.ellipse((x-r,y-r,x+r,y+r),fill=rng.choice(['#335746','#517863','#5f6c56']))
 label(d,(110,120),'PSYCHE  /  心理の星',30,JADE,anchor='lm')
 label(d,(1810,120),f'PATH {theme["no"]:02d}  /  0{idx+1}—06',28,GOLD,anchor='rm')
 label(d,(115,200),theme['title'],52,GOLD,anchor='lm',serif=True)
 label(d,(115,875),'心理学の一つの視点  •  医療・診断の代替ではありません',27,MUTE,anchor='lm')
 # large heading single concept 
 rows=wrapped(theme['scenes'][idx]['title'],10); 
 for k,r in enumerate(rows):label(d,(115,325+k*90),r,73,INK,anchor='lm',serif=True)
 for k in range(6):
  d.rounded_rectangle((116+k*93,825,198+k*93,831),radius=3,fill=JADE if k<=idx else '#385349')
 return im
def circ(d,x,y,r,col=JADE,th=4):
 d.ellipse((x-r,y-r,x+r,y+r),outline=col,width=th)
def arrow(d,a,b,col=GOLD,w=5):
 d.line((*a,*b),fill=col,width=w);ang=math.atan2(b[1]-a[1],b[0]-a[0])
 q=[(b[0]-20*math.cos(ang+k*.5),b[1]-20*math.sin(ang+k*.5)) for k in (-1,1)]
 d.polygon([b,*q],fill=col)
def pill(d,x,y,text,fill=JADE):
 lines=wrapped(text,10);wid=max(d.textlength(x,font=font(45,True)) for x in lines)+50
 d.rounded_rectangle((x-wid/2,y-60*len(lines)/2-17,x+wid/2,y+60*len(lines)/2+17),radius=10,fill='#102b2c',outline=fill,width=2)
 for k,t in enumerate(lines):label(d,(x,y+(k-(len(lines)-1)/2)*60),t,45,INK)
def draw_motion(d,n,idx,labels,t,scene_d):
 # consistent but distinct geometric metaphor for each theme. Animate meaningful trajectory,
 # then label each stage, with a slow point/arc reveal.
 p=min(1,max(0,t/3));p=p*p*(3-2*p);q=.5-.5*math.cos(min(t/5,1)*math.pi)
 if idx==4:p=1;q=1
 cx,cy=1280,490
 if n==1:
  for x,c in [(1020,TERRA),(1530,JADE)]:
   circ(d,x,cy,130,c,4);circ(d,x,cy,145,'#517566',2)
  d.line((1150,cy-45,1400,cy-45),fill=TERRA,width=4)
  arrow(d,(1150,cy+40),(1150+250*p,cy+40),JADE,6)
  d.ellipse((1150+250*p-11,cy-11,1150+250*p+11,cy+11),fill=GOLD)
 elif n==2:
  for x,c in [(cx-165*p,TERRA),(cx+165*p,JADE)]:
   circ(d,x,cy,180,c,4);circ(d,x,cy,195,'#42645a',2)
  d.line((cx,cy-235,cx,cy+235),fill=GOLD,width=3)
  for k in range(6):
   yy=cy-210+k*80;d.ellipse((cx-5,yy-5,cx+5,yy+5),fill=GOLD)
 elif n==3:
  d.arc((cx-205,cy-205,cx+205,cy+205),48,330,fill=JADE,width=8);d.arc((cx-225,cy-225,cx+225,cy+225),0,359,fill='#527061',width=2)
  d.arc((cx-205,cy-205,cx+205,cy+205),330,360+48*q,fill=TERRA,width=5)
  d.ellipse((cx-12,cy-12,cx+12,cy+12),fill=GOLD)
 elif n==4:
  d.line((990,cy,1570,cy),fill='#537463',width=5)
  for k in range(7):
   x=990+k*95;r=14 if k!=3 else 20;col=JADE if k<=int(6*q) else '#486d5e'
   d.ellipse((x-r,cy-r,x+r,cy+r),fill=col)
  circ(d,990+3*95,cy,65,GOLD,4)
 elif n==5:
  for k in range(6):
   a=k*math.tau/6; x=cx+230*math.cos(a);y=cy+190*math.sin(a);circ(d,x,y,42,JADE,4)
   end=(cx+(x-cx)*p,cy+(y-cy)*p);d.line((cx,cy,*end),fill='#86b797',width=4)
  circ(d,cx,cy,72,GOLD,5)
 elif n==6:
  points=[]
  for j in range(50):
   x=980+j*12;y=cy+155*math.sin(j/49*math.pi)*q
   points.append((x,y))
  d.line(points,fill=JADE,width=11)
  d.line((980,cy,1568,cy),fill='#557563',width=2)
  for x in [980,1568]: circ(d,x,cy,23,GOLD,4)
 elif n==7:
  pts=[(1000,670),(1120,610),(1240,640),(1340,500),(1450,535),(1580,340)]
  d.line((1000,670,1580,340),fill='#6b6c59',width=3)
  m=p*(len(pts)-1);ii=int(m);drawpts=pts[:ii+1]
  if ii<len(pts)-1:
   a,b=pts[ii],pts[ii+1];f=m-ii;drawpts.append((a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])))
  if len(drawpts)>1:d.line(drawpts,fill=JADE,width=9,joint='curve')
  for x,y in drawpts:circ(d,x,y,10,GOLD,3)
 elif n==8:
  for k in range(5):
   a=k*math.tau/5-math.pi/2; x=cx+215*math.cos(a)*p;y=cy+200*math.sin(a)*p
   d.line((cx,cy,x,y),fill='#6f9a81',width=4);circ(d,x,y,49,JADE,4)
  circ(d,cx,cy,61,GOLD,4)
 # scene-labelled labels separate unique concepts rather than force every label into moving shapes
 ys=740
 if len(labels)==1:pill(d,cx,ys,labels[0],GOLD)
 elif len(labels)==2:
  pill(d,1030,ys,labels[0],TERRA);pill(d,1530,ys,labels[1],JADE)
 else:
  for k,l in enumerate(labels):pill(d,890+k*390,ys,l,JADE if k else GOLD)
def caption_rows(t):
 if len(t)<=18:return [t]
 cut=18 if len(t)>20 else len(t)//2
 return [t[:cut],t[cut:]]
def timestamp(seconds):
 ms=round(seconds*1000);h,ms=divmod(ms,3600000);m,ms=divmod(ms,60000);s,ms=divmod(ms,1000)
 return f'{h:02}:{m:02}:{s:02}.{ms:03}'
def split_text(text):
 # cue ≤ 36 chars, break sentences on punctuation. No omission.
 out=[]
 for piece in re.findall(r'[^。！？]+[。！？]?',text):
  while len(piece)>36:
   cut=max([i+1 for i,c in enumerate(piece[:34]) if c=='、'] or [32])
   out.append(piece[:cut]);piece=piece[cut:]
  if piece:out.append(piece)
 return out
def write_wav(path,x):
 with wave.open(str(path),'wb') as out:
  out.setnchannels(1);out.setsampwidth(2);out.setframerate(SR);out.writeframes((np.clip(x,-1,1)*32767).astype(np.int16).tobytes())
READINGS={'目的論':'もくてきろん','主体性':'しゅたいせい','課題の分離':'かだいのぶんり','共同体感覚':'きょうどうたいかんかく','自己受容':'じこじゅよう','共創':'きょうそう','一の矢':'いちのや','二の矢':'にのや','意志':'いし','五分':'ごふん','一つ':'ひとつ','一人':'ひとり','一回':'いっかい','上達':'じょうたつ','対等':'たいとう','心理的安全性':'しんりてきあんぜんせい','自己犠牲':'じこぎせい','支援':'しえん','振り返り':'ふりかえり','他者':'たしゃ','今ここ':'いまここ'}
def narration_text(text):
 for a,b in sorted(READINGS.items(),key=lambda kv:-len(kv[0])):text=text.replace(a,b)
 return text
def synth_all(nums=None):
 from kokoro_onnx import Kokoro
 from misaki import ja
 g2p=ja.JAG2P(version='pyopenjtalk')
 import onnxruntime as ort
 opts=ort.SessionOptions();opts.intra_op_num_threads=1;opts.inter_op_num_threads=1
 sess=ort.InferenceSession('/tmp/psy_model/kokoro-v1.0.int8.onnx',sess_options=opts,providers=['CPUExecutionProvider'])
 model=Kokoro.from_session(sess,'/tmp/psy_model/voices-v1.0.bin')
 for theme in DATA:
  if nums and theme["no"] not in nums:continue
  if (WORK/f'{theme["no"]:02}.json').exists():continue
  audio=[]; cues=[]; scene_bounds=[];time=0.
  for scene_idx,scene in enumerate(theme['scenes']):
   start=time
   for k,phrase in enumerate(split_text(scene['narration'])):
    reading=narration_text(phrase)
    phon,_=g2p(reading);phon=phon[:len(phon)//2].replace('g','ɡ').replace('ᶄ','kʲ').replace('ᶉ','ɾʲ').replace('ᶈ','pʲ');samples,sr=model.create(phon,voice='jm_kumo',speed=.94,is_phonemes=True)
    assert sr==SR
    samples=np.asarray(samples,dtype=np.float32)
    # eliminate excessive lead/trailing silence; retain soft sentence edges
    nz=np.flatnonzero(abs(samples)>.003)
    if len(nz)>0:samples=samples[max(0,nz[0]-1200):min(len(samples),nz[-1]+2400)]
    if not len(samples):raise RuntimeError('silent speech')
    pause=.30 if k else .45
    audio.extend([samples,np.zeros(round(SR*pause),dtype=np.float32)])
    end=time+len(samples)/SR+pause
    cues.append(dict(start=time,end=end,text=phrase,scene=scene_idx,reading=reading,phonemes=phon));time=end
   scene_bounds.append([start,time])
  if time<60:
   extra=60-time
   # Hold end concept for a short optional reflection; padding should not hide long empty audio.
   audio.append(np.zeros(round(SR*extra),dtype=np.float32));time=60.;scene_bounds[-1][1]=time
  wav=WORK/f'{theme["no"]:02}.wav';write_wav(wav,np.concatenate(audio))
  meta=dict(cues=cues,bounds=scene_bounds,duration=time,voice='Kokoro v1.0 / jm_kumo')
  (WORK/f'{theme["no"]:02}.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2))
  print('AUDIO',theme['no'],round(time,2),flush=True)
def render_one(i):
 theme=DATA[i-1];meta=json.loads((WORK/f'{i:02}.json').read_text());name=f'psyche-{i:02}'
 duration=meta['duration'];cues=meta['cues'];markers=meta['bounds'];wav=WORK/f'{i:02}.wav'
 base_imgs=[base(theme,j) for j in range(6)]
 # cover: first scene, visible heading and dynamic concept
 img=base_imgs[0].copy();draw_motion(ImageDraw.Draw(img),i,0,theme['scenes'][0]['labels'],2,markers[0][1]);img.save(OUT/f'{name}.jpg',quality=92)
 vtt='WEBVTT\n\n'+''.join(timestamp(c['start'])+' --> '+timestamp(c['end'])+'\n'+'\n'.join(caption_rows(c['text']))+'\n\n' for c in cues)
 (OUT/f'{name}.vtt').write_text(vtt)
 # Encode exact-duration scenes using unique motion frames (12 fps during slow
 # transitions) plus held frames, at 30fps output. Avoid transmitting thousands
 # of duplicate 6MB raw frames; text is still rasterized at full HD.
 tmp=WORK/name;tmp.mkdir(exist_ok=True)
 shots=[];frame_idx=0
 for si in range(6):
  st,en=markers[si];motion_end=min(en,st+5)
  events={st,en,motion_end}
  if si!=4:
   for k in range(1,math.ceil((motion_end-st)*12)):events.add(st+k/12)
  for c in cues:
   if st<c['start']<en:events.add(c['start'])
   if st<c['end']<en:events.add(c['end'])
  times=sorted(events)
  for start,end in zip(times,times[1:]):
   if end-start<.001:continue
   im=base_imgs[si].copy();d=ImageDraw.Draw(im);draw_motion(d,i,si,theme['scenes'][si]['labels'],start-st,en-st)
   cue=next((c for c in cues if c['start']-.001<=start<c['end']-.001),None)
   d.rounded_rectangle((100,902,1820,1005),radius=5,fill='#040e12')
   if cue:
    rows=caption_rows(cue['text'])
    for k,row in enumerate(rows):label(d,(960,953+(k-(len(rows)-1)/2)*48),row,46,INK,bold=True)
   else:label(d,(960,953),'次は説明スライドへ  ›',46,GOLD)
   f=tmp/f'{frame_idx:04}.jpg';im.save(f,quality=94,subsampling=0);shots.append((f,end-start));frame_idx+=1
 concat=tmp/'concat.txt';concat.write_text(''.join(f"file '{f.name}'\nduration {d:.6f}\n" for f,d in shots)+f"file '{shots[-1][0].name}'\n")
 cmd=['ffmpeg','-y','-v','error','-f','concat','-safe','0','-i',str(concat),'-i',str(wav),'-vf','fps=30,format=yuv420p','-c:v','libx264','-preset','veryfast','-threads','2','-crf','23','-pix_fmt','yuv420p','-c:a','aac','-b:a','96k','-ar','48000','-af','loudnorm=I=-16:TP=-3:LRA=7,aresample=48000,alimiter=limit=.70:level=0','-movflags','+faststart','-t',str(duration),str(OUT/f'{name}.mp4')]
 subprocess.run(cmd,check=True)
 print('VIDEO',i,round(duration,1),(OUT/f'{name}.mp4').stat().st_size,flush=True)
if __name__=='__main__':
 if sys.argv[1]=='audio': synth_all([int(i) for i in sys.argv[2:]] or None)
 else:
  nums=[int(x) for x in sys.argv[2:]] or list(range(1,9))
  with ProcessPoolExecutor(max_workers=3) as p:list(p.map(render_one,nums))
