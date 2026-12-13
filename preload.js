'use strict';
const { contextBridge, ipcRenderer } = require('electron');

function listen(channel, cb) {
  if (typeof cb !== 'function') return () => {};
  const handler = (_event, ...args) => cb(...args);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

contextBridge.exposeInMainWorld('bobee', {
  snackStart: () => ipcRenderer.send('snack-start'),
  snackEat: () => ipcRenderer.send('snack-eat'),
  ready: () => ipcRenderer.send('renderer-ready'),
  drawingDone: id => ipcRenderer.send('drawing-done', id),
  onDrawing: cb => listen('drawing', cb),
  reportVisible: (visible) => ipcRenderer.send('companion-visible', !!visible),
  moveBy: (dx, dy) => ipcRenderer.send('move-by', dx, dy),
  dragAtCursor: (x, y) => ipcRenderer.send('drag-at-cursor', x, y),
  dropToFloor: () => ipcRenderer.send('drop-to-floor'),
  setHeight: (h) => ipcRenderer.send('set-height', h),
  setClickThrough: (on) => ipcRenderer.send('set-click-through', !!on),
  getBounds: () => ipcRenderer.invoke('get-bounds'),
  getState: () => ipcRenderer.invoke('get-state'),
  getConfig: () => ipcRenderer.invoke('get-config'),
  patchState: (p) => ipcRenderer.send('patch-state', p),
  onJar: (cb) => listen('jar', cb),
  onTreatEaten: (cb) => listen('treat-eaten', cb),
  onKeyPulse: (cb) => listen('key-pulse', () => cb()),
  onIdle: (cb) => listen('idle', (s) => cb(s)),
  onSpriteOffset: (cb) => listen('sprite-offset', cb),
  onBounds: (cb) => listen('bounds', (b) => cb(b)),
  onCommand: (cb) => listen('command', (c) => cb(c)),
});
