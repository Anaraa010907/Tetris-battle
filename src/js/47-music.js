/* ---------- Khan battle music: an original piano score built in code that climbs with the fight ----------
   Like a battle-royale soundtrack it moves in stages: 0 march (calm: piano alone, left hand oom-pah), 1 charge
   (stacks rising, a long game, the deciding game of a series: driving octaves, arpeggios, drums come in),
   2 final (someone near the top: the tune in octaves, galloping bass, full drums). A change waits for the
   next bar line; going up plays a one-bar build-up (tremolo, climbing arpeggio, snare roll), then a crash.
   Going down waits 4 bars. The tunes are our own: A-minor pentatonic melodies in a galloping horse rhythm.
   The piano is a set of modelled samples (src/assets/piano, made by tools/piano.py), one every 6 semitones,
   in a small room. A win ends on a major arpeggio and chord, a loss on a falling line. Settings → Sound can
   switch back to the classic recorded track (profile.snd.style). Runs on the game's AudioContext through
   the music bus (01-audio.js), so mute, levels and the background pause all apply. */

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
  {k:'----------------',s:'----------------',h:'----------------',fill:'----------------'},
  {k:'x-----x-x-------',s:'----x-------x---',h:'x-x-x-x-x-x-x-x-',fill:'----x-------xxxx'},
  {k:'x---x---x---x-x-',s:'----x-------x---',h:'xxoxxxoxxxoxxxox',fill:'----x---x-x-xxxx'},
];
// the left hand in each half bar: [step, R root / O octave / F fifth / C chord, length]
const KM_LEFT=[[[0,'R',4],[4,'C',3]],[[0,'R',2],[2,'O',2],[4,'R',2],[6,'O',2]],[[0,'R',1],[1,'R',1],[2,'O',2],[4,'R',1],[5,'R',1],[6,'O',2]]];
const KM_PIANO=[36,42,48,54,60,66,72,78,84,90];

/* ---------- instruments: piano samples through a small room, drums synthesised ---------- */
function kmLayers(c,dest){
  const L={c},lp=(f)=>{const x=c.createBiquadFilter();x.type='lowpass';x.frequency.value=f;return x};
  const comp=c.createDynamicsCompressor();comp.threshold.value=-16;comp.ratio.value=3;comp.attack.value=.01;comp.release.value=.2;
  const trim=c.createGain();trim.gain.value=.3;             // as loud as the classic track at the same Music level
  L.out=c.createGain();L.out.connect(comp);comp.connect(trim);trim.connect(dest);
  // a room: a stereo burst of decaying noise as the impulse response
  const n=Math.floor(c.sampleRate*1.3),ir=c.createBuffer(2,n,c.sampleRate);
  for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);let lo=0;for(let i=0;i<n;i++){lo+=(Math.random()*2-1-lo)*(.55-.4*i/n);d[i]=lo*Math.exp(-i/(c.sampleRate*.21))*(i<c.sampleRate*.012?0:1)}}
  L.room=c.createConvolver();L.room.buffer=ir;L.wet=c.createGain();L.wet.gain.value=.3;L.room.connect(L.wet);L.wet.connect(L.out);
  L.piano=c.createGain();L.piano.connect(L.out);L.piano.connect(L.room);
  L.lead=c.createGain();L.lead.connect(L.piano);
  L.left=c.createGain();const lf=lp(2200);L.left.connect(lf);lf.connect(L.piano);
  L.arp=c.createGain();const af=lp(3200);L.arp.connect(af);af.connect(L.piano);
  L.drum=c.createGain();L.drum.gain.value=.8;L.drum.connect(L.out);
  const bp=(type,f,q)=>{const x=c.createBiquadFilter();x.type=type;x.frequency.value=f;x.Q.value=q;x.connect(L.drum);return x};
  L.hatF=bp('highpass',7200,.7);L.snrF=bp('bandpass',1800,.8);L.crashF=bp('highpass',3500,.7);L.sweepF=bp('bandpass',400,2.5);
  L.noise=c.createBuffer(1,c.sampleRate,c.sampleRate);const d=L.noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  return L;
}
// one piano note: the nearest sample, shifted to pitch; the damper falls at the end of the note
const kmOffset={};
function kmPno(L,t,m,d,v,bus){
  const sm=KM_PIANO.reduce((a,b)=>Math.abs(b-m)<Math.abs(a-m)?b:a),buf=audio.buffer('p'+sm),c=L.c,g=c.createGain();
  g.connect(bus||L.lead);g.gain.setValueAtTime(v,t);g.gain.setTargetAtTime(0,t+d,.07);
  if(!buf){g.gain.setValueAtTime(v*.5,t);const o=c.createOscillator();o.type='triangle';o.frequency.value=kmHz(m);o.connect(g);o.start(t);o.stop(t+d+.4);return}
  if(kmOffset[sm]===undefined){const x=buf.getChannelData(0);let i=0;while(i<4000&&Math.abs(x[i])<.002)i++;kmOffset[sm]=i/buf.sampleRate}
  const s=c.createBufferSource();s.buffer=buf;s.playbackRate.value=Math.pow(2,(m-sm)/12);s.connect(g);s.start(t,kmOffset[sm]);s.stop(t+d+.45);
}
function kmNoise(L,t,dur,v,out,decay){const c=L.c,s=c.createBufferSource(),g=c.createGain();s.buffer=L.noise;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+(decay||dur));
  s.connect(g);g.connect(out);s.start(t,Math.random()*.5,dur+.05)}
function kmKick(L,t,v){const c=L.c,o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(46,t+.11);
  g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+.3);o.connect(g);g.connect(L.drum);o.start(t);o.stop(t+.32)}
function kmSnare(L,t,v){kmNoise(L,t,.16,v,L.snrF,.15);const g=L.c.createGain();g.connect(L.drum);g.gain.setValueAtTime(v*.6,t);g.gain.exponentialRampToValueAtTime(.001,t+.09);
  const o=L.c.createOscillator();o.type='triangle';o.frequency.setValueAtTime(195,t);o.frequency.exponentialRampToValueAtTime(140,t+.08);o.connect(g);o.start(t);o.stop(t+.1)}
const kmHat=(L,t,v,open)=>kmNoise(L,t,open?.16:.04,v,L.hatF,open?.15:.035);
const kmCrash=(L,t,v)=>kmNoise(L,t,1.2,v,L.crashF,1.15);
const kmLow=(r,lo)=>lo+((r-lo%12)+12)%12;                       // the chord root's note at or just above lo

/* ---------- one bar: o = {stage, sec, bar, pass, fill, crash}; returns its length in seconds ---------- */
function kmBar(L,t0,o){
  const st=o.stage,s=60/KM_BPM[st]/4,len=16*s,dr=KM_DRUM[st];
  L.wet.gain.setValueAtTime([.34,.26,.2][st],t0);
  if(o.crash)kmCrash(L,t0,.3);
  if(o.fill){
    // one bar of build-up on the dominant (E): left-hand tremolo, a climbing arpeggio, a snare roll and a sweep
    const climb=[52,56,59,64,56,59,64,68,59,64,68,71,64,68,71,76];
    for(let i=0;i<16;i++){const t=t0+i*s,k=i/15;
      kmPno(L,t,i%2?52:40,s*.95,.2+.25*k,L.left);
      if(i%4===0)kmKick(L,t,.6);
      if(i>=8||i%2===0)kmSnare(L,t,.1+.32*k);
      kmPno(L,t,climb[i],s*.95,.22+.2*k,L.arp)}
    const n=L.c.createBufferSource(),g=L.c.createGain();n.buffer=L.noise;n.loop=true;L.sweepF.frequency.setValueAtTime(300,t0);
    L.sweepF.frequency.exponentialRampToValueAtTime(7000,t0+len);g.gain.setValueAtTime(.01,t0);g.gain.linearRampToValueAtTime(.12,t0+len);g.gain.linearRampToValueAtTime(0,t0+len+.02);
    n.connect(g);g.connect(L.sweepF);n.start(t0);n.stop(t0+len+.05);
    return len;
  }
  const ch=KM_CH[o.sec][o.bar],last=o.bar===7,sn=last&&st?dr.fill:dr.s;
  for(let i=0;i<16;i++){const t=t0+i*s;
    if(dr.k[i]==='x')kmKick(L,t,.7);
    if(sn[i]==='x')kmSnare(L,t,i>=12&&last?.28+.05*(i-12):[.3,.36,.44][st]);
    if(dr.h[i]!=='-')kmHat(L,t,(i%4===2?1.3:1)*[.1,.1,.13][st],dr.h[i]==='o')}
  // the left hand and the arpeggio follow the two chords of the bar
  for(let h=0;h<2;h++){const c=ch[h],root=kmLow(c.r,40),th=t0+8*h*s,mid=kmLow(c.r,55);
    for(const [i,w,l] of KM_LEFT[st]){
      if(w==='C'){for(const iv of c.t)kmPno(L,th+i*s,mid+iv,l*s,.2,L.left);continue}
      kmPno(L,th+i*s,w==='O'?root+12:w==='F'?root+7:root,l*s*.95,[.42,.36,.36][st],L.left)}
    if(st||o.pass){const tones=c.t.map(iv=>kmLow(c.r,57)+iv).concat(kmLow(c.r,57)+12),order=st===2?[0,2,1,3]:[0,1,2,3];
      for(let i=0;i<8;i++)kmPno(L,th+i*s,tones[order[i%4]],s*.9,(i%2?.7:1)*(st===2?.2:st?.17:.12),L.arp)}}
  // the tune; in the final stage both hands play it in octaves
  for(const n of KM_MEL[o.sec][o.bar]){const t=t0+n.s*s,d=n.d*s*.95,v=(n.s%4?.85:1)*[.5,.52,.55][st];
    kmPno(L,t,n.m,d,v);if(st===2)kmPno(L,t,n.m-12,d,v*.6)}
  return len;
}
// the end of a match: a major arpeggio into a full chord for a win, a falling line into a low minor chord for a loss
function kmStinger(L,t,win){
  if(win){[57,61,64,69,73,76,81].forEach((m,i)=>kmPno(L,t+i*.065,m,.5,.32+.03*i,L.arp));const t2=t+7*.065;
    for(const m of [45,57,61,64,69,73,76,81])kmPno(L,t2,m,1.6,m<50?.45:.34);kmCrash(L,t2,.26);kmKick(L,t2,.7)}
  else{[76,74,72,71].forEach((m,i)=>kmPno(L,t+i*.2,m,.19,.42));const t2=t+.8;
    for(const m of [33,45,52,57,60,64,69])kmPno(L,t2,m,1.5,m<50?.4:.28)}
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
