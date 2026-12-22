// Pacific Dirt runs clockwise. All dimensions are metres, with +z south.
// The track and its banked shoulders have already been graded at this point.
export function buildDirtProps({T,scene,heightAt}) {
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  const ground=(x,z)=>heightAt(x,z)+.085;
  const steel='#5c6062', ink='#211f1c', yellow='#f5b520', white='#eeeade';
  const up=V(0,1,0), matrix=new T.Matrix4(), rot=new T.Quaternion();
  const cube=new T.BoxGeometry(), tube=new T.CylinderGeometry(1,1,1,10);
  const pos=[],colors=[],panels=[],uv=[];
  const point=V(0,0,0),color=new T.Color();
  function solid(shape,tone,origin,w,h,d,q) {
    matrix.compose(origin,q,V(w,h,d));
    color.set(tone);
    for(let i=0;i<shape.index.count;i++) {
      point.fromBufferAttribute(shape.attributes.position,shape.index.getX(i)).applyMatrix4(matrix);
      pos.push(point.x,point.y,point.z);
      colors.push(color.r,color.g,color.b);
    }
  }
  function box(tone,x,y,z,w,h,d,yaw=0) {
    solid(cube,tone,V(x,y,z),w,h,d,rot.setFromAxisAngle(up,yaw));
  }
  function beam(a,b,w,tone) {
    const v=b.clone().sub(a);
    solid(cube,tone,a.clone().lerp(b,.5),w,v.length(),w,rot.setFromUnitVectors(up,v.normalize()));
  }

  // One atlas for the start banner, directional boards and feather flags.
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=1024;
  const ctx=canvas.getContext('2d');
  function rect(c,x,y,w,h) {
    ctx.fillStyle=c;
    ctx.fillRect(x,y,w,h);
  }
  function checks(x,y,n,m,s) {
    for(let i=0;i<n;i++)for(let j=0;j<m;j++)
      rect((i+j)%2?ink:white,x+i*s,y+j*s,s,s);
  }
  function stripe(x,y,w,h,skew,tone) {
    ctx.fillStyle=tone;
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(x+w,y);
    ctx.lineTo(x+w-skew,y+h);
    ctx.lineTo(x-skew,y+h);
    ctx.fill();
  }
  rect(ink,0,0,2048,1024);
  rect(yellow,0,0,2048,12);
  rect(yellow,0,244,2048,12);
  checks(0,32,7,4,48);
  checks(1712,32,7,4,48);
  for(const x of [415,468,1625,1678])stripe(x,24,27,208,69,yellow);
  ctx.font='italic 900 176px Arial, sans-serif';
  ctx.fillStyle=white;
  ctx.fillText('PACIFIC',501,191,744);
  ctx.fillStyle=yellow;
  ctx.fillText('DIRT',1254,191,313);
  rect(yellow,0,288,512,224);
  rect(ink,8,296,496,208);
  for(const x of [40,194,348]){
    stripe(x,310,77,90,-58,yellow);
    stripe(x+58,400,77,90,58,yellow);
  }
  for(let i=0;i<2;i++) {
    const x=560+312*i;
    const base=i?yellow:ink,accent=i?ink:yellow;
    rect(base,x,288,256,704);
    rect(accent,x,288,13,704);
    checks(x+16,368,7,3,32);
    for(let j=0;j<3;j++)stripe(x+18,822+j*42,215,26,15,accent);
    ctx.save();
    ctx.translate(x+198,792);
    ctx.rotate(-Math.PI/2);
    ctx.fillStyle=accent;
    ctx.font='italic 900 148px Arial, sans-serif';
    ctx.fillText('DIRT',0,0,294);
    ctx.restore();
  }
  // Contrasting boards at the fork. The yellow double crest is repeated
  // in chalk on the face of the taller takeoff, visible from a low chase view.
  for(const i of [0,1]){
    const y=294+i*324, tone=i?white:yellow;
    rect(tone,1152,y,864,280);
    rect(ink,1161,y+9,846,262);
    ctx.font='italic 900 125px Arial, sans-serif';
    ctx.fillStyle=tone;
    ctx.fillText(i?'MAIN LINE':'HIGH LINE',1378,y+185,596);
    for(const dy of (i?[98]:[57,143])){
      stripe(1267,y+dy,16,76,78,tone);
      stripe(1267,y+dy,16,76,-78,tone);
    }
  }
  rect('#efc456',1152,928,80,80);
  const atlas=new T.CanvasTexture(canvas);
  atlas.colorSpace=T.SRGBColorSpace;
  atlas.anisotropy=4;
  function panel(a,b,c,d,x,y,w,h) {
    for(const v of [a,b,c,c,b,d]) {
      panels.push(v.x,v.y,v.z);
      uv.push((x+(v===b||v===d?w:0))/2048,1-(y+(v===a||v===b?h:0))/1024);
    }
  }
  for(const [i,x] of [315.85,340.3].entries()){
    const z=157.3, yaw=i?-.42:.42;
    const dx=Math.cos(yaw),dz=-Math.sin(yaw);
    const y=ground(x,z)+2.04;
    const at=(u,v)=>V(x+dx*u,y+v,z+dz*u);
    for(const u of [-1.72,1.72]) {
      const foot=at(u,0);
      const h=ground(foot.x,foot.z)-.31;
      box(steel,foot.x,(h+y)/2,foot.z,.116,y-h,.116,yaw);
    }
    box(ink,x+.11*dz,y,z-.11*dx,4.96,1.64,.17,yaw);
    panel(at(-2.44,-.79),at(2.44,-.79),at(-2.44,.79),at(2.44,.79),
      1153,295+i*324,862,278);
  }
  // Short strips conform to the curved run-up without cutting into the dirt.
  for(const z of [153,149,145])for(const side of [-1,1]){
    function chalk(t,back) {
      const x=322.5+side*t*1.38, pz=z+1.54*t+back;
      return V(x,ground(x,pz)+.032,pz);
    }
    for(let j=0;j<5;j++){
      const t=j/5,u=(j+1)/5;
      panel(chalk(t,.63),chalk(u,.63),chalk(t,0),chalk(u,0),1158,934,68,68);
    }
  }
  // Twin lattice towers stand beyond both shoulders. Size the clear opening
  // from the highest point across the entire lane, including the berm.
  let top=-Infinity;
  for(let x=317;x<=339;x+=.5)top=Math.max(top,ground(x,168)+5.55);
  for(const x of [317,339]) {
    const y=ground(x,168);
    for(const dx of [-.4,.4])for(const dz of [-.4,.4])
      box(steel,x+dx,(y+top+2.3)/2,168+dz,.109,top+2.88-y,.109);
    for(let i=0;i<7;i++) {
      const a=y+(top-y)*i/7, b=y+(top-y)*(i+1)/7;
      const r=i%2?.4:-.4;
      for(const s of [-.4,.4]) {
        beam(V(x-r,a,168+s),V(x+r,b,168+s),.074,steel);
        beam(V(x+s,a,168-r),V(x+s,b,168+r),.074,steel);
      }
    }
    box(ink,x,y+.52,168,1.29,1.65,1.29);
    for(const dy of [.21,.51,1.18])box(yellow,x,y+dy,168,1.31,.142,1.31);
    box(steel,x,top+2.68,168,1.04,.18,1.04);
  }
  box(ink,328,top+1.3,168,21.94,2.6,.82);
  for(const side of [-1,1]) {
    const z=168+.422*side;
    const at=(r,h)=>V(328+r*side,top+h,z);
    panel(at(-10.94,0),at(10.94,0),at(-10.94,2.6),at(10.94,2.6),1,1,2046,254);
    for(const h of [-.04,2.64])box(steel,328,top+h,z,22.86,.092,.13);
  }
  for(const x of [320,324,332,336]) {
    box(steel,x,top+2.91,168,.12,.5,.12);
    box(ink,x,top+3.14,168,.96,.43,.32);
    box(white,x,top+3.14,168.17,.84,.32,.03);
  }

  // Bow the leading edge and twist each strip of cloth slightly in the wind.
  function flag(x,z,i) {
    const y=ground(x,z), yaw=(x>360?Math.PI:0)+.48*Math.sin(i*1.71);
    const h=4.4+.43*Math.cos(i*2.2);
    box(ink,x,y+.18,z,.45,.67,.45);
    box(yellow,x,y+.39,z,.46,.11,.46);
    box(steel,x,y+.32,z,.073,1.02,.073);
    let left,right;
    for(let k=0;k<=10;k++){
      const t=k/10, u=Math.max(0,(t-.64)/.36);
      const bend=.09*t+.85*u*u;
      const width=1.02-.93*u*u;
      const a=V(x+bend*Math.cos(yaw),y+.8+(h-.8)*t,z+bend*Math.sin(yaw));
      const b=a.clone().add(V(width*Math.cos(yaw),.19*(1-t),
        width*(Math.sin(yaw)+.17*Math.sin(t*7+i))));
      if(k) {
        panel(left,right,a,b,562+312*(i%2),290+(10-k)*70,252,70);
        beam(left,a,.044,ink);
      }
      left=a;right=b;
    }
  }
  for(const [i,[x,z]] of [[315,144.6],[315,150],[315,103],[315,94],[315,85],
    [340,155],[340,146],[380,83],[380,92],[404,122],[404,131],
    [404,164],[404,173],[340,184]].entries())flag(x,z,i);

  function marker(x,z,yaw,i) {
    const y=ground(x,z), tone=i%2?yellow:white;
    box(ink,x,y+.23,z,.32,.94,.27,yaw);
    box(tone,x,y+.51,z,.333,.29,.282,yaw);
    box(tone,x,y+.14,z,.334,.075,.283,yaw);
  }
  for(let i=0;i<12;i++) {
    const z=76+9*i;
    for(const x of [318.35,337.65,382.35,401.65]){
      if(x<320&&z>=166)continue; // Open approach from Nardo Road.
      marker(x,z,0,i);
    }
  }
  for(const end of [0,1]) {
    const cz=end?180:72;
    for(let i=0;i<12;i++) {
      const angle=(end-.5+(i+.5)/12)*Math.PI;
      const nx=Math.sin(angle),nz=-Math.cos(angle);
      for(const r of [22.28,41.72]) {
        if(end&&i>9&&r>32)continue;
        marker(360+r*nx,cz+r*nz,-angle,i);
      }
    }
    // A board faces the approaching driver and points right on both turns.
    for(let i=0;i<6;i++) {
      const angle=(end-.5+(i+.64)/6)*Math.PI-(end&&i===5?.14:0);
      const nx=Math.sin(angle),nz=-Math.cos(angle);
      const x=360+43*nx,z=cz+43*nz;
      const yaw=Math.atan2(.72*nz-.694*nx,-.72*nx-.694*nz);
      const u=V(Math.cos(yaw),0,-Math.sin(yaw));
      const n=V(Math.sin(yaw),0,Math.cos(yaw));
      // One end of a diagonal sign sits higher on the bank than the other.
      const y=Math.max(ground(x,z),ground(x+1.5*u.x,z+1.5*u.z),
        ground(x-1.5*u.x,z-1.5*u.z))+1.45;
      const at=(a,b)=>V(x,y+b,z).addScaledVector(u,a).addScaledVector(n,.085);
      box(ink,x,y,z,2.99,1.33,.16,yaw);
      for(const offset of [-.92,.92]) {
        const p=V(x,0,z).addScaledVector(u,offset);
        const base=ground(p.x,p.z)-.23;
        box(steel,p.x,(base+y)/2,p.z,.106,y-base,.106,yaw);
      }
      panel(at(-1.47,-.64),at(1.47,-.64),at(-1.47,.64),at(1.47,.64),1,289,510,222);
    }
    for(const angle of [-.94,-.29,.29,.94])for(let j=-2;j<=2;j++) {
      const a=angle+end*Math.PI+j*.028;
      const x=360+44.6*Math.sin(a),z=cz-44.6*Math.cos(a),y=ground(x,z);
      for(let k=0;k<3;k++)
        solid(tube,k===1&&j%2===0?yellow:'#282828',V(x,y+.1+k*.31,z),.58,.29,.58,rot.identity());
      solid(tube,'#141414',V(x,y+.87,z),.31,.016,.31,rot.identity());
    }
  }
  function face(a,b,c,tone) {
    color.set(tone);
    for(const p of [a,b,c]) {
      pos.push(p.x,p.y,p.z);
      colors.push(color.r,color.g,color.b);
    }
  }
  // Infield pit row. Each fabric panel has its own peaked ridge and a
  // contrasting valance over the scissor braces of the folding frame.
  for(const [z,tone] of [[94,ink],[100,yellow],[106,'#354953']]) {
    const x=371, y=ground(x,z), trim=tone===yellow?ink:yellow;
    const peak=V(x,y+4.12,z);
    for(let i=0;i<4;i++) {
      const corner=j=>V(x+((j+1)%4<2?2.6:-2.6),y+2.64,z+(j%4<2?2.6:-2.6));
      const a=corner(i), b=corner(i+1);
      const mid=a.clone().lerp(b,.5);
      mid.y+=.19;
      face(a,peak,mid,tone);face(mid,peak,b,tone);
      const base=ground(a.x,a.z)-.15;
      box(steel,a.x,(base+a.y)/2,a.z,.075,a.y-base,.075);
      const cross=i%2===0;
      box(tone,mid.x,y+2.53,mid.z,cross?5.25:.074,.35,cross?.074:5.25);
      box(trim,mid.x,y+2.38,mid.z,cross?5.26:.08,.058,cross?.08:5.26);
      for(const p of [a,b]) {
        beam(p.clone().addScaledVector(up,-.56),mid.clone().addScaledVector(up,-.24),.043,steel);
        beam(p,peak,.062,steel);
      }
    }
    box(ink,x,y+.5,z,1.05,1.08,2.57);
    box(steel,x,y+1.06,z,1.18,.1,2.73);
    box(trim,x,y+.68,z,1.07,.14,2.59);
    for(const s of [-1,1]) {
      const xx=x+4.32*s;
      for(let j=-1;j<=1;j++) {
        const zz=z+j*1.85, h=ground(xx,zz);
        box(ink,xx,h+.18,zz,.83,.5,1.8);
        box(j?yellow:white,xx,h+.59,zz,.54,.61,1.79);
        box(ink,xx,h+.68,zz,.56,.1,.67);
      }
    }
  }
  // Reuse the neighbourhood leaf scan. Keep the whole perimeter canopy in
  // one instance batch, with dry grass and stone in the structural mesh.
  let seed=4079;
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
  const leaves=[],pose=new T.Object3D();
  const stem=new T.CylinderGeometry(.58,1,1,6,1,true);
  function branch(a,b,r) {
    const v=b.clone().sub(a);
    solid(stem,'#65513d',a.clone().lerp(b,.5),r,v.length(),r,rot.setFromUnitVectors(up,v.normalize()));
  }
  function tree(x,z) {
    // Keep the crown out of the flight path beside the high line.
    const jumpSide=x<315 && z>95 && z<155;
    const h=jumpSide?6.5+rnd()*1.5:8+rnd()*7, r=h*.023, root=V(x,ground(x,z)-.76,z);
    const fork=root.clone().add(V(rnd()-.5,h*.39,rnd()-.5));
    branch(root,fork,r*1.43);
    const tone=['#cad6b6','#dce1a4','#b8d5cf'][Math.floor(rnd()*3)];
    for(let i=0;i<7;i++) {
      const a=i*2.4+x,reach=h*(.33-.04*i);
      const end=fork.clone().add(V(Math.cos(a)*reach,h*(.14+.051*i+rnd()*.11),Math.sin(a)*reach));
      branch(fork,end,r*.62);
      for(let j=0;j<14;j++) {
        const d=h*rnd()*.185, angle=j*2.4+z;
        const w=h*(.15+rnd()*.12);
        pose.position.copy(end).add(V(d*Math.cos(angle),h*(rnd()-.46)*.21,d*Math.sin(angle)));
        pose.rotation.set(rnd()*1.8-1,angle,rnd()*2-1,'YXZ');
        pose.scale.set(w,w*(.83+rnd()*.52),1);
        pose.updateMatrix();
        leaves.push([pose.matrix.clone(),new T.Color(tone).multiplyScalar(.74+rnd()*.49)]);
      }
    }
  }
  for(let i=0;i<12;i++)tree(314+6.47*i,14+rnd()*9);
  for(let i=0;i<11;i++)tree(313+i*8.3,231+rnd()*12);
  for(let i=0;i<16;i++)tree(411+rnd()*5.5,35+i*11);
  for(const z of [37,44,54,72,88,113,127,136,151,207,218])tree(312+rnd()*1.8,z);
  const leafMap=scene.getObjectByName('Leaf sprays')?.material.map ||
    new T.TextureLoader().load('./assets/leaf-cluster-v1.png');
  leafMap.colorSpace=T.SRGBColorSpace;
  const canopy=new T.InstancedMesh(new T.PlaneGeometry(1,1),
    new T.MeshStandardMaterial({map:leafMap,alphaTest:.42,side:T.DoubleSide,roughness:1}),leaves.length);
  leaves.forEach(([matrix,tone],i)=>{
    canopy.setMatrixAt(i,matrix);canopy.setColorAt(i,tone);
  });
  canopy.name='Pacific Dirt perimeter trees';
  canopy.castShadow=canopy.receiveShadow=true;
  scene.add(canopy);

  const stone=new T.DodecahedronGeometry(1,0);
  function dryBed(x,z) {
    const p=stone.attributes.position;
    for(let i=0;i<2;i++) {
      const xx=x+rnd()-.5, zz=z+rnd()-.5;
      const r=.24+rnd()*.57;
      matrix.compose(V(xx,ground(xx,zz)-.14,zz),rot.setFromAxisAngle(up,rnd()*6),V(r,r*.69,r*1.19));
      const vertex=j=>V(0,0,0).fromBufferAttribute(p,j).applyMatrix4(matrix);
      for(let j=0;j<p.count;j+=3)
        face(vertex(j),vertex(j+1),vertex(j+2),i?'#ab8d6c':'#bba280');
    }
    for(let i=0;i<5;i++) {
      const xx=x+3*rnd()-1.5, zz=z+3*rnd()-1.5;
      const base=V(xx,ground(xx,zz)-.23,zz),h=.49+.6*rnd();
      for(let j=0;j<15;j++) {
        const a=j*2.4,d=h*rnd()*.8, u=Math.cos(a), v=Math.sin(a);
        const l=base.clone().add(V(-v*.06,0,u*.06)),r=base.clone().add(V(v*.06,0,-u*.06));
        const tip=base.clone().add(V(u*d,h-.63*d,v*d));
        face(l,r,tip,j%3?'#b49d59':'#83844b');
        face(r,l,tip,j%3?'#ac9959':'#87864f');
      }
    }
  }
  for(let i=0;i<17;i++) {
    const a=(i+.5)/17*Math.PI;
    dryBed(360+47*Math.cos(a),72-47*Math.sin(a));
    if(i<15)dryBed(360+47*Math.cos(a),180+47*Math.sin(a));
  }
  for(let i=0;i<12;i++) {
    dryBed(407+rnd()*1.4,79+8.6*i);
    if(i<10)dryBed(313-rnd()*1.4,79+8.6*i);
  }
  function finish(name,xyz,key,values,size) {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute(key,new T.Float32BufferAttribute(values,size));
    g.computeVertexNormals();
    const mat=new T.MeshStandardMaterial(key==='uv'?
      {map:atlas,roughness:.83,side:T.DoubleSide}:{vertexColors:true,roughness:.91});
    const mesh=new T.Mesh(g,mat);
    mesh.name=name;
    mesh.castShadow=mesh.receiveShadow=true;
    scene.add(mesh);
  }
  finish('Pacific Dirt structures',pos,'color',colors,3);
  finish('Pacific Dirt graphics',panels,'uv',uv,2);
}
