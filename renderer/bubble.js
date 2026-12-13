const SHOW_MS = 9000;
const FADE_MS = 300;
const BASE = 200;

// Start each interval when the line actually appears, even after a delayed timer.
export function createSpeech(bubble, jokes, wave) {
  let timer = null;
  let tellingJoke = false;

  function stopTalking() {
    clearTimeout(timer);
    tellingJoke = false;
    bubble.hide();
  }

  function say(parts, { interrupt = false } = {}) {
    if (!parts?.length || (tellingJoke && !interrupt)) return false;
    clearTimeout(timer);
    tellingJoke = jokes.includes(parts);
    function show(i) {
      const last = i === parts.length - 1;
      const text = tellingJoke && last ? parts.join('\n\n') : parts[i];
      const durationMs = tellingJoke ? (last ? 14000 : 12000) : SHOW_MS;
      bubble.showMessage({ text, persistent: !last, durationMs });
      if (!last) timer = setTimeout(() => show(i + 1), durationMs);
      else if (tellingJoke) timer = setTimeout(() => { tellingJoke = false; }, durationMs);
    }
    if (tellingJoke) {
      wave();
      bubble.showMessage({ text: 'Hey, wanna hear a joke?', persistent: true });
      timer = setTimeout(() => show(0), 5000);
    } else show(0);
    return true;
  }
  return { say, stopTalking };
}

export function createBubble(rootEl, { onResize = () => {} } = {}) {
  let isVisible = false;
  let hideTimer = null;
  let fadeTimer = null;

  function hide() {
    clearTimeout(hideTimer);
    clearTimeout(fadeTimer);
    hideTimer = null;
    rootEl.classList.remove('show');
    fadeTimer = setTimeout(() => {
      fadeTimer = null;
      rootEl.hidden = true;
      isVisible = false;
      onResize(BASE);
    }, FADE_MS);
  }

  return {
    showMessage({ text, image, from, persistent = false, durationMs = SHOW_MS } = {}) {
      clearTimeout(hideTimer);
      clearTimeout(fadeTimer);
      fadeTimer = null;
      rootEl.textContent = '';
      const p = document.createElement('div');
      p.textContent = from ? `${from}: ${text ?? ''}` : String(text ?? '');
      rootEl.appendChild(p);
      if (image) {
        const img = document.createElement('img');
        img.src = image;
        img.alt = '';
        rootEl.appendChild(img);
      }
      rootEl.hidden = false;
      isVisible = true;
      const measure = () => {
        const cs = getComputedStyle(rootEl);
        const h = Math.ceil(rootEl.offsetHeight + parseFloat(cs.marginBottom || '0'));
        onResize(BASE + h);
      };
      measure();
      if (image) {
        const img = rootEl.querySelector('img');
        img.addEventListener('load', measure, { once: true });
      }
      // Next frame so the opacity transition runs.
      requestAnimationFrame(() => rootEl.classList.add('show'));
      hideTimer = persistent ? null : setTimeout(hide, durationMs);
    },
    visible() {
      return isVisible;
    },
    hide() {
      if (isVisible) hide();
    },
  };
}
