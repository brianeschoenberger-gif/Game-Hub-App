// Lightweight breakaway foam stacks in the inside lane. The racers never
// collide with the decorative pieces, even during a replay.
export const anchors=[{x:332.5,z:160},{x:387.5,z:87}];

export function createTargets({T,scene,heightAt}) {
  const group=new T.Group();
  scene.add(group);
  const foam=new T.BoxGeometry(.84,.51,.68);
  const paint=new T.MeshStandardMaterial({roughness:.83});
  const blocks=new T.InstancedMesh(foam,paint,10);
  const debris=new T.InstancedMesh(new T.BoxGeometry(.28,.21,.21),paint,48);
  group.add(blocks,debris);
  const temp=new T.Object3D();
  const colors=['#fa5827','#ffcf49','#fff1bd'].map(c=>new T.Color(c));
  for(let i=0;i<48;i++)debris.setColorAt(i,colors[i%3]);
  const centers=anchors.map(a=>({...a,y:heightAt(a.x,a.z)+.09}));
  let events=[],previous=null,mask=-1;
  blocks.frustumCulled=debris.frustumCulled=false;
  blocks.castShadow=true;
  function show(time,hits=events) {
    const broken=hits.filter(h=>h.time<=time);
    const next=broken.reduce((m,h)=>m|(1<<h.id),0);
    if(next!==mask) {
      let n=0;
      mask=next;
      temp.rotation.set(0,0,0);
      for(const [i,p] of centers.entries()) {
        if(mask&(1<<i))continue;
        for(let j=0;j<5;j++) {
          temp.position.set(p.x+(j<3?j-1:j-3.5)*.865,p.y+(j<3?.26:.78),p.z);
          temp.updateMatrix();
          blocks.setMatrixAt(n,temp.matrix);
          blocks.setColorAt(n++,colors[[0,2,0,1,1][j]]);
        }
      }
      blocks.count=n;
      blocks.instanceMatrix.needsUpdate=true;
      if(blocks.instanceColor)blocks.instanceColor.needsUpdate=true;
    }
    let n=0;
    for(const hit of broken) {
      const age=time-hit.time;
      if(age>1.2)continue;
      const p=centers[hit.id];
      for(let i=0;i<24;i++) {
        const a=hit.seed+i*2.4;
        temp.position.set(p.x+Math.sin(a)*(.7+age*3),
          p.y+Math.max(.1,.55+(i%6+1)*age-6.6*age*age),
          p.z+age*(hit.dir*5+Math.cos(a)*3));
        temp.rotation.set(a*age,age*5,a);
        temp.updateMatrix();
        debris.setMatrixAt(n++,temp.matrix);
      }
    }
    debris.count=n;
    if(n)debris.instanceMatrix.needsUpdate=true;
  }
  function reset(){events=[];previous=null;show(0)}
  function update(state,car,profile){
    const {x,z,time}=state;
    const y=car.position.y;
    const last=previous;
    previous={x,z,y};
    if(last && Math.abs(state.speed)>1)for(const [id,p] of centers.entries()){
      if(events.some(h=>h.id===id))continue;
      const dx=x-last.x,dz=z-last.z;
      const f=T.MathUtils.clamp(((p.x-last.x)*dx+(p.z-last.z)*dz)/(dx*dx+dz*dz||1),0,1);
      const rx=p.x-last.x-dx*f,rz=p.z-last.z-dz*f;
      const c=Math.cos(state.heading),s=Math.sin(state.heading);
      if(Math.abs(rx*c-rz*s)>profile.collision+1.25 ||
         Math.abs(rx*s+rz*c)>profile.lead+.9 || last.y+(y-last.y)*f>p.y+1.04)continue;
      events.push({id,time,seed:id+time,dir:Math.sign(dz)||1});
    }
    show(time);
  }
  reset();
  return {reset,update,show,get events(){return events},get count(){return debris.count}};
}
