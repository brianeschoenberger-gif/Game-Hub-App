// Compact, original interpretation of the Coast Highway shopping district.
// World +Z runs south. A single local type atlas serves every sign.
export function createDowntown({T,scene,obstacles,mergeGeometries,state}) {
 const axis=-930,cream='#ffefd2',ink='#153a43',gold='#efac4c',red='#bf4937',tile='#9d5035';
 const shops=['SALT & SAGE','COAST COFFEE','TIDE RECORDS','GOLDEN HOUR','MOONLIGHT SURF','CASA VERDE','SUNDOWN TACOS','CYCLE WORKS','WAVES BOOKS','PACIFIC BAKERY','SAND BAR','CITRUS MARKET'];
 const labels=[...shops,'LA PALOMA','TONIGHT   •   COASTAL DREAMS','E N C I N I T A S','HISTORIC  •  COAST HIGHWAY 101'];
 const atlas=document.createElement('canvas');
 atlas.width=1024;atlas.height=2048;
 const ctx=atlas.getContext('2d');
 ctx.textAlign='center';ctx.textBaseline='middle';
 labels.forEach((label,i)=>{
   const y=i*128;
   ctx.fillStyle=i===12?red:i===13?cream:i===14?'#106573':ink;
   ctx.fillRect(0,y,1024,128);
   ctx.strokeStyle=i===13?red:gold;ctx.lineWidth=4;ctx.strokeRect(9,y+8,1006,112);
   ctx.fillStyle=i===13?ink:cream;
   ctx.font=i===12?'bold 107px Georgia':i===14?'bold 103px Georgia':'bold 82px Arial';
   ctx.fillText(label,512,y+68,960);
 });
 const texture=new T.CanvasTexture(atlas);
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
 const plaster=new T.MeshStandardMaterial({vertexColors:true,roughness:.78});
 const glass=new T.MeshStandardMaterial({color:'#375762',metalness:.32,roughness:.28,emissive:'#ffc277'});
 const signs=new T.MeshBasicMaterial({map:texture});
 const lamps=new T.MeshBasicMaterial({color:'#fff3c6'});
 const groups=[],matList=[plaster,glass,signs,lamps];
 const root=new T.Group();root.name='Downtown Encinitas';scene.add(root);
 let bins;
 function add(geo,color,x,y,z,ry=0,rz=0,material=0){
   const g=geo.index?geo.toNonIndexed():geo;
   if(rz)g.rotateZ(rz);
   if(ry)g.rotateY(ry);
   g.translate(x,y,z);
   if(material===0){
     const rgb=new T.Color(color),array=new Float32Array(g.attributes.position.count*3);
     for(let j=0;j<array.length;j+=3)rgb.toArray(array,j);
     g.setAttribute('color',new T.BufferAttribute(array,3));g.deleteAttribute('uv');
   }
   bins[material].push(g);
 }
 function box(color,x,y,z,w,h,d,material=0,rz=0){
   add(new T.BoxGeometry(w,h,d),color,x,y,z,0,rz,material);
 }
 function label(id,x,y,z,width,height,angle){
   const geo=new T.PlaneGeometry(width,height),uv=geo.attributes.uv;
   for(let i=0;i<uv.count;i++)uv.setXY(i,.005+.99*uv.getX(i),1-(id+.975-.95*uv.getY(i))/16);
   add(geo,null,x,y,z,angle,0,2);
 }
 function solid(x,z,w,d,height){
   obstacles.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,height});
 }
 function batch(z,build,range=240){
   bins=matList.map(()=>[]);
   build();
   const group=new T.Group();groups.push({group,z,range});root.add(group);
   bins.forEach((parts,i)=>{
     if(!parts.length)return;
     const mesh=new T.Mesh(mergeGeometries(parts,false),matList[i]);
     mesh.castShadow=i===0;mesh.receiveShadow=i<2;
     group.add(mesh);
     for(const g of parts)g.dispose();
   });
   bins=null;
 }
 function palm(x,z,h){
   add(new T.CylinderGeometry(.14,.25,h,8),'#805e42',x,h/2,z);
   solid(x,z,.42,.42,h);
   for(let i=0;i<11;i++){
     // Segmented tapered leaves arch over the sidewalks.
     const length=2.5+(i%4)*.34,vertices=[];
     for(let k=0;k<=6;k++){
       const t=k/6,w=.034+.34*Math.sin(Math.PI*t),y=(i%3+1)*.83*t-3.12*t*t+1.8*t;
       vertices.push(-w,y-.12,t*length,0,y,t*length,w,y-.12,t*length);
     }
     const geo=new T.BufferGeometry(),idx=[];
     for(let k=0;k<18;k+=3)for(let j=k;j<k+2;j++)idx.push(j,j+3,j+1,j+1,j+3,j+4,j+1,j+3,j,j+4,j+3,j+1);
     geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(idx);
     const blade=geo.toNonIndexed();blade.computeVertexNormals();
     add(blade,['#456732','#68823e','#52713d'][i%3],x,h,z,i*2.4+h);
   }
 }
 function lamp(x,z){
   add(new T.CylinderGeometry(.054,.097,4.4,7),ink,x,2.3,z);
   add(new T.CylinderGeometry(.24,.16,.53,6),null,x,4.68,z,0,0,3);
   add(new T.ConeGeometry(.34,.29,6),ink,x,5.08,z);
   box(ink,x,.32,z,.31,.5,.31);
 }
 function cafe(x,z,accent){
   for(const dz of [-2,2]){
     add(new T.CylinderGeometry(.6,.6,.09,12),cream,x,.94,z+dz);
     add(new T.CylinderGeometry(.06,.09,2.75,6),ink,x,1.48,z+dz);
     add(new T.ConeGeometry(1.25,.62,9),accent,x,2.69,z+dz);
     for(const s of [-1,1]){
       box('#945a39',x,.57,z+dz+s*.92,.55,.12,.55);
       box(ink,x,.34,z+dz+s*.92,.16,.47,.16);
       box('#945a39',x,.83,z+dz+s*1.16,.55,.52,.07);
     }
     solid(x,z+dz,1.2,2.25,1);
   }
 }
 function storefront(side,z,n,theatre=false){
   const face=axis+17*side,angle=-side*Math.PI/2;
   const width=theatre?18.65:16.5+(n%3)*.65,depth=16+2*(n%4);
   const h=theatre?9.6:n%4===0?8.4:5.2+.26*(n%5);
   const color=theatre?'#f7e0ae':['#ead1ae','#e3e6cf','#e2ae94','#dbe0dd','#b0ccbf','#dfbf87'][n%6];
   const accent=theatre?red:[ink,'#a64e36','#357a75','#ca833c'][n%4];
   const x=face+side*depth/2;
   box(color,x,h/2,z,depth,h,width);
   solid(x,z,depth,width,h);
   box(cream,x,h,z,depth+.36,.24,width+.36);
   box(accent,face-.17*side,h-.28,z,.39,.19,width+.23);
   box('#8d8e84',x,h+.5,z+2,3,.9,2.5);
   for(const s of [-1,1]){
     const dz=z+s*width*.265;
     box(ink,face-side*.045,1.74,dz,.15,2.92,width*.35);
     box(null,face-side*.13,1.74,dz,.055,2.64,width*.327,1);
     box(cream,face-side*.17,1.74,dz,.075,2.8,.095);
     box(cream,face-side*.16,2.68,dz,.075,.07,width*.34);
     box(cream,face-side*.18,1.85,z+s*(width*.5-.38),.43,3.64,.56);
   }
   box(ink,face-side*.09,1.54,z,.22,3,2.35);
   box(null,face-side*.23,1.6,z,.08,2.56,2,1);
   box(gold,face-side*.29,1.51,z,.07,2.9,.087);
   if(theatre){
     // Mission parapet, tile returns, a blade marquee and a lit program panel.
     box(color,face,9.95,z,1.4,.96,8.1);
     box(color,face,10.62,z,1.4,.55,5.6);
     box(cream,face,10.94,z,1.6,.18,6);
     for(const s of [-1,1]){
       box(color,face,9.9,z+s*7,2.6,1.3,2.2);
       add(new T.ConeGeometry(2,1.1,4),tile,face,11.1,z+s*7,Math.PI/4);
       box(tile,face-side*.67,7.48,z+s*6.2,1.55,.22,4.2,0,side*.27);
       for(let j=0;j<3;j++)box(cream,face-side*.14,5.75,z+s*(4.7+j*1.1),.31,2.4,.49);
     }
     box(red,face-side*2,4.01,z,4.15,1.54,11.8);
     label(13,face-side*4.1,4,z,11.6,1.29,angle);
     for(const s of [-1,1])label(12,face-side*2,4,z+s*5.92,3.86,.91,s<0?Math.PI:0);
     for(let k=-11;k<=11;k++)box(null,face-side*4.1,3.28,z+k*.49,.14,.094,.14,3);
     label(12,face-side*.21,7.39,z,8.5,2,angle);
   }else{
     for(let j=0;j<10;j++){
       const stripe=n%2&&j%2?cream:accent;
       const dz=z+(j-4.5)*width*.09;
       box(stripe,face-side*.94,3.48,dz,1.98,.083,width*.09,0,side*.25);
       box(stripe,face-side*1.89,3.12,dz,.08,.28,width*.09);
     }
     label(n%shops.length,face-side*.065,4.36,z,8.85,1.06,angle);
     if(h>7)for(let j=-2;j<=2;j++){
       box(cream,face-side*.11,6.51,z+j*2.92,.24,2.28,1.89);
       box(null,face-side*.26,6.51,z+j*2.92,.08,1.96,1.59,1);
       box(ink,face-side*.34,5.48,z+j*2.92,.43,.13,2);
     }
     if(n%shops.length===1||n%shops.length===9)cafe(face-side*3.29,z,accent);
   }
 }
 function gateway(){
   for(const s of [-1,1]){
     const x=axis+12.75*s;
     solid(x,205,1.35,1.35,8.6);
     box('#dfbd8c',x,4.4,205,1.12,8.8,1.12);
     box(cream,x,1,205,1.4,2,1.4);
     box(ink,x,8.58,205,1.55,.28,1.55);
     box(null,x,9.18,205,.84,1.04,.84,3);
     add(new T.ConeGeometry(1.05,.66,4),tile,x,10.04,205,Math.PI/4);
     for(let i=0;i<8;i++)box(ink,axis+s*(5+i),7.54-.096*i,205,.14,1.48,.3);
     box(ink,axis+s*8.8,6.42,205,8.65,.19,.4,0,-s*.11);
     box(ink,axis+s*8.8,8.16,205,8.65,.17,.4,0,-s*.11);
   }
   box(ink,axis,7.57,205,12.4,2.71,.54);
   for(const face of [-1,1]){
     label(14,axis,7.92,205+.28*face,12.24,1.91,face<0?Math.PI:0);
     label(15,axis,6.64,205+.28*face,8.56,.68,face<0?Math.PI:0);
   }
 }
 // Intersections stay open. Walkable pavement connects the recessed entries.
 for(const side of [-1,1]){
   const cut=side===1?395:30;
   for(const [start,end] of [[-133,cut-12],[cut+12,653]]){
     batch((start+end)/2,()=>{
       box('#d4c7ae',axis+side*13.58,.048,(start+end)/2,7.24,.1,end-start);
       box('#ede3cf',axis+side*10.06,.084,(start+end)/2,.22,.14,end-start);
       for(let z=start+3;z<end;z+=4)box('#aca797',axis+side*13.6,.099,z,7.05,.008,.022);
     },(end-start)/2+200);
   }
   for(let section=-1;section<=5;section++){
     batch(110*section+40,()=>{
       for(let j=0;j<6;j++){
         const i=section*6+j,z=157+(i-8)*19;
         if(z< -116||z>640||Math.abs(z-cut)<22)continue;
         if(i%6!==4)storefront(side,z,side===1?i+20:i+7,side===1&&i===8);
         if(Math.abs(z-205)>8){
           if(i%2===0)palm(axis+side*12.35,z+3.5,8+((i+8)*7%5));
           else lamp(axis+side*12.35,z-1);
         }
       }
     });
   }
 }
 batch(205,gateway);
 function update(time,dusk){
   root.visible=state.x<axis+450;
   if(!root.visible)return;
   const amount=T.MathUtils.clamp(Number(dusk)||0,0,1);
   glass.emissiveIntensity=.045+.65*amount;
   lamps.color.setRGB(1+.8*amount,.91+.51*amount,.64+.19*amount);
   for(const {group,z,range} of groups)group.visible=Math.abs(z-state.z)<range;
 }
 update(0,0);
 return {update};
}
