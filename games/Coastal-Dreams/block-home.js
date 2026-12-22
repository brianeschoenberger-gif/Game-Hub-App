// A pair of low stucco wings, linked by two recessed single garages.
// Coordinates are in metres from the street-facing corner of the front wing.
export function buildBlockHome({T,scene,heightAt,lot,plaster,glazing,obstacles,sceneryLights}) {
  const X=lot.front,Z=lot.z-lot.width/2,Y=heightAt(lot.x,lot.z);
  const wing=10.36,bay=3.05,back=wing+2*bay,depth=lot.depth;
  const cream='#f5eedc',shadow='#443e35',bronze='#433c34',sage='#45665e';
  const painted=new T.MeshStandardMaterial({vertexColors:true,roughness:.72});
  const render=plaster.clone();
  render.vertexColors=true;
  // A thin coat of paint leaves the plaster relief and slight mottling.
  render.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
      'diffuseColor.rgb *= mix(vec3(1.),texture2D(map,vMapUv).rgb*5.4,.29);');
  };
  render.roughnessMap=null;
  render.roughness=.92;
  const lamp=new T.MeshStandardMaterial({color:'#f3e3c2',emissive:'#ffb655',roughness:.43});
  const tiles=new T.MeshStandardMaterial({map:shingles(T),roughness:.96});
  tiles.bumpMap=tiles.map;
  tiles.bumpScale=.006;

  // Flatten each finish into one buffer per upgrade. Views can be changed
  // without rebuilding the site or loading a second set of textures.
  const batches=new Map(),cube=new T.BoxGeometry(),round=new T.CylinderGeometry(.5,.5,1,10);
  const ball=new T.SphereGeometry(.5,8,5);
  const vertex=new T.Vector3(),pose=new T.Object3D(),tint=new T.Color();
  let tier=0;
  function batch(m){
    const key=m.id+'-'+tier;
    if(!batches.has(key))batches.set(key,{m,tier,p:[],uv:[],c:[]});
    return batches.get(key);
  }
  function part(shape,color,x,y,z,w,h,d,rx=0,ry=0,rz=0,m=painted){
    const out=batch(m),a=shape.attributes,ids=shape.index;
    pose.position.set(x,y,z);
    pose.scale.set(w,h,d);
    pose.rotation.set(rx,ry,rz,'YXZ');
    pose.updateMatrix();
    tint.set(color);
    for(let i=0;i<(ids?ids.count:a.position.count);i++){
      const j=ids?ids.getX(i):i;
      vertex.fromBufferAttribute(a.position,j).applyMatrix4(pose.matrix);
      out.p.push(vertex.x,vertex.y,vertex.z);
      const u=a.uv.getX(j),v=a.uv.getY(j),nx=Math.abs(a.normal.getX(j))>.5;
      if(m===render)out.uv.push(u*(nx?d:w)/5,v*h/5);
      else if(m===tiles)out.uv.push(u*w/3.66,v*d/1.6);
      else if(m!==painted&&m!==lamp)out.uv.push(u,v);
      if(m.vertexColors){
        const ao=m===render?(vertex.y<.4?.58:.89):(.94+.10*a.position.getY(j));
        out.c.push(tint.r*ao,tint.g*ao,tint.b*ao);
      }
    }
  }
  const box=(...args)=>part(cube,...args);
  const post=(color,x,y,z,d,h)=>part(round,color,x,y,z,d,h,d);
  const solid=(x1,x2,z1,z2,height=4.6,mesh=null)=>
    obstacles.push({minX:X+x1,maxX:X+x2,minZ:Z+z1,maxZ:Z+z2,height,mesh});
  // Local facade coordinates: u runs along the wall and v projects out.
  function facade(x,z,angle=0){
    const c=Math.cos(angle),s=Math.sin(angle);
    return (tone,u,y,v,w,h,d,m=painted,roll=0)=>
      box(tone,x+c*u-s*v,y,z-s*u-c*v,w,h,d,0,angle,roll,m);
  }
  function windowUnit(face,u,w,base=.93,h=1.39,panes=2,lit=glazing.bungalow,shutters=false){
    const y=base+h/2;
    face(shadow,u,y,.015,w+.16,h+.15,.052);
    face(cream,u,y,.052,w+.122,h+.12,.06);
    face('#4f5049',u,y,.082,w+.024,h+.02,.02);
    face('#ffffff',u,y,.096,w,h,.018,lit);
    for(let j=1;j<panes;j++){
      const center=u-w/2+j*w/panes;
      face('#797870',center+.013,y,.107,.062,h,.026);
      face(cream,center,y,.128,.042,h,.039);
    }
    for(const side of [-1,1]){
      face(cream,u+side*w/2,y,.117,.044,h+.05,.065);
      face(cream,u,y+side*h/2,.118,w+.075,.043,.06);
    }
    face('#b8ac95',u,base-.077,.09,w+.24,.09,.209);
    face(cream,u,base-.043,.112,w+.26,.061,.23);
    face('#f7f2e4',u,base+h+.086,.085,w+.21,.064,.147);
    if(shutters){
      tier=3;
      for(const side of [-1,1]){
        const a=u+side*(w/2+.285);
        face(sage,a,y,.066,.365,h+.105,.095);
        for(let i=-1;i<=1;i++)face('#59796b',a+.117*i,y,.127,.108,h+.065,.042);
        for(const b of [-1,1])face(sage,a,y+b*h*.34,.163,.36,.108,.052);
      }
      tier=0;
    }
  }
  function sconce(x,z,y){
    box(bronze,x,y,z-.086,.159,.32,.15);
    box('#fff8df',x,y,z-.181,.154,.236,.147,0,0,0,lamp);
    for(const s of [-1,1]){
      box(bronze,x,y+s*.15,z-.17,.216,.068,.222);
      box(bronze,x+s*.076,y,z-.255,.018,.27,.02);
    }
    const light=new T.PointLight('#ffbd7b',4.8,4.5,1.86);
    light.position.set(X+x,Y+y,Z+z-.42);
    light.visible=false;
    scene.add(light);
    sceneryLights.push(light);
  }
  function entrance(x,sign){
    const f=facade(x,0);
    box('#aaa08f',x,.127,-.51,1.89,.21,1.09);
    box('#c7baa4',x,.228,-.51,1.91,.042,1.11);
    box('#684733',x,.258,-.413,.803,.023,.44);
    for(let i=-6;i<=6;i++)box('#ad8056',x+i*.059,.271,-.413,.031,.006,.393);
    f(cream,0,1.303,.064,1.2,2.19,.146);
    f(shadow,0,1.294,.139,1.014,2.093,.014);
    for(const renovated of [false,true]){
      tier=renovated?3:-3;
      const coat=renovated?sage:'#864e34',recess=renovated?'#264137':'#563523';
      f(coat,0,1.294,.163,.954,2.035,.036);
      for(const side of [-1,1]){
        f(recess,side*.207,.986,.186,.353,1.182,.012);
        f(coat,side*.207,.986,.199,.298,1.13,.038);
      }
      tier=0;
    }
    f(cream,0,1.94,.195,.738,.47,.04);
    f('#ffffff',0,1.94,.218,.673,.405,.019,glazing.lit);
    for(const s of [-1,1])f(cream,s*.116,1.94,.241,.028,.416,.026);
    f(bronze,sign*.381,1.178,.227,.085,.275,.057);
    part(ball,'#c89a58',x+sign*.381,1.11,-.285,.079,.079,.086);
    sconce(x+sign*.73,0,2.01);
    // Small rain hood and brackets. Renovation extends the shelter in cedar.
    box('#695c50',x,2.57,-.46,1.96,.092,.991,-.12);
    box(cream,x,2.477,-.933,1.98,.13,.089);
    for(const s of [-1,1])box('#8d755d',x+s*.852,2.286,-.34,.091,.113,.858,.56);
    tier=3;
    for(const s of [-1,1]){
      box('#92623f',x+s*1.087,1.31,-1.43,.119,2.46,.119);
      box(cream,x+s*1.087,.36,-1.43,.197,.53,.197);
    }
    box('#86583a',x,2.47,-1.43,2.68,.169,.117);
    for(let i=-4;i<=4;i++)box('#b08053',x+i*.275,2.61,-.91,.082,.133,1.84);
    tier=0;
  }
  function gable(x,y,z,angle,half,rise){
    const c=Math.cos(angle),s=Math.sin(angle),out=batch(painted);
    tint.set('#dfd2b8');
    for(const [a,b] of [[-half,0],[0,rise],[half,0]]){
      out.p.push(x+c*a,y+b,z-s*a);
      const shade=b?.63:.97;
      out.c.push(tint.r*shade,tint.g*shade,tint.b*shade);
    }
    const face=facade(x,z,angle);
    face('#8e806b',0,y+.026,.026,2*half,.083,.05);
    face(cream,0,y+.057,.078,2*half+.063,.108,.097);
    face(cream,0,y+rise*.45,.05,1.175,.46,.112);
    face('#443f37',0,y+rise*.45,.114,1.064,.365,.031);
    for(let i=-2;i<=2;i++)face('#958c7c',0,y+rise*.45+.069*i,.147,1.055,.036,.07);
  }
  function roof(x0,x1,z0,z1,eave,rise,garage=false){
    const half=(z1-z0)/2,mid=z0+half,over=.51,angle=Math.atan2(rise,half);
    const slope=(half+over)/Math.cos(angle),run=x1-x0+.86,x=(x0+x1)/2;
    const y=eave+rise-slope*Math.sin(angle)/2;
    for(const s of [-1,1]){
      const z=mid+s*(half+over)/2;
      box('#ac9984',x,y-.061,z,run,.126,slope,angle*s);
      box('#ffffff',x,y+.021,z,run+.049,.062,slope+.063,angle*s,0,0,tiles);
      for(const end of [x0-.423,x1+.423])
        box(cream,end,y-.094,z,.118,.206,slope+.052,angle*s);
      const edge=mid+s*(half+over);
      box('#796f63',x,eave-.299,edge,run,.194,.09);
      box(cream,x,eave-.252,edge+s*.061,run+.05,.109,.105);
      box('#afa28f',x,eave-.326,edge+s*.05,run+.05,.048,.083);
      box('#998573',x,eave-.18,mid+s*(half+.21),run-.51,.064,.59);
      for(let a=x0+.22;a<x1;a+=.6)box('#b7aa91',a,eave-.251,mid+s*(half+.201),.072,.151,.51,s*angle);
    }
    box('#776a5c',x,eave+rise+.037,mid,run+.135,.112,.225);
    gable(x0,eave-.06,mid,Math.PI/2,half,rise);
    gable(x1,eave-.06,mid,-Math.PI/2,half,rise);
    for(const a of [x0+.18,x1-.18]){
      post('#d1c7b7',a,1.42,z0-.087,.082,2.66);
      box('#cac1b3',a,2.735,z0-.334,.085,.084,.59,-.41);
      for(const h of [.46,1.91])post('#736b5e',a,h,z0-.086,.096,.041);
    }
    if(!garage){
      post('#766a5f',x+.73,eave+rise-.17,mid+1.46,.189,1.12);
      post('#585142',x+.73,eave+rise+.357,mid+1.46,.31,.075);
      box('#786f64',x-2.01,eave+rise-.45,mid+1.84,.602,.247,.66,angle);
    }
  }
  function wall(x0,x1,z0,z1,h){
    const x=(x0+x1)/2,z=(z0+z1)/2;
    for(const renovated of [false,true]){
      tier=renovated?3:-3;
      box(renovated?'#f7f6ee':'#d7cdbd',x,(h+.14)/2,z,x1-x0,h-.14,z1-z0,0,0,0,render);
      tier=0;
    }
    box('#918778',x,.069,z,x1-x0+.055,.326,z1-z0+.05);
    box('#c4b59d',x,.252,z,x1-x0+.033,.083,z1-z0+.032);
    solid(x0,x1,z0,z1,h+1.3);
  }
  for(const [start,sign] of [[0,-1],[back,1]]){
    wall(start,start+wing,0,8.6,3.16);
    roof(start,start+wing,0,8.6,3.2,1.36);
    const end=facade(sign<0?0:depth,4.3,-sign*Math.PI/2);
    windowUnit(end,-2.01,2.57,.822,1.515,3,glazing.lit,true);
    windowUnit(end,2.012,2.052,.963,1.374,2,glazing.bungalow,true);
    const side=facade(start,0);
    windowUnit(side,sign<0?2.32:8.04,2.57,.96,1.345,3,glazing.lit);
    windowUnit(side,5.347,1.52,1.191,1.113);
    const alley=facade(start+wing,8.6,Math.PI);
    windowUnit(alley,2.6,1.85,1.111,1.19);
    windowUnit(alley,7.18,1.11,1.64,.653,2,glazing.day);
    entrance(sign<0?8.2:18.6,sign);
  }
  // Lower, inset connecting roof and the twin roll-up doors underneath.
  wall(wing,back,2.5,8.6,2.921);
  roof(wing+.19,back-.19,2.5,8.6,2.958,.862,true);
  for(const x of [wing+bay/2,back-bay/2]){
    const f=facade(x,2.5);
    f('#ede6d4',0,1.299,.034,2.842,2.46,.112);
    f('#3e362f',0,1.244,.092,2.627,2.315,.04);
    for(let i=0;i<4;i++){
      const y=.413+i*.563;
      f('#c6bbab',0,y,.12,2.55,.549,.044);
      for(let j=0;j<4;j++){
        const a=(j-1.5)*.613;
        f('#998977',a,y,.147,.563,.412,.043);
        f('#e5dccb',a,y,.164,.521,.36,.048);
        if(i===3){
          f('#ffffff',a,y,.193,.449,.276,.023,glazing.day);
          f('#efe9df',a,y,.212,.027,.303,.033);
        }
      }
    }
    f(bronze,0,.132,.153,2.55,.042,.116);
    f(bronze,0,.969,.21,.18,.052,.065);
    tier=4;
    for(let i=0;i<11;i++){
      f(['#b17b52','#ac7049','#bf875a'][i%3],0,.25+i*.149,.243,2.54,.144,.057);
    }
    for(const a of [-.095,.095])f(bronze,a,1.08,.293,.043,.29,.053);
    tier=0;
  }
  sconce(wing+bay,2.5,2.096);

  // Covered walk along the south wall. Leave the path open to pedestrians.
  box('#aa9f8e',depth/2,.047,9.42,depth+.08,.11,1.64);
  for(let i=0;i<depth;i+=1.82)box('#796c56',i,.105,9.42,.013,.008,1.58);
  for(let i=0;i<depth;i+=.153)box(i%.306<.153?'#9a7153':'#91694d',i,.888,10.276,.145,1.855,.045);
  for(let i=0;i<=depth;i+=2.05)box('#78573f',i,.916,10.193,.096,1.92,.099);
  box('#795339',depth/2,1.83,10.252,depth+.23,.074,.149);
  solid(0,depth,10.14,10.34,1.94);
  box('#c1b393',wing+bay,2.48,9.43,bay*2,.078,1.71,.088);
  for(const a of [wing+.06,back-.06]){
    box('#a58262',a,1.25,10.092,.095,2.41,.102);
    solid(a-.06,a+.06,10.027,10.147,2.5);
  }
  // Cedar privacy screen at the end of the drive, with a return behind
  // the outdoor dining area. Keep a gap to walk around to the back.
  for(let i=0;i<14;i++)box(i%3?'#946746':'#8d603f',24.39,.135+i*.136,-7.375,9.34,.122,.07);
  for(let i=0;i<5;i++)box('#6d4a37',19.8+i*2.3,.974,-7.3,.107,2.012,.115);
  solid(19.72,29.064,-7.46,-7.23,2.02);
  // A redwood gate and surf rack beside the back unit.
  for(let i=0;i<26;i++){
    const x=26.094+i*.135;
    box(['#a47453','#8e644b','#99674a'][i%3],x,.961,-1.99,.128,1.92,.068);
  }
  for(const x of [26.01,27.7,29.53])box('#77513e',x,1,-1.99,.105,2.028,.119);
  box('#79543e',27.777,1.937,-1.99,3.66,.083,.123);
  for(const y of [.315,1.61])box('#503d31',27.508,y,-2.046,.36,.058,.047);
  solid(25.97,29.59,-2.084,-1.91,2.05);
  for(const x of [26.01,29.53]){
    for(const z of [-1.82,-.19])box('#875c3b',x,.943,z,.098,1.925,.126);
    for(let i=0;i<12;i++)box('#997153',x,.96,-1.847+i*.153,.076,1.934,.144);
    solid(x-.06,x+.06,-1.93,0,2);
  }
  for(const h of [.36,1.4])box('#764e36',24.236,h,-.114,1.795,.084,.207);
  const hull=new T.SphereGeometry(.5,16,18);
  for(let i=0;i<2;i++){
    const x=23.872+i*.726,angle=i?-.074:.106;
    part(hull,i?'#f1d088':'#497e82',x,1.086,-.255,.563,2.147,.124,.125,0,angle);
    for(let n=0;n<3;n++){
      const y=1.58+n*.067;
      box(cream,x-(y-1.086)*angle,y,-.315+(y-1.086)*.125,.447-n*.024,.032,.024,.125,0,angle);
    }
  }
  hull.dispose();
  // A timber deck, striped parasol and chairs appear with the final deposit.
  tier=5;
  for(let i=0;i<25;i++)box(i%3?'#ad7750':'#bc8360',21.176+i*.185,.103,-2.595,.178,.178,4.77);
  const tx=23.3,tz=-2.75;
  post(bronze,tx,1.55,tz,.057,2.79);
  post('#a56b41',tx,.943,tz,1.48,.083);
  post('#5c5140',tx,.551,tz,.18,.736);
  post('#5c5140',tx,.236,tz,.83,.089);
  const awning=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide});
  for(let i=0;i<12;i++){
    const panel=new T.CylinderGeometry(.066,1,.48,1,1,true,i*Math.PI/6,Math.PI/6);
    part(panel,i%2?'#cb603e':cream,tx,2.637,tz,1.536,1,1.536,0,0,0,awning);
    panel.dispose();
  }
  for(const s of [-1,1]){
    const z=tz+s*1.133;
    box('#476558',tx,.644,z,1.205,.147,.633);
    box('#fcdfaa',tx,.757,z,1.213,.106,.647);
    box('#446457',tx,1.028,z+s*.308,1.2,.735,.108,s*.167);
    for(const x of [tx-.526,tx+.526])for(const dz of [-.236,.236])
      box('#845734',x,.43,z+dz,.086,.5,.08);
  }
  tier=0;
  const levels=[];
  for(const {m,tier,p,uv,c} of batches.values()){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    if(uv.length)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    if(c.length)g.setAttribute('color',new T.Float32BufferAttribute(c,3));
    g.computeVertexNormals();
    const mesh=new T.Mesh(g,m);
    mesh.position.set(X,Y,Z);
    mesh.name='Golden Road duplex';
    mesh.castShadow=m!==lamp;
    mesh.receiveShadow=true;
    scene.add(mesh);
    if(tier)levels.push({mesh,tier});
    if(tier===3&&m===painted)for(const x of [8.2,18.6])for(const s of [-1,1]){
      const postX=x+s*1.087;
      solid(postX-.075,postX+.075,-1.52,-1.34,2.6,mesh);
    }
    if(tier===5&&m===painted)solid(tx-.74,tx+.74,tz-1.49,tz+1.49,2.94,mesh);
  }
  for(const shape of [cube,round,ball])shape.dispose();
  batches.clear();
  function update(fund,dusk){
    for(const {mesh,tier} of levels)
      mesh.visible=tier<0?fund<-tier*500:fund>=tier*500;
    lamp.emissiveIntensity=dusk?2.7:.038;
  }
  update(0,false);
  return {update};
}

// Twelve courses of asphalt tabs, staggered by half a tab. Retain a little
// mineral grain and a darker lower lip as the fine detail mipmaps away.
function shingles(T){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const ctx=canvas.getContext('2d');
  let seed=321;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  ctx.fillStyle='#3b3834';
  ctx.fillRect(0,0,1024,512);
  for(let row=0;row<12;row++){
    for(let i=-1;i<12;i++){
      const x=Math.floor((i+row%2*.5)*1024/12),y=Math.floor(row*512/12);
      const c=Math.round(104+random()*22);
      ctx.fillStyle='rgb('+c+','+(c-8)+','+(c-18)+')';
      ctx.fillRect(x,y,84,40);
      ctx.fillStyle='#231d1645';
      ctx.fillRect(x,y,85,6);
      ctx.fillStyle='#eccdad36';
      ctx.fillRect(x,y+39,84,1);
    }
  }
  for(let i=0;i<88000;i++){
    ctx.fillStyle=i%2?'#ffe8c63a':'#160d0740';
    ctx.fillRect(random()*1024,random()*512,1.8,1.8);
  }
  const map=new T.CanvasTexture(canvas);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=8;
  return map;
}
