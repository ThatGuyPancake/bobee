import { parseMessages, createPicker } from './messages.js';
import { SpritePlayer, PILLOW_POSES, pillowOffset } from './sprite.js';
import { createBrain } from './brain.js';
import { createBubble, createSpeech } from './bubble.js';
import { createMotion, toTransform } from './motion.js';
import { createPetting, petMoment } from './petting.js';
import { createTreatReaction } from './treats.js';
import { visitReaction } from './rhythm.js';
import { createMood, phaseOf } from './mood.js';
import { createSnack } from './snack.js';
import { CHECK_IN, createPlushVisits } from './plush.js';
import { createBoard } from './board.js';
import { outfitFor, createOutfitLayer } from './outfits.js';


async function fetchText(url) {
  try {
    const r = await fetch(url);
    return r.ok ? await r.text() : null;
  } catch {
    return null;
  }
}

async function main() {
  let lastVisibilityAt = 0;
  const canvas = document.getElementById('bobee');
  const bubbleEl = document.getElementById('bubble');
  const wrap = document.getElementById('sprite-wrap');
  let board = null;
  let paused = false; // Pause in the tray hides him completely

  // The clock. In dev builds BOBEE_DATE sets a pretend start time, which then
  // runs on at normal speed.
  const config = (await window.bobee.getConfig()) || {};
  const debugStart = config.debugDate ? new Date(config.debugDate) : null;
  const debugAt = performance.now();
  const useDebug = !!debugStart && !Number.isNaN(debugStart.getTime());
  if (config.debugDate && !useDebug) console.warn('[bobee] BOBEE_DATE is not a date:', config.debugDate);
  const now = () => (useDebug ? new Date(debugStart.getTime() + (performance.now() - debugAt)) : new Date());

  const savedState = await window.bobee.getState();
  let welcomePending = config.newLook && !savedState.seenNewLook;
  let welcomeUntil = 0;
  let visitsEnabled = savedState.activeMinutes !== 0;
  let quietHours = savedState.quietHours;
  function welcoming() {
    return !paused && !board?.active() && !plush.active() && visitsEnabled &&
      !(quietHours && phaseOf(now()) === 'night') &&
      (welcomePending || performance.now() < welcomeUntil);
  }
  paused = savedState.paused;
  const mood = createMood(savedState, Date.now());
  let lastSavedMood = savedState.happiness;
  function saveMood() {
    const snapshot = mood.snapshot(Date.now());
    lastSavedMood = snapshot.happiness;
    window.bobee.patchState(snapshot);
  }
  function addMood(kind) {
    mood.add(kind, Date.now());
    brain.setMood(mood.level(Date.now()));
    saveMood();
  }

  const messages = parseMessages(await fetchText('/messages.json'));
  const picker = createPicker(messages);
  let fps = {};
  const spritesText = await fetchText('/assets/bobee/sprites.json');
  if (spritesText) {
    try {
      const j = JSON.parse(spritesText);
      if (j && typeof j === 'object') fps = j.fps && typeof j.fps === 'object' ? j.fps : j;
    } catch {
      /* ignore */
    }
  }

  const player = new SpritePlayer(canvas);
  await player.load(fps);

  let outfitsEnabled = savedState.outfits;
  let outfitLayer = null;
  let outfitDay = null;
  const loadPropImage = (url) => new Promise(resolve => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
  try {
    const [anchorsText, propsText] = await Promise.all([
      fetchText('/assets/bobee/anchors.json'), fetchText('/assets/props/props.json'),
    ]);
    if (!anchorsText || !propsText) throw new Error('missing outfit metadata');
    const anchors = JSON.parse(anchorsText), props = JSON.parse(propsText);
    if (!anchors || typeof anchors !== 'object' || !props || typeof props !== 'object') throw new Error('invalid outfit metadata');
    const entries = await Promise.all(Object.keys(props).map(async name => [name, await loadPropImage('/assets/props/' + name + '.png')]));
    if (entries.some(([, image]) => !image)) throw new Error('missing outfit image');
    outfitLayer = createOutfitLayer({ anchors, props, images: Object.fromEntries(entries) });
  } catch (error) {
    console.warn('[bobee] outfits unavailable:', error.message);
  }
  function updateOutfits(force = false) {
    const date = now(), day = date.toDateString();
    if (!force && day === outfitDay) return;
    outfitDay = day;
    outfitLayer?.set(outfitsEnabled ? outfitFor(date) : null);
  }
  updateOutfits();


  // Squash, bob, breathing, wiggle and tilt on top of the frame animations.
  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const motion = createMotion({ size: canvas.offsetHeight || 96, reduced: reducedQuery.matches });
  reducedQuery.addEventListener('change', (q) => motion.setReduced(q.matches));

  const bubble = createBubble(bubbleEl, { onResize: h => window.bobee.setHeight(board?.active() ? 230 : h) });

  const b0 = await window.bobee.getBounds();
  let spriteOffset, pillowSide = null;
  function positionSprite(offset) {
    spriteOffset = offset;
    wrap.style.left = (pillowSide ? pillowOffset(window.innerWidth, pillowSide) : offset.x) + 'px';
    wrap.style.top = offset.y + 'px';
  }
  positionSprite(b0.spriteOffset || { x: 0, y: 0 });
  window.bobee.onSpriteOffset(positionSprite);
  let x = b0.x;
  let bounds = { minX: b0.minX, maxX: b0.maxX };
  const brain = createBrain({
    minX: b0.minX,
    maxX: b0.maxX,
    roamInset: b0.roamInset,
    x: b0.x,
    happyMs: player.durationOf('happy', 2) || 750,
    waveMs: player.durationOf('wave', 2),
    sipMs: player.durationOf('sip', 1),
    yawnMs: player.durationOf('yawn', 1),
    peekMs: player.durationOf('sleep-peek', 1),
  });

  brain.setPreferences(savedState);
  brain.setPaused(paused);
  wrap.classList.toggle('away', paused && !board?.active());
  const { say, stopTalking } = createSpeech(bubble, messages.jokes,
    () => brain.moment('wave', player.durationOf('wave', 2)));
  const plush = createPlushVisits({ saved: savedState, say, save: patch => window.bobee.patchState(patch) });
  board = createBoard(document.getElementById('board'), id => window.bobee.drawingDone(id), {
    revealMs: player.durationOf('delivery-reach') || undefined,
    stowMs: player.durationOf('delivery-away') || undefined,
    postcard: document.getElementById('postcard'),
    announce: text => bubble.showMessage({ text, persistent: true }),
    reduced: () => reducedQuery.matches,
    phaseChanged: phase => {
      wrap.dataset.delivery = phase;
      if (phase === 'revealing') stopTalking();
      canvas.style.cursor = phase === 'waiting' ? 'pointer' : '';
      canvas.setAttribute('aria-label', phase === 'waiting' ? 'Bobee has a delivery. Click to reveal it.' : 'Bobee');
    },
  });
  player.setOverlay((ctx, info) => {
    outfitLayer?.draw(ctx, info);
    board.drawCard(ctx.canvas, info);
  });
  window.bobee.onDrawing(drawing => {
    welcomeUntil = 0;
    treats.cancel(); snack.cancel(); stopTalking();
    if (drawing && pressed) brain.pointerUp();
    pressed = false; moved = false; grab = null; lastMove = null;
    visitToken++; pendingGreeting = null; skipFirstRandom = false;
    board.show(drawing);
    wrap.classList.toggle('away', paused && !board.active());
    wrap.classList.remove('home-away');
    window.bobee.setHeight(drawing ? 230 : 200);
    if (drawing) setThrough(false);
  });

  // morning, day, night...: checked once a minute
  const updatePhase = () => {
    brain.setPhase(phaseOf(now()));
    brain.setMood(mood.level(Date.now()));
    if (Math.abs(mood.value(Date.now()) - lastSavedMood) >= 0.5) saveMood();
  };
  updatePhase();
  setInterval(updatePhase, 60 * 1000);

  const randomLine = () => picker.nextRandom({ sweetWeight: mood.level(Date.now()) === 'content' ? 1 : 2 });
  function sayRandom(interrupt = false) {
    const line = randomLine();
    if (line.length === 1 && line[0] === CHECK_IN) {
      if (pressed || syncing || snack.phase() || treats.active() || systemIdle >= 120 ||
          (phaseOf(now()) === 'night' && ['home', 'sleep'].includes(lastState))) {
        say(picker.next('facts'), { interrupt });
        return;
      }
      plush.start(x, bounds, interrupt);
    } else say(line, { interrupt });
  }
  let visitToken = 0;
  let pendingGreeting = null;
  let skipFirstRandom = false;
  async function startGreeting() {
    const token = ++visitToken;
    const state = await window.bobee.getState();
    if (token !== visitToken || paused) return;
    pendingGreeting = visitReaction({ ...state, outfits: outfitsEnabled && !!outfitLayer }, phaseOf(now()), Math.random, outfitFor(now()).messages);
    if (pendingGreeting) {
      window.bobee.patchState(pendingGreeting.patch);
      skipFirstRandom = true;
    }
  }

  function showBubble(kind) {
    if (kind === 'click') say(picker.nextClick());
    else if (kind === 'random') {
      if (skipFirstRandom) skipFirstRandom = false;
      else sayRandom();
    }
    else if (kind === 'onfire') say(["you're on fire 🔥"]);
  }

  const treats = createTreatReaction({
    munchMs: player.durationOf('munch', 1) || 750,
    happyMs: player.durationOf('happy', 2) || 750,
    wake: () => brain.wakeHere(), moment: (name, ms) => brain.moment(name, ms),
    say: group => say(picker.next(group)), addMood: () => addMood('treat'),
  });
  let systemIdle = 0;
  const snack = createSnack({ walk: target => brain.walkTo(Math.min(bounds.maxX, Math.max(bounds.minX, target))), eat: () => window.bobee.snackEat(),
    moment: () => { brain.moment('mopey', 3000); window.bobee.snackStart(); }, cancel: () => brain.endSnack(),
  });
  window.bobee.onJar(({ event, x: target }) => {
    if (plush.active() || welcoming()) return;
    if (event === 'gone' || event === 'empty' || event === 'cancel-snack') snack.cancel();
    if (event === 'appear') snack.jar(Math.min(bounds.maxX, Math.max(bounds.minX, target)));
    if (paused || board.active()) return;
    if (event === 'appear' && !['home', 'sleep'].includes(lastState)) say(picker.next('treat'));
    if (event === 'empty') treats.empty();
  });
  window.bobee.onTreatEaten(() => {
    snack.cancel();
    if (paused || board.active() || welcoming()) return;
    visitToken++; pendingGreeting = null; skipFirstRandom = false;
    treats.eat(performance.now());
  });
  let lastState = 'idle';
  window.__bobee = {
    state: () => lastState, // for debugging: what he's doing right now
    now: () => now(),
    showMessage: (m) => bubble.showMessage(m),
    playOverride: (img, opts) => player.playOverride(img, opts),
  };

  let syncing = false; // true while reading the window position after a drag
  async function syncX() {
    const b = await window.bobee.getBounds();
    x = b.x;
    brain.setX(x);
  }

  window.bobee.onKeyPulse(() => { if (!board.active() && !plush.active() && !welcoming()) brain.keyPulse(); });
  window.bobee.onIdle((s) => {
    systemIdle = s;
    brain.setSystemIdle(s);
    if (s >= 120) snack.cancel();
    if (!paused && s < 60) plush.activity(now());
  });
  window.bobee.onBounds(async (b) => {
    if (plush.active()) {
      plush.cancel();
      if (!board.active()) stopTalking();
    }
    bounds = { minX: b.minX, maxX: b.maxX };
    brain.setBounds(b.minX, b.maxX, b.roamInset);
    await syncX();
  });
  window.bobee.onCommand(async (c) => {
    if (c === 'preferences') {
      const state = await window.bobee.getState();
      visitsEnabled = state.activeMinutes !== 0;
      quietHours = state.quietHours;
      if (plush.active() && state.activeMinutes === 0) {
        plush.cancel();
        if (!board.active()) stopTalking();
      }
      snack.cancel(); brain.setPreferences(state); return;
    }
    if (c === 'outfits-on' || c === 'outfits-off') {
      outfitsEnabled = c === 'outfits-on';
      updateOutfits(true);
      if (!outfitsEnabled && pendingGreeting && outfitFor(now()).messages.includes(pendingGreeting.group)) {
        pendingGreeting = null;
        skipFirstRandom = false;
      }
    } else if (c === 'system-resume') {
      plush.cancel();
      wrap.classList.toggle('away', paused && !board?.active());
      syncX().catch(console.error);
      treats.cancel();
      visitToken++;
      pendingGreeting = null;
      skipFirstRandom = false;
      snack.cancel();
      pressed = false;
      moved = false;
      grab = null;
      lastMove = null;
      petting.reset();
      if (board.phase() !== 'waiting') stopTalking();
      brain.resumeFromSleep();
      updatePhase();
      updateOutfits(true);
      saveMood();
      // Refresh daily fields now; visit-start also reads a fresh store snapshot.
      window.bobee.getState().catch((e) => console.error('[bobee] resume state', e));
    } else if (c === 'pause') {
      plush.cancel();
      paused = true; snack.cancel();
      treats.cancel();
      visitToken++;
      pendingGreeting = null;
      skipFirstRandom = false;
      wrap.classList.toggle('away', !board.active());
      if (board.phase() !== 'waiting') stopTalking();
      setThrough(!board.active());
      brain.setPaused(true); // he's put to bed at home while hidden
    } else if (c === 'resume') {
      paused = false;
      wrap.classList.remove('away');
      brain.setPaused(false);
      if (lastState !== 'home') brain.setX(bounds.maxX);
    } else if (c === 'say' && !paused && !board.active() && !plush.active() && !welcoming()) {
      brain.summon(); // wakes him for a short visit if he's asleep
      sayRandom(true);
    }
  });

  // Pointer handling and click-through hit testing.
  let pressed = false;
  let moved = false;
  let grab = null; // pointer offset within the window, once known
  let clickThrough = true;
  let hovering = false;
  let lastMove = null; // { x, t } for drag speed
  const petting = createPetting();
  const setThrough = (on) => {
    if (on === clickThrough) return;
    clickThrough = on;
    window.bobee.setClickThrough(on);
  };

  function opaqueAt(e) {
    if (board.active()) return true;
    if (paused || plush.active() || wrap.classList.contains('home-away')) return false;
    if (bubble.visible() && bubbleEl.contains(e.target)) return true;
    // the wrapper, not the canvas: the canvas's own motion transform would
    // shift its box around as he squashes and tilts
    const r = wrap.getBoundingClientRect();
    return player.isOpaqueAt(e.clientX - r.left, e.clientY - r.top);
  }

  window.addEventListener('mousemove', (e) => {
    if (board.active()) { setThrough(false); return; }
    if (pressed) {
      const isDrag = brain.pointerMove(e.screenX, e.screenY);
      if (isDrag && grab) {
        moved = true;
        window.bobee.dragAtCursor(grab.x, grab.y);
        const t = performance.now();
        if (lastMove && t > lastMove.t) motion.dragVelocity((e.screenX - lastMove.x) / (t - lastMove.t));
        lastMove = { x: e.screenX, t };
      }
      return;
    }
    const over = opaqueAt(e);
    if (over && !hovering && !bubbleEl.contains(e.target)) motion.wiggle(performance.now());
    // stroking him back and forth is a pet; asleep, he smiles and sleeps on
    const onBear = over && !bubbleEl.contains(e.target);
    if (petting.sample(e.screenX, performance.now(), onBear, e.buttons !== 0)) {
      const name = petMoment(lastState);
      brain.moment(name, player.durationOf(name, 1));
      addMood('pet');
    }
    hovering = over;
    setThrough(!over);
  });

  canvas.addEventListener('mousedown', async (e) => {
    if (board.active()) {
      const r = wrap.getBoundingClientRect();
      if (e.button === 0 && player.isOpaqueAt(e.clientX - r.left, e.clientY - r.top)) board.reveal();
      return;
    }
    if (e.button !== 0 || !opaqueAt(e)) return;
    snack.cancel();
    pressed = true;
    brain.pointerDown(e.screenX, e.screenY);
    grab = { x: e.clientX - parseFloat(wrap.style.left), y: e.clientY - spriteOffset.y };
  });

  window.addEventListener('mouseup', async () => {
    if (!pressed) return;
    pressed = false;
    grab = null;
    lastMove = null;
    const wasAsleep = lastState === 'home' || lastState === 'sleep';
    const welcomeClick = welcoming() && !moved;
    const result = brain.pointerUp({ silent: welcomeClick });
    if (result === 'click' && !paused) addMood('click');
    if (result === 'click' && welcomeClick) {
      if (!welcomePending) return;
      welcomePending = false;
      welcomeUntil = performance.now() + 9000;
      window.bobee.patchState({ seenNewLook: true });
      brain.wakeHere();
      motion.hop(performance.now());
      say(['Hi! It’s still me, Bobee!\nHow do you like my new look?'], { interrupt: true });
      if (!reducedQuery.matches) {
        for (let i = 0; i < 12; i++) {
          const star = document.createElement('span');
          star.className = 'welcome-star';
          wrap.append(star);
          const angle = i * Math.PI / 6;
          const dx = Math.cos(angle) * 44, dy = Math.sin(angle) * 40;
          const at = scale => `translate(${dx * scale}px, ${dy * scale}px) scale(${scale})`;
          const burst = star.animate([
            { transform: at(.38), opacity: 0 },
            { transform: at(.85), opacity: 1, offset: .32 },
            { transform: at(1.05), opacity: 0 },
          ], { duration: 1300, delay: (i % 3) * 120, iterations: 2 });
          burst.onfinish = () => star.remove();
        }
      }
      return;
    }
    const wasMoved = moved;
    moved = false;
    if (result === 'drag' || wasMoved) {
      syncing = true;
      window.bobee.dropToFloor();
      motion.land(performance.now());
      await syncX();
      syncing = false;
    } else if (result === 'click' && !(wasAsleep && phaseOf(now()) === 'night')) {
      motion.hop(performance.now()); // at night he only peeks, without a hop
    }
  });

  let last = performance.now();
  let lastTransform = '';
  function frame(now) {
    const dt = Math.min(now - last, 100);
    last = now;
    const welcome = welcoming() && !moved && !syncing;
    if (!welcome && !board.active() && !plush.active()) treats.tick(now);
    snack.tick(dt, !welcome && !paused && !board.active() && systemIdle < 120 && !['home', 'sleep', 'homing', 'dozing'].includes(lastState), x);
    const deliveryAnimation = board.phase() === 'revealing' ? 'delivery-reach' : board.phase() === 'stowing' ? 'delivery-away' : board.phase() === 'showing' ? 'delivery-hold' : 'wave';
    const out = board.active() ? { state: 'presenting', animation: deliveryAnimation, facing: 'right', dx: 0, x, visible: true }
      : welcome ? { state: 'welcome', animation: welcomePending ? 'wave' : now < welcomeUntil - 6500 ? 'happy' : 'idle',
          facing: x > (bounds.minX + bounds.maxX) / 2 ? 'left' : 'right', dx: 0, x, visible: true }
      : plush.tick(dt, systemIdle < 60 && !document.hidden) ?? brain.tick(dt);
    wrap.classList.toggle('welcome', welcome && welcomePending);
    const visiting = out.state === 'visiting';
    wrap.style.translate = out.offset ? out.offset + 'px 0' : '';
    wrap.style.visibility = visiting && !out.visible ? 'hidden' : '';
    wrap.classList.toggle('home-away', !visiting && !board.active() && !paused && !out.visible);
    wrap.classList.toggle('away', paused && !board.active());
    if (!board.active() && (paused || visiting || !out.visible)) setThrough(true);
    // The window follows Bobee; he always stays on screen.
    if (!pressed && !syncing) {
      const winX = Math.min(bounds.maxX, Math.max(bounds.minX, out.x));
      if (Math.abs(winX - x) > 0.01) {
        window.bobee.moveBy(winX - x, 0);
        x = winX;
      }
    }
    if (out.event === 'visit-start') {
      skipFirstRandom = false;
      startGreeting().catch((e) => console.error('[bobee] greeting', e));
    } else if (out.event === 'visit-end') {
      visitToken++;
      pendingGreeting = null;
      skipFirstRandom = false;
    }
    // Let the wake-up yawn and wave finish before eating or greeting.
    if (pendingGreeting && (out.state === 'idle' || out.state === 'walk')) {
      const greeting = pendingGreeting;
      pendingGreeting = null;
      if (greeting.munch) brain.moment('munch', player.durationOf('munch', 2));
      say(picker.next(greeting.group));
    }
    if (snack.phase() === 'grumpy' && out.animation === 'walk') out.animation = 'grumpy';
    player.play(out.animation);
    const side = PILLOW_POSES.has(out.animation) ? out.facing : null;
    if (side !== pillowSide) {
      pillowSide = side;
      positionSprite(spriteOffset);
    }
    player.setFacing(out.animation === 'yawn' ? (out.x > (bounds.minX + bounds.maxX) / 2 ? 'left' : 'right') : out.facing);
    lastState = out.state;
    if (out.bubble && !paused && !treats.active()) showBubble(out.bubble);
    updateOutfits();
    outfitLayer?.blush(mood.level(Date.now()) !== 'content' && out.animation === 'idle' && Math.floor(now / 250) % 20 === 0);
    player.draw(now);
    if (!lastVisibilityAt || now - lastVisibilityAt >= 1000) {
      const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      const drawn = pixels.some((value, index) => index % 4 === 3 && value > 0);
      window.bobee.reportVisible(drawn && !visiting && (!paused || board.active()) && !document.hidden && !wrap.classList.contains('away') && !wrap.classList.contains('home-away'));
      lastVisibilityAt = now;
    }
    // The full-size strips already include each step and breath.
    const m = motion.update(now, { animation: out.animation, dx: out.dx, dragging: out.state === 'drag',
      bakedMotion: player.strips[out.animation]?.frameWidth === 96 });
    const tf = out.animation.startsWith('delivery-') ? 'none' : toTransform(m);
    if (tf !== lastTransform) {
      canvas.style.transform = tf;
      lastTransform = tf;
    }
    requestAnimationFrame(frame);
  }
  window.bobee.ready();
  requestAnimationFrame(frame);
}

main().catch((e) => console.error('[bobee]', e));
