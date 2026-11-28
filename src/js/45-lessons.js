/* ---------- lessons: the first-run tutorial and Help → Lessons ----------
   Ten short hands-on lessons on a real board: moving, rotating, holding, quads, T-spin doubles and triples,
   combos, back-to-back, all clears and cancelling garbage. Each one starts with a card that says what the move
   is worth, then the player does it with the coach (44-coach.js) pointing at the spot and the keys. No gravity,
   no rival, no coins or rating. Progress and the first-run flag live in their own localStorage keys.

   First run: pick a control style (buttons, swipes or both), then the lessons are offered. Both can be
   reopened from Settings and from the Help button on the home screen. */

// Boards are written top to bottom, aligned to the floor: x = filled, . = empty. Pieces: first is the current
// one, the rest are the queue. pick(e): a lock the coach should point at; goal(e): the lock that passes.
// Every board keeps a bottom row with a gap that is not cleared, so no lesson turns into an all clear by accident.
const LESSONS=[
  {id:'move',  rows:['xxx....xxx','xx.xxxxxxx'],pieces:'IOTLJSZ',max:1,pick:e=>e.n>=1,goal:e=>e.n>=1},
  {id:'rotate',rows:['xxx...xxxx','xxxx.xxxxx','xxxxxxx.xx'],pieces:'TOILJSZ',max:1,pick:e=>e.n>=2,goal:e=>e.n>=2},
  {id:'hold',  rows:['xxxxxxxxx.','xxxxxxxxx.','xxxxx.xxxx'],pieces:'SIOTLJZ',max:1,pick:e=>e.n>=2,goal:(e,s)=>s.held&&e.n>=2},
  {id:'quad',  rows:['xxxxxxxxx.','xxxxxxxxx.','xxxxxxxxx.','xxxxxxxxx.','xxxxx.xxxx'],pieces:'IOTLJSZ',max:1,pick:e=>e.n===4,goal:e=>e.n===4},
  {id:'tsd',   rows:['...x......','xxx...xxxx','xxxx.xxxxx','xxxxxxx.xx'],pieces:'TOILJSZ',max:1,pick:e=>e.spin===2&&e.n===2,goal:e=>e.spin===2&&e.n===2},
  {id:'tst',   rows:['...xx.....','....x.....','xxx.xxxxxx','xx..xxxxxx','xxx.xxxxxx','xxxxxxx.xx'],pieces:'TOILJSZ',max:1,pick:e=>e.spin===2&&e.n===3,goal:e=>e.spin===2&&e.n===3},
  {id:'combo', rows:['xxxxxxxx..','xxxxxxxx..','xxxxxxxx..','xxxxxxxx..','xxxxxxxx..','xxxxxxxx..','x.xxxxxxxx'],pieces:'OOOIJLT',max:3,pick:e=>e.n>=2,goal:e=>e.combo>=2},
  {id:'b2b',   rows:Array(8).fill('xxxxxxxxx.').concat('xxxxx.xxxx'),pieces:'IIOTLJS',max:2,pick:e=>e.n===4,goal:e=>e.n===4&&e.b2b>=1},
  {id:'pc',    rows:['xxxxxxxx..','xxxxxxxx..'],pieces:'OITLJSZ',max:1,pick:e=>e.pc,goal:e=>e.pc},
  {id:'cancel',rows:['xxxxxxxxx.','xxxxxxxxx.','xxxxxxxxx.','xxxxxxxxx.','xxxxx.xxxx'],pieces:'IOTLJSZ',max:1,garbage:4,pick:e=>e.n===4,goal:e=>e.n===4&&pendingRows(boards[0],false)===0}];
const PIECE_CH='IOTSZJL';
let lesson=null;                                   // {i, used, held, done} while a lesson is on
const lessonsDone=()=>{try{const v=JSON.parse(localStorage.getItem('kb-lessons')||'[]');return Array.isArray(v)?v.filter(x=>LESSONS.some(L=>L.id===x)):[]}catch(e){return []}};
function lessonMark(id){const d=lessonsDone();if(!d.includes(id)){d.push(id);lsSet('kb-lessons',JSON.stringify(d))}}
const onboarded=()=>lsGet('kb-onboarded')==='1';

function lessonCells(L){
  const g=Array.from({length:H},emptyRow);
  L.rows.forEach((row,i)=>{const y=H-L.rows.length+i;for(let x=0;x<W;x++)if(row[x]==='x')g[y][x]=(x*2+y*3)%7+1});
  return g;
}
// Put a lesson's board, pieces and incoming garbage on board b
function lessonBoard(b,L){
  const ids=[...L.pieces].map(ch=>PIECE_CH.indexOf(ch));
  b.cells=lessonCells(L);b.garbage=L.garbage?[{rows:L.garbage,hole:4,delay:9999}]:[];
  b.combo=-1;b.b2b=-1;b.hold=-1;b.canHold=true;b.dead=false;b.pieces=0;b.attack=0;b.lines=0;b.garbageCleared=0;
  b.queue=ids.slice(1);refill(b);place(b,ids[0]);
}
// The lock a lesson wants from where the piece is now: the easiest place that does the lesson's move
// (holding first if that is the way). Null if none can (the coach then falls back to its own plan).
function lessonPlan(b,L,state){
  const p=b.piece;if(!p||!L)return null;
  const st={combo:b.combo,b2b:b.b2b,garbage:b.garbage},opts=[{id:p.id,start:{r:p.r,x:p.x,y:p.y,rot:b.lastRot?1:0,k:b.lastKick||0},hold:false}];
  if(b.canHold){const hid=b.hold>=0?b.hold:b.queue[0];if(hid!==p.id)opts.push({id:hid,start:spawnState(hid),hold:true})}
  let best=null;
  for(const o of opts)for(const f of coachReach(b.cells,o.id,o.start)){
    const e=coachLock(b.cells,f,st);if(!e||e.dead||!L.pick(e,state||{}))continue;
    const cost=f.moves.length+(o.hold?.5:0);
    if(!best||cost<best.cost)best={cost,f,e,o};
  }
  if(!best)return null;
  const {f,e,o}=best;
  return {id:f.id,r:f.r,x:f.x,y:f.y,spin:f.spin,hold:o.hold,moves:f.moves,n:e.n,atk:e.atk,pc:e.pc,b2b:e.b2b,combo:e.combo,label:coachLabel(e)};
}
const lessonOn=()=>!!lesson&&!!series&&series.mode==='lesson';

/* ---------- what the lesson shows while you play ---------- */
// The rival does not move in a lesson, so what you send rises on its board at once (after the orb lands),
// with a "+N" pop: you see your attack hit.
function rivalTakes(){
  const r=boards[1];if(!r)return;
  const rows=r.garbage.reduce((s,g)=>s+g.rows,0);if(!rows)return;
  const list=r.garbage.splice(0);
  setTimeout(()=>{
    if(!lessonOn())return;
    let top=r.cells.findIndex(row=>row.some(v=>v));if(top<0)top=H;
    if(top-rows<3)r.cells=Array.from({length:H},emptyRow);       // keep the dummy rival alive
    for(const g of list)for(let i=0;i<g.rows;i++){r.cells.shift();const row=Array(W).fill(8);row[g.hole]=0;r.cells.push(row)}
    const pop=$('rivalHit');pop.textContent='+'+rows;pop.hidden=false;pop.className='';void pop.offsetWidth;pop.className='show';
    clearTimeout(rivalTakes.t);rivalTakes.t=setTimeout(()=>{pop.hidden=true},1400);
  },450);
}
// The next move of the coach's plan, shown two ways: the matching on-screen button glows (buttons and both
// styles), and a finger on the board acts out the swipe or tap (swipes and both styles).
const GUIDE_BTN={L:'left',R:'right',C:'rotate',A:'ccw',D:'soft',H:'hard'};
function guideStep(plan){
  if(!plan)return '';
  if(plan.hold)return 'hold';
  const mv=plan.moves;
  if(!mv.length||(mv.length===1&&mv[0]==='D'))return 'H';           // only the drop is left: that is the hard drop
  return mv[0];
}
let guideShown='';
function lessonGuide(plan){
  const step=lessonOn()&&state==='play'?guideStep(plan):'',mode=profile.ctl.mode,b=boards[0];
  const key=step+'|'+mode+'|'+(b&&b.piece?b.piece.x+','+b.piece.r:'');
  if(key===guideShown)return;
  guideShown=key;
  document.querySelectorAll('#controls .coach-next,#holdBtn.coach-next').forEach(e=>e.classList.remove('coach-next'));
  const hand=$('coachHand');
  if(!step){hand.hidden=true;return}
  if(mode!=='swipe'){const el=step==='hold'?$('holdBtn'):document.querySelector('#controls [data-action='+GUIDE_BTN[step]+']');if(el)el.classList.add('coach-next')}
  if(mode==='buttons'){hand.hidden=true;return}
  // where the finger acts: over the piece for slides and drops, on the screen side for taps
  const p=b.piece,w=p.m[0].length,cx=step==='C'?210:step==='A'?70:Math.max(40,Math.min(240,(p.x+w/2)*28));
  hand.style.left=cx+'px';hand.style.top=(step==='hold'?300:step==='H'||step==='D'?150:200)+'px';
  hand.className='g-'+step;hand.querySelector('span').textContent=t('g_'+step);hand.hidden=false;
}

/* ---------- running a lesson ---------- */
function startLesson(i){
  const L=LESSONS[i];if(!L)return;
  lesson={i,used:0,held:false,done:false};
  series=newSeries('lesson',1);
  startRound();
  lessonBoard(boards[0],L);
  coachCache.key='';
  $('vs').textContent=t('lessonTag');
  $('lessonStep').textContent=t('lessonWord')+' '+(i+1)+' / '+LESSONS.length;
  $('lessonTitle').textContent=t('ls_'+L.id);
  $('lessonGoal').textContent=t('ls_'+L.id+'_goal');
  $('lessonTries').textContent='';
  $('rivalName').textContent=t('lessonRival');$('rivalHit').hidden=true;
}
// lock() calls this after every lock in a lesson, with what the lock did
function lessonLock(e){
  const L=LESSONS[lesson.i],b=boards[0];
  lesson.used++;
  rivalTakes();
  if(b.hold>=0)lesson.held=true;
  if(L.goal(e,lesson)){
    lesson.done=true;state='over';lessonMark(L.id);
    setTimeout(()=>{if(lessonOn()&&lesson.done)lessonWin()},950);
    return;
  }
  if(lesson.used>=L.max||b.dead){
    state='over';showAction(t('lessonAgain'),t('ls_'+L.id+'_goal'),'');
    $('lessonTries').textContent=t('lessonRetry');
    setTimeout(()=>{if(!lessonOn())return;lessonBoard(boards[0],L);lesson.used=0;lesson.held=false;coachCache.key='';$('lessonTries').textContent='';state='play'},1100);
  }
}
function lessonWin(){
  const i=lesson.i,L=LESSONS[i],last=i===LESSONS.length-1;
  state='pause';audio.stopMusic();
  modal('<span class="eyebrow">'+esc(t('lessonWord')+' '+(i+1)+' / '+LESSONS.length)+'</span><h2>'+esc(t('lessonGood'))+'</h2>'
    +'<p>'+esc(t('ls_'+L.id+'_win'))+'</p>'
    +(last?'<p class="muted">'+esc(t('lessonAllDone'))+'</p>':'')
    +'<div class="stack">'+(last?'<button class="primary" id="lsTable">'+esc(t('atkTable'))+'</button><button id="lsPlay">'+esc(t('lessonPlayAi'))+'</button>'
      :'<button class="primary" id="lsNext">'+esc(t('lessonNext'))+'</button>')
    +'<button id="lsAgain">'+esc(t('lessonRepeat'))+'</button><button id="lsQuit">'+esc(t('lessonQuit'))+'</button></div>');
  if(last){$('lsTable').onclick=()=>{leaveMatch();attackTable(()=>helpMenu())};$('lsPlay').onclick=()=>{closeModal();startPractice()}}
  else $('lsNext').onclick=()=>lessonIntro(i+1);
  $('lsAgain').onclick=()=>{closeModal();startLesson(i)};
  $('lsQuit').onclick=()=>{closeModal();leaveMatch()};
}
// The card before a lesson: what the move is, what it sends, and a picture of the board with the target
function lessonIntro(i,back){
  const L=LESSONS[i];if(!L){leaveMatch();helpMenu();return}
  if(state==='play'||state==='over'||state==='pause'){if(series)leaveMatch()}
  const key=profile.ctl.mode==='buttons'?'_btn':profile.ctl.mode==='swipe'?'_swipe':'';
  const how=L.id==='move'||L.id==='rotate'||L.id==='hold'?t('ls_'+L.id+'_how'+key):'';
  modal('<span class="eyebrow">'+esc(t('lessonWord')+' '+(i+1)+' / '+LESSONS.length)+'</span><h2>'+esc(t('ls_'+L.id))+'</h2>'
    +'<canvas id="lsArt" width="'+200*SKIN_SCALE+'" height="'+(Math.max(5,L.rows.length+2)*20*SKIN_SCALE)+'" aria-hidden="true"></canvas>'
    +'<p>'+esc(t('ls_'+L.id+'_text'))+'</p>'+(how?'<p class="muted small">'+esc(how)+'</p>':'')
    +'<p class="lsgoal"><b>'+esc(t('lessonGoalWord'))+':</b> '+esc(t('ls_'+L.id+'_goal'))+'</p>'
    +'<div class="stack"><button class="primary" id="lsStart">'+esc(t('lessonStart'))+'</button>'
    +'<div class="row"><button style="flex:1" id="lsSkip">'+esc(t('lessonSkip'))+'</button><button style="flex:1" id="lsBack">'+esc(t('back'))+'</button></div></div>');
  lessonArt($('lsArt'),L);
  $('lsStart').onclick=()=>{closeModal();startLesson(i)};
  $('lsSkip').onclick=()=>i<LESSONS.length-1?lessonIntro(i+1,back):attackTable(back||(()=>helpMenu()));
  $('lsBack').onclick=back||(()=>helpMenu());
}
// A small picture of the lesson board with the target outlined
function lessonArt(cv,L){
  if(!cv)return;
  const c=cv.getContext('2d'),s=20,rows=cv.height/SKIN_SCALE/s,b=makeBoard(1);
  lessonBoard(b,L);
  const plan=lessonPlan(b,L,{held:false});
  c.setTransform(SKIN_SCALE,0,0,SKIN_SCALE,0,0);
  c.fillStyle='#050a18';c.fillRect(0,0,W*s,rows*s);
  c.translate(0,-(H-rows)*s);
  c.strokeStyle='#ffffff10';c.lineWidth=1;
  for(let x=1;x<W;x++){c.beginPath();c.moveTo(x*s,(H-rows)*s);c.lineTo(x*s,H*s);c.stroke()}
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(b.cells[y][x])tile(c,x*s,y*s,s,b.cells[y][x]);
  if(plan){
    const m=ROT[plan.id][plan.r];
    c.globalAlpha=.55;
    for(let r=0;r<m.length;r++)for(let x=0;x<m[r].length;x++)if(m[r][x])tile(c,(plan.x+x)*s,(plan.y+r)*s,s,plan.id+1);
    c.globalAlpha=1;coachDraw(c,s,plan);
  }
}

/* ---------- Help: lessons, attack table, basics, control style ---------- */
function helpMenu(back){
  const done=lessonsDone(),me=()=>helpMenu(back);
  modal('<span class="eyebrow">'+esc(t('help'))+'</span><h2>'+esc(t('helpTitle'))+'</h2>'
    +'<p class="muted">'+esc(t('helpNote').replace('{n}',done.length).replace('{all}',LESSONS.length))+'</p>'
    +'<div class="lslist">'+LESSONS.map((L,i)=>'<button data-ls="'+i+'"'+(done.includes(L.id)?' class="done"':'')+'><span>'+(i+1)+'</span><b>'+esc(t('ls_'+L.id))+'</b><i>'+(done.includes(L.id)?'✓':'›')+'</i></button>').join('')+'</div>'
    +'<div class="stack"><button id="hTable">'+esc(t('atkTable'))+'</button><button id="hBasics">'+esc(t('helpBasics'))+'</button>'
    +'<button id="hMode">'+esc(t('ctlMode')+': '+t('mode_'+profile.ctl.mode))+'</button><button id="hBack">'+esc(t(back?'back':'done'))+'</button></div>');
  document.querySelectorAll('[data-ls]').forEach(b=>b.onclick=()=>lessonIntro(+b.dataset.ls,me));
  $('hTable').onclick=()=>attackTable(me);
  $('hBasics').onclick=()=>tutorial(0,me);
  $('hMode').onclick=()=>ctlChooser(me);
  $('hBack').onclick=back||closeModal;
}
// What each clear sends (the same numbers as attackFor in 40-rules.js)
function attackTable(back){
  const row=(name,val,cls)=>'<tr'+(cls?' class="'+cls+'"':'')+'><td>'+name+'</td><td>'+val+'</td></tr>';
  const b2b1=attackFor(4,0,1,0,false)-4;
  modal('<span class="eyebrow">'+esc(t('help'))+'</span><h2>'+esc(t('atkTable'))+'</h2>'
    +'<table class="atk"><thead><tr><th>'+esc(t('atkClear'))+'</th><th>'+esc(t('atkSends'))+'</th></tr></thead><tbody>'
    +row('SINGLE · 1',attackFor(1,0,-1,0,false))+row('DOUBLE · 2',attackFor(2,0,-1,0,false))+row('TRIPLE · 3',attackFor(3,0,-1,0,false))
    +row('QUAD · 4',attackFor(4,0,0,0,false),'hi')
    +row('T-SPIN MINI · 1–2','0–'+attackFor(2,1,0,0,false))
    +row('T-SPIN SINGLE',attackFor(1,2,0,0,false),'hi')+row('T-SPIN DOUBLE',attackFor(2,2,0,0,false),'hi')+row('T-SPIN TRIPLE',attackFor(3,2,0,0,false),'hi')
    +row('B2B','+'+b2b1+' → +2 → +3')+row('COMBO',esc(t('atkCombo')))+row('ALL CLEAR','+'+PC_BONUS,'hi')
    +'</tbody></table>'
    +'<p class="muted small">'+esc(t('atkNote'))+'</p>'
    +'<button class="primary wide" id="atkDone">'+esc(t(back?'back':'done'))+'</button>');
  $('atkDone').onclick=back||closeModal;
}
// Control style: on-screen buttons, swipes anywhere, or both. First run shows it before the lessons.
function ctlChooser(back,first){
  const cur=profile.ctl.mode,opt=(v,icon)=>'<button class="modecard'+(v===cur&&!first?' on':'')+'" data-mode="'+v+'"><span class="mi">'+icon+'</span><b>'+esc(t('mode_'+v))+'</b><i>'+esc(t('mode_'+v+'_d'))+'</i></button>';
  modal((first?'<span class="eyebrow">'+esc(t('welcomeEyebrow'))+'</span>':'<span class="eyebrow">'+esc(t('settings'))+'</span>')
    +'<h2>'+esc(t(first?'welcomeTitle':'ctlMode'))+'</h2><p class="muted">'+esc(t('ctlModeNote'))+'</p>'
    +'<div class="modes">'+opt('buttons','<svg viewBox="0 0 48 32"><rect x="2" y="8" width="12" height="16" rx="3"/><rect x="18" y="8" width="12" height="16" rx="3"/><rect x="34" y="8" width="12" height="16" rx="3"/></svg>')
    +opt('swipe','<svg viewBox="0 0 48 32"><path d="M8 16h30m-6-6 6 6-6 6M24 4v20"/><circle cx="24" cy="26" r="3"/></svg>')
    +opt('both','<svg viewBox="0 0 48 32"><rect x="4" y="18" width="10" height="10" rx="2"/><rect x="19" y="18" width="10" height="10" rx="2"/><rect x="34" y="18" width="10" height="10" rx="2"/><path d="M10 8h28m-5-5 5 5-5 5"/></svg>')+'</div>'
    +(first?'':'<button class="wide" id="modeBack">'+esc(t('back'))+'</button>'));
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{
    profile.ctl=ctlClean(Object.assign({},profile.ctl,{mode:b.dataset.mode}));save();applyControls();
    if(first){lsSet('kb-onboarded','1');welcomeLessons()}else back();
  });
  if(!first)$('modeBack').onclick=back;
}
function welcomeLessons(){
  modal('<span class="eyebrow">'+esc(t('welcomeEyebrow'))+'</span><h2>'+esc(t('welcomeLessons'))+'</h2><p>'+esc(t('welcomeLessonsText'))+'</p>'
    +'<div class="stack"><button class="primary" id="wlStart">'+esc(t('lessonStart'))+'</button><button id="wlLater">'+esc(t('later'))+'</button></div>'
    +'<p class="muted small">'+esc(t('welcomeLater'))+'</p>');
  $('wlStart').onclick=()=>lessonIntro(0);
  $('wlLater').onclick=closeModal;
}
// settings() calls this: the control style and the Help entries
function lessonSettings(back){
  if(!$('privacy'))return;
  $('privacy').insertAdjacentHTML('beforebegin','<button id="setMode">'+esc(t('ctlMode')+': '+t('mode_'+profile.ctl.mode))+'</button><button id="setHelp">'+esc(t('helpTitle'))+'</button>');
  $('setMode').onclick=()=>ctlChooser(back);
  $('setHelp').onclick=()=>helpMenu(back);
}
// the Skip button in the lesson box beside the board
$('lessonSkip').onclick=()=>{
  if(!lessonOn())return;
  const i=lesson.i;
  if(i<LESSONS.length-1)lessonIntro(i+1);else{leaveMatch();attackTable(()=>helpMenu())}
};
