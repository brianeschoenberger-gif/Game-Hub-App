const stop = (name,z,x=-927) => ({name,x,z});
const routes = {
  race: [stop('South gate',420),stop('Downtown',320),stop('Encinitas arch',205),
    stop('B Street',30),stop('101 finish',-60)],
  tour: [stop('Encinitas arch',205),stop('Turn left on B Street',38),
    stop('Moonlight approach',33,-1000),stop('Beach overlook',33,-1080)],
  photo: [
    {...stop('Encinitas arch',245),subject:[-930,205]},
    {...stop('La Paloma Theatre',188),subject:[-913,157]},
    {...stop('Moonlight Beach',33,-1080),subject:[-1180,30]}
  ]
};

// Rival covers the first 30 m in 3 seconds and then holds 20 m/s.
// A stock SUV can win without boost. Both clocks begin with the first move.
const rivalDistance = t => t < 3 ? (10/3)*t*t : 30+(t-3)*20;

export function createCoastEvents({T,scene,state,reward,keys,car}) {
  let mode=null, index=0, seconds=0, running=false, rival=null;
  let outcome='', pending=null, album=null, hideAt=0;
  const shots=[];
  function cancel() {
    mode=null;
    index=seconds=0;
    running=false;
    outcome='';
    if (rival) rival.visible=false;
    if (album) album.hidden=true;
  }
  function start(kind) {
    if (!Object.hasOwn(routes,kind)) return false;
    cancel();
    mode=kind;
    if (mode==='race') {
      if (!rival) {
        rival=car ? car('#f25c29') : new T.Group();
        if (!rival.parent) scene.add(rival);
      }
      rival.position.set(-933,.08,540);
      rival.visible=true;
    }
    state.message=mode==='photo'?'Stop at each ring. Aim with the mouse or Q / R and press C.':
      mode==='race'?'Beat the orange car north on the 101. Accelerate to start.':
      'Follow the coast north, then turn west for Moonlight Beach.';
    return true;
  }
  function target(){return mode ? routes[mode][index] : null}
  function finish(label,amount) {
    cancel();
    outcome=label;
    state.message=label;
    if (amount) reward(amount,label);
  }
  function range() {
    const goal=target();
    return Math.hypot(state.x-goal.x,state.z-goal.z);
  }
  function photoHint() {
    const goal=target();
    if (range()>16) return index===2 && state.x>-953?'Turn west at B St · Moonlight Beach':'Drive to '+goal.name;
    if (Math.abs(state.speed)>.65) return 'Brake to frame '+goal.name;
    const [x,z]=goal.subject;
    const delta=Math.atan2(state.x-x,state.z-z)-state.yaw;
    const angle=Math.atan2(Math.sin(delta),Math.cos(delta));
    if (Math.abs(angle)>.34) return (angle>0?'Q · Look left':'R · Look right')+' toward '+goal.name;
    if (state.pitch>.56 || keys.has('b')) return 'Level the camera and look forward';
    return '';
  }
  function tip() {
    if (!mode) return '';
    if (mode==='photo') return (index+1)+'/3 · '+(photoHint()||'C · Photograph '+target().name);
    if (mode==='race') {
      if (!running) return 'W · Beat the orange car through all five gates';
      const lead=Math.round(rival.position.z-state.z);
      return (index+1)+'/5 · '+target().name+' · '+Math.abs(lead)+' m '+(lead>=0?'ahead':'behind');
    }
    return (index+1)+'/4 · '+(index===3?'Park at the beach overlook':target().name);
  }

  // Keep only three session-local shots. Capture after the next real draw,
  // before WebGL discards the frame, without enabling preserveDrawingBuffer.
  function gallery() {
    if (!shots.length) return;
    if (!album) {
      album=document.createElement('aside');
      album.setAttribute('aria-label','Coast photo album');
      album.style.cssText='position:fixed;z-index:20;left:50%;bottom:12%;transform:translateX(-50%);width:min(92vw,880px);padding:10px;border-radius:12px;background:#08262cee;color:#fffbed;text-align:center;pointer-events:none;font:600 13px system-ui';
      document.body.append(album);
    }
    const strip=document.createElement('div');
    strip.style.cssText='display:flex;justify-content:center;gap:2%;margin-bottom:8px';
    for (const {image,name} of shots) {
      const card=document.createElement('div');
      card.style.cssText='width:31%;padding:5px 5px 7px;background:#fffbed;color:#12363e;border-radius:3px';
      card.append(image,name);
      strip.append(card);
    }
    album.replaceChildren(strip,'COASTAL ROLL   ·   I to toggle');
    album.hidden=false;
    hideAt=state.time+5;
  }
  function snap(name) {
    if (typeof document==='undefined' || pending) return;
    pending=name;
    const previous=scene.onAfterRender;
    scene.onAfterRender=function(renderer,...args) {
      scene.onAfterRender=previous;
      previous?.call(this,renderer,...args);
      pending=null;
      const src=renderer.domElement;
      if (!src.width || !src.height) return;
      const image=document.createElement('canvas');
      image.width=420; image.height=260;
      image.style.cssText='display:block;width:100%;margin:0 0 5px';
      const ratio=Math.max(image.width/src.width,image.height/src.height);
      const w=src.width*ratio,h=src.height*ratio;
      image.getContext('2d')?.drawImage(src,(420-w)/2,(260-h)/2,w,h);
      shots.push({name,image});
      if (shots.length>3) shots.shift();
      gallery();
    };
  }
  function key(k) {
    if (k==='i' && shots.length) {
      if (album && !album.hidden) album.hidden=true;
      else gallery();
      return true;
    }
    if (k!=='c' || mode!=='photo') return false;
    const hint=photoHint();
    if (hint) { state.message=hint; return true }
    const name=target().name;
    snap(name);
    state.message=name+' captured · I for album';
    if (++index===routes.photo.length) finish('Coastal photographer · I for album',550);
    return true;
  }
  function update(dt) {
    if (album && !album.hidden && (state.time>hideAt || Math.abs(state.speed)>2)) album.hidden=true;
    if (!mode || mode==='photo') return;
    if (mode==='race') {
      if (!state.driving) return finish('Race ended · Stay in your vehicle',0);
      if (!running && Math.abs(state.speed)<.01) return;
      running=true;
      seconds+=dt;
      const distance=rivalDistance(seconds);
      rival.position.z=540-distance;
      for (const {rim} of rival.userData.wheels||[]) rim.rotation.y=distance/.38;
      if (Math.abs(state.x+930)>9.25) return finish('Race ended · Stay on the 101',0);
      if (distance>=600) return finish('Orange wins · Retry on the map',0);
      if (state.z<=target().z && ++index===routes.race.length)
        return finish('101 sprint won in '+seconds.toFixed(2)+' s',700);
      return;
    }
    if (!state.driving || range()>11) return;
    if (index===3) {
      if (Math.abs(state.speed)<1) finish('Moonlight scenic drive complete',425);
      return;
    }
    state.message=['Under the arch · Left on B Street ahead','West toward the Pacific','Slow down for the beach overlook'][index++];
  }
  return {start,update,key,target,tip,cancel,active:()=>!!mode,
    snapshot:()=>({kind:mode,index,seconds,running,outcome,rivalZ:rival?.visible?rival.position.z:null,
      photos:shots.map(s=>s.name),album:!!album&&!album.hidden})};
}
