// Code-drawn outfit pieces. Same opaque palette and pixel helpers as Bobee.
const fs = require('fs');
const path = require('path');
const { C, Img, readPng, writePng } = require('./pixels.js');
const dir = path.join(__dirname, '..', 'assets', 'props');
fs.mkdirSync(dir, { recursive: true });
const red = [190, 55, 64], redShade = [140, 43, 52], gold = [241, 186, 82];
const green = [86, 130, 83], pink = [232, 142, 161], orange = [221, 125, 55];
const props = {}, images = {};
function rect(im, x, y, w, h, c) {
  for (let yy=y; yy<y+h; yy++) for(let xx=x; xx<x+w; xx++) im.set(xx, yy, c);
}
function piece(name, slot, pivot, draw) {
  const mask = new Img(96,96); draw(mask);
  // Grow a one-pixel dark outline around the filled silhouette.
  const im = new Img(96,96);
  for(let y=1;y<95;y++) for(let x=1;x<95;x++) if(mask.get(x,y)) {
    for(const [dx,dy] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]) im.set(x+dx,y+dy,[43,35,31]);
  }
  im.blit(mask); images[name]=im; props[name]={slot,pivot};
  writePng(path.join(dir,name+'.png'),im);
}
// Draw directly over the idle pose. Each frame supplies its own crown position.
const crown = [53,13];
const snow = [255,244,218], rose = [230,92,104], pine = [50,105,82];
function band(im,x,y,w,c) {
  rect(im,x+1,y,w-2,4,c);
  rect(im,x,y+1,w,2,c);
}
piece('santa-hat','hat',crown,im=>{
  for (let i=0;i<10;i++) {
    const x=45-Math.floor(i*.25);
    rect(im,x,5+i,9+i+Math.floor(i*.25),1,red);
    rect(im,x,5+i,3,1,redShade);
  }
  rect(im,41,7,9,4,red); rect(im,39,9,5,4,redShade);
  band(im,37,11,6,snow); band(im,43,14,22,snow);
});
piece('party-hat','hat',crown,im=>{
  for(let i=0;i<13;i++) {
    const r=1+Math.floor(i*.58);
    rect(im,53-r,6+i,r*2,1,i%6<3?gold:rose);
  }
  rect(im,51,5,4,3,snow);
  for(const [x,y,c] of [[35,7,gold],[68,9,pink],[31,17,pine],[72,16,gold]]) rect(im,x,y,2,2,c);
});
piece('heart-clip','hat',crown,im=>{
  const rows=['.xxx.xxx.','xxxxxxxxx','xxxxxxxxx','.xxxxxxx.','..xxxxx..','...xxx...'];
  rows.forEach((r,y)=>[...r].forEach((c,x)=>{if(c==='x') im.set(39+x,13+y,rose);}));
  rect(im,40,14,2,2,pink);
});
piece('bunny-ears','hat',crown,im=>{
  for (const dir of [-1,1]) for (let i=0;i<12;i++) {
    const x=50+dir*(5+Math.floor((11-i)/4));
    rect(im,x+(i===0?1:0),5+i,i===0?4:6,1,snow);
    if(i>1 && i<10) rect(im,x+2,5+i,2,1,pink);
  }
  band(im,42,15,22,snow);
});
piece('flower-crown','hat',crown,im=>{
  for(let i=0;i<27;i++) rect(im,39+i,13+Math.floor(Math.abs(13-i)/5),1,3,pine);
  for(const [x,y,c] of [[42,14,pink],[49,12,snow],[56,12,rose],[63,14,snow]]) {
    rect(im,x-1,y-3,3,7,c); rect(im,x-3,y-1,7,3,c); rect(im,x-1,y-1,3,3,gold);
  }
});
// Carved mask with warm highlights and a crooked stem.
function pumpkin(im, turned) {
  const shade=[189,86,37], glow=[255,225,129];
  rect(im,51,6,4,6,pine); rect(im,54,6,4,2,pine);
  for(let y=10;y<=39;y++) for(let x=34;x<=74;x++) {
    if(((x-54)/20)**2+((y-24)/15)**2<1) {
      const rib=Math.abs(x-54)>15 || Math.abs(x-54)<2;
      im.set(x,y,rib || y>35?shade:orange);
    }
  }
  if(turned) return;
  for(const cx of [48,63]) for(let row=0;row<5;row++)
    rect(im,cx-Math.floor(row*.75),18+row,Math.floor(row*.75)*2+1,1,glow);
  rect(im,54,25,4,2,glow);
  rect(im,44,29,23,3,C.dark); rect(im,47,32,17,2,C.dark);
  rect(im,49,29,3,2,orange); rect(im,59,32,3,2,orange);
}
piece('pumpkin-hat','hat',crown,im=>pumpkin(im,false));
piece('pumpkin-back','hat',crown,im=>pumpkin(im,true));
piece('scarf','neck',crown,im=>{
  // Trail behind the shoulder, clear of the cup and rising steam.
  rect(im,33,41,7,14,redShade); rect(im,34,41,6,13,red);
  for(const y of [48,51]) rect(im,34,y,6,1,gold);
  for(let x=32;x<=65;x++) {
    const y=37+Math.round(2*Math.sin((x-32)*Math.PI/33));
    rect(im,x,y,1,5,red); rect(im,x,y+4,1,1,redShade);
    if(x%6<2) rect(im,x,y+1,1,2,rose);
  }
  band(im,32,39,8,redShade);
});
piece('scarf-pillow','neck',[30,21],im=>{
  rect(im,21,48,6,14,red);
  for(const y of [55,58]) rect(im,21,y,6,1,gold);
  for(let x=19;x<=49;x++) {
    const y=45-Math.round(6*((x-19)/30)**2);
    rect(im,x,y,1,5,red); rect(im,x,y+4,1,1,redShade);
    if(x%6<2) rect(im,x,y+1,1,2,rose);
  }
  band(im,20,47,8,redShade);
});
function summer(im, turned) {
  const teal=[48,108,119], light=[73,143,151];
  for(let i=0;i<10;i++) {
    const inset=Math.max(0,5-i);
    rect(im,41+inset,6+i,22-inset*2,1,teal);
  }
  rect(im,41,14,22,2,light);
  if(turned) {
    rect(im,47,12,8,4,C.dark); rect(im,48,14,6,2,gold);
    rect(im,62,24,4,2,C.dark);
    return;
  }
  band(im,53,15,16,teal);
  rect(im,48,9,4,3,gold);
  rect(im,41,24,24,2,C.dark);
  for(const [x,y] of [[50,24],[61,22]]) {
    rect(im,x,y,8,5,C.dark); rect(im,x+1,y+5,6,1,C.dark);
    rect(im,x+1,y+1,3,1,[136,181,190]); rect(im,x+1,y+2,1,1,[136,181,190]);
  }
}
piece('sunglasses','face',crown,im=>summer(im,false));
piece('summer-back','face',crown,im=>summer(im,true));
fs.writeFileSync(path.join(dir,'props.json'),JSON.stringify(props,null,2)+'\n');
const previewAt=process.argv.indexOf('--preview-props');
if(previewAt>=0) {
  const idle=readPng(path.join(dir,'../bobee/idle.png'));
  const anchor=JSON.parse(fs.readFileSync(path.join(dir,'../bobee/anchors.json'))).idle[0];
  const names=Object.keys(props).filter(name=>!name.endsWith('-back') && name!=='scarf-pillow'), z=4, out=new Img(96*4*z,96*2*z);
  for(let y=0;y<out.h;y++) for(let x=0;x<out.w;x++) out.set(x,y,[70,150,115]);
  names.forEach((name,i)=>{
    const tile=new Img(96,96); tile.blit(idle,0,0,(x)=>x<96);
    const [px,py]=props[name].pivot; tile.blit(images[name],anchor[0]-px,anchor[1]-py);
    for(let y=0;y<96;y++) for(let x=0;x<96;x++) { const c=tile.get(x,y); if(c) rect(out,((i%4)*96+x)*z,(Math.floor(i/4)*96+y)*z,z,z,c); }
  });
  writePng(process.argv[previewAt+1],out);
}
console.log('outfit props generated');

// Small desktop props use their native pixel sizes, with the same dark outline.
function small(name,size,draw) {
 const mask=new Img(size,size);draw(mask);const im=new Img(size,size);
 for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++)if(mask.get(x,y))for(const [dx,dy] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]])im.set(x+dx,y+dy,C.out);
 im.blit(mask);writePng(path.join(dir,name+'.png'),im);return im;
}
const smallImages=[];
for(const open of [false,true])smallImages.push(small(open?'jar-open':'jar',48,im=>{
 rect(im,12,18,24,24,C.muzzle);rect(im,9,23,30,15,C.muzzle);rect(im,13,20,5,19,C.cream);
 rect(im,19,26,15,11,gold);rect(im,23,28,7,7,C.shade);rect(im,24,29,5,5,gold);
 if(open){rect(im,24,8,15,5,C.shade);rect(im,20,11,12,5,C.light);}else{rect(im,11,13,26,6,C.shade);rect(im,13,14,22,2,C.light);}
}));
smallImages.push(small('cookie',32,im=>{
 for(let y=7;y<26;y++)for(let x=6;x<27;x++)if(((x-16)/10)**2+((y-16)/9)**2<1)im.set(x,y,C.muzzle);
 for(const [x,y] of [[11,11],[20,12],[15,18],[21,21],[9,20]])rect(im,x,y,3,3,C.shade);
}));
smallImages.push(small('honey',32,im=>{
 rect(im,9,11,15,15,C.muzzle);rect(im,7,15,19,8,gold);rect(im,10,7,13,5,C.shade);rect(im,11,8,11,2,C.light);rect(im,12,15,9,7,C.cream);rect(im,15,17,3,3,gold);
}));
smallImages.push(small('berries',32,im=>{
 rect(im,14,7,4,11,green);rect(im,18,7,6,4,green);
 for(const [cx,cy] of [[10,19],[21,19],[16,24]])for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++)if(x*x+y*y<=20)im.set(cx+x,cy+y,red);
 for(const [x,y] of [[9,17],[20,17],[15,22]])rect(im,x,y,2,2,pink);
}));
const smallPreview=process.argv.indexOf('--preview-treats');
if(smallPreview>=0){const z=6,out=new Img(48*5*z,48*z);for(let y=0;y<out.h;y++)for(let x=0;x<out.w;x++)out.set(x,y,[70,150,115]);smallImages.forEach((im,i)=>{for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){const c=im.get(x,y);if(c)rect(out,(i*48+x)*z,y*z,z,z,c);}});writePng(process.argv[smallPreview+1],out);}
