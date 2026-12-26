const TOURNAMENT_MODIFIERS={
 atk_boost:{name:"Ударная атака",effect:"+10% к шансу забить",icon:"goal"},
 def_boost:{name:"Железная защита",effect:"−15% к шансу пропустить",icon:"shield"},
 rating_boost:{name:"Командный дух",effect:"+3 к рейтингу команды",icon:"power"},
 coins_boost:{name:"Премиальные",effect:"+40% монет за матч",icon:"coin"},
 xp_boost:{name:"Опыт турнира",effect:"+10 XP своим картам за матч",icon:"bolt"},
 extra_booster:{name:"Счастливый билет",effect:"+1 бустер за победу в финале",icon:"gift"}
};
function readModifiers(run,starter=false){
 const empty={modifiers:[],pendingModifierChoices:null};
 if(!run || run.prize)return empty;
 const limit=run.stage+Number(starter);
 if(!limit)return empty;
 const valid=id=>typeof id==="string" && Object.hasOwn(TOURNAMENT_MODIFIERS,id);
 const modifiers=Array.isArray(run.modifiers)?[...new Set(run.modifiers.filter(valid))].slice(0,limit):[];
 const pair=run.pendingModifierChoices;
 const pending=modifiers.length<limit && Array.isArray(pair) && pair.length===2 &&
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
  return `<span title="${escapeHtml(mod.effect)}">${Album.icon(mod.icon)} ${escapeHtml(mod.name)}</span>`;
 }).join("");
 const choices=run.pendingModifierChoices;
 return (badges?`<div class="mod-badges">${badges}</div>`:"")+(choices?`<section class="mod-pick">
  <small>${run.stage===0?"Старт драфта":"Этап пройден"} · 1 из 2</small><h3>Выбери усиление${run.stage===0?" для первого матча":""}</h3>
  <div>${choices.map(id=>{
   const mod=TOURNAMENT_MODIFIERS[id];
   return `<button onclick="chooseModifier('${mode}','${id}')">${Album.icon(mod.icon)}
    <b>${escapeHtml(mod.name)}</b><span>${escapeHtml(mod.effect)}</span></button>`;
  }).join("")}</div><p>Действует до конца этого забега.</p></section>`:"");
}

// On file:// another tab can still read the old localStorage value just after
// the action lock is released. Mark the spent revision in the browser as well.
// No extra save key. Only the last marker is held, and callers never queue on it.
let releaseRewardMarker=null;
function clearRewardMarker(){
 releaseRewardMarker?.();
 releaseRewardMarker=null;
}
window.addEventListener("pagehide",clearRewardMarker);
function withTournamentLock(action,commit){
 if(!navigator.locks)return commit();
 return navigator.locks.request(KEY+"-"+action,()=>{
  const rev=S.rev;
  return new Promise((resolve,reject)=>{
   navigator.locks.request(KEY+"-reward-"+rev,{ifAvailable:true},lock=>{
    if(S.rev!==rev)return resolve();
    if(!lock){
     toast("Награда уже выдана в другой вкладке. Обнови страницу.");
     return resolve();
    }
    commit();
    resolve(); // Finish the action without waiting for the marker to expire.
    if(S.rev===rev)return;
    clearRewardMarker();
    return new Promise(release=>{releaseRewardMarker=release});
   }).catch(reject);
  });
 });
}

// A queued Web Lock may outlive an import or reset. Its finally must not
// unlock another claim made by the new club.
let claimingDraftPack=false,claimingGauntletPack=false,packSession=0;
function resetTournamentClaims(){
 packSession++;
 clearRewardMarker();
 claimingDraftPack=claimingGauntletPack=false;
}
async function claimTournamentPack(mode){
 if(mode!=="draft" && mode!=="gauntlet")return;
 const draft=mode==="draft",run=S[mode],session=packSession;
 const available=()=>session===packSession && S[mode]===run && run?.prize &&
  !busy && !trainingOpen && !fatalInProgress();
 if(!available() || (draft?claimingDraftPack:claimingGauntletPack))return;
 function setClaiming(value){
  if(draft)claimingDraftPack=value;
  else claimingGauntletPack=value;
 }
 function claim(){
  if(!available())return;
  const next=packState({[mode]:null});
  const reward=grantPack(draft?"gold":gauntletPrizeDef(run.totalStages).pack,next);
  const earned=earnAchievements(next);
  if(!save(next)){
   const warning=draft && $("#draftPackError");
   if(warning)warning.textContent="Не удалось сохранить выдачу пака. Обнови страницу и проверь приз.";
   return;
  }
  S=next;
  go("shop",true);
  revealGrantedPack(reward,earned);
 }
 setClaiming(true);
 try{
  await withTournamentLock(mode+"-pack",claim);
 }catch(error){
  if(session!==packSession)return;
  if(S[mode]!==run){console.warn("Ошибка показа турнирного пака",error);return}
  const warning=draft && $("#draftPackError");
  const message="Не удалось забрать пак. Обнови страницу и попробуй снова.";
  if(warning)warning.textContent=message;
  else toast(message);
 }finally{
  if(session===packSession)setClaiming(false);
 }
}
