import {trackOffset,trackRise} from './dirt-track.js?v=arena1';
import {scoreLanding,launchZone} from './dirt-score.js?v=arena1';
import {createTargets} from './dirt-smash.js?v=arena1';
import {createReplay} from './dirt-replay.js?v=arena1';

export const startLine={name:'Pacific Dirt',x:328,z:180};
export const onDirt=(x,z)=>trackRise(x,z)>0;
const validLine=(x,z)=>Math.abs(trackOffset(x,z))<=10.1;
const feet=m=>Math.round(m*3.28084)+' ft';
const seconds=t=>t.toFixed(2)+' s';
const positive=n=>Number.isFinite(n)&&n>0?n:0;

export function createDirtSession({T,scene,state,vehicle,heightAt,driving,gameplay,audio}){
  const dust=makeDust(T,scene);
  const targets=createTargets({T,scene,heightAt});
  const replay=createReplay({T,driving,targets,heightAt});
  const jump=state.jump,records={};
  const key=id=>'coastal-pacific-dirt-v1'+(id==='suv'?'':'-'+id);
  for(const id of ['suv','monster','trophy']){
    let saved;
    try{saved=JSON.parse(localStorage.getItem(key(id)))}catch{}
    records[id]={lap:positive(saved?.lap),jump:positive(saved?.jump),score:positive(saved?.score),splits:Array.isArray(saved?.splits)?saved.splits.slice(0,4).map(positive):[]};
  }
  let stats,gate,started,previousZ,finish,lastLap,lastScore,lastHits,score,clean,hits,landing,grade,award;
  let landingId=0,run=0;
  let splits=[],delta=null,popup='',popupUntil=0;
  function notify(text,duration=1.1){
    popup=text;
    popupUntil=state.time+duration;
  }
  const zones=new Set();
  function save(){
    try{localStorage.setItem(key(state.vehicleId),JSON.stringify(stats))}catch{}
  }
  function newLap(start=null){
    run++;
    started=start;
    gate=score=clean=hits=0;
    zones.clear();splits=[];delta=null;
    targets.reset();
  }
  function reset(){
    stats=records[state.vehicleId];
    jump.best=stats.jump;
    jump.last=lastLap=lastScore=lastHits=0;
    previousZ=state.z;
    finish=-10;popupUntil=0;
    award=grade='';
    landing=null;
    replay.clear();
    newLap();
    dust.reset();
  }
  addEventListener('coastal-progress-reset',()=>{
    for(const id in records){
      records[id]={lap:0,jump:0,score:0,splits:[]};
      try{localStorage.removeItem(key(id))}catch{}
    }
    reset();
  });
  reset();
  function settle(){
    lastLap=state.time-started;
    finish=state.time;
    lastScore=score;
    lastHits=hits;
    const unlocked=gameplay.recordDirt({score,clean,hits});
    award=unlocked.includes('trophy')?'Trophy truck unlocked':unlocked.length?'Sunset paint unlocked':'';
    stats.score=Math.max(stats.score,score);
    if(!stats.lap||lastLap<stats.lap){
      stats.lap=lastLap;
      stats.splits=splits;
      notify('Personal best   '+seconds(lastLap),2);
    }else notify('Lap   '+seconds(lastLap),2);
    save();
  }
  function update(dt,free){
    const {x,z,time}=state;
    const event=landing;
    landing=null;
    const here=onDirt(x,z);
    const crosses=previousZ>168&&z<=168&&x<360;
    previousZ=z;
    dust.update(dt,vehicle,state,here,heightAt,driving.profile);
    if(!free||!state.driving||!here||!validLine(x,z)){
      if(started!==null){
        if(free&&state.driving){notify('Off course   ·   Lap void');state.message='Lap void. Cross the start line to try again.'}
        newLap();
      }
      return;
    }
    if(crosses){
      if(gate===4&&started!==null)settle();
      newLap(time);
    }
    if(started===null)return;
    targets.update(state,vehicle,driving.profile);
    if(targets.events.length>hits){
      audio.smash();
      notify('Target   +50');
    }
    score+=(targets.events.length-hits)*50;
    hits=targets.events.length;
    const zone=event&&launchZone(event);
    const valid=zone&&validLine(event.startX,event.startZ)&&
      ((zone==='main'&&gate===0)||(zone!=='main'&&gate===2));
    if(valid){
      landingId++;
      if(event.distance>stats.jump){jump.best=stats.jump=event.distance;save()}
      grade='';
      if(!zones.has(zone)){
        zones.add(zone);
        const result=scoreLanding(event);
        clean+=Number(result.clean);
        score+=result.points;
        notify((result.clean?'Clean landing':'Touchdown')+'   +'+result.points);
        grade=(result.clean?'Clean':'Landed')+'  +'+result.points;
      }
    }
    replay.capture(time,valid?event:null);
    const before=gate;
    if(gate===0&&z<56&&x<360)gate=1;
    if(gate===1&&x>382&&z>=72)gate=2;
    if(gate===2&&x>382&&z>=173)gate=3;
    if(gate===3&&x<360&&z>196)gate=4;
    if(gate!==before){
      splits.push(time-started);
      const best=stats.splits[before];
      delta=best?time-started-best:null;
    }
  }
  function atPit(){
    return !jump.airborne&&Math.abs(state.speed)<.5&&Math.hypot(state.x-startLine.x,state.z-startLine.z)<14;
  }
  function readout(){
    const {time,z}=state;
    const title='Pacific Dirt   /   '+(started===null?driving.profile.name:seconds(time-started));
    let tip=started===null?'Cross the start line clockwise':
      ['Take the big jump','Bank right at the flags','Clear the doubles','Turn right around the bend','Cross the start line'][gate];
    if(atPit())tip=document.body.classList.contains('touch-drive')?'Hold ↑ to launch':'Hold W to launch  ·  K change vehicle';
    if(started!==null&&gate===0&&z<118)tip='Bank right at the flags';
    if(time-jump.landedAt<1.5)tip='Landed   /   '+feet(jump.last);
    if(jump.airborne)tip=feet(jump.distance)+'   /   '+jump.time.toFixed(1)+' s airborne';
    if(time-finish<3)tip=(award||'Lap '+seconds(lastLap))+'   /   '+lastScore+' pts';
    const statsText=[stats.jump?'Best '+feet(stats.jump):'Clockwise circuit',stats.lap?seconds(stats.lap):'',stats.score?stats.score+' pts':''].filter(Boolean).join('  ·  ');
    const split=started===null?'':'Sector '+(gate+1)+'/5'+(delta===null?'':'   /   '+(delta>0?'+':'−')+seconds(Math.abs(delta))+' vs best');
    return {title,tip,stats:statsText,score,hits,clean,gate,split,behind:delta>0,
      running:started!==null,popup:time<popupUntil?popup:''};
  }
  function snapshot(){
    return {onDirt:onDirt(state.x,state.z),gate,elapsed:started===null?null:state.time-started,
      lastLap,bestLap:stats.lap,bestScore:stats.score,...jump,vehicle:state.vehicleId,
      run,delta,splits,valid:started!==null,score,clean,hits,lastScore,lastHits,landingId,grade,
      replay:replay.snapshot(),debris:targets.count,...gameplay.garage()};
  }
  return {update,reset,readout,snapshot,replay,atPit,land:event=>{landing=event;audio.touchdown(event.impact)}};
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
  function update(dt,vehicle,state,here,heightAt,profile){
    const speed=Math.abs(state.speed),j=state.jump;
    if(here&&state.driving&&!j.airborne&&speed>2){
      budget+=dt*Math.min(44,speed*2.3);
      if(j.landedAt===state.time)budget+=15;
      const s=Math.sin(state.heading),c=Math.cos(state.heading);
      while(budget>=1){
        budget--;
        head=(head+1)%count;
        const i=head*3,side=head%2?1:-1;
        arr[i]=state.x+s*profile.halfBase+c*side*profile.halfWidth;
        arr[i+2]=state.z+c*profile.halfBase-s*side*profile.halfWidth;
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
