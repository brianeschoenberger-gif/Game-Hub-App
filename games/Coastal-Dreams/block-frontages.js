// Local ground-level details. All dimensions are metres and all materials
// are batched before rendering. Utility and driveway positions are illustrative.
export function buildFrontages({T,scene,center,heightAt,lots,concrete,obstacles}) {
  const unitBox=new T.BoxGeometry(), round=new T.CylinderGeometry(1,1,1,10);
  const posts=new T.CylinderGeometry(.69,1,1,12);
  const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.86});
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
  function part(shape,col,x,y,z,w,h,d,q) {
    const {pos,rgb,uv}=batch(paint);
    color.set(col);
    matrix.compose(temp.set(x,y,z),q||rot.identity(),new T.Vector3(w,h,d));
    const index=shape.index;
    for(let i=0;i<index.count;i++) {
      const j=index.getX(i);
      temp.fromBufferAttribute(shape.attributes.position,j).applyMatrix4(matrix);
      pos.push(temp.x,temp.y,temp.z);
      const k=shape.attributes.normal.getY(j)<-.3?.52:1;
      rgb.push(color.r*k,color.g*k,color.b*k);
      uv.push(0,0);
    }
  }
  const box=(...args)=>part(unitBox,...args);
  function beam(a,b,r,c,shape=round) {
    const v=new T.Vector3().subVectors(b,a);
    const mid=a.clone().lerp(b,.5);
    part(shape,c,mid.x,mid.y,mid.z,r,v.length(),r,rot.setFromUnitVectors(up,v.normalize()));
  }
  function sag(a,b,dip,r) {
    let p=a;
    for(let j=1;j<=14;j++){
      const t=j/14,next=a.clone().lerp(b,t);
      next.y-=4*t*(1-t)*dip;
      beam(p,next,r,'#303032');
      p=next;
    }
  }
  // Poles, crossarms, transformer cans and low, separately tensioned service lines.
  const poles=[18,60,101,140,184,224,268,310].map((z,i)=>{
    const x=center(z)-6.66, y=heightAt(x,z);
    const high=y+9.04+(i%3)*.31;
    const at=(a,b,c=0)=>new T.Vector3(x+a,high+b,z+c);
    part(posts,'#785b40',x,(y+high)/2+.18,z,.196,high-y+.84,.196);
    box('#8c6948',x,high,z,3.02,.161,.15);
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
    for(const h of [1,1.32])box('#d69c4b',x+.16,y+h,z,.064,.064,.22);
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
      box(masonry?'#d8c6ab':'#68553f',p.x,p.y,z,wide,height+.22,wide);
      if(masonry)box('#f3dfbf',p.x,p.y+height/2+.14,z,.36,.064,.36);
      if(j===pieces)break;
      const q=at(z+step,height/2);
      if(masonry){
        box('#c9b494',p.x,(p.y+q.y)/2-.09,z+step/2,.22,height+.12,step);
        box('#ebdac1',p.x,(p.y+q.y)/2+height/2-.014,z+step/2,.26,.069,step);
      } else {
        for(const h of [.19,height-.12])beam(at(z,h),at(z+step,h),.087,'#6a5140',unitBox);
        const colors=palettes[style%3];
        if(kind===1){
          for(let k=0;k<6;k++){
            const a=at(z,.134+k*.15),b=at(z+step,.134+k*.15);
            a.x-=side*.064;b.x-=side*.064;
            beam(a,b,.115,colors[k%3],unitBox);
          }
        } else if(kind===3) {
          for(let k=0;k<12;k++){
            const n=at(z+(k+.5)*step/12,height/2-.04);
            box(colors[Math.floor(rand()*3)],n.x-side*.076,n.y,n.z,.054,height+.084+rand()*.06,step/12-.014);
          }
        }
      }
    }
    const a=at(z0,0),b=at(z1,0);
    obstacles.push({minX:Math.min(a.x,b.x)-.095,maxX:Math.max(a.x,b.x)+.095,minZ:z0,maxZ:z1,height:height+.12});
  }
  for(const lot of lots) {
    const {x,z,side,width,depth,style,garageZ,player}=lot;
    const front=x-side*depth/2;
    if(player){
      ramp(garageZ,1,x-7.07,4.31,'#c5b9a8');
      ramp(128.35,1,x-8.06,1.38,'#d3c9b4',true);
      continue;
    }
    const driveWidth=Math.min(4.85,width-2*Math.abs(z-garageZ)-.1);
    ramp(garageZ,side,front+side*.07,driveWidth,style%3?'#ede2cd':'#c6c4bf');
    const dir=garageZ<z?1:-1, start=garageZ+dir*3.08, end=z+dir*width*.49;
    if(style!==0 && style!==6)fence(side,Math.min(start,end),Math.max(start,end),style,7.03+.1*style);
    const zz=start-dir*.31, xx=center(zz)+side*6.84, yy=heightAt(xx,zz);
    box('#695745',xx,yy+.52,zz,.115,1.17,.12);
    box('#7c6d58',xx-side*.09,yy+.99,zz,.51,.091,.16);
    box(['#506565','#4a4943','#d9d8d0'][style%3],xx-side*.09,yy+1.14,zz,.49,.232,.243);
    box('#ba4e31',xx-side*.16,yy+1.26,zz+.135,.044,.17,.031);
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
    mesh.castShadow=m===paint;
    mesh.name=m===paint?'Fences and overhead utilities':'Graded driveways';
    scene.add(mesh);
  }
  for(const g of [unitBox,round,posts])g.dispose();
}
