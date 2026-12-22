// The shared drive slopes from Golden Road into a level turning court.
// Keep the original concrete scan under the joints, stains and new paving.
function pavingMask(T,random,paved) {
  const canvas=document.createElement('canvas');
  canvas.width=1536; canvas.height=576;
  const c=canvas.getContext('2d');
  c.scale(48,48);
  c.fillStyle='#433e34';
  c.fillRect(0,0,32,12);
  const w=paved?.82:3.05, h=paved?.41:2.3;
  const tones=paved?['#b4a18c','#a39983','#b4ac9e','#af9f84','#bcb09a']:['#887f70','#827c74','#86827d'];
  // Offset alternate courses of the new stone. Edges catch a sliver of light.
  for(let j=-Math.ceil(4.4/h);j*h<12-4.4;j++){
    const v=4.4+j*h;
    for(let i=-1;i<32/w+1;i++){
      const u=i*w+(paved&&j%2?w/2:0);
      c.fillStyle=tones[Math.floor(random()*tones.length)];
      c.fillRect(u+.009,v+.009,w-.018,h-.018);
      c.fillStyle='#f7eddc4a';
      c.fillRect(u+.01,v+.01,w-.02,.014);
      c.fillRect(u+.01,v+.01,.014,h-.02);
    }
  }
  if(!paved){
    // Wheel paths curve into the two bays. Smaller oil marks sit by the doors.
    for(const bay of [22.9,25.95])for(const wheel of [-.83,.83]){
      c.beginPath(); c.moveTo(0,4.4+wheel);
      c.bezierCurveTo(18,4.4+wheel,bay-wheel,3.1,bay-wheel,10.9);
      for(const width of [.64,.39,.22]){
        c.lineWidth=width; c.strokeStyle='#3728180a'; c.stroke();
      }
    }
    for(let i=0;i<58;i++){
      const x=22.7+(i%2)*3.05+random()*.63, z=9.4+random()*.9;
      c.fillStyle='#302c2226';
      c.beginPath(); c.arc(x,z,.02+random()**4*.11,0,Math.PI*2); c.fill();
    }
  }
  const map=new T.CanvasTexture(canvas);
  map.flipY=false; map.anisotropy=4;
  return map;
}

export function buildDuplexYard({T,scene,center,heightAt,concrete,grass,obstacles,lot}) {
  let seed=324;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const {front,z,garageZ}=lot, gate=front-7.1;
  const garage=front+10.36, end=front+20.5, porch=z-5.35;
  const smooth=T.MathUtils.smoothstep;
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.82,side:T.DoubleSide});
  const light=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const drive=concrete.clone(), sod=grass.clone();
  for(const m of [drive,sod]){m.vertexColors=true;m.side=T.DoubleSide}
  // Counter the ochre cast of the scans before tinting the individual beds.
  drive.color.setRGB(.78,1.14,1.94);
  sod.color.setRGB(1.38,1.92,4.2);
  const finishes=[pavingMask(T,random,false),pavingMask(T,random,true)];
  const finish={value:finishes[0]};
  drive.onBeforeCompile=shader=>{
    shader.uniforms.paving=finish;
    shader.fragmentShader='uniform sampler2D paving;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 court=(3.0*vMapUv-vec2(1.,119.))/vec2(32.,12.);
      diffuseColor.rgb*=2.0*texture2D(paving,court).rgb;`);
  };

  // Group by stage and finish so upgrades take effect without rebuilding geometry.
  const groups=new Map(), color=new T.Color(), pose=new T.Object3D(), p=V(0,0,0);
  const cube=new T.BoxGeometry(), stone=new T.IcosahedronGeometry(1,0);
  let level=0;
  function batch(material) {
    const key=level+'/'+material.id;
    if(!groups.has(key))groups.set(key,{material,level,pos:[],rgb:[],uv:[]});
    return groups.get(key);
  }
  function vertex(group,v,gain=1) {
    group.pos.push(v.x,v.y,v.z);
    group.rgb.push(color.r*gain,color.g*gain,color.b*gain);
    if(group.material===drive)group.uv.push(v.x/3,v.z/3);
    if(group.material===sod)group.uv.push(v.x/1050,v.z/1050);
  }
  function part(shape,tone,x,y,zz,w,h,d,rx=0,ry=0,rz=0,material=paint){
    const group=batch(material);
    pose.position.set(x,y,zz); pose.rotation.set(rx,ry,rz,'YXZ');
    pose.scale.set(w,h,d); pose.updateMatrix();
    color.set(tone);
    const a=shape.attributes.position, ids=shape.index;
    for(let i=0;i<(ids?ids.count:a.count);i++){
      p.fromBufferAttribute(a,ids?ids.getX(i):i);
      const gain=.91+.17*p.y;
      vertex(group,p.applyMatrix4(pose.matrix),gain);
    }
  }
  const box=(...args)=>part(cube,...args);
  function strip(group,a,b,c,d,tone,near=1,far=1){
    color.set(tone);
    for(const v of [a,b,c,c,b,d])vertex(group,v,(v===a||v===b)?near:far);
  }
  function edge(a,b){
    strip(batch(drive),a,b,V(a.x,a.y-.24,a.z),V(b.x,b.y-.24,b.z),'#8e8478',1.65);
  }
  const mouth=center(garageZ)+5.55;
  const court=batch(drive);
  const verge=x=>.74+.26*smooth(x,mouth,mouth+2);
  // Share edges at the two garage jambs, including where the court turns
  // the corner into the recess. Flare only the first metre at the street.
  function section(from,to,bay){
    const steps=Math.ceil((to-from)/.42);
    let prev;
    for(let i=0;i<=steps;i++){
      const x=from+(to-from)*i/steps;
      const flare=.52*(1-smooth(x,mouth,mouth+1.35));
      const width=2.3+flare+(porch-garageZ-2.3)*smooth(x,front-2,front+6);
      const row=[];
      for(let j=0;j<=(bay?27:18);j++){
        const zz=j<=18?garageZ+width*(j/9-1):porch+(j-18)*3.55/9;
        const xx=x+(center(zz)-center(garageZ))*(1-smooth(x,mouth,mouth+1.35));
        const rise=.095-.038*smooth(x,mouth+.36,mouth+1.5)*(1-smooth(x,front,front+7));
        const v=V(xx,heightAt(xx,zz)+rise,zz);
        row.push(v);
        if(!j)continue;
        if(i){
          strip(court,prev[j-1],prev[j],row[j-1],v,'#ffffff',verge(prev[j].x),verge(v.x));
          if(j===1)edge(prev[0],row[0]);
          if(j===(bay?27:18))edge(v,prev[j]);
        }
        if((i===0||i===steps)&&((bay&&j>18)||x===end))edge(row[j-1],v);
      }
      prev=row;
    }
  }
  section(mouth,garage,false);
  section(garage,garage+6.1,true);
  section(garage+6.1,end,false);

  // A narrow channel drain across the recessed door thresholds.
  for(let i=0;i<76;i++){
    const x=garage+.05+i*.08, zz=z-2.19, y=heightAt(x,zz);
    box('#343635',x,y+.087,zz,.08,.022,.151);
    box('#82827a',x,y+.099,zz,.029,.006,.14);
  }

  // Garden edges taper into the existing terrain. A curved bed of warm
  // decomposed granite follows the clipped lawn and widens under the windows.
  const beds=batch(sod);
  const garden=(x,zz,dy)=>V(x,heightAt(x,zz)+dy,zz);
  let prev;
  for(let j=0;j<=32;j++){
    const zz=z-5.46+j*.30, curl=Math.pow(Math.abs(j/16-1),4);
    const lo=gate+1.07+.87*curl+.19*Math.sin(j*.36);
    const hi=front-1.35-.68*curl+.3*Math.sin(j*.22);
    const fade=smooth(Math.min(j,32-j),0,2);
    // Bury the outer edge gradually so it doesn't catch a straight band of sun.
    const row=[gate-1.42+.24*Math.sin(j*.49),gate-.44,gate,lo,lo+.043,(lo+hi)/2,hi-.043,hi,front-.64,front];
    for(let i=0;i<row.length;i++){
      const x=row[i], lawn=i>=4&&i<=6;
      const pt=garden(x,zz,-.088+fade*(i===0?0:lawn?.142:.102));
      row[i]=pt;
      if(!i||!j)continue;
      const shade=i===4||i===7?'#604c37':i===9?'#b39373':lawn?'#96ce98':'#edbaa1';
      strip(beds,prev[i-1],row[i-1],prev[i],pt,shade,.92+random()*.11);
    }
    prev=row;
  }
  const green='#335855', iron='#364242', cream='#fff8e9', bronze='#bb9366';
  // Two rolled steel boxes share a braced timber post. The doors face west.
  const mailX=gate-1.32, mailZ=garageZ+4, base=heightAt(mailX,mailZ);
  box('#85573e',mailX+.1,base+.43,mailZ,.16,1.18,.16);
  box('#a67452',mailX,base+.99,mailZ,.46,.09,.89);
  for(const side of [-1,1])
    box('#9c6949',mailX+.1,base+.79,mailZ+side*.19,.1,.49,.09,side*.78);
  const shape=new T.Shape();
  shape.moveTo(-.15,0);shape.lineTo(.15,0);
  shape.absarc(0,.18,.15,0,Math.PI,false);shape.closePath();
  const shell=new T.ExtrudeGeometry(shape,{depth:1,curveSegments:7,bevelEnabled:false});
  for(const side of [-1,1]){
    const zz=mailZ+side*.205, y=base+1.035;
    part(shell,green,mailX+.32,y,zz,1,1,.62,0,-Math.PI/2);
    part(shell,'#1e3033',mailX-.29,y-.005,zz,1.04,1.04,.03,0,-Math.PI/2);
    part(shell,green,mailX-.32,y,zz,.94,.97,.013,0,-Math.PI/2);
    box(bronze,mailX-.36,y+.24,zz,.057,.027,.102);
    box('#a93f30',mailX-.085,y+.235,zz+.16,.029,.31,.016);
    box('#c9452e',mailX-.026,y+.353,zz+.16,.142,.081,.016);
    box(bronze,mailX-.085,y+.093,zz+.166,.043,.043,.016);
    const label=document.createElement('canvas');
    label.width=256;label.height=96;
    const c=label.getContext('2d');
    c.fillStyle=cream;c.fillRect(0,0,256,96);
    c.fillStyle='#273e3c';c.font='bold 65px sans-serif';c.textAlign='center';
    c.fillText(side<0?'FRONT':'REAR',128,71,229);
    const map=new T.CanvasTexture(label);map.colorSpace=T.SRGBColorSpace;
    const sign=new T.Mesh(new T.PlaneGeometry(.23,.086),new T.MeshStandardMaterial({map}));
    sign.position.set(mailX-.335,y+.125,zz);sign.rotation.y=-Math.PI/2;
    sign.receiveShadow=true;scene.add(sign);
  }
  obstacles.push({minX:mailX-.26,maxX:mailX+.28,minZ:mailZ-.41,maxZ:mailZ+.41,height:1.38});

  // Folded blue agaves and bunch grasses, with shaded leaf bases. Alternate
  // the spiral angle and blade length to break up the line under the windows.
  function plant(x,zz,r,grass=false,y=heightAt(x,zz)-.048){
    const leaves=batch(paint);
    const phase=random()*6.28;
    for(let i=0;i<22;i++){
      const az=phase+i*2.4, dx=Math.cos(az), dz=Math.sin(az);
      const length=r*(1.04+random()*.33), reach=length*(1-i/25)*(grass?.67:1);
      const tone=grass?(i%2?'#acaf65':'#80914a'):(i%3?'#62887b':'#89a99a');
      const point=(t,s)=>{
        const width=s*length*(grass?.03:.093)*Math.sin(Math.PI*t);
        return V(x+dx*reach*t-dz*width,
          y+length*(t*(.4+i/33)+Math.sin(t*Math.PI)*(grass?.27:.093))+.33*Math.abs(width),
          zz+dz*reach*t+dx*width);
      };
      for(const side of [-1,1]){
        const mid=point(.48,side), ridge=point(.48,0);
        color.set(tone).multiplyScalar(side<0?.86:1);
        vertex(leaves,point(0,0),.33); vertex(leaves,mid); vertex(leaves,ridge,.73);
        vertex(leaves,ridge,.73); vertex(leaves,mid); vertex(leaves,point(1,0),1.24);
      }
    }
  }
  for(const [x,zz,r] of [[gate+.56,z-4,.41],[gate+.55,z+2.6,.41],
    [front-.78,z-3.6,.52],[front-.75,z+.48,.57],[front-.7,z+3.2,.43]])plant(x,zz,r);
  for(let i=0;i<46;i++){
    const x=i%2?front-.28-random()*.54:gate+.3+random()*.38;
    const zz=z-4.72+random()*8.36, r=.052+random()*.099;
    part(stone,i%3?'#ad967c':'#817665',x,heightAt(x,zz)+.044,zz,r,r*.61,r*.93,0,i);
    if(i%5===0)plant(x,zz,.28+random()*.33,true);
  }
  // Low coastal sage. Narrow blue-green leaves arch away from the core,
  // with uneven spires of purple flowers on the sunward tips.
  const upgradeSeed=seed;
  const spike=new T.OctahedronGeometry(1);
  function sage(x,zz,r){
    const y=heightAt(x,zz)-.044, foliage=batch(paint);
    const phase=random()*6.28;
    for(let k=0;k<36;k++){
      const a=k*2.4+phase, dx=Math.cos(a), dz=Math.sin(a);
      const s=Math.sqrt(k/36), reach=r*s*(.81+random()*.22);
      const h=r*(1.18-.68*s*s)*(.77+random()*.36);
      const tip=V(x+dx*reach,y+h,zz+dz*reach);
      const root=V(x+dx*reach*.18,y,zz+dz*reach*.18);
      const mid=root.clone().lerp(tip,.58);
      mid.y+=r*.17;
      const width=r*(.11+random()*.12);
      const a1=V(mid.x+dz*width,mid.y,mid.z-dx*width);
      const a2=V(mid.x-dz*width,mid.y-r*.076,mid.z+dx*width);
      strip(foliage,root,a1,a2,tip,k%3?'#57765c':'#859561',.67,1.14);
      if(k%2)continue;
      const length=r*(.27+random()*.23);
      const shade=k%4?'#9765c0':'#b18bcf';
      part(spike,shade,tip.x,tip.y+length*.32,tip.z,r*.068,length*.7,r*.068,0,a,-dx*.2);
      part(spike,'#c6a5e2',tip.x+dx*.04*r,tip.y+length*.97,tip.z,r*.041,length*.25,r*.041);
    }
  }
  // Group the taller plants at corners and below the sills. Leave the centre
  // of the lawn open and keep the south edge shy of the covered walk.
  for(const [x,zz,r] of [
    [4.16,127.62,.43],[4.08,128.31,.36],[5.65,127.29,.51],[6.38,127.52,.34],
    [5.52,129.71,.46],[5.46,130.48,.37],[4.04,131.62,.4],[5.33,133.46,.48],
    [4.1,134.53,.39],[5.62,135.77,.55],[6.55,136.09,.42],[7.28,136.16,.28],
    [9.58,136.07,.42],[10.31,135.88,.49],[11.24,136.04,.31],
    [11.13,127.88,.51],[11.3,129.51,.48],[11.2,130.34,.54],[11.41,131.13,.38],
    [11.27,131.92,.47],[11.3,133.59,.47],[11.21,134.34,.57],[11.4,135.03,.35],
    [12.54,127.34,.53],[13.35,127.36,.47],[14.08,127.38,.4],[15.91,127.52,.41],
    [16.67,127.51,.44],[18.32,127.51,.42],[32.34,127.47,.42],[33.06,127.53,.39],
    [34.23,127.52,.4],[35.05,127.5,.44],[36.77,127.46,.45],[37.58,127.49,.43]
  ])sage(x,zz,r);
  for(const [x,zz,r] of [[4.33,126.8,.41],[4.07,132.47,.4],[5.48,132.01,.35],
    [4.24,135.57,.47],[6.04,136.12,.32],[8.31,136.1,.33],[10.32,127.52,.39],
    [13.79,126.87,.38],[14.97,127.41,.46],[17.49,127.52,.39],[18.86,127.55,.26],
    [33.66,127.52,.33],[35.97,127.49,.38],[38.28,127.46,.32]])plant(x,zz,r);

  // A rolled rim, recessed soil and pale slip band on each fired-clay pot.
  const vessel=new T.LatheGeometry([[.175,0],[.2,.038],[.197,.078],[.273,.39],
    [.305,.398],[.305,.469],[.289,.49],[.252,.49],[.238,.416]].map(([r,h])=>new T.Vector2(r,h)),22);
  const disk=new T.CylinderGeometry(1,1,1,22);
  for(const x of [garage-.61,garage+6.71]){
    const zz=porch+.51, y=heightAt(x,zz)-.071;
    part(vessel,'#be6241',x,y,zz,1,1,1);
    part(disk,'#4c3728',x,y+.414,zz,.249,.035,.249);
    part(disk,'#e9b477',x,y+.353,zz,.269,.026,.269);
    plant(x,zz,.346,false,y+.424);
    obstacles.push({minX:x-.245,maxX:x+.245,minZ:zz-.245,maxZ:zz+.245,height:.82});
  }
  for(const g of [spike,vessel,disk])g.dispose();
  seed=upgradeSeed;
  level=1;
  // Bright flowering clumps outside the fence stay visible from the road.
  for(let i=0;i<17;i++){
    const x=i<10?gate-.57:front-1.08, zz=z-3.68+(i%10)*(i<10?.79:1.14);
    const y=heightAt(x,zz), size=.26+random()*.17;
    plant(x,zz,size,true);
    for(let j=0;j<10;j++){
      const a=2.4*j, px=x+size*.71*Math.sin(a), pz=zz+size*.57*Math.cos(a);
      const h=size*(.82+random()*.75);
      box('#667237',px,y+h*.5,pz,.011,h,.011);
      const petals=i%4<2?'#ea9944':'#ae88c1';
      part(stone,petals,px,y+h,pz,.046,i%4<2?.043:.092,.045,j);
      if(i%4<2)part(stone,'#ffc452',px,y+h+.036,pz,.021,.014,.02);
    }
  }
  for(const x of [gate+1.6,front-2.6,front+3.4]){
    const zz=x>front?porch+.36:garageZ+3.16, y=heightAt(x,zz);
    box(iron,x,y+.31,zz,.095,.8,.095);
    box(iron,x,y+.69,zz,.238,.054,.238);
    box('#ffe3ac',x,y+.84,zz,.158,.25,.158,0,0,0,light);
    for(const dx of [-.084,.084])for(const dz of [-.084,.084])
      box(iron,x+dx,y+.84,zz+dz,.019,.275,.019);
    box(iron,x,y+.99,zz,.259,.053,.259);
    box(bronze,x,y+1.026,zz,.092,.028,.092);
  }

  level=2;
  // Running bond with recessed mortar and a two-step cast stone cap.
  const start=garageZ+3.21, span=(z+3.88-start)/3;
  const brick=['#a3563b','#af654e','#a96751','#944e38','#b87251','#985841'];
  const terracotta=()=>brick[Math.floor(random()*brick.length)];
  for(let j=0;j<=3;j++){
    const zz=start+j*span, y=heightAt(gate,zz);
    box('#c6ad97',gate,y+.57,zz,.401,1.42,.401);
    for(let row=0;row<16;row++){
      const cy=y-.048+row*.086;
      for(const offset of [-.157,.157]){
        for(const dx of [-.105,.105]){
          if(row%2)box(terracotta(),gate+dx,cy,zz+offset,.202,.077,.098);
          else box(terracotta(),gate+offset,cy,zz+dx,.098,.077,.202);
        }
        if(row%2)box(terracotta(),gate+offset,cy,zz,.098,.077,.202);
        else box(terracotta(),gate,cy,zz+offset,.202,.077,.098);
      }
    }
    box('#a79580',gate,y+1.304,zz,.442,.043,.442);
    box('#e9dbc6',gate,y+1.37,zz,.515,.096,.515);
    box('#f1e7d3',gate,y+1.436,zz,.452,.04,.452);
  }
  // Each board has a peaked head and squared shoulders. The rails follow
  // the slope of the site independently of the scallop cut into the tops.
  const profile=new T.Shape();
  profile.moveTo(-.058,0);profile.lineTo(.058,0);profile.lineTo(.058,.90);
  profile.lineTo(.038,.931);profile.lineTo(.038,.948);profile.lineTo(0,1);
  profile.lineTo(-.038,.948);profile.lineTo(-.038,.931);profile.lineTo(-.058,.90);
  profile.closePath();
  const picket=new T.ExtrudeGeometry(profile,{depth:.034,bevelEnabled:false});
  for(let j=0;j<3;j++){
    const a=start+j*span, y=heightAt(gate,a), rise=heightAt(gate,a+span)-y;
    for(const h of [.23,.73])
      box('#e0d6c2',gate+.036,y+rise/2+h,a+span/2,.086,.096,span-.34,-Math.atan2(rise,span));
    for(let k=0;k<16;k++){
      const t=(k+.5)/16, zz=a+.218+t*(span-.436);
      const h=1.17-.312*Math.sin(t*Math.PI);
      part(picket,cream,gate-.007,heightAt(gate,zz)+.048,zz,1,h,1,0,-Math.PI/2);
    }
  }

  for(const group of groups.values()){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(group.pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(group.rgb,3));
    if(group.uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(group.uv,2));
    geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,group.material);
    mesh.name=group.material===drive?'Duplex drive':group.material===sod?'Front garden':
      ['Mailboxes and planting','Flowers and path lights','Brick and white pickets'][group.level];
    mesh.castShadow=group.material===paint;
    mesh.receiveShadow=group.material!==light;
    scene.add(mesh);
    if(group.level===2)obstacles.push({mesh,minX:gate-.206,maxX:gate+.206,
      minZ:start-.206,maxZ:start+3*span+.206,height:1.45});
    group.mesh=mesh;
    group.pos=group.rgb=group.uv=null;
  }
  for(const g of [stone,cube,shell,picket])g.dispose();
  function update(fund,dusk){
    for(const {mesh,level} of groups.values())mesh.visible=fund>=500*level;
    finish.value=finishes[fund>=2000?1:0];
    light.color.setScalar(dusk?1:.62);
  }
  update(0,false);
  return {update};
}
