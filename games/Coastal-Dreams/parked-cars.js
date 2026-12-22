import { mergeGeometries } from './vendor/BufferGeometryUtils.js';

// Bake the stationary vehicles into three finishes apiece, facing -Z.
let finishes;
export function createParkedCar(T, color, variant = 0) {
  finishes ??= [
    new T.MeshStandardMaterial({ vertexColors:true, roughness:.28, metalness:.54 }),
    new T.MeshStandardMaterial({ vertexColors:true, roughness:.81 }),
    new T.MeshStandardMaterial({ vertexColors:true, roughness:.13, metalness:.5, envMapIntensity:1.35 })
  ];
  const [paint, matte, glass] = finishes;
  const parts = new Map(finishes.map(m => [m, []]));
  const trim='#1e2226', alloy='#c6cbcd', tire='#202024';
  const vehicle=new T.Group(), hatch=variant===1, wagon=variant===2;
  vehicle.name=hatch?'Hatchback':wagon?'Estate':'Sedan';
  function add(material,tint,geometry,x=0,y=0,z=0) {
    const geo=geometry.index ? geometry.toNonIndexed() : geometry;
    geo.deleteAttribute('uv');
    geo.translate(x,y,z);
    const rgb=new T.Color(tint);
    const data=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<data.length;i+=3) rgb.toArray(data,i);
    geo.setAttribute('color',new T.BufferAttribute(data,3));
    parts.get(material).push(geo);
  }
  function box(material,tint,w,h,d,x,y,z,angle=0) {
    add(material,tint,new T.BoxGeometry(w,h,d).rotateY(angle),x,y,z);
  }
  function bar(material,tint,a,b,width,depth=width) {
    const v=b.clone().sub(a), len=v.length();
    const rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
    const p=a.clone().lerp(b,.5);
    add(material,tint,new T.BoxGeometry(width,len,depth).applyQuaternion(rotation),p.x,p.y,p.z);
  }

  // Sweep the body from bumper to bumper, following each arched wheel opening.
  function shell(material,tint,rings) {
    const n=rings[0].length, indices=[];
    for(let row=1;row<rings.length;row++) {
      for(let i=0;i<n;i++) {
        const a=(row-1)*n+i, b=(row-1)*n+(i+1)%n;
        indices.push(a,a+n,b+n,a,b+n,b);
      }
    }
    const back=(rings.length-1)*n;
    for(let i=2;i<n;i++) indices.push(0,i-1,i,back,back+i,back+i-1);
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(rings.flat(2),3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    add(material,tint,geometry);
  }
  const axles=[-1.34,1.34], sections=[-2.21,-2.18,-2.11,-2,-1.82,-.95,0,.95,1.82,2,2.11,2.18,2.21];
  for(const axle of axles) {
    for(let i=0;i<=16;i++) sections.push(axle+.381*Math.cos(Math.PI*i/16));
  }
  shell(paint,color,sections.sort((a,b)=>a-b).map(z=>{
    const cap=Math.max(0,Math.abs(z)-1.97)/.24;
    const w=.897-.157*cap**3-.017*Math.cos(2.3*z);
    const top=.944+.041*z-.068*cap**2;
    const distance=Math.abs(Math.abs(z)-1.34);
    const low=distance>.382 ? .219+.089*cap : .327+Math.sqrt(Math.max(0,.381**2-distance**2));
    const half=[[.63,low],[w-.034,low],[w,low+.035],[w,top-.12],
      [w-.016,top-.06],[w-.072,top-.014],[w-.14,top],[.48,top+.018]];
    return [...half.map(([x,y])=>[-x,y,z]),...half.reverse().map(([x,y])=>[x,y,z])];
  }));
  box(matte,trim,1.32,.28,3.96,0,.338,0);

  // A common windshield rake with distinct sedan, hatch and estate rooflines.
  const height=hatch?1.50:wagon?1.475:1.382;
  const end=hatch?1.94:wagon?2.045:1.72, roofEnd=hatch?1.59:wagon?1.79:.97;
  function cabinRing(z,w,base,roof) {
    return [[-w,base,z],[-.664,roof,z],[.664,roof,z],[w,base,z]];
  }
  shell(glass,'#293b45',[
    cabinRing(-1.25,.795,.875,.917),cabinRing(-.46,.795,.9,height),
    cabinRing(roofEnd,.795,.925,height),cabinRing(end,.795,.94,1.026)
  ]);
  shell(paint,color,[-.49,-.35,.24,roofEnd-.15,roofEnd+.035].map(z=>{
    const y=height+.065-.049*((z-.5*(roofEnd-.49))/(.5*(roofEnd+.49)))**2;
    return [[-.688,height-.03,z],[-.662,y-.027,z],[-.55,y,z],[0,y+.018,z],
      [.55,y,z],[.662,y-.027,z],[.688,height-.03,z]];
  }));
  for(const s of [-1,1]) {
    const p=(x,y,z)=>new T.Vector3(s*x,y,z);
    bar(paint,color,p(.79,.892,-1.25),p(.66,height,-.46),.072);
    bar(paint,color,p(.782,.984,end-.047),p(.65,height,roofEnd-.046),.139,.172);
    for(const z of wagon || hatch ? [.19,1.12] : [.19]) {
      bar(matte,trim,p(.794,.916,z),p(.665,height,z),.054,.093);
    }
    bar(paint,alloy,p(.809,.911,-1.225),p(.809,1.023,end),.022);
    bar(matte,trim,p(.808,.957,-.79),p(.935,1.018,-.76),.045);
    add(paint,color,new T.SphereGeometry(1,12,7).scale(.092,.063,.077),s*.908,1.035,-.777);
    add(glass,alloy,new T.SphereGeometry(1,10,6).scale(.078,.052,.014),s*.906,1.035,-.725);
    for(const z of [.11,1.09]) box(paint,alloy,.04,.032,.157,.899*s,.838+.04*z,z);
    box(matte,trim,.054,.057,1.9,.872*s,.234,0);

    for(const z of axles) {
      const circle=(radius,depth,offset,tint,finish)=>
        add(finish,tint,new T.CylinderGeometry(radius,radius,depth,24).rotateZ(Math.PI/2),s*offset,.327,z);
      circle(.327,.066,.704,'#101113',matte);
      circle(.315,.188,.786,tire,matte);
      circle(.211,.014,.881,'#393c3d',matte);
      for(const [r,t,x,tint,finish] of [[.267,.06,.828,tire,matte],[.207,.014,.892,alloy,paint]]) {
        add(finish,tint,new T.TorusGeometry(r,t,8,24).rotateY(Math.PI/2),s*x,.327,z);
      }
      const hub=p(.892,.327,z);
      for(let i=0;i<6;i++) {
        const a=i*Math.PI/3;
        bar(paint,alloy,hub,p(.897,.327+.207*Math.cos(a),z+.207*Math.sin(a)),.035);
      }
      circle(.067,.032,.893,alloy,paint);
    }
    // Recessed headlamps, side markers and wraparound taillights.
    box(matte,trim,.44,.133,.069,s*.619,.703,-2.205,-s*.14);
    box(glass,'#e0e5e3',.399,.101,.061,s*.613,.711,-2.216,-s*.14);
    box(glass,'#e18328',.05,.077,.061,s*.815,.707,-2.157,-s*.14);
    box(glass,'#aa1717',.39,.13,.079,s*.641,.828,2.205,s*.14);
    box(glass,alloy,.18,.035,.015,s*.61,.826,2.249,s*.14);
  }
  box(matte,trim,1.1,.177,.039,0,.429,-2.207);
  box(matte,trim,.851,.119,.041,0,.688,-2.21);
  box(paint,alloy,.87,.024,.025,0,.741,-2.232);
  for(const s of [-1,1]) {
    const y=s>0?.61:.486;
    box(matte,trim,.397,.184,.035,0,y,s*2.219);
    box(matte,'#e8e7d8',.365,.155,.012,0,y,s*2.242);
  }
  for(const [material,geometries] of parts) {
    const mesh=new T.Mesh(mergeGeometries(geometries),material);
    mesh.castShadow=mesh.receiveShadow=true;
    vehicle.add(mesh);
  }
  return vehicle;
}
