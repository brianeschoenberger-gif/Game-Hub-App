// Original exteriors for the houses along the central block. The building
// dimensions and driveway alignment are independent of the architectural style.
export function buildBlockHouses({
  T, scene, box, cylinder, mat, plaster, roofMat, concrete, glass, black,
  pads, rawHeight, center, obstacles, scan, lots, glazing
}) {
  const tint = (source, color) => {
    const m = source.clone();
    m.color.set(color);
    // Keep the relief and roughness of scanned plaster under exterior paint.
    if (source === plaster) m.map = null;
    return m;
  };
  const white = tint(plaster, '#f4ebd7'), sand = tint(plaster, '#dac7aa');
  const blue = tint(plaster, '#9eafb0'), sage = tint(plaster, '#a0a896');
  const trim = mat('#eee8d9'), shade = mat('#473e37'), iron = mat('#454748');
  const clay = tint(roofMat, '#ff9761'), slate = tint(roofMat, '#929ca4');
  const shingle = tint(roofMat, '#c6b8a4');
  // A broad, matte highlight keeps the tile courses visible against the sky.
  for(const m of [clay,slate,shingle]) {
    m.roughnessMap=null;
    m.roughness=.92;
    m.normalScale.set(.52,.52);
  }
  const cedar = tint(scan('wood_planks'), '#f5c295');
  const oak = mat('#9b6441'), brick = mat('#994e39'), jade = mat('#265651');
  const barrelTile = new T.CylinderGeometry(.078,.078,.245,5,1,true,Math.PI/2,Math.PI);
  barrelTile.rotateX(1.38);
  // Neutralize the dark scan's average albedo before applying each paint
  // colour. All large walls share this material and one static batch.
  const stucco = plaster.clone();
  stucco.vertexColors=true;
  stucco.color.multiplyScalar(5.55);
  stucco.roughnessMap=null;
  stucco.roughness=.94;
  const pane = tint(glass, '#394b54');
  pane.envMapIntensity = .68;
  const lantern = mat('#f8d698', {emissive:'#ffbe68', emissiveIntensity:.55});
  // Wall, casing, entry, roof, eave height, ridge rise.
  const designs = [
    [sand, trim, jade, shingle, 3.04, 1.35],
    [white, shade, oak, clay, 3.21, 1.08],
    [white, black, oak, iron, 3.25, 0],
    [sage, trim, brick, slate, 2.97, 1.28],
    [blue, trim, jade, shingle, 3.11, 1.82],
    [sand, shade, brick, clay, 3.16, 1.26],
    [white, iron, jade, iron, 3.45, 0],
    [white, trim, jade, slate, 3.19, 1.65]
  ];

  for (const {x,z,side,width:w,depth:d,garageZ,style} of lots) {
    const [painted, frame, door, tile, h, rise] = designs[style];
    const wall = style===0 && side>0 ? blue : style===0 && z>150 ? white :
      style===3 && side>0 ? sand : painted;
    const paint = side>0 && (style===0 || style===3) ? oak : door;
    const mission = style===1 || style===5, modern = style===2 || style===6;
    const clapboard = style===3 || style===4 || style===7;
    const setback = Math.min(d*.31, [1.7,2.3,2.1,1.5,2.55,2.15,1.95,2.3][style]);
    const top = h;
    const rx = d/2, rz = w/2;
    pads.push({x,z,rx:rx+.68,rz:rz+.42,h:rawHeight(x,z),blend:3.3,side,
      approach:Math.max(3.3,Math.abs(x-center(z))-rx-6.7)});
    obstacles.push({minX:x-rx,maxX:x+rx,minZ:z-rz,maxZ:z+rz,height:top+rise});
    const home = new T.Group();
    home.position.set(x,0,z);
    home.rotation.y = side*Math.PI/2;
    scene.add(home);
    // Local u increases toward the garage. Local v is measured back from
    // its threshold. Mirror coordinates rather than scaling merged geometry.
    const mirror = Math.sign((z-garageZ)*side) || 1;
    const point = (u,y,v) => new T.Vector3(mirror*u,y,v-rx);
    function part(m,u,y,v,a,b,c) {
      const mesh = box(a,b,c,m,mirror*u,y,v-rx,home);
      mesh.userData.warpGround=false;
      return mesh;
    }
    // Bake soft occlusion beneath the soffit and a warmer splash zone at
    // the footing. The bands follow the wall, including on sloping lots.
    function wallVolume(u,v,a,b,c) {
      const geometry=new T.BoxGeometry(a,b,c,1,6,1);
      const {position,normal,uv}=geometry.attributes;
      const rows=[0,.16,.31,.67,b-.75,b-.29,b];
      const brightness=[.27,.46,.76,.99,1,.76,.32];
      const colors=[];
      for(let i=0;i<position.count;i++) {
        const row=Math.round(6*(position.getY(i)/b+.5));
        const t=brightness[row], y=rows[row];
        position.setY(i,y);
        const x=position.getX(i)+mirror*u, z=position.getZ(i)+v;
        uv.setXY(i,(Math.abs(normal.getX(i))>.9?z:x)/2.6,
          (Math.abs(normal.getY(i))>.9?z:y)/2.6);
        colors.push(wall.color.r*t,wall.color.g*t,wall.color.b*t*(row<3 ? .88 : 1));
      }
      geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      const mesh=new T.Mesh(geometry,stucco);
      mesh.position.copy(point(u,0,v));
      home.add(mesh);
    }
    function rod(m,a,b,r) {
      const p = point(...a), q = point(...b);
      const beam = cylinder(r,r,p.distanceTo(q),m,0,0,0,home,8);
      beam.position.lerpVectors(p,q,.5);
      beam.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.sub(p).normalize());
    }
    // Planar roof panels use a common world scale for the scanned tile.
    // The static scene combines these with the other meshes by material.
    function panel(m,points) {
      const [p,q,r] = points;
      const tangent = q.clone().sub(p).normalize();
      const normal = tangent.clone().cross(r.clone().sub(p)).normalize();
      const bitangent = normal.clone().cross(tangent);
      const positions=[], uv=[];
      const scale = m === tile ? 1/8.4 : 1/2;
      for (const i of points.length===3 ? [0,1,2] : [0,1,2,0,2,3]) {
        const rel = points[i].clone().sub(p);
        positions.push(...points[i].toArray());
        uv.push(rel.dot(tangent)*scale,rel.dot(bitangent)*scale);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.computeVertexNormals();
      home.add(new T.Mesh(geo,m));
    }
    function roof(u,v,a,b,y,peak,cross=false,hip=false) {
      const e = modern ? .52 : .37;
      part(frame,u,y,v,a+2*e,.16,b+2*e);
      part(modern?black:shade,u,y-.097,v,a+2*e-.08,.038,b+2*e-.08);
      if(!peak) {
        part(iron,u,y+.11,v,a+2*e+.06,.08,b+2*e+.06);
        return;
      }
      // Rotate the ridge for street-facing gables. Use one handedness
      // for both sides of the street so every upper face points skyward.
      const rw = (cross ? b : a)/2 + e, rd = (cross ? a : b)/2 + e;
      const inset = hip ? Math.min(rw*.78,rd*.86) : 0;
      const at = (s,t,l) => new T.Vector3(mirror*u+(cross?l:s),y+.078+t,v-rx+(cross?-s:l));
      const A=at(-rw,0,-rd), B=at(rw,0,-rd), C=at(rw,0,rd), D=at(-rw,0,rd);
      const L=at(-rw+inset,peak,0), R=at(rw-inset,peak,0);
      panel(tile,[B,A,L,R]);
      panel(tile,[D,C,R,L]);
      panel(hip?tile:wall,[C,B,R]);
      panel(hip?tile:wall,[A,D,L]);
      // Capped ridges, with a timber bargeboard framing the gable.
      const edge = (a,b,m,r) => {
        const beam=cylinder(r,r,a.distanceTo(b),m,0,0,0,home,8);
        beam.position.lerpVectors(a,b,.5);
        beam.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());
      };
      const cap=mission?brick:iron;
      edge(L,R,cap,.085);
      for(const p of [A,D]) edge(p,L,hip?cap:frame,.075);
      for(const p of [B,C]) edge(p,R,hip?cap:frame,.075);
      if(cross && !hip) {
        // Low louvered attic vent, with its own projecting wood surround.
        const front=v-b/2-e, span=Math.min(1.25,a*.25);
        part(frame,u,y+.43*peak,front-.018,span,.41*peak,.06);
        part(shade,u,y+.43*peak,front-.055,span-.12,.41*peak-.1,.032);
        for(let j=-1;j<=1;j++) part(frame,u,y+(.43+j*.084)*peak,front-.078,span-.08,.024,.073);
      }
      if(mission) {
        // Rounded clay tile lips break up the sunlit edge of the hip.
        const count=Math.floor((a+2*e)/.245), front=v-b/2-e;
        part(shade,u,y+.061,front,a+2*e,.066,.048);
        for(let i=0;i<count;i++) {
          const s=u+(a+2*e)*((i+.5)/count-.5);
          const lip=new T.Mesh(barrelTile,i%3?brick:oak);
          lip.position.copy(point(s,y+.105,front+.058));
          home.add(lip);
        }
      }
    }

    function window(u,y,v,a,b,n=2) {
      part(frame,u,y,v-.049,a+.15,b+.16,.12);
      part(black,u,y,v-.108,a+.035,b+.045,.042);
      part((style+Math.round(z+u))%3?glazing.lit:glazing.day,u,y,v-.133,a,b,.031);
      for(let j=1;j<n;j++) part(frame,u-a/2+a*j/n,y,v-.152,.053,b,.061);
      if (!modern) {
        part(frame,u,y+b*.17,v-.165,a,.047,.05);
        part(frame,u,y-b/2-.083,v-.103,a+.26,.075,.26);
        if(clapboard) {
          part(frame,u,y+b/2+.105,v-.108,a+.28,.073,.228);
          for(let i=0;i<n;i++) part(frame,u+a*((i+.5)/n-.5),y+b*.34,v-.16,.036,b*.33,.048);
        }
      }
    }
    function lamp(u,v) {
      part(black,u,2.04,v-.07,.16,.31,.14);
      part(lantern,u,2.04,v-.16,.125,.22,.117);
      part(black,u,2.18,v-.15,.19,.068,.195);
    }
    const garage = Math.min(Math.abs(z-garageZ),w/2-1.72);
    const doorWidth = Math.min(4.92,2*(w/2-garage-.22));
    const split = garage-doorWidth/2-.37, wing=w/2-split;
    const living=w/2+split, mid=(split-w/2)/2, bay=(w/2+split)/2;
    const base = modern ? 2.89 : 2.81;
    // Deep volumes meet at the inset porch. Running the foundation below
    // grade also closes any gaps where the coarse terrain crosses a pad.
    part(concrete,0,-.15,d/2,w+.06,.62,d);
    wallVolume(0,(d+setback)/2,w,h,d-setback);
    if(style===2) part(cedar,bay,base/2,setback/2,wing,base,setback+.004);
    else wallVolume(bay,setback/2,wing,base,setback);
    // The city's central-block inventory lists single-storey buildings.
    roof(0,(d+setback)/2,w,d-setback,top,rise,style===4,mission || style===0);
    roof(bay,setback*.5,wing,setback,base,modern?0:mission?.45:.79,true,mission);

    // Roll-up door, trim, horizontal joints and row of recessed lites.
    const garagePaint = modern ? cedar : mission ? oak : clapboard ? sand : trim;
    part(shade,garage,1.22,-.025,doorWidth+.15,2.44,.068);
    part(garagePaint,garage,1.218,-.065,doorWidth,2.316,.049);
    for(const s of [-1,1]) part(frame,garage+s*(doorWidth/2+.093),1.245,-.09,.134,2.49,.194);
    part(frame,garage,2.465,-.105,doorWidth+.32,.14,.21);
    if (!mission) {
      for(let i=1;i<5;i++) part(modern?shade:iron,garage,.067+i*.46,-.096,doorWidth,.019,.018);
      const n=doorWidth>4?6:4;
      for(let i=0;i<n;i++) {
        const u=garage+doorWidth*((i+.5)/n-.5);
        part(frame,u,2.116,-.101,doorWidth/n-.11,.297,.04);
        part(pane,u,2.116,-.128,doorWidth/n-.183,.213,.027);
        if(clapboard) for(let j=0;j<4;j++) {
          part(trim,u,.297+j*.46,-.105,doorWidth/n-.069,.378,.057);
        }
      }
    } else {
      for(let i=-1;i<=1;i++) part(shade,garage+doorWidth*i/4,1.22,-.109,.045,2.32,.059);
      for(const s of [-1,1]) for(const y of [.41,1.96]) part(black,garage+s*(doorWidth/2-.32),y,-.133,.59,.055,.043);
    }
    lamp(garage-doorWidth/2-.19,0);

    // A sheltered front entrance and picture windows under the eaves.
    const entry=split-Math.min(1.4,living*.25), view=(entry-.91-w/2)/2;
    const area=entry-.91+w/2;
    if(clapboard) {
      for(let y=.32;y<h-.12;y+=.185) part(wall,mid,y,setback-.016,living-.06,.036,.047);
    }
    const porchWidth=Math.min(living-.08,modern?living:3.04);
    const porchMid=Math.min(split-porchWidth/2-.04,entry);
    const veranda=style===3 || style===4;
    const canWidth=veranda ? living-.12 : porchWidth;
    const canMid=veranda ? mid : porchMid;
    part(concrete,canMid,.145,setback-.78,canWidth,.293,1.67);
    part(concrete,entry,.105,setback-1.78,1.8,.21,.376);
    part(veranda?oak:frame,canMid,.287,setback-1.605,canWidth,.067,.082);
    part(frame,entry,1.39,setback-.058,1.24,2.33,.15);
    part(paint,entry,1.37,setback-.155,1.03,2.158,.078);
    part(pane,entry,1.915,setback-.201,.738,.688,.039);
    if(modern) {
      // Narrow sidelight beside a tall pull. The lower house opens onto
      // a screened terrace, the taller one has a continuous clerestory.
      part(frame,entry+.784,1.39,setback-.058,.347,2.33,.15);
      part(glazing.day,entry+.784,1.39,setback-.148,.255,2.14,.044);
      if(style===6) {
        const span=living-.51;
        part(black,mid,3.139,setback-.046,span,.382,.12);
        part(glazing.day,mid,3.139,setback-.12,span-.09,.288,.048);
        for(let i=-1;i<=1;i++) part(iron,mid+span*i/4,3.139,setback-.16,.047,.318,.052);
      }
    } else {
      part(paint,entry,1.915,setback-.231,.044,.701,.043);
      part(paint,entry,1.915,setback-.231,.749,.044,.043);
    }
    part(black,entry+.397,1.23,setback-.247,.047,modern?.684:.295,.095);
    lamp(entry-.809,setback);
    if(area>1.25) {
      const n=area>5.1?2:1;
      for(let j=0;j<n;j++) window(view+area*((j+.5)/n-.5),1.58,setback,Math.min(3.6,area/n-.64),modern?1.94:1.38,modern?3:2);
    }
    if(mission) {
      // Recessed arcade with a plaster arch and deep reveals.
      const r=Math.min(1.045,porchWidth/2-.145), y=1.86;
      const arch=new T.Shape();
      arch.moveTo(-r-.13,0);
      arch.lineTo(-r-.13,h);
      arch.lineTo(r+.13,h);
      arch.lineTo(r+.13,0);
      arch.lineTo(r,y);
      arch.absarc(0,y,r,0,Math.PI,false);
      arch.lineTo(-r,0);
      arch.closePath();
      const geometry=new T.ExtrudeGeometry(arch,{depth:.22,bevelEnabled:false,curveSegments:12});
      const mesh=new T.Mesh(geometry,wall);
      mesh.position.copy(point(porchMid,0,setback-1.53));
      home.add(mesh);
      part(frame,porchMid,h-.05,setback-.76,r*2+.34,.13,1.7);
      for(const s of [-1,1]) {
        part(wall,porchMid+s*(r+.065),y,setback-1.42,.24,.121,.307);
        part(brick,porchMid+s*(r+.065),.425,setback-1.42,.214,.29,.298);
      }
    } else {
      part(modern?oak:frame,canMid,2.746,setback-.84,canWidth,.166,1.84);
      part(modern?iron:tile,canMid,2.856,setback-.86,canWidth+.13,.097,1.98);
      const left=canMid-canWidth/2+.145, right=canMid+canWidth/2-.145;
      const posts=[left,right];
      if(veranda) {
        const pier=porchMid-porchWidth/2+.135;
        posts.push(pier);
        // Tie the porch gable back into the main roof, with the ridge
        // supported between the two posts framing the front steps.
        roof(porchMid,setback+1.25,porchWidth-.41,5.93,2.922,.806,true);
        if(style===3) {
          const run=pier-left;
          for(const y of [.457,1.053]) part(frame,(pier+left)/2,y,setback-1.5,run,.083,.118);
          const n=Math.ceil(run/.167);
          for(let i=1;i<n;i++) part(frame,left+run*i/n,.755,setback-1.5,.045,.595,.047);
        }
      }
      for(const pos of posts) {
        part(modern?iron:frame,pos,1.4,setback-1.5,.135,2.74,.135);
        if(!modern) {
          part(wall,pos,.445,setback-1.5,.318,.887,.318);
          part(frame,pos,.908,setback-1.5,.376,.082,.376);
          part(frame,pos,2.593,setback-1.5,.246,.15,.246);
          if(veranda) for(const dir of [-1,1]) {
            if((pos===left && dir<0) || (pos===right && dir>0)) continue;
            part(frame,pos+.216*dir,2.438,setback-1.5,.668,.1,.116).rotation.z=dir*mirror*Math.PI/4;
          }
        }
      }
      if(modern) {
        const bays=Math.ceil(canWidth/.48);
        for(let j=0;j<bays;j++) part(oak,canMid+canWidth*((j+.5)/bays-.5),2.637,setback-.95,.063,.091,1.93);
        // Deep cedar fins along the open side return. Continue them a
        // short way round the corner without blocking the front steps.
        for(let j=0;j<8;j++) part(oak,left,1.496,setback-.144-j*.166,.135,2.342,.074);
        for(let j=1;j<=(style===2?10:5);j++) part(oak,left+.134*j,1.496,setback-1.5,.066,2.342,.139);
      }
    }
    // Side windows, rainwater leaders and a capped flue break up the
    // silhouette seen by a driver approaching from either direction.
    for(const s of [-1,1]) {
      for(const ratio of [.31,.7]) {
        const v=setback+(d-setback)*ratio;
        const y=1.67, at=s*w/2;
        part(frame,at+s*.03,y,v,.111,1.27,1.93);
        part(glazing.day,at+s*.1,y,v,.056,1.13,1.8);
        part(frame,at+s*.15,y,v,.069,1.13,.06);
      }
      const u=s*(w/2+.068), v=setback+.29;
      rod(frame,[u,.11,v],[u,h-.11,v],.045);
      rod(frame,[u,.13,v],[u+s*.23,.049,v],.045);
    }
    if(!modern && style!==4) {
      const u=-w/2+.403, v=setback+(d-setback)*.37;
      const flue=top+rise+.39;
      part(style===3?brick:wall,u,flue/2,v,.984,flue,1.09);
      part(frame,u,flue,v,1.114,.13,1.21);
      part(iron,u,flue+.177,v,.74,.258,.745);
      part(black,u,flue+.326,v,.92,.066,.935);
    }
  }
  return dusk=>{
    glazing.update(dusk);
    lantern.emissiveIntensity=dusk?1.12:.15;
  };
}
