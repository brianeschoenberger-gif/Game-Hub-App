// Low-water borders and the transition from compacted soil to the road.
// All the flowers and seed heads are real geometry so they retain their
// silhouettes from either end of the block. Build one batch for each side.
export function plantVerges({T,scene,center,heightAt,lots}) {
  let seed=684731;
  const random=()=> (seed=Math.imul(seed,16807)>>>0)/4294967296;
  const circle=Math.PI*2;
  const ground=(x,z)=>heightAt(x,z)-.063;
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1});
  const p=[], colors=[], color=new T.Color();
  function vertex(x,y,z,c,gain) {
    p.push(x,y,z);
    color.set(c).multiplyScalar(gain);
    colors.push(color.r,color.g,color.b);
  }
  function flush(){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.computeVertexNormals();
    const mesh=new T.Mesh(geometry,material);
    mesh.name='Coastal borders';
    mesh.receiveShadow=true;
    scene.add(mesh);
    p.length=colors.length=0;
  }
  // Folded blades, warm straw tips and occasional flowering stalks. Two
  // flower shapes share the same stems and shade as the leaves below.
  const sage=['#52693d','#758d58','#799267'];
  const straw=['#96864d','#b4a373','#808449'];
  function clump(x,z,size,bloom,n,spikes=false){
    const y=ground(x,z);
    const leafy=bloom!==null;
    const leaf=leafy?sage:straw;
    for(let i=0;i<n;i++){
      const angle=i*2.4+x, u=Math.cos(angle), v=Math.sin(angle);
      const d=size*(.04+.27*random()), w=size*(leafy?.061:.021);
      const h=size*(1.05-d/size)*(.56+.52*random());
      const xx=x+u*d, zz=z+v*d, t=h*(.19+.52*random());
      const green=leaf[i%3];
      if(leafy) {
        const mx=xx+u*t*.37, mz=zz+v*t*.37, my=y+h*.58;
        vertex(xx,y-.064,zz,green,.31);
        vertex(mx-v*w,my,mz+u*w,green,.76);
        vertex(mx+v*w,my,mz-u*w,green,1.02);
        vertex(mx+v*w,my,mz-u*w,green,1.02);
        vertex(mx-v*w,my,mz+u*w,green,.76);
        vertex(xx+u*t,y+h*.85,zz+v*t,green,1.34);
      } else {
        vertex(xx-v*w,y-.061,zz+u*w,green,.29);
        vertex(xx+v*w,y-.061,zz-u*w,green,.31);
        vertex(xx+u*t,y+h,zz+v*t,green,1.28);
      }
      if(leafy&&i%4===0){
        const top=y+size*(.83+random()*.44), tx=xx+u*t*.52, tz=zz+v*t*.52;
        vertex(xx-.008,y,zz,green,.52);
        vertex(xx+.008,y,zz+.009,green,.61);
        vertex(tx,top,tz,green,1.04);
        const radius=Math.min(.062,size*.121);
        for(let j=0;j<5;j++){
          const a=j*circle/5+angle, dx=radius*Math.cos(a), dz=radius*Math.sin(a);
          if(spikes) {
            // Tapered lavender spikes, with a paler sunlit tip.
            vertex(tx+dx*.54,top,tz+dz*.54,bloom,.78);
            vertex(tx-.43*dz,top,tz+.43*dx,bloom,1.16);
            vertex(tx+u*.017,top+size*.31,tz+v*.017,bloom,1.61);
          } else {
            const lip=top+radius*(.22+.82*random());
            vertex(tx,top,tz,'#f3a738',1);
            vertex(tx+dx-.58*dz,lip,tz+dz+.58*dx,bloom,1.53);
            vertex(tx+dx+.58*dz,lip,tz+dz-.58*dx,bloom,1.12);
          }
        }
      }
    }
  }
  const blooms=['#e68b34','#917eae','#da7654','#ac89bd',
    '#e6c988','#da7233','#8d7ab3','#9c86ca'];
  for(const side of [-1,1]){
    for(const lot of lots.filter(l=>l.side===side)){
      if(lot.player)continue;
      const {z,width,garageZ,style}=lot;
      const direction=garageZ<z?1:-1;
      const start=garageZ+direction*3.67;
      const length=Math.abs(z+direction*width*.47-start);
      const phase=random()*6.28;
      const spikes=style===1||style===3||style===6||style===7;
      const fenced=style!==0 && style!==6;
      const fence=7.03+.1*style;
      // Keep short roadside flowers in front of slats and fill wider
      // beds with repeating swathes of a single species.
      for(let i=0;i<6.6*length;i++){
        const t=random(), pz=start+direction*t*length;
        const wave=Math.sin(t*9+phase);
        const d=fenced ? 6.45+random()*(fence-6.98) : 6.71+random()*1.34+.19*wave;
        const x=center(pz)+side*d;
        const size=(.2+random()*(fenced?.26:.32))*(1+.18*wave);
        const flower=wave>-.28 && random()<.78;
        clump(x,pz,size,flower?blooms[style]:null,14,spikes);
      }
    }
    // Loose, low grasses along unpaved strips. Keep driveways and the
    // west approach and east postcard clear, with bare soil between.
    for(let i=0;i<390;i++){
      const z=66+random()*128;
      if((side<0&&z>102.7&&z<126)||(side>0&&Math.abs(z-122)<1.75)||
        lots.some(l=>l.side===side&&Math.abs(z-l.garageZ)<3.06))continue;
      const x=center(z)+side*(6.35+random()**2*.46);
      clump(x,z,.072+random()**2*.18,null,8);
    }
    flush();
  }
}
