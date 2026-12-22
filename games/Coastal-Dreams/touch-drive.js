// Each held pointer owns its button until release, cancellation or pause.
export function createTouchDrive({state,canvas,preferences}) {
  if(!matchMedia('(any-pointer: coarse)').matches&&!navigator.maxTouchPoints)return ()=>{};
  document.body.classList.add('touch-drive');
  const pad=document.createElement('div');
  pad.id='touch-pad';
  document.body.append(pad);
  const held=new Map();
  const send=(key,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{key}));
  function release(id){
    const b=held.get(id);
    if(!b)return;
    held.delete(id);
    if(![...held.values()].includes(b)){
      send(b.dataset.key,false);
      b.classList.remove('pressed');
    }
  }
  function clear(){for(const id of held.keys())release(id)}
  function button(parent,key,label,caption,hold=false){
    const b=document.createElement('button');
    parent.append(b);
    b.dataset.key=key;
    b.textContent=caption;
    b.setAttribute('aria-label',label);
    if(hold) {
      b.addEventListener('pointerdown',e=>{
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        held.set(e.pointerId,b);
        b.classList.add('pressed');
        send(key,true);
      });
      for(const type of ['pointerup','pointercancel','lostpointercapture'])
        b.addEventListener(type,e=>release(e.pointerId));
    }else b.onclick=()=>{clear();send(key,true);send(key,false)};
    return b;
  }
  function group(id){
    const group=document.createElement('div');
    group.id=id;
    pad.append(group);
    return group;
  }
  const steer=group('touch-steer'),pedals=group('touch-pedals'),actions=group('touch-actions');
  button(steer,'a','Left','‹',true);
  button(steer,'d','Right','›',true);
  button(pedals,'s','Reverse or walk back','↓',true);
  const brake=button(pedals,' ','Brake or jump','Brake',true);
  button(pedals,'w','Accelerate or walk forward','↑',true);
  const retry=button(actions,'x','Restart run','Retry');
  const swap=button(actions,'k','Change vehicle','Truck');
  const paint=button(actions,'u','Change paint','Paint');
  const watch=button(actions,'y','Jump replay','Replay');
  const view=button(actions,'o','Toggle first person','View');
  const use=button(actions,'e','Interact','Use');
  let look=null;
  canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch')look={id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  canvas.addEventListener('pointermove',e=>{
    if(!look||look.id!==e.pointerId||state.mode!=='play'||state.replaying)return;
    const rate=preferences.lookRate()*2;
    state.yaw-=(e.clientX-look.x)*rate;
    state.pitch=Math.max(-.12,Math.min(1.1,state.pitch+(e.clientY-look.y)*rate));
    state.lastLook=state.time;
    look.x=e.clientX;look.y=e.clientY;
  });
  for(const type of ['pointerup','pointercancel'])window.addEventListener(type,e=>{
    if(look?.id===e.pointerId)look=null;
  });
  window.addEventListener('blur',clear);
  document.addEventListener('visibilitychange',clear);
  return (race,dirt,garage)=>{
    const replay=dirt.replay.active;
    pad.hidden=state.mode!=='play';
    if(pad.hidden||replay)clear();
    steer.hidden=pedals.hidden=replay;
    const pit=race&&dirt.atPit()&&!replay;
    swap.hidden=!pit;
    paint.hidden=!pit||state.vehicleId==='suv'||!garage.unlocks.includes('sunset');
    watch.hidden=!replay&&(!race||!dirt.replay.ready||state.jump.airborne);
    retry.hidden=!race||replay;
    view.hidden=replay||!!race&&!state.photo;
    use.hidden=replay||!!race;
    const caption=replay?'Resume':'Replay';
    if(watch.textContent!==caption)watch.textContent=caption;
    const pedal=state.driving?'Brake':'Jump';
    if(brake.textContent!==pedal)brake.textContent=pedal;
  };
}
