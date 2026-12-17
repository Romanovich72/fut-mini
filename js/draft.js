// The three target slots never move, even if the club squad changes.
const DRAFT_SLOTS=[2,4,6];
const DRAFT_POSITIONS=["Центральный защитник","Левый полузащитник","Нападающий"];
const DRAFT_RIVALS=[
 {n:"Золотые Орлы",e:"🦅"},{n:"Ледяные Волки",e:"🐺"},{n:"Чёрные Пантеры",e:"🐆"}
].map((team,i)=>({...team,r:CUP_ROUNDS[i].r}));

function draftPickIndex(d){
 return d.offers.findIndex((ids,i)=>ids.length && d.picks[i]===null);
}
function draftLineup(base,picks){
 const lineup=base.slice();
 picks.forEach((id,i)=>{if(id!==null)lineup[DRAFT_SLOTS[i]]=id});
 return lineup;
}
function validDraftBase(base,own){
 return Array.isArray(base) && base.length===POS.length && new Set(base).size===POS.length &&
  base.every((id,i)=>Number.isInteger(id) && own[id] && DB[id]?.p===POS[i]);
}
function readDraft(d,own){
 if(!d || !validDraftBase(d.base,own) || !Array.isArray(d.offers) || !Array.isArray(d.picks) ||
    d.offers.length!==DRAFT_SLOTS.length || d.picks.length!==DRAFT_SLOTS.length)return null;
 // Offers belong to the season in which this draft started. Never roll them again on load.
 let pending=false;
 for(const [i,slot] of DRAFT_SLOTS.entries()){
  const ids=d.offers[i],pick=d.picks[i];
  if(!Array.isArray(ids) || ids.length>3 || new Set(ids).size!==ids.length ||
     ids.some(id=>!Number.isInteger(id) || DB[id]?.p!==POS[slot] || DB[id].s || d.base.includes(id)))return null;
  if(pick!==null && (pending || !ids.includes(pick)))return null;
  if(ids.length && pick===null)pending=true;
 }
 const stage=d.stage,prize=stage===CUP_ROUNDS.length;
 if(!Number.isInteger(stage) || stage<0 || stage>CUP_ROUNDS.length || (pending && stage!==0) || d.prize!==prize)return null;
 const opponent=prize?null:DRAFT_RIVALS[stage];
 if(!prize && (d.opponent?.n!==opponent.n || d.opponent.r!==opponent.r))return null;
 return {base:d.base,lineup:draftLineup(d.base,d.picks),offers:d.offers,picks:d.picks,stage,opponent,prize};
}
function draftOffers(base){
 const pool=currentPool().filter(c=>!c.s && !base.includes(c.id) && DRAFT_SLOTS.some(slot=>POS[slot]===c.p));
 const top=pool.filter(c=>c.o>=90);
 const stars=top.length?top:pool.filter(c=>lineupOvr(c)>=90);
 const star=stars.length?pick1(stars):null;
 return DRAFT_SLOTS.map(slot=>{
  const candidates=pool.filter(c=>c.p===POS[slot]);
  const upgrades=candidates.filter(c=>lineupOvr(c)>lineupOvr(DB[base[slot]]));
  const options=[];
  const first=star?.p===POS[slot]?star:upgrades.length?pick1(upgrades):null;
  if(first)options.push(first);
  while(options.length<Math.min(3,candidates.length)){
   options.push(pick1(candidates.filter(c=>!options.includes(c))));
  }
  return options.sort((a,b)=>lineupOvr(b)-lineupOvr(a)).map(c=>c.id);
 });
}
function saveDraft(draft){
 const next={...S,draft};
 if(!save(next))return;
 S=next;
 cup("draft");
}
function startDraft(){
 if(busy || S.draft)return;
 if(!validDraftBase(S.lineup,S.own)){toast("Сначала заполни все 7 позиций в составе");return}
 const base=S.lineup.slice();
 saveDraft({base,lineup:base.slice(),offers:draftOffers(base),picks:[null,null,null],
  stage:0,opponent:DRAFT_RIVALS[0],prize:false});
}
function chooseDraftCard(i,id){
 const d=S.draft;
 if(busy || !d || d.prize || i<0 || i!==draftPickIndex(d) || !d.offers[i].includes(id))return;
 const picks=d.picks.slice();
 picks[i]=id;
 saveDraft({...d,picks,lineup:draftLineup(d.base,picks)});
}
function exitDraft(){
 if(busy || !S.draft || S.draft.prize)return;
 if(confirm("Выйти из драфта? Выбор карт и пройденные раунды будут потеряны. Заработанные монеты останутся."))saveDraft(null);
}
function continueDraft(){
 const d=S.draft;
 if(busy || !d || d.prize || draftPickIndex(d)!==-1)return;
 stopMatch2d();
 match(d);
}
function nextDraftRound(d,win,skipped){
 if(skipped || !win)return null;
 const stage=d.stage+1;
 return {...d,stage,opponent:DRAFT_RIVALS[stage]||null,prize:stage===CUP_ROUNDS.length};
}

function draftOutcome(session){
 if(session.skipped)return "Пропуск · драфт завершён без пака";
 if(!S.draft)return "Драфт завершён";
 return S.draft.prize?"Драфт выигран · золотой пак доступен":"Впереди — "+CUP_ROUNDS[S.draft.stage].n;
}
function draftPackButton(){
 return '<button class="btn gold" onclick="claimDraftPack()">Забрать золотой пак</button><div id="draftPackError" role="alert"></div>';
}
function showDraftResult(){
 $(".draft-steps").outerHTML=draftSteps(S.draft);
 const controls=$(".match-controls");
 controls.innerHTML=S.draft?.prize?draftPackButton():
  S.draft?'<button class="btn green" onclick="continueDraft()">Продолжить драфт</button>':"";
 $("#draftBack").hidden=false;
 $("#draftBack").textContent=S.draft?"К составу драфта":"Вернуться в драфт";
}

let claimingDraftPack=false;
async function claimDraftPack(){
 const draft=S.draft;
 if(busy || claimingDraftPack || !draft?.prize)return;
 claimingDraftPack=true;
 const claim=()=>{
  if(S.draft!==draft || !draft.prize || busy)return;
  const next=packState({draft:null,achDone:{...S.achDone}});
  const reward=grantPack("gold",next);
  const earned=earnAchievements(next);
  if(!save(next)){
   const error=$("#draftPackError");
   if(error)error.textContent="Не удалось сохранить выдачу пака. Обнови страницу и проверь приз.";
   return;
  }
  S=next;
  go("shop");
  revealGrantedPack(reward,earned);
 };
 try{
  if(navigator.locks)await navigator.locks.request(KEY+"-draft-pack",claim);
  else claim();
 }catch(error){
  if(S.draft!==draft)throw error;
  const message="Не удалось забрать пак. Обнови страницу и попробуй снова.";
  const warning=$("#draftPackError");
  if(warning)warning.textContent=message;
  else toast(message);
 }finally{claimingDraftPack=false}
}

function draftSteps(d){
 return `<ol class="draft-steps">${CUP_ROUNDS.map((round,i)=>{
  const done=d && i<d.stage,active=d && d.stage===i && draftPickIndex(d)===-1;
  return `<li class="${done?"done":""}" ${active?'aria-current="step"':""}>
   <b>${done?"✓ ":""}${round.n}</b>
   <small>Сила ${round.r}</small></li>`;
 }).join("")}</ol>`;
}
function draftRoster(d){
 return `<section class="draft-roster">
  <h3>Временный состав</h3>
  <div class="draft-rating">Рейтинг <b>${Math.round(teamRate(d.lineup))}</b> · Сыгранность <b>+${chemInfo(d.lineup).bonus}</b></div>
  ${d.lineup.map((id,i)=>{
   const c=DB[id];
   return `<div class="draft-player ${d.picks.includes(id)?"picked":""}">
    <small>${i+1} · ${c.p}</small><span>${c.n}</span>${!S.own[id]?"<small>Аренда</small>":""}<b>${lineupOvr(c)}</b>
   </div>`;
  }).join("")}
 </section>`;
}
function draftChoice(d,i){
 const slot=DRAFT_SLOTS[i],before=chemInfo(d.lineup).bonus;
 return `<h3>${DRAFT_POSITIONS[i]} · №${slot+1}</h3>
  <p>Сейчас играет ${DB[d.base[slot]].n} · OVR ${lineupOvr(DB[d.base[slot]])}</p>
  <div class="draft-choices">${d.offers[i].map(id=>{
   const c=DB[id],lineup=d.lineup.slice();
   lineup[slot]=id;
   const delta=chemInfo(lineup).bonus-before;
   return `<button type="button" class="draft-choice" onclick="chooseDraftCard(${i},${id})">
    <span class="draft-ovr ${rar(c.o)}">${lineupOvr(c)}<small>${c.p}</small></span>
    <span><b>${c.n}</b><small>${lineupSkills(c).map(k=>SKILLS[k].n).join(" · ")}</small>
     <small>Сыгранность ${delta>=0?"+":""}${delta} · ${S.own[id]?"Своя карта":"Аренда"}</small></span>
    <span aria-hidden="true">›</span>
   </button>`;
  }).join("")}</div>`;
}
function draftPage(){
 const d=S.draft;
 if(!d){
  const ready=validDraftBase(S.lineup,S.own);
  return `<section class="draft-panel">
   <h2>Драфт на три матча</h2>
   <p>Замени защитника, полузащитника и нападающего. Остальные четверо останутся из твоего состава.</p>
   ${draftSteps(null)}
   <h3>Золотой пак за победу в финале</h3>
   <p>Арендованные карты действуют только в драфте. Бустеры отключены и не расходуются.</p>
   <p>Поражение или пропуск завершает драфт без пака. Монеты за матч и контракт сохраняются.</p>
   ${ready?'<button class="btn green" onclick="startDraft()">Начать драфт</button>':
    '<p>Заполни все 7 позиций для старта.</p><button class="btn" onclick="go(\'squad\')">К составу</button>'}
  </section>`;
 }
 const i=draftPickIndex(d);
 const kept=d.offers.flatMap((ids,j)=>ids.length?[]:[DB[d.base[DRAFT_SLOTS[j]]].n]);
 return `<section class="draft-panel">
  <h2>${i>=0?"Выбор "+(i+1)+" из 3":d.prize?"Драфт выигран!":"Драфт · "+CUP_ROUNDS[d.stage].n}</h2>
  ${draftSteps(d)}
  ${i>=0?draftChoice(d,i):d.prize?
   '<p>Три победы! Забери приз, чтобы начать новый драфт.</p>'+draftPackButton():
   `<h3>Соперник · ${d.opponent.n}</h3>
    <button class="btn green" onclick="continueDraft()">Продолжить драфт</button>
    <p>Бустеры не расходуются. Пропуск завершит драфт без пака.</p>`}
  ${kept.length?`<p>Без замены в этом драфте — ${kept.join(", ")}.</p>`:""}
  ${draftRoster(d)}
  ${d.prize?"":'<button class="draft-exit" onclick="exitDraft()">Выйти из драфта</button>'}
 </section>`;
}
