// Distant scenery around Golden Road and Pacific Dirt. All heights are in
// world space. The ridges begin beyond the walkable northern boundary.
export function createHorizon({T,scene,heightAt}) {
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  const {sin,cos,PI}=Math;
  let seed=73581;
  const random=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
  const range=(a,b)=>a+(b-a)*random();
  const tone=(hex,gain=1)=>new T.Color(hex).multiplyScalar(gain);
  const group=new T.Group();
  group.name='Coastal foothills and Nardo verge';
  scene.add(group);
  function batch(name,material) {
    const pos=[],rgb=[];
    function face(a,b,c,u,v=u,w=v) {
      pos.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
      rgb.push(u.r,u.g,u.b,v.r,v.g,v.b,w.r,w.g,w.b);
    }
    function finish() {
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      if(!material.isMeshBasicMaterial)geo.computeVertexNormals();
      const mesh=new T.Mesh(geo,material);
      mesh.name=name;
      mesh.receiveShadow=!material.isMeshBasicMaterial;
      group.add(mesh);
    }
    return {face,finish};
  }
  const ridgeMaterial=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const ridges=batch('Marine layer',ridgeMaterial);
  // Overlapping ridgelines with long saddles, rounded spurs and darker
  // ravines. Their colour recedes into the same fog as the live terrain.
  for(const far of [true,false]){
    const base=far?-196:-143;
    let prev;
    for(let i=0;i<=224;i++){
      const x=-422+i*5.9, u=x+(far?173:0);
      const relief=sin(u*.018)+.44*sin(u*.043+2)+.16*sin(u*.105);
      const peak=(far?37:18)+(far?10:6)*relief+range(-.62,.62);
      const depth=(far?92:40)+8*sin(.037*u)+5*sin(.053*u);
      const row=[];
      for(let j=0;j<=4;j++) {
        const t=j/4;
        const z=base-t*depth;
        const fold=sin(u*.138+t*1.4)*.6+sin(u*.042+t*3);
        const y=heightAt(x,z)-1.4+peak*(1-(1-t)**1.7)+fold*1.4*sin(t*PI);
        const p=V(x,y,z);
        const c=tone(far?'#596b7b':'#647666',.86+.1*fold+.08*t+range(-.06,.06));
        row.push({p,c});
        if(prev&&j){
          const a=prev[j-1], b=prev[j], d=row[j-1];
          ridges.face(a.p,b.p,p,a.c,b.c,c);
          ridges.face(a.p,p,d.p,a.c,c,d.c);
        }
      }
      prev=row;
    }
  }
  ridges.finish();

  // The trunks, field grasses, rail and posts share one geometry batch.
  const solid=batch('Nardo Road woodland and guardrail',new T.MeshStandardMaterial({
    vertexColors:true,side:T.DoubleSide,roughness:.93
  }));
  const up=V(0,1,0);
  function pole(a,b,r,s,color,n=5) {
    const rotation=new T.Quaternion().setFromUnitVectors(up,b.clone().sub(a).normalize());
    let lastA,lastB;
    for(let j=0;j<=n;j++){
      const angle=2*PI*j/n;
      const dir=V(cos(angle),0,sin(angle)).applyQuaternion(rotation);
      const p=a.clone().addScaledVector(dir,r), q=b.clone().addScaledVector(dir,s);
      if(j) {
        solid.face(lastA,lastB,p,color);
        solid.face(p,lastB,q,color);
      }
      lastA=p;lastB=q;
    }
  }
  const foliage=[],pose=new T.Object3D();
  function crown(x,y,z,r,leaf,count,flatten) {
    for(let i=0;i<count;i++) {
      const a=i*2.4+z, h=range(-.76,.74);
      const d=r*range(.2,.91)*Math.sqrt(1-h*h);
      const size=r*range(.72,1.29);
      pose.position.set(x+cos(a)*d,y+r*h*flatten,z+sin(a)*d);
      pose.scale.set(size,size*range(.75,1.25),1);
      pose.rotation.set(range(-1.05,.54)-.21*h,PI/2-a+range(-.68,.68),range(-.9,.9),'YXZ');
      pose.updateMatrix();
      foliage.push([pose.matrix.clone(),tone(leaf,1.07+.35*h+range(-.17,.24))]);
    }
  }
  function tree(x,z,h) {
    const tall=h>11.2;
    const wood=tone(tall?'#97816c':'#695742',range(.73,1.11));
    const leaf=tall?'#b4d6dc':random()<.5?'#cbd9b5':'#d8da9a';
    const r=h*(tall?.019:.032), y=heightAt(x,z);
    const a=V(x,y-.68,z), b=V(x+range(-.38,.42),y+h*.31,z+range(-.42,.41));
    const fork=V(b.x+range(-.44,.63),y+h*.53,b.z+range(-.33,.34));
    pole(a,b,r*1.56,r,wood,7);
    pole(b,fork,r,.59*r,wood);
    for(let k=0;k<6;k++) {
      const angle=k*2.4+x;
      const d=h*(tall?.24:.35)*(1-.14*k);
      const tip=V(fork.x+sin(angle)*d,y+h*(.52+.069*k+range(-.04,.05)),fork.z+cos(angle)*d);
      pole(k<2?b:fork,tip,r*.51,r*.09,wood,4);
      crown(tip.x,tip.y,tip.z,h*range(.17,.235),leaf,11,tall?.94:.57);
    }
  }
  // Groves form irregular islands in the open field west of Nardo. Keep
  // clear of the houses on Melba, the shoulder and the west entrance.
  for(const [x,z,n] of [[272,57,5],[244,76,4],[267,112,6],[278,145,3],
    [244,159,3],[263,218,5],[206,202,4],[164,115,4],[121,58,3],
    [104,204,4],[87,245,3],[174,264,4]]) {
    for(let i=0;i<n;i++){
      const a=i*2.4+z,r=range(3,13);
      tree(x+r*cos(a)*.8,z+r*sin(a),range(6.7,16.3));
    }
    for(let k=0;k<6;k++){
      const px=x+range(-9.5,9.5), pz=z+range(-11.5,11.5),size=range(1.28,3.11);
      crown(px,heightAt(px,pz)+size*.5,pz,size,k%2?'#bfcc9f':'#abbf9d',12,.74);
    }
  }

  // A corrugated galvanized guardrail with low rolled ends, recessed bolts
  // and small amber reflectors. The broad gap is the access from Nardo.
  const steel=tone('#9b9d95'), lip=tone('#ccd1c4'), shade=tone('#65665f');
  const profile=[[0,.16],[.08,.136],[.095,.088],[.013,.008],
    [.095,-.08],[.079,-.132],[0,-.16]];
  for(const [start,end] of [[52,164],[196,227]]) {
    const n=Math.ceil((end-start)/2.5);
    let previous;
    for(let j=0;j<=n;j++){
      const z=start+(end-start)*j/n;
      const curl=(1-Math.min(1,Math.min(j,n-j)/2))**2;
      const x=308.5+1.45*curl;
      const y=heightAt(x,z),h=y+.68-.82*curl;
      const line=profile.map(([dx,dy])=>V(x+dx,h+dy,z));
      if(previous)for(let k=1;k<line.length;k++){
        const color=[lip,steel,shade,lip,steel,shade][k-1];
        solid.face(previous[k-1],line[k-1],line[k],color);
        solid.face(previous[k-1],line[k],previous[k],color);
      }
      previous=line;
      if(!j||j===n)continue;
      pole(V(x-.1,y-.31,z),V(x-.1,h+.103,z),.118,.118,tone('#76644f'),4);
      if(j%4===1){
        pole(V(x-.07,h,z),V(x-.07,h+.33,z),.052,.052,steel,4);
        pole(V(x-.07,h+.23,z),V(x-.07,h+.32,z),.065,.065,tone('#ffac33'),4);
      }
      pole(V(x-.02,h,z),V(x+.038,h,z),.036,.036,shade);
    }
  }
  function tussock(x,z,size) {
    const y=heightAt(x,z)-.17;
    const base=tone('#65502d'), tips=tone(random()<.6?'#c9ad6e':'#96a353',range(.7,1.15));
    for(let i=0;i<11;i++){
      const a=i*2.4+z,d=range(.11,.98),u=cos(a),v=sin(a);
      const p=V(x+u*.21*d*size,y,z+v*.21*d*size);
      const q=p.clone().add(V(-.08*v,0,.08*u));
      const b=V(x+u*d*size,y+size*(1.33-.73*d*d)*range(.71,1.04),z+v*d*size);
      solid.face(p,q,b,base,base,tips);
    }
  }
  for(let i=0;i<98;i++) {
    const z=range(47,248);
    if(z>162&&z<198)continue;
    const x=i%3===0?310.65:range(269,290.1);
    const scale=range(.49,1.11);
    for(let j=0;j<6;j++)tussock(x+range(-1.22,1.22),z+range(-2,2),scale*range(.66,1.23));
    if(i%2===0)crown(x,heightAt(x,z)+.46*scale,z,scale*1.25,'#d1d49f',11,.54);
  }
  solid.finish();
  const leaves=scene.getObjectByName('Leaf sprays')?.material.map;
  if(leaves){
    const canopy=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshStandardMaterial({
      map:leaves,side:T.DoubleSide,alphaTest:.41,roughness:.92,
      emissive:'#192119',emissiveIntensity:.51
    }),foliage.length);
    canopy.name='Coastal scrub and eucalyptus';
    foliage.forEach(([m,c],i)=>{canopy.setMatrixAt(i,m);canopy.setColorAt(i,c)});
    group.add(canopy);
  }
  const gulls=createGulls(T,group,heightAt);
  let wasDusk;
  function update(time,dusk) {
    if(dusk!==wasDusk){
      wasDusk=dusk;
      ridgeMaterial.color.set(dusk?'#99899b':'#ffffff');
    }
    gulls(time,dusk);
  }
  update(0,false);
  return {update};
}

// A few loose pairs travel on different circuits above the neighbourhood
// and track. The wing roots drive the stroke; the wrists and tips follow.
// All vertices use the simulation clock, so pausing freezes the flock.
function createGulls(T,group,heightAt) {
  const {sin,cos}=Math;
  const birds=[];
  for(const [x,z,rx,rz,phase,count] of [
    [-9,159,44,37,.21,3],[13,83,39,44,3.68,2],
    [340,103,58,39,3.43,3],[285,138,51,33,4.87,2]
  ]){
    for(let i=0;i<count;i++)birds.push({
      x:x+i*2.3,y:heightAt(x,z)+17.5+i*1.76,z:z-i*2.6,
      rx:rx+2.1*i,rz:rz+i,phase:phase+i*.112,offset:i*3.87+x
    });
  }
  const geo=new T.BufferGeometry(),indices=[],colors=[];
  const stride=26, points=new T.BufferAttribute(new Float32Array(birds.length*stride*3),3);
  points.setUsage(T.DynamicDrawUsage);
  for(let i=0;i<birds.length;i++) {
    const base=i*stride;
    function face(a,b,c){indices.push(base+a,base+b,base+c)}
    function quad(a,b,c,d){face(a,b,c);face(b,d,c)}
    face(0,1,2);face(0,1,4);face(0,1,5);
    for(const side of [0,1]){
      const p=4+side, k=10+side*8;
      face(1,p,2);face(1,p,3);face(3,p,6);face(2,p,6);
      face(p,6,7+side);
      quad(3,p,k,k+1);
      quad(k,k+1,k+2,k+3);
      quad(k+2,k+3,k+4,k+5);
      quad(k+4,k+5,k+6,k+7);
    }
    quad(7,8,6,9);
    for(let j=0;j<stride;j++){
      const u=(j-10)%8;
      const color=j===0?'#d79d45':u>=6?'#222a35':u>=4?'#555f6d':
        j===2||u===3?'#78818d':j===1||j===9?'#f3f1e4':'#acb5bc';
      new T.Color(color).toArray(colors,colors.length);
    }
  }
  geo.setAttribute('position',points);
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const flock=new T.Mesh(geo,mat);
  flock.name='Gliding gulls';
  flock.frustumCulled=false;
  group.add(flock);
  return function update(time,dusk) {
    mat.color.set(dusk?'#796878':'#ffffff');
    for(let i=0;i<birds.length;i++){
      const bird=birds[i], base=i*stride, t=time*.166+bird.phase;
      const x=bird.x+bird.rx*sin(t),z=bird.z+bird.rz*cos(t);
      const y=bird.y+1.24*sin(time*.61+bird.offset)+1.95*sin(t*1.85);
      const vx=bird.rx*cos(t),vz=-bird.rz*sin(t),speed=Math.hypot(vx,vz);
      const ux=vx/speed,uz=vz/speed;
      const bank=.113+.104*cos(t*2);
      function p(index,right,up,forward) {
        points.setXYZ(base+index,x+ux*forward-uz*right,y+up+bank*right,z+uz*forward+ux*right);
      }
      p(0,0,.05,.41);p(1,0,.106,.29);p(2,0,-.097,.07);p(3,0,.087,-.09);
      p(4,-.087,0,.081);p(5,.087,0,.081);p(6,0,-.028,-.24);
      p(7,-.132,.022,-.38);p(8,.132,.022,-.38);p(9,0,.009,-.423);
      // Alternate a short series of strokes with a longer, held glide.
      const flap=T.MathUtils.smoothstep(sin(time*1.17+bird.offset),.04,.68);
      const phase=time*17.4+bird.offset;
      for(let j=0;j<2;j++){
        const side=j?1:-1,k=10+8*j;
        const arm=.17+flap*.61*sin(phase);
        const wrist=flap*.74*sin(phase-.51);
        const tip=-.18+flap*.86*sin(phase-.94);
        const a=.33*side*cos(arm),h=.33*sin(arm)+.05;
        const b=a+.29*side*cos(wrist),m=h+.29*sin(wrist);
        const c=b+.21*side*cos(tip),n=m+.21*sin(tip);
        p(k,a,h,-.142);p(k+1,a,h+.03,.095);
        p(k+2,b,m,-.094);p(k+3,b,m+.014,.126);
        p(k+4,c,n,-.133);p(k+5,c,n+.01,.012);
        p(k+6,c+side*.12,n-.06,-.194);p(k+7,c+side*.165,n-.07,-.113);
      }
    }
    points.needsUpdate=true;
  };
}
