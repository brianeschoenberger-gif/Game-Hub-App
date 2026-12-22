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
  // Folded blades, warm straw tips and occasional flowering stalks.
  function clump(x,z,size,bloom,n){
    const y=ground(x,z);
    const leafy=bloom!==null;
    const leaf=leafy?['#536638','#778b58','#799267']:['#99904e','#b2a560','#7f8648'];
    for(let i=0;i<n;i++){
      const angle=i*2.4+x, u=Math.cos(angle), v=Math.sin(angle);
      const d=size*(.05+.36*random()), w=size*(leafy?.047:.019);
      const h=size*(1.05-d/size)*(.62+.52*random());
      const xx=x+u*d, zz=z+v*d, t=h*(.18+.61*random());
      const green=leaf[i%3];
      vertex(xx-v*w,y-.082,zz+u*w,green,.29);
      vertex(xx+v*w,y-.082,zz-u*w,green,.31);
      vertex(xx+u*t,y+h,zz+v*t,green,1.32);
      if(leafy&&i%3===0){
        const top=y+h*1.16, tx=xx+u*t*.66, tz=zz+v*t*.66;
        vertex(xx-.008,y,zz,green,.52);
        vertex(xx+.008,y,zz+.009,green,.61);
        vertex(tx,top,tz,green,1.04);
        const radius=Math.min(.072,size*.136);
        for(let j=0;j<5;j++){
          const a=j*circle/5+angle, dx=radius*Math.cos(a), dz=radius*Math.sin(a);
          const lip=top+radius*(.2+.69*random());
          vertex(tx,top,tz,bloom,.69);
          vertex(tx+dx-.45*dz,lip,tz+dz+.45*dx,bloom,1.72);
          vertex(tx+dx+.45*dz,lip,tz+dz-.45*dx,bloom,1.23);
        }
      }
    }
  }
  const blooms=['#ce7643','#b2a1d4','#e6c988','#cf725f','#b39ac3'];
  for(const side of [-1,1]){
    for(const lot of lots.filter(l=>l.side===side)){
      const {z,width,garageZ}=lot;
      const direction=garageZ<z?1:-1;
      const start=lot.player?129.95:garageZ+direction*3.66;
      const length=lot.player?10.1:Math.abs(z+direction*width*.5-start);
      const phase=random()*6.28;
      for(let i=0;i<6*length;i++){
        const t=random(), pz=start+direction*t*length;
        const wave=Math.sin(t*8+phase);
        const x=center(pz)+side*(6.45+random()*1.81+.33*wave);
        const size=(.18+random()*.38)*(1+.23*wave);
        const cluster=lot.player?(t>.39&&t<.73||t<.16):wave>.16;
        const tint=blooms[(Math.floor(t*2)+Math.floor(z/6))%blooms.length];
        clump(x,pz,size,cluster&&random()<.74?tint:null,19);
      }
    }
    // Loose, low grasses along unpaved strips. Keep driveways and the
    // pedestrian approach open, with varied runs of bare soil between.
    for(let i=0;i<390;i++){
      const z=66+random()*128;
      if(lots.some(l=>l.side===side&&Math.abs(z-l.garageZ)<2.85)||
        (side>0&&Math.abs(z-128.35)<1.14))continue;
      const x=center(z)+side*(6.4+random()**2*1.04);
      clump(x,z,.072+random()**2*.18,null,8);
    }
    flush();
  }
}
