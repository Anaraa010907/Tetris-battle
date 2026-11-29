/* ---------- sound of the match: announcer, music that follows the fight, sounds built in code ----------
   Announcer: short English calls for the big moves (T-spins, quads, back-to-back, combos, all clears,
   counters), the start, danger and the end. At most one call at a time; a bigger move cuts in.
   Music: speeds up (and rises a little in pitch) when your stack gets high or garbage is coming, with a
   heartbeat and a red pulse round the board; a little faster too when the rival is about to top out.
   Effects: combo steps climb a pentatonic scale, plus rotate, hold, drop, T-spin, garbage and KO sounds,
   all synthesised with Web Audio so they cost no download.
   Levels and the adaptive music switch live in profile.snd (Settings → Sound). */

const VOICES=['ready','go','triple','quad','tspin','tsmini','tss','tsd','tst','b2b','combo','combo2','combo3','allclear','counter','danger','game','win','lose','rankup','excellent'];
// how much each call matters: a more important call cuts in over a less important one that is playing
const VOICE_RANK={go:1,ready:1,danger:2,triple:3,combo:3,counter:4,quad:4,tspin:4,tsmini:3,tss:4,b2b:5,combo2:5,excellent:5,tsd:6,tst:7,combo3:7,allclear:8,game:9,win:9,lose:9,rankup:9};
const SOUND_LEVELS=()=>({music:profile.snd.music/100,sfx:profile.snd.sfx/100,voice:profile.snd.voice/100});
function applySound(){audio.setLevels(SOUND_LEVELS())}

/* ---------- announcer ---------- */
const sayState={until:0,rank:0,queue:[]};
function say(key){
  if(!profile.sound||profile.snd.voice<=0||!audio.has('v_'+key))return;
  const now=performance.now(),rank=VOICE_RANK[key]||1,busy=now<sayState.until;
  if(busy&&rank<=sayState.rank){if(sayState.queue.length<1&&rank>=4)sayState.queue.push(key);return}
  audio.play('v_'+key,{bus:'voice'});
  sayState.until=now+VOICE_LEN[key]*1000;sayState.rank=rank;sayState.queue=[];
}
// clip lengths in seconds, so a call is not cut off by the next one unless the next one matters more
const VOICE_LEN={ready:.7,go:.5,triple:.8,quad:.7,tspin:.8,tsmini:1.2,tss:1.25,tsd:1.35,tst:1.4,b2b:1.1,combo:.8,combo2:1.2,combo3:1.35,allclear:.9,counter:.7,danger:.7,game:.55,win:.85,lose:1.2,rankup:.75,excellent:.95};
function sayTick(){if(sayState.queue.length&&performance.now()>=sayState.until){const k=sayState.queue.shift();sayState.rank=0;say(k)}}
// lock() calls this for the player's own locks: what to call out, and the combo note
function soundLock(n,spin,pc,atk,b2b,combo,cancelled){
  if(n&&combo>0)comboNote(combo);
  if(spin)sfx('spin');
  let key='';
  if(pc)key='allclear';
  else if(spin===2)key=['tspin','tss','tsd','tst'][n]||'tst';
  else if(spin===1)key=n?'tsmini':'';
  else if(n===4)key='quad';
  else if(n===3)key='triple';
  if(key)say(key);
  if(n&&(n===4||spin)&&b2b>=1)sayState.queue=[b2b>=1?'b2b':''].filter(Boolean);      // "Back to Back!" right after
  if(n&&[3,6,9].includes(combo))say(combo>=9?'combo3':combo>=6?'combo2':'combo');
  if(atk>=8&&!pc)say('excellent');
  if(cancelled>=4)say('counter');
}

/* ---------- sounds built in code ---------- */
let noiseBuf=null;
function synth(fn){const c=audio.context,bus=audio.sfxBus;if(!c||!bus||profile.snd.sfx<=0)return;try{fn(c,bus,c.currentTime)}catch(e){}}
function sndTone(c,bus,t0,{f=440,f2=0,type='sine',dur=.15,vol=.3,attack=.005}){
  const o=c.createOscillator(),g=c.createGain();
  o.type=type;o.frequency.setValueAtTime(f,t0);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t0+dur);
  g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(vol,t0+attack);g.gain.exponentialRampToValueAtTime(.0001,t0+dur);
  o.connect(g);g.connect(bus);o.start(t0);o.stop(t0+dur+.02);
}
function sndNoise(c,bus,t0,{dur=.2,vol=.2,freq=800,q=.7,freq2=0}){
  if(!noiseBuf){noiseBuf=c.createBuffer(1,c.sampleRate,c.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
  const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
  s.buffer=noiseBuf;f.type='bandpass';f.Q.value=q;f.frequency.setValueAtTime(freq,t0);if(freq2)f.frequency.exponentialRampToValueAtTime(freq2,t0+dur);
  g.gain.setValueAtTime(vol,t0);g.gain.exponentialRampToValueAtTime(.0001,t0+dur);
  s.connect(f);f.connect(g);g.connect(bus);s.start(t0);s.stop(t0+dur+.02);
}
// Mongolian folk tunes are pentatonic; each combo step plays the next note up
const PENTA=[523.25,587.33,659.25,783.99,880,1046.5,1174.66,1318.51,1567.98,1760,2093];
function comboNote(step){
  const f=PENTA[Math.min(step-1,PENTA.length-1)];
  synth((c,bus,t)=>{sndTone(c,bus,t,{f,type:'triangle',dur:.32,vol:.22});sndTone(c,bus,t,{f:f*2,type:'sine',dur:.18,vol:.07})});
}
const SFX={
  rotate:(c,bus,t)=>sndTone(c,bus,t,{f:1250,f2:1500,type:'sine',dur:.035,vol:.05}),
  hold:(c,bus,t)=>sndNoise(c,bus,t,{dur:.16,vol:.12,freq:500,freq2:2400,q:1.2}),
  drop:(c,bus,t)=>{sndTone(c,bus,t,{f:150,f2:55,type:'sine',dur:.12,vol:.28});sndNoise(c,bus,t,{dur:.06,vol:.08,freq:300})},
  spin:(c,bus,t)=>{sndNoise(c,bus,t,{dur:.28,vol:.12,freq:900,freq2:5000,q:2});sndTone(c,bus,t+.05,{f:1567,type:'triangle',dur:.2,vol:.08});sndTone(c,bus,t+.12,{f:2093,type:'triangle',dur:.24,vol:.07})},
  warn:(c,bus,t)=>{sndTone(c,bus,t,{f:220,type:'square',dur:.09,vol:.05});sndTone(c,bus,t+.12,{f:220,type:'square',dur:.09,vol:.05})},
  rise:(c,bus,t)=>{sndNoise(c,bus,t,{dur:.3,vol:.18,freq:140,freq2:80,q:.8});sndTone(c,bus,t,{f:70,f2:45,type:'sine',dur:.3,vol:.2})},
  beat:(c,bus,t)=>{sndTone(c,bus,t,{f:62,f2:42,type:'sine',dur:.16,vol:.38});sndTone(c,bus,t+.19,{f:56,f2:40,type:'sine',dur:.14,vol:.26})},
  ko:(c,bus,t)=>{sndTone(c,bus,t,{f:90,f2:30,type:'sine',dur:.7,vol:.4});sndNoise(c,bus,t,{dur:.5,vol:.2,freq:400,freq2:60,q:.6})},
};
function sfx(name){if(SFX[name])synth(SFX[name])}

/* ---------- music that follows the fight ---------- */
// 0 calm, 1 tense, 2 danger (stack high or a lot of garbage coming), plus 'finish' when the rival is close
const moodState={level:0,rate:1,beat:0,danger:0,lastDanger:-99,ready:0,finish:false};
function stackDanger(b){if(!b)return 0;let top=b.cells.findIndex(r=>r.some(v=>v));if(top<0)top=H;return H-top+pendingRows(b,false)*.8}
function moodFrame(dt){
  sayTick();
  const playing=state==='play'&&boards.length===2&&!!series,calm=!playing||series.mode==='lesson';
  const me=calm?0:stackDanger(boards[0]),foe=calm?0:stackDanger(boards[1]);
  let lv=moodState.level;
  if(me>=15)lv=2;else if(me>=11)lv=Math.max(lv===2&&me>=13?2:1,1);else if(me<9)lv=0;else if(lv===2&&me<13)lv=1;
  if(calm)lv=0;
  if(lv===2&&moodState.level<2&&performance.now()-moodState.lastDanger>10000){say('danger');moodState.lastDanger=performance.now()}
  moodState.level=lv;moodState.finish=!calm&&lv===0&&foe>=15;
  // the music
  const adaptive=profile.snd.adaptive;
  const target=!adaptive?1:lv===2?1.14:lv===1?1.07:moodState.finish?1.05:1;
  const step=.25*dt;
  moodState.rate+=Math.max(-step,Math.min(step,target-moodState.rate));
  audio.musicRate(moodState.rate);
  // heartbeat and the red pulse in danger
  $('boards').classList.toggle('danger',adaptive&&lv===2);
  if(adaptive&&lv===2&&playing){moodState.beat-=dt;if(moodState.beat<=0){moodState.beat=.62;sfx('beat')}}else moodState.beat=0;
  // garbage turning ready: a short warning
  const ready=playing?pendingRows(boards[0],true):0;
  if(ready>moodState.ready&&ready>=3)sfx('warn');
  moodState.ready=ready;
}

/* ---------- Settings → Sound ---------- */
function soundDialog(back){
  const s=profile.snd,row=(k)=>'<label class="crange"><span><b>'+esc(t('snd_'+k))+'</b><i id="snd'+k+'Val">'+s[k]+'%</i></span><input type="range" id="snd'+k+'" min="0" max="100" step="5" value="'+s[k]+'"></label>';
  modal('<span class="eyebrow">'+esc(t('settings'))+'</span><h2>'+esc(t('sndTitle'))+'</h2><div class="ctl">'
    +row('music')+'<button class="ctog" id="sndStyle"><span>'+esc(t('sndStyle'))+'</span><b>'+esc(t(s.style==='classic'?'sndClassic':'sndKhan'))+'</b></button>'
    +row('sfx')+row('voice')
    +'<button class="ctog" id="sndAdaptive"><span>'+esc(t('sndAdaptive'))+'</span><b>'+esc(t(s.adaptive?'on':'off'))+'</b></button>'
    +'<p class="muted small">'+esc(t('sndAdaptiveNote'))+'</p>'
    +'<div class="row"><button style="flex:1" id="sndTest">'+esc(t('sndTest'))+'</button><button class="primary" style="flex:1" id="sndDone">'+esc(t('done'))+'</button></div></div>');
  for(const k of ['music','sfx','voice'])$('snd'+k).oninput=e=>{profile.snd=sndClean(Object.assign({},profile.snd,{[k]:+e.target.value}));save();applySound();$('snd'+k+'Val').textContent=profile.snd[k]+'%'};
  // Music style: the Khan battle score built in code (47-music.js) or the classic recorded track; a short taste plays
  $('sndStyle').onclick=()=>{profile.snd=sndClean(Object.assign({},profile.snd,{style:profile.snd.style==='classic'?'khan':'classic'}));save();soundDialog(back);
    if(state==='play'){audio.stopMusic();audio.startMusic()}else kmPreview()};
  $('sndAdaptive').onclick=()=>{profile.snd=sndClean(Object.assign({},profile.snd,{adaptive:!profile.snd.adaptive}));save();soundDialog(back)};
  $('sndTest').onclick=()=>{unlockAudio();comboNote(3);setTimeout(()=>say('tsd'),150)};
  $('sndDone').onclick=back||closeModal;
}
// settings() calls this: the Sound entry, next to vibration
function soundSettings(back){
  if(!$('vibrate'))return;
  $('vibrate').insertAdjacentHTML('beforebegin','<button id="sndBtn">'+esc(t('sndTitle'))+'</button>');
  $('sndBtn').onclick=()=>soundDialog(back);
}
applySound();
