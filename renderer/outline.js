// The dot eyes move with the walk cycle and turn out of view during delivery.
// Closed, smiling and blinking eyes already have their own drawn shapes.
const dots = [[55, 27], [62, 24]];
function eyeDots(name, frame) {
  switch (name) {
    case 'idle': return frame === 22 ? [] : dots;
    case 'delivery-hold': return frame === 2 ? [] : dots;
    case 'delivery-away':
    case 'delivery-reach': {
      const step = name === 'delivery-away' ? 23 - frame : frame;
      if (step === 0 || step >= 16) return dots;
      if (step === 1) return [[57,27],[62,24]];
      if (step === 2) return [[62,27],[63,24]];
      if (step === 12) return [[64,27]];
      if (step === 13) return [[61,27],[63,24]];
      if (step === 14) return [[58,27],[63,24]];
      if (step === 15) return [[56,27],[62,24]];
      return [];
    }
    case 'mopey': return [[[56,30],[63,27]], [[56,31],[63,28]], [[56,32],[64,29]],
      [[57,32],[64,30]], [[56,32],[64,29]], [[56,31],[63,28]]][frame];
    case 'yawn': return frame === 0 ? dots : [];
    case 'munch': return frame === 5 ? [] : dots;
    case 'wave': case 'sip': case 'drag': case 'walk': case 'grumpy': return dots;
    default: return [];
  }
}

export function softenEyes({ data, width, height }, name) {
  const edge = 0.48;
  for (let frame = 0; frame < width / height; frame++) {
    for (const [x, y] of eyeDots(name, frame)) {
      let i = (frame * height + y * width + x) * 4;
      // The upright poses bob vertically by up to two pixels.
      if (name === 'idle' || name === 'walk' || name === 'grumpy' || name === 'drag') {
        for (let dy = 0; dy < 2 && data[i] > 80; dy++) i -= width * 4;
      }
      if (data[i] > 80 || !data[i + 3]) continue;
      for (const [j, weight] of [[i - 4, edge], [i - width * 4, edge], [i - width * 4 - 4, edge ** 2]]) {
        if (data[j] < 100 || !data[j + 3]) continue;
        for (let c = 0; c < 3; c++) {
          data[j+c] = Math.round(data[j+c] + (data[i+c] - data[j+c]) * weight);
        }
      }
    }
  }
}

// Add weight on the fur side of the ink. Never change the alpha mask used
// for hit testing, contact with the floor, or alignment against the monitor.
export function strengthenOutline({ data, width, height }) {
  const source = new Uint8ClampedArray(data);
  const row = width * 4;
  const adjacent = [-4, 4, -row, row];
  const ring = [...adjacent, -row - 4, -row + 4, row - 4, row + 4];
  const ink = i => source[i + 3] && source[i] < 65 && source[i + 1] < 55 && source[i + 2] < 50;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * row + x * 4;
      if (!source[i + 3] || source[i] < 110 || source[i] > 165 ||
          source[i + 1] >= source[i] || source[i + 2] >= source[i + 1]) continue;
      if (adjacent.some(d => !source[i + d + 3] ||
          (ink(i + d) && ring.some(n => !source[i + d + n + 3])))) {
        data[i] = 60;
        data[i + 1] = 48;
        data[i + 2] = 41;
      } else if (y > 40 && (ink(i - 4) || ink(i - row))) {
        // A softer second stroke on the arms and feet leaves the face alone.
        data[i] = 84;
        data[i + 1] = 67;
        data[i + 2] = 56;
      }
    }
  }
}
