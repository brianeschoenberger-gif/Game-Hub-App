// Local ground-level details. All dimensions are metres and all materials
// are batched before rendering. Utility and driveway positions are illustrative.
export function buildFrontages({T,scene,center,heightAt,lots,concrete,obstacles}) {
  const unitBox=new T.BoxGeometry(), round=new T.CylinderGeometry(1,1,1,10);
  const posts=new T.CylinderGeometry(.69,1,1,12);
  const arch=new T.CylinderGeometry(1,1,1,12,1,false,0,Math.PI);
  // The cable segments touch end to end. Skip hundreds of internal caps.
  const wire=new T.CylinderGeometry(1,1,1,6,1,true);
  const alongX=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.PI/2);
  const alongZ=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2);
  const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.86});
  // Share the same scan as the houses. Its eight horizontal boards form a
  // small grain atlas for all the cut timber, including the tapered poles.
  const grain=new T.TextureLoader().load('./assets/wood_planks_diff.jpg');
  grain.wrapS=T.RepeatWrapping;
  grain.anisotropy=4;
  grain.colorSpace=T.SRGBColorSpace;
  const timber=new T.MeshStandardMaterial({map:grain,vertexColors:true,roughness:.91});
  timber.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      float grain = texture2D(map,vMapUv).r;
      diffuseColor.rgb*=clamp(grain*5.5,.27,1.9);
    `);
  };
  const slab=concrete.clone();
  slab.vertexColors=true;
  slab.side=T.DoubleSide;
  // Preserve fine aggregate from the concrete scan but neutralize its
  // brown cast so exposed approaches read as worn poured concrete.
  slab.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        vec3 rawSlab=texture2D(map,vMapUv).rgb;
        float stone=dot(rawSlab,vec3(.32,.52,.16));
        diffuseColor.rgb*=vec3(.36+.56*stone);
      #endif
    `);
  };
  const bakes=new Map();
  const up=new T.Vector3(0,1,0), temp=new T.Vector3(), rot=new T.Quaternion();
  const matrix=new T.Matrix4(), color=new T.Color();
  let seed=1078;
  const rand=()=> (seed=seed*48271%2147483647)/2147483647;
  function batch(material) {
    if(!bakes.has(material))bakes.set(material,{pos:[],rgb:[],uv:[]});
    return bakes.get(material);
  }
  function part(shape,col,x,y,z,w,h,d,q,material=paint) {
    const {pos,rgb,uv}=batch(material);
    color.set(col);
    matrix.compose(temp.set(x,y,z),q||rot.identity(),new T.Vector3(w,h,d));
    const index=shape.index;
    const board=material===timber?Math.floor(rand()*8):0;
    const offset=material===timber?rand():0;
    for(let i=0;i<index.count;i++) {
      const j=index.getX(i);
      temp.fromBufferAttribute(shape.attributes.position,j).applyMatrix4(matrix);
      pos.push(temp.x,temp.y,temp.z);
      const k=shape.attributes.normal.getY(j)<-.3?.52:1;
      rgb.push(color.r*k,color.g*k,color.b*k);
      if(material===timber) {
        const p=shape.attributes.position;
        const across=shape===posts?shape.attributes.uv.getX(j)-.5:
          Math.abs(shape.attributes.normal.getX(j))>.5?p.getZ(j):p.getX(j);
        uv.push(offset+p.getY(j)*h*.38,(board+.5+across*.66)/8);
      } else uv.push(0,0);
    }
  }
  const box=(...args)=>part(unitBox,...args);
  const plank=(col,x,y,z,w,h,d)=>part(unitBox,col,x,y,z,w,h,d,null,timber);
  function beam(a,b,r,c,shape=round,material=paint) {
    const v=new T.Vector3().subVectors(b,a);
    const mid=a.clone().lerp(b,.5);
    part(shape,c,mid.x,mid.y,mid.z,r,v.length(),r,rot.setFromUnitVectors(up,v.normalize()),material);
  }
  function sag(a,b,dip,r) {
    let p=a;
    for(let j=1;j<=14;j++){
      const t=j/14,next=a.clone().lerp(b,t);
      next.y-=4*t*(1-t)*dip;
      beam(p,next,r,'#303032',wire);
      p=next;
    }
  }
  // Poles, crossarms, transformer cans and low, separately tensioned service lines.
  const poles=[18,60,101,140,184,224,268,310].map((z,i)=>{
    const x=center(z)-6.66, y=heightAt(x,z);
    const high=y+9.04+(i%3)*.31;
    const at=(a,b,c=0)=>new T.Vector3(x+a,high+b,z+c);
    part(posts,i%2?'#72543c':'#836853',x,(y+high)/2+.18,z,.196,high-y+.84,.196,null,timber);
    beam(at(-1.51,0),at(1.51,0),.157,'#8c6948',unitBox,timber);
    // Galvanized service riser, clamps and the dark creosote at the base.
    part(round,'#483728',x,y+.056,z,.198,.35,.198);
    if(i%2) {
      part(round,'#777670',x+.113,y+1.64,z+.164,.031,3.52,.031);
      for(const h of [.46,1.98,3.32])
        box('#494847',x+.12,y+h,z+.164,.086,.046,.09);
      box('#83827b',x+.12,y+3.53,z+.16,.16,.28,.135);
    }
    for(const s of [-1,1])beam(at(0,-.89),at(s*.85,0),.04,'#655d50',unitBox);
    for(const a of [-1.22,.37,1.22]){
      part(round,'#45433a',x+a,high+.175,z,.054,.21,.054);
      for(const h of [.21,.27,.33])part(round,'#a6afa7',x+a,high+h,z,.095,.036,.095);
    }
    box('#514539',x,high-1.8,z,.29,.18,.32);
    if(i===1||i===3||i===5){
      const xx=x-.47;
      part(round,'#858b87',xx,high-1.27,z,.29,.91,.29);
      for(const h of [-1.71,-.81])part(round,'#616762',xx,high+h,z,.315,.052,.315);
      beam(at(-.47,-.87),at(-.47,-.46),.044,'#3a3530');
      sag(at(-.47,-.46),at(-1.22,.32),.18,.016);
    }
    for(const h of [1,1.32]) {
      box('#473e35',x+.18,y+h,z,.036,.089,.21);
      box('#e6ad52',x+.201,y+h,z,.012,.06,.168);
    }
    obstacles.push({minX:x-.18,maxX:x+.18,minZ:z-.18,maxZ:z+.18,height:high-y+.5});
    return {z,at};
  });
  for(let i=1;i<poles.length;i++) {
    const p=poles[i-1],q=poles[i];
    for(const a of [-1.22,.37,1.22])sag(p.at(a,.34),q.at(a,.34),.72,.019);
    sag(p.at(.12,-1.8),q.at(.12,-1.8),1.04,.035);
    sag(p.at(.13,-2.08),q.at(.13,-2.08),1.12,.014);
  }
  // Subdivide aprons in both directions, keeping their flared street ends
  // level with the asphalt even on differently graded sides of the street.
  function ramp(z,side,end,width,shade,walk=false) {
    const {pos,rgb,uv}=batch(slab);
    const start=5.57, length=(end-center(z))*side-start;
    const steps=Math.max(3,Math.ceil(length/.42)), cols=Math.ceil(width/.48);
    const corners=[];
    for(let i=0;i<=steps;i++){
      const t=i/steps;
      const half=width*.5+(walk?0:.46)*Math.pow(Math.max(0,1-t*length/1.3),2);
      for(let j=0;j<=cols;j++){
        const pz=z+(j/cols*2-1)*half;
        const x=(center(pz)+side*start)*(1-t)+end*t;
        const py=heightAt(x,pz)+.093-.061*Math.sin(t*Math.PI)+.011*t;
        corners.push([x,py,pz]);
      }
    }
    color.set(shade);
    for(let i=0;i<steps;i++) for(let j=0;j<cols;j++){
      const a=i*(cols+1)+j,b=a+cols+1;
      const tone=(1-.16*Math.pow(1-i/steps,4))*(.92+.045*Math.cos(2.4*Math.floor(i/6)));
      for(const idx of [a,a+1,b,b,a+1,b+1]) {
        const [x,y,pz]=corners[idx];
        pos.push(x,y,pz);uv.push(x/3,pz/3);
        rgb.push(color.r*tone,color.g*tone,color.b*tone);
      }
      if(j===0||j===cols-1) {
        // Return the exposed sides to grade rather than leaving floating sheets.
        const i0=j===0?a:a+1,i1=j===0?b:b+1;
        for(const [idx,down] of [[i0,0],[i1,0],[i0,.23],[i1,0],[i1,.23],[i0,.23]]){
          const [x,y,pz]=corners[idx];
          pos.push(x,y-down,pz);uv.push(x/3,(y-down)/3);
          const f=down?.28:.73;
          rgb.push(color.r*f,color.g*f,color.b*f);
        }
      }
      if(i>0&&i%6===0){
        const pts=[a,a+1].map(idx=>new T.Vector3(...corners[idx]));
        beam(pts[0],pts[1],.018,'#685f52',unitBox);
      }
    }
  }
  const palettes=[['#80634a','#926b4b','#866547'],['#797973','#8d8c83','#88877d'],['#9c7154','#966f56','#865f49']];
  function fence(side,z0,z1,style,offset) {
    const kind=style%4, height=[.9,1.03,.58,1.33][kind];
    const pieces=Math.ceil((z1-z0)/1.92);
    if(pieces<1)return;
    const step=(z1-z0)/pieces;
    const at=(z,dy)=>{const x=center(z)+side*offset;return new T.Vector3(x,heightAt(x,z)+dy,z)};
    for(let j=0;j<=pieces;j++){
      const z=z0+j*step, p=at(z,height/2);
      const masonry=kind===2;
      const wide=masonry?.29:.119;
      if(masonry){
        box('#d8c6ab',p.x,p.y,z,wide,height+.22,wide);
        box('#f3dfbf',p.x,p.y+height/2+.14,z,.36,.064,.36);
      } else {
        plank('#68553f',p.x,p.y,z,wide,height+.22,wide);
        box(kind===3?'#49392c':'#554b41',p.x,p.y+height/2+.116,z,.15,.036,.15);
      }
      if(j===pieces)break;
      const q=at(z+step,height/2);
      if(masonry){
        box('#c9b494',p.x,(p.y+q.y)/2-.09,z+step/2,.22,height+.12,step);
        box('#ebdac1',p.x,(p.y+q.y)/2+height/2-.014,z+step/2,.26,.069,step);
      } else {
        for(const h of [.19,height-.12])beam(at(z,h),at(z+step,h),.087,'#6a5140',unitBox,timber);
        const colors=palettes[style%3];
        if(kind===1){
          for(let k=0;k<6;k++){
            const a=at(z,.134+k*.15),b=at(z+step,.134+k*.15);
            a.x-=side*.064;b.x-=side*.064;
            beam(a,b,.115,colors[k%3],unitBox,timber);
          }
        } else if(kind===3) {
          for(let k=0;k<12;k++){
            const t=(k+.5)/12;
            const h=height+.05+.071*Math.sin(t*Math.PI)+rand()*.032;
            const n=at(z+t*step,h/2-.076);
            plank(colors[Math.floor(rand()*3)],n.x-side*.091,n.y,n.z,.048,h,step/12-.011);
          }
          // Short iron straps at the ends of the tongue-and-groove panels.
          if(j===0 || j===pieces-1) for(const h of [.28,height-.22]){
            const end=at(j===0?z+.12:z+step-.12,h);
            box('#433933',end.x-side*.12,end.y,end.z,.018,.057,.24);
          }
        }
      }
    }
    const a=at(z0,0),b=at(z1,0);
    obstacles.push({minX:Math.min(a.x,b.x)-.095,maxX:Math.max(a.x,b.x)+.095,minZ:z0,maxZ:z1,height:height+.12});
  }
  function mailbox(x,z,side,style) {
    const y=heightAt(x,z), face=x-side*.36, mid=x-side*.087;
    const finish=['#536c69','#40474a','#e8e3d9','#31535a','#8d4734'][style%5];
    const post=style%2?'#75563d':'#ac966f';
    plank(post,x,y+.47,z,.117,1.08,.117);
    beam(new T.Vector3(x,y+.68,z),new T.Vector3(x-side*.235,y+.945,z),
      .071,post,unitBox,timber);
    beam(new T.Vector3(x+side*.219,y+.965,z),new T.Vector3(face,y+.965,z),
      .103,post,unitBox,timber);
    // Formed metal hood, inset door, rolled lip and latch. No street numbers.
    box(finish,mid,y+1.091,z,.54,.153,.246);
    part(arch,finish,mid,y+1.167,z,.123,.54,.123,alongX);
    box('#2e3030',face,y+1.091,z,.026,.162,.257);
    part(arch,'#2e3030',face,y+1.167,z,.129,.026,.129,alongX);
    box(finish,face-side*.015,y+1.093,z,.018,.141,.228);
    part(arch,finish,face-side*.015,y+1.163,z,.114,.018,.114,alongX);
    box('#b9b2a2',face-side*.032,y+1.254,z,.059,.025,.054);
    const flagX=mid-side*.041;
    if(style%3===0){
      box('#bc4025',flagX,y+1.247,z+.134,.031,.21,.018);
      box('#d34a2c',flagX+side*.041,y+1.326,z+.134,.11,.062,.02);
    } else box('#b74a35',flagX+side*.078,y+1.145,z+.134,.19,.03,.018);
    box('#a09a91',flagX,y+1.145,z+.15,.041,.041,.017);
  }
  function cart(x,z,side,lid) {
    const y=heightAt(x,z)-.043;
    const plastic='#3b4545';
    box(plastic,x,y+.484,z,.637,.823,.57);
    box('#2c3637',x,y+.872,z,.69,.085,.62);
    box(lid,x,y+.943,z,.736,.078,.653);
    box(lid,x-side*.041,y+.991,z,.577,.033,.555);
    box('#232b2b',x+side*.382,y+.912,z,.065,.053,.56);
    for(const sign of [-1,1]){
      box('#313939',x-side*.322,y+.585,z+sign*.196,.031,.50,.044);
      const axleX=x+side*.267, wheelZ=z+sign*.294;
      part(round,'#202425',axleX,y+.101,wheelZ,.121,.071,.121,alongZ);
      part(round,'#525454',axleX,y+.101,wheelZ,.043,.077,.043,alongZ);
    }
  }
  // A pair set out just off one driveway, another stored up by a garage.
  cart(-11.63,126.44,-1,'#3d728e');
  cart(-11.48,125.59,-1,'#486e4b');
  cart(10.52,101.76,1,'#414847');
  // A cast hydrant at the outer edge of the bungalow's succulent bed.
  {
    const z=141.1,x=center(z)+6.91,y=heightAt(x,z);
    const ochre='#d6983b',dark='#a77333';
    part(round,ochre,x,y+.32,z,.137,.83,.137);
    for(const h of [.053,.64])part(round,dark,x,y+h,z,.203,.052,.203);
    part(posts,ochre,x,y+.724,z,.177,.136,.177);
    part(round,dark,x,y+.814,z,.046,.055,.046);
    for(const s of [-1,1]){
      part(round,ochre,x+s*.176,y+.48,z,.079,.169,.079,alongX);
      part(round,dark,x+s*.247,y+.48,z,.101,.061,.101,alongX);
      part(round,ochre,x+s*.292,y+.48,z,.037,.04,.037,alongX);
    }
    box(dark,x,y+.48,z+.139,.137,.137,.094);
  }
  for(const lot of lots) {
    const {x,z,side,width,depth,style,garageZ,player}=lot;
    const front=x-side*depth/2;
    if(player){
      ramp(garageZ,1,x-7.07,4.31,'#e8e3d9');
      ramp(128.35,1,x-8.06,1.38,'#f1e8d9',true);
      // Finish the existing green letterbox in streetscape.js.
      const bx=x-14.7, by=heightAt(bx,127.2)+1.21;
      box('#244640',bx,by+.149,127.2,.706,.039,.392);
      box('#1d3534',bx-.33,by+.038,127.2,.026,.043,.246);
      box('#b68c56',bx-.35,by+.062,127.2,.047,.022,.26);
      box('#ba482a',bx-.08,by+.064,127.394,.036,.21,.024);
      box('#ce5433',bx-.025,by+.16,127.394,.145,.073,.024);
      continue;
    }
    const driveWidth=Math.min(4.85,width-2*Math.abs(z-garageZ)-.1);
    ramp(garageZ,side,front+side*.07,driveWidth,style%3?'#ede2cd':'#c6c4bf');
    const dir=garageZ<z?1:-1, start=garageZ+dir*3.08, end=z+dir*width*.49;
    if(style!==0 && style!==6)fence(side,Math.min(start,end),Math.max(start,end),style,7.03+.1*style);
    const zz=start-dir*.31;
    mailbox(center(zz)+side*6.84,zz,side,style);
    if(style===3||style===4||style===7){
      const nearest=poles.reduce((p,q)=>Math.abs(p.z-end)<Math.abs(q.z-end)?p:q);
      const landing=new T.Vector3(front+side*.65,heightAt(x,z)+4.25,end-dir*.62);
      beam(landing.clone().add(new T.Vector3(0,-1.57,0)),landing,.042,'#787b76');
      sag(nearest.at(.15,-1.76),landing,.63,.016);
    }
  }
  for(const [m,{pos,rgb,uv}] of bakes){
    const geo=new T.BufferGeometry();
    for(const [key,values,n] of [['position',pos,3],['color',rgb,3],['uv',uv,2]])
      geo.setAttribute(key,new T.Float32BufferAttribute(values,n));
    geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,m);
    mesh.receiveShadow=true;
    mesh.castShadow=m!==slab;
    mesh.name=m===paint?'Utilities and curbside details':m===timber?'Fences and poles':'Graded driveways';
    scene.add(mesh);
  }
  for(const g of [unitBox,round,posts,arch,wire])g.dispose();
}
