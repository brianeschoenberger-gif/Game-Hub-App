import {trackOffset,trackRise} from './dirt-track.js?v=jump1';

export const startLine={name:'Pacific Dirt',x:328,z:180};
export const onDirt=(x,z)=>trackRise(x,z)>0;

// The gantry starts the clock. Cross the two straights and both bends in
// order and stay on the dirt to register a lap. No penalty for open practice.
export function createDirtSession({T,scene,state,vehicle,heightAt}){
  const recordKey='coastal-pacific-dirt-v1';
  let bestLap=0,lastLap=0,started=null,gate=0,finish=-10,record=false;
  let previousZ=0;
  const jump=state.jump;
  try{
    const saved=JSON.parse(localStorage.getItem(recordKey));
    if(saved?.lap>0&&Number.isFinite(saved.lap))bestLap=saved.lap;
    if(saved?.jump>0&&Number.isFinite(saved.jump))jump.best=saved.jump;
  }catch{}
  function save(){
    try{localStorage.setItem(recordKey,JSON.stringify({lap:bestLap,jump:jump.best}))}catch{}
  }
  function reset(){
    started=null;
    gate=0;
    finish=-10;
    previousZ=state.z;
    dust.reset();
  }
  addEventListener('coastal-progress-reset',()=>{
    bestLap=lastLap=jump.last=jump.best=0;
    reset();
    try{localStorage.removeItem(recordKey)}catch{}
  });
  const dust=makeDust(T,scene);
  function update(dt,free){
    const {x,z,driving,time}=state;
    const here=onDirt(x,z),onLine=here&&Math.abs(trackOffset(x,z))<=10.1;
    const crosses=previousZ>168&&z<=168&&x<360;
    previousZ=z;
    dust.update(dt,vehicle,state,here,heightAt);
    if(!free||!driving||!onLine){
      started=null;
      gate=0;
      return;
    }
    if(jump.landedAt===time&&jump.last===jump.best)save();
    if(crosses){
      if(gate===4&&started!==null){
        lastLap=time-started;
        finish=time;
        record=!bestLap||lastLap<bestLap;
        if(record){bestLap=lastLap;save()}
      }
      gate=0;
      started=time;
    }
    if(started===null)return;
    if(gate===0&&z<56&&x<360)gate=1;
    if(gate===1&&x>382&&z>=72)gate=2;
    if(gate===2&&x>382&&z>=173)gate=3;
    if(gate===3&&x<360&&z>196)gate=4;
  }
  const feet=m=>Math.round(m*3.28084)+' ft';
  const seconds=t=>t.toFixed(2)+' s';
  function readout(){
    const {time,x,z}=state;
    const nearStart=started===null&&Math.hypot(x-startLine.x,z-startLine.z)<14;
    let title='Pacific Dirt';
    let tip=nearStart?'Hold W for the big jump':'Follow the arrows clockwise';
    if(started!==null){
      title+='   /   '+seconds(time-started);
      tip=['Take the big jump','Bank right at the flags','Clear the doubles','Turn right around the bend','Cross the start line'][gate];
      if(gate===0&&z<118)tip='Bank right at the flags';
    }
    let stats=jump.best?'Best jump '+feet(jump.best):'Clockwise circuit';
    if(bestLap)stats+='  ·  Best lap '+seconds(bestLap);
    if(time-finish<3)tip=(record?'Best lap  ':'Lap  ')+seconds(lastLap);
    if(time-jump.landedAt<1.35)tip='Landed  '+feet(jump.last);
    if(jump.airborne)tip=feet(jump.distance)+'  ·  '+jump.time.toFixed(1)+' s in the air';
    return {title,tip,stats};
  }
  function snapshot(){
    return {onDirt:onDirt(state.x,state.z),gate,elapsed:started===null?null:state.time-started,
      lastLap,bestLap,...jump};
  }
  return {update,reset,readout,snapshot};
}

// One batch of small, translucent dust puffs. They drift from the rear
// tire contact patches, with a heavier short burst on touchdown.
function makeDust(T,scene){
  const count=64,arr=new Float32Array(count*3),alpha=new Float32Array(count);
  const ages=new Float32Array(count),velocity=new Float32Array(count*3);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(arr,3));
  geo.setAttribute('opacity',new T.BufferAttribute(alpha,1));
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute float opacity;
      varying float fade;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((1.22-opacity)*590./max(-eye.z,.1),1.,128.);
        fade=opacity;
      }`,
    fragmentShader:`
      varying float fade;
      void main(){
        float r=length(gl_PointCoord-.5);
        float a=(1.-smoothstep(.01,.5,r))*fade;
        gl_FragColor=vec4(.58,.31,.14,a);
        #include <colorspace_fragment>
      }`
  });
  const cloud=new T.Points(geo,material);
  cloud.frustumCulled=false;
  scene.add(cloud);
  let head=0,budget=0;
  function reset(){ages.fill(0);alpha.fill(0);cloud.visible=false;budget=0}
  reset();
  function update(dt,vehicle,state,here,heightAt){
    const speed=Math.abs(state.speed),j=state.jump;
    if(here&&state.driving&&!j.airborne&&speed>2){
      budget+=dt*Math.min(44,speed*2.3);
      if(j.landedAt===state.time)budget+=15;
      const s=Math.sin(state.heading),c=Math.cos(state.heading);
      while(budget>=1){
        budget--;
        head=(head+1)%count;
        const i=head*3,side=head%2?1:-1;
        arr[i]=state.x+s*1.4+c*side*.95;
        arr[i+2]=state.z+c*1.4-s*side*.95;
        arr[i+1]=heightAt(arr[i],arr[i+2])+.31;
        velocity[i]=(Math.random()-.5)*1.35+side*c;
        velocity[i+1]=.48+Math.random()*.8;
        velocity[i+2]=(Math.random()-.5)*1.35-side*s;
        ages[head]=.55+Math.random()*.34;
      }
    }
    if(!here&&!cloud.visible)return;
    let live=0;
    for(let k=0;k<count;k++){
      if(ages[k]<=0)continue;
      const i=k*3;
      ages[k]-=dt;
      for(let a=i;a<i+3;a++)arr[a]+=velocity[a]*dt;
      alpha[k]=Math.max(0,ages[k]*.33);
      live++;
    }
    cloud.visible=live>0;
    if(live)geo.attributes.position.needsUpdate=geo.attributes.opacity.needsUpdate=true;
  }
  return {update,reset};
}
