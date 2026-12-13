import { createDelivery } from './delivery.js';

// Only bounded RGBA data reaches this canvas; no remote markup or image URLs.
// Top left of the card from frame 7 onwards. Stowing follows the same paw in reverse.
const lift = [
  [37,42], [39,42], [45,42], [53,42], [61,40], [70,38], [76,36], [80,33],
  [82,29], [83,26], [82,22], [80,19], [79,17], [77,15], [76,13], [75,12], [74,12],
];

export function createBoard(element, done, { announce, phaseChanged, reduced, revealMs, stowMs, postcard } = {}) {
  const canvas = element.querySelector('canvas');
  const card = postcard?.getContext('2d');
  const button = element.querySelector('button');
  const delivery = createDelivery({ done, announce: announce || (() => {}), reduced,
    revealMs, stowMs,
    changed(phase) {
      if (postcard) postcard.hidden = true;
      element.dataset.phase = phase;
      element.hidden = phase === 'idle' || phase === 'waiting';
      button.disabled = phase !== 'showing';
      phaseChanged?.(phase);
    },
  });
  button.addEventListener('click', () => delivery.dismiss());
  return {
    drawCard(sprite, { animation, frame }) {
      if (!card || !animation.startsWith('delivery-')) return;
      const step = animation === 'delivery-reach' ? frame : animation === 'delivery-away' ? 23 - frame : 23;
      const position = lift[step - 7];
      postcard.hidden = !position;
      if (!position) return;
      const [x, y] = position;
      card.clearRect(0, 0, postcard.width, postcard.height);
      card.fillStyle = '#382b25';
      card.fillRect(x, y, 24, 21);
      card.fillStyle = '#fffdf5';
      card.fillRect(x + 1, y + 1, 22, 19);
      card.drawImage(canvas, x + 4, y + 2, 16, 16);
      if (step <= 12) {
        // Hide the part still behind Bobee as he turns.
        card.globalCompositeOperation = 'destination-out';
        card.drawImage(sprite, 0, 0);
        card.globalCompositeOperation = 'source-over';
      }
    },
    show(drawing) {
      if (drawing) {
        const data = new Uint8ClampedArray(drawing.pixels.match(/../g).map(v => parseInt(v, 16)));
        canvas.getContext('2d').putImageData(new ImageData(data, 64, 64), 0, 0);
      }
      delivery.show(drawing);
    },
    active: delivery.active,
    phase: delivery.phase,
    reveal: delivery.reveal,
  };
}
