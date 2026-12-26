// The three target slots never move, even if the club squad changes.
const DRAFT_SLOTS=[2,4,6];
const DRAFT_POSITIONS=["Центральный защитник","Левый полузащитник","Нападающий"];
const DRAFT_RIVALS=[
 {n:"Золотые Орлы",e:"🦅"},{n:"Ледяные Волки",e:"🐺"},{n:"Чёрные Пантеры",e:"🐆"}
].map((team,i)=>({...team,r:CUP_ROUNDS[i].r}));

function draftPickIndex(d){
 return d.offers.findIndex((ids,i)=>ids.length && d.picks[i]===null);
}
function loanSlot(c){
 return POS.findIndex((p,i)=>p===c.p && !DRAFT_SLOTS.includes(i));
}
function canLoan(c,base){
 return c && !c.s && rar(c.o)==="icon" && !base.includes(c.id) && loanSlot(c)>=0;
}
function draftLineup(base,picks,loanId=null){
 const lineup=base.slice();
 picks.forEach((id,i)=>{if(id!==null)lineup[DRAFT_SLOTS[i]]=id});
 if(loanId!==null)lineup[loanSlot(DB[loanId])]=loanId;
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
 const loanId=!prize && Number.isInteger(d.loanId) && canLoan(DB[d.loanId],d.base) &&
  !d.offers.some(ids=>ids.includes(d.loanId))?d.loanId:null;
 const mods=readModifiers(d,loanId!==null);
 if(stage===0 && loanId!==null && !mods.modifiers.length && !mods.pendingModifierChoices)
  mods.pendingModifierChoices=["atk_boost","def_boost"];
 return {...mods,base:d.base,loanId,lineup:draftLineup(d.base,d.picks,loanId),offers:d.offers,picks:d.picks,stage,opponent,prize};
}
function draftOffers(base,loanId=null){
 const pool=currentPool().filter(c=>!c.s && c.id!==loanId && !base.includes(c.id) && DRAFT_SLOTS.some(slot=>POS[slot]===c.p));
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
 const base=S.lineup.slice(),picks=[null,null,null];
 const icons=DB.filter(c=>canLoan(c,base)),unowned=icons.filter(c=>!S.own[c.id]);
 const loanId=pick1(unowned.length?unowned:icons).id;
 saveDraft({...roundModifiers({},false),base,loanId,lineup:draftLineup(base,picks,loanId),offers:draftOffers(base,loanId),picks,
  stage:0,opponent:DRAFT_RIVALS[0],prize:false},DRAFT_FEE);
}
function chooseDraftCard(i,id){
 const d=S.draft;
 if(busy || trainingOpen || !d || d.prize || i<0 || i!==draftPickIndex(d) || !d.offers[i].includes(id))return;
 const picks=d.picks.slice();
 picks[i]=id;
 saveDraft({...d,picks,lineup:draftLineup(d.base,picks,d.loanId)});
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
 const stage=d.stage+1,prize=stage===CUP_ROUNDS.length;
 return {...d,...roundModifiers(d,prize),stage,opponent:DRAFT_RIVALS[stage]||null,prize,
  ...(prize?{loanId:null,lineup:draftLineup(d.base,d.picks)}:{})};
}

function draftPackButton(){
 return '<button class="btn gold" onclick="claimDraftPack()">Забрать золотой пак</button><div id="draftPackError" role="alert"></div>';
}
function claimDraftPack(){return claimTournamentPack("draft")}

function draftSteps(d){
 return `<ol class="draft-steps">${CUP_ROUNDS.map((round,i)=>{
  const done=d && i<d.stage,active=d && d.stage===i && draftPickIndex(d)===-1;
  return `<li class="${done?"done":""}" ${active?'aria-current="step"':""}>
   <b>${done?Album.icon("check"):""}${escapeHtml(round.n)}</b>
   <small>Сила ${round.r}</small></li>`;
 }).join("")}</ol>`;
}
function draftRoster(d){
 return `<section class="draft-roster">
  <h3>Временный состав</h3>
  <div class="draft-rating">Рейтинг <b>${fixtureRating(d)}</b> · Сыгранность <b>+${chemInfo(d.lineup).bonus}</b></div>
  ${d.lineup.map((id,i)=>{
   const c=DB[id];
   return `<div class="draft-player ${d.picks.includes(id)?"picked":""}">
    <small>${i+1} · ${escapeHtml(c.p)}</small><span>${escapeHtml(c.n)}</span>
    ${id===d.loanId?'<small class="draft-loan">Аренда</small>':!S.own[id]?"<small>Драфт</small>":""}<b>${lineupOvr(c)}</b>
   </div>`;
  }).join("")}
 </section>`;
}
function draftShirt(c){
 return `<span class="shirt" data-pos="${escapeHtml(c.p)}" data-club="${escapeHtml(clubOf(c)||"")}" aria-hidden="true"></span>`;
}
function draftLoan(c){
 return `<div class="loan-star icon">
  <strong>${lineupOvr(c)}<small>${escapeHtml(c.p)}</small></strong>
  <div><small>${Album.icon("crown")} Кумир · аренда</small><b>${escapeHtml(c.n)}</b></div>
  ${draftShirt(c)}
 </div>`;
}
function draftChoice(d,i){
 const slot=DRAFT_SLOTS[i],before=chemInfo(d.lineup).bonus;
 return `<h3 id="draft-position">${escapeHtml(DRAFT_POSITIONS[i])} · №${slot+1}</h3>
  <p>Сейчас · ${escapeHtml(DB[d.base[slot]].n)} · OVR ${lineupOvr(DB[d.base[slot]])}</p>
  <div class="draft-choices" role="group" aria-labelledby="draft-position">${d.offers[i].map(id=>{
   const c=DB[id],lineup=d.lineup.slice();
   lineup[slot]=id;
   const delta=chemInfo(lineup).bonus-before;
   const rating=lineupOvr(c),edition=rar(c.o);
   const skills=lineupSkills(c).map(key=>SKILLS[key]);
   const change=delta>=0?"+"+delta:String(delta);
   const status=S.own[id]?"В клубе":"На турнир";
   const label=[c.n,c.p,"OVR "+rating,RN[edition],...skills.map(s=>s.n),"Сыгранность "+change,status].join(", ");
   return `<button type="button" class="draft-choice ${edition}" onclick="chooseDraftCard(${i},${id})" aria-label="${escapeHtml(label)}">
    <span class="draft-face">
     <span class="draft-kit">
      <span class="draft-ovr${rating>=100?" triple":""}">${rating}<small>${escapeHtml(c.p)}</small></span>
      ${draftShirt(c)}
     </span>
     <b class="draft-name${c.n.length>10?" long":""}">${escapeHtml(c.n)}</b>
     <span class="draft-skills">${skills.map(s=>`<span>${Album.icon(s.icon)}${escapeHtml(s.n)}</span>`).join("")}</span>
     <span class="draft-chem">Сыгранность <strong>${change}</strong></span>
     <small class="draft-status">${status}</small>
    </span>
   </button>`;
  }).join("")}</div>`;
}
function draftPrizeText(){
 const tokens=S.iconPath.claimed?"":` и ${tokenCount(DRAFT_PRIZE_TOKENS)} «Пути к Кумиру»`;
 return `За победу в финале — золотой пак, ${DRAFT_PRIZE_COINS} монет${tokens}.`;
}
function draftPage(){
 const d=S.draft;
 if(!d){
  const ready=validLineup(S.lineup,S.own);
  return `<section class="draft-panel">
   <h2>Драфт на три матча</h2>
   <p>Кумир в аренду · 3 замены · стартовое усиление</p>
   ${draftSteps(null)}
   <h3>${draftPrizeText()}</h3>
   <p>XP только своим картам. Бустеры не расходуются.</p>
   <p>Поражение или пропуск — вылет. Монеты за матч и контракт остаются.</p>
   ${ready?`<button class="btn green" onclick="startDraft()">Начать драфт · ${price(DRAFT_FEE)}</button>`:
    '<p>Заполни все 7 позиций для старта.</p><button class="btn" onclick="go(\'squad\')">К составу</button>'}
  </section>`;
 }
 const i=draftPickIndex(d);
 const kept=d.offers.flatMap((ids,j)=>ids.length?[]:[DB[d.base[DRAFT_SLOTS[j]]].n]);
 return `<section class="draft-panel">
  <h2>${i>=0?"Драфт · замена "+(i+1)+" из 3":d.prize?"Драфт выигран!":"Драфт · "+escapeHtml(CUP_ROUNDS[d.stage].n)}</h2>
  ${d.loanId!=null?draftLoan(DB[d.loanId]):""}
  ${modifierPanel("draft",d)}
  ${i<0?draftSteps(d):""}
  ${i>=0?draftChoice(d,i):d.prize?
   '<p>Забери пак для нового драфта.</p>'+draftPackButton():
   `<h3>Соперник · ${escapeHtml(d.opponent.n)}</h3>
    <button class="btn green" onclick="continueDraft()" ${d.pendingModifierChoices?"disabled":""}>Играть дальше</button>
    <p>${draftPrizeText()} XP только своим картам. Пропуск — вылет без XP и приза.</p>`}
  ${kept.length?`<p>Без замены в этом драфте — ${escapeHtml(kept.join(", "))}.</p>`:""}
  ${draftRoster(d)}
  ${d.prize?"":'<button class="draft-exit" onclick="exitDraft()">Выйти из драфта</button>'}
 </section>`;
}
