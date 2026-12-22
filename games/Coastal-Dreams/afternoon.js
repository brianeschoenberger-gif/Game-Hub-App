// Four minutes of outdoor play from afternoon to twilight. Only the simulation
// advances this clock, so map, pause, interiors and replays cost no daylight.
export function createAfternoon({T, scene, sun, hemisphere, renderer, lightingProfiles, leafMap, state, onDusk}) {
  let elapsed = 0, lit = false;
  const duration = 240;
  const colors = ['#d4dfe6','#edbe97','#a89da5','#ffe1b3','#ffb46c','#ffb06d',
    '#b2d3ff','#adbfff','#dcc6aa','#c79686'].map(c=>new T.Color(c));
  const wind = {value:0};
  const breezy = new Set();
  // Move each spray coherently. A second, shorter wave flutters its tips.
  // The shadow pass uses the same displacement, without instance buffer writes.
  scene.traverse(mesh=>{
    if(!mesh.isInstancedMesh || mesh.material.map!==leafMap)return;
    if(!mesh.customDepthMaterial)mesh.customDepthMaterial=new T.MeshDepthMaterial({
      depthPacking:T.RGBADepthPacking,map:leafMap,alphaTest:mesh.material.alphaTest});
    for(const material of [mesh.material,mesh.customDepthMaterial]){
      if(breezy.has(material))continue;
      breezy.add(material);
      material.onBeforeCompile=shader=>{
        shader.uniforms.coastalWind=wind;
        shader.vertexShader='uniform float coastalWind;\n'+shader.vertexShader.replace('#include <project_vertex>', `
          #ifdef USE_INSTANCING
            vec3 rootPos = instanceMatrix[3].xyz;
            float phase = dot(rootPos.xz, vec2(.46,.28)) + coastalWind * 1.76;
            float gust = .69+.31*sin(.25*phase + coastalWind*.48);
            float sway = .065*sin(phase) + .018*sin(phase*2.2 + 3.1*position.y + coastalWind);
            transformed.xz += vec2(1.,.37)*gust*sway;
          #endif
          #include <project_vertex>`);
      };
    }
  });
  // Blend both original HDR panoramas in linear light. Keep the ordinary
  // background available as a fallback while either texture is loading.
  const uniforms={dayMap:{value:null},duskMap:{value:null},amount:{value:0}};
  const sky=new T.Mesh(new T.BoxGeometry(2,2,2),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms,
    vertexShader:`varying vec3 ray;
      void main(){
        ray=position;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=clip.xyww;
      }`,
    fragmentShader:`#include <common>
      varying vec3 ray;
      uniform sampler2D dayMap, duskMap;
      uniform float amount;
      void main(){
        vec2 coord=equirectUv(normalize(ray));
        vec3 a=texture2D(dayMap,coord).rgb*1.12;
        vec3 b=texture2D(duskMap,coord).rgb*.39;
        vec3 light=mix(a,b,amount);
        float glow=sin(amount*PI)*exp(-6.*abs(normalize(ray).y));
        gl_FragColor=vec4(light*mix(vec3(1.),vec3(1.35,.83,.66),glow),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sky.visible=false;
  sky.frustumCulled=false;
  sky.renderOrder=100;
  scene.add(sky);

  function set(mode){
    lit=mode==='dusk';
    elapsed=lit?duration:0;
    state.twilight=lit?1:0;
  }
  function advance(dt){
    elapsed=Math.min(duration,elapsed+dt);
    state.twilight=T.MathUtils.smoothstep(elapsed,0,duration);
    if(!lit && state.twilight>=.83){lit=true;onDusk()}
  }
  function draw(){
    const f=state.twilight||0, amber=Math.sin(Math.PI*f);
    wind.value=state.time;
    const day=lightingProfiles.day.sky, dusk=lightingProfiles.dusk.sky;
    sky.visible=!!(day && dusk && f>0 && f<1);
    uniforms.dayMap.value=day;
    uniforms.duskMap.value=dusk;
    uniforms.amount.value=f;
    scene.environmentIntensity=.53-.35*f;
    scene.fog.color.lerpColors(colors[0],colors[2],f).lerp(colors[1],.54*amber);
    scene.fog.density=.0035+.001*f;
    sun.color.lerpColors(colors[3],colors[5],f).lerp(colors[4],.65*amber);
    sun.intensity=4.85-3.96*f;
    hemisphere.color.lerpColors(colors[6],colors[7],f);
    hemisphere.groundColor.lerpColors(colors[8],colors[9],f);
    hemisphere.intensity=.72-.19*f;
    renderer.toneMappingExposure=1.01-.10*f;
    return 58-36*f;
  }
  return {set,advance,draw,progress:()=>elapsed/duration};
}
