const COACH_CONTRACTS={
 passes:{name:"Распасовщик",task:"Отдай 4 точных паса",target:4,reward:150},
 tackles:{name:"Цепкий отбор",task:"Сделай 2 перехвата",target:2,reward:180},
 goals:{name:"Атакующий порыв",task:"Забей 2 гола",target:2,reward:200},
 key:{name:"Хладнокровие",task:"Забей в ключевом моменте",target:1,reward:220}
};
let contractChoices=[], selectedContract=null;

function offerContracts(){
 const choices=Object.keys(COACH_CONTRACTS);
 const first=choices.splice(Math.floor(Math.random()*choices.length),1)[0];
 contractChoices=[first,pick1(choices)];
 selectedContract=first;
 const panel=$("#contractPanel");
 if(!panel)return;
 panel.innerHTML='<strong>Выбери контракт тренера</strong><div class="contract-choices"></div>';
 const list=panel.querySelector(".contract-choices");
 for(const key of contractChoices){
  const contract=COACH_CONTRACTS[key];
  const button=document.createElement("button");
  button.type="button";
  button.setAttribute("aria-pressed",String(key===first));
  button.innerHTML=`<b>${contract.name}</b>${Album.icon("check")}<span>${contract.task}</span><strong>${price(contract.reward,"+")}</strong>`;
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
 progress.innerHTML=`<span>${COACH_CONTRACTS[m.contractKey].name}</span><b>${complete?Album.icon("check")+" Выполнен":m.contractDone+" / "+m.contractTarget}</b>`;
}
function advanceContract(m,key){
 if(m.contractKey!==key || m.contractDone>=m.contractTarget)return;
 m.contractDone++;
 showContractProgress(m);
}
function toast(t){
 const e=document.createElement("div");
 e.className="toast";e.setAttribute("role","status");e.textContent=t;
 document.body.appendChild(e);setTimeout(()=>e.remove(),2600);
}
function formatCoins(value){return value.toLocaleString("ru-RU")}
function price(value,prefix=""){
 return `<span class="price">${Album.icon("coin")}${prefix}${formatCoins(value)}</span>`;
}
function setCoins(bump){
 const e=$("#coins");
 e.textContent=formatCoins(S.coins);
 e.setAttribute("aria-label","Баланс, "+S.coins+" монет");
 if(bump){e.classList.remove("bump");void e.offsetWidth;e.classList.add("bump")}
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
function card(c){
 const lv=lvlOf(c.id),ovr=ovrOf(c),stars=lv>1?"★".repeat(lv-1):"";
 const tr=trainBonusOf(c),rarity=rar(c.o);
 return `<div class="card ${rarity} ${c.s?"son":""}">
  <div class="ovr${ovr>=100?" triple":""}">${ovr}<small>${c.p}</small></div>
  <div class="shirt" data-pos="${c.p}" aria-hidden="true"></div>
  <div class="card-edition">${c.s?"Секрет":RN[rarity]}</div>
  ${c.c?'<i class="club" title="Спартак"></i>':""}
  <div class="nm" title="${c.n}">${c.n}</div>
  <div class="st">${c.st.map((v,i)=>`<span><b>${Math.min(99,v+(lv-1))}</b> ${LBL[i]}</span>`).join("")}</div>
  <div class="skl">${skillsOf(c).map(s=>`<span title="${SKILLS[s].n}: ${SKILLS[s].d}">${SKILLS[s].n}</span>`).join("")}</div>
  ${stars||tr?`<span class="lvlstars">${stars}${tr?" +"+tr:""}</span>`:""}
 </div>`;
}
function lockedCard(c,available){
 const status=available===undefined?"":`<div class="availability${available?" now":""}">${available?"Доступна сейчас":"В другом сезоне"}</div>`;
 return `<div class="card locked">${Album.icon("lock")}<div class="nm">${c.s?"СЕКРЕТ":"???"}</div><div>${RN[rar(c.o)]}</div>${status}</div>`;
}
const TABS=[
 ["shop","Магазин","Паки"],["squad","Состав"],["match","Матч"],["cup","Кубок"],
 ["train","Тренировка","Тренинг"],["coll","Коллекция","Альбом"],["ach","Достижения","Награды"]
];
function go(t){if(busy||trainingOpen)return;if(typeof stopMatch2d==="function")stopMatch2d();tab=t;pulled=null;nav();({shop,squad,match,cup,train,coll,ach})[t]()}
function nav(){
 const keepFocus=$("#nav").contains(document.activeElement);
 $("#nav").innerHTML=TABS.map(([k,n,short])=>`
  <button type="button" class="${k===tab?"on":""}" aria-label="${n}" ${k===tab?'aria-current="page"':""} onclick="go('${k}')">
   ${Album.icon(k)}<span class="full-label">${n}</span><span class="short-label">${short||n}</span>
  </button>`).join("");
 if(keepFocus)$("#nav .on").focus({preventScroll:true});
}
function clearMatchTimers(){matchTimers.forEach(t=>clearTimeout(t));matchTimers=[]}
function currentSeason(){return Math.floor(new Date().getMonth()/4)+1}
function seasonName(){return {1:"Легенды 2000-х",2:"Женский футбол",3:"Мемные и дворовые"}[currentSeason()]||"Базовый"}
function seasonBar(){
 const cs=currentSeason();
 const total=DB.filter(c=>c.season===cs&&!c.s);
 const got=total.filter(c=>S.own[c.id]).length;
 return `<div class="seasonbar"><span>Сезон ${String(cs).padStart(2,"0")}</span> ${seasonName()}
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
 const newly=earned??earnAchievements(S);
 if(newly.length){
  if(!earned)save();
  setCoins(true);
  newly.forEach((a,i)=>setTimeout(()=>{toast(`Достижение «${a.name}» · +${a.reward} монет`);confetti(30)},i*600));
  if(tab==="ach")ach();
 }
}
function canDaily(){return S.daily!==new Date().toDateString()}
const DAILY_REWARDS=[200,300,400,500,700,1000,1500];
function claimDaily(){
 if(!canDaily()){toast("Бонус уже получен сегодня! Заходи завтра 😊");return}
 const day=Math.min(DAILY_REWARDS.length,S.dailyDays+1);
 const reward=DAILY_REWARDS[day-1], finalDay=day===DAILY_REWARDS.length;
 const next=packState({coins:S.coins+reward,daily:new Date().toDateString(),dailyDays:finalDay?0:day});
 if(finalDay)next.dailyCycleCompleted=true;
 const pack=finalDay?grantPack("gold",next):null;
 if(!save(next))return;
 S=next;
 shop();
 toast("День "+day+" · +"+reward+" монет"+(pack?" и золотой пак":""));
 confetti(40);
 if(pack)revealGrantedPack(pack);
 else{setCoins(true);checkAch()}
}
function dailyBar(){
 const day=Math.min(DAILY_REWARDS.length,S.dailyDays+1),available=canDaily();
 const marks=DAILY_REWARDS.map((reward,i)=>{
  const last=i===DAILY_REWARDS.length-1,done=i<S.dailyDays;
  return `<li class="${done?"done":i===day-1?"next":""}" title="День ${i+1} · ${reward} монет${last?" и золотой пак":""}">
   ${done?Album.icon("check"):last?Album.icon("gift"):i+1}
  </li>`;
 }).join("");
 return `<section class="daily">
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
function packTile(k,p){
 return `<article class="pack ${k}">
  <div class="foil"><canvas width="480" height="688" data-pack="${k}" aria-hidden="true"></canvas></div>
  <div class="pack-copy"><h3>${p.name}</h3>
   <p><b>${p.n} ${p.n===5?"карт":"карты"}</b> · ${PACK_HINTS[k]}</p>
   <button class="btn buy" aria-label="Купить ${p.name.toLowerCase()} за ${p.price} монет" onclick="openPack('${k}')">
    Купить ${price(p.price)}
   </button>
  </div>
 </article>`;
}
function shop(){
 $("#view").innerHTML=`<section id="store">
  <div class="shop-heading"><h2>Магазин паков</h2>${seasonBar()}</div>
  <div class="packs">${Object.entries(PACKS).map(([k,p])=>packTile(k,p)).join("")}</div>
  ${dailyBar()}
 </section><section id="reveal" hidden></section>`;
 document.querySelectorAll("[data-pack]").forEach(Album.drawPack);
 if(pulled)showReveal();
}
function currentPool(){const cs=currentSeason();return DB.filter(c=>!c.s && (c.season===0 || c.season===cs))}
function rollCard(P,own=S.own){
 if(!P||!Array.isArray(P.w)||P.w.length!==5||P.w.some(v=>!Number.isFinite(v)||v<0)||P.w.reduce((a,b)=>a+b,0)<=0)return null;
 if(!own[SON.id]&&Math.random()<clamp(P.son||0,0,1))return SON;
 const w=P.w,total=w.reduce((a,b)=>a+b,0);let r=Math.random()*total,i=0;
 for(;i<w.length-1;i++){if(r<w[i])break;r-=w[i]}
 const k=["bronze","silver","gold","epic","icon"][i];
 const pool=currentPool();
 const open=pool.filter(c=>rar(c.o)===k && !own[c.id]);
 const src=open.length?open:pool.filter(c=>rar(c.o)===k);
 if(!src.length)return null;
 if(k!=="icon" || !open.length)return src.length?pick1(src):null;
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
 return {...S,own:{...S.own},stats:{...S.stats},boosters:{...S.boosters},...changes};
}
function grantPack(k,state=S){
 const pack=PACKS[k], cards=[];
 for(let i=0;i<pack.n;i++){
  const c=rollCard(pack,state.own);
  if(!c){console.warn("Пустой пул карт для",k);continue}
  const dup=!!state.own[c.id], gain=dup?SELL[rar(c.o)]:0;
  if(dup)state.coins+=gain;
  else state.own[c.id]=1;
  cards.push({id:c.id,dup,gain});
 }
 state.stats.packs++;
 const booster=Math.random()<BOOSTER_DROP?pick1(Object.keys(BOOSTERS)):null;
 if(booster)state.boosters[booster]=(state.boosters[booster]||0)+1;
 return {cards,booster,packKey:k};
}
function revealGrantedPack({cards,booster,packKey},earned){
 pulled=cards;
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
 if(!save(next))return;
 S=next;
 revealGrantedPack(reward);
}
function showReveal(packKey){
 $("#store").hidden=true;
 const stage=$("#reveal");
 stage.hidden=false;
 stage.innerHTML=`<div class="reveal-bar">
  <button class="btn back-store" onclick="go('shop')">${Album.icon("back")} К пакам</button>
  <span id="openedCount" role="status">Открыто 0 из ${pulled.length}</span></div>
  <h2>${PACKS[packKey]?.name||"Карты пака"}</h2>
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
}
function flip(el,i){
 if(!el.isConnected||!pulled||el.classList.contains("open"))return;
 const item=pulled[i],c=DB[item.id];
 el.classList.add("open");
 el.tabIndex=-1;
 el.setAttribute("aria-disabled","true");
 el.setAttribute("aria-label",`${c.n}, ${ovrOf(c)} ${c.p}. ${item.dup?"Дубль, возврат "+item.gain+" монет":"Новая карта"}`);
 if(rar(c.o)==="icon")el.classList.add("icon-reveal");
 const opened=document.querySelectorAll("#reveal .open").length;
 $("#openedCount").textContent="Открыто "+opened+" из "+pulled.length;
 if(opened===pulled.length){
  const count=pulled.filter(x=>!x.dup).length;
  const refund=pulled.reduce((sum,x)=>sum+x.gain,0);
  $(".reveal-actions").innerHTML=`<span role="status">Новых карт — ${count}${refund?" · Возврат "+price(refund):""}</span>
   <button class="btn primary" onclick="go('coll')">В коллекцию ${Album.icon("next")}</button>`;
 }
}
function revealAll(){
 const all=$(".reveal-actions button");
 if(!all||all.disabled)return;
 all.disabled=true;
 const instant=reducedMotion();
 document.querySelectorAll("#reveal .flip:not(.open)").forEach((el,j)=>{
  if(instant)el.click();
  else setTimeout(()=>{if(el.isConnected)el.click()},j*170);
 });
}
function lineupOvr(c){return S.own[c.id]?ovrOf(c):c.o}
function lineupSkills(c){return S.own[c.id]?skillsOf(c):[BASE_SKILL[c.p]]}
function teamRate(lineup=S.lineup){
 const cards=lineup.map(id=>DB[id]).filter(Boolean);
 return cards.length?cards.reduce((sum,c)=>sum+lineupOvr(c),0)/cards.length+chemInfo(lineup).bonus:0;
}
// ===== ПОЛЕ 7 СЛОТОВ: 3-2-1, без пересечений =====
const XY=[[50,90],[18,65],[50,65],[82,65],[30,38],[70,38],[50,11]];
function squad(){
 const r=teamRate();
 const chemistry=chemInfo();
 const skills={};
 S.lineup.forEach(id=>{if(id==null)return;skillsOf(DB[id]).forEach(s=>skills[s]=(skills[s]||0)+1)});
 const sklHtml=Object.keys(skills).length?`<div class="sklbox"><h3>Навыки команды</h3>${Object.entries(skills).map(([s,n])=>`<div class="sklrow">${SKILLS[s].e} <b>${SKILLS[s].n}</b> ×${n} — ${SKILLS[s].d}</div>`).join("")}</div>`:"";
 const bstEntries=Object.entries(S.boosters||{}).filter(([k,v])=>v>0);
 const bstHtml=`<div class="bstbox"><h3>Бустеры · до трёх за матч</h3>${bstEntries.length?bstEntries.map(([k,v])=>`<div class="brow">${BOOSTERS[k].e} <b>${BOOSTERS[k].n}</b> ×${v} — ${BOOSTERS[k].d}</div>`).join(""):`<div class="brow">Нет бустеров. Открой паки!</div>`}</div>`;
 $("#view").innerHTML=`<div class="teamr"><small>${TEAM_NAME} · ОБЩИЙ РЕЙТИНГ</small><div class="big">${r?Math.round(r):"—"}</div></div><section class="chemistry"><strong>Сыгранность · +${chemistry.bonus} OVR</strong>${chemistry.lines.length?chemistry.lines.map(line=>"<div>"+line+"</div>").join(""):"<div>Поставь 3 игроков «Спартака» или 3 карты текущего сезона.</div>"}</section><div class="field">${POS.map((p,i)=>{const id=S.lineup[i],c=id!=null?DB[id]:null;
 return `<button type="button" class="slot" aria-label="${p} · ${c?c.n:'Добавить игрока'}" style="left:${XY[i][0]}%;top:${XY[i][1]}%" onclick="pick(${i})">${c?card(c):`<span class="empty">${Album.icon("plus")}${p}</span>`}</button>`}).join("")}</div><p style="text-align:center;color:var(--muted)">Нажми на позицию, чтобы выбрать игрока или прокачать его</p>${sklHtml}${bstHtml}`;
}
function pick(i){
 const pos=POS[i],used=S.lineup.filter((x,j)=>j!==i&&x!=null);
 const list=DB.filter(c=>c.p===pos&&S.own[c.id]&&!used.includes(c.id)).sort((a,b)=>ovrOf(b)-ovrOf(a));
 $("#mbox").innerHTML=`<h2>Выбери игрока · ${pos}</h2><div class="row">${list.map(c=>`
  <div class="pickcell">
   <button type="button" class="card-action" aria-label="Поставить в состав · ${c.n}" onclick="setP(${i},${c.id})">${card(c)}</button>
   ${lvlOf(c.id)<maxLvlOf(c)?`<button class="btn sm" aria-label="Улучшить ${c.n} до уровня ${lvlOf(c.id)+1} за ${upCost(c)} монет" style="margin-top:6px" onclick="doUp(DB[${c.id}])">Ур. ${lvlOf(c.id)+1} · ${price(upCost(c))}</button>`:`<div style="font-size:12px;color:var(--muted);margin-top:6px">МАКС</div>`}
  </div>`).join("")||"<p>Нет карточек на эту позицию. Открой паки!</p>"}</div>
  <div style="text-align:center;margin-top:10px">${S.lineup[i]!=null?`<button class="btn" onclick="setP(${i},null)">Убрать игрока</button> `:""}<button class="btn gold" onclick="closeM()">Закрыть</button></div>`;
 openM();
}
function setP(i,id){S.lineup[i]=id;save();closeM();squad()}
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
 $("#modal").style.display="none";
 modalBackground(false);
 document.body.classList.remove("modal-open");
 document.body.style.top="";
 window.scrollTo(0,savedScrollY);
 const box=$("#mbox");
 box.removeAttribute("role");
 box.removeAttribute("aria-modal");
 box.removeAttribute("aria-label");
 box.querySelector(".icon-picker")?.remove();
 modalOpener?.focus({preventScroll:true});
 modalOpener=null;
}
$("#modal").addEventListener("keydown",event=>{
 if(event.key==="Escape"&&!event.defaultPrevented)closeM();
});
const TEAMS=["Красные Драконы 🐉","Синие Акулы 🦈","Золотые Орлы 🦅","Чёрные Пантеры 🐆","Огненные Львы 🦁","Ледяные Волки 🐺","Зелёные Ракеты 🚀","Ночные Совы 🦉"];
const SURN=["Громов","Молниев","Тигров","Ветров","Огнев","Стрелков","Буревестников"];
function newOpp(){
 const D=DIVISIONS[S.div];
 const t=pick1(TEAMS),i=t.lastIndexOf(" ");
 const progress=D.req>0 && D.req<999 ? Math.min(1,S.divPoints/D.req) : 0.5;
 const base=D.oppMin + (D.oppMax-D.oppMin)*progress;
 S.next={n:t.slice(0,i),e:t.slice(i+1),r:clamp(Math.round(base+Math.random()*4-2),D.oppMin,D.oppMax)};
}
function divBar(){
 const d=DIVISIONS[S.div],next=DIVISIONS[S.div+1];
 return next?`<div class="division-track"><span>${S.divPoints} / ${d.req} очков</span>
  <div class="progress"><div style="width:${Math.min(100,S.divPoints/d.req*100)}%"></div></div>
  <span>${next.name} · ${price(d.bonus,"+")}</span></div>`:"";
}
function tacticsHtml(){return `<div class="tactics">${Object.entries(TACTICS).map(([k,t])=>`<button class="btn ${k===tactic?'on':''}" onclick="setTactic('${k}')" title="${t.desc}">${t.name.slice(t.name.indexOf(" ")+1)}</button>`).join("")}</div>`}

const CUP_ROUNDS=[{n:'1/4 финала',r:64},{n:'Полуфинал',r:76},{n:'Финал',r:89}];
function cup(mode=S.draft?"draft":"classic"){
 const draft=mode==="draft";
 $("#view").innerHTML=`<div class="row collection-filter" role="group" aria-label="Режим турнира">
  <button class="btn" aria-pressed="${!draft}" onclick="cup('classic')">Кубок</button>
  <button class="btn" aria-pressed="${draft}" onclick="cup('draft')">Драфт</button>
 </div>`+(draft?draftPage():classicCup());
}
function classicCup(){let c=S.cup||(S.cup={active:false,stage:0,trophies:0,freePacks:0});let h='<h2>Кубок самых-самых</h2><p style="text-align:center">Победитель получает 2500 монет, золотой пак и трофей.</p><div class="cup-grid">';for(let i=0;i<3;i++){h+='<div class="cup-step '+(c.active&&i===c.stage?'active':'')+'"><b>'+CUP_ROUNDS[i].n+'</b><br>'+(!c.active&&c.stage<3?'Впереди':c.active&&i===c.stage?'Текущий раунд':i<c.stage?'Пройден':'Впереди')+'<small>Сила '+CUP_ROUNDS[i].r+'</small></div>'+(i<2?'<div class="cup-down">'+Album.icon('down')+'</div>':'')}h+='</div><p style="text-align:center">Трофеи: '+(c.trophies||0)+'</p><div class="row">'+(c.active?'<button class="btn green" onclick="playCupRound()">Играть раунд</button>':'<button class="btn green" onclick="startCup()">Начать кубок</button>')+(c.freePacks?'<button class="btn gold" onclick="claimCupPack()">Забрать золотой пак</button>':'')+'</div>';return h}
function startCup(){S.cup={...(S.cup||{}),active:true,stage:0,matchPending:false};save();cup("classic")}
function playCupRound(){let c=S.cup;if(!c||!c.active)return;if(S.lineup.some(x=>x==null)){toast('Сначала собери состав из 7 игроков');return}c.matchPending=true;S.next={n:['Кубковые Волки','Кубковые Титаны','Финальные Легенды'][c.stage],e:['🐺','⚡','👑'][c.stage],r:CUP_ROUNDS[c.stage].r};save();tab='match';nav();match()}
function recordCupResult(win,session){
 const c=S.cup;
 if(!session?.done || !c.active || !c.matchPending || c.stage!==session.cupStage)return null;
 c.matchPending=false;
 if(!win){
  c.active=false;
  c.eliminated=true;
  S.coins+=150;
  return {tokens:0,final:false};
 }
 c.stage++;
 const final=c.stage===CUP_ROUNDS.length;
 if(final){
  c.active=false;
  c.trophies=(c.trophies||0)+1;
  c.freePacks=1;
  S.coins+=2500;
 }
 const tokens=session.skipped || S.iconPath.claimed ? 0 : final ? 3 : 1;
 S.iconPath.tokens+=tokens;
 return {tokens,final};
}
function claimCupPack(){
 if(busy||trainingOpen||!S.cup?.freePacks)return;
 const next=packState({cup:{...S.cup,freePacks:0}});
 const reward=grantPack("gold",next);
 if(!save(next))return;
 S=next;
 go("shop");
 revealGrantedPack(reward);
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
  `<button type="button" class="${count===4?"arrow":"btn big"}" aria-label="${label}" onclick="window.${handler}(${i})">${Album.icon(name)}</button>`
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
function finish(a,b,luckBonus,shootout=null){
 const session=match2dState;
 if(finished || !session?.done || penaltyOpen)return;
 finished=true;
 clearMatchTimers();
 const win=shootout ? shootout.win : a>b, isDraw=!shootout && a===b, base=win?250:isDraw?120:60;
 const divMult=1 + S.div*0.12;
 const draft=session.draft;
 const lucky=session.players.some(p=>p.team===0 && p.skills.includes("lucky"));
 const coinsBefore=S.coins;
 const gain=Math.round(base*TACTICS[tactic].reward*divMult)+(lucky?50:0)+(luckBonus||0);
 const contract=session.contractDone>=session.contractTarget ? COACH_CONTRACTS[session.contractKey] : null;
 // Resolve the round, shootout, rewards and next opponent in one revision.
 const previous=S;
 S={...S,stats:{...S.stats},cup:{...S.cup},iconPath:{...S.iconPath}};
 S.coins+=gain+(contract?.reward||0);
 S.stats.matches++;S.stats.goals+=a;
 if(shootout && win)S.stats.penWins++;
 if(win){S.stats.wins++;}
 // ===== ОЧКИ ДИВИЗИОНА: победа +3, ничья +1 =====
 if(win)S.wins++;
 const points=draft?0:win?3:isDraw?1:0;
 S.divPoints+=points;
 // проверка повышения
 const D=DIVISIONS[S.div];
 const promoted=!draft && S.divPoints>=D.req && S.div<DIVISIONS.length-1;
 if(promoted){
  S.div++;S.divPoints=0;S.coins+=D.bonus;
 }
 if(win){
  S._winStreak=(S._winStreak||0)+1;
  if(S._winStreak>S.bestStreak)S.bestStreak=S._winStreak;
 }else S._winStreak=0;
 const round=draft?null:recordCupResult(win,session);
 let earned;
 if(draft){
  S.draft=nextDraftRound(draft,win,session.skipped);
  S.achDone={...S.achDone};
  earned=earnAchievements(S);
 }else newOpp();
 if(!save()){
  S=previous;
  busy=false;
  addMatchEvent("Результат не сохранён. Обнови страницу перед следующей игрой.");
  $(".match-controls").innerHTML='<button class="btn" onclick="location.reload()">Обновить страницу</button>';
  return;
 }
 if(round?.final)sfx("win");
 setCoins(true);checkAch(earned);
 if(win)confetti(90);
 busy=false;
 const total=S.coins-coinsBefore;
 session.result={
  fixture:session.fixture,a,b,shootout,total,gain,contract,points,
  outcome:win?"Победа":isDraw?"Ничья":"Поражение",
  other:total-gain-(contract?.reward||0),round,win,
  draft:!!draft,prize:!!draft&&!!S.draft?.prize,
  continues:draft?!!S.draft&&!S.draft.prize:!!round&&win&&!round.final,
  skipped:session.skipped,promoted:promoted?DIVISIONS[S.div].name:null
 };
 renderMatchResult(session.result);
}
function renderMatchResult(r){
 const {round,draft,shootout,contract}=r;
 const line=(label,value)=>`<div class="reward-row"><span>${label}</span><b>${value}</b></div>`;
 let action='Играть ещё',next=()=>go("match");
 if(r.continues){
  action="К следующему раунду";
  next=draft?continueDraft:playCupRound;
 }else if(draft){
  action="Вернуться в драфт";
  next=()=>cup("draft");
 }else if(round){
  action=round.final?"Забрать золотой пак":"Вернуться в кубок";
  next=round.final?claimCupPack:()=>cup("classic");
 }
 const status=draft&&r.skipped?"Драфт завершён без пака из-за пропуска":
  r.prize?"Драфт выигран":round?.final?"Кубок выигран":
  r.continues?"Выход в следующий раунд":draft?"Драфт завершён":round?"Кубок завершён":"";
 $("#view").innerHTML=`<section class="game result">
  <h2 tabindex="-1">${r.outcome}</h2>
  ${matchBoard(r.fixture,r.a+" : "+r.b)}
  ${shootout?`<p class="series">Пенальти · ${shootout.a} : ${shootout.b}</p>`:""}
  ${status?`<p class="result-note">${status}</p>`:""}
  <div class="payout">
   <div class="total">Всего за матч ${price(r.total,"+")}</div>
   ${line("За игру",price(r.gain,"+"))}
   ${contract?line(contract.name,price(contract.reward,"+")):""}
   ${r.other?line("Другие награды",price(r.other,"+")):""}
   ${r.points?line("Очки дивизиона","+"+r.points):""}
   ${r.promoted?line("Новый дивизион",r.promoted):""}
   ${round?.tokens?line("Путь к Кумиру","+"+round.tokens+(round.tokens===1?" жетон":" жетона")):""}
   ${r.prize||round?.final?line(r.prize?"Приз драфта":"Приз кубка",Album.icon("gift")+" Золотой пак"):""}
  </div>
  ${r.prize?draftPackButton():`<button id="resultAction" class="btn primary kickoff">${action} ${Album.icon("next")}</button>`}
 </section>`;
 if(!r.prize)$("#resultAction").onclick=next;
 window.scrollTo(0,0);
 $(".result h2").focus({preventScroll:true});
}
function train(){
 const today=new Date().toDateString();if(S.trainToday!==today){S.trainToday=today;S.trainUsed=0;save()}
 trainingOpen=false;
 $("#view").innerHTML=`<h2>Тренировка</h2>
 <p style="text-align:center;color:var(--muted);margin-bottom:6px">Успешная мини-игра даёт карте <b>+1 к характеристике</b> (макс +5). 3 успешных тренировки в день.</p>
 <p style="text-align:center;color:var(--award);font-weight:900">Сегодня: ${(S.trainUsed||0)} / 3</p>
 <div class="train">
  <h3 style="text-align:center;margin:10px 0">Выбери тип тренировки:</h3>
  <div class="trow">
   <div class="tcard"><h3>Пенальти</h3><p>3 удара по движущейся мишени. Точность решает.</p><button class="btn ${(S.trainUsed||0)<3?'green':''}" ${(S.trainUsed||0)>=3?'disabled':''} aria-label="Играть · Пенальти" onclick="startTrain('pen')">Играть</button></div>
   <div class="tcard"><h3>Дриблинг</h3><p>Повтори последовательность стрелок. Ритм решает.</p><button class="btn ${(S.trainUsed||0)<3?'green':''}" ${(S.trainUsed||0)>=3?'disabled':''} aria-label="Играть · Дриблинг" onclick="startTrain('drib')">Играть</button></div>
   <div class="tcard"><h3>Сейв</h3><p>Угадай, куда полетит мяч. Реакция решает.</p><button class="btn ${(S.trainUsed||0)<3?'green':''}" ${(S.trainUsed||0)>=3?'disabled':''} aria-label="Играть · Сейв" onclick="startTrain('save')">Играть</button></div>
  </div>
  <h3 style="text-align:center;margin:14px 0">Выбери карту для тренировки:</h3>
  <div class="row">${S.lineup.filter(id=>id!=null).map(id=>`<div class="pickcell"><button type="button" class="card-action" aria-label="Тренировать · ${DB[id].n}" onclick="selectTrainCard(${id})">${card(DB[id])}</button>${trainBonusOf(DB[id])>=5?'<div style="font-size:12px;color:var(--muted)">МАКС тренировок</div>':''}</div>`).join("")}</div>
 </div>`;
}
function selectTrainCard(id){
 const c=DB[id];
 if(trainBonusOf(c)>=5){toast("Эта карта уже прокачана тренировками! ★");return}
 if((S.trainUsed||0)>=3){toast("На сегодня лимит тренировок исчерпан! Заходи завтра");return}
 window.__trainCard=c;
 toast(`Выбрана карта: ${c.n}. Теперь жми тип тренировки!`);
}
function startTrain(kind){
 if((S.trainUsed||0)>=3){toast("На сегодня лимит тренировок исчерпан!");return}
 if(!window.__trainCard){toast("Сначала выбери карту внизу!");return}
 const c=window.__trainCard;
 if(trainBonusOf(c)>=5){toast("Эта карта уже прокачана тренировками!");return}
 trainingOpen=true;
 if(kind==="pen") trainPen(c);
 else if(kind==="drib") trainDrib(c);
 else trainSave(c);
}
function trainSuccess(c){
 const b=S.trainBonus[c.id]||{};
 const cur=trainBonusOf(c);
 if(cur>=5){toast("Карта уже прокачана!");return}
 let idx=Math.floor(Math.random()*4);
 b[idx]=(b[idx]||0)+1;
 S.trainBonus[c.id]=b;
 S.trainUsed=(S.trainUsed||0)+1;
 S.trainToday=new Date().toDateString();
 S.stats.trainOk++;
 save();checkAch();
 toast(`✅ Успех! ${c.n}: ${LBL[idx]} +1 🏋️`);
 confetti(20);
 setTimeout(()=>{trainingOpen=false;train()},600);
}
function trainFail(c){
 S.trainUsed=(S.trainUsed||0)+1;
 S.trainToday=new Date().toDateString();
 save();
 toast(`❌ Неудача. Попытка потрачена.`);
 setTimeout(()=>{trainingOpen=false;train()},600);
}
function trainPen(c){
 let attempts=0,hits=0,timer=null,token=0;
 function step(){const id=++token,pos=15+Math.random()*70,y=15+Math.random()*55;
  $("#mbox").innerHTML=`<h2>Пенальти · ${c.n}</h2><div class="mg">
   <div class="hint">Удар ${attempts+1}/3. Попади в мишень</div>
   <div class="stage"><div class="goal"></div>
    <button class="target" type="button" aria-label="Удар по мишени" style="left:${pos}%;top:${y}%;transform:translate(-50%,-50%)" onclick="window.__penHit(true,${id})">${Album.icon("target")}</button>
   </div></div>`;
  openM();
  window.__penHit=(hit,t)=>{if(t!==token||attempts>=3)return;clearTimeout(timer);if(hit)hits++;attempts++;if(attempts<3)timer=setTimeout(step,350);else done()};
  timer=setTimeout(()=>{if(id!==token||attempts>=3)return;attempts++;if(attempts<3)step();else done()},2500)}
 function done(){clearTimeout(timer);token++;trainingOpen=false;closeM();if(hits>=2)trainSuccess(c);else trainFail(c)}
 step()
}
function trainDrib(c){
 let seq=[],input=[],started=false;
 function gen(){seq=[];for(let i=0;i<5;i++)seq.push(Math.floor(Math.random()*4));}

 function render(){
  const seqHtml=seq.map((v,i)=>{
   const [name,label]=directions[v];
   if(i<input.length) return `<span class="hit" role="img" aria-label="${label}">${Album.icon(name)}</span>`;
   if(i===input.length) return `<span class="cur" role="img" aria-current="step" aria-label="${label}">${Album.icon(name)}</span>`;
   return `<span style="opacity:.3" role="img" aria-label="${label}">${Album.icon(name)}</span>`;
  }).join("");
  $("#mbox").innerHTML=`<h2>Дриблинг · ${c.n}</h2>
   <div class="mg">
    <div class="hint">Повтори последовательность</div>
    <div class="seq">${seqHtml}</div>
    <div class="directions">${directionButtons("__dr",4)}</div>
    <div style="margin-top:10px;color:var(--muted)">${input.length}/${seq.length}</div>
   </div>`;
  openM();
 }
 window.__dr=(i)=>{
  if(!started){started=true}
  if(i===seq[input.length]){input.push(i);render();if(input.length===seq.length){trainingOpen=false;closeM();trainSuccess(c)}}
  else{trainingOpen=false;closeM();trainFail(c)}
 };
 gen();render();
}
function trainSave(c){
 let rounds=0,hits=0;
 function step(){
  $("#mbox").innerHTML=`<h2>Сейв · ${c.n}</h2>
   <div class="mg">
    <div class="hint">Раунд ${rounds+1}/3. Угадай направление</div>
    <div class="stage" id="stage">
     <div class="goal"></div>
     <div style="position:absolute;left:50%;top:60%;transform:translate(-50%,-50%);font-size:40px">⚽</div>
     <div style="position:absolute;left:50%;top:85%;transform:translate(-50%,-50%);font-size:36px">🧤</div>
    </div>
    <div class="directions">${directionButtons("__sv")}</div>
   </div>`;
  openM();
  window.__sv=(i)=>{
   const truth=Math.floor(Math.random()*3);
   if(i===truth)hits++;
   rounds++;
   if(rounds<3)setTimeout(step,300);
   else{trainingOpen=false;closeM();if(hits>=2)trainSuccess(c); else trainFail(c)}
  };
 }
 step();
}
const ICON_COST=12;
function isTopIcon(c){return !c.s && c.o>=94 && rar(c.o)==="icon"}
function iconChoices(){
 return currentPool().filter(c=>isTopIcon(c) && !S.own[c.id]);
}
function iconPathPanel(available){
 const {tokens,claimed}=S.iconPath;
 const ready=tokens>=ICON_COST;
 return `<section class="icon-path" aria-labelledby="pathTitle">
  <div class="path-heading">
   <h3 id="pathTitle">Путь к Кумиру</h3>
   ${claimed?'<strong class="path-done">Путь завершён</strong>':`<strong>Жетоны ${tokens} / ${ICON_COST}</strong>`}
  </div>
  ${claimed?'<p>Приз получен. Карта в твоей коллекции.</p>':`
   <div class="progress" aria-hidden="true"><div style="width:${Math.min(100,tokens/ICON_COST*100)}%"></div></div>
   <p>За победу в раунде кубка — 1 жетон, за финал — 3. С кнопкой «Пропустить» жетонов нет.</p>
   ${!available?'<p class="path-note">В этом сезоне нет несобранных Кумиров 94+. Жетоны сохранятся.</p>':
     ready?'<button class="btn gold" type="button" onclick="openIconPicker()">Выбрать Кумира</button>':
     `<p class="path-note">За ${ICON_COST} жетонов выбери одного Кумира 94+.</p>`}
  `}
 </section>`;
}
function claimIcon(id,picker){
 if(!picker.isConnected)return;
 const {tokens,claimed}=S.iconPath;
 const choice=iconChoices().find(c=>c.id===id);
 if(claimed || tokens<ICON_COST || !choice){
  closeM();
  showCollection(true);
  toast("Выбор изменился. Проверь доступные карты.");
  return;
 }
 const next={...S,own:{...S.own,[id]:1},iconPath:{tokens:tokens-ICON_COST,claimed:true}};
 if(!save(next)){
  picker.querySelector(".picker-error").textContent="Выбор не сохранён. Обнови страницу и проверь прогресс.";
  return;
 }
 S=next;
 closeM();
 showCollection(true);
 $(".icon-path p").textContent=`Новый Кумир в коллекции — ${choice.n}!`;
 $("#collection").scrollIntoView({block:"nearest"});
}
function openIconPicker(){
 const options=iconChoices();
 if(S.iconPath.claimed || S.iconPath.tokens<ICON_COST || !options.length){
  showCollection(true);
  return;
 }
 const box=$("#mbox");
 box.innerHTML=`<div class="icon-picker" role="dialog" aria-modal="true" aria-labelledby="pickerTitle" aria-describedby="pickerHint">
  <h2 id="pickerTitle">Выбрать Кумира</h2>
  <p id="pickerHint">Можно выбрать только одного игрока. После подтверждения спишутся ${ICON_COST} жетонов. Изменить выбор будет нельзя.</p>
  <div class="row">${options.map(c=>`<div class="icon-option">
   ${card(c)}
   <button type="button" aria-label="Выбрать ${c.n}, OVR ${c.o}" aria-pressed="false">Выбрать</button>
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
  const claim=()=>claimIcon(selected,picker);
  // Serialize simultaneous confirmations across tabs where Web Locks are available.
  try{
   if(navigator.locks)await navigator.locks.request(KEY+"-icon-path",claim);
   else claim();
  }catch{
   error.textContent="Не удалось подтвердить выбор. Попробуй ещё раз.";
  }finally{
   buttons.forEach(button=>button.disabled=false);
   confirmButton.disabled=false;
  }
 };
 picker.onkeydown=event=>{
  if(event.key==="Escape"){event.preventDefault();closeM()}
  if(event.key!=="Tab")return;
  const enabled=picker.querySelectorAll("button:enabled");
  const first=enabled[0],last=enabled[enabled.length-1];
  if(event.shiftKey?event.target===first:event.target===last){
   event.preventDefault();
   (event.shiftKey?last:first).focus();
  }
 };
 openM();
 box.scrollTop=0;
 buttons[0].focus();
}
let iconsOnly=false;
function coll(){
 $("#view").innerHTML=`<div class="row collection-filter" role="group" aria-label="Фильтр коллекции">
  <button class="btn" type="button" onclick="showCollection(false)">Все</button>
  <button class="btn" type="button" onclick="showCollection(true)">Кумиры 94+</button>
 </div><div id="collection"></div>`;
 showCollection(iconsOnly);
}
function showCollection(topIcons){
 iconsOnly=topIcons;
 document.querySelectorAll(".collection-filter button").forEach((button,i)=>button.setAttribute("aria-pressed",String(i===Number(iconsOnly))));
 const cards=iconsOnly?DB.filter(isTopIcon):[...DB];
 cards.sort((x,y)=>ovrOf(y)-ovrOf(x));
 const have=cards.filter(c=>S.own[c.id]).length;
 const pool=iconsOnly?new Set(currentPool().map(c=>c.id)):null;
 $("#collection").innerHTML=`<h2 role="status">Собрано${iconsOnly?"":":"} ${have} из ${cards.length}</h2>
  ${iconsOnly?'<p class="seasonbar">Кумиры могут выпасть в золотом паке и мега-паке</p>':collectionSummary(cards)}
  ${iconsOnly?iconPathPanel(cards.some(c=>!S.own[c.id] && pool.has(c.id))):""}
  <div class="row">${cards.map(c=>S.own[c.id]?card(c):lockedCard(c,pool?.has(c.id))).join("")}</div>`;
}
function collectionSummary(all){
 const byRar={};
 all.forEach(c=>{const r=rar(c.o);byRar[r]=byRar[r]||{t:0,h:0};byRar[r].t++;if(S.own[c.id])byRar[r].h++});
 return `${seasonBar()}
  <div class="row" style="margin-bottom:10px;font-size:15px;color:var(--muted)">
   ${Object.entries(byRar).map(([r,v])=>`<span>${RN[r]}: ${v.h}/${v.t}</span>`).join(" · ")}
  </div>`;
}
function ach(){
 const items=ACHS.map(([id,,name,desc,target,reward,check])=>{
  const done=!!S.achDone[id];
  let prog=0;
  try{prog=check(S)?target:Math.min(target,getProg(id,S))}catch(e){}
  const pct=Math.min(100,Math.round(prog/target*100));
  return `<div class="aitem ${done?"done":""}">

   <div class="info"><b>${name}</b><div class="desc">${desc}</div>
    ${!done?`<div class="prog"><div style="width:${pct}%"></div></div>`:""}
   </div>
   <div class="rw">${done?Album.icon("check"):price(reward,"+")}</div>
  </div>`;
 }).join("");
 $("#view").innerHTML=`<h2>Достижения</h2><div class="ach">${items}</div>`;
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
  case "collect_30":case "collect_80":case "collect_130":return DB.filter(c=>S.own[c.id]).length;
  case "up_5":return Object.values(S.lvl).some(v=>v>=5)?1:0;
  case "epic_10":return DB.filter(c=>!c.s&&rar(c.o)==="epic"&&S.own[c.id]).length;
  case "daily_7":return S.dailyCycleCompleted?7:S.dailyDays;
  case "pack_10":return S.stats.packs;
  case "season_1":return seasonCollected(S);
  case "train_3":case "train_10":return S.stats.trainOk;
 }
 return 0;
}
function resetAll(){if(confirm("Точно начать заново? Все монеты и карточки пропадут!")){if(typeof stopMatch2d==="function")stopMatch2d();else clearMatchTimers();trainingOpen=false;if($("#modal").style.display==="flex")closeM();const reset={...fresh(),rev:S.rev};if(!save(reset))return;S=reset;go("shop");setCoins()}}

// Boot the menu independently of the optional match engine. All classic scripts are loaded in document order.
document.addEventListener("DOMContentLoaded",function(){try{S=load();setCoins();tab=S.draft?"cup":"shop";nav();if(S.draft)cup("draft");else shop();renderSound();if(window.__badSave)toast("⚠️ Сохранение повреждено; исходная копия сохранена отдельно")}catch(error){console.error("FUT Mini startup failed",error);const view=document.querySelector("#view");if(view)view.textContent="Не удалось запустить игру. Обновите страницу или проверьте файлы JavaScript."}},{once:true});
