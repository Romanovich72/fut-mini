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
function readDraft(d,own){
 if(!d || !validLineup(d.base,own) || !Array.isArray(d.offers) || !Array.isArray(d.picks) ||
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
 return {...readModifiers(d),base:d.base,lineup:draftLineup(d.base,d.picks),offers:d.offers,picks:d.picks,stage,opponent,prize};
}
function draftOffers(base){
 const pool=currentPool().filter(c=>!c.s && !base.includes(c.id) && DRAFT_SLOTS.some(slot=>POS[slot]===c.p));
 const top=pool.filter(c=>c.o>=90);
 const stars=top.length?top:pool.filter(c=>lineupOvr(c)>=90);
 const star=stars.length?pick1(stars):null;
 return DRAFT_SLOTS.map(slot=>{
  const candidates=pool.filter(c=>c.p===POS[slot]);
  const current=lineupOvr(DB[base[slot]]);
  const upgrades=candidates.filter(c=>lineupOvr(c)>current);
  const competitive=candidates.filter(c=>lineupOvr(c)>=current-6);
  const options=[];
  const first=star?.p===POS[slot]?star:upgrades.length?pick1(upgrades):null;
  if(first)options.push(first);
  while(options.length<Math.min(3,candidates.length)){
   const preferred=competitive.filter(c=>!options.includes(c));
   options.push(pick1(preferred.length?preferred:candidates.filter(c=>!options.includes(c))));
  }
  return options.sort((a,b)=>lineupOvr(b)-lineupOvr(a)).map(c=>c.id);
 });
}
function saveDraft(draft,fee=0){
 const next={...S,draft,coins:S.coins-fee};
 if(!save(next))return;
 S=next;
 if(fee)setCoins(true);
 cup("draft");
}
function startDraft(){
 if(busy || trainingOpen || S.draft)return;
 if(!validLineup(S.lineup,S.own)){toast("Сначала заполни все 7 позиций в составе");return}
 if(!canPayEntry(DRAFT_FEE))return;
 const base=S.lineup.slice();
 saveDraft({...readModifiers(null),base,lineup:base.slice(),offers:draftOffers(base),picks:[null,null,null],
  stage:0,opponent:DRAFT_RIVALS[0],prize:false},DRAFT_FEE);
}
function chooseDraftCard(i,id){
 const d=S.draft;
 if(busy || trainingOpen || !d || d.prize || i<0 || i!==draftPickIndex(d) || !d.offers[i].includes(id))return;
 const picks=d.picks.slice();
 picks[i]=id;
 saveDraft({...d,picks,lineup:draftLineup(d.base,picks)});
}
function exitDraft(){
 if(busy || trainingOpen || !S.draft || S.draft.prize)return;
 if(confirm("Выйти из драфта? Выбор карт и пройденные раунды будут потеряны. Заработанные монеты останутся."))saveDraft(null);
}
function continueDraft(){
 const d=S.draft;
 if(busy || trainingOpen || !d || d.pendingModifierChoices || d.prize || draftPickIndex(d)!==-1)return;
 stopMatch2d();
 match(d);
}
function nextDraftRound(d,win,skipped){
 if(skipped || !win)return null;
 const stage=d.stage+1;
 return {...d,...roundModifiers(d,stage===CUP_ROUNDS.length),stage,opponent:DRAFT_RIVALS[stage]||null,prize:stage===CUP_ROUNDS.length};
}


function draftPackButton(){
 return '<button class="btn gold" onclick="claimDraftPack()">Забрать золотой пак</button><div id="draftPackError" role="alert"></div>';
}


let claimingDraftPack=false;
async function claimDraftPack(){
 const draft=S.draft;
 if(busy || trainingOpen || claimingDraftPack || !draft?.prize)return;
 claimingDraftPack=true;
 const claim=()=>{
  if(S.draft!==draft || !draft.prize || busy || trainingOpen)return;
  const next=packState({draft:null});
  const reward=grantPack("gold",next);
  const earned=earnAchievements(next);
  if(!save(next)){
   const error=$("#draftPackError");
   if(error)error.textContent="Не удалось сохранить выдачу пака. Обнови страницу и проверь приз.";
   return;
  }
  S=next;
  go("shop",true);
  revealGrantedPack(reward,earned);
 };
 try{
  if(navigator.locks)await navigator.locks.request(KEY+"-draft-pack",claim);
  else claim();
 }catch(error){
  if(S.draft!==draft){console.warn("Пак драфта сохранён, ошибка показа",error);return}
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
   <b>${done?Album.icon("check"):""}${round.n}</b>
   <small>Сила ${round.r}</small></li>`;
 }).join("")}</ol>`;
}
function draftRoster(d){
 return `<section class="draft-roster">
  <h3>Временный состав</h3>
  <div class="draft-rating">Рейтинг <b>${Math.round(teamRate(d.lineup)+tournamentRating(d))}</b> · Сыгранность <b>+${chemInfo(d.lineup).bonus}</b></div>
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
    ${Album.icon("chevron")}
   </button>`;
  }).join("")}</div>`;
}
function draftPrizeText(){
 const tokens=S.iconPath.claimed?"":` и ${tokenCount(DRAFT_PRIZE_TOKENS)} «Пути к Кумиру»`;
 return `За победу в финале драфта — золотой пак, ${DRAFT_PRIZE_COINS} монет${tokens}.`;
}
function draftPage(){
 const d=S.draft;
 if(!d){
  const ready=validLineup(S.lineup,S.own);
  return `<section class="draft-panel">
   <h2>Драфт на три матча</h2>
   <p>Замени защитника, полузащитника и нападающего. Остальные четверо останутся из твоего состава.</p>
   ${draftSteps(null)}
   <h3>${draftPrizeText()}</h3>
   <p>XP получают только свои карты. Аренда действует до конца драфта. Бустеры не расходуются.</p>
   <p>Поражение или пропуск завершает драфт без приза за финал. Монеты за матч и контракт сохраняются.</p>
   ${ready?`<button class="btn green" onclick="startDraft()">Начать драфт · ${price(DRAFT_FEE)}</button>`:
    '<p>Заполни все 7 позиций для старта.</p><button class="btn" onclick="go(\'squad\')">К составу</button>'}
  </section>`;
 }
 const i=draftPickIndex(d);
 const kept=d.offers.flatMap((ids,j)=>ids.length?[]:[DB[d.base[DRAFT_SLOTS[j]]].n]);
 return `<section class="draft-panel">
  <h2>${i>=0?"Выбор "+(i+1)+" из 3":d.prize?"Драфт выигран!":"Драфт · "+CUP_ROUNDS[d.stage].n}</h2>
  ${modifierPanel("draft",d)}
  ${draftSteps(d)}
  ${i>=0?draftChoice(d,i):d.prize?
   '<p>Три победы! Забери приз, чтобы начать новый драфт.</p>'+draftPackButton():
   `<h3>Соперник · ${d.opponent.n}</h3>
    <button class="btn green" onclick="continueDraft()" ${d.pendingModifierChoices?"disabled":""}>Играть дальше</button>
    <p>${draftPrizeText()} XP получают только свои карты. Пропуск завершит драфт без XP и приза за финал.</p>`}
  ${kept.length?`<p>Без замены в этом драфте — ${kept.join(", ")}.</p>`:""}
  ${draftRoster(d)}
  ${d.prize?"":'<button class="draft-exit" onclick="exitDraft()">Выйти из драфта</button>'}
 </section>`;
}
