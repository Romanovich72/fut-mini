// The run lasts for this page session. Rewards and paid choices are saved immediately.
let quizRun=null;
function nextQuizRound(previous=null){
 const pool=currentPool().filter(c=>!c.s);
 const left=previous?.right||pick1(pool);
 return {left,right:pick1(pool.filter(c=>c.id!==left.id)),metric:Math.floor(Math.random()*5)-1,
  startBest:previous?.startBest??S.quiz.best,streak:previous?.streak||0,skipped:previous?.skipped||false,result:null};
}
function quizValue(c,metric){
 return metric===-1?c.o:c.st[metric];
}
function quizCard(c,metric,hidden=false){
 return card(c,{base:true,metric,hidden});
}
function quizPanel(mode){
 const quiz=quizToday(),shop=mode==="shop";
 const unit={one:"фишка",few:"фишки",many:"фишек"}[new Intl.PluralRules("ru").select(quiz.chips)];
 return `<section class="quiz">
  <div class="quiz-nav">
   <button aria-pressed="${!shop}" onclick="train('game')">Игра</button>
   <button aria-pressed="${shop}" onclick="train('shop')">Магазин ${Album.icon("chip")} ${quiz.chips} ${unit}</button>
   <span class="quiz-daily" title="Получено фишек сегодня">Сегодня · ${quiz.earnedToday} / ${QUIZ_DAILY_CAP}</span>
  </div>
  ${quiz.earnedToday>=QUIZ_DAILY_CAP?'<p class="quiz-cap">Дневной лимит фишек достигнут — играешь на рекорд!</p>':""}
  ${quiz.pendingPick?'<button class="btn gold quiz-pending" onclick="openQuizPick()">Забрать пик 1 из 3</button>':""}
  ${shop?quizStore(quiz):quizGame(quiz)}
 </section>`;
}
function quizGame(quiz){
 if(!quizRun)quizRun=nextQuizRound();
 const {left,right,metric,streak,skipped,result}=quizRun;
 const label=metric===-1?"OVR":LBL[metric];
 const state=!result?"":result.lost?"lost":result.sign?"win":"tie";
 const verdict=!result?"VS":result.sign>0?"↑":result.sign<0?"↓":"=";
 return `<div class="quiz-board ${state}">
  <div class="quiz-score"><span>Серия <b>${streak}</b></span><span>Рекорд <b>${quiz.best}</b></span><span>Сравнение: <b>${label}</b> (база)</span></div>
  <div class="quiz-cards">${quizCard(left,metric)}<strong class="verdict">${verdict}</strong>${quizCard(right,metric,!result)}</div>
  ${result?`<p role="status">${result.text}</p>`:""}
  <div class="quiz-controls">
   ${result?`<button class="btn primary" onclick="advanceQuiz()">${result.lost?"Ещё забег":"Дальше"} ${Album.icon("next")}</button>`:`
    <button class="btn higher" onclick="answerQuiz(1)">Выше ${Album.icon("up")}</button>
    <button class="btn lower" onclick="answerQuiz(-1)">Ниже ${Album.icon("down")}</button>
    <button class="btn" onclick="skipQuiz()" ${skipped?"disabled":""}>Пропуск <small>1/забег</small></button>`}
  </div>
  <small>Фишки за ответ · +2 / +3 с 5-й / +4 с 10-й</small>
 </div>`;
}
function advanceQuiz(){
 if(!quizRun?.result)return;
 quizRun=nextQuizRound(quizRun.result.lost?null:quizRun);
 train("game");
}
function skipQuiz(){
 if(!quizRun || quizRun.skipped || quizRun.result)return;
 const {left,right}=quizRun;
 const options=currentPool().filter(c=>!c.s && c.id!==left.id && c.id!==right.id);
 quizRun={...quizRun,skipped:true,right:pick1(options)};
 train("game");
 sfx("flip");
}
function answerQuiz(direction){
 if(!quizRun || quizRun.result || busy || trainingOpen)return;
 const {left,right,metric,streak}=quizRun;
 const sign=Math.sign(quizValue(right,metric)-quizValue(left,metric));
 const correct=sign!==0 && sign===direction,lost=sign!==0 && !correct;
 const updated=correct?streak+1:streak;
 const quiz=quizToday();
 const record=quiz.best>0 && updated>quiz.best;
 const announceRecord=record && quizRun.startBest!==0;
 const reward=updated>=10?4:updated>=5?3:2;
 const earned=correct?Math.min(reward,QUIZ_DAILY_CAP-quiz.earnedToday):0;
 quiz.chips+=earned;
 quiz.earnedToday+=earned;
 quiz.best=Math.max(quiz.best,updated);
 const next={...S,quiz};
 if(!save(next))return;
 S=next;
 const text=lost?`Ошибка! Серия завершена · ${streak}`:!correct?"Ровно! Серия сохранена":
  (announceRecord?"Новый рекорд!":"Верно!")+(earned?` +${earned} ${earned===1?"фишка":"фишки"}`:"");
 quizRun={...quizRun,streak:lost?0:updated,result:{lost,text,sign}};
 train("game");
 sfx(lost?"miss":announceRecord?"levelUp":correct?"receive":"flip");
}
function quizStore(quiz){
 return `<div class="quiz-store"><h2>Магазин фишек</h2>
  ${QUIZ_SHOP.map(item=>{
   const count=quiz.buys[item.id]||0;
   const blocked=count>=item.limit || quiz.chips<item.cost || (item.kind==="pick" && quiz.pendingPick);
   return `<div class="quiz-product">
    ${Album.icon(item.kind==="pick"?"coll":item.kind==="pack"?"gift":"bolt")}
    <span><b>${item.name}</b><small>Куплено сегодня · ${count} / ${item.limit}</small></span>
    <button class="btn gold" aria-label="Купить ${item.name} за ${item.cost} фишек" onclick="buyQuizItem('${item.id}')" ${blocked?"disabled":""}>
     ${Album.icon("chip")} ${item.cost}
    </button>
   </div>`;
  }).join("")}
 </div>`;
}
function quizPickIds(item){
 const pool=currentPool().filter(c=>!c.s && c.o>=item.minOvr);
 if(pool.length<3)return null;
 const missing=pool.filter(c=>!S.own[c.id]);
 const ids=[pick1(missing.length?missing:pool).id];
 while(ids.length<3)ids.push(pick1(pool.filter(c=>!ids.includes(c.id))).id);
 return ids;
}
function buyQuizItem(id){
 const item=QUIZ_SHOP.find(entry=>entry.id===id);
 const quiz=quizToday(),count=quiz.buys[id]||0;
 if(!item || trainingOpen || busy || count>=item.limit || quiz.chips<item.cost)return;
 if(item.kind==="pick" && quiz.pendingPick)return;
 quiz.chips-=item.cost;
 quiz.buys[id]=count+1;
 const next=packState({quiz});
 let booster,pack,earned;
 if(item.kind==="booster"){
  booster=pick1(Object.keys(BOOSTERS));
  next.boosters[booster]=(next.boosters[booster]||0)+1;
 }else if(item.kind==="pack"){
  pack=grantPack(item.pack,next);
  earned=earnAchievements(next);
 }else{
  const ids=quizPickIds(item);
  if(!ids){toast("Для пика не хватает подходящих карт.");return}
  quiz.pendingPick={itemId:id,ids};
 }
 if(!save(next))return;
 S=next;
 if(pack){
  go("shop",true);
  revealGrantedPack(pack,earned);
  return;
 }
 train("shop");
 if(booster)toast("Бустер · "+BOOSTERS[booster].n);
 else openQuizPick();
}
function openQuizPick(){
 const pending=S.quiz.pendingPick;
 if(!pending || trainingOpen || busy)return;
 const options=pending.ids.map(id=>DB[id]);
 $(".quiz-pending")?.focus({preventScroll:true});
 openCardPicker(options,"Пик 1 из 3","Выбери одну карту. Можно закрыть окно и вернуться к тем же картам позже.",
  "quiz-pick",(id,picker)=>claimQuizPick(id,picker,pending),
  c=>`<p>${S.own[c.id]?`Дубль +${SELL[rar(c.o)]} монет`:"Новая"}</p>`);
}
function claimQuizPick(id,picker,pending){
 if(!picker.isConnected || S.quiz.pendingPick!==pending || !pending?.ids.includes(id))return;
 const quiz=quizToday();
 quiz.pendingPick=null;
 const next=packState({quiz});
 const c=DB[id],rarity=rar(c.o);
 const refund=S.own[id]?SELL[rarity]:0;
 if(refund)next.coins+=refund;
 else collectCard(next,id);
 const earned=earnAchievements(next);
 if(!save(next)){
  picker.querySelector(".picker-error").textContent="Не удалось сохранить выбор. Обнови страницу.";
  return;
 }
 S=next;
 closeM();
 train(trainingMode);
 $(".quiz-nav [aria-pressed=true]")?.focus({preventScroll:true});
 setCoins(true);
 checkAch(earned);
 sfx(rarity==="icon"?"flipIcon":rarity==="epic"?"flipEpic":"flip");
 toast(refund?`Дубль · +${refund} монет`:`Новая карта · ${c.n}`);
}
