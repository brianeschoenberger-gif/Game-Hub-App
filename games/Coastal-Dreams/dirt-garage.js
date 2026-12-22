// Store stable IDs, keeping the SUV's existing garage palette separate.
export function readGarage(data) {
  const unlocks=['sunset','trophy'].filter(id=>Array.isArray(data?.unlocks)&&data.unlocks.includes(id));
  return {unlocks,paint:unlocks.includes('sunset')&&data.paint==='sunset'?'sunset':'stock',
    selected:data?.selected==='suv'||(data?.selected==='trophy'&&unlocks.includes('trophy'))?data.selected:'monster'};
}

export function awardDirt(garage,{score,clean,hits}){
  const earned=[];
  function grant(id){
    if(!garage.unlocks.includes(id)){garage.unlocks.push(id);earned.push(id)}
  }
  if(score>0)grant('sunset');
  if(clean===3&&hits===2)grant('trophy');
  return earned;
}
