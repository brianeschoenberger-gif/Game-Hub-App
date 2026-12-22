// Original plantings for the residential stretch. All coordinates are in metres
// after grading. Keep each tree's branching irregular, yet stable across loads.
export function buildBlockGardens({ T, scene, center, heightAt, lots, leafMap, obstacles, grass }) {
  const V = (x,y,z) => new T.Vector3(x,y,z);
  const up = V(0,1,0), turn = 2*Math.PI, golden = Math.PI*(3-Math.sqrt(5));
  const polar = (a,r,y=0) => V(Math.sin(a)*r,y,Math.cos(a)*r);
  const ground = (x,z) => V(x,heightAt(x,z)-.06,z);
  let seed = 846;
  const random = () => (seed = Math.imul(1664525,seed)+1013904223 >>> 0) / 4294967296;
  const range = (lo,hi) => lo+(hi-lo)*random();
  const tint = (color,gain) => new T.Color(color).multiplyScalar(gain);
  const garden = new T.Group();
  garden.name = 'Golden Road gardens';
  const solid = new T.MeshStandardMaterial({vertexColors:true, roughness:.92, side:T.DoubleSide});
  const leaves = new T.MeshStandardMaterial({
    map:leafMap, alphaTest:.4, side:T.DoubleSide, roughness:.87,
    emissive:'#162115', emissiveIntensity:.54
  });

  // One draw per plant material across the whole block.
  function triangles() {
    const points = [], colors = [];
    return {
      face(a,b,c,ca,cb=ca,cc=cb) {
        points.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
        colors.push(ca.r,ca.g,ca.b,cb.r,cb.g,cb.b,cc.r,cc.g,cc.b);
      },
      geometry() {
        const mesh = new T.BufferGeometry();
        mesh.setAttribute('position',new T.Float32BufferAttribute(points,3));
        mesh.setAttribute('color',new T.Float32BufferAttribute(colors,3));
        mesh.computeVertexNormals();
        return mesh;
      }
    };
  }
  function add(mesh, name) {
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    garden.add(mesh);
  }
  const pose = new T.Object3D(), loader = new T.TextureLoader();
  const sprays = [], fans = [], agaves = [], grasses = [];
  function place(list,origin,azimuth,pitch,roll,sx,sy,sz,color) {
    pose.position.copy(origin);
    pose.rotation.set(pitch,azimuth,roll,'YXZ');
    pose.scale.set(sx,sy,sz);
    pose.updateMatrix();
    list.push([pose.matrix.clone(),color]);
  }
  function plant(list,name,geometry,material=solid) {
    if (!list.length) return;
    const mesh = new T.InstancedMesh(geometry,material,list.length);
    list.forEach(([matrix,color],i) => {
      mesh.setMatrixAt(i,matrix);
      mesh.setColorAt(i,color);
    });
    add(mesh,name);
  }
  // Sweep a lobed cross section along each bough. Share vertices between
  // rings and wrap the scan once around the stem, with no lighting seam.
  function barkBatch(scan, aspect) {
    const positions=[], normals=[], uv=[], colors=[], indices=[];
    function stem(path,sides,color) {
      const origin=path[0][0], phase=origin.x*.87+origin.z*1.7;
      const scale=1 / (aspect * Math.max(.56,turn*path[1][1]));
      let v=phase%1;
      for(let j=0;j<path.length;j++) {
        const [p,r,gain=1]=path[j];
        const [a,ra]=path[Math.max(0,j-1)], [b,rb]=path[Math.min(path.length-1,j+1)];
        const axis=b.clone().sub(a), taper=(ra-rb)/axis.length();
        const align=new T.Quaternion().setFromUnitVectors(up,axis.normalize());
        if(j) v+=p.distanceTo(path[j-1][0])*scale;
        for(let k=0;k<=sides;k++) {
          const u=k/sides, angle=turn*u;
          const fold=Math.sin(3*angle+phase+.27*j)+.58*Math.sin(5*angle-phase+.15*j);
          const dir=polar(angle,1).applyQuaternion(align);
          const xyz=p.clone().addScaledVector(dir,r*(1+fold*.055));
          const normal=dir.addScaledVector(axis,taper).normalize();
          const shade=tint(color,gain*(1+.08*fold));
          const i=positions.length/3;
          positions.push(xyz.x,xyz.y,xyz.z);
          normals.push(normal.x,normal.y,normal.z);
          colors.push(shade.r,shade.g,shade.b);
          uv.push(u,v);
          if(j && k) {
            const prev=i-sides-1;
            indices.push(prev-1,prev,i-1,i-1,prev,i);
          }
        }
      }
    }
    function finish() {
      if(!indices.length)return;
      const geo=new T.BufferGeometry();
      geo.setIndex(indices);
      for(const [name,data] of [['position',positions],['normal',normals],['uv',uv],['color',colors]])
        geo.setAttribute(name,new T.Float32BufferAttribute(data,name==='uv'?2:3));
      const map=loader.load('./assets/'+scan+'_diff.jpg');
      map.colorSpace=T.SRGBColorSpace;
      map.wrapS=map.wrapT=T.RepeatWrapping;
      map.anisotropy=4;
      const material=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.96});
      add(new T.Mesh(geo,material),scan);
    }
    return {stem,finish};
  }
  const wood=barkBatch('bark_brown_01',1), palms=barkBatch('palm_tree_bark',2);
  function trunk(x,z,r,h) {
    obstacles?.push({minX:x-r,maxX:x+r,minZ:z-r,maxZ:z+r,height:h});
  }
  // Loose elliptical branch tips. Angle the stems away from the tree's centre
  // and darken the shaded interior, leaving the sky visible between boughs.
  function foliage(origin,radius,height,n,tone) {
    for (let k=0;k<n;k++) {
      const az = k*golden + range(-.45,.45), v = range(-.64,.81);
      const r = Math.sqrt(1-v*v)*range(.18,.78);
      const p = origin.clone().add(polar(az,radius*r,height*v*.85));
      const size = radius*range(.87,1.26);
      const shade = tint(tone,.95+v*.3+r*.29+random()*.33);
      const pitch = range(-.45,.85)+v*.31;
      place(sprays,p,az+range(-.7,.7),pitch,range(-1.12,1.12),size,size*range(.89,1.31),1,shade);
    }
  }
  function tree(x,z,h,isGum) {
    const a = ground(x,z), angle = turn*random(), r = h*(isGum ? .026 : .044);
    trunk(x,z,r*1.23,h*.46);
    const b = a.clone().add(polar(angle,.052*h,.3*h));
    const c = b.clone().add(polar(angle+1.9,.063*h,.16*h));
    const bark = isGum ? '#f1f7ff' : '#c6d1de', leaf = isGum ? '#bfdfed' : '#e4efd0';
    const flare=a.clone().lerp(b,.16), bend=a.clone().lerp(b,.53).add(polar(angle+1.1,.48*r));
    wood.stem([[a.clone().add(V(0,-.17,0)),1.9*r,.38],[flare,1.18*r,.78],
      [bend,r],[b,1.06*r],[c,.72*r],[c.clone().add(V(0,r,0)),.08*r]],13,bark);
    // Buttress roots disappear into the actual graded yard.
    for(let i=0;i<5;i++){
      const az=angle+i*turn/5, toe=a.clone().add(polar(az,(2.4+.6*Math.sin(az*4))*r));
      toe.y=heightAt(toe.x,toe.z)-.17;
      wood.stem([[toe,.14*r,.38],[toe.clone().lerp(flare,.54),.39*r,.64],
        [flare,.45*r,.8]],6,bark);
    }
    for (let k=0;k<7;k++) {
      const az=angle+golden*k, base=k<2?b:c, t=k/6;
      const reach = (isGum ? .23 : .34)*h*(1-t*.69);
      const elbow = base.clone().add(polar(az,.53*reach,h*(.14+.078*t)));
      const crook=base.clone().lerp(elbow,.54).add(polar(az+.85,.58*r,-r*.42));
      wood.stem([[base,r*.58,.73],[crook,r*.44],[elbow,r*.32]],7,bark);
      for (const fork of [-1,1]) {
        const forkAngle=az+fork*range(.32,1.1);
        const tip=elbow.clone().add(polar(forkAngle,.66*reach,h*range(.075,.14)+t*.085*h));
        const size=h*(isGum ? .143 : .192)*range(.86,1.17);
        wood.stem([[elbow,r*.32],[tip,.019]],5,bark);
        foliage(tip,size,size*(isGum?1.23:.8),17,leaf);
      }
    }
  }

  // Washingtonia fronds fan out from a narrow stalk. A creased centre and
  // independently drooping, split tips keep the crown readable in silhouette.
  function fan() {
    const leaf = triangles();
    const stalk = new T.Color('#c9b782'), base = new T.Color('#849579');
    const hub = V(0,.14,.88);
    leaf.face(V(-.053,0,0),V(.053,0,0),hub,stalk);
    leaf.face(V(0,-.042,0),V(0,.042,0),hub,stalk);
    for (let i=0;i<18;i++) {
      const angle = (i/18-.5)*2.6, next = angle+2.6/18;
      const ray = (a,r,y) => hub.clone().add(polar(a,r,y));
      const left = ray(angle,.68,-.06), right=ray(next,.68,-.06);
      const rib = ray((angle+next)/2,.87,.042);
      const end = ray((angle+next)/2,range(.84,1.26),-range(.26,.74));
      const shade = tint('#d2decb',range(.72,1.1));
      const tip = tint(i%5?'#e0e2ca':'#efce94',range(.79,1.08));
      leaf.face(hub,left,rib,base,shade,shade);
      leaf.face(hub,rib,right,base,shade,shade);
      leaf.face(left,end,rib,shade,tip,shade);
      leaf.face(rib,end,right,shade,tip,shade);
    }
    return leaf.geometry();
  }
  function palm(x,z,h) {
    const a=ground(x,z), bend=range(0,turn);
    trunk(x,z,.27,h);
    const spine=t=>a.clone().add(polar(bend,h*.056*Math.sin(t*1.97),h*t));
    const radius=t=>.172+.154*Math.exp(-t*15)+.087*Math.pow(t,9);
    const path=[[spine(-.012),radius(0)*1.16,.53]];
    for(let i=0; i<=24; i++) {
      const t=i/24;
      path.push([spine(t),radius(t),i>21?.59:i===0?.68:1]);
    }
    palms.stem(path,11,'#edf1f8');
    const top=spine(1);
    for(let i=0;i<36;i++) {
      const t=i/35, angle=i*golden+bend, dry=i<10;
      const root=top.clone().add(polar(angle,.16, t*.55-.38));
      const length = dry ? range(.5,.88) : range(.84,1.19);
      const tone = dry ? '#9c794e' : i<17 ? '#596139' : i<30 ? '#506744' : '#728553';
      const pitch = dry ? 1.68-.9*t : 1.51-2.95*t;
      place(fans,root,angle,pitch+range(-.23,.23),range(-.5,.5),
        length*.87,length,length,tint(tone,range(.67,1.18)));
    }
  }

  // Broad waxy leaves with a folded cross-section, from short upright spears
  // in the centre of the rosette to long arcing leaves along its perimeter.
  function rosette() {
    const leaf=triangles();
    for(let i=0;i<21;i++) {
      const a=i*golden, t=i/21, reach=.12+.82*t, h=1.24-.95*t;
      const base=polar(a,.018), mid=polar(a,reach*.45,h*.62+.15);
      const tip=polar(a,reach,h), w=.07+.086*t;
      const edge=polar(a+Math.PI/2,w);
      const left=mid.clone().sub(edge), right=mid.clone().add(edge);
      mid.y-=.061;
      const low=tint('#819476',range(.77,1.17)), light=tint('#fcfff9',range(.81,1.19));
      leaf.face(base,left,mid,low,light,low);
      leaf.face(base,mid,right,low,low,light);
      leaf.face(left,tip,mid,light,light,low);
      leaf.face(mid,tip,right,low,light,light);
    }
    return leaf.geometry();
  }
  function tuft() {
    const grass=triangles();
    for(let i=0;i<36;i++) {
      const a=i*golden, r=random(), h=range(.7,1.34);
      const base=polar(a,r*.18), knee=polar(a,r*.46,.57*h);
      const tip=polar(a,r,h*(1-r*r*.65));
      const width=polar(a+Math.PI/2,.033);
      const dark=new T.Color('#696049'), color=tint('#fffcdf',range(.6,1.22));
      const left=knee.clone().sub(width), right=knee.clone().add(width);
      grass.face(base,left,right,dark,color,color);
      grass.face(left,tip,right,color);
    }
    return grass.geometry();
  }

  for(const {x,z,width,depth,side,garageZ,style,player} of lots) {
    if (player) continue;
    // A change to one lot should never re-seed the rest of the block.
    seed = Math.round(z*100+side*113+style*349);
    const front=side*(x-center(z))-depth/2;
    const direction = garageZ < z ? 1 : -1;
    const at = (d,pz) => center(pz)+side*d;
    const back = x+side*(depth/2+4);
    if(style===1 || style===4 || style===7) tree(back,z,range(11,15),true);
    const treeZ=z+direction*(width*.43);
    if(front>10.8 && Math.abs(treeZ-garageZ)>3.3) {
      const treeX=at(Math.min(front-2.3,11.5),treeZ);
      if(style%2===0) palm(treeX,treeZ,range(9,15.5));
      else if(style!==7) tree(treeX,treeZ,range(6,8.5),style===3);
    }
    const dry = style===0 || style===3 || style===5;
    // Plant in drifts, leaving open ground and views through to the front door.
    for(let j=0; j<3; j++) {
      const pz=z+direction*width*(.42-j*.16);
      if(front<9.5 || Math.abs(pz-garageZ)<3.8) continue;
      const d=range(8.6,Math.min(11.1,front-1.1));
      if(!dry && j!==2) {
        const pos=ground(at(d,pz),pz);
        const r=range(.73,1.07);
        pos.y+=r*.72;
        foliage(pos,r,r*.72,27,style===1?'#d2e4e6':'#ecf5be');
      }
      for(let k=0;k<8;k++) {
        const p=pz+range(-1.35,1.35);
        if(Math.abs(p-garageZ)<3.55 || Math.abs(p-z)>width*.5) continue;
        const px=at(Math.max(8.16,d+range(-1,.68)),p);
        const large=dry && k%3===0;
        const r=large?range(.47,.91):range(.22,.6);
        const color=large ? '#72988b' : style%3===0 ? '#c3ae76' : '#8b9753';
        place(large?agaves:grasses,ground(px,p),random()*turn,0,0,r,r,r,tint(color,range(.8,1.22)));
      }
    }
  }
  // Break up the skyline behind the yards and close the gaps between
  // houses with hedges, split canopies and occasional specimen palms.
  seed=719;
  const plantShadows=[];
  function hedge(x,z,length,side,scale) {
    const n=Math.ceil(length/.87);
    for(let i=0;i<n;i++){
      const t=i/n;
      const p=ground(x+t*length*side+range(-.18,.18),z+range(-.27,.27));
      const h=scale*(.78+.22*Math.sin(4*t)+range(-.17,.16));
      p.y+=h*.84;
      foliage(p,1.03,h,19,i%3?'#cfdfaf':'#c6dfca');
      plantShadows.push([p.x,p.z,1.8,1.7]);
    }
  }
  for(const [x,z,n,s,h] of [
    [4,92,14,1,1.36],[6.5,116,13,1,1.06],[5.8,145.3,23,1,1.19],
    [8.6,182,15,1,1.5],[-14,76.4,15,-1,1.4],[-14.2,98.6,20,-1,1.25],
    [-13,120.6,19,-1,1.11],[-13.5,144,19,-1,.93],[-15,163,21,-1,1.28],
    [-16.5,184.8,12,-1,1.16]
  ])hedge(x,z,n,s,h);
  for(const [x,z,h] of [
    [14.6,114.8,8.5],[20.8,145,9.5],[4.85,145.6,6.6],[-15.1,120,8.7],
    [-17,162.4,6.7],[-27.7,76,12.8],[14.8,183.6,11.9],[37,127,12.6],
    [-8,-23,13.1],[16,-26,15.8],[-33,16,14.4]
  ]) {
    tree(x,z,h,h>10);
    plantShadows.push([x,z,h*.38,h*.33]);
  }
  for(const [x,z,h] of [[13.1,145.9,13.8],[11.2,145.4,10.8],[7,95.7,15.5],[-19,96.7,11.7]])
    palm(x,z,h);
  for(const side of [-1,1]){
    for(let i=0;i<10;i++){
      const x=side*range(36,55), z=61+i*15+range(-4,4);
      // Background crowns use fewer leaf cards than the trees at the curb.
      const base=ground(x,z), h=range(4.2,9.4);
      for(let j=0;j<5;j++){
        const p=base.clone().add(polar(j*golden,range(1,4.3),h*range(.31,.86)));
        foliage(p,range(2.9,4.65),h*.57,17,['#c2d6d2','#d5dfb9','#d4dab3'][i%3]);
      }
    }
  }
  // A low border at the bungalow, with an opening for the path and the
  // upper-tier pickets. Keep the sightline to the windows and porch clear.
  for(const [px,pz,scale] of [[3.2,137.7,.68],[4.1,138.8,1.01],[2.8,135.9,.5],
    [3.35,131.1,.56],[3.09,132.4,.77],[5.05,141.6,.96],[2.9,120.7,.8],
    [4.61,119,.94],[6.4,145.1,.83],[-11.7,122,.77],[-12.2,136.9,.62]]) {
    plantShadows.push([px,pz,1.82,1.77]);
    place(agaves,ground(px,pz),randAngle(),0,0,scale,scale,scale,tint('#91a992',range(.81,1.11)));
    for(let j=0;j<11;j++){
      const r=range(.23,.65), a=randAngle();
      const pos=ground(px+Math.cos(a)*.66,pz+Math.sin(a)*.84);
      place(grasses,pos,a,0,0,r,r,r,tint('#b7ad6e',range(.76,1.2)));
    }
  }
  // Taller tree line beyond the ridge. Leave the centreline of Melba
  // unobstructed and break up the view between the low roofs to the west.
  for(const [x,z,h] of [[7,-42,17.4],[-24,-39,14],[-41,143,12.4],[-46,152,10.3],
    [-41,111,14.3],[32,117,12.9],[21,62,13.6]]) tree(x,z,h,true);
  for(const [x,z,h] of [[21,120,15.6],[23.8,119,13.6],[-29,121,17.3]]) palm(x,z,h);
  function randAngle(){return random()*turn}
  tintYards(T,grass,center,lots,plantShadows,random);
  if (fans.length) plant(fans,'Fan palm crowns',fan());
  if (agaves.length) plant(agaves,'Blue agave',rosette());
  if (grasses.length) plant(grasses,'Bunchgrass',tuft());
  if (sprays.length) plant(sprays,'Leaf sprays',new T.PlaneGeometry(1,1),leaves);
  wood.finish();
  palms.finish();
  if (garden.children.length) scene.add(garden);
}

// Retain the scanned ground's roughness and grain. A local color wash
// defines the lawn edges, dusty shoulders and shade beneath shrubs.
function tintYards(T,grass,center,lots,shadows,random) {
  const canvas=document.createElement('canvas');
  canvas.width=768;canvas.height=1536;
  const c=canvas.getContext('2d');
  c.setTransform(8,0,0,8,384,-256);
  c.fillStyle='#808080';
  c.fillRect(-48,32,96,192);
  function stain(x,z,w,h,tone) {
    c.save();
    c.translate(x,z);
    c.scale(w,h);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,tone);g.addColorStop(.42,tone);g.addColorStop(1,tone.slice(0,7)+'00');
    c.fillStyle=g;c.fillRect(-1,-1,2,2);
    c.restore();
  }
  for(const {x,z,side,style,garageZ,depth,width,player} of lots) {
    const front=x-side*depth/2;
    const mid=(front+center(z)+side*6)*.5;
    const mulched=[0,2,3,5].includes(style);
    const grassTone=player?'#22513cff':mulched?'#5d402bff':'#294f4fff';
    stain(mid,z,Math.abs(front-mid)*1.5,width*.69,grassTone);
    for(let i=0;i<38;i++){
      const pz=z+(random()-.5)*width, t=random();
      const px=(center(pz)+side*6.65)*(1-t)+front*t;
      stain(px,pz,1.6+random()*2.8,1.2+random()*2.5,random()<.7?grassTone.slice(0,7)+'aa':'#4757435a');
    }
    stain(x,z,depth*.74,width*.77,'#0c100ddf');
    stain(front,z,1.85,width*.6,'#22170dbe');
    for(let i=-1;i<=1;i+=2)stain(mid,garageZ+i*2.13,Math.abs(front-mid)*1.25,.43,'#312414b0');
  }
  for(const [x,z,w,h] of shadows)stain(x,z,w,h,'#231e1bc7');
  // Deep contact at the base of roadside objects, softer at the canopy.
  for(const z of [60,101,140,184])stain(center(z)-6.66,z,.57,.59,'#150e08df');
  for(const [x,z,w,h] of [[center(141.1)+6.91,141.1,.56,.54],[4.85,145.6,1.61,1.32],
    [-11.63,126.44,.89,.9],[-11.48,125.59,.95,.9],[-15.1,120,1.5,1.5],[6.49,120.04,1.3,1.4]])
    stain(x,z,w,h,'#17100be8');
  for(let i=0;i<130;i++){
    const z=130+random()*14;
    stain(center(z)+6.54+random()*1.6,z,.65+random()*.9,.68+random(),random()<.54?'#412c1caf':'#4d493a78');
  }
  for(let i=0;i<1600;i++){
    const z=56+random()*149,side=random()<.5?-1:1;
    const x=center(z)+side*(5.7+random()**2*1.54);
    stain(x,z,.2+random()*.36,.2+random()*.87,'#6c574869');
  }
  const mask=new T.CanvasTexture(canvas);
  mask.flipY=false;
  mask.anisotropy=4;
  grass.onBeforeCompile = shader=>{
    shader.uniforms.yardMask={value:mask};
    shader.vertexShader='varying vec2 yardUv;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nyardUv = (position.xz-vec2(-48.,32.))/vec2(96.,192.);');
    shader.fragmentShader='varying vec2 yardUv; uniform sampler2D yardMask;\n'+shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec2 edge=min(yardUv,1.-yardUv);
      float blend=smoothstep(0.,.055,min(edge.x,edge.y));
      vec3 wash=texture2D(yardMask,yardUv).rgb;
      diffuseColor.rgb*=mix(vec3(1.),pow(2.*wash,vec3(1.45)),blend);`);
  };
  grass.needsUpdate=true;
}
