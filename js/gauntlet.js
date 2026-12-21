// Only complete lineups go into the save. A partial selection belongs to one stage.
const gauntletDrafts=new WeakMap();
function gauntletPrizeDef(totalStages){
 return totalStages===3?GAUNTLET_PRIZE_3:GAUNTLET_PRIZE_2;
}
function gauntletSize(owned){
 if(owned>=GAUNTLET_MIN_CARDS_3)return 3;
 return owned>=GAUNTLET_MIN_CARDS_2?2:0;
}
function startGauntlet(){
 const totalStages=gauntletSize(Object.keys(S.own).length);
 if(busy || trainingOpen || S.gauntlet || !totalStages)return;
 const gauntlet={...readModifiers(null),totalStages,stage:0,prize:false,usedIds:[],lineup:[],opponent:{...GAUNTLET_RIVALS[0]}};
 const next={...S,gauntlet};
 if(!save(next))return;
 S=next;
 cup("gauntlet");
}
function exitGauntlet(){
 if(busy || trainingOpen || !S.gauntlet || S.gauntlet.prize)return;
 if(!confirm("Завершить эстафету? Пройденные этапы сбросятся. Монеты и опыт за сыгранные матчи сохранятся."))return;
 const next={...S,gauntlet:null};
 if(!save(next))return;
 S=next;
 cup("gauntlet");
}
function gauntletCards(g,exclude=[]){
 const blocked=new Set([...g.usedIds,...exclude]);
 return DB.filter(c=>S.own[c.id] && !blocked.has(c.id)).sort((a,b)=>ovrOf(b)-ovrOf(a));
}
function gauntletSlots(g){
 return gauntletDrafts.get(g) || (g.lineup.length?g.lineup:Array(7).fill(null));
}
function setGauntletLineup(g,lineup,slot){
 if(busy || g!==S.gauntlet || g.prize)return;
 if(lineup.includes(null)){
  gauntletDrafts.set(g,lineup);
 }else{
  if(!validGauntletLineup(lineup,S.own,g.usedIds))return;
  const next={...S,gauntlet:{...g,lineup}};
  if(!save(next))return;
  S=next;
 }
 if(slot!=null)closeM();
 cup("gauntlet");
 const focus=slot==null?".relay-auto":`.relay-slot:nth-child(${slot+1})`;
 $(focus)?.focus({preventScroll:true});
}
function autoGauntlet(){
 const g=S.gauntlet;
 if(!g || g.prize || busy)return;
 const ids=gauntletCards(g).slice(0,7).map(c=>c.id);
 setGauntletLineup(g,ids);
}
function pickGauntlet(slot){
 const g=S.gauntlet;
 if(!g || g.prize || busy || !Number.isInteger(slot) || slot<0 || slot>=7)return;
 const lineup=gauntletSlots(g);
 const options=gauntletCards(g,lineup.filter((id,i)=>i!==slot));
 const box=$("#mbox");
 box.innerHTML=`<div class="relay-picker">
  <h2>Игрок на место ${slot+1}</h2>
  <div class="row">${options.map(c=>`<button type="button" class="card-action" aria-pressed="${c.id===lineup[slot]}"
   aria-label="${c.n}, OVR ${ovrOf(c)}">${card(c)}</button>`).join("")}</div>
  <button class="btn" onclick="closeM()">Отмена</button>
 </div>`;
 const picker=box.firstElementChild;
 picker.querySelectorAll(".card-action").forEach((button,i)=>button.onclick=()=>{
  const updated=lineup.slice();
  updated[slot]=options[i].id;
  setGauntletLineup(g,updated,slot);
 });
 picker.onkeydown=trapPickerFocus;
 openM();
 box.scrollTop=0;
}
function playGauntlet(){
 const g=S.gauntlet;
 if(busy || trainingOpen || !g || g.pendingModifierChoices || g.prize || !validGauntletLineup(g.lineup,S.own,g.usedIds))return;
 stopMatch2d();
 match(null,null,g);
}
function nextGauntletRound(g,win,skipped){
 if(!win || skipped)return null;
 const stage=g.stage+1,prize=stage===g.totalStages;
 return {...g,...roundModifiers(g,prize),stage,prize,usedIds:[...g.usedIds,...g.lineup],lineup:[],
  opponent:prize?null:{...GAUNTLET_RIVALS[stage]}};
}
function gauntletPackButton(){
 return '<button class="btn gold" onclick="claimGauntletPack()">Забрать пак Эстафеты</button>';
}
let claimingGauntletPack=false;
async function claimGauntletPack(){
 const g=S.gauntlet;
 if(busy || trainingOpen || claimingGauntletPack || !g?.prize)return;
 claimingGauntletPack=true;
 const claim=()=>{
  if(S.gauntlet!==g || !g.prize || busy || trainingOpen)return;
  const next=packState({gauntlet:null});
  const reward=grantPack(gauntletPrizeDef(g.totalStages).pack,next);
  const earned=earnAchievements(next);
  if(!save(next))return;
  S=next;
  go("shop",true);
  revealGrantedPack(reward,earned);
 };
 try{
  if(navigator.locks)await navigator.locks.request(KEY+"-gauntlet-pack",claim);
  else claim();
 }catch(error){
  if(S.gauntlet!==g){console.warn("Пак эстафеты сохранён, ошибка показа",error);return}
  toast("Не удалось забрать пак. Попробуй ещё раз.");
 }finally{claimingGauntletPack=false}
}
function gauntletRewards(total){
 const prize=gauntletPrizeDef(total);
 return `<strong>${Album.icon("gift")} ${PACKS[prize.pack].name}</strong>
  <span>${price(prize.coins,"+")} · 1 бустер</span>
  ${prize.tokens && !S.iconPath.claimed?`<span>+${tokenCount(prize.tokens)} «Пути к Кумиру»</span>`:""}`;
}
function gauntletIntro(){
 const owned=Object.keys(S.own).length,total=gauntletSize(owned);
 const missing=GAUNTLET_MIN_CARDS_2-owned;
 const unit={one:"карту",few:"карты",many:"карт"}[new Intl.PluralRules("ru").select(missing)];
 return `<section class="relay">
  <div class="path-heading"><h2>Эстафета составов</h2><strong>${owned} / ${GAUNTLET_MIN_CARDS_2} карт</strong></div>
  <p>На каждый матч собери новую семёрку. Подойдут любые позиции. Сыгравшие карты отдыхают до конца эстафеты.</p>
  <div class="relay-formats">${[2,3].map(n=>`<article class="${n===total?"available":""}">
   <h3>${n}×7 <small>от ${n*7} карт</small></h3>
   ${gauntletRewards(n)}
  </article>`).join("")}</div>
  <p>Вход бесплатный. Поражение или пропуск завершает эстафету без приза за финал.</p>
  ${!total?`<p class="relay-hint">Собери ещё ${missing} ${unit}, чтобы открыть Эстафету 2×7</p>`:""}
  <button class="btn primary kickoff" onclick="startGauntlet()" ${total?"":"disabled"}>Начать эстафету ${total||2}×7</button>
 </section>`;
}
function gauntletPage(){
 const g=S.gauntlet;
 if(!g)return gauntletIntro();
 if(g.prize)return `<section class="relay relay-won">
  <h2>Эстафета ${g.totalStages}×7 выиграна!</h2>
  ${gauntletRewards(g.totalStages)}
  <p>${!S.iconPath.claimed && gauntletPrizeDef(g.totalStages).tokens?"Монеты, бустер и жетоны":"Монеты и бустер"} уже начислены. Осталось открыть пак.</p>
  ${gauntletPackButton()}
 </section>`;
 const lineup=gauntletSlots(g),ready=validGauntletLineup(lineup,S.own,g.usedIds);
 const chemistry=chemInfo(lineup);
 return `<section class="relay">
  <div class="path-heading"><h2>Эстафета составов</h2><strong>Этап ${g.stage+1} / ${g.totalStages}</strong></div>
  ${modifierPanel("gauntlet",g)}
  <div class="relay-rival">${Album.icon("shield")} <b>${g.opponent.n}</b><strong>OVR ${g.opponent.r}</strong></div>
  <div class="path-heading"><b>Состав · ${lineup.filter(id=>id!=null).length} / 7</b>
   <button class="btn sm relay-auto" onclick="autoGauntlet()">Автоподбор</button></div>
  <div class="relay-slots">${lineup.map((id,i)=>`<button type="button" class="relay-slot"
   aria-label="Место ${i+1} · ${id==null?"Выбрать игрока":DB[id].n}" onclick="pickGauntlet(${i})">
   ${id==null?Album.icon("plus"):card(DB[id])}</button>`).join("")}</div>
  <p>${ready?`Рейтинг ${Math.round(teamRate(lineup)+tournamentRating(g))} · Сыгранность +${chemistry.bonus} OVR`:"Выбери 7 разных карт без ограничений по позициям."}</p>
  <button class="btn primary kickoff" onclick="playGauntlet()" ${ready&&!g.pendingModifierChoices?"":"disabled"}>Играть дальше ${Album.icon("next")}</button>
  ${g.usedIds.length?`<h3>Уже сыграли · ${g.usedIds.length}</h3>
   <div class="relay-used">${g.usedIds.map(id=>`<span>${DB[id].n}</span>`).join("")}</div>`:""}
  <button class="draft-exit" onclick="exitGauntlet()">Завершить эстафету</button>
 </section>`;
}
