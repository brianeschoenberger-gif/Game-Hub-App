// Scenery is assembled once. Each upgrade has one vertex-coloured mesh, so
// loading a save and previewing a deposit take the same inexpensive path.
export function buildStreetscape({ T, scene, center, heightAt, obstacles = [] }) {
  const surface = new T.MeshStandardMaterial({ vertexColors: true, roughness: .84, side: T.DoubleSide });
  const bulbs = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const cube = new T.BoxGeometry(), globe = new T.IcosahedronGeometry(1, 0);
  const pole = new T.CylinderGeometry(1, 1, 1, 8), cone = new T.ConeGeometry(1, 1, 8);
  const shapes = [cube, globe, pole, cone];
  const batches = new Map(), levels = [], paint = new T.Color(), v = new T.Vector3();
  const matrix = new T.Matrix4(), rotation = new T.Quaternion(), up = new T.Vector3(0,1,0);
  let level = 0, glow = false;
  const cream = '#fff2d9', sage = '#33645b', tile = '#bf613f', charcoal = '#313f43', gold = '#ffc45d';
  let seed = 119;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;

  function part(geometry, color, x,y,z, w,h,d, rx=0,ry=0,rz=0) {
    const key = level * 2 + Number(glow);
    if (!batches.has(key)) batches.set(key, { positions: [], colors: [], level, glow });
    const { positions, colors } = batches.get(key);
    const q = rx?.isQuaternion ? rx : rotation.setFromEuler(new T.Euler(rx,ry,rz,'YXZ'));
    matrix.compose(v.set(x,y,z), q, new T.Vector3(w,h,d));
    paint.set(color);
    const p = geometry.attributes.position, index = geometry.index;
    for (let i = 0; i < (index ? index.count : p.count); i++) {
      v.fromBufferAttribute(p, index ? index.getX(i) : i).applyMatrix4(matrix);
      positions.push(v.x,v.y,v.z);
      colors.push(paint.r,paint.g,paint.b);
    }
  }
  const box = (...args) => part(cube, ...args);
  function beam(a,b,width,color) {
    const delta = new T.Vector3().subVectors(b,a);
    const mid = a.clone().lerp(b,.5), length = delta.length();
    box(color, mid.x,mid.y,mid.z, width,length,width, rotation.setFromUnitVectors(up,delta.normalize()));
  }
  function light(x,y,z,r=.09) {
    glow = true;
    part(globe,'#ffe0a4',x,y,z,r,r*1.15,r);
    glow = false;
  }
  function plant(x,y,z,r,flower) {
    for(let i=0;i<9;i++){
      const a=i*2.4, size=(.24+random()*.28)*r;
      const dx=Math.cos(a)*.56*r, dz=Math.sin(a)*.56*r;
      part(globe,i%2?'#557644':'#78934e',x+dx,y+.33*r,z+dz,size,size*1.4,size);
      if(flower) part(globe,flower,x+dx,y+.33*r+size*1.28,z+dz,size*.39,size*.34,size*.45);
    }
  }

  // Small roadside blades and the restaurant pylon face approaching drivers.
  function sign(x,z,y,w,h,heading,lines,bg='#144939',fg=cream){
    const c=document.createElement('canvas');
    c.width=768;c.height=Math.round(c.width*h/w);
    const ctx=c.getContext('2d');
    ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height);
    ctx.strokeStyle=fg;ctx.lineWidth=6;ctx.strokeRect(12,12,c.width-24,c.height-24);
    ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';
    const row=(c.height-30)/lines.length;
    lines.forEach((line,i)=>{
      ctx.font='bold '+row*.78+'px Arial';
      ctx.fillText(line,c.width*.5,18+row*(i+.5),c.width-62);
    });
    const texture=new T.CanvasTexture(c);
    texture.colorSpace=T.SRGBColorSpace;
    const plaque=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({ map:texture,toneMapped:false }));
    const base=heightAt(x,z);
    plaque.position.set(x+.065*Math.sin(heading),base+y,z+.065*Math.cos(heading));
    plaque.rotation.y=heading;
    scene.add(plaque);
    box(charcoal,x,base+y,z,w+.07,h+.07,.12,0,heading);
    part(pole,charcoal,x,base+y/2,z,.064,y,.064);
  }
  // Slender fan palms with swept, split fronds. Keep the silhouettes readable
  // against the sky without loading separate large models at every corner.
  function palm(x,z,h){
    const base=heightAt(x,z), tip=new T.Vector3(x+.5,base+h,z-.4);
    const middle=new T.Vector3(x+.12,base+h*.56,z-.28);
    beam(new T.Vector3(x,base-.3,z),middle,.32,'#88705a');
    beam(middle,tip,.25,'#77604d');
    part(globe,'#816541',tip.x,tip.y-.45,tip.z,.48,.88,.48);
    for(let i=0;i<17;i++){
      const a=i*2.4, len=2.7+random()*1.4;
      const leaf=i%2?'#526d3e':'#758b48';
      const point=t=>new T.Vector3(tip.x+Math.cos(a)*len*t,tip.y+Math.sin(t*Math.PI)*.84+(i%4*.69-1.66)*t,tip.z+Math.sin(a)*len*t);
      let prev=tip;
      for(let j=1;j<=8;j++){
        const t=j/8, end=point(t), width=.66*Math.sin(Math.PI*t*.93)+.04;
        beam(prev,end,.05,leaf);
        for(const side of [-1,1]){
          const p=point(t+.09);
          p.x+=side*Math.sin(a)*width;p.z-=side*Math.cos(a)*width;p.y-=.12+.43*t;
          const {positions,colors}=batches.get(0);
          positions.push(...prev.toArray(),...end.toArray(),...p.toArray());
          paint.set(leaf);
          for(let k=0;k<3;k++) colors.push(paint.r,paint.g,paint.b);
        }
        prev=end;
      }
    }
  }
  for(const [offset,z,h] of [[13,105,12],[-12,142,15],[-10,149,10],[12,153,14],[11,211,13],[-11,249,11],[12,268,15],[-12,284,14],[11,299,12]]) palm(center(z)+offset,z,h);
  for(const [x,z,h] of [[-47,354,14],[-37,367,10],[-22,381,12],[-18,387,15],[20,391,13],[29,391,10],[76,392,15]]) palm(x,z,h);

  function cypress(x,z,h){
    const y=heightAt(x,z);
    part(pole,'#7a573b',x,y+h*.23,z,.18,h*.6,.18);
    for(let i=0;i<16;i++){
      const r=(.6+random()*.55)*(1-i*.032);
      part(globe,i%3?'#3d5a38':'#4f673f',x+.45*Math.sin(i*2),y+1+h*i/17,z+.48*Math.cos(i*2),r,1.45*r,r);
    }
  }
  function hedge(x,z,n,dx,dz){
    for(let i=0;i<n;i++){
      const xx=x+i*dx,zz=z+i*dz;
      const y=heightAt(xx,zz),size=.78+random()*.56;
      for(let j=0;j<4;j++)
        part(globe,j===0?'#38573a':j===1?'#607943':'#516e3b',
          xx+random()-.5,y+size*(.4+j*.26),zz+random()-.5,1.05,.9,.95,random(),random(),random());
    }
  }
  // Screen the back lots with rows of cedar fencing and irregular green edges.
  for(const z of [117,142]){
    hedge(8,z,19,1.22,0);
    for(let i=0;i<11;i++){
      const x=9+i*2,y=heightAt(x,z);
      box('#88654f',x,y+.76,z,2,.1+1.9,.1);
      box('#674b39',x-1,y+.9,z,.16,2,.17);
    }
  }
  for(const [x,z,h] of [[8,116,6],[18,115,8],[21,115,10],[23,115,6],[17,141,8],[20,142,7],[37,124,13],[38,128,11],
    [-31,129,9],[-29,133,8],[-32,155,9],[-31,219,8],[-38,366,8],[-40,363,10],[-12,313,9],[23,303,10],[33,302,9]])cypress(x,z,h);
  for(const z of [76,103,159,189,221,245,267,283]){
    hedge(31,z,14,0,1.45);
    hedge(-37,z,14,0,1.45);
  }
  hedge(-50,365,22,1.18,.87);
  hedge(-10,315,22,1.2,-.24);
  hedge(36,302,19,1.36,0);
  hedge(39,324,10,0,1.22);
  hedge(40,359,12,0,1.36);
  hedge(65,385,16,1.35,0);
  // A small commercial frontage on the far side of Santa Fe anchors the turn.
  for(const [x,z,w,h,tint] of [[-62,450,23,6,cream],[-35,451,29,5.5,'#ebd1ad'],[-4,450,26,5,'#e1ceac'],
    [30,448,34,5.5,cream],[67,450,35,6,'#bc8d70'],[99,448,22,5.5,'#e5c495']]){
    const y=heightAt(x,z);
    box(tint,x,y+h/2-1,z,w,h+2,15);
    box('#aa6349',x,y+h,z,w+.6,.38,15.7);
    box(sage,x,y+3.4,z-8,w,.12,2.25,-.17);
    for(let i=1;i<w-1;i+=2){
      box('#435356',x-w/2+i,y+1.45,z-7.58,1.84,2.91,.17);
      box('#afbfba',x-w/2+i,y+2.34,z-7.68,1.8,.07,.04);
    }
    obstacles.push({minX:x-w/2,maxX:x+w/2,minZ:z-7.5,maxZ:z+7.5,height:h+.24});
    hedge(x-w*.4,z-12,6,1.28,0);
    cypress(x+w*.42,z-12,h+3);
    palm(x-w*.42,z-17,h+6);
  }

  // Curbside details on Golden. Keep the shoulders clear for walking and
  // leave breaks near the pedestrian crossings, turn and the player's house.
  for(let z=27,i=0;z<290;z+=27,i++){
    for(const side of [-1,1]){
      if(side===1 && i===4)continue;
      const x=center(z)+side*7.35, base=heightAt(x,z);
      box('#846345',x,base+.49,z,.12,1.15,.12);
      box(i%2?sage:charcoal,x,base+1.16,z,.54,.25,.29);
      box('#da4930',x,base+1.34,z+.16,.04,.23,.035);
      box('#da4930',x-.05,base+1.43,z+.16,.12,.08,.035);
      for(let k=0;k<3;k++){
        const px=x+side*.5, pz=z+.8+k*1.05;
        plant(px,heightAt(px,pz),pz,.5+random()*.35,i%3===1?'#ef9937':'#bd4675');
      }
    }
  }
  sign(-22,317,2.8,3.6,.82,Math.PI-.4,['REGAL RD']);
  sign(-14,383,3,4.8,.88,Math.PI+.1,['SANTA FE DR']);
  sign(39,391,3.6,4.2,1.8,-.7,['El Nopalito','PICKUP  →'],'#145447','#ffe1a0');
  sign(54,336,3.4,5.3,2.4,-.38,['El Nopalito','←  PICKUP'],'#155c4e','#ffdfa2');

  // Short driveway ramp between Santa Fe and the open end of the lot.
  for(let z=388;z<395;z++){
    const a=heightAt(49,z)+.12,b=heightAt(49,z+1)+.12;
    box('#b9b09e',49,(a+b)/2-.08,z+.5,10,.16,Math.hypot(b-a,1)+.03,-Math.atan2(b-a,1));
  }
  const bay=heightAt(49,343);
  for(const side of [-1,1]){
    const x=49+side*3.15;
    box(gold,x,bay+.18,343,.18,.028,8.4);
    for(let i=0;i<5;i++) light(x,bay+.206,339+i*2,.082);
    box(gold,49+side*2,bay+.18,347.15,2.48,.028,.18);
    for(let z=355;z<386;z+=11)
      box('#ffda81',49+side*.56,bay+.18,z,.21,.03,1.85,0,side*.74);
  }
  box(gold,49,bay+.18,338.8,6.48,.03,.23);
  for(let x of [45.5,52.5]){
    part(pole,tile,x,bay+.63,337.8,.12,1.05,.12);
    light(x,bay+1.19,337.8,.14);
  }
  // Warm cafe lights and colorful shade umbrellas beside the pickup counter.
  const cafeY=heightAt(76,343);
  for(let z of [338,347]){
    const x=64.7;
    part(pole,charcoal,x,cafeY+1.24,z,.045,2.6,.045);
    part(cone,z===338?tile:sage,x,cafeY+2.38,z,1.52,.76,1.52);
    part(pole,cream,x,cafeY+.86,z,.68,.08,.68);
    for(const side of [-1,1]){
      box('#be7044',x,cafeY+.53,z+side*.94,.52,.09,.46);
      box('#be7044',x,cafeY+.85,z+side*1.16,.52,.65,.08);
      for(const dx of [-.19,.19])box(charcoal,x+dx,cafeY+.25,z+side*.94,.055,.5,.36);
    }
  }
  for(let i=0;i<=20;i++){
    const z=336.5+i*.65, y=cafeY+2.82-.36*Math.abs(Math.sin(i*Math.PI/10));
    light(67.18,y,z,.094);
  }
  for(const z of [335,351,362,376]) plant(62.2,heightAt(62.2,z),z,.92,'#d23755');

  // The east-side bungalow is a fictional property. The sidewalk, aligned
  // entry and adjacent garage use the same origin as architecture.home().
  const hx=center(130)+23.4, hy=heightAt(hx,130), front=hx-4.9;
  const lawnX=hx-14.7;
  const ground=(x,z)=>heightAt(x,z);
  function paver(x,z,w,d,material,raise=.09){
    const a=ground(x-w/2,z),b=ground(x+w/2,z);
    box(material,x,(a+b)*.5+raise-.13,z,Math.hypot(w,b-a)+.02,.26,d,0,0,Math.atan2(b-a,w));
  }
  for(let i=0;i<9;i++)paver(front-4.1-i*.9,128.35,.88,1.42,'#c4bda9',.165);
  for(let i=0;i<10;i++)paver(hx-7.7-i*.966,124.55,.96,4.32,'#afa590',.13);
  box('#635445',lawnX,ground(lawnX,127.2)+.6,127.2,.16,1.25,.16);
  box(sage,lawnX,ground(lawnX,127.2)+1.21,127.2,.65,.28,.35);

  // $500. Flowers, a pair of lanterns and a string of illuminated porch globes.
  level=1;
  for(let i=0;i<8;i++){
    const x=lawnX+.8+(i%2)*.38,z=130.4+i*1.06;
    plant(x,ground(x,z),z,.71+random()*.22,['#e03c6e','#ffc54b','#ef7849'][i%3]);
  }
  for(const z of [127.1,129.6]){
    const x=front-2.25;
    box(charcoal,x,hy+1.38,z,.12,2.7,.12);
    box(charcoal,x,hy+2.42,z,.42,.07,.42);
    box(charcoal,x,hy+2,z,.34,.07,.34);
    light(x,hy+2.24,z,.21);
    part(pole,tile,x-.86,hy+.36,z,.4,.6,.4);
    plant(x-.86,hy+.69,z,.52,'#f9cc41');
  }
  let previous;
  for(let i=0;i<=16;i++){
    const z=129.6+i*.41, y=hy+2.8-.45*Math.sin(i*Math.PI/16);
    const current=new T.Vector3(front-.8,y,z);
    if(previous)beam(previous,current,.029,charcoal);
    light(current.x,y-.06,z,.082);
    previous=current;
  }

  // $1,000. Scalloped white pickets and capped masonry pillars.
  level=2;
  for(const [from,to] of [[119,122],[129.7,132.7],[132.7,135.7],[135.7,138.7]]){
    for(const z of [from,to]){
      if(z===from && (from===132.7||from===135.7))continue;
      const y=ground(lawnX,z);
      box('#b16a4b',lawnX,y+.64,z,.43,1.41,.43);
      for(let i=0;i<11;i++) box('#c48a64',lawnX,y+.1+i*.113,z,.44,.018,.44);
      box(cream,lawnX,y+1.35,z,.54,.11,.54);
    }
    for(let i=0;i<12;i++){
      const t=(i+.5)/12,z=from+.18+t*2.64;
      const h=1.15-.32*Math.sin(t*Math.PI), y=ground(lawnX,z);
      box(cream,lawnX,y+h*.5,z,.072,h,.152);
      part(cone,cream,lawnX,y+h+.064,z,.084,.14,.084);
    }
    for(const y of [.22,.68])box(cream,lawnX+.065,ground(lawnX,from+1.5)+y,from+1.5,.082,.102,3);
  }
  for(let i=0;i<7;i++)paver(lawnX+2.5+i*.96,134.35,.96,7.9,'#69905b',.085);

  // $1,500. Tiled roof, painted shutters, cedar pergola and a sea-green door.
  level=3;
  for(const side of [-1,1]){
    const z=130+side*3.69;
    box(tile,hx,hy+4.18,z,10.84,.23,7.67,side*.19);
    for(let i=0;i<9;i++)
      box('#d77a57',hx,hy+4.98-i*.154,130+side*(.32+i*.82),10.91,.102,.13,side*.19);
    box(cream,front-.55,hy+4.17,z,.22,.34,7.7,side*.19);
  }
  for(let i=0;i<14;i++)box(cream,front,hy+3.58+i*.097,130,.19,.103,14.37-i*1.02);
  box(sage,front-.07,hy+1.24,128.35,.091,2.14,.99);
  box('#eed6a2',front-.14,hy+1.19,127.99,.13,.085,.09);
  for(const [z,width] of [[134.25,2.15],[131.2,1.85]]){
    for(const side of [-1,1]){
      const zz=z+side*(width/2+.247);
      box(sage,front-.19,hy+1.65,zz,.12,1.65,.36);
      for(let i=0;i<10;i++)box('#497f71',front-.265,hy+1.03+i*.14,zz,.05,.061,.31);
    }
  }
  for(let i=0;i<12;i++)box('#956444',front-1.37,hy+2.93,126.75+i*.29,3.5,.146,.115);
  box(cream,front-2.25,hy+2.74,128.34,.19,.34,3.58);

  // $2,000. Recessed timber garage panels, lights and new driveway paving.
  level=4;
  const garage=hx-7.18;
  for(let i=0;i<14;i++)
    box(i%3?'#995f3f':'#aa7451',garage,hy+.14+i*.157,124.55,.092,.148,3.18);
  for(let i=0;i<4;i++)box(charcoal,garage-.07,hy+1.92,123.4+i*.76,.05,.28,.63);
  box(sage,garage,hy+2.53,124.55,.51,.26,4.32);
  for(const z of [122.75,126.35]){
    box(charcoal,garage,hy+2.06,z,.15,.48,.28);light(garage-.14,hy+2.07,z,.17);
  }
  for(let i=0;i<10;i++)for(let j=0;j<4;j++)
    paver(garage-.52-i*.966,122.93+j*1.08,.94,1.05,(i+j)%3?'#c6bfb2':'#ccc5b5',.172);

  // $2,500. A furnished courtyard, sunshade and warm light through the panes.
  level=5;
  const patioX=front-5.6,patioZ=134;
  const base=ground(patioX,patioZ);
  for(let i=0;i<12;i++)box('#9e6948',patioX-1.65+i*.3,base+.11,patioZ,.285,.15,5.4);
  part(pole,charcoal,patioX,base+1.6,patioZ,.05,3,.05);
  part(cone,'#d6714a',patioX,base+3.17,patioZ,2.34,1,2.34);
  part(pole,cream,patioX,base+2.66,patioZ,2.34,.12,2.34);
  part(pole,cream,patioX,base+.88,patioZ,.56,.11,.56);
  for(const side of [-1,1]){
    const z=patioZ+side*1.47;
    box(sage,patioX,base+.42,z,1.37,.45,.9);
    box(cream,patioX,base+.72,z,1.31,.19,.86);
    box(sage,patioX,base+.99,z+side*.41,1.38,.72,.19);
    for(let dx of [-.43,.43])box(gold,patioX+dx,base+1,z+side*.17,.36,.39,.19);
  }
  glow=true;
  for(const [z,w] of [[134.25,2.15],[131.2,1.85]]) for(let side of [-1,1])
    box('#ffd497',front-.164,hy+1.61,z+side*w*.25,.024,1.19,w*.45);
  glow=false;

  for(const batch of batches.values()){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(batch.positions,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(batch.colors,3));
    geometry.computeVertexNormals();
    const mesh=new T.Mesh(geometry,batch.glow?bulbs:surface);
    mesh.name='Golden Road '+batch.level+(batch.glow?' lights':'');
    mesh.castShadow=mesh.receiveShadow=!batch.glow;
    scene.add(mesh);
    levels.push({mesh,minimum:batch.level*500});
  }
  for(const shape of shapes)shape.dispose();
  batches.clear();
  function update(fund,dusk){
    for(const {mesh,minimum} of levels)mesh.visible=fund>=minimum;
    bulbs.color.setScalar(dusk?1:.75);
  }
  update(0,false);
  return {update};
}
