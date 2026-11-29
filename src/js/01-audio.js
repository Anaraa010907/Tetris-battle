// Game audio on one AudioContext.
//
// Every sound effect is decoded once, at load, into an AudioBuffer; playing it
// starts a cheap AudioBufferSourceNode. Creating an Audio element per sound
// makes the phone parse and decode the file again on every hit, and at ten
// sounds a second that alone stalls frames. Music is a single looping element.
//
// Tokens are replaced by base64 data URLs when the artifact is built, and a
// failed optional sound becomes an empty string. The bytes are read straight
// out of the data URL, since the artifact has no network access.
//
// Music and voice lines are carried at the end of the built file so a game
// that starts from a script at the end of <body> is playable before they have
// downloaded. Until the page is parsed their tokens read as a short silent
// clip; the build swaps the real audio into `new Audio(...)` elements and
// `decodeAudioData` calls on its own, so nothing here has to wait for them.
function createAudio({ sounds = {}, music = '', musicVolume = 0.5, maxVoices = 12, minGap = 0.06 } = {}) {
  const Context = window.AudioContext || window.webkitAudioContext;
  const ctx = Context ? new Context() : null; // starts suspended until a gesture
  const master = ctx ? ctx.createGain() : null;
  if (master) master.connect(ctx.destination);
  // Buses under the master: effects, the announcer's voice and music built in code (47-music.js), each with its own volume
  const buses = {};
  if (ctx) for (const name of ['sfx', 'voice', 'music']) { buses[name] = ctx.createGain(); buses[name].connect(master); }
  let musicLevel = 1;
  const buffers = {};
  const lastStart = {};
  let voices = 0;
  let muted = false;
  let musicWanted = false;

  function bytesFromDataUrl(url) {
    const binary = atob(url.slice(url.indexOf(',') + 1));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer;
  }

  for (const [name, url] of Object.entries(sounds)) {
    if (!ctx || !url || !url.startsWith('data:')) continue; // failed optional sound: stay silent
    try {
      // Callback form also works on older iOS Safari.
      const decoding = ctx.decodeAudioData(bytesFromDataUrl(url), (buffer) => { buffers[name] = buffer; }, () => {});
      if (decoding && decoding.catch) decoding.catch(() => {}); // modern browsers also reject the promise
    } catch (_) { /* undecodable: stay silent */ }
  }

  // Created once, never per play, and kept in the document: the host mutes the
  // game by scanning audio and video elements, and a detached element escapes
  // that scan. Contexts are muted by the host without any help.
  const track = music ? new Audio(music) : null;
  if (track) {
    track.loop = true;
    track.volume = musicVolume;
    track.hidden = true;
    (document.body || document.documentElement).append(track);
  }

  function audible() { return !muted && !document.hidden; }

  // Browsers only start audio from a gesture, and iOS can suspend the context
  // again after a call or Siri, so every gesture re-checks it (cheap when running).
  function unlock() {
    if (!audible()) return;
    if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
    if (track && track.paused && musicWanted) track.play().catch(() => {});
  }
  // A touch pointerdown is not a user activation; pointerup, touchend and click are.
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
    addEventListener(type, unlock, { capture: true, passive: true });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (ctx) ctx.suspend().catch(() => {});
      if (track) track.pause();
    } else {
      unlock();
    }
  });

  return {
    // play('hit') or play('coin', { volume: 0.6, rate: 1 + Math.random() * 0.1 })
    play(name, { volume = 1, rate = 1, bus = 'sfx' } = {}) {
      const buffer = buffers[name];
      if (!buffer || !audible() || ctx.state !== 'running' || voices >= maxVoices) return;
      const now = ctx.currentTime;
      if (now - (lastStart[name] ?? -Infinity) < minGap) return; // a burst of hits is one sound
      lastStart[name] = now;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      let output = source;
      if (volume !== 1) {
        const gain = ctx.createGain();
        gain.gain.value = volume;
        source.connect(gain);
        output = gain;
      }
      output.connect(buses[bus] || master);
      voices++;
      source.onended = () => { voices--; };
      source.start();
    },
    startMusic() {
      musicWanted = true;
      if (track && audible()) track.play().catch(() => {});
    },
    stopMusic() {
      musicWanted = false;
      if (track) track.pause();
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 1;
      // Pause rather than write track.muted, which belongs to the host's mute.
      if (track && muted) track.pause();
      if (!muted) unlock();
    },
    get muted() { return muted; },
    // Levels 0..1 for the music, the effects and the voice (Settings → Sound)
    setLevels({ music = 1, sfx = 1, voice = 1 } = {}) {
      musicLevel = music;
      if (track) track.volume = Math.max(0, Math.min(1, musicVolume * music));
      if (buses.sfx) buses.sfx.gain.value = sfx;
      if (buses.voice) buses.voice.gain.value = voice;
      if (buses.music) buses.music.gain.value = music;
    },
    // Music speed for the moment of the match: above 1 it also rises in pitch, like an arcade "hurry up"
    musicRate(rate) {
      if (!track) return;
      track.preservesPitch = false; track.mozPreservesPitch = false; track.webkitPreservesPitch = false;
      if (Math.abs(track.playbackRate - rate) > 0.001) track.playbackRate = rate;
    },
    get musicRateNow() { return track ? track.playbackRate : 1; },
    // For sounds built in code (46-sound.js): the context and the effects bus, null without Web Audio
    get context() { return ctx && audible() && ctx.state === 'running' ? ctx : null; },
    get sfxBus() { return buses.sfx || null; },
    get musicBus() { return buses.music || null; },
    has(name) { return !!buffers[name]; },
    // a decoded sound, for instruments built from samples (the piano in 47-music.js)
    buffer(name) { return buffers[name] || null; },
    get status(){return {decodedSounds:Object.keys(buffers),contextState:ctx?.state,musicPaused:track?.paused,musicDuration:track?.duration,musicLoop:track?.loop,muted,voices}} ,
  };
}

// Usage: the sounds map holds the exact tokens the audio tools returned, as
// string literals, so the build can replace them with data URLs.
// const audio = createAudio({ sounds: { hit: HIT_TOKEN, coin: COIN_TOKEN }, music: THEME_TOKEN });
// startButton.addEventListener('click', () => { audio.startMusic(); loop.start(); });
// muteButton.addEventListener('click', () => audio.setMuted(!audio.muted));
// audio.play('hit');

// announcer calls (46-sound.js): short English voice clips, about 150 KB together
const audio=createAudio({sounds:{lock:'@@asset sfx/lock.mp3@@',clear:'@@asset sfx/clear.mp3@@',v_ready:'@@asset voice/ready.mp3@@',v_go:'@@asset voice/go.mp3@@',v_triple:'@@asset voice/triple.mp3@@',v_quad:'@@asset voice/quad.mp3@@',v_tspin:'@@asset voice/tspin.mp3@@',v_tsmini:'@@asset voice/tsmini.mp3@@',v_tss:'@@asset voice/tss.mp3@@',v_tsd:'@@asset voice/tsd.mp3@@',v_tst:'@@asset voice/tst.mp3@@',v_b2b:'@@asset voice/b2b.mp3@@',v_combo:'@@asset voice/combo.mp3@@',v_combo2:'@@asset voice/combo2.mp3@@',v_combo3:'@@asset voice/combo3.mp3@@',v_allclear:'@@asset voice/allclear.mp3@@',v_counter:'@@asset voice/counter.mp3@@',v_danger:'@@asset voice/danger.mp3@@',v_game:'@@asset voice/game.mp3@@',v_win:'@@asset voice/win.mp3@@',v_lose:'@@asset voice/lose.mp3@@',v_rankup:'@@asset voice/rankup.mp3@@',v_excellent:'@@asset voice/excellent.mp3@@',p36:'@@asset piano/p36.mp3@@',p42:'@@asset piano/p42.mp3@@',p48:'@@asset piano/p48.mp3@@',p54:'@@asset piano/p54.mp3@@',p60:'@@asset piano/p60.mp3@@',p66:'@@asset piano/p66.mp3@@',p72:'@@asset piano/p72.mp3@@',p78:'@@asset piano/p78.mp3@@',p84:'@@asset piano/p84.mp3@@',p90:'@@asset piano/p90.mp3@@'},music:'data:audio/wav;mable-deferred=duel_music;base64,bWFibGUtZGVmZXJyZWQ6ZHVlbF9tdXNpYw==',musicVolume:.28});
