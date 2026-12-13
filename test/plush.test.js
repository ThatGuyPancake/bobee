import { it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';
import { createPlushVisits, CHECK_IN } from '../renderer/plush.js';
import { createSpeech } from '../renderer/bubble.js';
const { normalizeState } = createRequire(import.meta.url)('../lib/store');
const bounds = { minX: -1000, maxX: 0 };
const travel = 1720; // 100px to the edge, then through the margin
function setup(saved = {}, chance = 0.5) {
  const say = vi.fn(() => true);
  const visit = createPlushVisits({ saved, say, save: patch => Object.assign(saved, patch),
    random: vi.fn(() => chance).mockReturnValueOnce(0.5).mockReturnValueOnce(0) });
  return { ...visit, say };
}

it.each([[-900, 'left', -1000], [-100, 'right', 0]])('leaves through the nearest edge from %i and walks back in', (x, facing, edge) => {
  const v = setup();
  v.start(x, bounds);
  expect(v.say.mock.calls[0][0]).toEqual([CHECK_IN]);
  expect(v.tick(8999, true)).toMatchObject({ animation: 'idle', x });
  expect(v.tick(501, true)).toMatchObject({ animation: 'walk', facing });
  expect(v.tick(travel-500, true)).toMatchObject({ visible: false, x: edge });
  expect(v.tick(59999, true).visible).toBe(false);
  expect(v.tick(501, true).animation).toBe('walk');
  expect(v.tick(travel-500, true)).toMatchObject({ animation: 'wave', x });
  expect(v.say).toHaveBeenCalledTimes(2);
  expect(v.tick(9500, true)).toBeNull();
  expect(v.active()).toBe(false);
});

it('chooses Panini in one slot out of six and waits for activity before returning', () => {
  for (let i=0;i<6;i++) {
    const say=vi.fn(()=>true);
    const v=createPlushVisits({ saved:{}, save:vi.fn(), say, random:()=> (i+0.5)/6 });
    v.start(-100,bounds);
    expect(say.mock.calls[0][0][0]).toContain(i===0?'Panini':'Grizz');
    expect(v.tick(9000+travel+59999,true).visible).toBe(false);
    expect(v.tick(60001,false).visible).toBe(false);
    expect(say).toHaveBeenCalledTimes(1);
    expect(v.tick(travel,true).animation).toBe('wave');
  }
});

it('requires three distinct active days, a rare roll and a fresh cooldown after pickup', () => {
  let saved = {};
  function trip(day, chance) {
    const date = new Date(2026, 11, day);
    saved = normalizeState(saved, date);
    const v = setup(saved, chance);
    v.activity(date); v.activity(date);
    v.start(-100,bounds);
    v.tick(9000 + travel*2 + 60000,true);
    return v.say.mock.calls[1][0][0];
  }
  expect(trip(1,0)).not.toContain('picked up');
  expect(trip(10,0)).not.toContain('picked up');
  expect(trip(11,0.1)).not.toContain('picked up');
  expect(trip(11,0)).toContain('picked up');
  expect(trip(11,0)).not.toContain('picked up');
  expect(trip(12,0)).not.toContain('picked up');
  expect(trip(13,0)).not.toContain('picked up');
  expect(trip(14,0)).toContain('picked up');
});

it('does not interrupt a joke or report after cancellation', () => {
  vi.useFakeTimers();
  try {
    const joke = ['setup','punchline'];
    const bubble = { showMessage:vi.fn(), hide:vi.fn() };
    const { say } = createSpeech(bubble,[joke],vi.fn());
    const v = createPlushVisits({ saved:{}, save:vi.fn(), say });
    say(joke);
    v.start(-100,bounds);
    expect(v.active()).toBe(false);
    vi.runAllTimers();
    v.start(-100,bounds);
    expect(v.active()).toBe(true);
    v.cancel();
    expect(v.tick(180000,true)).toBeNull();
  } finally { vi.useRealTimers(); }
});
