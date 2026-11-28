/* ---------- loop ---------- */
function step(dt){
  if(state!=='play')return;
  tick++;
  handling(dt);                                   // held buttons and keys (43-handling)
  if(actionTime>0)actionTime-=dt;
  for(const v of boards){v.time+=dt;v.slow=Math.max(0,v.slow-dt);for(const g of v.garbage)g.delay-=dt}
  const b=boards[0];
  // gravity starts gentle and speeds up every 20 seconds
  const fall=fallTime(b),calm=lessonOn();          // lessons: no gravity, no rival (45-lessons.js)
  if(!calm)b.fall+=dt;
  if(b.fall>=fall){b.fall-=fall;if(!hit(b,b.piece.m,b.piece.x,b.piece.y+1))move(b,0,1)}
  if(hit(b,b.piece.m,b.piece.x,b.piece.y+1)){b.grounded+=dt;if(b.grounded>=LOCK_DELAY)lock(b)}
  else b.grounded=0;
  if(state!=='play')return;
  if(!isOnline()&&!calm){aiClock+=dt;if(aiClock>=aiInterval()){aiClock=0;aiMove()}}
  flashTime=Math.max(0,flashTime-dt);
}
let raf;
function frame(now){
  const dt=Math.min((now-last)/1000,.1);last=now;acc+=dt;
  while(acc>=1/60){step(1/60);acc-=1/60}
  render();moodFrame(dt);raf=requestAnimationFrame(frame);
}
function unlockAudio(){audio.setMuted(!profile.sound);if(state==='play')audio.startMusic();else audio.stopMusic()}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){cancelAnimationFrame(raf);if(state==='play'&&!isOnline())pause()}
  else{
    last=performance.now();raf=requestAnimationFrame(frame);
    if(isOnline())Net.ping();                  // the match may have been decided while the app was away
    else if(Cloud.on()&&state==='title'&&Cloud.state!=='connecting')sync();
  }
});

