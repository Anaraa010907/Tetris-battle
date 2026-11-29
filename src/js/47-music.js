/* ---------- Khan battle music: an original soundtrack built in code that climbs with the fight ----------
   Like a battle-royale soundtrack it moves in stages: 0 march (calm), 1 charge (stacks rising, a long game,
   the deciding game of a series), 2 final (someone near the top). A change waits for the next bar line;
   going up plays a one-bar drum roll with a climbing arpeggio first, then a crash. Going down waits 4 bars.
   The tunes are our own: A-minor pentatonic melodies in a galloping horse rhythm, played by a bowed,
   sliding lead (morin khuur-like) over octave bass. A win ends on a major fanfare, a loss on a falling line.
   Settings → Sound can switch back to the classic recorded track (profile.snd.style). Runs on the game's
   AudioContext through the music bus (01-audio.js), so mute, levels and the background pause all apply. */

const KM_BPM=[140,150,166];
const kmNote=n=>{const m=/^([A-G])(#?)(\d)$/.exec(n);return 12*(+m[3]+1)+{C:0,D:2,E:4,F:5,G:7,A:9,B:11}[m[1]]+(m[2]?1:0)};
const kmHz=m=>440*Math.pow(2,(m-69)/12);
// a tune: bars split by |, notes as NAME:length in 16ths (each bar 16)
function kmTune(src){return src.split('|').map(bar=>{let s=0;return bar.trim().split(/\s+/).map(tok=>{const [n,d]=tok.split(':'),o={m:kmNote(n),s,d:+d};s+=+d;return o})})}
const KM_MEL={
  A:kmTune(`E5:3 D5:1 C5:2 A4:2 C5:2 D5:2 E5:4 | G5:3 E5:1 D5:2 C5:2 D5:4 E5:4 | A5:3 G5:1 E5:2 D5:2 E5:2 G5:2 E5:2 D5:2 | D5:3 C5:1 B4:2 G4:2 A4:8
          | E5:3 D5:1 C5:2 A4:2 C5:2 D5:2 E5:4 | G5:3 A5:1 G5:2 E5:2 D5:2 E5:2 G5:4 | A5:2 G5:2 E5:2 G5:2 D5:2 E5:2 C5:2 D5:2 | B4:2 D5:2 E5:2 G#4:2 A4:8`),
  B:kmTune(`C6:2 C6:1 C6:1 A5:2 G5:2 A5:2 G5:2 E5:4 | D5:2 D5:1 D5:1 E5:2 G5:2 E5:4 D5:2 C5:2 | C6:2 C6:1 C6:1 A5:2 G5:2 A5:2 C6:2 D6:4 | E6:3 D6:1 C6:2 A5:2 G5:8
          | A5:2 A5:1 A5:1 G5:2 E5:2 G5:2 E5:2 D5:4 | C5:2 C5:1 C5:1 D5:2 E5:2 G5:4 E5:4 | A5:2 G5:2 E5:2 D5:2 C5:2 D5:2 E5:2 G5:2 | A5:4 E5:2 G5:2 A5:8`),
};
// two chords a bar
const kmChord=n=>{const pc={C:0,D:2,E:4,F:5,G:7,A:9,B:11}[n[0]];return {r:pc,t:n.endsWith('m')?[0,3,7]:[0,4,7]}};
const KM_CH={A:'Am Am|C G|Am Em|G Am|F C|C G|Am Dm|E Am',B:'F C|G C|F Dm|Am G|Am Em|F C|Dm G|Am Am'};
for(const k in KM_CH)KM_CH[k]=KM_CH[k].split('|').map(b=>b.trim().split(' ').map(kmChord));
// what each stage plays over its 16 bars, and its drums: x hit, o open hat
const KM_PLAN=[['A','A'],['A','B'],['B','A']];
const KM_DRUM=[
  {k:'x-------x-------',s:'----x-------x---',h:'x-x-x-x-x-x-x-x-',fill:'----x-------x---'},
  {k:'x---x---x---x---',s:'----x-------x---',h:'xxxxxxxxxxxxxxxx',fill:'----x-------xxxx'},
  {k:'x---x---x---x-x-',s:'----x-------x---',h:'xxoxxxoxxxoxxxox',fill:'----x---x-x-xxxx'},
];
// bass in each half bar: [step, R root / O octave / F fifth, length]
const KM_BASS=[[[0,'R',3],[4,'O',2],[6,'F',2]],[[0,'R',2],[2,'O',2],[4,'R',2],[6,'O',2]],[[0,'R',1],[1,'R',1],[2,'O',2],[4,'R',1],[5,'R',1],[6,'O',2]]];

/* ---------- instruments: a set of shared filters per run, a few nodes per note ---------- */
function kmLayers(c,dest){
  const L={c,prev:null},lp=(f,q)=>{const x=c.createBiquadFilter();x.type='lowpass';x.frequency.value=f;x.Q.value=q||.7;return x};
  const comp=c.createDynamicsCompressor();comp.threshold.value=-16;comp.ratio.value=3;comp.attack.value=.01;comp.release.value=.2;
  const trim=c.createGain();trim.gain.value=.25;             // as loud as the classic track at the same Music level
  L.out=c.createGain();L.out.gain.value=1;L.out.connect(comp);comp.connect(trim);trim.connect(dest);
  L.leadF=lp(2600,1.8);L.lead=c.createGain();L.lead.connect(L.leadF);L.leadF.connect(L.out);
  // a dotted-eighth echo on the lead
  L.dly=c.createDelay(1);L.fb=c.createGain();L.fb.gain.value=.28;L.wet=c.createGain();L.wet.gain.value=.2;
  L.leadF.connect(L.dly);L.dly.connect(L.fb);L.fb.connect(L.dly);L.dly.connect(L.wet);L.wet.connect(L.out);
  L.bass=c.createGain();const bf=lp(760,3);L.bass.connect(bf);bf.connect(L.out);
  L.arp=c.createGain();L.arpF=lp(2600);L.arp.connect(L.arpF);L.arpF.connect(L.out);
  L.pad=c.createGain();const pf=lp(1300);L.pad.connect(pf);pf.connect(L.out);
  L.drum=c.createGain();L.drum.connect(L.out);
  const bp=(type,f,q)=>{const x=c.createBiquadFilter();x.type=type;x.frequency.value=f;x.Q.value=q;x.connect(L.drum);return x};
  L.hatF=bp('highpass',7200,.7);L.snrF=bp('bandpass',1800,.8);L.crashF=bp('highpass',3500,.7);L.sweepF=bp('bandpass',400,2.5);
  L.noise=c.createBuffer(1,c.sampleRate,c.sampleRate);const d=L.noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  return L;
}
function kmEnv(g,t,d,v,a,r){g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(v*.55,t+Math.max(a+.01,d));g.gain.linearRampToValueAtTime(0,t+d+r)}
function kmOsc(L,type,f,t,end,out,detune){const o=L.c.createOscillator();o.type=type;o.frequency.setValueAtTime(f,t);if(detune)o.detune.value=detune;o.connect(out);o.start(t);o.stop(end);return o}
// the lead: saw + square, slides into close notes, vibrato on long ones
function kmLead(L,t,m,d,v,from){
  const c=L.c,f=kmHz(m),g=c.createGain(),end=t+d+.08;g.connect(L.lead);kmEnv(g,t,d,v,.012,.06);
  const o1=kmOsc(L,'sawtooth',f,t,end,g),g2=c.createGain();g2.gain.value=.4;g2.connect(g);const o2=kmOsc(L,'square',f,t,end,g2,7);
  if(from){for(const o of [o1,o2]){o.frequency.setValueAtTime(kmHz(from),t);o.frequency.exponentialRampToValueAtTime(f,t+.04)}}
  if(d>=.3){const lfo=c.createOscillator(),lg=c.createGain();lfo.frequency.value=5.5;lg.gain.setValueAtTime(0,t);lg.gain.linearRampToValueAtTime(f*.008,t+.25);
    lfo.connect(lg);lg.connect(o1.frequency);lg.connect(o2.frequency);lfo.start(t);lfo.stop(end)}
}
function kmSoft(L,t,m,d,v,bus,type){const g=L.c.createGain();g.connect(bus);kmEnv(g,t,d,v,.01,.05);kmOsc(L,type||'triangle',kmHz(m),t,t+d+.07,g)}
function kmBass(L,t,m,d,v){const c=L.c,g=c.createGain(),end=t+d+.05;g.connect(L.bass);kmEnv(g,t,d,v,.004,.03);kmOsc(L,'sawtooth',kmHz(m),t,end,g);
  const s=c.createGain();s.gain.value=.5;s.connect(g);kmOsc(L,'sine',kmHz(m-12),t,end,s)}
function kmPluck(L,t,m,v){const g=L.c.createGain();g.connect(L.arp);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+.11);kmOsc(L,'square',kmHz(m),t,t+.12,g)}
function kmNoise(L,t,dur,v,out,decay){const c=L.c,s=c.createBufferSource(),g=c.createGain();s.buffer=L.noise;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+(decay||dur));
  s.connect(g);g.connect(out);s.start(t,Math.random()*.5,dur+.05)}
function kmKick(L,t,v){const c=L.c,o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(46,t+.11);
  g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+.3);o.connect(g);g.connect(L.drum);o.start(t);o.stop(t+.32)}
function kmSnare(L,t,v){kmNoise(L,t,.16,v,L.snrF,.15);const g=L.c.createGain();g.connect(L.drum);g.gain.setValueAtTime(v*.6,t);g.gain.exponentialRampToValueAtTime(.001,t+.09);
  const o=kmOsc(L,'triangle',195,t,t+.1,g);o.frequency.exponentialRampToValueAtTime(140,t+.08)}
const kmHat=(L,t,v,open)=>kmNoise(L,t,open?.16:.04,v,L.hatF,open?.15:.035);
const kmCrash=(L,t,v)=>kmNoise(L,t,1.2,v,L.crashF,1.15);
const kmLow=(r,lo)=>{let m=lo+((r-lo%12)+12)%12;return m};       // the chord root's note at or just above lo

/* ---------- one bar: o = {stage, sec, bar, pass, fill, crash}; returns its length in seconds ---------- */
function kmBar(L,t0,o){
  const st=o.stage,s=60/KM_BPM[st]/4,len=16*s,dr=KM_DRUM[st];
  L.dly.delayTime.setValueAtTime(3*s,t0);L.wet.gain.setValueAtTime([.22,.17,.12][st],t0);
  L.leadF.frequency.setValueAtTime([2800,3600,4400][st],t0);
  if(o.crash)kmCrash(L,t0,.32);
  if(o.fill){
    // one bar of build-up on the dominant (E): bass eighths, a snare roll that thickens, a climbing arpeggio and a sweep
    const climb=[52,56,59,64,56,59,64,68,59,64,68,71,64,68,71,76];
    for(let i=0;i<16;i++){const t=t0+i*s,k=i/15;
      if(i%2===0)kmBass(L,t,40,s*1.6,.16+.1*k);
      if(i%4===0)kmKick(L,t,.7);
      if(i>=8||i%2===0)kmSnare(L,t,.12+.38*k);
      kmPluck(L,t,climb[i],.05+.08*k)}
    const n=L.c.createBufferSource(),g=L.c.createGain();n.buffer=L.noise;n.loop=true;L.sweepF.frequency.setValueAtTime(300,t0);
    L.sweepF.frequency.exponentialRampToValueAtTime(7000,t0+len);g.gain.setValueAtTime(.02,t0);g.gain.linearRampToValueAtTime(.22,t0+len);g.gain.linearRampToValueAtTime(0,t0+len+.02);
    n.connect(g);g.connect(L.sweepF);n.start(t0);n.stop(t0+len+.05);
    L.prev=null;return len;
  }
  const ch=KM_CH[o.sec][o.bar],last=o.bar===7,sn=last&&st?dr.fill:dr.s;
  for(let i=0;i<16;i++){const t=t0+i*s;
    if(dr.k[i]==='x')kmKick(L,t,.7);
    if(sn[i]==='x')kmSnare(L,t,i>=12&&last?.3+.05*(i-12):[.3,.42,.46][st]);
    if(dr.h[i]!=='-')kmHat(L,t,(i%4===2?1.3:1)*[.1,.12,.14][st],dr.h[i]==='o')}
  // bass, pad and arpeggio follow the two chords of the bar
  for(let h=0;h<2;h++){const c=ch[h],root=kmLow(c.r,38),th=t0+8*h*s;
    for(const [i,w,l] of KM_BASS[st])kmBass(L,th+i*s,w==='O'?root+12:w==='F'?root+7:root,l*s*.9,[.2,.22,.24][st]);
    if(st<2)for(const iv of c.t)kmSoft(L,th,kmLow(c.r,57)+iv,8*s,st?.03:.045,L.pad);
    if(st||o.pass){const tones=c.t.map(iv=>kmLow(c.r,57)+iv).concat(kmLow(c.r,57)+12),order=st===2?[0,2,1,3]:[0,1,2,3];
      for(let i=0;i<8;i++)kmPluck(L,th+i*s,tones[order[i%4]],st===2?.11:st?.09:.05)}}
  // the tune, with an octave-down double in the final stage
  for(const n of KM_MEL[o.sec][o.bar]){const t=t0+n.s*s,d=n.d*s*.92,p=L.prev,from=p&&Math.abs(p.m-n.m)<=4&&Math.abs(p.end-t)<.005?p.m:0;
    kmLead(L,t,n.m,d,(n.s%4?.85:1)*[.22,.25,.28][st],from);
    if(st===2)kmSoft(L,t,n.m-12,d,.1,L.lead,'triangle');
    L.prev={m:n.m,end:t+n.d*s}}
  return len;
}
// the end of a match: a major fanfare for a win, a falling minor line for a loss
function kmStinger(L,t,win){
  const s=.1;
  if(win){[69,73,76,81].forEach((m,i)=>kmLead(L,t+i*s,m,s*.9,.24));kmLead(L,t+4*s,81,1.3,.26,0);kmCrash(L,t+4*s,.3);kmKick(L,t+4*s,.9);
    for(const m of [57,61,64,69])kmSoft(L,t+4*s,m,1.4,.05,L.pad);kmBass(L,t+4*s,45,1.3,.24)}
  else{[76,74,72,71].forEach((m,i)=>kmLead(L,t+i*2*s,m,s*1.8,.2));kmLead(L,t+8*s,69,1.2,.19,0);
    for(const m of [57,60,64])kmSoft(L,t+8*s,m,1.3,.045,L.pad);kmBass(L,t+8*s,45,1.2,.2)}
}

/* ---------- playing it live ---------- */
const KM={on:false,stage:0,pos:0,down:0,to:-1,next:0,L:null,timer:0,preview:0};
const kmStyle=()=>profile.snd.style==='classic'?'classic':'khan';
// which stage the fight is in right now
function kmWanted(){
  if(KM.preview)return 1;
  if(!profile.snd.adaptive||state!=='play'||boards.length!==2||!series||series.mode==='lesson')return 0;
  let w=moodState.level===2||moodState.finish?2:moodState.level===1?1:0;
  if((boards[0].time||0)>=75||stackDanger(boards[1])>=12)w=Math.max(w,1);
  if(series.target>1&&series.me===series.target-1&&series.foe===series.target-1)w=Math.max(w,1);
  return w;
}
// at each bar line: what the next bar plays (stage changes, the build-up bar, the crash)
function kmAdvance(want){
  let fill=false,crash=false;
  if(KM.to>=0){KM.stage=KM.to;KM.to=-1;KM.pos=0;crash=true}
  else if(want>KM.stage){fill=true;KM.to=want;KM.down=0}
  else if(want<KM.stage){if(++KM.down>=4){KM.stage--;KM.pos=0;KM.down=0}}
  else KM.down=0;
  const o={stage:KM.stage,sec:KM_PLAN[KM.stage][KM.pos>>3],bar:KM.pos&7,pass:KM.pos>>3,fill,crash};
  if(!fill)KM.pos=(KM.pos+1)&15;
  return o;
}
function kmTick(){
  if(!KM.on)return;
  if(!KM.preview&&(state==='title'||state==='result')){kmStop();return}   // back on the menus: silence, whatever the way out
  const c=audio.context,bus=audio.musicBus;if(!c||!bus)return;
  if(!KM.L)KM.L=kmLayers(c,bus);
  if(KM.next<c.currentTime)KM.next=c.currentTime+.06;               // the first bar, or back from a pause
  try{while(KM.next<c.currentTime+.3)KM.next+=kmBar(KM.L,KM.next,kmAdvance(kmWanted()))}catch(e){KM.on=false}
}
function kmStart(){
  if(KM.on)return;
  KM.on=true;KM.stage=kmWanted();KM.pos=0;KM.down=0;KM.to=-1;KM.next=0;KM.L=null;
  if(!KM.timer)KM.timer=setInterval(kmTick,60);
  kmTick();
}
function kmStop(fade){
  KM.on=false;KM.preview=0;
  const L=KM.L,c=audio.context;KM.L=null;
  if(L){try{if(c){L.out.gain.cancelScheduledValues(c.currentTime);L.out.gain.setTargetAtTime(0,c.currentTime,(fade||.25)/3)}else L.out.gain.value=0}catch(e){}
    setTimeout(()=>{try{L.out.disconnect()}catch(e){}},((fade||.25)+.4)*1000)}
}
// called when a match ends (50-match.js)
function kmEnd(win){
  if(kmStyle()!=='khan'||!profile.sound||profile.snd.music<=0)return;
  const c=audio.context,bus=audio.musicBus;if(!c||!bus)return;
  try{const L=kmLayers(c,bus);kmStinger(L,c.currentTime+.05,win);setTimeout(()=>{try{L.out.disconnect()}catch(e){}},3500)}catch(e){}
}
// a short taste of the chosen style from Settings → Sound, when no game is running
function kmPreview(){
  if(state==='play')return;
  audio.stopMusic();audio.setMuted(!profile.sound);
  if(kmStyle()==='khan'){KM.preview=1;kmStart()}else kmBase.start.call(audio);
  clearTimeout(kmPreview.t);kmPreview.t=setTimeout(()=>{if(state!=='play')audio.stopMusic()},6500);
}
// the recorded track stays for the Classic style
const kmBase={start:audio.startMusic,stop:audio.stopMusic};
audio.startMusic=function(){if(kmStyle()==='khan'){kmBase.stop.call(audio);kmStart()}else{kmStop();kmBase.start.call(audio)}};
audio.stopMusic=function(){kmStop();kmBase.stop.call(audio)};
