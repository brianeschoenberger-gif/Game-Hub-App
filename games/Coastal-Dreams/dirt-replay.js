// One six-second ring plus the best clip. Sample after the physics step.
// Time is local to playback. Never feed the cinematic pose to the simulation.
export function createReplay({driving,targets,T,heightAt}) {
  const frames=new Array(361);
  let write=0,count=0,last=-1,clip=null,pending=null,live=null,clock=0,pose=null;
  function clear(){
    clip=pending=live=pose=null;
    write=count=clock=0;
    last=-1;
  }
  function capture(time,landing){
    if(live)return;
    if(landing&&landing.distance>Math.max(clip?.distance||0,pending?.distance||0)){
      pending={distance:landing.distance,end:time+.62,begin:time-landing.airtime-1.05};
    }
    if(last>=0&&time-last<1/60-.00001)return;
    last=time;
    frames[write]=driving.capturePose();
    write=(write+1)%frames.length;
    count=Math.min(count+1,frames.length);
    if(pending&&time>=pending.end){
      const path=[];
      for(let i=count;i>0;i--){
        const f=frames[(write-i+frames.length)%frames.length];
        if(f.time>=pending.begin)path.push(f);
      }
      if(path.length>1)clip={path,distance:pending.distance,hits:targets.events.slice()};
      pending=null;
    }
  }
  function play(){
    if(!clip||live)return;
    live=driving.capturePose();
    pose={...live};
    clock=clip.path[0].time;
    step(0);
  }
  function stop(){
    if(!live)return;
    driving.applyPose(live);
    targets.show(live.time);
    live=pose=null;
  }
  function step(dt){
    clock+=dt*.35;
    const path=clip.path;
    const i=path.findIndex(f=>f.time>clock);
    if(i<1){stop();return}
    const a=path[i-1],b=path[i],t=(clock-a.time)/(b.time-a.time);
    for(const field of Object.keys(a)){
      if(typeof a[field]==='number')pose[field]=a[field]+(b[field]-a[field])*t;
    }
    driving.applyPose(pose);
    targets.show(clock,clip.hits);
  }
  const position=new T.Vector3(),look=new T.Vector3();
  function view(){
    const {x,y,z,heading}=pose;
    const a=heading+.92+(clock-clip.path[0].time)*.15;
    const cx=x+Math.sin(a)*11,cz=z+Math.cos(a)*11;
    look.set(x,y+1,z);
    position.set(cx,Math.max(heightAt(cx,cz)+1.7,y+2.6),cz);
    for(let k=1;k<=8;k++){
      const t=k/8;
      position.y=Math.max(position.y,look.y+(heightAt(x+(cx-x)*t,z+(cz-z)*t)+.65-look.y)/t);
    }
    return {position,look,fov:48};
  }
  return {capture,clear,play,stop,step,view,get pose(){return pose},get active(){return !!live},
    get ready(){return !!clip},snapshot:()=>({active:!!live,ready:!!clip,samples:count,clipSamples:clip?.path.length||0})};
}
