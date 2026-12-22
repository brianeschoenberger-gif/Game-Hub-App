// Original plantings for the residential stretch. All coordinates are in metres
// after grading. Keep each tree's branching irregular, yet stable across loads.
export function buildBlockGardens({ T, scene, center, heightAt, lots, leafMap, obstacles }) {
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

  // One draw each for bark, palm fans, broad leaves, agaves and grasses.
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
  const pose = new T.Object3D(), wood = triangles();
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
  function limb(a,b,r1,r2,color,sides=6) {
    const rotation = new T.Quaternion().setFromUnitVectors(up,b.clone().sub(a).normalize());
    let p,q;
    for (let k=0;k<=sides;k++) {
      const dir = polar(turn*k/sides,1).applyQuaternion(rotation);
      const next = a.clone().addScaledVector(dir,r1), end = b.clone().addScaledVector(dir,r2);
      if (k) {
        const shade = tint(color,range(.82,1.1));
        wood.face(p,next,q,shade);
        wood.face(q,next,end,shade);
      }
      p=next; q=end;
    }
  }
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
    const bark = isGum ? '#a59880' : '#655545', leaf = isGum ? '#bfdfed' : '#e4efd0';
    const flare=a.clone().lerp(b,.16);
    limb(a,flare,r*1.63,r*1.18,tint(bark,.77),10);
    limb(flare,b,r*1.19,r,bark,10);
    limb(b,c,r*1.04,r*.78,bark,9);
    for (let k=0;k<7;k++) {
      const az=angle+golden*k, base=k<2?b:c, t=k/6;
      const reach = (isGum ? .23 : .34)*h*(1-t*.69);
      const elbow = base.clone().add(polar(az,.53*reach,h*(.14+.078*t)));
      limb(base,elbow,r*.56,r*.31,bark);
      for (const fork of [-1,1]) {
        const forkAngle=az+fork*range(.32,1.1);
        const tip=elbow.clone().add(polar(forkAngle,.66*reach,h*range(.075,.14)+t*.085*h));
        const size=h*(isGum ? .143 : .192)*range(.86,1.17);
        limb(elbow,tip,r*.32,.019,bark);
        foliage(tip,size,size*(isGum?1.23:.8),17,leaf);
      }
    }
  }

  // Washingtonia fronds fan out from a narrow stalk. A creased centre and
  // independently drooping, split tips keep the crown readable in silhouette.
  function fan() {
    const leaf = triangles();
    const stalk = new T.Color('#baa96c'), base = new T.Color('#aabb91');
    const hub = V(0,.14,.88);
    leaf.face(V(-.053,0,0),V(.053,0,0),hub,stalk);
    leaf.face(V(0,-.042,0),V(0,.042,0),hub,stalk);
    for (let i=0;i<18;i++) {
      const angle = (i/18-.5)*2.6, next = angle+2.6/18;
      const ray = (a,r,y) => hub.clone().add(polar(a,r,y));
      const left = ray(angle,.68,-.06), right=ray(next,.68,-.06);
      const rib = ray((angle+next)/2,.87,.042);
      const end = ray((angle+next)/2,range(.84,1.26),-range(.26,.74));
      const shade = tint('#e1e6be',range(.82,1.18));
      const tip = tint('#fff5bf',range(.83,1.11));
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
    let start=a;
    for(let i=1; i<=26; i++) {
      const t=i/26, end=spine(t), r=radius(t);
      limb(start,end,radius(t-1/26),r, i>23?'#685139':'#94806a',9);
      const ring=end.clone(); ring.y+=.044;
      limb(end,ring,r+.015,r,'#75614d',9);
      start=end;
    }
    const top=spine(1);
    for(let i=0;i<36;i++) {
      const t=i/35, angle=i*golden, dry=i<8;
      const root=top.clone().add(polar(angle,.16, t*.55-.38));
      const length = dry ? range(.59,.85) : range(.88,1.24);
      const tone = dry ? '#a17a4c' : i<14 ? '#677939' : '#719445';
      place(fans,root,angle,1.62-2.9*t+range(-.16,.16),range(-.46,.46),
        length,length,length,tint(tone,range(.68,1.24)));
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
  if (fans.length) plant(fans,'Fan palm crowns',fan());
  if (agaves.length) plant(agaves,'Blue agave',rosette());
  if (grasses.length) plant(grasses,'Bunchgrass',tuft());
  if (sprays.length) plant(sprays,'Leaf sprays',new T.PlaneGeometry(1,1),leaves);
  if (fans.length || sprays.length) add(new T.Mesh(wood.geometry(),solid),'Trunks and branches');
  if (garden.children.length) scene.add(garden);
}
