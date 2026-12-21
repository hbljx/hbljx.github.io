// Repeated bays share a local facade coordinate system. Recessed painted
// interiors sit behind real jambs, projecting sills and moulded lintels.
const white = 0xfbf9f1, wall = 0xe6e2d9, shade = 0x959bb0, stone = 0xceccc8;
const roof = 0x455975, lead = 0x253957, gold = 0xedb948;
const front = -.63, back = -4.17, middle = -2.4;
const pi = Math.PI;
// Shared elevations for the three storeys, from the lawn up.
export const terrace = 1.39, balcony = 3.06, cornice = 4.43;
const sills = [.28, terrace+.245, balcony+.25];
const heads = [terrace-.465, balcony-.33, cornice-.344];

function room(index) {
  return (c, w, h) => {
    const curtains = ['#e69b6d','#728fa0','#7c92af','#e7c087','#7fa6aa'];
    const warm = index % 4 === 0;
    const light = c.createLinearGradient(0,0,0,h);
    light.addColorStop(0,'#163044');
    light.addColorStop(.62,warm ? '#b67859' : '#315872');
    light.addColorStop(1,warm ? '#ffc27c' : '#8cb2c5');
    const rect = (x,y,width,height,color) => {
      c.fillStyle=color;
      c.fillRect(x*w,y*h,width*w,height*h);
    };
    rect(0,0,1,1,light);
    if (index%3===0) {
      // Library shelves.
      for (let row=0;row<3;row++) {
        rect(.12,.48+row*.15,.76,.03,'#7a4637');
        for (let i=0;i<6;i++) {
          const a=(row+i)%5;
          rect(.18+i*.10,.37+row*.15+a*.01,.085,.11-a*.01,curtains[a]);
        }
      }
    } else {
      // Gilt frame, console, a vase and a lamp.
      rect(.24,.26,.45,.26,'#dbb470');
      rect(.27,.28,.39,.217,'#516278');
      rect(.12,.74,.74,.04,'#633d38');
      rect(.2,.78,.05,.19,'#8a554a');
      rect(.74,.78,.05,.19,'#8a554a');
      rect(.53,.65,.115,.09,'#b8e6e5');
      rect(.32,.57,.035,.17,'#fdc375');
      rect(.26,.55,.17,.08,'#ffdf96');
    }
    const drape=curtains[index%5];
    for (const side of [1,-1]) {
      c.save();
      c.translate(side===1?0:w,0);
      c.scale(w*side,h);
      c.fillStyle=drape;
      c.beginPath();c.moveTo(0,0);c.lineTo(.35,0);
      c.quadraticCurveTo(.33,.32,.12,.47);
      c.lineTo(.24,1);c.lineTo(0,1);c.fill();
      c.restore();
    }
    // The upper sash shades the interior, below the moving reflection.
    const lintel=c.createLinearGradient(0,0,0,.44*h);
    lintel.addColorStop(0,'#0d182ccd');lintel.addColorStop(1,'#0d182c00');
    rect(0,0,1,.44,lintel);
    const trim='#e5f3ed';
    for (let i=1;i<4;i++) rect(0,i*.25,1,.024,trim);
    rect(.475,0,.05,1,trim);
    rect(0,0,1,.055,'#1a3345');
  };
}

function facade(p,x,z,yaw) {
  const cs=Math.cos(yaw), sn=Math.sin(yaw);
  return (u,y,v,w,h,d,color,ink=false)=>{
    p.box(x+u*cs+v*sn,y,z-u*sn+v*cs,w,h,d,color,yaw,ink);
  };
}

// The south-facing state rooms share an open gallery. Recessing the
// furnishings behind the sash gives the near windows parallax on orbit.
function stateRoom(p,x,index,y,h) {
  const put=facade(p,x,front,0), dark=0x483440, brass=0xf8bd5a;
  const curtain=[0x355275,0x7f4354,0x276a70,0x4b567d][index%4];
  const floor=terrace+.042, ceiling=balcony-.034, tie=y+h*.47, lamp=y+h-.137;
  put(0,floor-.021,-.39,.763,.021,.71,0x883d46);
  put(0,floor,-.75,.769,ceiling-floor,.031,index%2?0x873c36:0x253c58);
  put(0,floor+.005,-.127,.491,.026,.247,0xb5764e);
  for(const side of [-1,1]) {
    put(.305*side,y-.013,-.034,.156,h+.046,.093,wall);
    put(.373*side,floor,-.395,.019,ceiling-floor,.674,0x413549);
    put(.23*side,y-.01,.033,.033,h+.04,.077,lead);
    for(let j=0;j<4;j++) {
      const u=side*(.239-.023*j);
      p.rod([x+u,y+h+.003,front-.086],[x+.23*side,tie,front-.069],.024,curtain,6);
      p.rod([x+.23*side,tie,front-.069],[x+u,y-.02,front-.098],.024,curtain,6);
    }
    put(.212*side,tie-.022,-.064,.068,.026,.067,brass);
  }
  put(0,y,.046,.019,h,.022,stone);
  for(let j=1;j<4;j++)put(0,y+h*j/4,.049,.46,.017,.021,stone);
  // Pendant lamps, carved mantels and writing tables alternate with sofas.
  p.rod([x,balcony-.01,front-.39],[x,lamp+.014,front-.39],.012,brass,5);
  for(let j=-1;j<=1;j++) {
    p.rod([x,lamp+.025,front-.39],[x+j*.091,lamp-.016,front-.386],.009,brass,5);
    p.ball(x+j*.091,lamp,front-.386,.028,.052,.028,0xffedb1);
  }
  if(index%3===0) {
    for(let row=0;row<5;row++) {
      put(0,y-.062+row*.196,-.647,.61,.033,.137,dark);
      for(let j=-3;j<=3;j++)put(.078*j,y-.029+row*.196,-.635,.064,.139,.082,
        [0x976344,0xf6b05b,0x436585,0xc5916d][(j+row+4)%4]);
    }
  } else {
    put(0,tie-.01,-.713,.438,.309,.026,brass);
    put(0,tie+.009,-.692,.399,.267,.024,0x568091);
    if(index%2) {
      put(0,floor,-.621,.473,.387,.141,0xe5c295);
      put(0,floor+.387,-.621,.527,.033,.181,white);
      put(0,floor+.004,-.538,.311,.282,.041,dark);
      for(let j=-1;j<=1;j++)p.cone(x+.055*j,floor+.008,front-.508,.057,.004,.116+.072*(j===0),0xff9042,6);
    } else {
      put(0,floor+.014,-.51,.579,.165,.245,curtain);
      put(0,floor+.17,-.603,.58,.178,.087,curtain);
      for(const u of [-.248,.248])put(u,floor+.163,-.49,.076,.119,.207,curtain);
    }
  }
  p.glow(x,lamp+.004,front-.375,.74,0xffad4f,.48);
  p.cone(x,floor+.008,front-.31,.058,.03,.227,dark);
  p.cone(x,floor+.235,front-.31,.153,.153,.025,0xb87846);
  p.cone(x,floor+.26,front-.31,.038,.052,.105,0x94d6ee);
  for(let i=-1;i<=1;i++)p.ball(x+.041*i,floor+.411-.017*Math.abs(i),front-.31,.034,.051,.033,0xffbfa8);
}

function bay(p,x,z,yaw,i,level) {
  const put=facade(p,x,z,yaw);
  const y=sills[level], top=heads[level], h=top-y;
  const w=level===0?.39:.445;
  if(z===front && level===1) stateRoom(p,x,i,y,h);
  else {
    put(0,y-.039,.015,w+.087,h+.072,.05,shade);
    put(0,y,.043,w,h,.02,lead);
    p.panel(x+Math.sin(yaw)*.056,y+h*.5,z+Math.cos(yaw)*.056,w-.029,h-.015,yaw,54,88,room(i));
  }
  p.glass(x,z,yaw,y,w-.03,h);
  for(const d of [-1,1]) put(d*(w+.024)*.5,y,.065,.041,h,.055,white);
  put(0,y-.044,.074,w+.135,.057,.121,white);
  put(0,top,.057,w+.11,.061,.096,white);
  if(level!==1)return;
  put(0,top+.071,.071,w+.139,.067,.147,stone);
  put(0,top+.14,.078,w+.186,.04,.165,white);
  if(i%2===0) {
    const a=top+.185;
    const edge=(u,b)=>[x+Math.cos(yaw)*u+Math.sin(yaw)*.16,a+b,z-Math.sin(yaw)*u+Math.cos(yaw)*.16];
    p.face([edge(-.31,0),edge(.31,0),edge(0,.127)],stone);
    for(const d of [-1,1]) p.slab(x+Math.cos(yaw)*d*.157+Math.sin(yaw)*.164,a+.067,
      z-Math.sin(yaw)*d*.157+Math.cos(yaw)*.164,.36,.032,.05,white,0,yaw,-d*.38);
  }
}

function column(p,x,z,y,top,r) {
  p.box(x,y,z,r*2.62,.105,r*2.62,stone);
  p.cone(x,y+.105,z,r*1.25,r,.1,white,12);
  p.cone(x,y+.205,z,r,r*.83,top-y-.46,white,16);
  p.cone(x,top-.26,z,r*.87,r*1.26,.105,stone,12);
  p.cone(x,top-.16,z,r*1.21,r*1.21,.068,white,12);
  p.box(x,top-.095,z,r*2.53,.095,r*2.53,white);
  // Ionic scrolls beneath the projecting capital.
  for(const d of [-1,1]) p.rod([x+d*r,top-.152,z-r*.89],[x+d*r,top-.152,z+r*.89],r*.32,white,8);
}

function vestibule(p,fx) {
  const x=0,y=terrace,z=.52,width=1.38,height=balcony-y-.036;
  const navy=0x142f49,brass=0xffc461;
  // The doors turn into a recessed hall, with the runner below their sweep.
  p.box(0,y,-.06,width,.009,1.15,0xf5c187);
  p.box(0,y+.009,-.01,.82,.008,1.048,0xb23141);
  for(const side of [-1,1]){
    p.box(side*.371,y+.017,-.01,.026,.004,1.048,brass);
    p.box(side*.767,y,-.047,.126,height,1.124,wall);
    p.box(side*.752,y,z,.119,height,.137,white);
    p.box(side*.767,y,z+.043,.17,.138,.127,stone);
    p.box(side*.767,y,z+.043,.17,.057,.143,white);
    p.box(side*.752,y+height-.092,z,.159,.088,.167,stone);
    p.box(side*.767,y,-.498,.584,height,.259,wall);
  }
  p.box(0,y+height,z,1.683,.056,.254,white);
  // A luminous gallery beyond the colonnade. Put the pilasters and
  // chandelier in front of the backdrop to preserve parallax on orbit.
  p.panel(0,y+height*.5,-.528,1.451,height+.01,0,192,176,(c,w,h)=>{
    const gradient=c.createLinearGradient(0,0,0,h);
    gradient.addColorStop(0,'#bc5c32');
    gradient.addColorStop(.43,'#ffdb89');
    gradient.addColorStop(1,'#ffb25c');
    c.fillStyle=gradient;c.fillRect(0,0,w,h);
    c.fillStyle='#a65433';c.fillRect(0,h-24,w,24);
    c.fillStyle='#ffe8a3';c.fillRect(0,h-30,w,6);
    c.fillStyle='#ffe0a2';c.fillRect(0,18,w,7);
    for(const u of [4,143]){
      c.strokeStyle='#d38147';c.lineWidth=3;
      c.strokeRect(u,33,45,103);
      c.fillStyle='#fffbc2';c.fillRect(u+16,69,13,24);
      c.fillStyle='#a75724';c.fillRect(u+13,93,19,4);
    }
    for(const [r,color] of [[41,'#bb7340'],[37,'#fff4b7'],[30,'#ffad4a'],[27,'#fffacc']]){
      c.fillStyle=color;c.beginPath();c.arc(w/2,80,r,pi,2*pi);
      c.lineTo(w/2+r,h);c.lineTo(w/2-r,h);c.fill();
    }
    c.fillStyle='#c2702d';
    for(const u of [86,102]) c.fillRect(u,52,4,124);
    for(const v of [83,115]) c.fillRect(68,v,56,4);
  });
  for(const side of [-1,1]){
    p.cone(side*.427,y,-.369,.065,.055,height-.054,0xffd582,10);
    p.box(side*.427,y,-.369,.159,.152,.155,0xffaa53);
    p.box(side*.427,y+.152,-.369,.178,.048,.166,brass);
  }
  const lamp=balcony-.58;
  p.rod([0,balcony,-.122],[0,lamp,-.122],.017,gold,6);
  for(const i of [-1,0,1]){
    if(i) p.rod([0,lamp,-.122],[i*.179,lamp+.047,-.122],.017,gold,6);
    p.ball(i*.179,lamp+.063,-.122,.044,.069,.047,0xfff1a7);
  }
  p.glow(0,lamp,-.121,1.43,0xffb556,.69);
  fx.doors({x,y,z,width,height,paint:0xffcf7e,surfaces:[[1.21,y]],build(leaf,side,half){
    const u=-side*half*.5;
    leaf.box(u,.026,0,half-.012,height-.033,.066,navy);
    const upper=height-.673;
    for(const [base,h] of [[.107,.384],[.56,upper]]){
      leaf.box(u,base,.036,half-.163,h,.02,0xb88750);
      leaf.box(u,base+.025,.048,half-.207,h-.05,.011,base>.5?0x35566c:0x23425b);
      leaf.box(u,base,-.035,half-.166,h,.012,0x37546d);
    }
    for(let i=1;i<4;i++)leaf.box(u,.56+upper*i/4,.056,half-.206,.026,.014,navy);
    leaf.box(u,.58,.056,.023,upper-.043,.014,navy);
    leaf.box(u,.053,.037,half-.07,.035,.02,brass);
    const handle=-side*(half-.075);
    for(const h of [.531,.735])leaf.rod([handle,h,.033],[handle,h,.098],.029,gold,8);
    leaf.rod([handle,.515,.096],[handle,.755,.096],.023,brass,8);
  }});
}

function south(p,fx) {
  // Curved bay behind the double-height south colonnade.
  const z=-.69;
  p.cone(0,.035,z,1.07,1.07,terrace-.038,stone,32);
  p.cone(0,balcony,z,1.07,1.07,cornice-balcony+.015,stone,32);
  vestibule(p,fx);
  for(let j=-2;j<=2;j++) {
    const yaw=j*.529, x=Math.sin(yaw)*1.077, depth=z+Math.cos(yaw)*1.077;
    const put=facade(p,x,depth,yaw);
    if(Math.abs(j)===2){
      put(0,.16,-.025,.581,cornice-.22,.057,wall);
      bay(p,x,depth,yaw,j+4,1);
    }else{
      put(0,balcony,-.025,.581,cornice-balcony-.06,.057,wall);
    }
    bay(p,x,depth,yaw,j+5,2);
  }
  const center=-.59;
  const disk=(y,r,h,c)=>p.cone(0,y,center,r,r,h,c,42);
  disk(.024,1.84,.081,shade);
  disk(.105,1.79,.058,white);
  disk(terrace-.176,1.82,.11,stone);
  disk(terrace-.066,1.875,.066,white);
  disk(balcony,1.716,.093,shade);
  disk(balcony+.093,1.733,.054,white);
  disk(cornice,1.829,.133,stone);
  disk(cornice+.133,1.873,.06,white);
  disk(cornice+.193,1.768,.038,roof);
  const deck=cornice+.231;
  const pos=(a,r,y)=>[Math.sin(a)*r,y,center+Math.cos(a)*r];
  // Radial joints on the lead roof, and a narrow concentric drip edge.
  for(let i=-9;i<=9;i++){
    const angle=i*.167;
    p.rod(pos(angle,.1,deck),pos(angle,1.754,deck),.011,0x65768c,4);
    if(i<9)p.rod(pos(angle,1.61,deck),pos(angle+.167,1.61,deck),.018,lead,4);
  }
  const columnAngles=[-1.44,-1.035,-.633,.633,1.035,1.44];
  for(let j=0;j<columnAngles.length;j++){
    const theta=(j-2.5)*.575;
    const [x,,cz]=pos(theta,1.624,0);
    p.box(x,.159,cz,.317,terrace-.326,.319,white,theta);
    p.box(x,.15,cz,.381,.128,.375,stone,theta);
    // Leave the centre aisle open between the two front columns.
    const [cx,,columnZ]=pos(columnAngles[j],1.624,0);
    column(p,cx,columnZ,terrace,cornice,.113);
    if(j===5)continue;
    // Lower arch soffits in the open arcade.
    for(let n=0;n<8;n++){
      const a=n*pi/8, b=(n+1)*pi/8;
      const t1=theta+.2875+.195*Math.cos(a), t2=theta+.2875+.195*Math.cos(b);
      const crown=terrace-.172;
      p.face([pos(t1,1.77,crown-.292*(1-Math.sin(a))),pos(t2,1.77,crown-.292*(1-Math.sin(b))),
        pos(t2,1.77,crown),pos(t1,1.77,crown)],wall);
    }
  }
  // The two terraces and roof balustrade follow the footprint of the bow.
  for(const [y,r,c,h] of [[terrace,1.742,lead,.26],[balcony+.147,1.649,white,.26],[deck-.02,1.776,white,.20]]) {
    for(let i=0;i<39;i++){
      const a=-1.50+i*3/39, b=a+3/39;
      p.rod(pos(a,r,y),pos(a,r,y+h),i%8===0?.039:.019,c,6);
      p.rod(pos(a,r,y+h),pos(b,r,y+h),.027,c,6);
    }
  }
  for(const side of [-1,1]){
    // Both stairs descend along the facade, outside the portico.
    const steps=12, run=1.34/steps, rise=(terrace+.006)/(steps+1);
    const at=(step,offset=0)=>[side*(1.61+run*step),terrace+.006-rise*step+offset,.72];
    for(let n=0;n<=steps;n++){
      const [x,y]=at(n);
      p.box(x,0,.324,run+.009,y,.81,stone);
      p.box(x,y,.324,run+.018,.024,.828,white);
      for(let j=1;j*.207<y;j++)p.box(x,j*.207,.73,run,.011,.016,shade);
      if(n%2===0)p.rod(at(n),at(n,.286),.022,lead,6);
    }
    p.rod(at(0,.286),at(steps,.286),.03,lead,8);
    p.rod(at(0,-.129),at(steps,-.129),.047,white,6);
    p.box(side*2.98,.015,.711,.18,.37,.17,white);
    p.ball(side*2.98,.45,.711,.102,.102,.102,stone,1);
  }
  p.shadow(0,.018,.18,5.55,3.39,.58);
}

// Solid panelled doors share the navy paint and brass hardware of the south entry.
// Local zero is the face of the jamb, just proud of the projecting stone courses.
function doubleDoor(put,y,w,h) {
  const navy=0x142f49, brass=0xffc461;
  put(0,y,0,w+.06,h,.05,0x0b1829);
  for(const s of [-1,1]){
    const u=s*w*.25;
    put(u,y,.033,w*.5-.012,h,.045,navy);
    for(const [base,height] of [[.105,.296],[.494,.431]]){
      put(u,y+base*h,.059,w*.354,height*h,.018,0xb88750);
      put(u,y+base*h+.016,.069,w*.354-.032,height*h-.032,.014,0x24465f);
      put(u,y+base*h+.042,.078,w*.354-.084,height*h-.084,.012,0x19364f);
    }
    put(u,y+.026,.059,w*.45,.032,.018,brass);
    const handle=s*w*.065;
    for(const t of [.392,.572])put(handle,y+t*h,.088,.042,.037,.078,gold);
    put(handle,y+.392*h,.127,.027,.18*h+.037,.027,brass);
    put(s*(w/2+.04),y,.032,.08,h,.134,white);
    put(s*(w/2+.04),y,.047,.104,.112,.16,stone);
  }
  put(0,y-.026,.064,w+.225,.035,.241,white);
  put(0,y+h,.047,w+.193,.059,.166,white);
}

function sideEntry(p,side) {
  // Project the vestibule up to the first arch, leaving the outer arch open.
  const put=facade(p,side*4.84,-2.49,side*pi/2);
  put(0,.018,-.302,.949,terrace-.044,.604,wall);
  put(0,0,.285,.938,.065,.725,stone);
  put(0,.065,.164,.904,.07,.456,white);
  doubleDoor(put,.135,.692,terrace-.234);
  put(0,.135,.286,.566,.009,.202,0xa13241);
}

function north(p) {
  const porch=-5.0;
  for(let i=0;i<6;i++)p.box(0,0,porch-.673+i*.083,3.36,.064*(i+1),.096,stone);
  p.box(0,0,-4.71,3.61,.4,1.11,wall);
  for(const x of [-1.51,-1.054,-.59,.59,1.054,1.51])column(p,x,-5.013,.4,cornice-.14,.095);
  const put=facade(p,0,back-.13,pi);
  const top=heads[1], fan=top-.302;
  put(0,.4,-.067,1.03,top-.395,.14,wall);
  doubleDoor(put,.4,.864,fan-.459);
  // Fanlight above the leaves, below the existing upper-storey cornice.
  put(0,fan,.024,.864,.302,.076,lead);
  const hub=[0,fan+.01,back-.203];
  const arc=t=>[.405*Math.cos(t),hub[1]+.27*Math.sin(t),back-.203];
  for(let i=0;i<12;i++){
    const a=arc(i*pi/12),b=arc((i+1)*pi/12);
    p.face([hub,a,b],0xffcf84);
    p.rod(a,b,.014,white,6);
    if(i%2===0)p.rod(hub,a,.011,lead,6);
  }
  for(const s of [-1,1])put(s*.472,fan,.032,.08,.302,.134,white);
  put(0,top,.052,1.072,.076,.18,white);
  put(0,top+.076,.065,1.129,.047,.206,stone);
  put(0,.401,.567,.763,.01,.794,0xa13241);
  for(const s of [-1,1])put(s*.344,.411,.567,.019,.004,.794,gold);
  p.box(0,cornice-.14,-4.76,3.81,.16,1.213,stone);
  p.box(0,cornice-.01,-4.76,3.87,.073,1.26,white);
  for(const side of [-1,1])p.slab(.974*side,cornice+.35,-4.76,2.093,.113,1.26,white,0,0,-.301*side);
  const base=cornice+.06;
  p.face([[-1.879,base,-5.32],[1.879,base,-5.32],[0,base+.58,-5.32]],wall);
  p.face([[-1.879,base,-4.18],[1.879,base,-4.18],[0,base+.58,-4.18]],shade);
  p.rod([0,base+.2,-5.339],[0,base+.2,-5.38],.129,gold,12);
}

function roofDetails(p,fx) {
  const {box,rod,face}=p;
  const points=[[-4.24,-.604],[4.24,-.604],[4.24,-4.196],[-4.24,-4.196]];
  for(let i=0;i<4;i++){
    const [a,b]=points[i], [c,d]=points[(i+1)%4];
    const point=(t,s)=>[(a+t*(c-a))*(1-.29*s),cornice+.15+s*.46,middle+(b+t*(d-b)-middle)*(1-.60*s)];
    face([point(0,0),point(1,0),point(1,1),point(0,1)],i===0?roof:lead);
    const count=i%2===0?27:10;
    for(let j=0;j<count;j++) rod(point(j/count,0),point(j/count,1),.012,0x8290a0,5);
  }
  box(0,cornice+.565,middle,6.07,.082,1.471,roof,0,true);
  box(0,cornice+.639,middle,2.88,.122,1.16,stone);
  box(0,cornice+.76,middle,3.01,.05,1.27,lead);
  for(const x of [-3.51,-2.64,2.64,3.51]){
    for(const side of [-1,1]){
      const z=middle+side*.96;
      box(x,cornice+.227,z,.243,.589,.302,white);
      box(x,cornice+.697,z,.286,.058,.338,stone);
      box(x,cornice+.816,z,.308,.052,.367,stone);
      box(x,cornice+.868,z,.211,.036,.25,lead);
    }
  }
  for(const z of [front,back]) {
    for(let i=0;i<=40;i++){
      const x=-4.18+.209*i;
      box(x,cornice+.186,z,.048,.233,.066,white);
      if(i%5===0)box(x,cornice+.18,z,.161,.255,.15,wall);
    }
    box(0,cornice+.396,z,8.51,.069,.124,white);
  }
  for(const x of [-4.18,4.18]){
    for(let i=0;i<16;i++)box(x,cornice+.18,back+.22*i,.072,.233,.055,white);
    box(x,cornice+.396,middle,.124,.069,3.59,white);
  }
  const finial=cornice+2.68;
  rod([0,cornice+.767,middle],[0,finial,middle],.027,lead,10);
  p.ball(0,finial,middle,.057,.057,.057,gold,1);
  fx.flag(.016,finial-.079,middle,1.49,.813,'usa');
}

export function house(p,fx) {
  const {box}=p;
  // Three storeys with a rusticated ground floor and a dentilled cornice.
  const sill=sills[1], head=heads[1], opening=head-sill;
  box(0,.026,middle,8.5,sill-.026,3.54,wall);
  box(0,head,middle,8.5,cornice+.086-head,3.54,wall);
  box(0,sill,middle-.39,8.5,opening,2.76,wall);
  box(0,sill,front-.39,2.3,opening,.78,wall);
  for(const side of [-1,1])box(4.225*side,sill,front-.39,.05,opening,.78,wall);
  for(const [y,h,w,color] of [[.026,.13,.13,shade],[.155,.065,.076,white],[terrace-.194,.134,.089,stone],
    [terrace-.064,.062,.126,white],[balcony+.025,.052,.043,stone],[cornice-.132,.051,.054,shade],
    [cornice-.073,.059,.069,white],[cornice+.025,.083,.103,stone],[cornice+.108,.088,.15,white]]) {
    box(0,y,middle,8.5+2*w,h,3.54+2*w,color);
  }
  for(const z of [front,back]){
    const sign=z===front?1:-1;
    for(let y=.295;y<terrace-.21;y+=.132)box(0,y,z+sign*.004,8.5,.013,.018,stone);
    for(let k=-5;k<=5;k++){
      if(sign===1 && Math.abs(k)<2)continue;
      for(let j=0;j<3;j++){
        if(z===back && k===0 && j<2)continue;
        const x=z===back && Math.abs(k)===1 ? k*.844 : k*.766;
        bay(p,x,z,sign===1?0:pi,k+8+j,j);
      }
    }
    for(let k=-24;k<=24;k++) box(k*.174,cornice-.023,z+.072*sign,.077,.056,.08,white);
    for(const side of [-1,1]) for(let i=0;.215+.246*i<cornice-.25;i++)
      box(side*4.124,.215+.246*i,z,.207+(i%2)*.139,.215,.086,white);
  }
  for(const side of [-1,1]){
    for(let k=0;k<4;k++){
      for(let j=0;j<3;j++){
        if(j===0 && (k===1 || k===2))continue;
        bay(p,side*4.25,middle+(k-1.5)*.781,side*pi/2,3+k+j,j);
      }
    }
    sideEntry(p,side);
    // Low arcaded wings capped by a slate parapet.
    box(5.019*side,terrace-.026,-2.49,1.59,.163,1.15,stone);
    box(5.019*side,terrace+.136,-2.49,1.615,.068,1.183,white);
    box(5.019*side,terrace+.202,-2.49,1.57,.037,1.094,roof);
    for(let i=0;i<3;i++)for(const z of [-2.971,-1.996])
      column(p,side*(4.412+i*.623),z,.021,terrace-.013,.066);
    for(const x of [4.72,5.34]) {
      for(let i=0;i<12;i++){
        const a=i*pi/12, b=(i+1)*pi/12;
        p.rod([side*(x+.28*Math.cos(a)),terrace-.292+.266*Math.sin(a),-1.996],
          [side*(x+.28*Math.cos(b)),terrace-.292+.266*Math.sin(b),-1.996],.044,white,6);
      }
    }
  }
  south(p,fx);
  north(p);
  roofDetails(p,fx);
}
