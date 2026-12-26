// Shared UI helpers. Only escape text at HTML boundaries, never before textContent.
function escapeHtml(text){
 return String(text).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
}
function formatCoins(value){return value.toLocaleString("ru-RU")}
function price(value,prefix=""){
 return `<span class="price">${Album.icon("coin")}${escapeHtml(prefix)}${escapeHtml(formatCoins(value))}</span>`;
}
function tokenCount(n){
 const unit={one:"жетон",few:"жетона",many:"жетонов"}[new Intl.PluralRules("ru").select(n)];
 return n+" "+unit;
}
function reducedMotion(){return window.matchMedia("(prefers-reduced-motion: reduce)").matches}
function confetti(n){
 if(reducedMotion())return;
 for(let i=0;i<n;i++){
  const d=document.createElement("div");d.className="cf";
  d.style.left=Math.random()*98+"vw";d.style.animationDelay=Math.random()*.8+"s";
  document.body.appendChild(d);setTimeout(()=>d.remove(),3600)
 }
}
function toast(t){
 const e=document.createElement("div");
 e.className="toast";e.setAttribute("role","status");e.textContent=t;
 document.body.appendChild(e);setTimeout(()=>e.remove(),2600);
}
function setCoins(bump){
 const e=$("#coins");
 e.textContent=formatCoins(S.coins);
 e.setAttribute("aria-label","Баланс, "+S.coins+" монет");
 if(bump){e.classList.remove("bump");void e.offsetWidth;e.classList.add("bump")}
 let badge=$(".prestige-badge");
 if(!badge){
  badge=document.createElement("span");
  badge.className="prestige-badge";
  badge.setAttribute("role","img");
  $(".brand h1").appendChild(badge);
 }
 badge.textContent="★ "+S.prestige;
 $(".masthead").classList.toggle("compact",S.coins>=1000000 || S.prestige>=100);
 badge.title=`Престиж ${S.prestige} · +${prestigePercent(S.prestige)}% за матч`;
 badge.setAttribute("aria-label",badge.title);
 if($("#nav").children.length)nav();
}

// Shared calculations for the club, tournament screens and match previews.
function prestigePercent(level){
 return Math.min(5,level)*10;
}
const ICON_COST=12;
function iconCost(cycle=S.iconPath.cycle){
 return ICON_COST+3*Math.min(4,Math.max(1,nonnegativeInteger(cycle))-1);
}
function currentSeason(){return Math.floor(new Date().getMonth()/4)+1}
function seasonName(season=currentSeason()){return {1:"Легенды 2000-х",2:"Женский футбол",3:"Мемные и дворовые"}[season]||"Базовый"}
function seasonCards(){
 return DB.filter(c=>c.season===currentSeason()&&!c.s);
}
function currentPool(){const cs=currentSeason();return DB.filter(c=>!c.s && (c.season===0 || c.season===cs))}
function midnightDelay(){
 const now=new Date(),midnight=new Date(now);
 midnight.setHours(24,0,0,0);
 return midnight-now+50;
}
function trainUsedToday(){
 return S.trainToday===new Date().toDateString()?(S.trainUsed||0):0;
}
function canDaily(){return S.daily!==new Date().toDateString()}
const DAILY_REWARDS=[200,300,400,500,700,1000,1500];
function dailyReward(){
 const day=Math.min(DAILY_REWARDS.length,S.dailyDays+1);
 return {day,reward:DAILY_REWARDS[day-1],finalDay:day===DAILY_REWARDS.length};
}
function lineupOvr(c){return S.own[c.id]?ovrOf(c):c.o}
function lineupSkills(c){return S.own[c.id]?skillsOf(c):[BASE_SKILL[c.p]]}
function teamRate(lineup=S.lineup){
 const cards=lineup.map(id=>DB[id]).filter(Boolean);
 return cards.length?cards.reduce((sum,c)=>sum+lineupOvr(c),0)/cards.length+chemInfo(lineup).bonus:0;
}
function fixtureRating(run){
 return Math.round(teamRate(run?.lineup)+tournamentRating(run));
}

const COACH_CONTRACTS={
 passes:{name:"Распасовщик",task:"Отдай 4 точных паса",target:4,reward:80},
 tackles:{name:"Цепкий отбор",task:"Сделай 2 перехвата",target:2,reward:100},
 goals:{name:"Атакующий порыв",task:"Забей 2 гола",target:2,reward:110},
 key:{name:"Хладнокровие",task:"Забей в ключевом моменте",target:1,reward:130}
};
let contractChoices=[], selectedContract=null;
let selectedBoosters=[];

function availableBoosters(){
 return Object.keys(BOOSTERS).filter(key=>S.boosters[key]>0);
}
function validSelection(){
 const available=availableBoosters();
 return [...new Set(selectedBoosters)].filter(key=>available.includes(key)).slice(0,3);
}
function renderBoosters(){
 selectedBoosters=validSelection();
 const options=availableBoosters().map(key=>{
  const {icon,n,d}=BOOSTERS[key];
  const selected=selectedBoosters.includes(key);
  return `<button class="team-effect" type="button" data-booster="${key}" aria-pressed="${selected}"
   ${!selected && selectedBoosters.length===3?"disabled":""} onclick="toggleBooster('${key}')">
   <span class="team-effect-icon">${Album.icon(icon)}</span>
   <span><b>${escapeHtml(n)}</b><small>${escapeHtml(d)}</small></span>
   <span class="team-effect-count">×${S.boosters[key]}</span>
  </button>`;
 });
 $("#matchBoosters").innerHTML=`<h3>Бустеры <small>Выбрано ${selectedBoosters.length} / 3</small></h3>
  ${options.length?`<div class="team-effects">${options.join("")}</div>`:'<p class="team-effects-empty">Нет бустеров. Открой паки!</p>'}`;
}
function toggleBooster(key){
 selectedBoosters=validSelection();
 if(selectedBoosters.includes(key))selectedBoosters=selectedBoosters.filter(k=>k!==key);
 else if(selectedBoosters.length<3 && availableBoosters().includes(key))selectedBoosters.push(key);
 renderBoosters();
 $(`[data-booster="${key}"]`)?.focus({preventScroll:true});
}
function boosterBadges(keys){
 if(!keys?.length)return "";
 return `<div class="used-boosters">Использованы ${keys.map(key=>{
  const {icon,n}=BOOSTERS[key];
  return `<span>${Album.icon(icon)}${escapeHtml(n)}</span>`;
 }).join("")}</div>`;
}

function offerContracts(){
 const choices=Object.keys(COACH_CONTRACTS);
 const first=choices.splice(Math.floor(Math.random()*choices.length),1)[0];
 contractChoices=[first,pick1(choices)];
 selectedContract=first;
 const panel=$("#contractPanel");
 if(!panel)return;
 panel.innerHTML='<h3>Контракт тренера</h3><div class="contract-choices"></div>';
 const list=panel.querySelector(".contract-choices");
 for(const key of contractChoices){
  const contract=COACH_CONTRACTS[key];
  const button=document.createElement("button");
  button.type="button";
  button.setAttribute("aria-pressed",String(key===first));
  button.innerHTML=`<b>${escapeHtml(contract.name)}</b>${Album.icon("check")}<span>${escapeHtml(contract.task)}</span><strong>${price(contract.reward,"+")}</strong>`;
  button.onclick=()=>{
   if(busy)return;
   selectedContract=key;
   for(const item of list.children)item.setAttribute("aria-pressed",String(item===button));
  };
  list.appendChild(button);
 }
}
function showContractProgress(m){
 const panel=$("#contractPanel");
 if(!panel)return;
 const complete=m.contractDone>=m.contractTarget;
 panel.innerHTML='<div class="contract-progress" role="status"></div>';
 const progress=panel.firstElementChild;
 progress.classList.toggle("complete",complete);
 progress.innerHTML=`<span>${escapeHtml(COACH_CONTRACTS[m.contractKey].name)}</span><b>${complete?Album.icon("check")+" Выполнен":m.contractDone+" / "+m.contractTarget}</b>`;
}
function advanceContract(m,key){
 if(m.contractKey!==key || m.contractDone>=m.contractTarget)return;
 m.contractDone++;
 showContractProgress(m);
}
function evolutionMark(c,branch){
 if(!branch)return "";
 const {name,icon}=evolutionBranch(c,branch);
 return `<span class="evo-mark ${escapeHtml(branch)}" title="${escapeHtml(name)}">${Album.icon(icon)}${branch==="attack"?"А":"Б"}</span>`;
}
function card(c,{base=false,metric=null,hidden=false}={}){
 const clubId=clubOf(c),club=CLUBS[clubId];
 const {ovr,stats}=base?{ovr:c.o,stats:c.st}:effectiveCard(c);
 const frame=!hidden && !base && S.cosmetics.cardFrames[c.id];
 const branch=!base && S.evolution.completed[c.id];
 const edition=c.s?"son":rar(c.o);
 const level=base?1:lvlOf(c.id),training=base?0:trainBonusOf(c);
 const stars="★".repeat(level-1)+(training?" +"+training:"");
 return `<div class="card ${hidden?"mystery":edition}${base?" base":""}${frame?" frame-"+escapeHtml(frame):""}">
  <div class="card-face">
   ${hidden?"":`<div class="card-edition">${c.s?"Секрет":escapeHtml(RN[edition])}</div>`}
   ${evolutionMark(c,branch)}
   <div class="ovr${!hidden&&ovr>=100?" triple":""}${metric===-1&&!hidden?" compared":""}">${hidden?"?":ovr}</div>
   <div class="pos">${escapeHtml(c.p)}</div>
   ${club?`<span class="club" data-club="${escapeHtml(clubId||"")}" title="${escapeHtml(club.name)}" style="--club-color:${escapeHtml(club.color)}">${escapeHtml(club.short)}</span>`:""}
   <div class="shirt" data-pos="${escapeHtml(c.p)}" data-club="${escapeHtml(clubId||"")}" aria-hidden="true"></div>
   <div class="nm${c.n.length>12?" long":""}" title="${escapeHtml(c.n)}"><span>${escapeHtml(c.n)}</span></div>
   ${hidden?"":`<div class="st">${stats.map((v,i)=>`<span${i===metric?' class="compared"':""}><b>${v}</b> ${escapeHtml(LBL[i])}</span>`).join("")}</div>`}
   ${base?"":`<div class="skl">${skillsOf(c).map(s=>`<span title="${escapeHtml(SKILLS[s].n)}: ${escapeHtml(skillDescription(s))}">${escapeHtml(SKILLS[s].n)}</span>`).join("")}</div>`}
   ${stars?`<span class="lvlstars">${stars}</span>`:""}
  </div>
 </div>`;
}
function lockedCard(c,available){
 const status=available===undefined?"":`<div class="availability${available?" now":""}">${available?"Доступна сейчас":"В другом сезоне"}</div>`;
 return `<div class="card locked"><div class="card-face">${Album.icon("lock")}<b>${c.s?"Секрет":escapeHtml(RN[rar(c.o)])}</b>${status}</div></div>`;
}
const TABS=[
 ["shop","Магазин","Паки"],["squad","Состав"],["match","Матч"],["cup","Кубок"],
 ["train","Тренировка","Тренинг"],["coll","Коллекция","Альбом"],["ach","Достижения","Награды"]
];
function go(t,discardPack=false){
 if(busy || trainingOpen || fatalRun?.saving)return;
 clearRevealTimers();
 clearChallengeRefresh();
 if(typeof stopMatch2d==="function")stopMatch2d();
 if(discardPack || pulled?.every(item=>item.opened)){
  pulled=null;
  lastPackKey=null;
 }
 if(t!=="cup")fatalRun=null;
 tab=t;
 nav();
 ({home,shop,squad,match,cup,train,coll,ach})[t]();
 if(t==="home")window.scrollTo(0,0);
}
function todayActions(){
 const day=new Date().toDateString();
 const challenges=CHALLENGES.filter(c=>S.challengesDone[c.id]===day).length;
 const attempts=trainUsedToday();
 const prize=tournamentPrizes()[0]?.mode||null;
 return {challenges,attempts,prize,shop:canDaily(),cup:!!prize||challenges<CHALLENGES.length,
  train:attempts<3,coll:S.iconPath.claimed || S.iconPath.tokens>=iconCost(),
  ach:canPrestige() || CLUB_GOALS.some(([id,,,target,,value])=>!S.metaDone[id] && value(S)>=target)};
}
function nav(){
 const menu=$("#nav"),actions=todayActions();
 if(tab==="home")$("#homeLink").setAttribute("aria-current","page");
 else $("#homeLink").removeAttribute("aria-current");
 if(!menu.children.length)menu.innerHTML=TABS.map(([k,n,short])=>`
  <button type="button" onclick="go('${k}')">
   <span class="nav-icon">${Album.icon(k)}</span><span class="full-label">${escapeHtml(n)}</span><span class="short-label">${escapeHtml(short||n)}</span>
  </button>`).join("");
 TABS.forEach(([key,name],i)=>{
  const button=menu.children[i],dot=button.querySelector(".nav-dot");
  button.classList.toggle("on",key===tab);
  if(key===tab)button.setAttribute("aria-current","page");
  else button.removeAttribute("aria-current");
  button.setAttribute("aria-label",name+(actions[key]?", есть доступные действия":""));
  if(actions[key] && !dot)button.firstElementChild.insertAdjacentHTML("beforeend",'<i class="nav-dot" aria-hidden="true"></i>');
  if(!actions[key])dot?.remove();
 });
}
function refreshDailyActions(){
 setTimeout(()=>{
  refreshDailyActions();
  if(!S)return;
  nav();
  if(tab==="home")home();
  if($("#store:not([hidden])"))shop();
  if(tab==="train" && !trainingOpen && $("#modal").style.display!=="flex")train(trainingMode);
 },midnightDelay());
}
document.addEventListener("DOMContentLoaded",refreshDailyActions,{once:true});
function clearMatchTimers(){matchTimers.forEach(t=>clearTimeout(t));matchTimers=[]}
function seasonBar(){
 const cs=currentSeason();
 const total=seasonCards();
 const got=total.filter(c=>S.own[c.id]).length;
 return `<div class="seasonbar"><span>Сезон ${String(cs).padStart(2,"0")}</span> ${escapeHtml(seasonName())}
  <b aria-label="Собрано ${got} из ${total.length} карт сезона">${Album.icon("coll")}${got} / ${total.length}</b></div>`;
}
function earnAchievements(state){
 const newly=[];
 ACHS.forEach(([id,icon,name,desc,target,reward,check])=>{
  if(state.achDone[id])return;
  try{if(check(state)){state.achDone[id]=true;state.coins+=reward;newly.push({id,icon,name,reward});}}catch(e){}
 });
 return newly;
}
function checkAch(earned){
 if(!earned){
  const next={...S,achDone:{...S.achDone}};
  earned=earnAchievements(next);
  if(!earned.length || !save(next))return;
  S=next;
 }
 if(earned.length){
  setCoins(true);
  earned.forEach((a,i)=>setTimeout(()=>{sfx("levelUp");toast(`Достижение «${a.name}» · +${a.reward} монет`);confetti(30)},i*600));
  if(tab==="ach")ach();
 }
}
function claimDaily(){
 if(!canDaily()){toast("Сегодняшний бонус получен");return}
 const {day,reward,finalDay}=dailyReward();
 const next=packState({coins:S.coins+reward,daily:new Date().toDateString(),dailyDays:finalDay?0:day});
 if(finalDay)next.dailyCycleCompleted=true;
 const pack=finalDay?grantPack("gold",next):null;
 const earned=earnAchievements(next);
 if(!save(next))return;
 S=next;
 if(tab==="home"){
  if(pack)go("shop",true);
  else home();
 }else shop();
 toast("День "+day+" · +"+reward+" монет"+(pack?" и золотой пак":""));
 confetti(40);
 if(pack)revealGrantedPack(pack,earned);
 else{setCoins(true);checkAch(earned)}
}
function dailyBar(){
 const {day}=dailyReward(),available=canDaily();
 const marks=DAILY_REWARDS.map((reward,i)=>{
  const last=i===DAILY_REWARDS.length-1,done=i<S.dailyDays;
  return `<li class="${done?"done":i===day-1?"next":""}" title="День ${i+1} · ${reward} монет${last?" и золотой пак":""}">
   ${done?Album.icon("check"):last?Album.icon("gift"):i+1}
  </li>`;
 }).join("");
 return `<section class="daily" tabindex="-1">
  <div class="daily-title"><h3>Ежедневный бонус</h3>
   <p>${available?"Сегодня":"Завтра"} · день ${day} из 7${day===7?" + золотой пак":""}</p></div>
  <ol aria-label="Отметок ${S.dailyDays} из 7">${marks}</ol>
  ${available?`<button class="btn bonus" aria-label="Забрать ${DAILY_REWARDS[day-1]} монет" onclick="claimDaily()">Забрать ${price(DAILY_REWARDS[day-1])}</button>`:
    `<div class="next-bonus">Завтра ${price(DAILY_REWARDS[day-1])}</div>`}
 </section>`;
}
const PACK_HINTS={
 bronze:"Чаще бронза и серебро",
 gold:"Шанс на Кумира",
 mega:"Выше шанс на Кумира"
};
function hasPackGuarantee(k){return k==="gold" || k==="mega"}
function pityHint(k){
 if(!hasPackGuarantee(k))return "";
 const {goldMiss,epicMiss}=readPity(S.pity);
 const due=n=>n===1?"в этом паке":"через "+n;
 return `<small class="pity">
  <b>Гарант</b> Золото+ ${due(PITY_LIMIT.gold-goldMiss)}<br>Эпик+ ${due(PITY_LIMIT.epic-epicMiss)}</small>`;
}
function packTile(k,p){
 return `<article class="pack ${k}">
  <div class="foil"><canvas width="480" height="688" data-pack="${k}" aria-hidden="true"></canvas></div>
  <div class="pack-copy"><h3>${escapeHtml(p.name)}</h3>
   <p><b>${p.n} ${p.n===5?"карт":"карты"}</b> · ${escapeHtml(PACK_HINTS[k])}${pityHint(k)}</p>
   <button class="btn buy" aria-label="Купить ${escapeHtml(p.name.toLowerCase())} за ${p.price} монет" onclick="openPack('${k}')">
    Купить ${price(p.price)}
   </button>
  </div>
 </article>`;
}
function todayGoal(actions){
 if(S.iconPath.claimed)return {text:"Начать новый путь в «Кумирах 94+», чтобы получать жетоны",label:"К пути",target:"icons"};
 if(actions.prize==="gauntlet"){
  const pack=gauntletPrizeDef(S.gauntlet.totalStages).pack;
  return {text:PACKS[pack].name+" эстафеты ждёт тебя",label:"В Кубок",target:"gauntlet"};
 }
 if(actions.prize)return {text:"Золотой пак "+(actions.prize==="draft"?"драфта":"Кубка")+" ждёт тебя",label:"В Кубок",target:actions.prize};
 if(actions.coll)return {text:iconChoices().length?"Выбери Кумира за "+tokenCount(iconCost()):"Забери "+PACKS.gold.price+" монет за Путь",label:"Кумиры 94+",target:"icons"};
 if(actions.shop)return {text:"Доступен ежедневный бонус",label:"К бонусу",target:"bonus"};
 let closest=null;
 for(const id of S.lineup){
  if(id==null)continue;
  const card=DB[id],level=lvlOf(id),left=XP_PER_LEVEL-(S.cardXp[id]||0);
  if(level<maxLvlOf(card) && left>0 && left<=40 && (!closest||left<closest.left)){
   closest={left,text:`${card.n}: осталось ${left} XP до ур. ${level+1}`,label:"В матч",target:"match"};
  }
 }
 if(closest)return closest;
 const key=["mega","gold","bronze"].find(k=>S.coins>=PACKS[k].price);
 if(key)return {text:"Хватает на "+PACKS[key].name.toLowerCase(),label:"К паку",target:key};
 const missing=PACKS.bronze.price-S.coins;
 const unit={one:"монета",few:"монеты",many:"монет"}[new Intl.PluralRules("ru").select(missing)];
 return {text:`До бронзового пака ещё ${missing} ${unit}`,label:"В матч",target:"match"};
}
function todayBar(){
 const actions=todayActions(),goal=todayGoal(actions);
 return `<section class="today-bar" aria-label="Сегодня">
  <div class="today-goal"><h3>Сегодня</h3><span>${escapeHtml(goal.text)}</span>
   <button onclick="openToday('${goal.target}')">${escapeHtml(goal.label)}${Album.icon("chevron")}</button>
  </div>
  <div class="today-links">
   <button onclick="openToday('bonus')">Бонус <b>${actions.shop?"готов":"завтра"}</b></button>
   <button onclick="openToday('challenge')">Челленджи <b>${actions.challenges}/3</b></button>
   <button onclick="openToday('quiz')" aria-label="Выше или Ниже, фишки ${quizToday().earnedToday} из ${QUIZ_DAILY_CAP}">Фишки <b>${quizToday().earnedToday}/${QUIZ_DAILY_CAP}</b></button>
   <button onclick="go('train')">Тренировка <b>${actions.attempts}/3</b></button>
  </div>
 </section>`;
}
function openToday(target){
 if(target==="quiz"){go("train");train("game");return}
 if(target==="match")return go("match");
 if(target==="icons" || target==="season"){
  iconsOnly=target==="icons"?true:"season";
  go("coll");
  return;
 }
 if(["classic","draft","challenge","gauntlet"].includes(target)){
  go("cup");
  cup(target);
  return;
 }
 const node=target==="bonus"?$(".daily .bonus")||$(".daily"):$(`.pack.${target} .buy`);
 node.focus({preventScroll:true});
 node.scrollIntoView({block:"center"});
}
function shop(){
 $("#view").innerHTML=`<section id="store">${clubTabs("shop",false)}
  <div class="shop-heading"><h2>Магазин паков</h2>${seasonBar()}</div>
  ${todayBar()}
  <div class="packs">${Object.entries(PACKS).map(([k,p])=>packTile(k,p)).join("")}</div>
  ${dailyBar()}
 </section><section id="reveal" hidden></section>`;
 document.querySelectorAll("[data-pack]").forEach(Album.drawPack);
 if(pulled)showReveal(lastPackKey);
}
function rollCard(P,own=S.own){
 if(!P||!Array.isArray(P.w)||P.w.length!==5||P.w.some(v=>!Number.isFinite(v)||v<0)||P.w.reduce((a,b)=>a+b,0)<=0)return null;
 if(!own[SON.id]&&Math.random()<clamp(P.son||0,0,1))return SON;
 const w=P.w,total=w.reduce((a,b)=>a+b,0);let r=Math.random()*total,i=0;
 for(;i<w.length-1;i++){if(r<w[i])break;r-=w[i]}
 const k=["bronze","silver","gold","epic","icon"][i];
 const pool=currentPool().filter(c=>rar(c.o)===k);
 if(!pool.length)return null;
 const open=pool.filter(c=>!own[c.id]);
 const preferNew=open.length && (k==="bronze" || k==="silver" || Math.random()<.5);
 const src=preferNew?open:pool;
 if(k!=="icon" || !preferNew)return pick1(src);
 // Among unowned Icons, top cards have 4 tickets and other cards have 5.
 const weight=card=>card.o>=94?4:5;
 let ticket=Math.random()*src.reduce((sum,card)=>sum+weight(card),0);
 for(const card of src){
  ticket-=weight(card);
  if(ticket<0)return card;
 }
 return src[src.length-1];
}
// Keep cards, refunds and boosters private until the revision check and write succeed.
function packState(changes){
 return {...S,own:{...S.own},stats:{...S.stats},boosters:{...S.boosters},achDone:{...S.achDone},...changes};
}
function collectCard(state,id){
 state.own[id]=1;
 // Keep the collection record across prestige without counting the same card twice.
 state.stats.collected=Math.max(state.stats.collected,Object.keys(state.own).length);
}
function grantPack(k,state=S){
 const pack=PACKS[k], cards=[];
 const {goldMiss,epicMiss}=readPity(state.pity);
 const eligible=hasPackGuarantee(k);
 const floor=!eligible?0:epicMiss>=PITY_LIMIT.epic-1?85:goldMiss>=PITY_LIMIT.gold-1?80:0;
 let best=0;
 for(let i=0;i<pack.n;i++){
  let c=rollCard(pack,state.own);
  // Keep natural hits. Only replace a missed last slot, before collecting or refunding it.
  if(i===pack.n-1 && best<floor && (c?.o||0)<floor){
   const w=pack.w.map((weight,index)=>index<(floor===85?3:2)?0:weight);
   c=rollCard({w,son:0},state.own);
  }
  if(!c){console.warn("Пустой пул карт для",k);continue}
  best=Math.max(best,c.o);
  const dup=!!state.own[c.id], gain=dup?SELL[rar(c.o)]:0;
  if(dup)state.coins+=gain;
  else collectCard(state,c.id);
  cards.push({id:c.id,dup,gain});
 }
 // Replace the object on the pending save, never mutate the live club on a failed write.
 state.pity=readPity({goldMiss:best>=80?0:goldMiss+1,epicMiss:best>=85?0:epicMiss+Number(eligible)});
 state.stats.packs++;
 const booster=Math.random()<BOOSTER_DROP?pick1(Object.keys(BOOSTERS)):null;
 if(booster)state.boosters[booster]=(state.boosters[booster]||0)+1;
 return {cards,booster,packKey:k};
}
function revealGrantedPack({cards,booster,packKey},earned){
 pulled=cards;
 lastPackKey=packKey;
 sfx("pack");
 setCoins(true);
 showReveal(packKey);
 window.scrollTo(0,0);
 if(booster){
  toast("Бустер · "+BOOSTERS[booster].n);
  confetti(15);
 }
 checkAch(earned);
}
function openPack(k){
 const pack=PACKS[k];
 if(!pack||pulled)return;
 if(S.coins<pack.price){toast("Не хватает монет. Сыграй матч, чтобы заработать.");return}
 const next=packState({coins:S.coins-pack.price});
 const reward=grantPack(k,next);
 const earned=earnAchievements(next);
 if(!save(next))return;
 S=next;
 revealGrantedPack(reward,earned);
}
const revealTimers=new Set();
function clearRevealTimers(){
 for(const timer of revealTimers)clearTimeout(timer);
 revealTimers.clear();
}
function showReveal(packKey){
 clearRevealTimers();
 $("#store").hidden=true;
 const stage=$("#reveal");
 stage.hidden=false;
 stage.innerHTML=`<div class="reveal-bar">
  <button class="btn back-store" onclick="go('shop',true)">${Album.icon("back")} К пакам</button>
  <span id="openedCount" role="status">Открыто 0 из ${pulled.length}</span></div>
  <h2>${escapeHtml(PACKS[packKey]?.name||"Карты пака")}</h2>
  <div class="reveal-cards">${pulled.map((x,i)=>`<div class="flip" role="button" tabindex="0"
    aria-label="Открыть карту ${i+1}" onclick="flip(this,${i})">
   <div class="flip-in" aria-hidden="true">
    <div class="front"><span class="crest"></span><b>FUT МИНИ</b></div>
    <div class="back">${card(DB[x.id])}
     ${x.dup?`<div class="dup">Дубль ${price(x.gain,"+")}</div>`:'<div class="new">Новая карта</div>'}
    </div>
   </div>
  </div>`).join("")}</div>
  <div class="reveal-actions"><span id="revealHint">Нажми на карту, чтобы открыть</span>
   <button class="btn primary" onclick="revealAll()">Открыть все</button></div>`;
 stage.querySelectorAll(".flip").forEach(el=>el.onkeydown=e=>{
  if(e.key==="Enter"||e.key===" "){e.preventDefault();el.click()}
 });
 stage.querySelectorAll(".flip").forEach((el,i)=>{if(pulled[i].opened)flip(el,i,true)});
}
function flip(el,i,restoring=false){
 if(!el.isConnected||!pulled||el.classList.contains("open"))return;
 const item=pulled[i],c=DB[item.id];
 el.classList.add("open");
 el.tabIndex=-1;
 el.setAttribute("aria-disabled","true");
 el.setAttribute("aria-label",`${c.n}, ${ovrOf(c)} ${c.p}. ${item.dup?"Дубль, возврат "+item.gain+" монет":"Новая карта"}`);
 item.opened=true;
 const rarity=c.s?"icon":rar(c.o);
 if(restoring)el.classList.add("restored");
 if(rarity==="icon" || rarity==="epic")el.classList.add(rarity+"-reveal");
 if(!restoring){
  sfx(rarity==="icon"?"flipIcon":rarity==="epic"?"flipEpic":"flip");
  if(rarity==="icon" && !reducedMotion())confetti(c.s?50:25);
 }
 const opened=document.querySelectorAll("#reveal .open").length;
 $("#openedCount").textContent="Открыто "+opened+" из "+pulled.length;
 if(opened===pulled.length){
  clearRevealTimers();
  const count=pulled.filter(x=>!x.dup).length;
  const refund=pulled.reduce((sum,x)=>sum+x.gain,0);
  $(".reveal-actions").innerHTML=`<span role="status">Новых карт — ${count}${refund?" · Возврат "+price(refund):""}</span>
   <button class="btn primary" onclick="go('coll')">В коллекцию ${Album.icon("next")}</button>`;
 }
}
function revealAll(){
 const all=$(".reveal-actions button");
 if(!all || all.disabled || !pulled || pulled.every(item=>item.opened))return;
 all.disabled=true;
 const instant=reducedMotion();
 let delay=0;
 document.querySelectorAll("#reveal .flip").forEach((el,i)=>{
  if(el.classList.contains("open"))return;
  if(instant){el.click();return}
  const c=DB[pulled[i].id],rarity=rar(c.o);
  const timer=setTimeout(()=>{
   revealTimers.delete(timer);
   if(el.isConnected)el.click();
  },delay);
  revealTimers.add(timer);
  delay+=160+(c.s||rarity==="icon"?550:rarity==="epic"?300:0);
 });
}
// Shared player artwork for the pitch, tournament squad and draft offers.
function shieldShirt(c){
 const clubId=clubOf(c),club=CLUBS[clubId];
 return `<span class="shirt" data-pos="${escapeHtml(c.p)}" data-club="${escapeHtml(clubId||"")}"
  ${club?`data-badge="${escapeHtml(club.short)}" title="${escapeHtml(club.name)}"`:""} aria-hidden="true"></span>`;
}
function shieldHeader(c,rating){
 const name=escapeHtml(c.n);
 return `<span class="shield-kit">
   <span class="shield-ovr${rating>=100?" triple":""}">${rating}<small>${escapeHtml(c.p)}</small></span>
   ${shieldShirt(c)}
  </span>
  <b class="nm shield-name${c.n.length>10?" long":""}" title="${name}">${name}</b>`;
}
function lineupShield(c,footer){
 const frame=S.cosmetics.cardFrames[c.id];
 const edition=c.s?"son":rar(c.o);
 return `<span class="player-shield lineup-shield ${edition}${frame?" frame-"+escapeHtml(frame):""}">
  <span class="shield-face">${shieldHeader(c,lineupOvr(c))}${footer}</span>
 </span>`;
}
function slotExperience(c){
 const level=lvlOf(c.id),training=trainBonusOf(c),xp=S.cardXp[c.id]||0;
 const max=level>=maxLvlOf(c);
 const mark=evolutionMark(c,S.evolution.completed[c.id]);
 const stars="★".repeat(level-1)+(training?" +"+training:"");
 return `${mark||stars?`<span class="slot-growth">${mark}${stars}</span>`:""}
 <span class="slot-xp">${max?"МАКС":xp+" / "+XP_PER_LEVEL+" XP"}
  <span><i style="width:${max?100:xp/XP_PER_LEVEL*100}%"></i></span>
 </span>`;
}
function squadSlot(position,i){
 const id=S.lineup[i],c=id!=null?DB[id]:null;
 const progress=c && (lvlOf(id)>=maxLvlOf(c)?"МАКС":(S.cardXp[id]||0)+" XP");
 const label=c?`${c.n}, OVR ${lineupOvr(c)}, ${progress}`:"Добавить игрока";
 return `<button type="button" class="slot" aria-label="${escapeHtml(position+" · "+label)}" onclick="pick(${i})">
  ${c?lineupShield(c,slotExperience(c)):`<span class="empty">${Album.icon("plus")}${escapeHtml(position)}</span>`}
 </button>`;
}
function skillDescription(key,count=1){
 const value=skillValue(key,count).toLocaleString("ru-RU");
 switch(SKILLS[key].type){
  case "rating":return "+"+value+" к рейтингу команды";
  case "luck":return "+"+value+" монет к награде за матч";
  case "def":return "-"+value+"% шанс пропустить";
  case "atk":return "+"+value+"% шанс гола";
 }
}
function teamEffect({icon,n,d},count,description=d){
 return `<li class="team-effect">
  <span class="team-effect-icon">${Album.icon(icon)}</span>
  <div><b>${escapeHtml(n)}</b><small>${escapeHtml(description)}</small></div>
  <span class="team-effect-count">×${count}</span>
 </li>`;
}
function squad(){
 const r=teamRate();
 const chemistry=chemInfo();
 const skills=skillCounts(S.lineup.filter(id=>id!=null).flatMap(id=>skillsOf(DB[id])));
 const skillEntries=Object.entries(skills);
 const sklHtml=skillEntries.length?`<section class="sklbox"><h3>Навыки команды</h3>
  <ul class="team-effects">${skillEntries.map(([key,count])=>teamEffect(SKILLS[key],count,skillDescription(key,count))).join("")}</ul>
  <p class="effect-note">Процентные навыки · Повторы усиливают эффект: 2-й +50%, 3-й +25%. Предел атаки +35%, защиты −45%.</p>
 </section>`:"";
 const bstEntries=Object.entries(S.boosters||{}).filter(([k,v])=>v>0);
 const bstHtml=`<section class="bstbox"><h3>Бустеры <small>До трёх за матч</small></h3>
  ${bstEntries.length?`<ul class="team-effects">${bstEntries.map(([key,count])=>teamEffect(BOOSTERS[key],count)).join("")}</ul>`:
   '<p class="team-effects-empty">Нет бустеров. Открой паки!</p>'}
 </section>`;
 $("#view").innerHTML=`<section class="squad-screen">
  <div class="teamr"><h2>${escapeHtml(TEAM_NAME)}</h2>
   <strong title="Общий рейтинг">OVR <b>${r?Math.round(r):"—"}</b></strong>
  </div>
  ${squadControls()}
  <div class="squad-pitch">
   <div class="field field-${escapeHtml(S.cosmetics.activeField)}">${POS.map(squadSlot).join("")}</div>
   <p class="squad-hint">Нажми на позицию, чтобы выбрать или улучшить игрока</p>
  </div>
  <div class="squad-info">
   <section class="chemistry"><h3>Сыгранность <strong>+${chemistry.bonus} OVR</strong></h3>
    ${chemistry.lines.length?chemistry.lines.map(line=>"<div>"+escapeHtml(line)+"</div>").join(""):"<div>Поставь 3 игроков одного клуба или 3 карты сезона. Максимум +8 OVR.</div>"}
   </section>
   ${sklHtml}${bstHtml}
  </div>
 </section>`;
}
function cardExperience(c){
 const xp=S.cardXp[c.id]||0,level=lvlOf(c.id),max=level>=maxLvlOf(c);
 return `<div class="card-xp"><span>Ур. ${level}${max?" · макс.":""}</span><b>XP: ${xp}${max?"":"/"+XP_PER_LEVEL}</b>
  <div class="progress"><div style="width:${max?100:xp/XP_PER_LEVEL*100}%"></div></div></div>`;
}
function pick(i){
 const pos=POS[i],used=S.lineup.filter((x,j)=>j!==i&&x!=null);
 const list=DB.filter(c=>c.p===pos&&S.own[c.id]&&!used.includes(c.id)).sort((a,b)=>ovrOf(b)-ovrOf(a));
 $("#mbox").innerHTML=`<h2>Выбери игрока · ${escapeHtml(pos)}</h2><div class="row">${list.map(c=>`
  <div class="pickcell">
   <button type="button" class="card-action" aria-label="Поставить в состав · ${escapeHtml(c.n)}" onclick="setP(${i},${c.id})">${card(c)}</button>
   ${cardExperience(c)}
   ${lvlOf(c.id)<maxLvlOf(c)?`<button class="btn sm" aria-label="Улучшить ${escapeHtml(c.n)} до уровня ${lvlOf(c.id)+1} за ${upCost(c)} монет" style="margin-top:6px" onclick="doUp(DB[${c.id}])">Ур. ${lvlOf(c.id)+1} · ${price(upCost(c))}</button>`:""}
  </div>`).join("")||"<p>Нет карточек на эту позицию. Открой паки!</p>"}</div>
  <div style="text-align:center;margin-top:10px">${S.lineup[i]!=null?`<button class="btn" onclick="setP(${i},null)">Убрать игрока</button> `:""}<button class="btn gold" onclick="closeM()">Закрыть</button></div>`;
 openM();
}
function squadControls(){
 const empty=S.lineup.every(id=>id===null);
 const sources=S.squads.flatMap(({name,lineup},i)=>lineup.some(Number.isInteger)?
  [`<button class="btn sm" onclick="copySquad(${i})">Скопировать из: ${escapeHtml(name)}</button>`]:[]);
 return `<section class="presets" aria-label="Составы">
  <div>${S.squads.map(({name,lineup},i)=>{
   const count=lineup.filter(Number.isInteger).length;
   return `<button aria-pressed="${S.activeSquad===i}" onclick="switchSquad(${i})">
    <b>${escapeHtml(name)}</b><small>${count}/7${count===7?" · OVR "+Math.round(teamRate(lineup)):""}</small></button>`;
  }).join("")}</div>
  <div class="row"><button class="btn sm" onclick="renameSquad()">Переименовать</button>
  ${empty?sources.join(""):'<button class="btn sm" onclick="clearSquad()">Очистить пресет</button>'}</div>
 </section>`;
}
function updateSquad(index,lineup,name=S.squads[index]?.name,close=false){
 if(busy || trainingOpen || !S.squads[index])return;
 const squads=S.squads.slice();
 squads[index]={name,lineup:lineup.slice()};
 const next={...S,activeSquad:index,lineup:lineup.slice(),squads};
 if(!save(next))return;
 S=next;
 if(close)closeM();
 squad();
}
function switchSquad(index){
 if(index===S.activeSquad)return;
 if(Number.isInteger(index) && S.squads[index])updateSquad(index,S.squads[index].lineup);
}
function renameSquad(){
 if(busy || trainingOpen)return;
 const i=S.activeSquad,name=prompt("Название состава (до 20 символов)",S.squads[i].name);
 if(name?.trim())updateSquad(i,S.lineup,squadName(name,i));
}
function copySquad(index){
 if(!S.lineup.some(Number.isInteger) && S.squads[index]?.lineup.some(Number.isInteger))
  updateSquad(S.activeSquad,S.squads[index].lineup);
}
function clearSquad(){
 if(!busy && !trainingOpen && S.lineup.some(Number.isInteger) && confirm("Очистить состав? Карты останутся в коллекции."))
  updateSquad(S.activeSquad,Array(7).fill(null));
}
function setP(i,id){
 if(!Number.isInteger(i) || !POS[i])return;
 const lineup=S.lineup.slice();
 lineup[i]=id;
 if(id!==null && (!Number.isInteger(id) || !S.own[id] || DB[id]?.p!==POS[i] ||
  S.lineup.some((v,j)=>v===id && i!==j)))return;
 updateSquad(S.activeSquad,lineup,undefined,true);
}
let savedScrollY=0,modalOpener=null;
function modalBackground(inert){
 for(const area of document.querySelectorAll("header,main,footer"))area.inert=inert;
}
function openM(){
 const modal=$("#modal"),box=$("#mbox");
 if(modal.style.display!=="flex"){
  modalOpener=document.activeElement;
  savedScrollY=window.scrollY;
  document.body.style.top=`-${savedScrollY}px`;
  document.body.classList.add("modal-open");
  modalBackground(true);
 }
 modal.style.display="flex";
 const title=box.querySelector("h2");
 if(title&&!box.querySelector('[role="dialog"]')){
  box.setAttribute("role","dialog");
  box.setAttribute("aria-modal","true");
  box.setAttribute("aria-label",title.textContent);
 }
 box.querySelector("button:enabled")?.focus({preventScroll:true});
}
function closeM(){
 if(penaltyOpen||trainingOpen)return;
 stopTrainingTimer();
 $("#modal").style.display="none";
 modalBackground(false);
 document.body.classList.remove("modal-open");
 document.body.style.top="";
 window.scrollTo(0,savedScrollY);
 const box=$("#mbox");
 box.removeAttribute("role");
 box.removeAttribute("aria-modal");
 box.removeAttribute("aria-label");
 box.querySelector(".icon-picker,.relay-picker,.card-profile")?.remove();
 modalOpener?.focus({preventScroll:true});
 modalOpener=null;
}
$("#modal").addEventListener("keydown",event=>{
 if(event.key==="Escape"&&!event.defaultPrevented)closeM();
});
const TEAMS=["Красные Драконы 🐉","Синие Акулы 🦈","Золотые Орлы 🦅","Чёрные Пантеры 🐆","Огненные Львы 🦁","Ледяные Волки 🐺","Зелёные Ракеты 🚀","Ночные Совы 🦉"];
const SURN=["Громов","Молниев","Тигров","Ветров","Огнев","Стрелков","Буревестников"];
function teamOpponent(team,rating){
 const i=team.lastIndexOf(" ");
 return {n:team.slice(0,i),e:team.slice(i+1),r:rating};
}
function immortalRating(state=S){
 return 94+Math.min(8,Math.floor(state.immortalStreak/2));
}
function newOpp(state=S){
 const D=DIVISIONS[state.div],team=pick1(TEAMS);
 if(state.div===7){
  state.next=teamOpponent(team,immortalRating(state));
  return;
 }
 const progress=Math.min(1,state.divPoints/D.req);
 const base=D.oppMin+(D.oppMax-D.oppMin)*progress;
 state.next=teamOpponent(team,clamp(Math.round(base+Math.random()*4-2),D.oppMin,D.oppMax));
}
function divBar(){
 const d=DIVISIONS[S.div],next=DIVISIONS[S.div+1];
 if(S.div===7){
  const progress=S.immortalStreak%5;
  return `<section class="immortal">
   <strong>Бессмертный · Серия: ${S.immortalStreak} · Рекорд: ${S.immortalBest}</strong>
   <div class="division-track">${Album.icon("gift")} ${progress} / 5
    <div class="progress"><div style="width:${progress*20}%"></div></div>
    <span>${price(STREAK_PRIZE,"+")} и бустер</span>
   </div></section>`;
 }
 return `<div class="division-track"><span>${S.divPoints} / ${d.req} очков</span>
  <div class="progress"><div style="width:${Math.min(100,S.divPoints/d.req*100)}%"></div></div>
  <span>${escapeHtml(next.name)} · ${price(d.bonus,"+")}</span></div>`;
}
function tacticsHtml(){return `<div class="tactics">${Object.entries(TACTICS).map(([k,t])=>`<button class="btn ${k===tactic?'on':''}" onclick="setTactic('${k}')" title="${escapeHtml(t.desc)}">${escapeHtml(t.name)}</button>`).join("")}</div>`}

let challengeRefresh=null;
function clearChallengeRefresh(){
 clearTimeout(challengeRefresh);
 challengeRefresh=null;
}
function cup(mode=S.draft?"draft":S.gauntlet?"gauntlet":"classic"){
 if(fatalRun?.saving && mode!=="duel")return;
 clearChallengeRefresh();
 if(mode!=="duel")fatalRun=null;
 const modes=[["classic","Кубок"],["draft","Драфт"],["challenge","Челлендж"],["gauntlet","Эстафета"],["duel","Дуэль"]];
 $("#view").innerHTML=`<div class="row collection-filter cup-filter" role="group" aria-label="Режим турнира">
  ${modes.map(([id,label])=>`<button class="btn" aria-pressed="${mode===id}" onclick="cup('${id}')" ${fatalRun?.saving?"disabled":""}>${escapeHtml(label)}</button>`).join("")}
 </div>`+(mode==="draft"?draftPage():mode==="challenge"?challengePage():mode==="gauntlet"?gauntletPage():mode==="duel"?fatalPage():classicCup());
 if(mode==="challenge"){
  challengeRefresh=setTimeout(()=>{
   challengeRefresh=null;
   if($("#view .challenges"))cup("challenge");
  },midnightDelay());
 }
}
// Rotate at local midnight, including days when the UTC offset changes.
function dailyChallenges(date=new Date()){
 const day=date.toDateString();
 const seed=Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000;
 return CHALLENGES.map((_,i)=>{
  const index=(seed+i)%CHALLENGES.length;
  const c=CHALLENGES[index],team=TEAMS[(seed+index)%TEAMS.length];
  return {...c,day,opponent:teamOpponent(team,c.rating)};
 });
}
function challengeReason(id){
 if(!validLineup(S.lineup,S.own))return "Заполни все 7 позиций разными игроками.";
 const cards=S.lineup.map(id=>DB[id]);
 if(id==="club"){
  const count=cards.filter(c=>c.c===1).length;
  return count>=4?"":`Игроков «Спартака» в составе · ${count} из 4.`;
 }
 const blocked=cards.filter(c=>id==="yard"?!["bronze","silver"].includes(rar(c.o)):c.s || rar(c.o)==="icon");
 return blocked.length?"Замени в составе · "+blocked.map(c=>c.n).join(", "):"";
}
function challengePage(){
 const challenges=dailyChallenges();
 const complete=c=>S.challengesDone[c.id]===c.day;
 return `<section class="challenges">
  <div class="path-heading"><h2>Испытания дня</h2><strong>${challenges.filter(complete).length} из ${challenges.length}</strong></div>
  <p>За победу в каждом испытании · ${price(CHALLENGE_PRIZE,"+")} и случайный бустер. Обновление в полночь.</p>
  ${challenges.map(c=>{
   const done=complete(c),reason=challengeReason(c.id);
   return `<article class="challenge${done?" done":""}">
    <h3>${escapeHtml(c.name)}</h3>
    <p>${escapeHtml(c.rule)}</p>
    ${reason&&!done?`<p class="challenge-reason">${escapeHtml(reason)}</p>`:""}
    <div class="challenge-action">
     ${done?`<strong>${Album.icon("check")} Награда получена</strong>`:`
      <span>${escapeHtml(c.opponent.n)}<small>OVR ${c.rating}</small></span>
      <button class="btn primary" aria-label="Играть · ${escapeHtml(c.name)}" onclick="startChallenge('${c.id}')" ${reason?"disabled":""}>Играть</button>`}
    </div>
   </article>`;
  }).join("")}
  <button class="btn" onclick="go('squad')">${Album.icon("squad")} Изменить состав</button>
 </section>`;
}
function availableChallenge(id,day){
 const c=dailyChallenges().find(item=>item.id===id);
 let message="";
 if(!c || (day && c.day!==day))message="Испытания обновились. Выбери соперника заново.";
 else if(S.challengesDone[id]===c.day)message="Сегодня награда уже получена.";
 else message=challengeReason(id);
 if(!message)return c;
 cup("challenge");
 toast(message);
 return null;
}
function startChallenge(id){
 if(busy)return;
 const challenge=availableChallenge(id);
 if(!challenge)return;
 clearChallengeRefresh();
 stopMatch2d();
 match(null,challenge);
}

function classicCup(){
 const c=S.cup;
 const steps=CUP_ROUNDS.map((round,i)=>{
  const active=c.active && i===c.stage;
  const done=i<c.stage && (c.active || c.stage===CUP_ROUNDS.length);
  const final=i===CUP_ROUNDS.length-1;
  return `<li class="cup-step${final?" final":""}${active?" active":done?" done":""}" ${active?'aria-current="step"':""}>
   <h3>${final?Album.icon("cup"):""}${escapeHtml(round.n)}</h3>
   <small>Сила ${round.r}</small>
   <span class="cup-status">${active?"Следующий матч":done?Album.icon("check")+" Пройден":"Впереди"}</span>
  </li>`;
 });
 return `<section class="classic-cup">
  <div class="cup-heading">
   <h2>Кубок самых-самых</h2>
   <span class="cup-trophies">${Album.icon("cup")} Трофеи · ${c.trophies}</span>
  </div>
  <p class="cup-caption">Победа в финале · золотой пак, трофей и ${price(CUP_PRIZE)}</p>
  <ol class="cup-grid">${steps.join("")}</ol>
  <div class="row">
   ${c.active?'<button class="btn primary" onclick="playCupRound()">Играть раунд</button>':
    `<button class="btn primary" onclick="startCup()">Начать кубок · ${price(CUP_FEE)}</button>`}
   ${c.freePacks?'<button class="btn gold" onclick="claimCupPack()">Забрать золотой пак</button>':""}
  </div>
 </section>`;
}
function canPayEntry(fee){
 if(S.coins>=fee)return true;
 toast(`Не хватает монет. Для входа нужно ${fee}, на балансе ${formatCoins(S.coins)}.`);
 return false;
}
function startCup(){
 if(busy || S.cup.active || !canPayEntry(CUP_FEE))return;
 const next={...S,coins:S.coins-CUP_FEE,
  cup:{...S.cup,active:true,stage:0,matchPending:false,eliminated:false}};
 if(!save(next))return;
 S=next;
 setCoins(true);
 cup("classic");
}
function playCupRound(){
 const c=S.cup;
 if(busy || !c.active)return;
 if(!validLineup(S.lineup,S.own)){toast("Сначала собери состав из 7 игроков");return}
 const opponent={n:["Кубковые Волки","Кубковые Титаны","Финальные Легенды"][c.stage],
  e:["🐺","⚡","👑"][c.stage],r:CUP_ROUNDS[c.stage].r};
 const next={...S,cup:{...c,matchPending:true},next:opponent};
 if(!save(next))return;
 S=next;
 tab="match";
 nav();
 match();
}
function recordCupResult(win,session,state=S){
 const c=state.cup;
 if(!session?.done || !c.active || !c.matchPending || c.stage!==session.cupStage)return null;
 c.matchPending=false;
 if(!win){
  c.active=false;
  c.eliminated=true;
  state.coins+=150;
  return {tokens:0,final:false,coins:150};
 }
 if(!session.skipped)state.metaCounters={...state.metaCounters,cupWinsNoSkip:state.metaCounters.cupWinsNoSkip+1};
 c.stage++;
 const final=c.stage===CUP_ROUNDS.length;
 if(final){
  c.active=false;
  c.trophies=(c.trophies||0)+1;
  c.freePacks=1;
  state.coins+=CUP_PRIZE;
 }
 const tokens=session.skipped || state.iconPath.claimed ? 0 : final ? 3 : 1;
 state.iconPath.tokens+=tokens;
 return {tokens,final,coins:final?CUP_PRIZE:0};
}
function claimCupPack(){
 if(busy||trainingOpen||!S.cup?.freePacks)return;
 const next=packState({cup:{...S.cup,freePacks:0}});
 const reward=grantPack("gold",next);
 const earned=earnAchievements(next);
 if(!save(next))return;
 S=next;
 go("shop",true);
 revealGrantedPack(reward,earned);
}
function setTactic(k){tactic=k;
 document.querySelectorAll(".tactics .btn").forEach(b=>b.classList.remove("on"));
 const idx=Object.keys(TACTICS).indexOf(k);
 const btns=document.querySelectorAll(".tactics .btn");
 if(btns[idx])btns[idx].classList.add("on");
}
const directions=[["back","Влево"],["up","Вверх"],["next","Вправо"],["down","Вниз"]];
function directionButtons(handler,count=3){
 return directions.slice(0,count).map(([name,label],i)=>
  `<button type="button" class="${count===4?"arrow":"btn big"}" aria-label="${escapeHtml(label)}" onclick="window.${handler}(${i})">${Album.icon(name)}</button>`
 ).join("");
}
let cancelPenaltyShootout=null;
function penaltyShootout(){
 return new Promise(resolve=>{
  penaltyOpen=true;
  let pScore=0,aiScore=0,round=0;

  function render(){
   $("#mbox").innerHTML=`<h2>Серия пенальти</h2>
    <div class="pen">
     <div class="stat">Ты: <b>${pScore}</b> · Соперник: <b>${aiScore}</b></div>
     <p>${round<3 ? "Раунд "+(round+1)+" из 3" : "Раунд "+(round+1)+" · дополнительные удары"}. Куда бьём?</p>
     <div class="dirs">${directionButtons("__pen")}</div>
    </div>`;
   openM();
  }
  function closeSeries(){
   delete window.__pen;
   cancelPenaltyShootout=null;
   penaltyOpen=false;
   closeM();
  }
  cancelPenaltyShootout=()=>{closeSeries();resolve(null)};
  const takePenalty=(dir)=>{
   if(!penaltyOpen||window.__pen!==takePenalty)return;
   const aiDir=Math.floor(Math.random()*3);
   if(dir!==aiDir)pScore++;
   if(Math.random()<.5)aiScore++;
   round++;
   if(round<3 || pScore===aiScore)render();
   else{
    closeSeries();
    const win=pScore>aiScore;
    resolve({a:pScore,b:aiScore,win});
   }
  };
  window.__pen=takePenalty;
  render();
 });
}
function awardMatchXp(state,session,amount){
 if(session.skipped)return null;
 const levels=[];
 let count=0;
 for(const id of new Set(session.lineup||state.lineup)){
  const c=DB[id],level=state.lvl[id]||1;
  if(!c || !state.own[id] || id===session.draft?.loanId)continue;
  count++;
  let xp=Math.min(Number.MAX_SAFE_INTEGER,(state.cardXp[id]||0)+amount);
  if(xp>=XP_PER_LEVEL && level<maxLvlOf(c)){
   xp-=XP_PER_LEVEL;
   state.lvl[id]=level+1;
   levels.push({name:c.n,level:level+1});
  }
  state.cardXp[id]=xp;
 }
 return count?{amount,count,levels}:null;
}
function awardBonus(state,coins){
 const key=pick1(Object.keys(BOOSTERS));
 state.boosters[key]=(state.boosters[key]||0)+1;
 state.coins+=coins;
 return {coins,booster:BOOSTERS[key].n};
}
function recordChallenge(state,challenge,win,skipped){
 if(skipped || !win || state.challengesDone[challenge.id]===challenge.day)return null;
 // A match that crosses midnight counts for the day it was started.
 state.challengesDone[challenge.id]=challenge.day;
 return awardBonus(state,CHALLENGE_PRIZE);
}
function recordImmortal(state,win,skipped){
 const previous=state.immortalStreak;
 const streak=win?previous+(skipped?0:1):0;
 state.immortalStreak=streak;
 state.immortalBest=Math.max(state.immortalBest,streak);
 const chest=win && !skipped && streak%5===0?awardBonus(state,STREAK_PRIZE):null;
 return {previous,streak,best:state.immortalBest,chest};
}

function recordClubMatch(next,m,mvp,win,draw,goals,trophy){
 if(m.skipped)return;
 const totals={...next.seasonStats.totals};
 totals.m++;
 totals[win?"w":draw?"d":"l"]++;
 totals.g+=goals;
 if(trophy)totals.trophies++;
 next.playerStats={...next.playerStats};
 next.seasonStats={...next.seasonStats,totals};
 for(const id of new Set(m.lineup||next.lineup)){
  if(!next.own[id] || id===m.draft?.loanId)continue;
  const line=m.matchStats?.[id];
  for(const stats of [next.playerStats,next.seasonStats]){
   const row=counters(stats[id],PLAYER_FIELDS);
   row.m++;
   if(mvp?.id===id)row.mvp++;
   for(const k of ["g","a","t","s"])row[k]+=line?.[k]||0;
   stats[id]=row;
  }
 }
}
function matchReport(r){
 const events=(r.log||[]).filter(e=>e.kind!=="tackle");
 const p=r.mvp;
 const reason=p?[p.g && "Голы "+p.g,p.a && "Пасы "+p.a,p.s && "Сейвы "+p.s,p.t && "Перехваты "+p.t,
  p.clean && "Сухой матч"].filter(Boolean).join(" · "):"";
 return `<section class="report">
  <h3>Протокол матча</h3>
  ${events.map(e=>`<div class="play ${escapeHtml(e.kind)}"><time>${e.min}′</time>
   <span>${Album.icon(e.kind==="save"?"shield":"goal")} ${escapeHtml(DB[e.playerId]?.n||e.name)}${e.assistName?" (пас: "+escapeHtml(DB[e.assistId]?.n||e.assistName)+")":""}${e.kind==="oppGoal"?" — соперник":e.kind==="save"?" — сейв":""}</span></div>`).join("")||"<p>Без голов и опасных сейвов в основное время</p>"}
  ${p?`<div class="mvp"><b>Лучший игрок (MVP) · ${escapeHtml(DB[p.id]?.n||p.name)}</b><small>${escapeHtml(reason||"OVR "+p.ovr)}</small></div>`:""}
  ${r.skipped?"<p>Пропуск — в статистику клуба не записано</p>":""}
 </section>`;
}
function finish(a,b,luckBonus,shootout=null){
 const session=match2dState;
 if(finished || !session?.done || penaltyOpen)return;
 finished=true;
 clearMatchTimers();
 const win=shootout?shootout.win:a>b,isDraw=!shootout && a===b;
 const {draft,challenge,gauntlet}=session;
 const base=win?150:isDraw?70:30;
 const pay=Math.round(base*TACTICS[session.tactic].reward*(1+S.div*.12));
 // luckBonus already includes both the team skill and the selected booster.
 const gain=pay+(luckBonus||0);
 const contract=session.contractDone>=session.contractTarget?COACH_CONTRACTS[session.contractKey]:null;
 const run=draft||gauntlet;
 const premium=hasModifier(run,"coins_boost")?Math.round(gain*.4):0;
 const earnings=gain+premium+(contract?.reward||0);
 const prestigeBonus=Math.round(earnings*prestigePercent(S.prestige)/100);

 // Keep the entire match settlement private until the revision check succeeds.
 const next={...S,stats:{...S.stats},cup:{...S.cup},iconPath:{...S.iconPath},
  lvl:{...S.lvl},cardXp:{...S.cardXp},achDone:{...S.achDone},
  challengesDone:{...S.challengesDone},boosters:{...S.boosters}};
 next.coins+=earnings+prestigeBonus;
 next.stats.matches++;
 next.stats.goals+=a;
 if(win){
  next.stats.wins++;
  next.wins++;
  if(shootout)next.stats.penWins++;
  next._winStreak=(S._winStreak||0)+1;
  next.bestStreak=Math.max(next.bestStreak,next._winStreak);
 }else next._winStreak=0;

 const xp=awardMatchXp(next,session,(win?20:isDraw?10:5)+(hasModifier(run,"xp_boost")?10:0));
 const points=draft || gauntlet || challenge?0:win?3:isDraw?1:0;
 next.divPoints+=points;
 const D=DIVISIONS[S.div];
 const promoted=!draft && !gauntlet && !challenge && S.div<DIVISIONS.length-1 && next.divPoints>=D.req;
 if(promoted){
  next.div++;
  next.divPoints=0;
  next.coins+=D.bonus;
 }
 let round=null,challengeReward=null,immortal=null;
 let draftCoins=0,draftTokens=0;
 let gauntletReward=null,gauntletTokens=0;
 if(gauntlet){
  next.gauntlet=nextGauntletRound(gauntlet,win,session.skipped);
  if(win && !session.skipped && !gauntlet.prize && next.gauntlet?.prize){
   const prize=gauntletPrizeDef(gauntlet.totalStages);
   gauntletReward=awardBonus(next,prize.coins);
   gauntletReward.pack=prize.pack;
   gauntletTokens=next.iconPath.claimed?0:prize.tokens||0;
   next.iconPath.tokens+=gauntletTokens;
  }
 }else if(draft){
  next.draft=nextDraftRound(draft,win,session.skipped);
  if(win && !session.skipped && !draft.prize && next.draft?.prize){
   draftCoins=DRAFT_PRIZE_COINS;
   draftTokens=next.iconPath.claimed?0:DRAFT_PRIZE_TOKENS;
   next.coins+=draftCoins;
   next.iconPath.tokens+=draftTokens;
  }
 }else if(challenge)challengeReward=recordChallenge(next,challenge,win,session.skipped);
 else{
  if(session.cupStage!=null)round=recordCupResult(win,session,next);
  else if(S.div===7)immortal=recordImmortal(next,win,session.skipped);
  newOpp(next);
 }
 const wonFinal=gauntletReward || (draft && draftCoins);
 const ticket=wonFinal && hasModifier(run,"extra_booster")?awardBonus(next,0).booster:null;
 const mvp=matchMvp(session);
 recordClubMatch(next,session,mvp,win,isDraw,a,round?.final);
 const evolution=progressEvolution(next,session,win,b);
 const earned=earnAchievements(next);
 if(!save(next)){
  busy=false;
  addMatchEvent("Результат не сохранён. Обнови страницу перед следующей игрой.");
  $(".match-controls").innerHTML='<button class="btn" onclick="location.reload()">Обновить страницу</button>';
  return;
 }
 const total=next.coins-S.coins;
 S=next;
 if(round?.final || gauntletReward || (next.draft?.prize && draft))sfx("win");
 if(xp?.levels.length)sfx("levelUp");
 setCoins(true);
 checkAch(earned);
 if(win)confetti(90);
 busy=false;
 session.result={premium,ticket,evolution,log:session.log||[],mvp,
  fixture:session.fixture,a,b,shootout,total,gain,contract,points,xp,prestigeBonus,
  challenge:!!challenge,challengeReward,immortal,round,win,
  gauntlet:!!gauntlet,gauntletReward,gauntletTokens,gauntletPrize:!!gauntletReward,
  gauntletContinues:!!gauntlet && !!next.gauntlet && !next.gauntlet.prize,
  usedBoosters:session.usedBoosters,skipNote:session.skipNote,
  achievementCoins:earned.reduce((sum,item)=>sum+item.reward,0),
  outcome:win?"Победа":isDraw?"Ничья":"Поражение",
  draft:!!draft,prize:!!draft && !!S.draft?.prize,draftCoins,draftTokens,
  continues:draft?!!S.draft && !S.draft.prize:!!round && win && !round.final,
  skipped:session.skipped,promoted:promoted?DIVISIONS[S.div].name:null,
  promotionBonus:promoted?D.bonus:0
 };
 renderMatchResult(session.result);
}
function evolutionResult(evolution){
 const title="Эволюция · "+escapeHtml(DB[evolution.id].n);
 if(evolution.done)return title+" · Завершена!";
 const options=evolutionGoals(evolution).slice(2).map(goal=>
  escapeHtml(goal.text)+" "+Math.min(goal.value,goal.target)+"/"+goal.target);
 return `${title} · Матчи ${evolution.matches} · Победы ${evolution.wins}
  <br><small>Шаг 3 · ${options.join(" или ")}</small>`;
}
function renderMatchResult(r){
 const {round,draft,shootout,contract,immortal,xp}=r;
 const line=(label,valueHtml)=>`<div class="reward-row"><span>${escapeHtml(label)}</span><b>${valueHtml}</b></div>`;
 const bonus=(label,reward)=>reward?
  line(label,price(reward.coins,"+"))+line("Бустер",escapeHtml(reward.booster)):"";
 let action='Играть ещё',next=()=>go("match");
 if(r.gauntlet){
  action=r.gauntletContinues?"К следующему этапу":"Вернуться в эстафету";
  next=()=>cup("gauntlet");
 }else if(r.challenge){
  action="К испытаниям";
  next=()=>cup("challenge");
 }else if(r.continues){
  action="К следующему раунду";
  next=draft?()=>cup("draft"):playCupRound;
 }else if(draft){
  action="Вернуться в драфт";
  next=()=>cup("draft");
 }else if(round){
  action=round.final?"Забрать золотой пак":"Вернуться в кубок";
  next=round.final?claimCupPack:()=>cup("classic");
 }
 const status=r.gauntletPrize?"Эстафета выиграна":r.gauntletContinues?"Этап пройден":
  r.gauntlet?"Эстафета завершена":r.challenge?(r.challengeReward?"Испытание пройдено":r.win?"":"Можно попробовать ещё раз"):
  draft&&r.skipped&&!r.continues?"Драфт завершён без XP за матч и приза за финал":
  r.prize?"Драфт выигран":round?.final?"Кубок выигран":
  r.continues?"Выход в следующий раунд":draft?"Драфт завершён":round?"Кубок завершён":"";
 $("#view").innerHTML=`<section class="game result">
  <h2 tabindex="-1">${escapeHtml(r.outcome)}</h2>
  ${matchBoard(r.fixture,r.a+" : "+r.b)}
  ${boosterBadges(r.usedBoosters)}
  ${r.skipped && r.skipNote && (!draft || r.continues)?`<p class="skip-note">${escapeHtml(r.skipNote)}</p>`:""}
  ${shootout?`<p class="series">Пенальти · ${shootout.a} : ${shootout.b}</p>`:""}
  ${status?`<p class="result-note">${escapeHtml(status)}</p>`:""}
  ${r.evolution?`<p class="result-note">${evolutionResult(r.evolution)}</p>`:""}
  ${r.skipped && round?.final?"<p class='skip-note'>Трофей добавлен в Кубок. Архив сезона учитывает только финалы без пропуска.</p>":""}
  ${matchReport(r)}
  <div class="payout">
   <div class="total">Всего за матч ${price(r.total,"+")}</div>
   ${line("За игру",price(r.gain,"+"))}
   ${r.premium?line("Премиальные",price(r.premium,"+")):""}
   ${r.ticket?line("Счастливый билет","+1 · "+escapeHtml(r.ticket)):""}
   ${r.prestigeBonus?line("Престиж",price(r.prestigeBonus,"+")):""}
   ${contract?line(contract.name,price(contract.reward,"+")):""}
   ${r.draftCoins?line("Победа в драфте",price(r.draftCoins,"+")):""}
   ${r.draftTokens?line("Путь к Кумиру","+"+tokenCount(r.draftTokens)):""}
   ${round?.coins?line(round.final?"Победа в кубке":"Участие в кубке",price(round.coins,"+")):""}
   ${bonus("Победа в эстафете",r.gauntletReward)}
   ${r.gauntletTokens?line("Путь к Кумиру","+"+tokenCount(r.gauntletTokens)):""}
   ${r.gauntletPrize?line("Приз эстафеты",Album.icon("gift")+" "+escapeHtml(PACKS[r.gauntletReward.pack].name)):""}
   ${bonus("Челлендж",r.challengeReward)}
   ${bonus("Сундук за серию",immortal?.chest)}
   ${r.achievementCoins?line("Достижения",price(r.achievementCoins,"+")):""}
   ${r.promotionBonus?line("Повышение",price(r.promotionBonus,"+")):""}
   ${r.points?line("Очки дивизиона","+"+r.points):""}
   ${r.promoted?line("Новый дивизион",escapeHtml(r.promoted)):""}
   ${immortal?line(r.win?"Серия побед":"Прошлая серия",(r.win?immortal.streak:immortal.previous)+" · Рекорд: "+immortal.best):""}
   ${round?.tokens?line("Путь к Кумиру","+"+tokenCount(round.tokens)):""}
   ${r.prize||round?.final?line(r.prize?"Приз драфта":"Приз кубка",Album.icon("gift")+" Золотой пак"):""}
   ${xp?line("Опыт за матч","+"+xp.amount+" XP × "+xp.count):""}
   ${xp?.levels.length?`<div class="level-ups"><b>Повышение уровня</b>
    ${xp.levels.map(c=>`<span>${escapeHtml(c.name)} · ур. ${c.level}</span>`).join("")}</div>`:""}
  </div>
  ${r.gauntletPrize?gauntletPackButton():r.prize?draftPackButton():`<button id="resultAction" class="btn primary kickoff">${escapeHtml(action)} ${Album.icon("next")}</button>`}
 </section>`;
 if(!r.prize && !r.gauntletPrize)$("#resultAction").onclick=next;
 window.scrollTo(0,0);
 $(".result h2").focus({preventScroll:true});
}
let trainStat=null;
function statPicker(c){
 if(!c)return "";
 const stats=cardStats(c);
 return `<section class="stat-picker">
  <aside aria-hidden="true">${card(c)}</aside>
  <h3>${escapeHtml(c.n)} · выбери характеристику</h3>
  <div>${stats.map((value,i)=>`<button type="button" aria-pressed="${trainStat===i}" onclick="selectTrainStat(${i})" ${value>=99?"disabled":""}>
   ${escapeHtml(LBL[i])} <b>${value>=99?"МАКС":value+" +1"}</b></button>`).join("")}</div>
 </section>`;
}
function selectTrainStat(i){
 if(trainingOpen || !window.__trainCard || !(cardStats(window.__trainCard)[i]<99))return;
 trainStat=i;
 document.querySelectorAll(".stat-picker button").forEach((button,index)=>button.setAttribute("aria-pressed",String(index===i)));
}
function trainingCard(id){
 const c=DB[id],selected=window.__trainCard===c;
 const maxed=trainBonusOf(c)>=5||cardStats(c).every(v=>v>=99);
 return `<div class="pickcell">
  <button type="button" class="card-action" aria-pressed="${selected}" aria-label="Тренировать · ${escapeHtml(c.n)}"
   ${maxed?"disabled":""} onclick="selectTrainCard(${id})">${card(c)}</button>
  ${selected?'<strong class="train-selected">Выбрана</strong>':""}
  ${cardExperience(c)}
  ${maxed?'<small>МАКС тренировок</small>':""}
 </div>`;
}
let trainingMode="exercise";
function train(mode="exercise"){
 if(trainingOpen || busy)return;
 stopTrainingTimer();
 trainingMode=mode;
 nav();
 const tabs=`<div class="row collection-filter train-tabs" role="group" aria-label="Раздел тренировки">
  <button class="btn" aria-pressed="${mode==="exercise"}" onclick="train()">Упражнения</button>
  <button class="btn" aria-pressed="${mode!=="exercise"}" onclick="train('game')">Выше или Ниже</button>
 </div>`;
 if(mode!=="exercise"){
  $("#view").innerHTML=tabs+quizPanel(mode);
  return;
 }
 const selected=window.__trainCard;
 if(selected && (!S.lineup.includes(selected.id)||trainBonusOf(selected)>=5||cardStats(selected).every(v=>v>=99))){
  delete window.__trainCard;
 }
 if(!window.__trainCard || cardStats(window.__trainCard)[trainStat]>=99)trainStat=null;
 const used=trainUsedToday();
 $("#view").innerHTML=tabs+`<h2>Тренировка</h2>
 <p style="text-align:center;color:var(--muted);margin-bottom:6px">Успешная мини-игра даёт карте <b>+1 к характеристике</b> (макс +5). 3 попытки в день.</p>
 <p style="text-align:center;color:var(--award);font-weight:900">Сегодня: ${used} / 3</p>
 <div class="train">
  ${statPicker(window.__trainCard)}
  <h3 style="text-align:center;margin:10px 0">Выбери тип тренировки:</h3>
  <div class="trow">
   <div class="tcard"><h3>Пенальти</h3><p>3 удара по движущейся мишени. Точность решает.</p><button class="btn ${used<3?'green':''}" ${used>=3?'disabled':''} aria-label="Играть · Пенальти" onclick="startTrain('pen')">Играть</button></div>
   <div class="tcard"><h3>Дриблинг</h3><p>Повтори последовательность стрелок. Ритм решает.</p><button class="btn ${used<3?'green':''}" ${used>=3?'disabled':''} aria-label="Играть · Дриблинг" onclick="startTrain('drib')">Играть</button></div>
   <div class="tcard"><h3>Сейв</h3><p>Следи за стрелкой. Отбей 2 из 3 ударов до конца таймера.</p><button class="btn ${used<3?'green':''}" ${used>=3?'disabled':''} aria-label="Играть · Сейв" onclick="startTrain('save')">Играть</button></div>
  </div>
  <h3 style="text-align:center;margin:14px 0">Выбери карту для тренировки:</h3>
  <p class="xp-note">Каждые ${XP_PER_LEVEL} XP дают карте бесплатный уровень до её максимума. За победу — 20 XP, за ничью — 10, за поражение — 5. В драфте XP получают только свои карты. При пропуске XP нет. ${draftPrizeText()}</p>
  <div class="row">${S.lineup.filter(id=>id!=null).map(trainingCard).join("")}</div>
 </div>`;
}
function selectTrainCard(id){
 const c=DB[id];
 if(trainBonusOf(c)>=5){toast("Эта карта уже прокачана тренировками! ★");return}
 if(trainUsedToday()>=3){toast("На сегодня лимит тренировок исчерпан! Заходи завтра");return}
 if(cardStats(c).every(v=>v>=99)){toast("Все характеристики уже на максимуме.");return}
 if(window.__trainCard!==c)trainStat=null;
 window.__trainCard=c;
 train();
 $(".stat-picker").scrollIntoView({block:"start"});
 $(".stat-picker button:enabled")?.focus({preventScroll:true});
}
function startTrain(kind){
 if(trainUsedToday()>=3){toast("На сегодня лимит тренировок исчерпан!");return}
 if(!window.__trainCard){toast("Сначала выбери карту внизу!");return}
 const c=window.__trainCard;
 if(trainBonusOf(c)>=5){toast("Эта карта уже прокачана тренировками!");return}
 if(trainStat==null || cardStats(c)[trainStat]>=99){
  toast("Выбери характеристику для тренировки.");
  $(".stat-picker")?.scrollIntoView({block:"center"});
  return;
 }
 trainingOpen=true;
 if(kind==="pen") trainPen(c);
 else if(kind==="drib") trainDrib(c);
 else trainSave(c);
}
function trainingAttempt(){
 return {...S,trainUsed:trainUsedToday()+1,trainToday:new Date().toDateString()};
}
function trainSuccess(c){
 trainingOpen=false;
 if(trainBonusOf(c)>=5){toast("Карта уже прокачана!");return}
 const next=trainingAttempt();
 const bonus={...S.trainBonus[c.id]};
 const idx=trainStat;
 if(idx==null || !(cardStats(c)[idx]<99))return;
 bonus[idx]=(bonus[idx]||0)+1;
 next.trainBonus={...S.trainBonus,[c.id]:bonus};
 next.stats={...S.stats,trainOk:S.stats.trainOk+1};
 next.achDone={...S.achDone};
 const earned=earnAchievements(next);
 if(!save(next))return;
 S=next;
 train();
 checkAch(earned);
 toast("Успех! "+c.n+" · "+LBL[idx]+" +1");
 confetti(20);
}
function trainFail(){
 trainingOpen=false;
 const next=trainingAttempt();
 if(!save(next))return;
 S=next;
 train();
 toast("Неудача. Попытка потрачена.");
}
function completeTraining(c,success){
 if(!trainingOpen)return;
 if(success)trainSuccess(c);
 else trainFail();
 closeM();
}
function trainPen(c){
 let attempts=0,hits=0,token=0;
 function step(){const id=++token,pos=15+Math.random()*70,y=15+Math.random()*55;
  $("#mbox").innerHTML=`<h2>Пенальти · ${escapeHtml(c.n)}</h2><div class="mg">
   <div class="hint">Удар ${attempts+1}/3. Попади в мишень</div>
   <div class="stage"><div class="goal"></div>
    <button class="target" type="button" aria-label="Удар по мишени" style="left:${pos}%;top:${y}%;transform:translate(-50%,-50%)" onclick="window.__penHit(true,${id})">${Album.icon("target")}</button>
   </div></div>`;
  openM();
  window.__penHit=(hit,t)=>{
   if(t!==token || attempts>=3 || !trainingOpen)return;
   stopTrainingTimer();
   if(hit)hits++;
   attempts++;
   if(attempts<3)trainingTimer=setTimeout(step,350);
   else done();
  };
  trainingTimer=setTimeout(()=>{
   if(id!==token || attempts>=3 || !trainingOpen)return;
   attempts++;
   if(attempts<3)step();
   else done();
  },2500);
 }
 function done(){stopTrainingTimer();token++;delete window.__penHit;completeTraining(c,hits>=2)}
 step()
}
function trainDrib(c){
 let seq=[],input=[];
 function gen(){seq=[];for(let i=0;i<5;i++)seq.push(Math.floor(Math.random()*4));}

 function render(){
  const seqHtml=seq.map((v,i)=>{
   const [name,label]=directions[v];
   if(i<input.length) return `<span class="hit" role="img" aria-label="${escapeHtml(label)}">${Album.icon(name)}</span>`;
   if(i===input.length) return `<span class="cur" role="img" aria-current="step" aria-label="${escapeHtml(label)}">${Album.icon(name)}</span>`;
   return `<span style="opacity:.3" role="img" aria-label="${escapeHtml(label)}">${Album.icon(name)}</span>`;
  }).join("");
  $("#mbox").innerHTML=`<h2>Дриблинг · ${escapeHtml(c.n)}</h2>
   <div class="mg">
    <div class="hint">Повтори последовательность</div>
    <div class="seq">${seqHtml}</div>
    <div class="directions">${directionButtons("__dr",4)}</div>
    <div style="margin-top:10px;color:var(--muted)">${input.length}/${seq.length}</div>
   </div>`;
  openM();
 }
 window.__dr=(i)=>{
  if(i!==seq[input.length])return completeTraining(c,false);
  input.push(i);
  if(input.length===seq.length)completeTraining(c,true);
  else render();
 };
 gen();render();
}
let trainingTimer=null;
function stopTrainingTimer(){
 clearTimeout(trainingTimer);
 trainingTimer=null;
}
function trainSave(c){
 stopTrainingTimer();
 const times=[1300,1100,950],sectors=["Лево","Центр","Право"];
 let round=0,hits=0;
 const box=$("#mbox");
 box.innerHTML=`<h2>Сейв · ${escapeHtml(c.n)}</h2><div class="mg save-drill">
  <p class="hint" aria-live="polite">Приготовься</p>
  <div class="save-goal">${["back","up","next"].map(name=>`<span>${Album.icon(name)}</span>`).join("")}</div>
  <div class="save-clock"></div>
  <div class="directions">${sectors.map(name=>`<button type="button" class="btn" disabled>${escapeHtml(name)}</button>`).join("")}</div>
 </div>`;
 const hint=box.querySelector(".hint"),clock=box.querySelector(".save-clock");
 const arrows=box.querySelectorAll(".save-goal span"),buttons=box.querySelectorAll(".directions button");
 function startRound(){
  const target=Math.floor(Math.random()*3),duration=times[round];
  const deadline=performance.now()+duration;
  let answered=false;
  hint.textContent=`Удар ${round+1}/3 · ${sectors[target]}`;
  arrows.forEach((arrow,i)=>arrow.classList.toggle("aim",i===target));
  clock.innerHTML=`<i style="animation-duration:${duration}ms"></i>`;
  function answer(index){
   if(answered || !trainingOpen)return;
   answered=true;
   stopTrainingTimer();
   const late=index==null || performance.now()>=deadline;
   const hit=!late && index===target;
   if(hit)hits++;
   round++;
   hint.textContent=(late?"Не успел":hit?"Сейв!":"Мимо!")+` · Отбито ${hits}/3`;
   clock.replaceChildren();
   buttons.forEach(button=>{button.disabled=true;button.onclick=null});
   trainingTimer=setTimeout(()=>{
    if(round===times.length)completeTraining(c,hits>=2);
    else startRound();
   },600);
  }
  buttons.forEach((button,i)=>{
   button.disabled=false;
   button.onclick=()=>answer(i);
  });
  buttons[1].focus({preventScroll:true});
  trainingTimer=setTimeout(()=>answer(null),duration);
 }
 openM();
 trainingTimer=setTimeout(startRound,650);
}

function iconChoices(){
 return currentPool().filter(c=>isTopIcon(c) && !S.own[c.id]);
}
function iconPathPanel(){
 const {tokens,claimed,cycle,history,claimedId,coinsClaimed}=S.iconPath;
 const cost=iconCost(),available=iconChoices().length>0;
 const prize=claimedId!=null?"В клубе · "+escapeHtml(DB[claimedId].n):coinsClaimed?"Получено "+PACKS.gold.price+" монет":"Награда получена";
 return `<section class="icon-path" aria-labelledby="pathTitle">
  <div class="path-heading">
   <h3 id="pathTitle">Путь к Кумиру · Круг ${cycle}</h3>
   <strong>${claimed?"Приз получен":"Жетоны "+tokens+" / "+cost}</strong>
  </div>
  <p>В клубе ${DB.filter(c=>isTopIcon(c)&&S.own[c.id]).length} из ${DB.filter(isTopIcon).length} Кумиров 94+ · Через Путь получено ${history.length}</p>
  ${claimed?`<p class="path-note">Круг ${cycle} завершён · доступен Круг ${cycle+1}</p>
   <p>${prize}. Остаток жетонов · ${tokens}</p>
   <button class="btn gold" onclick="restartIconPath()">Начать новый путь</button>
   <p>Следующий круг · ${tokenCount(iconCost(cycle+1))}. Жетоны снова начисляются после старта.</p>`:`
   <div class="progress" aria-hidden="true"><div style="width:${Math.min(100,tokens/cost*100)}%"></div></div>
   <p>Победы в Кубке дают 1 жетон за раунд и 3 за финал. Финалы Драфта и Эстафеты 3×7 — по 2. Пропуски не учитываются.</p>
   <p class="path-note">${available?"За "+tokenCount(cost)+" выбери одного Кумира 94+.":"Все доступные Кумиры уже в клубе. За "+tokenCount(cost)+" получи "+PACKS.gold.price+" монет."}</p>
   ${tokens<cost?"":available?'<button class="btn gold" type="button" onclick="openIconPicker()">Выбрать Кумира</button>':
    '<button class="btn gold" type="button" onclick="claimPathCoins()">Забрать '+PACKS.gold.price+' монет</button>'}`}
 </section>`;
}
function refreshPath(){
 nav();
 showCollection(true);
 const target=$(".icon-path button")||$(".album-tabs [aria-pressed=true]");
 target?.focus?.({preventScroll:true});
}
function restartIconPath(){
 const path=S.iconPath;
 if(busy || trainingOpen || !path.claimed)return;
 const next={...S,iconPath:{...path,cycle:path.cycle+1,claimed:false,claimedId:null,coinsClaimed:false}};
 if(!save(next))return;
 S=next;
 refreshPath();
}
function completedPath(path,id){
 return {...path,tokens:path.tokens-iconCost(path.cycle),claimed:true,claimedId:id,
  coinsClaimed:id===null,history:id===null?path.history:[...path.history,id]};
}
async function claimPathCoins(){
 const path=S.iconPath;
 const claim=()=>{
  if(path!==S.iconPath || busy || trainingOpen || path.claimed || path.tokens<iconCost() || iconChoices().length)return;
  const next={...S,coins:S.coins+PACKS.gold.price,iconPath:completedPath(path,null)};
  if(!save(next))return;
  S=next;
  setCoins(true);
  refreshPath();
  sfx("receive");
 };
 try{
  if(navigator.locks)await navigator.locks.request(KEY+"-icon-path",claim);
  else claim();
 }catch(error){console.warn("Путь к Кумиру",error);toast("Проверь прогресс Пути к Кумиру.")}
}
function claimIcon(id,picker){
 if(!picker.isConnected || busy || trainingOpen)return;
 const {tokens,claimed}=S.iconPath;
 const choice=iconChoices().find(c=>c.id===id);
 if(claimed || tokens<iconCost() || !choice){
  closeM();
  refreshPath();
  toast("Выбор изменился. Проверь доступные карты.");
  return;
 }
 const next=packState({iconPath:completedPath(S.iconPath,id)});
 collectCard(next,id);
 const earned=earnAchievements(next);
 if(!save(next)){
  picker.querySelector(".picker-error").textContent="Выбор не сохранён. Обнови страницу и проверь прогресс.";
  return;
 }
 S=next;
 checkAch(earned);
 closeM();
 refreshPath();
 $("#collection").scrollIntoView({block:"nearest"});
}
function openIconPicker(){
 const options=iconChoices();
 if(S.iconPath.claimed || S.iconPath.tokens<iconCost() || !options.length){
  showCollection(true);
  return;
 }
 openCardPicker(options,"Выбрать Кумира",
  `Один игрок за ${tokenCount(iconCost())}. После подтверждения выбор не изменить.`,
  "icon-path",claimIcon);
}
function openCardPicker(options,title,hint,lock,claimCard,caption=()=>""){
 const box=$("#mbox");
 box.innerHTML=`<div class="icon-picker" role="dialog" aria-modal="true" aria-labelledby="pickerTitle" aria-describedby="pickerHint">
  <h2 id="pickerTitle">${escapeHtml(title)}</h2>
  <p id="pickerHint">${escapeHtml(hint)}</p>
  <div class="row">${options.map(c=>`<div class="icon-option">
   ${card(c)}${caption(c)}
   <button type="button" aria-label="Выбрать ${escapeHtml(c.n)}, OVR ${c.o}" aria-pressed="false">Выбрать</button>
  </div>`).join("")}</div>
  <p class="picker-error" role="alert"></p>
  <div class="row picker-actions">
   <button class="btn" type="button" onclick="closeM()">Отмена</button>
   <button class="btn gold" type="button" disabled>Подтвердить</button>
  </div>
 </div>`;
 const picker=box.firstElementChild;
 const buttons=picker.querySelectorAll(".icon-option button");
 const confirmButton=picker.querySelector(".btn.gold");
 const error=picker.querySelector(".picker-error");
 let selected=null;
 buttons.forEach((button,i)=>button.onclick=()=>{
  selected=options[i].id;
  buttons.forEach(item=>{
   item.setAttribute("aria-pressed",String(item===button));
   item.textContent=item===button?"Выбран":"Выбрать";
  });
  confirmButton.disabled=false;
  error.textContent="";
 });
 confirmButton.onclick=async()=>{
  if(confirmButton.disabled)return;
  confirmButton.disabled=true;
  buttons.forEach(button=>button.disabled=true);
  const claim=()=>claimCard(selected,picker);
  // Serialize simultaneous confirmations across tabs where Web Locks are available.
  try{
   if(navigator.locks)await navigator.locks.request(KEY+"-"+lock,claim);
   else claim();
  }catch{
   error.textContent="Не удалось подтвердить выбор. Попробуй ещё раз.";
  }finally{
   buttons.forEach(button=>button.disabled=false);
   confirmButton.disabled=false;
  }
 };
 picker.onkeydown=trapPickerFocus;
 openM();
 box.scrollTop=0;
 buttons[0].focus();
}
function trapPickerFocus(event){
  const picker=event.currentTarget;
  if(event.key==="Escape"){event.preventDefault();closeM()}
  if(event.key!=="Tab")return;
  const enabled=picker.querySelectorAll("button:enabled");
  const first=enabled[0],last=enabled[enabled.length-1];
  if(event.shiftKey?event.target===first:event.target===last){
   event.preventDefault();
   (event.shiftKey?last:first).focus();
  }
}
let evolutionPick=null,branchPick=null;
function evolutionProfile(c){
 const {active,completed}=S.evolution;
 if(!canEvolve(c,S.own))return '<p>Эволюция недоступна для Кумиров и секретной карты.</p>';
 const branch=completed[c.id]||(active?.id===c.id && active.branch);
 const status=completed[c.id]?"Завершена":branch?"В процессе":active?"Слот занят":"Доступна";
 return `<div class="evo-profile">
  <span>Эволюция · ${status}${branch?" · "+escapeHtml(evolutionBranch(c,branch).name):""}</span>
  <button class="btn sm" onclick="closeM();previewEvolution(${c.id})">К эволюциям</button>
 </div>`;
}
function previewEvolution(id){
 evolutionPick=id;
 branchPick=null;
 showCollection("evo");
 const target=$("#evoCard")||$(".evolutions h2");
 target?.focus({preventScroll:true});
 target?.scrollIntoView({block:"nearest"});
}
function chooseBranch(branch){
 if(!EVO_BRANCHES.includes(branch) || S.evolution.active || !canEvolve(DB[evolutionPick],S.own))return;
 branchPick=branch;
 document.querySelectorAll(".branch").forEach(el=>{
  const selected=el.dataset.branch===branch;
  el.querySelector("button").setAttribute("aria-pressed",String(selected));
  el.querySelector("button").textContent=selected?"Выбрано":"Выбрать";
 });
 const start=$("#startEvo");
 start.disabled=false;
 start.textContent="Начать · "+evolutionBranch(DB[evolutionPick],branch).name;
}
function startEvolution(){
 const id=evolutionPick,branch=branchPick;
 if(busy || trainingOpen || S.evolution.active || !Number.isInteger(id) || !canEvolve(DB[id],S.own) ||
    S.evolution.completed[id] || !EVO_BRANCHES.includes(branch))return;
 const active={id,branch,matches:0,wins:0,actions:0,clean:0};
 const next={...S,evolution:{...S.evolution,active}};
 if(!save(next))return;
 S=next;
 previewEvolution(id);
}
function cancelEvolution(){
 const active=S.evolution.active;
 if(busy || trainingOpen || !active || !confirm("Отменить эволюцию? Прогресс этой карты сбросится. Завершённые эволюции сохранятся."))return;
 const next={...S,evolution:{...S.evolution,active:null}};
 if(!save(next))return;
 S=next;
 previewEvolution(active.id);
}
function evolutionSteps(a){
 const [first,second,...options]=evolutionGoals(a);
 const item=g=>`<span class="${g.value>=g.target?"met":""}">${escapeHtml(g.text)} <b>${Math.min(g.value,g.target)}/${g.target}</b></span>`;
 return `<ol class="evo-steps"><li>${item(first)}</li><li>${item(second)}</li>
  <li>${options.map(item).join("<em>или</em>")}</li></ol>`;
}
function branchPreview(c,branch,active){
 const info=evolutionBranch(c,branch),before=effectiveCard(c,null),after=effectiveCard(c,branch);
 const row=(name,a,b)=>`<div><span>${escapeHtml(name)}</span><b>${a}</b>→<strong>${b}</strong></div>`;
 return `<article class="branch ${branch}" data-branch="${branch}">
  <h3>${Album.icon(info.icon)} ${escapeHtml(info.name)}</h3>
  <p>${escapeHtml(info.effect)}</p>
  <div class="evo-values">${row("OVR",before.ovr,after.ovr)}
   ${LBL.map((label,i)=>row(label,before.stats[i],after.stats[i])).join("")}</div>
  ${evolutionSteps(active||{branch,matches:0,wins:0,actions:0,clean:0})}
  ${active?"":`<button class="btn" aria-label="Выбрать ветку «${escapeHtml(info.name)}»" aria-pressed="${branchPick===branch}" onclick="chooseBranch('${branch}')">${branchPick===branch?"Выбрано":"Выбрать"}</button>`}
 </article>`;
}
function evolutionPage(){
 const {active,completed}=S.evolution;
 const choices=DB.filter(c=>canEvolve(c,S.own) && !completed[c.id]).sort((a,b)=>ovrOf(b)-ovrOf(a));
 const c=DB[active?.id]||choices.find(item=>item.id===evolutionPick)||choices[0];
 if(c?.id!==evolutionPick){evolutionPick=c?.id;branchPick=null}
 const done=Object.keys(completed).map(id=>`<button class="leader" data-profile="${id}" onclick="openCardProfile(${id})">
  <span>${escapeHtml(DB[id].n)}</span><b>${escapeHtml(evolutionBranch(DB[id],completed[id]).name)}</b></button>`).join("");
 return `<section class="evolutions">
  <h2 tabindex="-1">${active?"Эволюция в процессе":"Эволюции"}</h2>
  <p>Бесплатно · 1 слот · один раз на карту за сезон Престижа. Кумиры и секретная карта не участвуют.</p>
  ${!c?"<p>Нет доступных карт. Пополни коллекцию, чтобы начать новую эволюцию.</p>":`
   ${active?"":`<label>Карта для эволюции<select id="evoCard" onchange="previewEvolution(Number(this.value))">
    ${choices.map(item=>`<option value="${item.id}" ${item.id===c.id?"selected":""}>${escapeHtml(item.n)} · ${escapeHtml(item.p)} · OVR ${ovrOf(item)}</option>`).join("")}</select></label>`}
   <p>Все шаги считаются со старта. Играй этой картой без пропуска. В шаге 3 достаточно одного условия.</p>
   <h3>До → После · ${escapeHtml(c.n)}</h3>
   <div class="branches">
    ${active?`<div class="evo-player">${card(c)}<p>${S.lineup.includes(c.id)?"В текущем составе":"Вне текущего состава"}</p></div>
     ${branchPreview(c,active.branch,active)}`:EVO_BRANCHES.map(branch=>branchPreview(c,branch)).join("")}
   </div>
   ${active?'<button class="btn" onclick="cancelEvolution()">Отменить эволюцию</button>':
    `<button class="btn gold" id="startEvo" onclick="startEvolution()" ${branchPick?"":"disabled"}>${branchPick?"Начать · "+escapeHtml(evolutionBranch(c,branchPick).name):"Начать эволюцию"}</button>`}
   <p>Предел характеристик — 99. Завершение автоматическое. Престиж сбрасывает все эволюции.</p>`}
  ${done?`<h3>Завершены в этом сезоне</h3>${done}`:""}
 </section>`;
}
function openCardProfile(id){
 if(!Number.isInteger(id) || !S.own[id])return;
 const c=DB[id],club=CLUBS[clubOf(c)],box=$("#mbox");
 const labels={m:"Матчи",g:"Голы",a:"Передачи",t:"Перехваты",s:"Сейвы",mvp:"MVP"};
 box.innerHTML=`<section class="card-profile">
  <h2>Досье · ${escapeHtml(c.n)}</h2>
  <div class="profile-main">
   <div>${card(c)}${cardExperience(c)}</div>
   <div><p>${[club?.name,c.s?"Секрет":RN[rar(c.o)],c.season?"Сезон "+c.season+" · "+seasonName(c.season):"Базовый сезон"].filter(Boolean).map(escapeHtml).join(" · ")}</p>
   ${skillsOf(c).map(key=>`<p><b>${escapeHtml(SKILLS[key].n)}</b><br>${escapeHtml(skillDescription(key))}</p>`).join("")}
   ${lvlOf(id)<maxLvlOf(c)?`<button class="btn gold" onclick="doUp(DB[${id}])">Ур. ${lvlOf(id)+1} · ${price(upCost(c))}</button>`:""}</div>
  </div>
  ${frameControls(id)}
  ${evolutionProfile(c)}
  <table><thead><tr><th>Статистика</th><th>Этот сезон</th><th>Всё время</th></tr></thead>
  <tbody>${PLAYER_FIELDS.map(k=>`<tr><th>${labels[k]}</th><td>${S.seasonStats[id]?.[k]||0}</td><td>${S.playerStats[id]?.[k]||0}</td></tr>`).join("")}</tbody></table>
  <button class="btn" onclick="closeM()">Закрыть</button>
 </section>`;
 box.firstElementChild.onkeydown=trapPickerFocus;
 openM();
 box.scrollTop=0;
}
function leaders(stats,key,count=1){
 return DB.filter(c=>stats[c.id]?.[key]>0).sort((a,b)=>stats[b.id][key]-stats[a.id][key]||a.id-b.id)
  .slice(0,count).map(c=>({id:c.id,[key]:stats[c.id][key]}));
}
function seasonArchive(){
 const stats=S.seasonStats,t=stats.totals;
 const snapshot={prestige:S.prestige,endedAt:Date.now(),matches:t.m,wins:t.w,goals:t.g,trophies:t.trophies,
  topScorer:leaders(stats,"g")[0]||null,topKeeper:leaders(stats,"s")[0]||null,
  mvp:leaders(stats,"mvp")[0]||null,clubRating:Math.round(teamRate())};
 return {seasons:[...S.hallOfFame.seasons,snapshot].slice(-30)};
}
function hallPage(){
 const records=[["Трофеи Кубка",S.cup.trophies],["Победы",S.stats.wins],["Лучшая серия",S.bestStreak],
  ["Рекорд «Бессмертного»",S.immortalBest],["Престиж",S.prestige],["Собрано карт",collectedCount(S)]];
 const groups=[["Бомбардиры · топ-5","g"],["Ветеран · матчи","m"],["Ассистент · передачи","a"],["Вратарь · сейвы","s"],["Лидер по MVP","mvp"]];
 const sections=groups.map(([label,k])=>{
  const list=leaders(S.playerStats,k,k==="g"?5:1);
  return `<article><h3>${escapeHtml(label)}</h3>${list.map(({id,[k]:value},i)=>{
   const content=`<span>${i+1}. ${escapeHtml(DB[id].n)}</span><b>${value}</b>`;
   return S.own[id]?`<button class="leader" data-profile="${id}" data-stat="${k}" onclick="openCardProfile(${id})">${content}</button>`:
    `<div class="leader">${content}</div>`;
  }).join("")||"<p>Пока нет результатов</p>"}</article>`;
 }).join("");
 const archive=S.hallOfFame.seasons.slice().reverse().map(s=>`<article>
  <h3>Сезон №${s.prestige+1} · ${new Date(s.endedAt).toLocaleDateString("ru-RU")}</h3>
  <p>Матчи ${s.matches} · Победы ${s.wins} · Голы ${s.goals} · Кубки ${s.trophies} · OVR ${s.clubRating}</p>
  ${s.topScorer?`<p>Бомбардир · ${escapeHtml(DB[s.topScorer.id].n)} (${s.topScorer.g})</p>`:""}
  ${s.topKeeper?`<p>Вратарь · ${escapeHtml(DB[s.topKeeper.id].n)} (${s.topKeeper.s})</p>`:""}
  ${s.mvp?`<p>MVP · ${escapeHtml(DB[s.mvp.id].n)} (${s.mvp.mvp})</p>`:""}
 </article>`).join("");
 return `<section class="hall">
  <h2>Рекорды клуба</h2><div class="records">${records.map(([label,value])=>`<div><b>${value}</b>${escapeHtml(label)}</div>`).join("")}</div>
  <h2>Лидеры клуба · всё время</h2>
  ${leaders(S.playerStats,"m").length?`<div class="leaders">${sections}</div>`:"<p>Сыграй матч без пропуска, чтобы увидеть первых лидеров клуба.</p>"}
  <h2>Архив сезонов Престижа</h2>
  <p>В архив входят только матчи и трофеи без пропуска. В Кубке учитываются все выигранные финалы.</p>
  ${archive||"<p>Заверши первый сезон в «Достижениях», чтобы записать его в историю.</p>"}
 </section>`;
}
let iconsOnly=false;
const collectionFilters={rarity:"",club:"",pos:"",status:"",query:""};
function filterSelect(key,label,options){
 return `<label>${escapeHtml(label)}<select name="${escapeHtml(key)}" onchange="setCollectionFilter(this.name,this.value)">
  <option value="">Все</option>
  ${Object.entries(options).map(([value,text])=>`<option value="${escapeHtml(value)}" ${collectionFilters[key]===value?"selected":""}>${escapeHtml(text)}</option>`).join("")}
 </select></label>`;
}
function setCollectionFilter(key,value){
 collectionFilters[key]=value;
 showCollection(false);
}
function clearCollectionSelection(){
 iconsOnly=false;
 for(const key of Object.keys(collectionFilters))collectionFilters[key]="";
}
function resetCollectionFilters(){
 clearCollectionSelection();
 showCollection(false);
 $('.collection-tools select').focus({preventScroll:true});
}
function filteredCards(){
 const {rarity,club,pos,status,query}=collectionFilters;
 const search=query.trim().toLowerCase();
 return DB.filter(c=>(!rarity || rar(c.o)===rarity) &&
  (!pos || c.p===pos) && (!search || c.n.toLowerCase().includes(search)) &&
  (!club || clubOf(c)===club) && (!status || !!S.own[c.id]===(status==="owned")));
}
function coll(){
 $("#view").innerHTML=`<div class="row collection-filter album-tabs" role="group" aria-label="Фильтр коллекции">
  <button class="btn" type="button" onclick="showCollection(false)">Все</button>
  <button class="btn" type="button" onclick="showCollection(true)">Кумиры 94+</button>
  <button class="btn" type="button" onclick="showCollection('hall')">Зал славы</button>
  <button class="btn" type="button" onclick="showCollection('evo')">Эволюции</button>
 </div>
 <div class="collection-tools">
  <input type="search" name="query" placeholder="Поиск по имени..." aria-label="Поиск карты по имени" oninput="setCollectionFilter(this.name,this.value)">
  ${filterSelect("pos","Позиция",Object.fromEntries(POS.map(p=>[p,p])))}
  ${filterSelect("rarity","Редкость",{...RN,icon:"Кумир"})}
  ${filterSelect("club","Клуб",Object.fromEntries(Object.entries(CLUBS).map(([id,c])=>[id,c.name])))}
  ${filterSelect("status","Статус",{missing:"Не собраны",owned:"Собраны"})}
  <button class="btn sm" onclick="resetCollectionFilters()">Сбросить</button>
 </div>
 <div id="collection"></div>`;
 showCollection(iconsOnly);
}
function showCollection(topIcons){
 iconsOnly=topIcons;
 const selectedTab=[false,true,"hall","evo"].indexOf(topIcons);
 document.querySelectorAll(".album-tabs button").forEach((button,i)=>button.setAttribute("aria-pressed",String(i===selectedTab)));
 const tools=$(".collection-tools");
 tools.hidden=!!topIcons;
 if(topIcons==="hall" || topIcons==="evo"){
  $("#collection").innerHTML=topIcons==="hall"?hallPage():evolutionPage();
  return;
 }
 const input=tools.querySelector("input");
 if(input.value!==collectionFilters.query)input.value=collectionFilters.query;
 tools.querySelectorAll("select").forEach(select=>select.value=collectionFilters[select.name]);
 tools.querySelector("button").hidden=!Object.values(collectionFilters).some(Boolean);
 const seasonal=topIcons==="season";
 const cards=seasonal?seasonCards():iconsOnly?DB.filter(isTopIcon):filteredCards();
 cards.sort((x,y)=>ovrOf(y)-ovrOf(x));
 const have=cards.filter(c=>S.own[c.id]).length;
 const pool=iconsOnly?new Set(currentPool().map(c=>c.id)):null;
 $("#collection").innerHTML=`<h2 role="status">${seasonal?"Карты сезона · собрано":iconsOnly?"Собрано":`Показано ${cards.length} · собрано`} ${have} из ${cards.length}</h2>
  ${!cards.length&&!iconsOnly?`<div class="collection-empty">По этим фильтрам карт нет.
   <button class="btn" onclick="resetCollectionFilters()">Сбросить фильтры</button></div>`:""}
  ${seasonal?seasonBar():iconsOnly?'<p class="seasonbar">Кумиры могут выпасть в золотом паке и мега-паке</p>':cards.length?collectionSummary(cards):""}
  ${iconsOnly===true?iconPathPanel():""}
  <div class="row">${cards.map(c=>S.own[c.id]?`<button type="button" class="card-action" data-profile="${c.id}" aria-label="Досье · ${escapeHtml(c.n)}" onclick="openCardProfile(${c.id})">${card(c)}</button>`:lockedCard(c,pool?.has(c.id))).join("")}</div>`;
}
function collectionSummary(all){
 const byRar={};
 all.forEach(c=>{const r=rar(c.o);byRar[r]=byRar[r]||{t:0,h:0};byRar[r].t++;if(S.own[c.id])byRar[r].h++});
 return `${seasonBar()}
  <div class="row" style="margin-bottom:10px;font-size:15px;color:var(--muted)">
   ${Object.entries(byRar).map(([r,v])=>`<span>${escapeHtml(RN[r])}: ${v.h}/${v.t}</span>`).join(" · ")}
  </div>`;
}
function canPrestige(){
 return S.div>=7 || Object.keys(S.own).length>=100;
}
function prestigePanel(){
 const ready=canPrestige();
 const progress=ready?100:Object.keys(S.own).length;
 const progressLabel=S.div>=7?"Бессмертный · 100%":`${progress} из 100 карт`;
 return `<section class="prestige-panel">
  <div class="path-heading"><h3>Престиж · ★ ${S.prestige}</h3>
   <strong>+${prestigePercent(S.prestige)}% за матч</strong></div>
  <p>Новый сезон начинается с 7 базовых карт и 700 монет. За сезон получишь 25 звёзд клуба. ${escapeHtml(prestigeIconNote())} Все эволюции сбросятся.</p>
  <p>Каждый уровень даёт +10% к оплате за матч, бонусам удачи и контракту тренера. Максимум +50%.</p>
  ${ready?"":"<p>Дойди до «Бессмертного» или собери 100 карт.</p>"}
  <div class="prestige-footer">
   <div class="prestige-progress">
    <span>${progressLabel}</span>
    <div class="prog" role="progressbar" aria-label="Прогресс до нового сезона" aria-valuenow="${progress}" aria-valuetext="${progressLabel}"><div style="width:${progress}%"></div></div>
   </div>
   <button class="btn ${ready?"gold":""}" ${ready?"":"disabled"} onclick="startPrestige()">${ready?"":Album.icon("lock")} Новый сезон (Престиж)</button>
  </div>
 </section>`;
}
function prestigeIconNote(){
 const path=S.iconPath;
 const missingId=path.claimed && path.claimedId===null;
 const missingHistory=path.cycle>=2 && path.history.length<path.cycle-1;
 const legacy=!path.coinsClaimed && (missingId || missingHistory)?
  "Если в старом сохранении нет ID награды, этот Кумир не сохранится при Престиже. ":"";
 return legacy+"Круг и жетоны сохранятся. Кумиры, полученные через Путь, останутся в клубе ("+path.history.length+").";
}
function startPrestige(){
 if(busy || trainingOpen || !canPrestige())return;
 const prestige=S.prestige+1;
 const message=[
  "Начать новый сезон? Отменить это действие нельзя.",
  "Ты получишь 25 звёзд клуба, 7 стартовых карт и 700 монет. Стиль и клубные цели сохранятся. "+prestigeIconNote(),
  "Остальные карты, уровни, XP и улучшения от тренировок исчезнут. Дивизион, текущие серии, кубок, драфт и эстафета сбросятся вместе с незабранными паками.",
  "Составы, активная и завершённые эволюции сбросятся. Итоги сезона попадут в «Зал славы».",
  "Достижения, статистика, рекорды, бустеры, ежедневный прогресс и «Путь к Кумиру» сохранятся.",
  `Престиж ★ ${prestige} · +${prestigePercent(prestige)}% к оплате за матч, бонусам удачи и контракту тренера.`
 ].join("\n\n");
 if(!confirm(message))return;
 const {own,lineup,lvl,cardXp,trainBonus,cup,draft,gauntlet,squads,activeSquad,seasonStats,evolution}=fresh();
 for(const id of S.iconPath.history)own[id]=1;
 const stats={...S.stats,collected:Math.max(collectedCount(S),Object.keys(own).length)};
 const next={...S,own,lineup,lvl,cardXp,trainBonus,cup,draft,gauntlet,prestige,stats,coins:700,clubStars:S.clubStars+25,
  squads,activeSquad,seasonStats,evolution,hallOfFame:seasonArchive(),
  div:0,divPoints:0,next:null,immortalStreak:0,_winStreak:0};
 if(!save(next))return;
 S=next;
 clearSessionChoices();
 sfx("levelUp");
 go("shop",true);
 setCoins(true);
 window.scrollTo(0,0);
 toast(`Новый сезон · Престиж ★ ${prestige} · +25 звёзд клуба`);
}
function ach(){
 const entries=ACHS.map(([id,icon,name,desc,target,reward,check])=>{
  const done=!!S.achDone[id];
  let prog=0;
  try{prog=check(S)?target:Math.min(target,getProg(id,S))}catch(e){}
  const pct=Math.min(100,Math.round(prog/target*100));
  return {id,icon,name,desc,reward,done,pct};
 });
 const completed=entries.filter(item=>item.done).length;
 // Descending progress already groups all unfinished goals at 70% or above first.
 entries.sort((a,b)=>Number(a.done)-Number(b.done) || (a.done?0:b.pct-a.pct));
 const items=entries.map(({id,icon,name,desc,reward,done,pct})=>{
  return `<div class="aitem ${done?"done":""}" data-ach="${id}">
   <span class="ach-icon">${Album.icon(icon)}</span>
   <div class="info"><b>${escapeHtml(name)}</b><div class="desc">${escapeHtml(desc)}</div>
    ${!done?`<div class="prog"><div style="width:${pct}%"></div></div>`:""}
   </div>
   <div class="rw">${done?Album.icon("check"):price(reward,"+")}</div>
  </div>`;
 }).join("");
 $("#view").innerHTML=`${clubTabs("ach",false)}<div class="ach">
  <div class="path-heading ach-title"><h2>Достижения</h2><strong>Выполнено ${completed} из ${entries.length}</strong></div>
  ${prestigePanel()}${items}</div>`;
}
function getProg(id,S){
 switch(id){
  case "first_goal":case "goal_10":case "goal_50":return S.stats.goals;
  case "win_3":return S.bestStreak;
  case "win_10":return S.stats.wins;
  case "div_2":return Math.min(S.div,1);
  case "div_5":return Math.min(S.div,6);
  case "div_8":return Math.min(S.div,7);
  case "pen_win":return S.stats.penWins;
  case "collect_30":case "collect_80":case "collect_130":return collectedCount(S);
  case "up_5":return Object.values(S.lvl).some(v=>v>=5)?1:0;
  case "epic_10":return DB.filter(c=>!c.s&&rar(c.o)==="epic"&&S.own[c.id]).length;
  case "daily_7":return S.dailyCycleCompleted?7:S.dailyDays;
  case "pack_10":return S.stats.packs;
  case "season_1":return seasonCollected(S);
  case "train_3":case "train_10":return S.stats.trainOk;
 }
 return 0;
}
const BACKUP_FORMAT="fut_mini_backup_v1";
function downloadBackup(){
 const now=new Date();
 const backup={format:BACKUP_FORMAT,exportedAt:now.toISOString(),soundOn:savedSound(),state:S};
 const link=document.createElement("a");
 const date=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
 link.download=`fut-mini-backup-${date}.json`;
 link.href=URL.createObjectURL(new Blob([JSON.stringify(backup,null,2)],{type:"application/json"}));
 link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function clearSessionChoices(){
 resetTournamentClaims();
 clearCollectionSelection();
 clearChallengeRefresh();
 clearRevealTimers();
 if(typeof stopMatch2d==="function")stopMatch2d();
 else{
  clearMatchTimers();
  cancelPenaltyShootout?.();
  busy=false;
 }
 finished=trainingOpen=false;
 if($("#modal").style.display==="flex")closeM();
 contractChoices=[];
 selectedContract=null;
 fatalRun=null;
 evolutionPick=branchPick=null;
 stopTrainingTimer();
 delete window.__penHit;
 delete window.__dr;
 delete window.__trainCard;
 trainStat=null;
 quizRun=null;
 selectedBoosters=[];
 pulled=null;
 lastPackKey=null;
}
function canImport(){
 if(fatalRun?.saving){toast("Дождись сохранения дуэли.");return false}
 if(!busy && !trainingOpen && $("#modal").style.display!=="flex")return true;
 toast("Заверши матч или тренировку и закрой окно перед загрузкой.");
 return false;
}
function chooseBackup(){
 if(canImport())$("#backupFile").click();
}
function importBackup(text){
 if(!canImport())return;
 let data,next;
 try{
  data=JSON.parse(text);
  if(Object.hasOwn(data,"format") && data.format!==BACKUP_FORMAT)throw Error("format");
  next=sanitizeSave(data.format===BACKUP_FORMAT?data.state:data);
 }catch{
  toast("Некорректный бэкап. Выбери JSON-файл FUT Мини с картами клуба.");
  return;
 }
 const summary=[
  "Заменить текущий прогресс данными из бэкапа?",
  `Карт в коллекции — ${Object.keys(next.own).length} · Монет — ${next.coins}`,
  `Дивизион — ${DIVISIONS[next.div].name} · Престиж — ${next.prestige}`
 ].join("\n");
 if(!confirm(summary))return;
 next.rev=Math.max(S.rev,next.rev);
 // Compare against the local revision even if the backup comes from a newer device.
 if(!save(next,S.rev))return;
 S=next;
 if(typeof data.soundOn==="boolean")setSound(data.soundOn);
 clearSessionChoices();
 setCoins();
 if(tab==="train")train(trainingMode);
 else go(tab,true);
 toast("Бэкап загружен.");
}
async function uploadBackup(input){
 try{
  const file=input.files[0];
  if(!file || !canImport())return;
  let text;
  try{text=await file.text()}catch{toast("Не удалось прочитать файл бэкапа.");return}
  importBackup(text);
 }finally{input.value=""}
}
function resetAll(){
 if(!confirm("Начать заново? Все монеты, карты, составы и история клуба будут удалены."))return;
 const reset={...fresh(),rev:S.rev};
 if(!save(reset))return;
 S=reset;
 clearSessionChoices();
 go("home",true);
 setCoins();
}

// Boot the menu independently of the optional match engine. All classic scripts are loaded in document order.
document.addEventListener("DOMContentLoaded",function(){
 try{
  S=load();
  tab="home";
  setCoins();
  nav();
  home();
  renderSound();
  if(window.__badSave)toast("Сохранение повреждено; исходная копия сохранена отдельно");
 }catch(error){
  console.error("FUT Mini startup failed",error);
  const view=document.querySelector("#view");
  if(view)view.textContent="Не удалось запустить игру. Обновите страницу или проверьте файлы JavaScript.";
 }
},{once:true});

function clubTabs(section,second){
 const store=section==="shop";
 return `<div class="club-tabs">
  <button aria-pressed="${!second}" onclick="${section}()">${store?"Паки":"Достижения"}</button>
  <button aria-pressed="${second}" onclick="${store?"styleShop":"clubGoals"}()">${store?"Клуб":"Клубные цели"}</button>
 </div>`;
}
function clubHeading(title){
 return `<div class="club-heading"><h2>${escapeHtml(title)}</h2><strong title="Звёзды клуба">★ ${S.clubStars}</strong></div>`;
}
function commitClub(changes){
 const next={...S,...changes};
 if(!Number.isSafeInteger(next.clubStars) || next.clubStars<0 || !save(next))return false;
 S=next;
 setCoins();
 nav();
 return true;
}
function claimGoal(key){
 const goal=CLUB_GOALS.find(([id])=>id===key);
 if(!goal || S.metaDone[key] || goal[5](S)<goal[3])return;
 if(!commitClub({metaDone:{...S.metaDone,[key]:true},clubStars:S.clubStars+goal[4]}))return;
 clubGoals();
 sfx("levelUp");
 toast(goal[1]+" · +"+goal[4]+" ★");
}
function clubGoals(){
 const rows=CLUB_GOALS.map(([id,name,desc,target,reward,value])=>{
  const done=S.metaDone[id],count=done?target:Math.min(target,value(S)),ready=count===target;
  return `<article class="goal">
   <div><b>${escapeHtml(name)}</b><p>${escapeHtml(desc)}</p></div><strong>+${reward} ★</strong>
   <div class="goal-meter"><progress aria-label="${escapeHtml(name)}" max="${target}" value="${count}"></progress>${count}/${target}</div>
   <button class="btn sm ${ready&&!done?"gold":""}" onclick="claimGoal('${id}')" ${done||!ready?"disabled":""}>${done?"Получено":"Забрать"}</button>
  </article>`;
 }).join("");
 $("#view").innerHTML=clubTabs("ach",true)+`<section class="club-page">
  ${clubHeading("Клубные цели")}
  <p>Получай звёзды за достижения клуба. В магазине их можно потратить на поля и рамки.</p>
  <div class="club-grid">${rows}</div></section>`;
}
function exchangeCoins(){
 if(S.coins<5000)return;
 if(commitClub({coins:S.coins-5000,clubStars:S.clubStars+5}))styleShop();
}
function buyStyle(key,id){
 const item=STYLE_ITEMS.find(i=>i.id===key),c=S.cosmetics;
 if(!item || c.owned.includes(key) || S.clubStars<item.cost)return;
 if(!commitClub({clubStars:S.clubStars-item.cost,cosmetics:{...c,owned:[...c.owned,key]}}))return;
 if(id!=null)openCardProfile(id);
 else styleShop();
}
function equipStyle(key,id){
 const item=STYLE_ITEMS.find(i=>i.id===key),c=S.cosmetics;
 if(!c.owned.includes(key))return;
 const cosmetics={...c};
 if(item?.field)cosmetics.activeField=c.activeField===item.field?"default":item.field;
 else{
  if(!Number.isInteger(id) || !S.own[id])return;
  cosmetics.cardFrames={...c.cardFrames};
  if("frame-"+c.cardFrames[id]===key)delete cosmetics.cardFrames[id];
  else if(item?.frame)cosmetics.cardFrames[id]=item.frame;
  else return;
 }
 if(!commitClub({cosmetics}))return;
 if(item?.field)return styleShop();
 const cardNode=document.querySelector(`#collection [data-profile="${id}"] .card`);
 if(cardNode)cardNode.outerHTML=card(DB[id]);
 openCardProfile(id);
}
function buyButton(item,id){
 return `<button class="btn sm gold" onclick="buyStyle('${item.id}',${id??"null"})" ${S.clubStars<item.cost?"disabled":""}>Купить · ${item.cost} ★</button>`;
}
function frameControls(id){
 const active=S.cosmetics.cardFrames[id];
 const frames=STYLE_ITEMS.filter(i=>i.frame);
 const owned=frames.filter(i=>S.cosmetics.owned.includes(i.id));
 const missing=frames.filter(i=>!owned.includes(i));
 if(active==="legend")owned.push({id:"frame-legend",frame:"legend",name:"Легенда"});
 return `<div class="frame-controls">
  ${owned.length?`<b>Рамка карты</b>${owned.map(i=>`<button class="btn sm" onclick="equipStyle('${i.id}',${id})">${active===i.frame?"Снять":"Надеть"} · ${escapeHtml(i.name)}</button>`).join("")}`:""}
  ${missing.length?`<details><summary>Купить рамку · Баланс ${S.clubStars} ★</summary>${missing.map(i=>`<div>${escapeHtml(i.name)} ${buyButton(i,id)}</div>`).join("")}</details>`:""}
 </div>`;
}
function openOwnedCards(){
 clearCollectionSelection();
 collectionFilters.status="owned";
 go("coll");
 window.scrollTo(0,0);
}
function styleShop(){
 const tiles=STYLE_ITEMS.map(i=>{
  const owned=S.cosmetics.owned.includes(i.id);
  const action=!owned?buyButton(i):i.frame?
   `<button class="btn sm" onclick="openOwnedCards()">Выбрать карту</button>`:
   `<button class="btn sm" onclick="equipStyle('${i.id}')">${S.cosmetics.activeField===i.field?"Снять":"Надеть"}</button>`;
  return `<article class="style-tile">
   <div aria-hidden="true" class="style-art ${i.id}"><i></i></div>
   <div><b>${escapeHtml(i.name)}</b><p>${i.frame?"Для всех карт · в досье":"Поле в составе"}</p></div>
   ${action}</article>`;
 }).join("");
 $("#view").innerHTML=clubTabs("shop",true)+`<section class="club-page">
  ${clubHeading("Магазин стиля")}
  <p>Звёзды клуба и покупки сохраняются при Престиже. Стиль не влияет на игру.</p>
  <div class="style-exchange"><b>${price(5000)} → 5 ★</b>
   <button class="btn sm gold" onclick="exchangeCoins()" ${S.coins<5000?"disabled":""}>Обменять</button></div>
  <div class="club-grid">${tiles}</div>
  <button class="club-link" onclick="go('ach');clubGoals()">Заработать звёзды · Клубные цели →</button>
 </section>`;
}
