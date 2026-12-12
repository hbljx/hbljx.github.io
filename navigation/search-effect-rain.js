import { createDiorama } from './diorama.js';
import { model } from './rain-shop/model.js';
import { buildShop } from './rain-shop/store.js';
import { buildStreet } from './rain-shop/street.js';
import { buildProps } from './rain-shop/props.js';
import { pavement } from './rain-shop/pavement.js';
import { rain } from './rain-shop/rain.js';

export function createRainShop(canvas,gl,start){
  return createDiorama(canvas,gl,start,buildScene);
}

function buildScene(scene){
  const parts=model(scene);
  const shop=buildShop(scene,parts);
  const signal=buildStreet(scene,parts);
  buildProps(parts);
  parts.finish();
  const ground=pavement(scene);
  const weather=rain(scene);
  return (phase,renderer,camera,update)=>{
    shop(phase);
    const reflect=signal(phase.time) || update;
    if(reflect) weather(phase.time,false);
    ground(renderer,camera,phase.time,reflect);
    weather(phase.time,true);
  };
}
