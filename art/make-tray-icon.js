// Draw at the Windows tray's 16px grid so the eyes survive downsampling.
const path = require('node:path');
const { Img, writePng } = require('./pixels');

const colors = {
  '#': [46, 36, 31],
  '+': [181, 154, 131],
  o: [154, 130, 110],
  s: [132, 108, 91],
  e: [30, 24, 21],
};
const head = [
  '..........###...',
  '..###.####+++#..',
  '.#+++#++++oos#..',
  '#+ooo#ooooooo#..',
  '#oeeooooooooo#..',
  '#osoooooooooos#.',
  '.#soooooooooos#.',
  '..#oooooooooeo#.',
  '.#ooooooeoooooo#',
  '.#ooooooooooooo#',
  '.#oooooooooeeee#',
  '.#soooooooooeeo#',
  '..#soooooooooos#',
  '...#soooooooos#.',
  '....##ssssss##..',
  '......#####.....',
];
const icon = new Img(32, 32);
head.forEach((row, y) => {
  if (row.length !== 16) throw new Error('Invalid tray icon row ' + y);
  [...row].forEach((pixel, x) => {
    if (pixel === '.') return;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++)
      icon.set(2*x + dx, 2*y + dy, colors[pixel]);
  });
});
writePng(path.join(__dirname, '../assets/tray.png'), icon);
// The Windows executable, installer and shortcuts use the same head.
const appIcon = new Img(256, 256);
for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
  appIcon.set(x, y, icon.get(x >> 3, y >> 3));
}
writePng(path.join(__dirname, '../build/icon.png'), appIcon);
