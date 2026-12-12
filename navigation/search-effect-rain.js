import * as THREE from 'three';
import { model } from './rain-shop/model.js';
import { buildShop } from './rain-shop/store.js';
import { buildStreet } from './rain-shop/street.js';
import { buildProps } from './rain-shop/props.js';
import { pavement } from './rain-shop/pavement.js';
import { rain } from './rain-shop/rain.js';

const {clamp}=THREE.MathUtils;
const initial={yaw:.49, pitch:.34, zoom:1, x:0, y:0};

// Keep the page scrollable outside the model. A horizontal touch drag or a
// primary mouse drag orbits, two fingers or a wheel zoom around the pointer.
function controls(canvas,view,redraw) {
  const pointers=new Map();
  function pan(x,y){
    const limit=Math.max(.05,view.zoom*.42-.29);
    view.x=clamp(x,-limit,limit);
    view.y=clamp(y,-limit*.8,limit*.8);
  }
  function scale(factor,x,y){
    const previous=view.zoom;
    view.zoom=clamp(previous*factor,.74,4);
    if(previous===view.zoom) return false;
    const rect=canvas.getBoundingClientRect(), k=view.zoom/previous;
    pan((x-rect.left-rect.width/2)/rect.width*(1-k)+view.x*k,
        (y-rect.top-rect.height/2)/rect.width*(1-k)+view.y*k);
    return true;
  }
  function release(){
    for(const id of pointers.keys()) if(canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    pointers.clear();
    canvas.removeAttribute('data-dragging');
  }
  canvas.addEventListener('pointerdown',e=>{
    if(pointers.size>=2 || e.button>2) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,e);
    canvas.setAttribute('data-dragging','');
  });
  canvas.addEventListener('pointermove',e=>{
    const last=pointers.get(e.pointerId);
    if(!last) return;
    const dx=e.clientX-last.clientX, dy=e.clientY-last.clientY, width=canvas.clientWidth;
    if(pointers.size===2){
      const other=[...pointers.values()].find(p=>p.pointerId!==e.pointerId);
      const distance=p=>Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY);
      scale(distance(e)/Math.max(1,distance(last)),(last.clientX+other.clientX)/2,(last.clientY+other.clientY)/2);
      pan(view.x+dx/width/2,view.y+dy/width/2);
    } else if(e.buttons!==1 || e.shiftKey){
      pan(view.x+dx/width,view.y+dy/width);
    } else {
      view.yaw-=dx*5/width;
      view.pitch=clamp(view.pitch+dy*2.6/width,.055,1.38);
    }
    pointers.set(e.pointerId,e);
    redraw();
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture']){
    canvas.addEventListener(event,e=>{
      pointers.delete(e.pointerId);
      if(!pointers.size) canvas.removeAttribute('data-dragging');
    });
  }
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('wheel',e=>{
    if(e.ctrlKey || e.metaKey || !e.deltaY) return;
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);
    if(scale(Math.exp(-clamp(delta,-180,180)*.0017),e.clientX,e.clientY)){
      e.preventDefault();
      redraw();
    }
  },{passive:false});
  canvas.addEventListener('dblclick',()=>{Object.assign(view,initial);redraw();});
  return release;
}

export function createRainShop(canvas,gl,start){
  // Three also writes data-engine; keep the search provider on the shared canvas.
  const provider=canvas.dataset.engine;
  const renderer=new THREE.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  if(provider) canvas.dataset.engine=provider;
  renderer.setClearColor(0,0);
  const scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,68);
  const parts=model(scene);
  const shop=buildShop(scene,parts);
  const signal=buildStreet(scene,parts);
  buildProps(parts);
  parts.finish();
  const ground=pavement(scene);
  const weather=rain(scene);
  const view={...initial};
  let changed=true,width=0,height=0,reduced=false;
  function redraw(){ changed=true;start(); }
  const release=controls(canvas,view,redraw);
  canvas.addEventListener('webglcontextrestored',redraw);

  function compose(){
    width=canvas.width; height=canvas.height;
    renderer.setViewport(0,0,width,height);
    const {yaw,pitch,zoom,x,y}=view;
    const sin=Math.sin(pitch),cos=Math.cos(pitch);
    const span=Math.max(17.1,(17*sin+7.4*cos+.4)*width/height)/zoom;
    const h=span*height/width;
    camera.left=(-.5-x)*span;
    camera.right=(.5-x)*span;
    camera.top=h/2+y*span;
    camera.bottom=-h/2+y*span;
    camera.updateProjectionMatrix();
    const centre=2.59;
    camera.position.set(29*Math.sin(yaw)*cos,centre+29*sin,29*Math.cos(yaw)*cos);
    camera.lookAt(0,centre,0);
  }

  return {
    density:1.35,release,
    render(phase){
      if(gl.isContextLost()) return;
      if(phase.reduced && !reduced){
        Object.assign(view,initial);
        changed=true;
      }
      reduced=phase.reduced;
      const update=changed || width!==canvas.width || height!==canvas.height;
      if(update) compose();
      shop(phase);
      const reflect=signal(phase.time) || update;
      if(reflect) weather(phase.time,false);
      ground(renderer,camera,phase.time,reflect);
      weather(phase.time,true);
      renderer.render(scene,camera);
      changed=false;
    },
  };
}
