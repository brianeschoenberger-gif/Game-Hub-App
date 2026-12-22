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
    map:leafMap, alphaTest:.42, side:T.DoubleSide, roughness:.92,
    vertexColors:true,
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
  const sprays = [], fans = [], agaves = [], grasses = [], rocks = [], plantShadows = [];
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
  // Give each photographed spray a bowed profile, with the underside and
  // centre shaded. From an angle the silhouette curves around the twig.
  function sprayGeometry() {
    const geo=new T.PlaneGeometry(1,1,2,1);
    const points=geo.attributes.position, shades=[];
    for(let i=0;i<points.count;i++) {
      const edge=Math.abs(points.getX(i));
      points.setZ(i,.07-edge*.36);
      const light=.9+points.getY(i)*.25+.14*edge;
      shades.push(light,light,light);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(shades,3));
    geo.computeVertexNormals();
    return geo;
  }
  // Keep leaves close to a branch at the centre. Outer sprays get lighter
  // and smaller, breaking the edge into fine, uneven groups of leaves.
  function foliage(origin,radius,height,n,tone,pendant=false) {
    const phase=range(0,turn);
    for (let k=0;k<n;k++) {
      const az=phase+k*golden+range(-.36,.36), v=range(-.72,.76);
      const r=Math.sqrt(1-v*v)*range(.32,.96);
      const y=height*(v*.74-(pendant?.45*r*r:0));
      const p=origin.clone().add(polar(az,radius*r,y));
      const size=radius*range(.88,1.26)*(1-.32*r);
      const shade=tint(tone,.75+v*.27+r*.58+random()*.26);
      const pitch=pendant?range(-.33,.42):range(-.98,.35)-v*.28;
      const roll=pendant?range(-.48,.48):range(-1.22,1.22);
      place(sprays,p,az+range(-.84,.84),pitch,roll,size*(pendant?.68:1.1),
        size*(pendant?1.46:range(.88,1.16)),size,shade);
    }
  }
  function tree(x,z,h,isGum) {
    const a = ground(x,z), angle = turn*random(), r = h*(isGum ? .026 : .044);
    trunk(x,z,r*1.23,h*.46);
    plantShadows.push([x,z,h*.34,h*.28,'#2e28186a'],[x,z,r*4.5,r*4,'#16110fe0']);
    const b = a.clone().add(polar(angle,.052*h,.3*h));
    const c = b.clone().add(polar(angle+1.9,.063*h,.16*h));
    const bark = isGum ? '#f1f7ff' : '#c6d1de';
    const leaf = isGum ? ['#add0e8','#bde1ee','#cfebeb'][Math.floor(random()*3)] :
      ['#ecf2c0','#dbe6ce','#f8e7af'][Math.floor(random()*3)];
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
    const boughs=isGum?7:6;
    for (let k=0;k<boughs;k++) {
      const az=angle+golden*k+range(-.25,.25), base=k<2?b:c, t=k/(boughs-1);
      const reach = (isGum ? .24 : .38)*h*(1-t*(isGum?.71:.53))*range(.85,1.15);
      const elbow = base.clone().add(polar(az,.53*reach,h*(range(.1,.17)+.078*t)));
      const crook=base.clone().lerp(elbow,.54).add(polar(az+.85,.58*r,-r*.42));
      wood.stem([[base,r*.58,.73],[crook,r*.44],[elbow,r*.32]],7,bark);
      for (const fork of [-1,1]) {
        const forkAngle=az+fork*range(.32,1.1);
        const tip=elbow.clone().add(polar(forkAngle,.6*reach,h*(range(.06,.16)+t*(isGum?.15:.048))));
        const size=h*(isGum ? .154 : .192)*range(.8,1.16);
        const knuckle=elbow.clone().lerp(tip,.62).add(polar(az,.4*r,.51*r));
        wood.stem([[elbow,r*.32],[knuckle,r*.14],[tip,.019]],5,bark);
        foliage(tip,size,size*(isGum?1.34:.73),isGum?14:16,leaf,isGum);
        // A smaller outward-growing twig makes an asymmetric crown and
        // avoids a bare strip between the main fork and the canopy.
        if(fork===1) {
          const spur=knuckle.clone().add(polar(az+1.4,size*.6,size*range(-.39,.27)));
          wood.stem([[knuckle,r*.13],[spur,.014]],4,bark);
          foliage(spur,size*.64,size*.54,7,leaf,isGum);
        }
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
    for (let i=0;i<16;i++) {
      const angle = (i/16-.5)*2.6, next = angle+2.6/16;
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
    plantShadows.push([x,z,1.12,1.18,'#211a13df']);
    const spine=t=>a.clone().add(polar(bend,h*.056*Math.sin(t*1.97),h*t));
    const radius=t=>.172+.154*Math.exp(-t*15)+.087*Math.pow(t,9);
    const path=[[spine(-.012),radius(0)*1.16,.53]];
    for(let i=0; i<=24; i++) {
      const t=i/24;
      path.push([spine(t),radius(t),i>21?.59:i===0?.68:1]);
    }
    palms.stem(path,11,'#edf1f8');
    const top=spine(1);
    for(let i=0;i<33;i++) {
      const t=i/32, angle=i*golden+bend, dry=i<8;
      const root=top.clone().add(polar(angle,.16, t*.55-.38));
      const length = dry ? range(.5,.88) : range(.84,1.19);
      const tone = dry ? '#9c794e' : i<15 ? '#596139' : i<27 ? '#506744' : '#728553';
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
    for(let i=0;i<31;i++) {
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

  // Half-buried stones sit at the downhill toe of some beds. Deform all
  // copies of each vertex together, so the irregular faces stay closed.
  function fieldstone() {
    const geo=new T.IcosahedronGeometry(1,1);
    const p=geo.attributes.position, colors=[];
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
      const r=1+.12*Math.sin(4*x+3*z)+.065*Math.cos(7*y+2*x);
      p.setXYZ(i,r*x,Math.min(.74,y+.14*x-.13*z),r*z);
      const light=.66+.29*y+.06*Math.sin(x*5+z);
      colors.push(light,light,light);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    return geo;
  }
  function outcrop(x,z,scale) {
    const angle=range(0,turn);
    for(let i=0;i<5;i++) {
      const a=angle+i*golden, r=scale/(1+i*.59);
      const p=ground(x+Math.sin(a)*scale*(i?.97:0),z+Math.cos(a)*scale*(i?1.18:0));
      place(rocks,p,a,range(-.18,.18),range(-.21,.21),r,r*range(.49,.82),r*range(.76,1.3),
        tint(i%2?'#b69b83':'#bcae98',range(.79,1.17)));
      plantShadows.push([p.x,p.z,r*1.61,r*1.58,'#261a12d6']);
    }
  }
  function mound(x,z,r,h,tone) {
    const root=ground(x,z);
    // Several low stems carry the leaves down to the soil at the edge.
    for(let j=0;j<3;j++) {
      const az=j*golden+z;
      const tip=root.clone().add(polar(az,r*(j?.47:.14),h*(j?.45:.69)));
      wood.stem([[root,.046,.57],[tip,.013]],4,'#b19b82');
      foliage(tip,r*(j?.54:.68),h*.48,8,tone);
    }
    plantShadows.push([x,z,1.62*r,1.48*r,'#251a10cc']);
  }

  for(const {x,z,width,depth,side,garageZ,style,player} of lots) {
    if (player) continue;
    // A change to one lot should never re-seed the rest of the block.
    seed = Math.round(z*100+side*113+style*349);
    const front=side*(x-center(z))-depth/2;
    const direction = garageZ < z ? 1 : -1;
    const at = (d,pz) => center(pz)+side*d;
    const back = x+side*(depth/2+5.6);
    if(style===1 || style===4 || style===7) tree(back,z,range(11,15),true);
    const treeZ=z+direction*(width*(style===1?.59:.43));
    if(front>10.8 && Math.abs(treeZ-garageZ)>3.3) {
      const treeX=at(Math.min(front-(style===1?3.79:2.3),11.5),treeZ);
      if(style%2===0) palm(treeX,treeZ,range(9,15.5));
      else if(style!==7) tree(treeX,treeZ,range(6,8.5),style===3);
    }
    const dry = style===0 || style===3 || style===5;
    const open = style===0 || style===6;
    const edge=open?7.67:8.05+style*.1;
    const grassColor=['#b4a067','#859957','#a4a258','#af985d',
      '#93ab63','#ac984e','#82975a','#a9a661'][style];
    // Vary the depth of each bed. Leave the central approach to the porch
    // open and keep agaves and shrubs on the house side of the fence.
    for(let j=0; j<(dry?3:2); j++) {
      const pz=z+direction*width*(.4-j*.14);
      if(front<edge+1.75 || Math.abs(pz-garageZ)<4.1) continue;
      const d=range(edge+.6,Math.min(edge+3.5,front-1.25));
      if(!dry) {
        const r=range(.72,1.13);
        const tone=style===1?'#c2dee5':style===6?'#deecbb':'#cedda0';
        mound(at(d,pz),pz,r,r*(open?.76:1.02),tone);
      }
      if(j===0 && (dry||open||style===2))
        outcrop(at(edge,pz),pz-direction*.58,range(.43,.71));
      for(let k=0;k<(dry?7:6);k++) {
        const p=pz+range(-1.35,1.35);
        if(Math.abs(p-garageZ)<3.6 || Math.abs(p-z)>width*.5) continue;
        const px=at(Math.max(edge+.21,d+range(-1.41,.62)),p);
        const large=dry ? k%3===0 : (style===2||style===6)&&k===0;
        const r=large?range(.45,.83):range(.22,.56);
        const color=large ? style===3?'#82a8a1':'#689385' : grassColor;
        place(large?agaves:grasses,ground(px,p),random()*turn,0,0,r,r,r,tint(color,range(.8,1.22)));
        plantShadows.push([px,p,r*1.38,r*1.28,'#36241691']);
      }
    }
  }
  // Break up the skyline behind the yards and close the gaps between
  // houses with hedges, split canopies and occasional specimen palms.
  seed=719;
  function hedge(x,z,length,side,scale) {
    const n=Math.ceil(length/1.19);
    const phase=range(0,turn);
    const tone=['#c7d7a8','#dce2b1','#bcd9c4'][Math.floor(random()*3)];
    for(let i=0;i<n;i++){
      const t=i/n;
      const h=scale*(1.28+.29*Math.sin(9*t+phase)+range(-.18,.17));
      mound(x+t*length*side+range(-.21,.21),z+range(-.23,.23),range(.86,1.16),h,tone);
    }
  }
  for(const [x,z,n,s,h] of [
    [4,92,14,1,1.36],[7.2,116,19,1,1.06],[10,145.3,19,1,1.19],
    [8.6,182,15,1,1.5],[-14,76.4,15,-1,1.4],[-14.2,98.6,20,-1,1.25],
    [6.8,119.5,19,1,1.11],[-13.5,144,19,-1,.93],[-15,163,21,-1,1.28],
    [-16.5,184.8,12,-1,1.16]
  ])hedge(x,z,n,s,h);
  for(const [x,z,h] of [
    [13.1,115.4,5.15],[20.8,145.9,8.6],[9.4,118.6,6.3],
    [-17,162.4,6.7],[-27.7,77,12.8],[14.8,183.6,11.9],[48,127,12.6],
    [-8,-23,13.1],[16,-26,15.8],[-33,16,14.4]
  ]) {
    tree(x,z,h,h>10);
  }
  for(const [x,z,h] of [[15.8,145.9,13.8],[13.2,145.4,10.8],[7,95.1,15.5],[-19,96.7,11.7]])
    palm(x,z,h);
  for(const side of [-1,1]){
    for(let i=0;i<10;i++){
      const z=61+i*15+range(-4,4);
      const behindDuplex=side<0 && z>91 && z<137;
      const x=side*(behindDuplex?range(57,63):range(46,56));
      // Background crowns use fewer leaf cards than the trees at the curb.
      const base=ground(x,z), h=range(4.2,9.4);
      for(let j=0;j<4;j++){
        const p=base.clone().add(polar(j*golden,range(1,4.3),h*range(.31,.86)));
        foliage(p,range(2.9,4.65),h*.57,12,['#c2d6d2','#d5dfb9','#d4dab3'][i%3]);
      }
    }
  }
  // Keep the roadside postcard and both driveway mouths open.
  for(const [px,pz,scale] of [[4.8,118.2,.77],[-12.58,136.9,.62],[-12.44,146.3,.63]]) {
    plantShadows.push([px,pz,1.82,1.77]);
    place(agaves,ground(px,pz),randAngle(),0,0,scale,scale,scale,tint('#91a992',range(.81,1.11)));
    for(let j=0;j<7;j++){
      const r=range(.23,.53), a=randAngle();
      const pos=ground(px+Math.cos(a)*.52,pz+Math.sin(a)*.84);
      place(grasses,pos,a,0,0,r,r,r,tint('#b7ad6e',range(.76,1.2)));
    }
  }
  // Taller tree line beyond the ridge. Leave the centreline of Melba
  // unobstructed and break up the view between the low roofs to the west.
  for(const [x,z,h] of [[7,-42,17.4],[-24,-39,14],[-41,143,12.4],[-46,152,10.3],
    [-54.2,115.4,14.3],[33,110,12.9],[21,62,13.6]]) tree(x,z,h,true);
  for(const [x,z,h] of [[25,115,15.6],[28,114,13.6],[22.8,120.9,17.3]]) palm(x,z,h);

  // The west boundary is visible from both the deck and the driveway.
  // Stagger two rows so the lower shrubs cover the gaps beneath the crowns.
  const previousSeed=seed;
  seed=51891;
  for(const [x,z,h] of [[-51.1,125.7,9.3],[-50.7,119,6.8],
    [-51.9,108.6,11.1],[-50.7,101.2,7.3]]) tree(x,z,h,h>9);
  for(let i=0;i<14;i++) {
    const z=126.4-i*2+range(-.4,.4);
    mound(range(-52.1,-50.4),z,range(1.8,2.34),range(3.3,4.8),
      i%4<2?'#afcfbb':'#bdd1a3');
  }
  for(let i=0;i<18;i++) {
    const z=126.4-i*1.54+range(-.24,.24);
    mound(range(-49.03,-48.25),z,range(1.19,1.47),range(1.6,2.8),
      i%5<3?'#d9e7b5':'#c3ded1');
  }
  // Keep the narrow south border back from the turning court. The taller
  // group behind the cedar screen closes the view across the bare slope.
  for(const x of [-17.7,-18.75,-19.6,-24,-24.93,-25.81,-29.8,-30.7,-33.3,-34.25,-35.2,-36.4,-37.45])
    mound(x,range(123.14,123.41),range(.62,.78),range(.94,1.69),'#c3dbae');
  for(let i=0;i<8;i++)
    mound(-37.6-i*1.43,range(124.5,125.3),range(1.32,1.62),range(2.1,3.25),'#bdd8c4');

  // A tall fan palm marks the corner without covering the porch windows.
  // Leave the entrance to the covered walk in open ground.
  palm(-16.32,102.64,9.8);
  for(const x of [-15.82,-17.01,-18.3,-22.8,-24.23,-25.56,-26.95,-31.6,-32.9,
    -34.3,-35.8,-39,-40.46,-41.9,-43.3,-44.8,-46.34]) {
    const z=100.3+.56*Math.sin((x+6.2)*.72);
    const r=range(1.02,1.39);
    mound(x,z,r,r*(x>-20.2?1.12:range(1.52,2.25)),x>-29.2?'#c0d7ae':'#c6dcbd');
  }
  for(let i=0;i<16;i++) {
    const x=range(-17.71,-14.9),z=range(100.97,102.29);
    const large=i%5===0, r=large?range(.5,.73):range(.26,.47);
    place(large?agaves:grasses,ground(x,z),random()*turn,0,0,r,r,r,
      tint(large?'#87a99b':'#acaa66',range(.81,1.06)));
    plantShadows.push([x,z,r*1.55,r*1.48,'#3d291c98']);
  }
  seed=previousSeed;
  function randAngle(){return random()*turn}
  tintYards(T,grass,center,lots,plantShadows,random);
  if (fans.length) plant(fans,'Fan palm crowns',fan());
  if (agaves.length) plant(agaves,'Blue agave',rosette());
  if (grasses.length) plant(grasses,'Bunchgrass',tuft());
  if (sprays.length) plant(sprays,'Leaf sprays',sprayGeometry(),leaves);
  if (rocks.length) plant(rocks,'Weathered garden stone',fieldstone());
  wood.finish();
  palms.finish();
  if (garden.children.length) scene.add(garden);
}

// Retain the scanned ground's roughness and grain. A local color wash
// defines the lawn edges, dusty shoulders and shade beneath shrubs.
function tintYards(T,grass,center,lots,shadows,random) {
  const canvas=document.createElement('canvas');
  canvas.width=896;canvas.height=1536;
  const c=canvas.getContext('2d');
  // Include the rear of the deep west parcel while keeping 8 pixels/metre.
  c.setTransform(8,0,0,8,512,-256);
  c.fillStyle='#808080';
  c.fillRect(-64,32,112,192);
  function stain(x,z,w,h,tone) {
    c.save();
    c.translate(x,z);
    c.scale(w,h);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,tone);g.addColorStop(.42,tone);g.addColorStop(1,tone.slice(0,7)+'00');
    c.fillStyle=g;c.fillRect(-1,-1,2,2);
    c.restore();
  }
  const tones=['#674e3c','#386052','#586249','#735744',
    '#365949','#6e523f','#426551','#396462'];
  for(const {x,z,side,style,garageZ,depth,width,player} of lots) {
    if(player) continue;
    const front=x-side*depth/2;
    const mid=(front+center(z)+side*6)*.5;
    const grassTone=tones[style];
    stain(mid,z,Math.abs(front-mid)*1.5,width*.69,grassTone);
    for(let i=0;i<30;i++){
      const pz=z+(random()-.5)*width, t=random();
      const px=(center(pz)+side*6.65)*(1-t)+front*t;
      stain(px,pz,1.6+random()*2.8,1.2+random()*2.5,random()<.7?grassTone+'aa':'#4757435a');
    }
    // Reddish earth at the planted edge, then a narrow line of settled
    // darker soil where each slab meets its own lawn.
    const halfDrive=Math.min(2.425,width/2-Math.abs(z-garageZ)-.05);
    const dir=Math.sign(z-garageZ);
    for(let pz=garageZ+dir*(halfDrive+.75);dir*(pz-z)<width*.51;pz+=dir*.5) {
      stain(center(pz)+side*(7.42+.33*Math.sin(pz*1.23)),pz,
        1.25+random()*.85,.83+random()*.39,'#6040299b');
    }
    stain(x,z,depth*.65,width*.71,'#110f0db4');
    stain(front,z,1.61,width*.6,'#22170d9a');
    for(const sign of [-1,1]) {
      const pz=garageZ+sign*halfDrive;
      stain(mid,pz,Math.abs(front-mid)*1.47,.49,'#4235269e');
      c.fillStyle='#35291992';
      c.fillRect(center(pz)+side*6,pz-.14,front-center(pz)-side*6,.28);
    }
  }
  for(const [x,z,w,h,tone] of shadows)stain(x,z,w,h,tone||'#231e1bc7');
  // Deep contact at the base of roadside objects, softer at the canopy.
  for(const z of [60,101,140,184])stain(center(z)-6.66,z,.57,.59,'#150e08df');
  for(const [x,z,w,h] of [[center(141.1)+6.91,141.1,.56,.54],
    [-11.63,126.79,.89,.9],[-11.48,126.08,.95,.9],[10.52,101.76,.89,.86]])
    stain(x,z,w,h,'#17100be8');
  for(let i=0;i<1600;i++){
    const z=56+random()*149,side=random()<.5?-1:1;
    if(side<0 && z>101.8 && z<126.8) continue;
    const x=center(z)+side*(5.7+random()**2*1.54);
    stain(x,z,.2+random()*.36,.2+random()*.87,'#6c574869');
  }
  const mask=new T.CanvasTexture(canvas);
  mask.flipY=false;
  mask.anisotropy=4;
  grass.onBeforeCompile = shader=>{
    shader.uniforms.yardMask={value:mask};
    shader.vertexShader='varying vec2 yardUv;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nyardUv = (position.xz-vec2(-64.,32.))/vec2(112.,192.);');
    shader.fragmentShader='varying vec2 yardUv; uniform sampler2D yardMask;\n'+shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec2 edge=min(yardUv,1.-yardUv);
      float blend=smoothstep(0.,.055,min(edge.x,edge.y));
      vec3 wash=texture2D(yardMask,yardUv).rgb;
      diffuseColor.rgb*=mix(vec3(1.),pow(2.*wash,vec3(1.45)),blend);`);
  };
  grass.needsUpdate=true;
}
