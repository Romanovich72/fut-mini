// The home screen is a projection of the current club. Only a button press runs a game action.
function tournamentPrizes(){
 const prizes=[];
 if(S.cup.freePacks>0)prizes.push({mode:"classic",name:"Кубок",pack:"gold",claim:claimCupPack});
 if(S.draft?.prize)prizes.push({mode:"draft",name:"Драфт",pack:"gold",claim:claimDraftPack});
 if(S.gauntlet?.prize)prizes.push({mode:"gauntlet",name:"Эстафета",pack:gauntletPrizeDef(S.gauntlet.totalStages).pack,claim:claimGauntletPack});
 return prizes;
}

function savedTournaments(){
 const runs=[];
 const {draft:d,gauntlet:g,cup:c}=S;
 // Keep the same order as the tournament menu when several runs are open.
 if(d && !d.prize){
  const i=draftPickIndex(d);
  const title=i>=0?"Выбор "+(i+1)+" из "+DRAFT_SLOTS.length:CUP_ROUNDS[d.stage].n;
  const detail=i>=0?DRAFT_POSITIONS[i]:d.pendingModifierChoices?"Выбери усиление":"Состав выбран · "+d.opponent.n;
  runs.push({key:"draft",name:"Драфт",icon:"coll",title,detail,art:"cards",
   label:i>=0?"Выбрать игрока":"Продолжить драфт",
   run:()=>{
    openToday("draft");
    if(i<0 && !d.pendingModifierChoices)continueDraft();
   }});
 }
 if(g && !g.prize){
  const count=gauntletSlots(g).filter(Number.isInteger).length;
  const ready=validGauntletLineup(g.lineup,S.own,g.usedIds);
  const detail=g.pendingModifierChoices?"Выбери усиление":ready?"Состав выбран · "+g.opponent.n:"В составе "+count+" из 7";
  runs.push({key:"gauntlet",name:"Эстафета",icon:"squad",title:"Этап "+(g.stage+1)+" из "+g.totalStages,
   detail,art:"shirts",label:g.pendingModifierChoices?"К усилениям":ready?"Играть этап":"Собрать состав",
   run:()=>{
    openToday("gauntlet");
    if(ready && !g.pendingModifierChoices)playGauntlet();
   }});
 }
 if(c.active){
  const ready=validLineup(S.lineup,S.own);
  const pending=c.matchPending && S.next;
  runs.push({key:"classic",name:"Кубок",icon:"cup",title:CUP_ROUNDS[c.stage].n,art:"captain",
   detail:!ready?"Собери 7 игроков для раунда":pending?"Соперник · "+S.next.n:"Состав готов к раунду",
   label:!ready?"В состав":pending?"Играть матч":"Продолжить Кубок",
   run:()=>!ready?go("squad"):pending?go("match"):playCupRound()});
 }
 return runs;
}

function homeActions(){
 const prizes=tournamentPrizes().map(({mode,name,pack,claim})=>({
  key:"prize-"+mode,name,icon:"cup",title:PACKS[pack].name,detail:"Приз за победу в финале",
  label:"Забрать пак",pack,run:claim
 }));
 const runs=savedTournaments();
 const {day,reward,finalDay}=dailyReward();
 const daily=canDaily()?{key:"daily",name:"Ежедневный бонус",icon:"calendar",title:formatCoins(reward)+" монет",
  detail:`День ${day} из ${DAILY_REWARDS.length}`+(finalDay?" + золотой пак":""),art:"coins",
  label:"Забрать бонус",run:claimDaily}:null;
 const division=DIVISIONS[S.div];
 const ready=validLineup(S.lineup,S.own);
 const matchAction=ready?{key:"match",name:"Состав готов",icon:"match",title:"Матч дивизиона",art:"striker",
  detail:division.name+" · "+(S.div===7?"Серия побед "+S.immortalStreak:S.divPoints+" из "+division.req+" очков"),
  label:"Играть матч",run:()=>go("match")}:
  {key:"squad",name:"Перед матчем",icon:"squad",title:"Состав неполный",art:"shirts",
   detail:"На поле "+S.lineup.filter(Number.isInteger).length+" из 7 игроков",label:"В состав",run:()=>go("squad")};
 // A pending cup fixture also occupies the regular Match tab.
 const quick=S.cup.active && S.cup.matchPending?runs.find(r=>r.key==="classic"):matchAction;
 const primary=prizes[0]||runs[0]||daily||quick;
 const more=[...prizes.slice(1)];
 if(primary!==runs[0] || runs.length>1)more.push(...runs.filter(run=>run!==quick));
 if(daily && primary!==daily)more.push(daily);
 return {primary,quick:primary===quick || (primary.key==="classic" && !ready)?null:quick,more};
}

function homeGoals(){
 const {claimed,tokens,cycle}=S.iconPath;
 const cost=iconCost(),got=seasonCollected(S),total=seasonCards().length;
 const goal=(target,icon,title,detail,ratio)=>`<button class="home-goal" data-goal="${target}">
  ${Album.icon(icon)}<span><b>${title}</b><span>${detail}</span>
   <span class="progress" aria-hidden="true"><i style="width:${Math.min(100,ratio*100)}%"></i></span>
  </span>${Album.icon("chevron")}</button>`;
 return `<section class="home-goals" aria-label="Цели клуба">
  ${goal("icons","crown","Путь к Кумиру",claimed?"Круг "+cycle+" завершён":`Жетоны ${tokens} / ${cost}`+(tokens>=cost?" · Забери приз":""),claimed?1:tokens/cost)}
  ${goal("season","coll","Сезонная коллекция",`Карты ${got} / ${total} · ${seasonName()}`,total?got/total:0)}
 </section>`;
}
function homeRow(a,quick=false){
 const title=quick && a.key==="classic"?"Кубок · "+a.title:quick?a.title:a.name;
 const info=quick?a.detail:(a.key==="daily"?"Забрать ":"")+a.title+(a.pack?" · Забрать пак":" · "+a.detail);
 return `<button type="button" class="home-row${quick?" home-play":""}" data-action="${a.key}">
  ${Album.icon(a.icon)}<span><b>${title}</b><small>${escapeHtml(info)}</small></span>
  ${quick?`<span class="btn primary">${a.label}${Album.icon("next")}</span>`:Album.icon("chevron")}
 </button>`;
}
function home(){
 const {primary:a,quick,more}=homeActions();
 const view=$("#view"),reward=a.pack||a.key==="daily";
 // The local-midnight refresh can move the match from the main card to a row.
 const focused=view.querySelector(".club-home button:focus")?.dataset;
 view.innerHTML=`<section class="club-home" aria-labelledby="homeTitle">
  <div class="shop-heading"><h2 id="homeTitle">Дом клуба</h2>
   <span class="home-team">${TEAM_NAME}${validLineup(S.lineup,S.own)?`<b>OVR ${Math.round(teamRate())}</b>`:""}</span>
  </div>
  <article class="home-hero ${reward?"home-gold":""}">
   <div class="home-copy">
    <div class="home-kicker" id="homeMode">${Album.icon(a.icon)}${a.name}</div>
    <h3 id="homeAction">${a.title}</h3>
    <p id="homeReason">${escapeHtml(a.detail)}</p>
    <button class="btn ${reward?"gold":"primary"}" data-action="${a.key}" aria-describedby="homeMode homeAction homeReason">
     ${a.label} ${Album.icon(reward?"gift":"next")}
    </button>
   </div>
   <div class="home-art" aria-hidden="true">${a.pack?
    `<canvas width="480" height="688" data-pack="${a.pack}"></canvas>`:
    `<canvas width="720" height="520" data-cover="${a.art}"></canvas>`}</div>
  </article>
  ${quick?homeRow(quick,true):""}
  ${more.length?`<section class="home-list" aria-label="Другие действия">${more.map(item=>homeRow(item)).join("")}</section>`:""}
  ${homeGoals()}
 </section>`;
 const canvas=view.querySelector(".home-art canvas");
 if(a.pack)Album.drawPack(canvas);
 else Album.drawCover(canvas);
 const actions=[a,...more,quick].filter(Boolean);
 const buttons=[...view.querySelectorAll("button")];
 if(focused){
  const key=focused.goal?"goal":"action";
  buttons.find(button=>button.dataset[key]===focused[key])?.focus();
 }
 for(const button of buttons){
  const {action,goal}=button.dataset;
  button.onclick=async event=>{
   if(busy || trainingOpen || tab!=="home" || !button.isConnected)return;
   if(goal)openToday(goal);
   else await actions.find(item=>item.key===action).run();
   if(event.detail===0 && !button.isConnected){
    const target=view.querySelector(".home-hero button,.mod-pick button,.draft-choice,.relay-auto,.slot .empty,#matchStart,.icon-path button,.back-store")||view.querySelector("button");
    target?.closest("button")?.focus();
   }
  };
 }
}
