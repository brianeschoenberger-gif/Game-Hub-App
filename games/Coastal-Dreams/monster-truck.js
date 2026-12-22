// Pacific Dirt. Metres, nose facing -Z. Both pickups use the same hard points
// as the wheel contact model. Their paint and lamps are independent of the SUV.
export function buildMonster(T,vehicle,mat,profile) {
  return buildRaceTruck(T,vehicle,profile,false);
}

export function buildRaceTruck(T,vehicle,profile,short) {
  const {radius:r,halfWidth:track,halfBase:base,travel}=profile;
  const V=(...a)=>new T.Vector3(...a), up=V(0,1,0), pi=Math.PI;
  const root=new T.Group(), body=new T.Group(), wheels=[];
  root.name=short?'Riptide 17':'High Tide 46';
  root.visible=false;
  vehicle.add(root);root.add(body);
  const schemes=short?
    [['#1844b9','#119dde','#c4ef36','#101931','#f8fcf5'],
     ['#43218e','#b92680','#ffb62d','#281638','#fff4ce']]:
    [['#057b83','#1acfc7','#ffae29','#10273d','#ffecc9'],
     ['#a52253','#f04c43','#ffbf38','#291837','#fff1c5']];
  const [main,bright,accent,dark,white]=[0,1,2,3,4];
  const steel='#acb7bc', shadow='#131823', iron='#36414b', black='#0e1219';
  const material=opts=>new T.MeshStandardMaterial({vertexColors:true,...opts});
  const enamel=material({roughness:.32,metalness:.34,side:T.DoubleSide});
  const alloy=material({roughness:.43,metalness:.47});
  const tire=material({roughness:.76,metalness:.08,side:T.DoubleSide});
  const glass=material({roughness:.13,metalness:.55,side:T.DoubleSide,envMapIntensity:1.3});
  const lens=tone=>material({emissive:tone,roughness:.24,emissiveIntensity:0});
  const head=lens('#fff1ce'),brake=lens('#ff1711'),reverse=lens('#fff5e4');

  // Bake each rigid assembly by material. A color swap only changes the
  // paint vertices, so wheels, dampers and glass can keep their geometry.
  const batches=new Map(), swatches=[], rgb=new T.Color();
  const transform=new T.Matrix4(), normal=new T.Matrix3(), spin=new T.Quaternion();
  const point=V(), scale=V(), cube=new T.BoxGeometry(), tube=new T.CylinderGeometry(1,1,1,8);
  function add(m,tone,geo,origin,w=1,h=1,d=1,q=null) {
    if(!batches.has(m))batches.set(m,{positions:[],normals:[],indices:[],colors:[],zones:[]});
    const b=batches.get(m), start=b.positions.length/3, a=geo.attributes;
    transform.compose(origin,q||spin.identity(),scale.set(w,h,d));
    normal.getNormalMatrix(transform);
    if(typeof tone==='number')b.zones.push([start,start+a.position.count,tone]);
    rgb.set(typeof tone==='number'?schemes[0][tone]:tone);
    for(let i=0;i<a.position.count;i++){
      point.fromBufferAttribute(a.position,i).applyMatrix4(transform);
      b.positions.push(point.x,point.y,point.z);
      point.fromBufferAttribute(a.normal,i).applyNormalMatrix(normal);
      b.normals.push(point.x,point.y,point.z);
      b.colors.push(rgb.r,rgb.g,rgb.b);
    }
    if(geo.index)for(const i of geo.index.array)b.indices.push(start+i);
    else for(let i=0;i<a.position.count;i++)b.indices.push(start+i);
    if(geo!==cube&&geo!==tube)geo.dispose();
  }
  function bake(parent){
    for(const [m,b] of batches){
      const g=new T.BufferGeometry();
      g.setIndex(b.indices);
      for(const [name,values] of [['position',b.positions],['normal',b.normals],['color',b.colors]])
        g.setAttribute(name,new T.Float32BufferAttribute(values,3));
      if(b.zones.length)swatches.push([g.attributes.color,b.zones]);
      const mesh=new T.Mesh(g,m);
      mesh.castShadow=m!==head&&m!==brake&&m!==reverse;
      mesh.receiveShadow=true;
      parent.add(mesh);
    }
    batches.clear();
  }
  function box(tone,x,y,z,w,h,d,rx=0,ry=0,rz=0,m=enamel) {
    add(m,tone,cube,V(x,y,z),w,h,d,spin.setFromEuler(new T.Euler(rx,ry,rz,'XYZ')));
  }
  function bar(tone,a,b,r,m=enamel) {
    const dir=b.clone().sub(a),len=dir.length();
    add(m,tone,tube,a.clone().lerp(b,.5),r,len,r,spin.setFromUnitVectors(up,dir.normalize()));
  }
  function face(tone,a,b,c,d,m=enamel) {
    const g=new T.BufferGeometry();
    const points=d?[a,b,c,a,c,d]:[a,b,c];
    g.setFromPoints(points);g.computeVertexNormals();
    add(m,tone,g,V());
  }
  // A tapered, eight-corner shell. The bevels pick up the moving sky.
  function shell(tone,rows,m=enamel) {
    const rings=rows.map(([y,w,n,t,k])=>[
      V(-w+k,y,n),V(w-k,y,n),V(w,y,n+k),V(w,y,t-k),
      V(w-k,y,t),V(-w+k,y,t),V(-w,y,t-k),V(-w,y,n+k)
    ]);
    for(let j=1;j<rings.length;j++)for(let i=0;i<8;i++){
      const a=rings[j-1],b=rings[j],k=(i+1)%8;
      face(tone,a[i],b[i],b[k],a[k],m);
    }
    for(let i=2;i<8;i++){
      const top=rings.at(-1),low=rings[0];
      face(tone,top[0],top[i],top[i-1],null,m);
      face(tone,low[0],low[i-1],low[i],null,m);
    }
  }

  // The tire carcass has a rounded shoulder, raised sidewall rings,
  // a dished wheel centre and a bolted beadlock. Build once, mirror on left.
  const width=short?.50:.79, sidewall=width*.5;
  const alongX=new T.Quaternion().setFromAxisAngle(V(0,0,1),-pi/2);
  const disc=(tone,x,rad,depth,n=28)=>add(tire,tone,
    new T.CylinderGeometry(rad,rad,depth,n),V(x,0,0),1,1,1,alongX);
  const hoop=(tone,x,rad,size)=>add(tire,tone,
    new T.TorusGeometry(rad,size,6,32),V(x,0,0),1,1,1,spin.setFromAxisAngle(up,pi/2));
  const profilePoints=[[.425,-.86],[.56,-.99],[.72,-1],[.86,-.90],[.91,-.68],
    [.919,0],[.91,.68],[.86,.90],[.72,1],[.56,.99],[.425,.86]];
  add(tire,'#1d2023',new T.LatheGeometry(profilePoints.map(([a,b])=>
    new T.Vector2(r*a,b*sidewall)),36),V(),1,1,1,alongX);
  const count=short?28:19;
  for(let i=0;i<count;i++){
    // Mirrored V lugs on the monster, staggered blocks on the short course tire.
    for(const s of [-1,1]){
      const a=2*pi*(i+(s<0?.33:0))/count;
      const half=sidewall*.52;
      const radial=short?.947:.933;
      box(i%3?'#26282a':'#242629',s*half,radial*r*Math.cos(a),radial*r*Math.sin(a),
        half*(short?1.44:2.11),r*.094,r*(short?.144:.186),a,s*(short?.21:.48),0,tire);
      box('#232528',s*sidewall*.898,.863*r*Math.cos(a),.863*r*Math.sin(a),
        width*.184,r*.166,r*.134,a,s*.17,0,tire);
    }
    if(short){
      const a=2*pi*(i+.5)/count;
      box('#292a2d',0,.95*r*Math.cos(a),.95*r*Math.sin(a),width*.27,r*.087,r*.14,a,.18,0,tire);
    }
  }
  hoop('#343537',sidewall*.976,r*.70,.014);
  hoop('#101314',sidewall*.971,r*.59,.017);
  disc(iron,0,r*.46,width*.78);
  disc(black,sidewall*.794,r*.406,.025);
  hoop(accent,sidewall*.916,r*.445,r*.034);
  hoop(steel,sidewall*.91,r*.396,.012);
  for(let i=0;i<20;i++){
    const a=i*pi/10, radial=(x,dist)=>V(x,dist*r*Math.cos(a),dist*r*Math.sin(a));
    add(tire,steel,tube,radial(sidewall*.983,.445),.013,.02,.013,alongX);
    if(i%2===0)bar(short?'#cf9c51':'#929b9e',radial(sidewall*.933,.112),
      radial(sidewall*.838,.393),r*.042,tire);
  }
  disc(iron,sidewall*.891,r*.184,.092,12);
  disc(accent,sidewall*.99,r*.119,.046,10);
  disc(shadow,sidewall*1.04,r*.066,.028,8);
  const tireAssembly=new T.Group();
  bake(tireAssembly);
  for(const side of [-1,1])for(const z of [-base,base]){
    const hub=new T.Group(),spinner=tireAssembly.clone();
    hub.position.set(side*track,r,z);
    spinner.scale.x=side;hub.add(spinner);root.add(hub);
    wheels.push({side,z,hub,spinner});
  }

  const belt=short?1.685:2.16, floor=short?.87:1.23;
  const roof=short?2.32:2.90, nose=short?-2.51:-2.68, tail=short?2.49:2.66;
  const cabWidth=short?1.015:.997, cabFront=short?-1.12:-.93, cabRear=short?.82:.75;
  const windshield=short?-.45:-.52, roofBack=short?.54:.651, topWidth=short?.805:.86;
  const fender=short?1.282:1.078, opening=r+.12;
  // Narrow chassis beneath a full-width belt. The flares describe a real
  // cutout over each tire at full jounce, including the steered front tread.
  box(shadow,0,floor+.22,0,.93,.52,4.96);
  for(const side of [-1,1]){
    const x=side*.47;
    box(iron,x,floor-.064,0,.123,.182,4.87);
    bar(accent,V(x,floor-.107,-1.99),V(x,floor-.107,2.19),.041);
    bar(iron,V(x,floor-.118,-1.64),V(-x,floor-.118,.12),.043);
    bar(iron,V(x,floor-.118,.12),V(-x,floor-.118,1.64),.043);
    const sections=[[nose,floor,cabWidth-.077]];
    for(const axle of [-base,base]){
      const start=axle-opening, end=axle+opening;
      sections.push([start-.035,floor,cabWidth]);
      for(let i=0;i<=14;i++){
        const t=pi*i/14;
        sections.push([axle-opening*Math.cos(t),r+travel+.101+opening*Math.sin(t),
          cabWidth+(fender-cabWidth)*Math.sqrt(Math.sin(t))]);
      }
      sections.push([end+.035,floor,cabWidth]);
    }
    sections.push([tail,floor,cabWidth-.077]);
    let last;
    for(const [z,y,w] of sections){
      const waist=V(side*w,belt-.012,z),lip=V(side*w,y,z);
      const inner=V(side*.46,y,z),top=V(side*(w-.066),belt+.038,z);
      if(last){
        face(main,last.lip,last.waist,waist,lip);
        face(dark,last.lip,lip,inner,last.inner);
        face(bright,last.waist,last.top,top,waist);
        face(main,last.top,V(0,belt+.054,last.top.z),V(0,belt+.054,z),top);
        bar(dark,last.lip,lip,.039);
        if(y>floor||last.lip.y>floor){
          const rim=p=>p.clone().add(V(side*.026,.016,0));
          bar(accent,rim(last.lip),rim(lip),.019);
        }
      }
      last={lip,waist,inner,top};
    }
    const xSide=side*cabWidth;
    bar(iron,V(xSide,floor-.02,-.65),V(xSide,floor-.02,.65),.046);
    box(dark,xSide,belt-.142,.468,.039,.062,.259);
    // A pair of short swept graphics at the bottoms of the doors.
    for(const [i,tone] of [dark,accent].entries()){
      const y=floor+.086+i*.112, x=xSide+side*.006;
      face(tone,V(x,y,-.71),V(x,y+.097,-.71),V(x,y+.28,.7),V(x,y+.182,.7));
    }
    // Back-cut speed stripes on the four outside corners.
    for(const dir of [-1,1]){
      const z=dir*base;
      for(const [i,tone] of [accent,white,bright].entries()){
        const a=i*.085;
        const at=(angle,lift)=>{
          const w=cabWidth+(fender-cabWidth)*Math.sqrt(Math.sin(angle));
          return V(side*(w+.009),belt+lift,z+dir*opening*Math.cos(angle));
        };
        face(tone,at(.185+a,-.48+a),at(.11+a,-.478+a),
          at(.31+a,-.064),at(.4+a,-.064));
      }
    }
  }

  // Beveled cab, raked windshield and side pillars. The truck's rear
  // window stays visible between the diagonals of the pickup bed cage.
  shell('#476176',[[belt+.038,cabWidth-.056,cabFront,cabRear,.11],
    [roof-.083,topWidth,windshield,roofBack,.092]],glass);
  shell(main,[[roof-.098,topWidth+.074,windshield-.084,roofBack+.077,.076],
    [roof-.012,topWidth+.054,windshield-.096,roofBack+.06,.106],
    [roof+.038,topWidth-.011,windshield-.026,roofBack+.018,.13]]);
  for(const side of [-1,1]){
    const x=side*(cabWidth-.129), xt=side*(topWidth-.049);
    bar(bright,V(x,belt+.02,cabFront+.036),V(xt,roof-.062,windshield+.031),.061);
    bar(main,V(x,belt+.02,cabRear-.032),V(xt,roof-.052,roofBack-.031),.097);
    bar(dark,V(side*(cabWidth-.045),belt+.043,.32),V(side*topWidth,roof-.066,.298),.046);
    bar(iron,V(side*(cabWidth-.047),belt+.099,-.619),V(side*1.161,belt+.188,-.656),.027);
    box(dark,side*1.159,belt+.191,-.652,.182,.138,.108);
    box(steel,side*1.159,belt+.191,-.591,.143,.097,.018);
    bar(accent,V(side*.87,belt+.072,cabRear+.04),V(side*.87,belt+.072,tail-.068),.035);
    const brace=V(side*.81,roof-.075,roofBack+.146);
    bar(dark,brace,V(side*.872,belt+.05,cabRear+.042),.062);
    bar(short?accent:bright,brace,V(side*.855,belt+.049,tail-.25),.055);
    bar(iron,brace,V(-side*.787,belt+.07,cabRear+.11),.032);
  }
  bar(iron,V(-.824,roof-.074,roofBack+.145),V(.824,roof-.074,roofBack+.145),.059);
  box(black,0,belt+.064,(tail+cabRear)/2,1.62,.035,tail-cabRear-.031);
  if(short){
    const spare=tireAssembly.clone();
    spare.rotation.z=pi/2;spare.rotation.x=.11;
    spare.position.set(0,belt+width*.5+.107,1.693);body.add(spare);
    for(const s of [-1,1])
      bar(accent,V(s*.67,belt+.123,1.26),V(-s*.64,belt+.526,2.004),.029);
  }else{
    // Ribbed tonneau, twin exhaust stacks and flared tips.
    for(let i=0;i<13;i++)box(iron,-.72+i*.12,belt+.082,1.71,.053,.019,1.78);
    for(const s of [-1,1]){
      const tip=V(s*.756,roof+.077,1.083);
      bar(steel,V(s*.756,belt+.07,1.083),tip,.073);
      bar(iron,tip,tip.clone().add(V(0,.004,0)),.056);
    }
  }
  // Faceted end panels, stamped bumpers and a triangulated nudge bar.
  for(const [z,dir] of [[nose,-1],[tail,1]]){
    const h=belt-floor;
    box(main,0,floor+h*.5,z,.01+2*(cabWidth-.077),h,.094);
    box(dark,0,floor+.053,z+dir*.082,1.826,.158,.11);
    const left=V(-.838,floor+.019,z+dir*.195),right=V(.838,floor+.019,z+dir*.195);
    bar(iron,left,right,.066);
    for(const s of [-1,1]){
      bar(steel,V(s*.54,floor+.02,z+dir*.19),V(s*.392,floor-.239,z-dir*.297),.044);
      box(accent,s*.558,floor-.05,z+dir*.216,.094,.158,.064);
      box(black,s*.784,belt-.286,z+dir*.057,.24,.482,.052);
      if(dir===1){
        for(const off of [-.063,.063])
          box('#f03e2b',s*.784+off,belt-.238,z+.092,.076,.31,.031,0,0,0,brake);
        box('#f8e6c5',s*.784,belt-.453,z+.092,.193,.067,.032,0,0,0,reverse);
      }else{
        for(const off of [-.105,.105]){
          const a=V(s*.78,belt-.26+off,z-.086);
          bar('#ffedc1',a,a.clone().add(V(0,0,-.039)),.096,head);
        }
      }
    }
  }
  box(black,0,belt-.295,nose-.059,1.312,.486,.062);
  for(let i=0;i<6;i++)box(iron,0,belt-.111-i*.074,nose-.096,1.284,.025,.044);
  for(let i=-7;i<=7;i++)box('#46515d',i*.084,belt-.295,nose-.091,.014,.416,.016);
  for(const s of [-1,1]){
    box('#ff9f32',s*.778,belt-.564,nose-.061,.213,.045,.044);
    bar(steel,V(s*.64,floor+.014,nose-.167),V(s*.46,floor+.235,nose-.124),.035);
    for(const [i,tone] of [accent,white].entries()){
      const w=i?.043:.116, x=s*(.51+i*.109);
      box(tone,x,belt+.059,(cabFront+nose)/2,w,.018,cabFront-nose-.03);
      box(tone,x,belt+.02,nose-.045,w,.091,.015);
    }
  }
  bar(steel,V(-.47,floor+.235,nose-.124),V(.47,floor+.235,nose-.124),.035);
  box(accent,0,belt-.292,nose-.126,.204,.204,.044,0,0,pi/4);
  box(bright,0,belt-.292,nose-.155,.115,.115,.025,0,0,pi/4);
  box(dark,0,belt+.077,-1.68,.783,.073,.977);
  for(let i=0;i<5;i++)box(iron,0,belt+.124,-1.93+i*.13,.699,.038,.029,.26);
  box(dark,0,roof+.086,windshield+.107,1.434,.144,.131);
  for(let i=0;i<14;i++)
    box('#fff4d2',-.65+i*.1,roof+.086,windshield+.035,.083,.085,.018,0,0,0,head);
  box(shadow,0,roof+.048,roofBack-.041,1.334,.119,.104);
  for(const s of [-1,1]){
    box('#f82625',s*.506,roof+.048,roofBack+.022,.282,.073,.03,0,0,0,brake);
    box('#ffaf29',s*.206,roof+.048,roofBack+.022,.31,.073,.03);
  }
  bake(body);

  // The diff, tie rod and spring perches roll with the axle. Shock endpoints
  // follow their actual mounts on the moving chassis in live and replay poses.
  const axle=new T.Group(), shock=new T.Group(), joints=[];
  bar(iron,V(-track,0,0),V(track,0,0),.091,alloy);
  add(alloy,shadow,new T.IcosahedronGeometry(1,1),V(),.285,.239,.215);
  add(alloy,steel,new T.CylinderGeometry(.158,.158,.033,10),V(0,0,.182),1,1,1,
    spin.setFromAxisAngle(V(1,0,0),pi/2));
  bar(steel,V(-track*.83,.043,.147),V(track*.83,.043,.147),.031,alloy);
  for(const s of [-1,1]){
    box(accent,s*.652,.009,0,.144,.21,.232,0,0,0,alloy);
    bar(iron,V(s*.66,0,0),V(s*.64,.05,.16),.049,alloy);
  }
  bake(axle);
  bar(steel,V(),V(0,1,0),.041,alloy);
  bar(dark,V(0,.49,0),V(0,.98,0),.066,alloy);
  for(const y of [.085,.885])bar(iron,V(0,y,0),V(0,y+.06,0),.113,alloy);
  const coil=Array.from({length:85},(_,i)=>{
    const t=i/84;
    return V(.092*Math.cos(14*pi*t),.142+.742*t,.092*Math.sin(14*pi*t));
  });
  add(alloy,accent,new T.TubeGeometry(new T.CatmullRomCurve3(coil),84,.019,5,false),V());
  bake(shock);
  const axles=[axle,axle.clone()];
  root.add(...axles);
  // Each axle is located by a pair of trailing arms. Drive shafts pivot
  // between the transfer case and the moving differential housings.
  const rods=new T.InstancedMesh(tube.clone(),new T.MeshStandardMaterial({
    color:'#8b959e',metalness:.55,roughness:.36
  }),6);
  rods.boundingSphere=new T.Sphere(V(),3.5);
  rods.castShadow=rods.receiveShadow=true;
  root.add(rods);
  for(const {side,z} of wheels){
    const spring=shock.clone();
    root.add(spring);
    joints.push({spring,bottom:V(side*.652,0,z),mount:V(side*.397,belt-.15,z)});
  }
  const upper=V(),axis=V();
  function link(index,bottom,x,y,z,radius){
    upper.set(x,y,z).applyMatrix4(body.matrix);
    axis.subVectors(upper,bottom);
    scale.set(radius,axis.length(),radius);
    spin.setFromUnitVectors(up,axis.normalize());
    transform.compose(upper.lerp(bottom,.5),spin,scale);
    rods.setMatrixAt(index,transform);
  }
  function syncSuspension(){
    body.updateMatrix();
    for(let i=0;i<2;i++){
      const l=wheels[i].hub.position.y,h=wheels[i+2].hub.position.y;
      axles[i].position.set(0,(l+h)/2,wheels[i].z);
      axles[i].rotation.z=Math.atan2(h-l,2*track);
      link(i+4,axles[i].position,0,floor-.092,0,.069);
      for(let j=i;j<4;j+=2){
        const {spring,bottom,mount}=joints[j];
        bottom.y=(l+h)/2+(h-l)*bottom.x/(2*track);
        link(j,bottom,wheels[j].side*.49,floor-.088,wheels[j].z*.22,.048);
        upper.copy(mount).applyMatrix4(body.matrix);
        axis.subVectors(upper,bottom);
        spring.position.copy(bottom);
        spring.scale.y=axis.length();
        spring.quaternion.setFromUnitVectors(up,axis.normalize());
      }
    }
    rods.instanceMatrix.needsUpdate=true;
  }
  syncSuspension();
  cube.dispose();tube.dispose();

  // Airbrushed tailgate and door numbers, drawn at runtime without fonts
  // or images from the network. Repaint the existing canvas in place.
  let graphics,shade;
  if(typeof document!=='undefined'){
    const c=document.createElement('canvas');
    c.width=1024;c.height=512;
    const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
    const ctx=c.getContext('2d');
    const decal=new T.MeshStandardMaterial({map:texture,roughness:.36,metalness:.14});
    const pos=[],uv=[];
    function sticker(origin,horizontal,vertical,v0,v1) {
      for(const [i,j] of [[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]){
        point.copy(origin).addScaledVector(horizontal,i-.5).addScaledVector(vertical,j-.5);
        pos.push(point.x,point.y,point.z); uv.push(i,j?v1:v0);
      }
    }
    sticker(V(0,belt-.343,tail+.052),V(1.288,0,0),V(0,.536,0),.5,1);
    for(const s of [-1,1])
      sticker(V(s*(cabWidth+.011),belt-.362,0),V(0,0,-s*1.301),V(0,.542,0),0,.5);
    sticker(V(0,roof+.041,0),V(1.46,0,0),V(0,0,-.795),0,.5);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.computeVertexNormals();
    const mesh=new T.Mesh(g,decal);mesh.receiveShadow=true;body.add(mesh);
    graphics=palette=>{
      const [primary,flash,gold,ink,paper]=palette;
      ctx.fillStyle=ink;ctx.fillRect(0,0,1024,512);
      ctx.save();ctx.transform(1,0,-.31,1,0,0);
      for(const [x,w,tone] of [[-10,229,primary],[227,21,gold],[259,32,flash],[961,78,gold],[1050,210,flash]]){
        ctx.fillStyle=tone;ctx.fillRect(x,0,w,512);
      }
      ctx.restore();
      ctx.textAlign='center';ctx.fillStyle=paper;
      ctx.font='italic 900 144px Arial, sans-serif';
      ctx.fillText(short?'RIPTIDE':'HIGH TIDE',535,160,690);
      ctx.fillStyle=gold;ctx.font='bold 46px Arial, sans-serif';
      ctx.fillText('P A C I F I C   D I R T',527,219);
      ctx.fillStyle=paper;ctx.font='italic 900 281px Arial, sans-serif';
      ctx.fillText(short?'17':'46',494,484);
      texture.needsUpdate=true;
    };
    const occlusion=document.createElement('canvas');
    occlusion.width=occlusion.height=256;
    const brush=occlusion.getContext('2d');
    const spread=track*3.36;
    function patch(x,z,w,h,opacity){
      brush.setTransform(256*w/spread,0,0,256*h/6.8,128+x*256/spread,128+z*256/6.8);
      const gradient=brush.createRadialGradient(0,0,.12,0,0,1);
      gradient.addColorStop(0,'#140d09'+opacity);
      gradient.addColorStop(1,'#140d0900');
      brush.fillStyle=gradient;brush.fillRect(-1,-1,2,2);
    }
    patch(0,0,spread*.5,3.4,'cd');
    for(const wheel of wheels)patch(wheel.side*track,wheel.z,width*.96,.86,'ee');
    shade=new T.Mesh(new T.PlaneGeometry(spread,6.8),
      new T.MeshBasicMaterial({map:new T.CanvasTexture(occlusion),transparent:true,depthWrite:false}));
    shade.rotation.x=-pi/2;shade.position.y=.026;root.add(shade);
  }
  function setPaint(id){
    const scheme=id==='sunset'?1:0;
    if(root.userData.paint===scheme)return;
    root.userData.paint=scheme;
    for(const [attribute,zones] of swatches){
      for(const [from,to,zone] of zones){
        rgb.set(schemes[scheme][zone]);
        for(let i=from;i<to;i++)attribute.setXYZ(i,rgb.r,rgb.g,rgb.b);
      }
      attribute.needsUpdate=true;
    }
    graphics?.(schemes[scheme]);
  }
  function lights(braking,reversing,headlights){
    head.emissiveIntensity=headlights?3.5:.055;
    brake.emissiveIntensity=braking?3.85:headlights?.99:.24;
    reverse.emissiveIntensity=reversing?2.2:0;
  }
  lights(false,false,false);setPaint('stock');
  return {root,body,wheels,shade,lights,setPaint,syncSuspension,updateSuspension:syncSuspension};
}
