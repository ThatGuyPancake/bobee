import { afterEach, expect, it, vi } from 'vitest';
import { createSpeech } from '../renderer/bubble.js';

afterEach(() => vi.useRealTimers());

function setup() {
  vi.useFakeTimers();
  const bubble = { showMessage: vi.fn(), hide: vi.fn() };
  const joke = ['Why?', 'Because!'];
  const wave = vi.fn();
  const speech = createSpeech(bubble, [joke], wave);
  speech.say(joke);
  return { ...speech, ...bubble, wave };
}

it('keeps the setup with the punchline and protects both from passing comments', () => {
  const { say, showMessage, wave } = setup();
  expect(wave).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(4999);
  expect(showMessage).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(1);
  expect(showMessage.mock.lastCall[0].text).toBe('Why?');
  say(['boop']);
  vi.advanceTimersByTime(11999);
  expect(showMessage).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(1);
  expect(showMessage).toHaveBeenLastCalledWith({ text: 'Why?\n\nBecause!', persistent: false, durationMs: 14000 });
  vi.advanceTimersByTime(13999);
  say(['boop']);
  expect(showMessage).toHaveBeenCalledTimes(3);
  vi.advanceTimersByTime(1);
  say(['hello']);
  expect(showMessage).toHaveBeenLastCalledWith({ text: 'hello', persistent: false, durationMs: 9000 });
});

it('cancels the pending punchline on pause or delivery', () => {
  const { stopTalking, hide, showMessage } = setup();
  vi.advanceTimersByTime(6000);
  stopTalking();
  vi.runAllTimers();
  expect(hide).toHaveBeenCalledOnce();
  expect(showMessage).toHaveBeenCalledTimes(2);
});
