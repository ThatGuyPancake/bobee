export const CHECK_IN = 'I have to go check on Grizz';
const REPORTS = [
  "They're both doing just fine ❤️",
  'Grizz is annoying Panini again.',
  'They saved me a spot between them.',
  'They were having a nap. I tucked them in.',
  'They both sent you a hug.',
];
const PICKUP = "Grizz is feeling a little lonely. He'd love to be picked up when you have a minute ❤️";

// Keep only a capped count and the last local day, never a history of activity.
export function createPlushVisits({ saved, save, say, random = Math.random }) {
  let days = saved.plushActiveDays ?? 0, lastDay = saved.plushActivityDay;
  let trip = null, previous = '';

  function activity(date) {
    const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
      .map(n => String(n).padStart(2, '0')).join('-');
    if (lastDay && day <= lastDay) return;
    lastDay = day;
    days = Math.min(3, days + 1);
    save({ plushActivityDay: day, plushActiveDays: days });
  }

  function report(who) {
    if (who === 'Grizz' && days >= 3 && random() < 0.1) {
      days = 0;
      save({ plushActiveDays: 0 });
      return PICKUP;
    }
    const choices = [...REPORTS, who === 'Grizz' ? 'Grizz was using Panini as a pillow.' :
      'Panini says Grizz takes up the whole bed.'].filter(line => line !== previous);
    previous = choices[Math.floor(random() * choices.length)];
    return previous;
  }

  function start(x, { minX, maxX }, interrupt = false) {
    if (trip) return;
    const who = random() < 1 / 6 ? 'Panini' : 'Grizz';
    if (!say(['I have to go check on ' + who], { interrupt })) return;
    const dir = x - minX < maxX - x ? -1 : 1;
    const edge = dir < 0 ? minX : maxX;
    // Continue through the transparent margin without moving the native
    // window onto another monitor. Come back by exactly the same route.
    const distance = Math.abs(edge - x) + 72;
    trip = { who, dir, origin: x, edge, distance, travel: distance / 0.1,
      away: 60000 + random() * 60000, elapsed: 0, reported: false };
  }

  function tick(dt, attended) {
    if (!trip) return null;
    const t = trip;
    t.elapsed += dt;
    const outgoing = t.elapsed - 9000;
    const incoming = outgoing - t.travel - t.away;
    if (incoming >= 0 && !attended && !t.reported) {
      // Wait offscreen for her to come back instead of telling an empty desk.
      t.elapsed -= incoming;
      return { state: 'visiting', animation: 'idle', visible: false, x: t.edge, dx: 0 };
    }
    const back = incoming - t.travel;
    const hidden = outgoing >= t.travel && incoming < 0;
    if (back >= 0 && !t.reported) {
      say([report(t.who)]);
      t.reported = true;
      t.elapsed -= back;
    } else if (back >= 9500) {
      trip = null;
      return null;
    }
    const distance = Math.max(0, Math.min(t.distance, outgoing * 0.1, -back * 0.1));
    const desired = t.origin + t.dir * distance;
    const x = t.dir > 0 ? Math.min(t.edge, desired) : Math.max(t.edge, desired);
    const direction = incoming < 0 ? t.dir : -t.dir;
    return { state: 'visiting', animation: back >= 0 && back < 1500 ? 'wave' :
      distance > 0 && !hidden ? 'walk' : 'idle', facing: direction > 0 ? 'right' : 'left',
      visible: !hidden, x, dx: 0, offset: Math.round(desired - x) };
  }
  return { start, activity, tick, active: () => !!trip, cancel: () => { trip = null; } };
}
