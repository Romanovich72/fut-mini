// A duel lives only on the tournament screen. Only its final payout is persisted.
let fatalRun=null;
function fatalWins(day){
 return S.fatal.today===day?S.fatal.winsToday:0;
}
function fatalWinBonus(){
 return Math.round(180*prestigePercent(S.prestige)/100);
}
function fatalOpponents(lineup){
 const pool=DB.filter(c=>!c.s && !lineup.includes(c.id));
 return lineup.map(id=>{
  const target=ovrOf(DB[id]);
  pool.sort((a,b)=>Math.abs(ovrOf(a)-target)-Math.abs(ovrOf(b)-target));
  const rival=pick1(pool.slice(0,7));
  pool.splice(pool.indexOf(rival),1);
  return rival.id;
 });
}
function fatalInProgress(){
 return !!fatalRun && (fatalRun.saving || !fatalRun.reward);
}
function startFatal(){
 if(busy || trainingOpen || fatalInProgress() || !validLineup(S.lineup,S.own))return;
 fatalRun={mine:S.lineup.slice(),theirs:fatalOpponents(S.lineup),rounds:[],home:0,away:0,rev:S.rev};
 nextFatal();
}
function nextFatal(){
 const d=fatalRun;
 if(!d || d.saving || !d.mine.length || (d.rounds.length && !d.last))return;
 d.last=null;
 d.selected=d.mine[0];
 d.reply=d.rounds.length%2===1;
 d.rival=d.reply?pick1(d.theirs):null;
 if(d.reply){
  const stats=cardStats(DB[d.rival]);
  d.metric=stats.indexOf(Math.max(...stats));
 }else d.metric=null;
 cup("duel");
}
function selectFatal(id){
 const d=fatalRun;
 if(!d || d.saving || d.last || !d.mine.includes(id))return;
 d.selected=id;
 cup("duel");
}
function playFatal(metric){
 const d=fatalRun;
 if(!d || d.saving || d.last || !d.mine.includes(d.selected))return;
 if(d.reply)metric=d.metric;
 if(!Number.isInteger(metric) || metric<0 || metric>3)return;
 const mine=d.selected,rival=d.rival??pick1(d.theirs);
 const a=effectiveCard(DB[mine]),b=effectiveCard(DB[rival]);
 const left=a.stats[metric],right=b.stats[metric];
 d.last={mine,rival,metric,left,right,homeOvr:a.ovr,awayOvr:b.ovr};
 d.rounds.push(d.last);
 d.mine.splice(d.mine.indexOf(mine),1);
 d.theirs.splice(d.theirs.indexOf(rival),1);
 if(left>right)d.home++;
 if(right>left)d.away++;
 if(!d.mine.length)return settleFatal(d);
 cup("duel");
}
async function settleFatal(d){
 if(!d || d!==fatalRun || d.rounds.length!==7 || d.reward || d.saving)return;
 d.saving=true;
 const commit=()=>{
  if(d!==fatalRun || d.reward || S.rev!==d.rev)return;
  const day=new Date().toDateString(),wins=fatalWins(day);
  const a=d.rounds.reduce((sum,r)=>sum+r.homeOvr,0);
  const b=d.rounds.reduce((sum,r)=>sum+r.awayOvr,0);
  const result=Math.sign(d.home-d.away || a-b);
  const bonus=result>0?fatalWinBonus():0;
  const coins=result>0?180+bonus:result<0?40:90;
  const tokens=Number(result>0 && wins<3 && !S.iconPath.claimed);
  const next={...S,coins:S.coins+coins,iconPath:{...S.iconPath,tokens:S.iconPath.tokens+tokens},
   fatal:{today:day,winsToday:wins+Number(result>0)}};
  if(!save(next,d.rev))return;
  S=next;
  d.reward={result,coins,bonus,tokens,a,b};
 };
 try{
  // Replace the last turn's buttons before waiting for a cross-tab lock.
  cup("duel");
  await withTournamentLock("duel",commit);
 }catch{
  if(d===fatalRun && !d.reward)toast("Не удалось сохранить дуэль. Попробуй ещё раз.");
 }finally{
  d.saving=false;
  if(d===fatalRun){
   if(d.reward){setCoins(true);if(d.reward.result>0)sfx("win")}
   cup("duel");
  }
 }
}
function fatalPage(){
 const d=fatalRun;
 const ready=validLineup(S.lineup,S.own);
 const remaining=Math.max(0,3-fatalWins(new Date().toDateString()));
 const daily=S.iconPath.claimed?"Путь к Кумиру завершён":`Первые 3 победы за день дают по жетону Пути к Кумиру. Осталось ${remaining} из 3.`;
 if(!d)return `<section class="duel duel-intro">
  <small>7 × 7 · Пошаговый режим</small><h2>Битва статов</h2>
  <div class="duel-deck">${S.lineup.map(id=>id!=null?card(DB[id]):"").join("")}</div>
  <p>Выбери карту и стат. На следующем ходу соперник назовёт свой лучший стат, а ты выберешь ответ. Каждая карта играет один раз.</p>
  <p>Выиграй больше раундов за 7 ходов. При равном счёте решает сумма OVR.</p>
  <div class="duel-prizes">${["Победа","Ничья","Поражение"].map((label,i)=>`<span>${label}${price([180+fatalWinBonus(),90,40][i],"+")}</span>`).join("")}</div>
  <p>${escapeHtml(daily)}</p>
  ${ready?'<button class="btn gold" onclick="startFatal()">Начать дуэль</button>':'<button class="btn" onclick="go(\'squad\')">Собрать состав из 7 карт</button>'}
 </section>`;
 const last=d.last,metric=last?.metric??d.metric,other=last?.rival??d.rival;
 const stats=cardStats(DB[d.selected]);
 const status=last?(last.left>last.right?"Победа в раунде":last.left===last.right?"Ничья":"Раунд за соперником"):
  d.reply?"Ход соперника · выбери ответ":"Твой ход · выбери карту и стат";
 return `<section class="duel">
  <div class="duel-head"><h2>Битва статов</h2><b>Раунд ${d.rounds.length+Number(!last)} / 7</b></div>
  <div class="duel-score"><span>Ты</span><strong>${d.home} : ${d.away}</strong><span>Соперник</span></div>
  <div class="duel-track">${Array.from({length:7},(_,i)=>{
   const r=d.rounds[i];
   return `<i class="${r?r.left>r.right?"won":r.left<r.right?"lost":"tied":""}"></i>`;
  }).join("")}</div>
  <h3 aria-live="polite">${escapeHtml(status)}</h3>
  <div class="duel-arena">
   ${card(DB[d.selected],{metric})}
   <div>${metric==null?"VS":`<b>${escapeHtml(LBL[metric])}</b><span>${stats[metric]} : ${cardStats(DB[other])[metric]}</span>`}</div>
   ${other==null?'<div class="duel-back" aria-label="Скрытая карта"></div>':card(DB[other],{metric})}
  </div>
  ${!last?fatalActions(d,stats):d.mine.length?'<button class="btn gold" onclick="nextFatal()">Следующий раунд →</button>':fatalSummary(d,daily)}
 </section>`;
}
function fatalActions(d,stats){
 return `<div class="duel-hand">${d.mine.map(id=>{
  const c=DB[id];
  return `<button onclick="selectFatal(${id})" aria-pressed="${d.selected===id}">
   <small>${escapeHtml(c.p)} · ${ovrOf(c)}</small><b>${escapeHtml(c.n)}</b>
   ${d.reply?`<strong>${escapeHtml(LBL[d.metric])} ${cardStats(c)[d.metric]}</strong>`:""}
  </button>`;
 }).join("")}</div>
 ${d.reply?'<button class="btn gold" onclick="this.disabled=true;playFatal()">Ответить</button>':
 `<div class="duel-stats">${LBL.map((label,i)=>`<button onclick="this.disabled=true;playFatal(${i})">${escapeHtml(label)} <b>${stats[i]}</b></button>`).join("")}</div>`}`;
}
function fatalSummary(d,daily){
 const r=d.reward;
 if(d.saving)return '<p role="status">Сохраняем результат…</p>';
 if(!r)return `<p>Результат не сохранён. Если прогресс изменился в другой вкладке, обнови страницу.</p>
  <button class="btn" onclick="settleFatal(fatalRun)">Повторить сохранение</button>`;
 return `<div class="duel-result">
  ${d.home===d.away?`<p>Сумма OVR · ${r.a} : ${r.b}</p>`:""}
  <h2>${r.result>0?"Победа в дуэли":r.result<0?"Поражение в дуэли":"Дуэль вничью"}</h2>
  <strong>${price(r.coins,"+")}${r.bonus?" (Престиж +"+r.bonus+")":""}${r.tokens?" · +1 жетон":""}</strong>
  <p>${escapeHtml(daily)}</p><button class="btn gold" onclick="startFatal()">Ещё дуэль</button>
 </div>`;
}
