// Local +Z points out of the wall. Keep rotated details in the building batch.
export function facing(parts, x, z, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const at = (u, y, v) => [x+u*c+v*s, y, z-u*s+v*c];
  return {
    at,
    snow: parts.snow && facing(parts.snow,x,z,angle),
    box: (u,y,v,w,h,d,color,outline=false) => parts.box(...at(u,y,v),w,h,d,color,angle,outline),
    panel: (u,y,v,w,h,W,H,paint) => parts.panel(...at(u,y,v),w,h,angle,W,H,paint),
    rod: (a,b,...args) => parts.rod(at(...a),at(...b),...args),
    cone: (u,y,v,...args) => parts.cone(...at(u,y,v),...args),
    icicle: (u,y,v,...args) => parts.icicle(...at(u,y,v),...args),
    face: (points,...args) => parts.face(points.map(p=>at(...p)),...args),
    glow: (u,y,v,...args) => parts.glow(...at(u,y,v),...args),
    random: parts.random,
  };
}

const ink=0x242439, slate=0x304168, brick=0x586b8d, stone=0x879bb6, snow=0xdcefff;
const red=0xe12b29, gold=0xffbc53;

// A pair of gold fish flank the four characters on the gate's red lacquer sign.
export function newYearPlaque({box,panel}) {
  box(.312,.123,4.273,2.37,.873,.093,0x601e28,0,true);
  box(.312,.159,4.33,2.304,.803,.052,gold);
  panel(.312,.561,4.361,2.256,.753,0,480,160,(c,w,h)=>{
    const lacquer=c.createLinearGradient(0,0,0,h);
    lacquer.addColorStop(0,'#a70922');
    lacquer.addColorStop(.5,'#d91921');
    lacquer.addColorStop(1,'#a2091c');
    c.fillStyle=lacquer; c.fillRect(0,0,w,h);
    c.strokeStyle='#ffb943'; c.lineWidth=3; c.strokeRect(8,8,w-16,h-16);
    for(const s of [-1,1]){
      c.save(); c.translate(s<0?w:0,0); c.scale(s,1);
      for(const y of [8,h-24])c.strokeRect(8,y,16,16);
      c.translate(45,77); c.rotate(.28);
      c.fillStyle='#ffda67';
      c.beginPath(); c.ellipse(0,-6,17,28,0,0,2*Math.PI); c.fill();
      c.beginPath(); c.moveTo(-14,-14); c.quadraticCurveTo(-26,-12,-24,4);
      c.lineTo(-11,-3); c.fill();
      c.beginPath(); c.moveTo(0,12);
      c.quadraticCurveTo(-3,29,-23,39); c.quadraticCurveTo(-4,41,1,29);
      c.quadraticCurveTo(9,41,25,41); c.quadraticCurveTo(8,28,0,12); c.fill();
      c.fillStyle='#951527'; c.beginPath(); c.arc(7,-23,3.2,0,2*Math.PI); c.fill();
      c.strokeStyle='#d7341e'; c.lineWidth=2.5;
      for(let j=-14;j<6;j+=9){
        c.beginPath(); c.moveTo(-13,j); c.quadraticCurveTo(0,j+12,13,j); c.stroke();
      }
      c.restore();
    }
    c.font='bold 88px KaiTi, STKaiti, "Microsoft YaHei", sans-serif';
    c.textAlign='center'; c.textBaseline='middle';
    c.fillStyle='#ffea86'; c.shadowColor='#79071b'; c.shadowOffsetY=4;
    c.fillText('年年有余',w/2,h*.507,338);
  });
}

// A red cord looped into a diamond with a brass bead and silk tassel.
export function knot({rod,box,cone},x,y,z,size) {
  const p=(u,h)=>[x+u*size,y+h*size,z];
  const cord=(a,b)=>rod(p(...a),p(...b),size*.035,red,5);
  cord([0,0],[0,-.22]);
  for(const s of [-1,1]){
    cord([0,-.17],[s*.215,-.386]);
    cord([s*.215,-.386],[0,-.601]);
    cord([s*.105,-.276],[-s*.105,-.493]);
  }
  box(...p(0,-.452),.129*size,.129*size,.084*size,gold);
  cone(...p(0,-.68),.069*size,.062*size,.105*size,gold,7);
  cone(...p(0,-1),.097*size,.041*size,.325*size,red,7);
}

// The paper stays luminous even on the shadow side. The fretwork and its
// projecting stone surround are separate, so they also read in profile.
export function moonWindow({panel,rod,glow},x,y,z,r,blossoms=false) {
  for(const [radius,depth,color] of [[1,.069,ink],[.927,.094,stone],[.83,.12,slate]]){
    rod([x,y,z],[x,y,z+depth],r*radius,color,24);
  }
  panel(x,y,z+.125,1.53*r,1.53*r,128,128,c=>{
    c.beginPath(); c.arc(64,64,64,0,2*Math.PI); c.clip();
    const light=c.createRadialGradient(64,62,8,64,64,72);
    light.addColorStop(0,'#fff8bf'); light.addColorStop(.7,'#ffca65'); light.addColorStop(1,'#e16a39');
    c.fillStyle=light; c.fillRect(0,0,128,128);
    if(blossoms){
      c.strokeStyle='#72252a'; c.lineWidth=5;
      c.strokeRect(18,18,92,92);
      c.translate(-41,22); plum(c);
      return;
    }
    c.translate(64,64);
    c.strokeStyle='#72252a'; c.lineWidth=5;
    c.strokeRect(-26,-26,52,52);
    for(let i=0;i<4;i++){
      c.rotate(Math.PI/2);
      c.beginPath(); c.moveTo(-26,-26); c.lineTo(-26,-43); c.lineTo(26,-43); c.lineTo(26,-26);
      c.moveTo(0,-43); c.lineTo(0,-66); c.moveTo(26,-26); c.lineTo(47,-47); c.stroke();
    }
    c.fillStyle='#d6272a';
    for(let j=0;j<5;j++){
      c.rotate(Math.PI*.4);
      c.beginPath(); c.arc(0,-10,7,0,Math.PI*2); c.fill();
    }
  });
  glow(x,y,z+.145,r*3.7,0xff7826,.31);
}

// Small ink paintings recessed into the grey brickwork.
function plum(c) {
  c.strokeStyle='#313550'; c.lineCap='round';
  for(const [w,...path] of [[7,0,74,42,46,71,52,116,29,176,23],
    [4,32,54,44,22,79,7],[3,106,36,127,47,171,44,194,31],[3,135,28,153,6]]){
    c.lineWidth=w; c.beginPath();
    for(let i=0;i<path.length;i+=2)c.lineTo(path[i],path[i+1]);
    c.stroke();
  }
  for(const [x,y,r] of [[39,37,5],[58,18,8],[82,50,7],[101,32,5],[122,29,8],[148,14,5],[165,45,7],[178,22,5]]){
    c.fillStyle='#ce3048';
    for(let i=0;i<5;i++){
      const a=i*Math.PI*.4;
      c.beginPath(); c.arc(x+r*.58*Math.sin(a),y+r*.58*Math.cos(a),r*.51,0,2*Math.PI); c.fill();
    }
    c.fillStyle='#ffcc6c'; c.fillRect(x-2,y-2,4,4);
  }
}

function bamboo(c) {
  for(const [x,lean,color] of [[182,-11,'#526d80'],[161,8,'#224562'],[132,-25,'#246061']]){
    c.save(); c.translate(x,80); c.rotate(lean*.015);
    c.fillStyle=color;
    for(let j=0;j<4;j++)c.fillRect(-3,-24-j*26,6,24);
    for(const s of [-1,1]){
      c.save(); c.translate(0,s===1?-49:-26); c.scale(s,1);
      for(const [u,y,a] of [[17,-11,-.6],[36,-20,-.15],[38,-8,.55],[59,-19,.25]]){
        c.beginPath(); c.ellipse(u,y,23,4,a,0,Math.PI*2); c.fill();
      }
      c.restore();
    }
    c.restore();
  }
}

function mountains(c) {
  c.fillStyle='#d84a39'; c.beginPath(); c.arc(56,25,14,0,Math.PI*2); c.fill();
  for(let i=0;i<3;i++){
    c.beginPath(); c.moveTo(0,80);
    for(let x=0;x<=210;x+=5)c.lineTo(x,37+i*16+13*Math.sin(.038*x+4*i)+5*Math.cos(.15*x+i));
    c.lineTo(210,80); c.fillStyle=['#8197b2','#536d8a','#273e60'][i]; c.fill();
  }
  for(const x of [145,161,177]){
    for(let j=0;j<3;j++){
      const y=26+8*j+Math.abs(x-161)*.65;
      c.beginPath(); c.moveTo(x,y); c.lineTo(x-8-j*2,y+17); c.lineTo(x+8+j*2,y+17); c.fill();
    }
  }
}

function relief({box,panel,snow:cap},x,paint) {
  box(x,.307,.116,2.045,.865,.089,slate,true);
  box(x,.36,.168,1.945,.76,.049,stone);
  cap.box(x,1.161,.144,2.066,.044,.114,snow);
  panel(x,.74,.199,1.844,.692,210,80,c=>{
    c.fillStyle='#bacce1'; c.fillRect(0,0,210,80);
    paint(c);
    const seal=paint===bamboo?14:186;
    c.fillStyle='#b43741'; c.fillRect(seal,52,9,14);
    c.strokeStyle='#304665'; c.lineWidth=3; c.strokeRect(2,2,206,76);
    for(let i=0;i<4;i++){
      c.save(); c.translate(i%2?208:2,i>1?78:2); c.scale(i%2?-1:1,i>1?-1:1);
      c.strokeRect(0,0,11,11); c.restore();
    }
  });
}

function wall(local,length,bays) {
  const {box,rod}=local;
  const start=-length/2, step=length/bays.length;
  box(0,0,0,length,1.334,.21,brick);
  box(0,0,0,length,.14,.286,slate);
  for(let row=1;row<8;row++){
    box(0,.163*row,0,length,.017,.222,slate);
    for(let x=start+.25*(1+row%2);x<length/2;x+=.5)box(x,.163*row,.107,.015,.163,.014,slate);
  }
  box(0,1.313,0,length,.114,.326,ink);
  local.snow.box(0,1.424,0,length+.006,.101,.34,snow);
  for(let x=start+.12;x<length/2;x+=.232)rod([x,1.38,-.18],[x,1.38,.197],.078,brick,7);
  for(let i=0;i<=bays.length;i++){
    const x=start+step*i;
    if(i>0 && i<bays.length) {
      box(x,0,0,.256,1.403,.329,slate);
      box(x,0,0,.344,.257,.366,brick);
      box(x,1.351,0,.366,.118,.408,brick);
      local.snow.box(x,1.469,0,.391,.106,.424,snow);
      if(bays.length===3 || i===2)knot(local,x,1.348,.208,.857);
    }
    if(i<bays.length){
      if(bays[i])relief(local,x+step/2,bays[i]);
      else moonWindow(local,x+step/2,.733,.112,.507);
    }
  }
}

export function gardenWalls(parts) {
  for(const s of [-1,1]){
    wall(facing(parts,s*5.816,-.8,s*Math.PI/2),9.8,s>0?[plum,null,bamboo]:[bamboo,null,mountains]);
    for(const z of [-5.7,4.1]){
      parts.box(s*5.816,0,z,.329,1.414,.329,slate);
      parts.box(s*5.816,1.351,z,.364,.128,.369,brick);
      parts.snow.ball(s*5.816,1.496,z,.224,.137,.222,snow,1);
    }
  }
  wall(facing(parts,0,-5.7,Math.PI),11.632,[null,mountains,plum,null]);
}
