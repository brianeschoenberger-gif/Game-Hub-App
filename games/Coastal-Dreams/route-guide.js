// Driving directions for the Golden Road dinner route. Distances are in game metres.
// Guide both directions through the shop driveway instead of across the fuel pumps.
export function createRouteGuide({T,scene,heightAt,state,base}){
  const road = [[base.x,base.z],[-4,180],[-6,230],[-6,291],[-9,306],[-15,317],[-31.7,338.2],
    [-21.6,347.7],[-12.8,359],[-6,387],[-1.3,402.9],[48,402.8],[48,396],[49,343]];
  const outbound = road.map(([x,z])=>({x,z}));
  const inbound = outbound.slice().reverse();
  const routes = {
    approach: outbound.slice(0,-1), pickup: outbound.slice(-2),
    exit: inbound.slice(0,2), home: inbound.slice(1)
  };
  const arrow = new T.BufferGeometry();
  arrow.setAttribute('position',new T.Float32BufferAttribute([
    -.86,0,.7, 0,0,-.72, 0,0,-.1, 0,0,-.1, 0,0,-.72, .86,0,.7,
    -.86,0,.7,0,0,-.1,-.5,0,.7,.5,0,.7,0,0,-.1,.86,0,.7
  ],3));
  const marks = new T.InstancedMesh(arrow,new T.MeshBasicMaterial({
    color:0xffda79,transparent:true,opacity:.83,side:T.DoubleSide,depthWrite:false,toneMapped:false
  }),8);
  marks.frustumCulled=false;
  marks.visible=false;
  scene.add(marks);
  const dummy=new T.Object3D();
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  let last=-1, line='', lastStage='';
  function update(trip,goal){
    const stage=trip?.stage, path=routes[stage];
    marks.visible=!!path&&state.mode==='play'&&!state.photo;
    if(!marks.visible||!goal){lastStage='';return ''}
    if(lastStage===stage && state.time-last<.075)return line;
    lastStage=stage;
    last=state.time;
    let best=Infinity,start=0,foot;
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z;
      const t=T.MathUtils.clamp(((state.x-a.x)*dx+(state.z-a.z)*dz)/(dx*dx+dz*dz),0,1);
      const p={x:a.x+t*dx,z:a.z+t*dz},d=dist(state,p);
      if(d<best){start=i;best=d;foot=p}
    }
    const points=[foot,...path.slice(start)];
    let nextMark=7,total=0,count=0;
    const distances=[];
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],length=dist(a,b);
      while(nextMark<total+length && count<8){
        const t=(nextMark-total)/length,x=a.x+t*(b.x-a.x),z=a.z+t*(b.z-a.z);
        if(dist({x,z},goal)>4){
          dummy.position.set(x,heightAt(x,z)+.19,z);
          dummy.rotation.y=Math.atan2(a.x-b.x,a.z-b.z);
          dummy.updateMatrix();
          marks.setMatrixAt(count++,dummy.matrix);
        }
        nextMark+=10;
      }
      total+=length;
      distances[start+i-1]=total;
    }
    marks.count=count;
    marks.instanceMatrix.needsUpdate=true;
    const meters=d=>Math.max(0,Math.round(d))+' m';
    const suffix='  ·  ';
    if(best>32)line='Rejoin the route'+suffix+meters(best);
    else if(stage==='pickup')line=dist(state,goal)<8?'':'El Nopalito'+suffix+meters(total);
    else if(stage==='exit')line='Exit toward Santa Fe'+suffix+meters(total);
    else if(stage==='approach'){
      if(start<=6)line='Left onto Regal Rd'+suffix+meters(distances[6]);
      else if(start<=10)line='Left onto Santa Fe Dr'+suffix+meters(distances[10]);
      else line='Left into the shops'+suffix+meters(total);
    }else{
      if(start<=1&&Math.sin(state.heading)<.65)line='Right onto Santa Fe Dr';
      else if(start<=2)line='Right onto Regal Rd'+suffix+meters(distances[2]);
      else if(start<=6)line='Right onto Golden Rd'+suffix+meters(distances[6]);
      else line=dist(state,goal)<8?'':'Home'+suffix+meters(total);
    }
    return line;
  }
  return {update};
}
