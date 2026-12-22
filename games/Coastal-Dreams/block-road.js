// Road coordinates are metres from the centreline, increasing south along Golden.
// A single block-sized mask breaks up the repeating scans. Its linear channels
// encode albedo gain, exposed aggregate and windblown sand, respectively.
const start = 60, end = 200, span = end - start;

function wearMask(T, random) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 4096;
  const g = c.getContext('2d');
  g.scale(c.width/12, c.height/span);
  g.translate(6,-start);
  g.fillStyle = '#883400';
  g.fillRect(-6,start,12,span);

  function wash(x,z,w,h,color) {
    g.save();
    g.translate(x,z);
    g.scale(w,h);
    const brush = g.createRadialGradient(0,0,0,0,0,1);
    brush.addColorStop(0,color);
    brush.addColorStop(1,color.slice(0,7)+'00');
    g.fillStyle = brush;
    g.fillRect(-1,-1,2,2);
    g.restore();
  }
  // Broad, uneven oxidation and the polished paths of passing tyres.
  for(let i=0;i<195;i++){
    wash(random()*11-5.5, start+random()*span, .3+random()*2, 1+random()*8,
      random()<.45?'#74290988':'#96c22188');
  }
  for(const side of [-1,1]){
    for(let z=start;z<end;z+=1.5+random()*2.4){
      const wheel=side*(2.05+.18*Math.sin(z*.15)+random()*.15);
      for(const dx of [-.8,.8]) wash(wheel+dx,z,.4+random()*.25,5+random()*6,'#591c002e');
    }
  }
  // Saw-cut repairs in the wheel paths and a patched service trench.
  for(const [x,z,w,h] of [[-2.5,81,1.5,3.8],[2.25,108,5.8,.79],[-1.4,120,1.4,2.1],
      [3.5,137,1.8,3.8],[-3.2,157,4.7,1.3],[2.8,181,2.5,4.1]]){
    g.save();
    g.translate(x,z);
    g.rotate((random()-.5)*.11);
    g.fillStyle = '#604700b0';
    g.fillRect(-w/2,-h/2,w,h);
    g.lineWidth = .034;
    g.strokeStyle = '#2c13006b';
    g.strokeRect(-w/2,-h/2,w,h);
    g.restore();
  }
  // A few sealed fractures with finer, branching hairline cracks.
  function fracture(x,z,heading,len,thickness){
    g.beginPath();
    g.moveTo(x,z);
    let a=heading, fork;
    for(let d=0;d<len;d+=.12){
      a = .73*a + .27*heading + (random()-.5)*.78;
      x+=Math.cos(a)*.12 + (random()-.5)*.05;
      z+=Math.sin(a)*.12 + (random()-.5)*.05;
      g.lineTo(x,z);
      if(!fork && d>len*.35) fork=[x,z,a+(random()<.5?-.9:.9)];
    }
    g.strokeStyle='#51300c48';
    g.lineWidth=thickness*3;
    g.stroke();
    g.strokeStyle='#211300cf';
    g.lineWidth=thickness;
    g.stroke();
    if(fork && thickness>.026) fracture(...fork,len*.35,thickness*.46);
  }
  g.lineJoin='round';
  for(let i=0;i<54;i++){
    const sign=random()<.5?-1:1;
    fracture(sign*(1.1+random()*4.2),start+random()*span,
      random()<.6?Math.PI/2:sign<0?0:Math.PI, .8+random()*5.2,.014+random()*.053);
  }
  // Fine gravel blooms unevenly at the edge of the asphalt. Preserve the
  // unmarked residential road, with no painted gutters or centre stripe.
  for(const side of [-1,1]){
    for(let z=start;z<end;z+=.13+random()*.35){
      wash(side*(5.56+random()*.35),z,.55+random()*.7,.32+random()*2.1,'#92c9e296');
    }
    for(let i=0;i<9200;i++){
      g.fillStyle = i%4?'#c39aa999':'#40340c8c';
      g.fillRect(side*(5.83-random()**3*1.4),start+random()*span,.018+random()*.052,.035);
    }
  }
  // Leaves collect in drifts at the curb. Paint the contact and the curled
  // highlight into the road material so they never hover on a slope.
  for(let i=0;i<115;i++){
    const sign=random()<.5?1:-1, z=start+random()*span;
    for(let j=0;j<14;j++){
      const x=sign*(5.73-1.74*random()**3);
      g.save();
      g.translate(x,z+random()*1.9);
      g.rotate(random()*Math.PI);
      const r=.021+.066*random();
      g.fillStyle='#2e180390';
      g.beginPath();g.ellipse(.012,.015,r*1.18,r*.58,0,0,Math.PI*2);g.fill();
      g.fillStyle=j%3?'#804097da':'#63335ddd';
      g.beginPath();g.ellipse(0,0,r,r*.37,0,0,Math.PI*2);g.fill();
      g.restore();
    }
  }
  // Flush cast-iron covers, including the narrow tar seal around the frame.
  for(const [x,z] of [[-1.6,86.7],[2.8,143.85],[-2.4,181.3]]){
    g.save();
    g.translate(x,z);g.rotate(.53*z);
    for(const [r,color] of [[.466,'#582b068a'],[.41,'#332609'],[.38,'#794420'],[.345,'#251d07'],[.32,'#654322']]){
      g.fillStyle=color;
      g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill();
    }
    g.fillStyle='#35220c';
    for(let a=-.27;a<=.27;a+=.074)for(let b=-.27;b<=.27;b+=.074)
      if(a*a+b*b<.082)g.fillRect(a-.02,b-.015,.04,.03);
    g.restore();
  }
  const map=new T.CanvasTexture(c);
  map.flipY=false;
  map.anisotropy=4;
  return map;
}

export function buildBlockRoad({T,scene,center,heightAt,asphalt,lots}) {
  let seed=203;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const aggregate=new T.TextureLoader().load('./assets/asphalt_02_diff.jpg');
  aggregate.colorSpace=T.SRGBColorSpace;
  aggregate.wrapS=aggregate.wrapT=T.RepeatWrapping;
  aggregate.anisotropy=8;
  const mask=wearMask(T,random);

  // Shade the actual merged road. An extra decal mesh would float or cut
  // through the existing terrain triangles, especially at the lot transitions.
  for(const mesh of scene.children){
    if(mesh.material!==asphalt) continue;
    const p=mesh.geometry.attributes.position;
    const uv=new Float32Array(p.count*2);
    for(let i=0;i<p.count;i++){
      const z=p.getZ(i);
      uv[2*i]=(p.getX(i)-center(z))/12+.5;
      uv[2*i+1]=(z-start)/span;
    }
    mesh.geometry.setAttribute('blockCoord',new T.BufferAttribute(uv,2));
  }
  asphalt.onBeforeCompile = shader=>{
    shader.uniforms.roadWear={value:mask};
    shader.uniforms.roadStone={value:aggregate};
    shader.vertexShader='attribute vec2 blockCoord; varying vec2 vBlock;\n'+
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBlock = blockCoord;');
    shader.fragmentShader='varying vec2 vBlock; uniform sampler2D roadWear, roadStone;\n'+
      shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        vec2 edge = min(vBlock, 1.0-vBlock);
        if (min(edge.x,edge.y)>0.0) {
          vec3 wear = texture2D(roadWear, vBlock).rgb;
          vec2 metres = vBlock * vec2(12., ${span}.);
          // Combine the scan at two angles so its long, dark fissures never tile.
          vec3 stoneA = texture2D(roadStone, mat2(.32,.08,-.08,.32)*metres).rgb;
          vec3 stoneB = texture2D(roadStone, mat2(.12,.49,-.49,.12)*metres).rgb;
          vec3 chips = .83*max(stoneA,stoneB) + .09*min(stoneA,stoneB);
          vec3 pavement = mix(diffuseColor.rgb, chips, wear.g*.78) * (wear.r*1.83);
          pavement *= vec3(.93,.975,1.04);
          pavement += wear.b * vec3(.15,.101,.053) * (.44+chips.r*4.);
          diffuseColor.rgb = mix(diffuseColor.rgb, pavement, smoothstep(0.,.055,edge.y));
        }`);
  };
  asphalt.needsUpdate=true;

  // Taper the 15 cm asphalt lip into the soil, pulling the gravel back
  // where driveway aprons meet the street. Both verges share one draw call.
  const xyz=[], uv=[], colors=[], indices=[];
  for(const side of [-1,1]){
    const cuts=lots.filter(l=>l.side===side).map(l=>[l.garageZ,2.45]);
    if(lots.some(l=>l.player && l.side===side)) cuts.push([128.35,.85]);
    let width=.55;
    for(let i=0;i<=span*6;i++){
      const z=start+i/6;
      width=.87*width+.13*(.30+random()*.48);
      let amount=T.MathUtils.smoothstep(Math.min(z-start,end-z),0,5);
      for(const [at,r] of cuts) amount*=T.MathUtils.smoothstep(Math.abs(at-z),r,r+.74);
      const base=xyz.length/3;
      for(const [u,y] of [[5.8,.083],[5.86,.068],[6+width*.42,.012],[5.84+width,-.092]]){
        const x=center(z)+side*u;
        xyz.push(x,heightAt(x,z)-.091+amount*(y+.091),z);
        uv.push(x*.73,z*.73);
        const grain=.85+random()*.27;
        colors.push(2.15*grain,1.78*grain,1.33*grain);
      }
      if(i) for(let a=base;a<base+3;a++) indices.push(a-4,a,a+1,a-4,a+1,a-3);
    }
  }
  const geo=new T.BufferGeometry();
  for(const [key,data,n] of [['position',xyz,3],['uv',uv,2],['color',colors,3]]){
    geo.setAttribute(key,new T.Float32BufferAttribute(data,n));
  }
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const gravel=new T.Mesh(geo,new T.MeshStandardMaterial({
    map:aggregate,vertexColors:true,roughness:1,side:T.DoubleSide
  }));
  gravel.receiveShadow=true;
  scene.add(gravel);
}
