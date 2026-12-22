import {readGarage,awardDirt} from './dirt-garage.js?v=arena1';
import { createDinnerResults, dinnerImpact, dinnerInfo, dinnerInteraction, dinnerJob, homeTiers, updateDinner } from './dinner.js';

// Original neighborhood activities. Fictional game cash; local-only progress.
export function createGameplay(A){
 const {T,scene,state,vehicle,avatar,heightAt,keys,landmarks,center,requestMouse,hud}=A;
 const {audio}=A;
 const {tone,audioUpdate}=audio;
 const storageKey='coastal-dreams-progress-v1';
 const defaults={cash:0,fund:0,completed:0,dinners:0,bestDinner:0,career:0,walks:0,fetches:0,badges:[],bestSurf:0,bestSail:0,outfit:'coastal',skin:'warm',hair:'brunette',paint:'ocean',postcards:[],upgrades:[],firstDrive:false};
 let progress={...defaults,postcards:[],upgrades:[],badges:[]},saveError=false;
 try{const p=JSON.parse(localStorage.getItem(storageKey)||'null');if(p&&p.version===1){for(let key of ['cash','fund','completed','dinners','bestDinner','career','walks','fetches','bestSurf','bestSail'])if(Number.isFinite(p[key]))progress[key]=Math.max(0,Math.floor(p[key]));progress.postcards=Array.isArray(p.postcards)?[...new Set(p.postcards.filter(v=>Number.isInteger(v)&&v>=0&&v<12))]:[];progress.upgrades=Array.isArray(p.upgrades)?p.upgrades.filter(v=>['grip','boost','rack'].includes(v)):[];if(['coastal','sunset','forest','sand'].includes(p.outfit))progress.outfit=p.outfit;if(['warm','fair','tan','deep'].includes(p.skin))progress.skin=p.skin;if(['brunette','sandy','dark','silver'].includes(p.hair))progress.hair=p.hair;if(['ocean','cream','red','slate'].includes(p.paint))progress.paint=p.paint;progress.badges=Array.isArray(p.badges)?p.badges.filter(v=>['first','local','crew','wave','wind','explorer','dream','garage'].includes(v)):[];progress.dirt=p.dirt;progress.firstDrive=p.firstDrive===true}}catch{}
 progress.dirt=readGarage(progress.dirt);
 if(progress.firstDrive)state.step=4;
 const save=()=>{try{localStorage.setItem(storageKey,JSON.stringify({version:1,...progress}))}catch{saveError=true}dispatchEvent(new Event('coastal-progress-change'))};
 const home={...A.base,name:'Home · Golden Road'};
 const family = dinnerJob(home);
 const jobs=[family,
  {id:'supply',title:'Coastal supply run',description:'Pick up at Vons, deliver to the shops, then return to base. Stop in each ring and press E.',reward:650,limit:300,drive:true,stops:[{...landmarks[3],name:'Vons  -  pick up supplies'},{...landmarks[1],name:'Shops  -  deliver supplies'},home]},
  {id:'career',title:'Campus courier',description:'Collect a project packet at the shops, deliver to the academy, then return to base. Clean driving pays a bonus.',reward:500,limit:240,drive:true,stops:[{...landmarks[1],name:'Shops  -  collect project packet'},{...landmarks[2],name:'Academy  -  deliver project packet'},home]},
  {id:'sailor',title:'Neighborhood dog walk',description:'Take your dog to four roadside stops on foot. Get close to each ring; driving will not count. No timer.',reward:350,drive:false,auto:true,stops:[{x:center(85)+7,z:85,name:'Dog walk  -  first sniff stop'},{x:center(150)+7,z:150,name:'Dog walk  -  shady shoulder'},{x:center(225)+7,z:225,name:'Dog walk  -  hilltop sniff'},home]},
  {id:'scout',title:'Coastal scouting',description:'Visit three roadside viewpoints, press E for scouting notes, then return to base. Fictional opportunities.',reward:450,drive:null,stops:[{x:center(105)+7,z:105,name:'Scouting  -  cottage block'},{x:13,z:5,name:'Scouting  -  Melba corner'},{x:center(255)+7,z:255,name:'Scouting  -  upper Golden'},home]}
 ];
 const milestones=[['first','First chapter',()=>progress.firstDrive],['local','Local connection',()=>progress.completed>=3],['crew','Good crew',()=>progress.walks>=1||progress.fetches>=3],['wave','Wave rider',()=>progress.bestSurf>=6000],['wind','Wind reader',()=>progress.bestSail>=6000],['explorer','Neighborhood explorer',()=>progress.postcards.length===12],['dream','Dream builder',()=>progress.fund>=2500],['garage','Garage regular',()=>progress.upgrades.length===3]];
 function awardBadges(){
  const awarded=[];
  for(const [id,title,condition] of milestones){
   if(condition()&&!progress.badges.includes(id)){
    progress.badges.push(id);
    progress.cash+=150;
    awarded.push(title);
   }
  }
  return awarded;
 }
 function checkBadges(){
  const awarded=awardBadges();
  if(!awarded.length)return;
  save();
  notify('Milestone unlocked · '+awarded.join(' + ')+'  +$'+awarded.length*150);
 }
 let active=null,boostCharge=100,boostReady=true,impactCooldown=0,celebrate=0;
 const postcardLocations=[
  [center(73)+7,73],[center(A.driveZ)-7,A.driveZ],[center(176)+7,176],[center(248)+7,248],
  [13,5],[51,11],[-92,18],[-96,89],[-97,191],[34,392],[64,396],[498,395]
 ];
 const collectibles=postcardLocations.map(([x,z],id)=>{let group=new T.Group();group.position.set(x,heightAt(x,z)+1,z);let card=new T.Mesh(new T.BoxGeometry(.55,.36,.045),new T.MeshStandardMaterial({color:'#f0e4c8',roughness:.55,emissive:'#89774b',emissiveIntensity:.16}));group.add(card);let stripe=new T.Mesh(new T.BoxGeometry(.45,.12,.052),new T.MeshStandardMaterial({color:'#6a9cba',roughness:.5}));stripe.position.y=.045;group.add(stripe);let halo=new T.Mesh(new T.TorusGeometry(.45,.018,6,28),new T.MeshBasicMaterial({color:'#a9d8d7',transparent:true,opacity:.7}));halo.rotation.x=Math.PI/2;halo.position.y=-.6;group.add(halo);group.visible=false;scene.add(group);let map=document.createElementNS('http://www.w3.org/2000/svg','circle');map.setAttribute('cx',x);map.setAttribute('cy',z);map.setAttribute('r',4);map.setAttribute('fill','#80c7d4');document.querySelector('#mini').append(map);return {id,x,z,group,map}});
 const outfitColors={coastal:'#536f78',sunset:'#ac6a48',forest:'#4b6954',sand:'#b7a782'},skinColors={warm:'#b98462',fair:'#d5af8c',tan:'#aa7a56',deep:'#6e4c38'},hairColors={brunette:'#49392f',sandy:'#9b7a53',dark:'#292b2b',silver:'#aaa9a1'},paintColors={ocean:'#345666',cream:'#c7c6b5',red:'#86433b',slate:'#4f535a'},shirtMaterials=[],skinMaterials=[],hairMaterials=[],paintMaterials=[];avatar.traverse(o=>{if(o.isMesh&&o.material.color?.getHexString()==='536f78'){o.material=o.material.clone();shirtMaterials.push(o.material)}else if(o.isMesh&&o.material.color?.getHexString()==='b98462'){o.material=o.material.clone();skinMaterials.push(o.material)}else if(o.isMesh&&o.material.color?.getHexString()==='49392f'){o.material=o.material.clone();hairMaterials.push(o.material)}});vehicle.traverse(o=>{if(o.isMesh&&o.material.color?.getHexString()==='345666'){o.material=o.material.clone();paintMaterials.push(o.material)}});function applyStyle(){for(let m of shirtMaterials)m.color.set(outfitColors[progress.outfit]);for(let m of skinMaterials)m.color.set(skinColors[progress.skin]);for(let m of hairMaterials)m.color.set(hairColors[progress.hair]);for(let m of paintMaterials)m.color.set(paintColors[progress.paint])}applyStyle();
 const rack=new T.Group();vehicle.add(rack);for(let side of [-1,1]){const rail=new T.Mesh(new T.BoxGeometry(1.55,.06,.075),new T.MeshStandardMaterial({color:'#404746',metalness:.7,roughness:.3}));rail.position.set(0,1.71,side*.55);rack.add(rail)}let board=new T.Mesh(new T.CapsuleGeometry(.3,1.8,4,16),new T.MeshStandardMaterial({color:'#e8d6ab',roughness:.35}));board.rotation.x=Math.PI/2;board.scale.set(1,1,.18);board.position.set(0,1.82,0);rack.add(board);rack.visible=progress.upgrades.includes('rack');
 const panel=document.createElement('dialog');panel.id='activity-panel';panel.innerHTML='<button id="close-activities" class="quiet">Return to street - J</button><h2>Your coastal chapter</h2><p class="muted">Jobs, ocean adventures and a place to call home.</p><div id="progress-summary"></div><div id="milestones" style="display:flex;flex-wrap:wrap;gap:5px;margin:12px 0"></div><div role="tablist" class="activity-tabs"><button id="jobs-tab" role="tab" aria-controls="jobs-panel">Jobs</button><button id="courses-tab" role="tab" aria-controls="courses-panel">Ocean & home</button><button id="garage-tab" role="tab" aria-controls="garage-panel">Garage & style</button></div><section id="jobs-panel" role="tabpanel"><div id="job-list"></div></section><section id="courses-panel" role="tabpanel" hidden><p class="muted">Separate practice courses and your dream-fund reward.</p><div id="activity-courses"></div></section><section id="garage-panel" role="tabpanel" hidden><h3>Garage & dream fund</h3><div id="style-list"></div><div id="upgrade-list"></div></section><p class="muted">Fictional game cash. Progress stays in this browser. M toggles sound.</p><button id="erase-progress" class="quiet">Reset saved game progress</button><div id="erase-confirm" hidden><p>Erase cash, upgrades and postcards? The tour record is kept.</p><button id="erase-yes">Erase progress</button> <button id="erase-no">Keep progress</button></div>';
 document.body.append(panel);
 const stats=document.createElement('div');stats.id='chapter-stats';document.querySelector('#hud').append(stats);
 const openButton=document.createElement('button');openButton.id='activities-btn';openButton.textContent='J  -  Jobs & garage';document.querySelector('#hud').append(openButton);
 const pulse=document.createElement('div');pulse.id='reward-banner';pulse.setAttribute('role','status');document.body.append(pulse);
 let activeTab='jobs';function selectTab(name){activeTab=name;for(let tab of ['jobs','courses','garage']){panel.querySelector('#'+tab+'-panel').hidden=tab!==name;panel.querySelector('#'+tab+'-tab').setAttribute('aria-selected',String(tab===name));panel.querySelector('#'+tab+'-tab').tabIndex=tab===name?0:-1}}for(let tab of ['jobs','courses','garage']){let button=panel.querySelector('#'+tab+'-tab');button.onclick=()=>selectTab(tab);button.onkeydown=e=>{let list=['jobs','courses','garage'],next=list.indexOf(tab);if(e.key==='ArrowRight')next=(next+1)%3;else if(e.key==='ArrowLeft')next=(next+2)%3;else if(e.key==='Home')next=0;else if(e.key==='End')next=2;else return;e.preventDefault();e.stopPropagation();selectTab(list[next]);panel.querySelector('#'+list[next]+'-tab').focus()};}selectTab('jobs');
 const css=document.createElement('style');css.textContent=`#activity-panel{width:min(720px,94vw);max-height:88vh;overflow:auto;padding:26px}#activity-panel h2{font-size:26px;margin:12px 0}#activity-panel h3{margin-bottom:12px}.muted{color:#b7c9c5;font-size:13px}.job-card{border:1px solid #8fac9d45;border-radius:8px;padding:14px;margin:10px 0;background:#ffffff06}.job-card p{margin:8px 0}.job-card strong{color:#f0d1a0}.job-card button{padding:8px 12px}.quiet{background:#ffffff15;color:#e3e9e4}#chapter-stats{border-top:1px solid #ffffff25;margin-top:14px;padding-top:12px;font-size:12px;color:#bcd9d0;line-height:1.7}#activities-btn{margin-top:10px;width:100%}#reward-banner{position:absolute;left:50%;top:15%;transform:translateX(-50%);background:#14372de8;border:1px solid #e3cb8b;border-radius:10px;padding:16px 25px;text-align:center;font-size:19px;pointer-events:none;display:none}.activity-tabs{display:flex;gap:7px;margin:16px 0}.activity-tabs button{background:#ffffff12;color:#d3e4dd}.activity-tabs button[aria-selected=true]{background:#efd09b;color:#283b35}#job-list{display:grid;grid-template-columns:1fr 1fr;gap:8px}#job-list .job-card{margin:0}#upgrade-list{display:grid;grid-template-columns:1fr 1fr;gap:8px}#hud{padding:16px;max-height:90vh;overflow:auto}#help{font-size:12px}#erase-progress{margin-top:12px}@media(max-width:800px){#hud{right:12px;top:12px;width:235px;padding:12px}#help{max-width:55vw;font-size:10px;left:12px}#minimap{left:12px;bottom:170px}#upgrade-list,#job-list{grid-template-columns:1fr}}`;document.head.append(css);
 function notify(text){if(!state.message.startsWith('Loop complete'))state.message=text;tone(660,.16,.025);celebrate=4;pulse.textContent=text;pulse.style.display='block';hud()}
 function earn(amount,text){progress.cash+=amount;save();notify(text+'  -  +$'+amount+' game cash')}
 function summary(){return `$${progress.cash.toLocaleString()} game cash  -  Dream fund $${progress.fund.toLocaleString()} / $2,500<br>${progress.completed} jobs  -  ${progress.postcards.length}/12 postcards  -  ${progress.walks} dog walks<br>Surf best ${progress.bestSurf} - Sail best ${progress.bestSail}`}
 function homeProgress(){
  const stage=Math.floor(progress.fund/500);
  return `<div class="job-card" style="grid-column:1/-1"><strong>Home on Golden Road</strong>
   <ol style="list-style:none;padding:0;line-height:1.8;font-size:13px">
    ${homeTiers.map((title,i)=>`<li style="color:${i<stage?'#96e7d7':i===stage?'#ffc56d':'#c2d6d2'}">${i<stage?'✓ ':''}$${((i+1)*500).toLocaleString('en-US')} · ${title}</li>`).join('')}
   </ol><button id="deposit-fund" ${stage>=5?'disabled':''}>${stage>=5?'Furnished home unlocked':'Deposit $500'}</button></div>`;
 }
 function renderPanel(){panel.querySelector('#progress-summary').innerHTML=summary();panel.querySelector('#milestones').innerHTML=milestones.map(([id,title])=>'<span style="padding:5px 8px;border:1px solid #ffffff30;border-radius:15px;font-size:11px;color:'+(progress.badges.includes(id)?'#f1d6a0':'#90a9a2')+'">'+(progress.badges.includes(id)?'* ':'')+title+'</span>').join('');panel.querySelector('#job-list').innerHTML=jobs.map(job=>`<div class="job-card"><strong>${job.title}</strong><p>${job.description}</p><span class="muted">$${job.reward} + bonuses${job.limit?'  -  '+job.limit+' seconds':''}</span><br><button data-job="${job.id}" style="margin-top:9px">Start job</button></div>`).join('')+(active?'<button id="cancel-job" class="quiet">Cancel current job</button>':'');panel.querySelectorAll('[data-job]').forEach(button=>button.onclick=()=>start(button.dataset.job));const upgrades=[['grip','Grip tune','$350  -  tighter steering',350],['boost','Boost kit','$600  -  Shift bursts',600],['rack','Surf rack','$250  -  carry your board',250]];panel.querySelector('#upgrade-list').innerHTML=upgrades.map(([id,title,detail,cost])=>`<div class="job-card"><strong>${title}</strong><p class="muted">${detail}</p><button data-upgrade="${id}" ${progress.upgrades.includes(id)?'disabled':''}>${progress.upgrades.includes(id)?'Installed':'Buy  -  $'+cost}</button></div>`).join('')+homeProgress();panel.querySelector('#style-list').innerHTML='<p class="muted">Your avatar and car - free style choices</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'+[['outfit','Outfit',outfitColors],['skin','Skin style',skinColors],['hair','Hair style',hairColors],['paint','Car paint',paintColors]].map(([key,label,palette])=>'<label>'+label+'<select id="'+key+'-select" style="display:block;width:100%;padding:8px;margin:6px 0">'+Object.keys(palette).map(id=>'<option value="'+id+'" '+(progress[key]===id?'selected':'')+'>'+id+'</option>').join('')+'</select></label>').join('')+'</div>';for(let key of ['outfit','skin','hair','paint'])panel.querySelector('#'+key+'-select').onchange=e=>{progress[key]=e.target.value;applyStyle();save()};panel.querySelectorAll('[data-upgrade]').forEach(button=>button.onclick=()=>buy(button.dataset.upgrade));panel.querySelector('#deposit-fund').onclick=()=>deposit();if(active)panel.querySelector('#cancel-job').onclick=()=>{active=null;state.message='Job canceled. Choose your next adventure.';renderPanel()}}
 function open(){if(state.mode==='menu'||state.mode==='results')return;state.mode='activities';audioUpdate();keys.clear();if(document.pointerLockElement)document.exitPointerLock();renderPanel();selectTab(activeTab);panel.showModal()}
 function close(capture=true){if(!panel.open)return;panel.close();state.mode='play';keys.clear();if(capture)requestMouse();hud()}
 function start(id) {
  if(id===family.id)return startDinner();
  const job=jobs.find(j=>j.id===id);
  if(!job)return;
  active={id,index:0,elapsed:0,bumps:0};
  state.tour=null;
  state.waypoint=null;
  state.message=job.title+'  -  follow the gold ring';
  close();
 }
 function startDinner(){
  if(!panel.open && state.mode!=='play')return;
  A.resetDinner();
  active={id:family.id,index:0,elapsed:0,bumps:0,quality:null};
  state.tour=null;
  state.waypoint=null;
  state.message='Dinner for two at El Nopalito. Follow the gold route.';
  if(panel.open)close();
  else hud();
 }
 function dinner(){
  return active?.id===family.id ? dinnerInfo(active,family.stops[active.index],state,vehicle.position) : null;
 }
 const showResults=createDinnerResults(choice=>{
  state.mode='play';
  keys.clear();
  if(choice==='garage'){
   activeTab='garage';
   open();
   panel.scrollTop=0;
   return;
  }
  if(choice==='deposit')deposit();
  if(choice==='replay')startDinner();
  hud();
  requestMouse();
 });
 function finishDinner(quality,bonus){
  // Retire the run before changing modes or crediting its reward.
  active=null;
  progress.completed++;
  progress.dinners++;
  progress.bestDinner=Math.max(progress.bestDinner,quality);
  progress.firstDrive=true;
  progress.cash+=family.reward+bonus;
  const awards=awardBadges();
  save();
  A.exitAtHome();
  state.mode='results';
  state.message='Dinner delivered. Welcome home!';
  keys.clear();
  if(document.pointerLockElement)document.exitPointerLock();
  celebrate=0;
  pulse.style.display='none';
  audioUpdate();
  showResults({base:family.reward,quality,bonus,awards,progress,saveError});
 }
 function buy(id){let cost={grip:350,boost:600,rack:250}[id];if(!cost||progress.upgrades.includes(id))return;if(progress.cash<cost){panel.querySelector('#progress-summary').innerHTML=summary()+'<br>Finish another job or find postcards to afford this.';return}progress.cash-=cost;progress.upgrades.push(id);rack.visible=progress.upgrades.includes('rack');save();checkBadges();renderPanel()}
 function deposit(){
  if(progress.fund>=2500)return;
  if(progress.cash<500){
   panel.querySelector('#progress-summary').innerHTML=summary()+'<br>You need $500 game cash for a deposit.';
   return;
  }
  progress.cash-=500;
  progress.fund+=500;
  const tier=progress.fund/500;
  const awards=awardBadges();
  save();
  dispatchEvent(new CustomEvent('coastal-deposit',{detail:{fund:progress.fund,tier}}));
  if(panel.open)renderPanel();
  notify(homeTiers[tier-1]+' unlocked'+(awards.length?' · +$'+awards.length*150:''));
 }
 function currentJob(){return active?jobs.find(j=>j.id===active.id):null}
 function target(){
  const job=currentJob();
  if(job===family&&!state.driving)return {x:vehicle.position.x,z:vehicle.position.z,name:'Your car'};
  return job?job.stops[active.index]:null;
 }
 function advance(){let job=currentJob();active.index++;if(active.index===job.stops.length){let bonus=(active.bumps===0?100:0)+(job.limit&&active.elapsed<job.limit*.7?100:0),amount=job.reward+bonus;progress.completed++;if(job.id==='career')progress.career++;if(job.id==='sailor')progress.walks++;active=null;earn(amount,job.title+' complete')}else notify('Stop complete  -  next: '+target().name)}
 function interact(){let job=currentJob(),goal=target();
  if(job===family)return dinnerInteraction(active,goal,state,A.sunset,finishDinner);
  if(!job||job.auto||Math.hypot(state.x-goal.x,state.z-goal.z)>18)return false;if(Math.hypot(state.x-goal.x,state.z-goal.z)>12){state.message="Get closer to the gold ring, then press E.";return true;}if(job.drive===true&&!state.driving){if(Math.hypot(state.x-vehicle.position.x,state.z-vehicle.position.z)<4.5)return false;state.message='Bring your car to this stop, then press E.';return true}if(Math.abs(state.speed)>1){state.message='Stop in the ring before handing over the supplies.';return true}advance();return true}
 function impact(){if(impactCooldown>0)return;impactCooldown=1;if(active)active.bumps++;if(active?.id===family.id)dinnerImpact(active,state);audio.impact()}
 function update(dt){impactCooldown=Math.max(0,impactCooldown-dt);celebrate=Math.max(0,celebrate-dt);if(!celebrate)pulse.style.display='none';
  rack.visible=progress.upgrades.includes('rack');
  const job=currentJob();if(job){active.elapsed+=dt;if(job===family)updateDinner(active,job,state,dt);else if(job.limit&&active.elapsed>job.limit){active=null;notify('Time ran out. Open J to retry the job.')}else if(job.auto&&!state.driving&&Math.hypot(state.x-target().x,state.z-target().z)<5){advance()}}
  for(let item of collectibles){let found=progress.postcards.includes(item.id);item.group.visible=!found&&!state.photo;item.map.style.display=found?'none':'';if(found)continue;item.group.rotation.y+=dt*.9;item.group.position.y=heightAt(item.x,item.z)+1+Math.sin(state.time*2+item.id)*.12;if(!state.driving&&!state.photo&&Math.hypot(state.x-item.x,state.z-item.z)<1.5){progress.postcards.push(item.id);earn(75,'Coastal postcard '+progress.postcards.length+'/12');if(progress.postcards.length===12)earn(400,'All twelve postcards found')}}
  const boosting=state.driving&&!state.braking&&keys.has('Shift')&&progress.upgrades.includes('boost')&&boostReady&&boostCharge>0&&state.speed>2;if(boosting){boostCharge=Math.max(0,boostCharge-dt*28);state.speed=Math.min(30,state.speed+dt*13)}else boostCharge=Math.min(100,boostCharge+dt*8);if(boostCharge===0)boostReady=false;if(boostCharge>30)boostReady=true;
  let statusText=summary()+(progress.upgrades.includes('boost')?'<br>Boost '+Math.round(boostCharge)+'%  -  Shift':'')+(saveError?'<br>Browser save unavailable':'');if(stats.innerHTML!==statusText)stats.innerHTML=statusText;
  checkBadges();audioUpdate();
 }
 function objective(){let job=currentJob();if(job===family)return dinner().objective;return job?job.title+'  -  '+(active.index+1)+'/'+job.stops.length+'  -  '+target().name+(job.auto?'':'  -  stop + E'):null}
 function timer(){let job=currentJob();if(job===family)return dinner().timer;return job?job.limit?Math.max(0,Math.ceil(job.limit-active.elapsed))+' s remaining  -  '+(active.bumps===0?'clean-drive bonus available':'finish the route'):'Enjoy the walk  -  no timer':null}
 function key(k) {
  if(k==='j'){if(panel.open)close();else open();return true}
  if(k==='m'){
   state.message=audio.toggle()?'Sound on':'Sound off';
   return true;
  }
  if(k==='c'&&state.driving){
   audio.horn();
   state.message='A friendly beep for the neighborhood.';
   return true;
  }
  return false;
 }
 openButton.onclick=open;panel.querySelector('#close-activities').onclick=close;panel.addEventListener('cancel',e=>{e.preventDefault();close()});panel.querySelector('#erase-progress').onclick=()=>panel.querySelector('#erase-confirm').hidden=false;panel.querySelector('#erase-no').onclick=()=>panel.querySelector('#erase-confirm').hidden=true;panel.querySelector('#erase-yes').onclick=()=>{progress={...defaults,postcards:[],upgrades:[],badges:[]};save();panel.querySelector('#erase-confirm').hidden=true;renderPanel();rack.visible=false;progress.dirt=readGarage();dispatchEvent(new Event('coastal-progress-reset'));applyStyle()};
 return {startDinner,dinner,prompt:()=>dinner()?.prompt??null,firstDriveDone:()=>progress.firstDrive,fund:()=>progress.fund,update,interact,key,impact,returnToStreet:close,reward:earn,recordFetch:()=>{progress.fetches++;save();checkBadges()},garage:()=>progress.dirt,
 selectDirt:(selected,paint)=>{progress.dirt=readGarage({...progress.dirt,selected,paint});save()},
 recordDirt:result=>{const earned=awardDirt(progress.dirt,result);if(earned.length)save();return earned},
 recordCourse:(kind,score)=>{let key=kind==='sail'?'bestSail':'bestSurf';progress[key]=Math.max(progress[key],Math.floor(score));save();checkBadges();return progress[key]},syncAudio:audioUpdate,target,objective,timer,active:()=>!!active,cancel:()=>{active=null},steering:()=>progress.upgrades.includes('grip')?1.2:1,maxSpeed:()=>progress.upgrades.includes('boost')&&keys.has('Shift')&&boostReady&&boostCharge>0?30:22,tourReward:seconds=>earn(250+(seconds<100?100:0),'Neighborhood loop complete'),snapshot:()=>({progress:{...progress},dinner:dinner(),job:active?{...active,title:currentJob().title,target:target()}:null,boost:Math.round(boostCharge),sound:audio.enabled(),nearbyPostcards:collectibles.filter(i=>!progress.postcards.includes(i.id)&&Math.hypot(state.x-i.x,state.z-i.z)<80).map(({id,x,z})=>({id,x,z}))})};
}
