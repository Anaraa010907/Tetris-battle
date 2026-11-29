/* ================= Khan Blocks ================= */
/* ================= Khan Blocks ================= */
/* ================= Khan Blocks ================= */
const $=id=>document.getElementById(id);
const STRINGS=JSON.parse($('translations').textContent);
// "{@key}" inside a text is that language's text for key (the brand name, a title), so a rename is one edit
for(const L of Object.values(STRINGS))for(const k in L)L[k]=L[k].replace(/\{@(\w+)\}/g,(m,key)=>L[key]??m);

/* ---------- profile ---------- */
const AVATARS=['👑','◈','☾','⚡'];
// Control settings (Settings → Controls). das/arr in ms (arr 0 = straight to the wall), sdf = soft drop × gravity
// (0 = to the floor at once). Anything missing or invalid falls back to the default.
function ctlClean(v){
  v=v&&typeof v==='object'?v:{};
  const num=(x,lo,hi,d)=>Number.isFinite(x)&&x>=lo&&x<=hi?Math.round(x):d,bool=(x,d)=>typeof x==='boolean'?x:d,one=(x,list)=>list.includes(x)?x:list[0];
  // mode: 'both' (buttons + swipes), 'buttons' (no swipes on the board) or 'swipe' (buttons hidden).
  // Older saves only had buttons:false for hidden buttons, which is 'swipe'.
  const mode=['both','buttons','swipe'].includes(v.mode)?v.mode:v.buttons===false?'swipe':'both';
  return {das:num(v.das,50,300,170),arr:num(v.arr,0,100,50),sdf:one(v.sdf,[20,5,10,0]),sens:one(v.sens,['normal','low','high']),
    flick:bool(v.flick,true),mode,buttons:mode!=='swipe',gestures:mode!=='buttons',mirror:bool(v.mirror,false),size:one(v.size,['normal','large'])};
}
// Sound levels 0..100 and the music that follows the fight (46-sound.js)
function sndClean(v){
  v=v&&typeof v==='object'?v:{};
  const lv=(x,d)=>Number.isFinite(x)&&x>=0&&x<=100?Math.round(x/5)*5:d;
  return {music:lv(v.music,70),sfx:lv(v.sfx,80),voice:lv(v.voice,90),adaptive:typeof v.adaptive==='boolean'?v.adaptive:true,style:v.style==='classic'?'classic':'khan'};
}
const freshProfile=keep=>Object.assign({name:'NOMAD',avatar:'👑',rank:1000,wins:0,losses:0,coins:0,streak:0,lastClaim:'',account:null,
  theme:0,owned:[0],diff:1,lang:'mn',sound:true,vibration:true,powers:false,fmt:'single',ctl:ctlClean(),snd:sndClean()},keep||{});
let profile=freshProfile();
try{
  const saved=JSON.parse(localStorage.getItem('neon-duel')||'{}');
  if(saved&&typeof saved==='object'){
    if(typeof saved.lastClaim==='string')profile.lastClaim=saved.lastClaim;
    if(saved.account&&typeof saved.account.user==='string'&&typeof saved.account.hash==='string')
      profile.account={user:saved.account.user,hash:saved.account.hash,in:!!saved.account.in};
    if(typeof saved.name==='string')profile.name=saved.name.trim().slice(0,16)||'NOMAD';
    if(AVATARS.includes(saved.avatar))profile.avatar=saved.avatar;
    for(const k of ['rank','wins','losses','coins','streak'])if(Number.isFinite(saved[k]))profile[k]=Math.max(0,Math.floor(saved[k]));
    for(const k of ['sound','vibration','powers'])if(typeof saved[k]==='boolean')profile[k]=saved[k];
    for(const k of ['cloudClaim','cloudId'])if(typeof saved[k]==='string')profile[k]=saved[k];
    if(['mn','en'].includes(saved.lang))profile.lang=saved.lang;
    if([0,1,2].includes(saved.diff))profile.diff=saved.diff;
    if(['single','ft3'].includes(saved.fmt))profile.fmt=saved.fmt;
    if(Array.isArray(saved.owned))profile.owned=[0,...new Set(saved.owned.filter(v=>v===1||v===2))];
    if(profile.owned.includes(saved.theme))profile.theme=saved.theme;
    profile.ctl=ctlClean(saved.ctl);
    profile.snd=sndClean(saved.snd);
  }
}catch(e){}
function save(){try{localStorage.setItem('neon-duel',JSON.stringify(profile))}catch(e){}}
function t(k){return STRINGS[profile.lang]?.[k]||k}
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function translate(){
  document.documentElement.lang=profile.lang;
  document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
  $('language').textContent=profile.lang==='mn'?'EN':'МН';
  netView();
  $('outcome').textContent=t('resultTitle');
  document.querySelectorAll('[data-action]').forEach(el=>{if(STRINGS[profile.lang][el.dataset.action])el.setAttribute('aria-label',t(el.dataset.action))});
  $('sound').setAttribute('aria-label',t('soundLabel'));
  profileView();
}

