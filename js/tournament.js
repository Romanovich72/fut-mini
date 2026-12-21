const TOURNAMENT_MODIFIERS={
 atk_boost:{name:"Ударная атака",effect:"+10% к шансу забить",icon:"goal"},
 def_boost:{name:"Железная защита",effect:"−15% к шансу пропустить",icon:"shield"},
 rating_boost:{name:"Командный дух",effect:"+3 к рейтингу команды",icon:"power"},
 coins_boost:{name:"Премиальные",effect:"+40% монет за матч",icon:"coin"},
 xp_boost:{name:"Опыт турнира",effect:"+10 XP своим картам за матч",icon:"bolt"},
 extra_booster:{name:"Счастливый билет",effect:"+1 бустер за победу в финале",icon:"gift"}
};
function readModifiers(run){
 const empty={modifiers:[],pendingModifierChoices:null};
 if(!run?.stage || run.prize)return empty;
 const valid=id=>typeof id==="string" && Object.hasOwn(TOURNAMENT_MODIFIERS,id);
 const modifiers=Array.isArray(run.modifiers)?[...new Set(run.modifiers.filter(valid))].slice(0,run.stage):[];
 const pair=run.pendingModifierChoices;
 const pending=modifiers.length<run.stage && Array.isArray(pair) && pair.length===2 &&
  pair[0]!==pair[1] && [...pair].every(id=>valid(id) && !modifiers.includes(id));
 return {modifiers,pendingModifierChoices:pending?pair.slice():null};
}
function roundModifiers(run,final){
 if(final)return readModifiers(null);
 const modifiers=run.modifiers||[];
 const pool=Object.keys(TOURNAMENT_MODIFIERS).filter(id=>!modifiers.includes(id));
 const first=pick1(pool);
 return {modifiers,pendingModifierChoices:[first,pick1(pool.filter(id=>id!==first))]};
}
function hasModifier(run,key){
 return !!run?.modifiers?.includes(key);
}
function tournamentRating(run){
 return hasModifier(run,"rating_boost")?3:0;
}
function chooseModifier(mode,id){
 if(busy || trainingOpen || !["draft","gauntlet"].includes(mode))return;
 const run=S[mode];
 if(!run?.pendingModifierChoices?.includes(id) || run.prize)return;
 const updated={...run,modifiers:[...run.modifiers,id],pendingModifierChoices:null};
 const next={...S,[mode]:updated};
 if(!save(next))return;
 if(mode==="gauntlet" && gauntletDrafts.has(run))gauntletDrafts.set(updated,gauntletDrafts.get(run));
 S=next;
 cup(mode);
}
function modifierPanel(mode,run){
 const badges=(run.modifiers||[]).map(id=>{
  const mod=TOURNAMENT_MODIFIERS[id];
  return `<span title="${mod.effect}">${Album.icon(mod.icon)} ${mod.name}</span>`;
 }).join("");
 const choices=run.pendingModifierChoices;
 return (badges?`<div class="mod-badges">${badges}</div>`:"")+(choices?`<section class="mod-pick">
  <small>Этап пройден · 1 из 2</small><h3>Выбери усиление</h3>
  <div>${choices.map(id=>{
   const mod=TOURNAMENT_MODIFIERS[id];
   return `<button onclick="chooseModifier('${mode}','${id}')">${Album.icon(mod.icon)}
    <b>${mod.name}</b><span>${mod.effect}</span></button>`;
  }).join("")}</div><p>Действует до конца этого забега.</p></section>`:"");
}
