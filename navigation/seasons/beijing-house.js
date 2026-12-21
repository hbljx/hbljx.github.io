import { facing, knot, moonWindow } from './beijing-walls.js';

// Northern courtyard houses share an axis and an inward-facing verandah.
// Keep all their local details in the same mesh, including the turned wings.
const slate = 0x304168, ink = 0x242439, grey = 0x66799b, tile = 0x425677;
const snow = 0xc2dbff, red = 0xb93131, wood = 0x72252a;
const teal = 0x17797f, gold = 0xffb953, amber = 0xffbe58, lit = 0xffe999;
export const northEave = 3.775, northRise = 1.278;

// A shallow curved profile under the snow mantle; exposed clay barrel ends,
// raised gable coping and turned ridge caps remain visible from either side.
function roof(local, width, depth, eave, rise, icicles, perch=0) {
  const {box,rod,face,snow:cap,random,at} = local;
  const w = width/2, d = depth/2, top = eave+rise;
  const n = Math.round(width/.226);
  const profile = [[0,1],[.42,.47],[.77,.15],[1,0]];
  box(0,eave-.18,0,width-.14,.25,depth-.12,ink,true);
  for (const side of [-1,1]) {
    const P = (x,index,h=0) => {
      const [distance, level] = profile[index];
      return [x,eave+rise*level+h,side*distance*d];
    };
    for (let i=0;i<3;i++) {
      face([P(-w,i,-.012),P(w,i,-.012),P(w,i+1,-.012),P(-w,i+1,-.012)],slate);
      for(const gable of [-1,1]){
        const x = (w-.087)*gable;
        // Fill just this profile segment. Extending every strip all the way
        // to the eave used to lay three triangles across each other.
        const a = P(x,i), b = P(x,i+1);
        face([[x,eave,a[2]],a,b,...(i < 2 ? [[x,eave,b[2]]] : [])],grey);
        rod(P(x,i,.076),P(x,i+1,.076),.119,tile,7);
        cap.rod(P(x,i,.161),P(x,i+1,.161),.073,snow,7);
        rod(P(x,i,-.045),P(x,i+1,-.045),.086,ink,6);
      }
    }
    // Snow fills the troughs unevenly, softening the barrel tile ridges.
    // Use connected facets instead of tubes intersecting a flat white panel.
    const palette = side>0
      ? [[0x98b5da,0xbad3f1,0x809ecc],[0xb3cef0,0xdceeff,0x9dbce5],[snow,0xebf6ff,0xa3bde0]]
      : [[0x6986b7,0x95b3db,0x5574a4],[0x8aa9d4,0xacc9e9,0x6e8bb7],[0x9bbbe5,0xc6e1fc,0x849fca]];
    const pitch=width/n;
    const layer=(j,i)=>{
      const x=(j-n*.5)*pitch;
      const drift=.5+.28*Math.sin(x*3.2+i)+.21*Math.sin(1.4*x-i*2.5);
      const trough=u=>.079+.024*Math.sin(u*3.2+i)+.017*Math.sin(1.4*u-i*2.5);
      const half=pitch*(.12+drift*.34), left=x-pitch*.5, right=x+pitch*.5;
      return [P(left,i,trough(left)),P(j?x-half:x,i,.142),P(j<n?x+half*.5:x,i,.15),P(right,i,trough(right))];
    };
    for(let j=0;j<=n;j++) {
      let a=layer(j,0);
      for(let i=0;i<3;i++){
        const b=layer(j,i+1);
        for(let k=0;k<3;k++){
          if((j===0 && k<2)||(j===n && k>0))continue;
          cap.face([a[k],a[k+1],b[k+1],b[k]],palette[i][k]);
        }
        a=b;
      }
    }
    // Soft banks below the ridge taper into separate tongues over the tiles.
    const bank=x=>{
      const drift=.15+.14*Math.sin(2.05*x+side)+.12*Math.cos(3.34*x)+.06*Math.sin(6.71*x);
      const reach=Math.min(.408*d,.091+Math.max(0,drift)*Math.min(1,d*.66));
      const p=(v,h)=>[x,top+h-.53*rise*v/(.42*d),side*v];
      return [p(0,.2),p(reach*.74,.176),p(reach,.142),p(reach+.008,.08)];
    };
    let a=bank(-w+.121);
    for(let j=1;j<=n*2;j++){
      const b=bank((-w+.121)*(1-j/n));
      for(let k=0;k<3;k++){
        cap.face([a[k],a[k+1],b[k+1],b[k]],palette[1][k===0?1:k===1?0:2],true);
      }
      a=b;
    }
    for(let j=1;j<n;j++) {
      const x = (j/n-.5)*width;
      const lip = .026+random()*.073;
      rod([x,eave+.02,side*(d-.32)],[x,eave-.04,side*(d+lip)],.101,tile,8);
      rod([x,eave-.04,side*(d+lip)],[x,eave-.04,side*(d+lip+.022)],.071,ink,7);
      cap.rod([x,eave+.16,side*(d-.28)],[x,eave+.089,side*(d+lip)],.067+lip*.29,snow,7);
      if (side>0 && random()<.33) {
        const h = .075 + random()*.274;
        cap.icicle(x,eave-.065-h,d+lip,.007,.039,h,0x9ed5f6,5);
        if(h>.258) icicles.push(at(x,eave-.07-h,d+lip));
      }
    }
    cap.box(0,eave+.025,side*(d-.04),width-.2,.106,.18,snow);
    const x = side*(w-.079);
    rod([x,eave, d-.059],[x+side*.035,eave+.2,d+.088],.114,ink,6);
    cap.rod([x,eave+.133,d-.059],[x+side*.035,eave+.273,d+.088],.091,snow,6);
    box(x,top+.073,0,.155,.33,.26,slate,true);
    rod([x,top+.3,0],[x-side*.19,top+.45,0],.099,slate,6);
    cap.rod([x,top+.38,0],[x-side*.19,top+.5,0],.071,snow,6);
  }
  box(0,top-.08,0,width,.264,.23,ink,true);
  box(0,top+.054,0,width+.04,.083,.25,grey);
  cap.rod([-w-.004,top+.192,0],[w+.004,top+.192,0],.111,snow,8);
  return at(perch,top+.192+.111,0);
}

function calligraphy(text,bg='#ce2730',fg='#ffe290') {
  return (c,w,h)=>{
    c.fillStyle=bg; c.fillRect(0,0,w,h);
    c.fillStyle=c.strokeStyle=fg;
    c.lineWidth=2; c.strokeRect(3,3,w-6,h-6);
    c.textAlign='center'; c.textBaseline='middle';
    const vertical = w<h;
    const size = Math.min(w/(vertical?1:text.length),h/(vertical?text.length:1))*.84;
    c.font='bold '+size+'px KaiTi, STKaiti, serif';
    if (vertical) [...text].forEach((s,i)=>c.fillText(s,w/2,h*(i+.5)/text.length));
    else c.fillText(text,w/2,h*.544);
  };
}

function beam({box,panel,rod},width,y,z,posts) {
  box(0,y,z,width,.19,.17,wood,true);
  box(0,y+.05,z,width,.12,.193,teal);
  box(0,y+.06,z+.105,width,.025,.019,gold);
  panel(0,y+.118,z+.111,width-.12,.146,Math.round(width*105),22,(c,w,h)=>{
    c.fillStyle='#156167'; c.fillRect(0,0,w,h);
    c.strokeStyle='#f7c967'; c.lineWidth=2;
    for(let x=0;x<w;x+=40) {
      c.beginPath(); c.moveTo(x,11); c.lineTo(x+10,2); c.lineTo(x+20,11);
      c.lineTo(x+10,20); c.lineTo(x,11); c.lineTo(x-20,11); c.stroke();
      c.fillStyle='#f4694d'; c.fillRect(x+8,9,4,4);
    }
  });
  for(const x of posts) {
    box(x,.1,z,.26,.29,.26,grey,true);
    rod([x,.39,z],[x,y,z],.09,red,10);
    for(const h of [.42,y-.18]) rod([x,h,z],[x,h+.037,z],.104,gold,8);
    box(x,y-.13,z,.244,.127,.25,teal);
    box(x,y-.056,z,.393,.076,.304,red,true);
    for(const s of [-1,1]) rod([x,y-.34,z],[x+s*.29,y,z],.042,wood,5);
  }
}

function lattice({box,glow,panel},u,y,z,width,height,closed) {
  if(closed) {
    box(u,y,z-.042,width,height,.03,amber);
    // A paper screen lit from within, frosted at the edges of the panes.
    panel(u,y+height*.5,z-.01,width,height,128,144,(c,w,h)=>{
      const light=c.createRadialGradient(61,66,5,65,72,93);
      light.addColorStop(0,'#fffac2');
      light.addColorStop(.58,'#ffca6d');
      light.addColorStop(1,'#ca5535');
      c.fillStyle=light;
      c.fillRect(0,0,w,h);
      c.strokeStyle='rgba(255,250,230,.64)';
      c.lineWidth=1.6;
      c.beginPath();
      for(let i=1;i<30;i++){
        const x=i*4.1, len=19+7*Math.sin(3.3*i)+11*Math.cos(1.35*i);
        c.moveTo(x,h);c.lineTo(x+6,h-len);
        c.moveTo(x+3,h-len*.5);c.lineTo(x-3,h-len*.79);
      }
      c.stroke();
    });
    for(const side of [-1,1])panel(u+side*width*.125,y+height*.55,z-.007,width*.217,width*.217,76,76,c=>{
      c.translate(38,38); c.fillStyle='#d72824';
      for(let i=0;i<8;i++){
        c.rotate(Math.PI/4); c.fillRect(-2,-36,4,33);
        c.beginPath(); c.arc(0,-27,5,0,Math.PI*2); c.fill();
        c.beginPath(); c.ellipse(5,-14,5,9,.46,0,Math.PI*2); c.fill();
      }
    });
  }
  const thin = .031;
  for(const sign of [-1,1]) {
    box(u+sign*width*.5,y,z,.065,height,.099,wood);
    box(u+sign*width*.39,y+.055,z,thin,height-.11,.04,wood);
    box(u,y+height*(.5+sign*.36),z,width,thin,.043,wood);
  }
  for(const h of [y,y+height-.054]) box(u,h,z,width,.054,.081,wood);
  box(u,y,z,.042,height,.083,red);
  for(let j=-2;j<=2;j++) {
    for(const sign of [0,1]) box(u+j*width*.127,y+sign*height*.87,z,.028,height*.13,.051,wood);
  }
  for(const s of [-1,1]) {
    box(u+s*width*.249,y+.088,z,.025,height-.185,.046,wood);
    for(const h of [y+height*.22,y+height*.78]) box(u+.32*width*s,h,z,width*.138,.028,.048,wood);
  }
  glow(u,y+height*.55,z+.05,width*1.58,0xff8331,.204);
}

// The north room remains open through its central bay. Solid, translucent
// looking paper panes alternate with open fretwork on the other walls.
function hallInterior({box,rod,cone,glow,panel},parts) {
  box(0,.27,-1.437,8.26,northEave-.45,.02,0xffac57);
  box(0,.27,-1.413,8.26,.59,.04,wood);
  for(const side of [-1,1]){
    const x = 2.86*side;
    box(x,.29,-1.286,1.65,1.91,.23,0x582332,true);
    for(let i=0;i<4;i++){
      const y=.35+.45*i;
      box(x,y,-1.118,1.66,.054,.41,0xb96134);
      for(let j=0;j<9;j++){
        const u=x+(j-4)*.153;
        box(u,y+.054,-1.07,.137,.228+parts.random()*.163,.21,
          [0xba3e26,0x386672,0xffcf73,0x84393b][(i+j)%4]);
        box(u,y+.111,-.959,.122,.025,.012,gold);
      }
    }
    box(side*1.394,.3,-.56,.608,.127,.65,wood,true);
    for(const dx of [-.22,.22]) {
      for(const dz of [-.237,.237]) rod([side*1.394+dx,.25,-.56+dz],[side*1.394+dx,dz<0?1.26:.72,-.56+dz],.037,wood);
      box(side*1.394,.699,-.56+dx,.55,.062,.054,wood);
    }
    box(side*1.394,1.19,-.79,.586,.077,.075,wood);
    box(side*1.394,.44,-.79,.16,.77,.065,red);
  }
  const pictureY=(.27+northEave-.45)*.5;
  box(0,pictureY-.996,-1.328,1.38,1.992,.08,wood,true);
  panel(0,pictureY,-1.28,1.23,1.82,154,228,c=>{
    c.fillStyle='#ffe79e'; c.fillRect(0,0,154,228);
    c.fillStyle='#d45027'; c.beginPath(); c.arc(92,54,25,0,2*Math.PI); c.fill();
    for(let r=0;r<4;r++){
      c.fillStyle=['#b89c68','#87826a','#436361','#363345'][r];
      c.beginPath(); c.moveTo(0,228);
      for(let x=0;x<=155;x+=5)c.lineTo(x,110+r*24+22*Math.sin(x*.059+r*3)+8*Math.sin(x*.14));
      c.lineTo(155,228); c.fill();
    }
    c.fillStyle='#c43c2a'; c.fillRect(18,31,12,20);
  });
  for(const x of [-.64,.64]) for(const z of [-.25,.25]) box(x,.27,z,.076,.574,.076,wood);
  box(0,.84,0,1.59,.105,.75,wood,true);
  cone(0,.945,0,.215,.31,.108,0x5b7993);
  for(let j=0;j<7;j++)parts.ball(.156*Math.cos(j*1.63),1.077+.011*j,-3.76+.167*Math.sin(j*1.63),.093,.09,.093,0xff7214);
  for(const x of [-.48,.48]) cone(x,.945,.205,.054,.064,.113,lit,10);
  // Lacquered tea chest, blue and white pottery and a red woven carpet.
  box(0,.277,.163,1.911,.012,1.624,0x8e2532);
  for(const x of [-.878,.878])box(x,.289,.163,.033,.007,1.5,gold);
  for(const z of [-.582,.91])box(0,.289,z,1.787,.007,.022,gold);
  box(.426,.953,-.132,.35,.185,.219,0x9e2928,true);
  box(.426,1.124,-.132,.364,.042,.227,red);
  box(.426,1.065,-.013,.068,.069,.014,gold);
  cone(-.484,.945,-.023,.083,.148,.215,0x296e91);
  cone(-.484,1.16,-.023,.148,.078,.129,0xffecc3);
  cone(-.484,1.289,-.023,.088,.092,.046,0x296e91);
  for(let j=-1;j<=1;j++){
    const u=-.484+j*.209, y=1.637+.1*Math.cos(j*3);
    rod([-.484,1.32,-.023],[u,y,-.05],.015,wood,5);
    parts.ball(u,y,-3.81,.074,.062,.065,0xf7463d);
    parts.ball((u-.484)*.5,(y+1.389)*.5,-3.79,.045,.045,.042,0xff6253);
  }
  for(const x of [-2.28,2.28]){
    box(x,.276,.36,.8,.68,.6,0xdb7334,true);
    cone(x,.956,.36,.098,.174,.25,0x38568a);
    cone(x,1.206,.36,.176,.083,.125,0x456c96);
    for(const s of [-1,1]) {
      rod([x,1.3,.36],[x+s*.16,1.86,.36],.015,wood,5);
      for(const h of [1.6,1.82])parts.ball(x+s*.15,h,-3.4,.113,.069,.085,0xed3341);
    }
  }
  glow(0,1.61,.58,3.33,0xff9d48,.3);
}

// The back lane is narrow. Put the paper panes up above the coping, with
// shallow masonry sills that fit between the house and the garden wall.
function backWindow(local,u,top,width,height) {
  const {box}=local;
  const y=top-height;
  box(u,y-.068,.027,width+.18,height+.153,.047,slate,true);
  lattice(local,u,y,.102,width,height,true);
  box(u,y-.093,.089,width+.273,.083,.16,ink);
  local.snow.box(u,y-.024,.11,width+.237,.041,.122,snow);
  box(u,top+.012,.095,width+.151,.046,.115,teal);
}

function gable(local,width,eave,rise,overhang) {
  const {box,rod}=local;
  const r=width*.218;
  const y=eave-.282-r;
  moonWindow(local,0,y,.018,r,width>3);
  for(const s of [-1,1]){
    box(s*(width/2-.085),.25,.023,.124,eave-.45,.079,slate);
    box(s*(width/2-.085),eave-.39,.058,.236,.157,.159,teal);
    box(s*(width/2-.085),eave-.296,.064,.271,.041,.173,gold);
    if(width>3)knot(local,s*1.09,eave-.293,.115,1.036);
  }
  box(0,eave-.253,.067,width+.034,.082,.128,wood);
  box(0,y-r-.065,.086,r*1.6,.08,.183,slate);
  local.snow.box(0,y-r+.015,.106,r*1.53,.042,.161,snow);
  // A recessed round vent and stepped brick courses in the triangular peak.
  const v=overhang-.084, h=eave+.411*rise;
  for(let i=1;i<=3;i++){
    box(0,eave+rise*.195*i,v+.003,width*(.92-.221*i),.036,.031,slate);
  }
  rod([0,h,v],[0,h,v+.039],rise*.222,ink,16);
  rod([0,h,v+.039],[0,h,v+.057],rise*.165,teal,16);
  for(let i=-1;i<=1;i++)box(i*rise*.082,h-rise*.14,v+.071,.032,rise*.28,.03,gold);
}

function northRoom(parts,lantern,icicles,fx) {
  const local=facing(parts,0,-3.76,0);
  const rear=facing(parts,0,-5.415,Math.PI);
  const {box,panel,rod,at,glow} = local;
  const eave=northEave, lintel=eave-.58, sill=.79;
  const windowY=(sill+lintel)*.5;
  box(0,.001,0,8.91,.248,3.73,grey,true);
  box(0,.247,0,8.69,.027,3.64,0x9b6557);
  box(0,.261,-1.55,8.49,eave-.305,.21,grey);
  for(let y=.337;y<eave-.36;y+=.24)box(0,y,-1.662,8.331,.018,.018,0x4c6180);
  for(const s of [-1,1]){
    box(4.16*s,.27,0,.236,eave-.295,3.12,grey,true);
    gable(facing(parts,4.278*s,-3.76,s*Math.PI/2),3.12,eave,northRise,4.69-4.278);
    for(let y=.406;y<eave-.25;y+=.234)box(4.281*s,y,0,.018,.017,3.105,slate);
    box(2.685*s,.27,1.274,2.99,.53,.147,wood,true);
    for(let i=0;i<6;i++) box((1.52+.457*i)*s,.326,1.357,.378,.391,.044,red);
    for(let i=0;i<2;i++)lattice(local,s*(1.916+i*1.397),sill,1.276,1.39,lintel-sill,i===1);
    for(const x of [1.18,2.61,4.065]) box(s*x,.27,1.28,.113,eave-.325,.15,red);
    box(1.076*s,.27,1.291,.188,lintel-.255,.126,wood,true);
    panel(s*1.076,(lintel+.333)*.5,1.368,.163,lintel-.359,48,660,
      calligraphy(s>0?'瑞雪迎春至':'红梅报喜来'));
    box(3.99*s,.236,-1.66,.638,eave-.322,.07,slate);
    knot(rear,1.25*s,eave-.316,.105,.956);
    // Paper lanterns and broad porch columns frame the open hall.
    for(const x of [1.632,3.42])lantern(...at(x*s,eave-.252,1.89),.295);
    glow(2.45*s,windowY+.25,1.56,3.39,0xff9e46,.19);
    fx.light(...at(2.45*s,windowY,1.44),3.54,0xffb642);
  }
  rear.box(0,eave-.336,.033,8.623,.144,.156,wood);
  rear.box(0,eave-.295,.119,8.623,.065,.026,teal);
  for(const x of [-2.5,0,2.5])backWindow(rear,x,eave-.503,1.68,1.42);
  box(0,lintel,1.283,8.23,.55,.134,wood);
  box(0,lintel+.034,1.363,2.05,.196,.046,amber);
  for(let j=-7;j<=7;j++)box(j*.136,lintel+.034,1.397,.025,.196,.035,wood);
  beam(local,8.86,eave-.338,1.68,[-4.13,-2.635,-1.18,1.18,2.635,4.13]);
  box(0,lintel-.029,1.831,1.635,.497,.111,0xe4a24a,true);
  panel(0,lintel+.221,1.899,1.544,.424,300,82,calligraphy('福满京华','#134657'));
  for(let i=0;i<2;i++)box(0,i*.105+.004,2.097-i*.17,2.67-i*.166,.104,.48,grey,true);
  hallInterior(local,parts);
  const lampY=lintel-.589;
  rod([0,eave-.115,.49],[0,lampY+.35,.49],.021,wood);
  local.cone(0,lampY,.49,.187,.324,.236,lit,8);
  local.cone(0,lampY+.234,.49,.325,.105,.122,red,8);
  local.cone(0,lampY-.054,.49,.111,.188,.059,gold,8);
  fx.light(...at(0,lampY+.03,.76),2.61,0xffbe59);
  const perch=roof(local,9.38,4.087,eave,northRise,icicles,-.68);
  const ridge=eave+northRise;
  for(const x of [-3.41,3.64]){
    const z=-4.44;
    parts.box(x,ridge-.628,z,.439,1.206,.428,slate,0,true);
    for(let i=0;i<6;i++)parts.box(x,ridge-.159+.124*i,z,.453,.019,.444,grey);
    parts.box(x,ridge+.562,z,.566,.099,.543,ink);
    parts.snow.box(x,ridge+.661,z,.569,.08,.545,snow);
    parts.box(x,ridge+.656,z,.327,.099,.326,ink);
    fx.smoke(x,ridge+.756,z,2.07,.919,0xe2ecff,.32,true);
  }
  return perch;
}

function wing(parts,side,lantern,icicles,fx) {
  const west = side<0, length=west?4.7:3.26, h=west?2.84:2.34;
  const x=side*4.51, z=west?1.086:.32, rise=west?.872:.663;
  const local=facing(parts,x,z,-side*Math.PI/2);
  const rear=facing(parts,x+side*.9935,z,side*Math.PI/2);
  const {box,at,rod,glow}=local;
  box(0,0,0,length,.196,2.456,slate,true);
  box(0,.196,-.894,length,h-.196,.199,grey,true);
  gable(facing(parts,x,z-length/2,Math.PI),1.845,h+.128,rise,.411/2);
  rear.box(0,h-.109,.059,length,.08,.13,wood);
  knot(rear,0,h-.096,.105,.774);
  for(const s of [-1,1]) {
    box(s*(length*.5-.09),.191,0,.18,h-.178,1.845,grey,true);
    for(let y=.36;y<h-.15;y+=.21){
      box(s*length*.5,y,0,.024,.018,1.89,0x475d7c);
    }
    const u = s*(length-.976)*.25+s*.488;
    const width=(length-1.42)*.5;
    box(u,.196,.829,width,.474,.138,wood);
    lattice(local,u,.67,.829,width,h-.944,true);
    box(s*.431,.196,.829,.835,h-.307,.15,red);
    lattice(local,s*.43,.709,.928,.706,h-.967,true);
    box(s*.196,.686,.929,.192,.204,.054,gold);
    rod([s*.196,.81,.981],[s*.196,.635,.981],.025,ink);
    backWindow(rear,-u,h-.163,width*.89,h-1.268);
    if(west)lantern(...at(s*(length*.5-.555),h-.16,1.271),.229);
  }
  // Positive local u faces the street on the east wing only.
  const end=side*(length*.5+.024);
  box(end,h*.52,0,.057,h*.65,1.462,slate,true);
  // Moon window on the street-facing gable.
  for(const [size,paint,offset] of [[.518,ink,.053],[.451,amber,.107],[.403,lit,.146]]){
    rod([end,h*.55,0],[end+side*offset,h*.55,0],size,paint,20);
  }
  for(let j=-2;j<=2;j++){
    const d=Math.sqrt(.45**2-(j*.159)**2);
    box(end+side*.165,h*.55-d,j*.159,.037,2*d,.028,wood);
    box(end+side*.165,h*.55+j*.159,.002,.037,.031,2*d,wood);
  }
  glow(end+side*.194,h*.55,0,1.975,0xff7534,.31);
  fx.light(...at(end+side*.194,h*.55,0),1.86,0xffb64f);
  box(0,.009,1.29,1.17,.092,.364,grey);
  beam(local,length+.084,h-.223,1.012,[-length/2+.105,-.893,.893,length/2-.105]);
  return roof(local,length+.411,2.694,h+.128,rise,icicles,west?.28:.17);
}

// Both faces are modelled so the inner timber braces are visible from the yard.
// Local x starts at the hinge and runs towards the seam between the leaves.
function vermilionDoor({box,rod,panel},side,half) {
  const u=t=>-side*t;
  box(u(half*.5),0,0,half-.012,1.752,.074,0xb02b24,0,true);
  for(let i=0;i<5;i++) {
    box(u(.085+i*.16),.018,.039,.148,1.715,.014,i%2?0xbc3028:0xd0402d);
  }
  for(const h of [.155,1.389]){
    box(u(half*.5),h,.05,half-.017,.087,.038,red);
    box(u(half*.5),h,-.052,half-.021,.112,.04,wood);
    for(let j=0;j<4;j++){
      const x=u(.13+j*.18);
      rod([x,h+.043,.062],[x,h+.043,.099],.027,gold,8);
    }
  }
  const x=u(half-.137);
  rod([x,.799,.04],[x,.799,.104],.102,ink,12);
  rod([x,.799,.103],[x,.799,.14],.045,gold,8);
  const ring=t=>[x+.073*Math.cos(t),.739+.08*Math.sin(t),.134];
  for(let i=0;i<12;i++)rod(ring(i*Math.PI/6),ring((i+1)*Math.PI/6),.019,gold,5);
  panel(u(half*.46),1.14,.056,.444,.444,0,96,96,c=>{
    c.translate(48,48); c.rotate(Math.PI/4); c.fillStyle='#fa4b38';
    c.fillRect(-33,-33,66,66); c.strokeStyle='#ffd07c'; c.lineWidth=3; c.strokeRect(-31,-31,62,62);
    c.rotate(-Math.PI/4); c.fillStyle='#301727'; c.font='bold 47px KaiTi,serif';
    c.textAlign='center'; c.textBaseline='middle'; c.fillText('福',0,4);
  });
}

function gate(parts,lantern,icicles,fx) {
  const local=facing(parts,3.35,4.076,0);
  const {box,panel,rod,at,glow,cone}=local;
  box(0,.009,0,2.75,.134,1.015,slate,true);
  box(0,.003,.616,2.35,.074,.295,grey,true);
  local.snow.box(0,.075,.591,2.344,.032,.19,snow);
  // A warm stone passage from the snowy lane to the paved path in the yard.
  for(let i=0;i<3;i++) {
    box(0,.042,-.63-i*.235,1.42,.082-.031*i,.229,i%2?0xbd8b69:0xe5b480);
  }
  box(0,.143,-.046,1.343,.008,.811,0x86352e);
  for(const s of [-1,1]) box(s*.599,.151,-.046,.026,.006,.803,gold);
  box(0,1.913,.153,1.708,.201,.379,wood);
  fx.doors({
    x:3.35,y:.16,z:4.245,width:1.63,height:1.752,paint:0xffc570,
    surfaces:[[4.58,.143],[4.76,.107],[4.84,.074],[5.57,.038]],
    build:vermilionDoor,
  });
  for(const side of [-1,1]) {
    box(side*1.14,.14,0,.536,2.007,.704,grey,true);
    knot(facing(parts,3.35+side*1.408,4.076,side*Math.PI/2),0,2.107,.049,.918);
    box(side*.922,.11,.297,.213,1.997,.192,wood,true);
    for(const h of [.26,1.49]) cone(side*.816,h,.205,.037,.037,.181,gold,8);
    panel(side*.926,1.037,.414,.168,1.766,43,374,calligraphy(side===1?'春归大地家家喜':'福到人间户户欢'));
    box(1.17*side,.024,.634,.324,.29,.332,grey,true);
    rod([side*1.17,.419,.516],[side*1.17,.419,.755],.205,slate,12);
    rod([side*1.17,.419,.755],[side*1.17,.419,.777],.148,grey,12);
    local.snow.cone(1.17*side,.591,.634,.175,.094,.067,snow,8);
    lantern(...at(1.206*side,1.996,.638),.291);
    glow(1.206*side,1.373,.857,2.166,0xff612a,.34);
  }
  beam(local,2.877,2.013,.399,[-1.379,1.379]);
  box(0,1.91,.494,1.778,.347,.119,red,true);
  panel(0,2.085,.562,1.718,.305,286,64,calligraphy('四季平安'));
  roof(local,3.231,1.433,2.329,.66,icicles);
}

export function houses(parts,lantern,icicles,fx) {
  const north=northRoom(parts,lantern,icicles,fx);
  const west=wing(parts,-1,lantern,icicles,fx);
  const east=wing(parts,1,lantern,icicles,fx);
  gate(parts,lantern,icicles,fx);
  return [north,east,west];
}
