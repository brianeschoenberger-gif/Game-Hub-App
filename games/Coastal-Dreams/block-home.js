// Original bungalow details. Offsets are relative to the same foundation as
// architecture.home, with the driveway to the north and the street to the west.
export function buildBlockHome({ T, scene, center, heightAt, leafMap, plaster, roofMat, glass }) {
  const home = new T.Group();
  home.name = 'Golden Road bungalow';
  const hx = center(130) + 23.4, hy = heightAt(hx, 130);
  home.position.set(hx, hy, 130);
  scene.add(home);
  const grade = (x,z) => heightAt(hx + x, 130 + z) - hy;
  let seed = 1171;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const choose = a => a[Math.floor(rand()*a.length)];
  const chalk = '#eee7d7', sea = '#426563', dark = '#353c3c', cedar = '#925e40';
  const timber = ['#855c46','#9b7253','#86583d','#a37a56','#996948'];
  const paint = new T.MeshStandardMaterial({vertexColors:true,roughness:.83});
  const stucco = plaster.clone();
  stucco.map = null;
  stucco.vertexColors = true;
  const tile = roofMat.clone();
  tile.vertexColors = true;
  const batches = new Map();
  const replaceable = [];
  const cube = new T.BoxGeometry(), branch = new T.CylinderGeometry(.6,1,1,8);
  const matrix = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion();
  const rgb = new T.Color(), up = new T.Vector3(0,1,0);
  // One draw per material and renovation stage. Store a small amount of
  // ambient occlusion under boards and sills, even outside the shadow map.
  function part(shape,color,x,y,z,w,h,d,rotation=0,material=paint,until=0) {
    const key = material.id + '/' + until;
    if (!batches.has(key)) batches.set(key,{material,until,pos:[],col:[],uv:[]});
    const {pos,col,uv} = batches.get(key);
    const spin = rotation.isQuaternion ? rotation : q.setFromAxisAngle(p.set(1,0,0),rotation);
    matrix.compose(new T.Vector3(x,y,z),spin,new T.Vector3(w,h,d));
    rgb.set(color);
    const a = shape.attributes, index = shape.index;
    for(let i = 0; i < index.count; i++){
      const k = index.getX(i);
      p.fromBufferAttribute(a.position,k).applyMatrix4(matrix);
      pos.push(p.x,p.y,p.z);
      const gain = .94 + .12*a.position.getY(k);
      col.push(rgb.r*gain,rgb.g*gain,rgb.b*gain);
      if (material===stucco) uv.push(p.z/3,p.y/3);
      else uv.push(a.uv.getX(k),a.uv.getY(k));
    }
  }
  const box = (...args) => part(cube,...args);
  const face = (color,x,y,z,h,d) => box(color,x,y,z,.055,h,d,0,stucco);
  function limb(a,b,r) {
    const dir = b.clone().sub(a), mid = a.clone().lerp(b,.5);
    const length = dir.length();
    part(branch,choose(timber),mid.x,mid.y,mid.z,r,length,r,q.setFromUnitVectors(up,dir.normalize()));
  }

  // Limewashed render, recessed entrance and deep, shaded front windows.
  const wall = '#e0d6bd';
  face(wall,-5.028,2.68,1.65,.79,10.35);
  face(wall,-5.028,.47,3.75,.935,6.16);
  for (const [z,width] of [[-2.85,1.31],[-.51,1.21],[2.665,1.05],[6.075,1.495]])
    face(wall,-5.028,1.605,z,1.36,width);
  face(wall,-5.028,.47,-.23,.94,1.7);
  face(wall,-5.028,.47,-2.85,.94,1.31);
  box('#877660',-5.07,.192,3.58,.065,.13,5.95);
  for (const [z,w] of [[1.2,1.85],[4.25,2.15]]) {
    box(chalk,-5.14,.89,z,.28,.088,w+.27);
    box('#837664',-5.077,.814,z,.09,.056,w+.12);
    box(chalk,-5.12,2.334,z,.174,.096,w+.21);
    for(const side of [-1,1]) box(chalk,-5.101,1.61,z+side*(w*.5+.022),.135,1.375,.074);
    for(let i=0;i<(z>2?4:7);i++) box('#c6b696',-5.066,2.206-i*.066,z,.026,.048,w-.1,.0,paint,2500);
  }
  // The replacement door and shutters sit in front of the original trim.
  for (const z of [-2.204,-1.095]) box(chalk,-5.125,1.26,z,.142,2.1,.088);
  box(chalk,-5.121,2.32,-1.65,.155,.11,1.25);
  for(let i=0;i<5;i++) box(choose(timber),-4.99,1.25,-2.026+i*.188,.04,1.89,.182,0,paint,1500);
  box('#23373c',-5.023,1.83,-1.65,.044,.46,.72,0,paint,1500);
  for(const z of [-1.8,-1.5]) box(cedar,-5.05,1.83,z,.036,.47,.029,0,paint,1500);
  box('#b39462',-5.07,1.22,-1.99,.09,.16,.054,0,paint,1500);
  box('#9b7a58',-5.59,.379,-1.65,.73,.028,1.13);

  // Second, recessed side entry and slatted connecting gate.
  for(let i=0;i<15;i++) box(choose(timber),-3.87,.893,6.92+i*.208,.12,1.92,.201);
  box('#664330',-3.87,1.88,8.37,.18,.085,3.23);
  for(const z of [6.1,7.22]) box(chalk,-4.96,1.2,z,.21,2.45,.135);
  box(chalk,-4.96,2.408,6.66,.21,.132,1.33);
  box(sea,-4.944,1.246,6.66,.22,2.27,1.01);
  box('#32494a',-5.08,1.795,6.66,.06,.67,.81);
  for (const z of [6.53,6.79]) box(sea,-5.12,1.8,z,.035,.69,.036);
  box('#c1a570',-5.13,1.07,6.99,.13,.07,.09);
  box('#c6b798',-5.69,.095,6.66,1.62,.22,1.38);
  box('#9c947c',-5.68,2.59,6.69,1.94,.112,1.54);
  box(chalk,-6.63,2.59,6.69,.1,.165,1.59);
  for(const z of [6.028,7.31]) box('#d1c1a4',-6.354,1.352,z,.101,2.41,.101);
  for(let i=0;i<8;i++){
    const x=-6.99-.94*i;
    box('#ae9f8b',x,grade(x,6.68)-.067,6.68,.885,.21,1.09);
  }

  // Low-pitched weathered roof and vented gable give way to the tiled upgrade.
  const starter = (...args) => box(...args,0,paint,1500);
  for(const side of [-1,1]){
    const a = side*.176;
    box('#8e7b66',0,4.263,side*3.803,11.24,.137,7.77,a,tile,1500);
    box('#705b47',-5.53,4.182,side*3.803,.198,.239,7.75,a,paint,1500);
    box(chalk,-5.644,4.171,side*3.803,.069,.151,7.8,a,paint,1500);
    starter('#c9bfae',0,3.56,side*7.65,11.29,.176,.145);
  }
  starter('#755947',0,4.962,0,11.3,.146,.27);
  for(let i=0;i<12;i++){
    starter(i%2?'#b4b4a1':'#bcbaa6',-5.065,3.55+i*.11,0,.19,.126,14.66-i*1.23);
  }
  starter('#393a34',-5.177,4.06,0,.11,.531,1.55);
  for(let i=0;i<6;i++) starter(chalk,-5.266,3.835+i*.089,0,.099,.039,1.63);
  box(chalk,-5.299,3.296,-.065,.205,.24,14.26);
  box('#726953',-5.293,3.123,-.065,.172,.099,14.28);
  // Gutter, downpipe and chimney cap.
  box('#6f695f',1.8,4.36,3.5,.49,1.386,.57);
  box('#393735',1.8,5.114,3.5,.47,.2,.48);
  box('#857a6f',1.8,5.256,3.5,.706,.107,.746);
  box('#bdb5a6',-5.115,1.5,5.9,.101,3.18,.095);
  for(const y of [.47,2.42]) box('#807a70',-5.12,y,5.9,.12,.045,.14);

  // Painted, recessed carriage panels and clerestory lights. The timber
  // garage replaces these at the fourth contribution.
  const garage = (...args) => box(...args,0,paint,2000);
  for(const z of [-7.28,-3.625]) face(wall,-7.052,1.37,z,2.737,.414);
  face(wall,-7.052,2.523,-5.45,.448,3.4);
  box(chalk,-7.25,2.9,-5.45,.25,.236,4.58);
  box('#6e6355',-7.224,2.739,-5.45,.21,.086,4.55);
  for(const side of [-1,1]) box(chalk,-7.138,1.23,-5.45+side*1.656,.185,2.44,.126);
  for(let i=0;i<4;i++){
    const z=-6.625+i*.783;
    garage('#dfd7c6',-7.179,1.984,z,.049,.41,.753);
    box('#749097',-7.209,1.983,z,.039,.313,.661,0,glass,2000);
    garage('#eee2cc',-7.232,1.976,z,.041,.325,.025);
    for(let j=0;j<3;j++){
      garage('#c1bba9',-7.167,.398+j*.49,z,.054,.478,.77);
      garage('#dad6c7',-7.201,.395+j*.49,z,.045,.382,.674);
    }
  }

  // A pair of rounded longboards in a weathered side-yard rack.
  for(let i=0;i<16;i++) box(choose(timber),-5.127,.959,-7.392-i*.185,.092,2.13,.177);
  box('#795338',-5.13,2.05,-8.74,.16,.079,3.1);
  const board = new T.SphereGeometry(1,16,24);
  for (const [z,h,body,stripe,angle] of [[-8.26,2.79,'#e6dcbc','#bd6338',.14],[-9.12,2.32,'#609497','#fdf2da',-.08]]){
    part(board,body,-5.448,h/2,z,.103,h/2,.323,angle);
    part(board,stripe,-5.453,h/2,z,.111,h*.487,.039,angle);
  }
  for (const z of [-7.77,-9.56]) box('#664836',-5.728,.6,z,.11,1.42,.126);
  box('#966d48',-5.732,.94,-8.64,.113,.104,2.02);

  // Irregular evergreen canopies, clipped privet, and a sheltered window box.
  const leaves = [];
  function shrub(x,y,z,w,h,d,count){
    for(let i=0;i<count;i++) {
      const a=rand()*Math.PI*2, elevation=2*rand()-1, r=Math.cbrt(rand());
      const radius=r*Math.sqrt(1-elevation*elevation), size=.62+rand()*.62;
      const spread=Math.min(1.45,Math.max(.58,w*1.65));
      matrix.compose(new T.Vector3(x+w*radius*Math.cos(a),y+h*r*elevation,z+d*radius*Math.sin(a)),
        q.setFromEuler(new T.Euler(rand()*Math.PI,rand()*Math.PI,rand()*Math.PI)),
        p.setScalar(size*spread));
      leaves.push(matrix.clone());
    }
  }
  for(const z of [-11.64,11.68])
    for(let i=0;i<16;i++) {
      const x=-11.5+i*1.27;
      shrub(x,grade(x,z)+1.22,z,.91,1.04,.89,19);
    }
  for (const [x,z,h] of [[-10,9.28,4.38],[-13.22,-9.96,2.94]]){
    const y=grade(x,z), fork=new T.Vector3(x+.26,y+h*.41,z+.1);
    limb(new T.Vector3(x,y-.215,z),fork,.168);
    for(let i=0;i<7;i++){
      const a=i*2.4, reach=.76+rand()*.85;
      const tip=new T.Vector3(x+reach*Math.cos(a),y+h*(.68+.38*rand()),z+reach*Math.sin(a));
      limb(fork,tip,.068);
      shrub(tip.x,tip.y,tip.z,1.05,1.07,1.12,48);
    }
  }
  for(let i=0;i<9;i++)shrub(-5.82,.626,1.46+i*.485,.28,.23,.35,12);
  for(const [x,z] of [[-7.7,-9.93],[-9.24,-8.5],[-11.38,9.86],[-13.54,8.39],[-5.66,8.35],[-7.21,8.6]])
    shrub(x,grade(x,z)+.468,z,.84,.593,.75,48);
  const foliage = new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshStandardMaterial({
    map:leafMap,alphaTest:.47,side:T.DoubleSide,roughness:1
  }),leaves.length);
  leaves.forEach((m,i)=>{
    foliage.setMatrixAt(i,m);
    foliage.setColorAt(i,rgb.set(choose(['#f4f2d8','#d7ded7','#cbd09c','#a7b9a5'])));
  });
  foliage.castShadow=foliage.receiveShadow=true;
  home.add(foliage);
  for(const {pos,col,uv,material,until} of batches.values()){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(col,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.computeVertexNormals();
    const mesh=new T.Mesh(geometry,material);
    mesh.castShadow=mesh.receiveShadow=true;
    home.add(mesh);
    if(until)replaceable.push({mesh,until});
  }
  for(const shape of [cube,branch,board]) shape.dispose();
  return {update(fund){for(const {mesh,until} of replaceable) mesh.visible=fund<until;}};
}
