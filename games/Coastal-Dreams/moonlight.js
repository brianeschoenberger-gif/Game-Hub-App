// Moonlight Beach. Coordinates use the same metric westward axis as the road.
// Shared wave phase keeps riders on the shoulders of the moving breaks.
export function createMoonlight({T,scene,obstacles,mergeGeometries,state}){
  const beach=new T.Group(),props=new T.Group();
  beach.name='Moonlight Beach';beach.add(props);scene.add(beach);
  const V=(x,y,z)=>new T.Vector3(x,y,z),{sin,cos,PI}=Math;
  const clock={value:0},dimming={value:0};
  let seed=291;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Two draws for the whole shoreline. The ocean grid is concentrated in the
  // surf zone. Its far edge extends beyond the camera's clipping distance.
  const sand=new T.MeshLambertMaterial({color:'#ebce9d'});
  sand.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 beachPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n beachPos=position;');
    shader.fragmentShader='varying vec3 beachPos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 sandUV=beachPos.xz;
      vec2 cell=floor(sandUV*29.);
      float flecks=fract(52.982*fract(dot(cell,vec2(.06711,.00583))));
      float dune=sin(sandUV.x*2.4+sin(sandUV.y*.67)+.22*sin(sandUV.y*3.1));
      float shore=smoothstep(0.,12.,sandUV.x+1180.+sin(sandUV.y*.17));
      diffuseColor.rgb*=mix(vec3(.55,.60,.62),vec3(1.),shore);
      diffuseColor.rgb*=1.+.032*dune+(.19*flecks-.095)*(1.-smoothstep(.3,1.6,fwidth(sandUV.x)*29.));
    `);
  };
  const flat=new T.PlaneGeometry(80,800).rotateX(-PI/2).translate(-1140,.04,260);
  const strand=new T.Mesh(flat,sand);strand.receiveShadow=true;beach.add(strand);
  const grid=new T.PlaneGeometry(1,2200,112,324).rotateX(-PI/2);
  const p=grid.attributes.position;
  for(let i=0;i<p.count;i++){
    const u=.5-p.getX(i),z=p.getZ(i)/1100;
    p.setXYZ(i,-1176-94*u-1550*u**9,0,260+z*595+z**5*505);
  }
  const water=new T.MeshBasicMaterial({side:T.DoubleSide});
  water.onBeforeCompile=shader=>{
    shader.uniforms.tide=clock;shader.uniforms.evening=dimming;
    shader.vertexShader='uniform float tide; varying vec3 wavePos;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float d=-position.x-1180.;
      float phase=.39*d+tide*1.55+.45*sin(position.z*.078);
      float swell=.5+.5*cos(phase);
      float wash=smoothstep(0.,8.,d);
      transformed.y=mix(.46+.145*d+.35*cos(phase),-.35+1.42*swell*swell+.13*sin(position.z*.19+tide),wash);
      wavePos=transformed;
    `);
    shader.fragmentShader='uniform float tide, evening; varying vec3 wavePos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float d=-wavePos.x-1180.;
      float z=wavePos.z;
      float phase=.39*d+tide*1.55+.45*sin(z*.078);
      float ripple=sin(z*1.8+d*1.3+tide)*sin(d*3.2-tide+sin(z*1.14));
      float grain=.5+.5*sin(z*6.+sin(d*2.+z)+tide)*sin(5.*d-z*2.+tide*.8);
      float line=.5+.5*cos(phase+.25*ripple);
      vec3 sea=mix(vec3(.049,.46,.43),vec3(.009,.093,.16),smoothstep(-3.,72.,d));
      sea*=.85+.23*line+.17*ripple;
      float foam=max(smoothstep(.79,1.,line+.105*ripple)*(.35+.65*grain),1.-smoothstep(-3.,.5,d+.45*ripple));
      sea=mix(sea,vec3(.9,1.,.97),foam*(1.-smoothstep(28.,84.,d)));
      vec3 viewToCoast=normalize(cameraPosition-wavePos);
      float path=smoothstep(.905,.998,dot(normalize(viewToCoast.xz+vec2(.0001)),vec2(.943,.332))+.019*ripple);
      sea+=vec3(1.,.76,.46)*path*(.14+1.8*smoothstep(.70,.98,grain));
      diffuseColor.rgb=sea*mix(vec3(1.),vec3(.42,.32,.47),evening)+vec3(.22,.095,.035)*path*evening;
    `);
  };
  beach.add(new T.Mesh(grid,water));

  const paint=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const white='#fff2d6',blue='#3199ad',red='#e45437',wood='#906849',ink='#18394a';
  const colors=[red,blue,'#f3ba41','#25847a','#c35a78'];
  let parts=[];
  function piece(geo,tint,x,y,z){
    geo.deleteAttribute('uv');geo.translate(x,y,z);
    const c=new T.Color(tint),rgb=new Float32Array(3*geo.attributes.position.count);
    for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i);
    geo.setAttribute('color',new T.BufferAttribute(rgb,3));
    parts.push(geo.index ? geo.toNonIndexed():geo);
  }
  const box=(x,y,z,w,h,l,color)=>piece(new T.BoxGeometry(w,h,l),color,x,y,z);
  const oval=(x,y,z,w,h,l,color)=>piece(new T.SphereGeometry(1,9,6).scale(w,h,l),color,x,y,z);
  function pole(x,y,z,a,b,c,r,color){
    const dir=V(a-x,b-y,c-z),geo=new T.CylinderGeometry(r,r,dir.length(),7);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),dir.normalize()));
    piece(geo,color,(x+a)/2,(y+b)/2,(z+c)/2);
  }
  function flush(name){
    const obj=new T.Mesh(mergeGeometries(parts),paint);parts=[];
    obj.name=name;obj.castShadow=obj.receiveShadow=true;props.add(obj);return obj;
  }
  const block=(x,z,w,d)=>obstacles.push({minX:x-w,maxX:x+w,minZ:z-d,maxZ:z+d});
  // Timber rails frame the road end without obstructing the turnaround.
  for(const side of [-1,1]){
    const z=30+side*6.5;
    for(let x=-1101;x<=-1083;x+=3){
      box(x,.54,z,.22,1.08,.22,wood);
      box(x,1.03,z,.23,.09,.23,'#ffebcc');
      if(x<-1083)pole(x,.82,z,x+3,.82,z,.065,wood);
    }
    block(-1092,z,9.1,.12);
  }
  for(const z of [21,25])box(-1100,1.5,z,.2,3,.2,wood);
  box(-1100,2.25,23,.26,1.52,5.4,'#15464a');
  block(-1100,23,.16,2.7);
  const panel=document.createElement('canvas');panel.width=768;panel.height=208;
  const ctx=panel.getContext('2d');
  ctx.fillStyle='#15464a';ctx.fillRect(0,0,768,208);
  ctx.textAlign='center';ctx.fillStyle='#ffc472';ctx.font='bold 34px sans-serif';
  ctx.fillText('E N C I N I T A S    /    C A',384,60);
  ctx.fillStyle='#fff4da';ctx.font='bold 78px Georgia';ctx.fillText('Moonlight Beach',384,151);
  const tex=new T.CanvasTexture(panel);tex.colorSpace=T.SRGBColorSpace;
  const nameplate=new T.Mesh(new T.PlaneGeometry(5.32,1.46),new T.MeshBasicMaterial({map:tex}));
  nameplate.rotation.y=Math.PI/2;nameplate.position.set(-1099.86,2.25,23);props.add(nameplate);
  // Raised lifeguard hut, crossed timber braces, wraparound rails, pennant.
  for(const x of [-1149,-1145])for(const z of [13,17]){
    box(x,1.34,z,.21,2.7,.21,wood);
    pole(x,.24,z,x,2.53,30-z,.086,wood);
    pole(x,2.63,z,x,3.61,z,.041,white);
    pole(x,3.61,z,x,3.61,30-z,.042,white);
    pole(x,3.61,z,-2294-x,3.61,z,.042,white);
  }
  box(-1147,2.6,15,4.75,.24,4.75,white);
  box(-1147,3.24,15,3.3,1.15,3.3,blue);
  box(-1147,4.2,15,3.24,.92,3.24,ink);
  for(let i=-1;i<=1;i++)for(const s of [-1,1]){
    box(-1147+i*1.62,4.2,15+s*1.62,.075,1,.075,white);
    box(-1147+s*1.62,4.2,15+i*1.62,.075,1,.075,white);
  }
  box(-1147,4.8,15,4.4,.22,4.4,white);
  box(-1147,4.98,15,4.25,.16,4.25,red);
  for(const s of [-1,1]){
    box(-1147,3.23,15+s*1.665,.8,.23,.04,white);
    box(-1147,3.23,15+s*1.665,.23,.8,.04,white);
  }
  pole(-1146,4.98,15,-1146,7.25,15,.045,white);
  box(-1146,6.82,15.69,.04,.69,1.38,'#f6bc25');
  for(let i=0;i<12;i++)box(-1144.62+i*.31,2.44-i*.21,15,.35,.19,1.54,wood);
  block(-1147,15,2.4,2.4);block(-1142.65,15,1.95,.8);
  // Volleyball court and woven net.
  for(const s of [-1,1]){
    box(-1128+s*4,.063,61,.07,.026,16,blue);
    box(-1128,.063,61+s*8,8,.026,.07,blue);
    box(-1128+s*4.6,1.32,61,.15,2.64,.15,'#f9b348');
  }
  for(let i=0;i<=9;i++)box(-1128,1.49+i*.11,61,9.2,i===9?.08:.014,.012,i===9?white:ink);
  for(let i=0;i<=46;i++)box(-1132.6+i*.2,1.99,61,.013,1,.014,ink);
  block(-1128,61,4.6,.09);
  function person(x,y,z,tint,crouch=false){
    const skin=['#bd7654','#754331','#e5a479'][Math.floor(rand()*3)];
    const hip=y+(crouch?.56:.85);
    for(const s of [-1,1]){
      const k=z+s*(crouch?.34:.19);
      pole(x,hip,z+s*.08,x+.11,y+.38,k,.085,skin);
      pole(x+.11,y+.38,k,x,y+.075,k,.07,skin);
      pole(x,hip+.46,z+s*.18,x+.15,hip+.19,z+s*(crouch?.78:.36),.061,skin);
    }
    oval(x,hip+.25,z,.18,.37,.25,tint);
    oval(x,hip,z,.17,.16,.23,ink);
    oval(x,hip+.75,z,.143,.187,.147,skin);
    oval(x,hip+.855,z,.15,.102,.152,'#473029');
  }
  person(-1129,.05,56,blue);person(-1126,.05,65,red);
  oval(-1129,.19,54,.14,.14,.14,white);
  for(let j=0;j<27;j++){
    const x=-1159+rand()*37,z=-116+j*12.4+rand()*4;
    if(Math.abs(z-30)<8 || Math.abs(z-15)<6 || Math.abs(z-61)<11)continue;
    const shade=colors[j%colors.length];
    pole(x,.04,z,x,2.39,z,.037,white);
    for(let i=0;i<12;i++){
      const a=i*PI/6;
      piece(new T.CylinderGeometry(.035,1.62,.64,2,1,true,a,PI/6),i%2?white:shade,x,2.12,z);
    }
    box(x,.063,z+.66,2.1,.025,.86,shade);
    box(x-.8,.082,z+.66,.18,.015,.86,white);
    person(x-.64,.05,z-1,colors[(j+2)%5],j%2===0);block(x,z,.21,.21);
  }
  flush('Guard tower, sun umbrellas and volleyball');
  const riders=[];
  for(let i=0;i<6;i++){
    oval(0,0,0,.325,.088,1.32,colors[i%5]);person(0,.078,0,ink,true);
    const rider=flush('Surfer');rider.castShadow=false;riders.push(rider);
  }
  function update(time,dusk){
    beach.visible=state.x < -620;
    if(!beach.visible)return;
    props.visible=state.x < -840 && state.z<480;
    clock.value=time;dimming.value=state.twilight??(dusk?1:0);
    if(!props.visible)return;
    riders.forEach((r,i)=>{
      const z=-62+37*i+sin(time*.21+i)*13;
      const d=12+i%3*8+sin(time*.32+i)*3;
      const phase=.39*d+time*1.55+.45*sin(z*.078);
      const y=-.35+1.42*(.5+.5*cos(phase))**2+.13*sin(z*.19+time);
      r.position.set(-1180-d,y+.028,z);
      r.rotation.set(.1*sin(phase),.42*sin(time*.21+i),.2*sin(phase));
    });
  }
  update(state.time||0,false);
  return {update};
}
