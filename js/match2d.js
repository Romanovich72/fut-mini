
const GOAL_SECTORS = [195, 270, 345];
let match2dState=null;
function fixtureInfo(draft,challenge,gauntlet){
 if(gauntlet)return {mode:"Эстафета",detail:`Этап ${gauntlet.stage+1} / ${gauntlet.totalStages}`,
  rival:gauntlet.opponent.n,away:gauntlet.opponent.r,home:fixtureRating(gauntlet)};
 const cup=!draft && !challenge && S.cup.active && S.cup.matchPending;
 const opponent=draft?.opponent || challenge?.opponent || S.next;
 const mode=draft?"Драфт":challenge?"Челлендж":cup?"Кубок":"Дивизион";
 const detail=challenge?challenge.name:draft||cup?CUP_ROUNDS[(draft||S.cup).stage].n:DIVISIONS[S.div].name;
 return {mode,detail,rival:opponent.n,away:opponent.r,home:fixtureRating(draft)};
}
function rivalShield(name){
 name=String(name);
 const words=name.match(/[\p{L}\p{N}]+/gu)||[];
 const initials=words.slice(0,2).map(word=>word[0]).join("").toUpperCase()||"ФК";
 let hue=0;
 for(const ch of name)hue=(hue*31+ch.codePointAt(0))%360;
 return `<span class="away-badge" aria-hidden="true" style="--hue:${hue}">${escapeHtml(initials)}</span>`;
}
function matchBoard(f,score="VS"){
 return `<div class="fixture">
  <div class="mode">${Album.icon(f.mode==="Дивизион"?"match":"cup")} ${escapeHtml(f.mode)} · ${escapeHtml(f.detail)}</div>
  <div class="teams">
   <div class="side"><span class="crest"></span><b>${escapeHtml(TEAM_NAME)}</b><small>OVR ${escapeHtml(f.home)}</small></div>
   <div class="middle"><strong id="score">${escapeHtml(score)}</strong><span id="minute"></span></div>
   <div class="side">${rivalShield(f.rival)}<b>${escapeHtml(f.rival)}</b><small>OVR ${escapeHtml(f.away)}</small></div>
  </div>
 </div>`;
}
function match(draft=null,challenge=null,gauntlet=null){
 if(!draft && !challenge && !gauntlet){
  if(!S.next){
   const next={...S};
   newOpp(next);
   if(!save(next))return;
   S=next;
  }else if(S.div===7 && !(S.cup.active && S.cup.matchPending) && S.next.r!==immortalRating()){
   const next={...S,next:{...S.next,r:immortalRating()}};
   if(!save(next))return;
   S=next;
  }
 }
 const f=fixtureInfo(draft,challenge,gauntlet);
 $("#view").innerHTML=`<section class="game prep">
  ${matchBoard(f)}
  ${f.mode==="Дивизион"?divBar():""}
  ${challenge?`<p class="challenge-rule">${escapeHtml(challenge.rule)} За победу ${price(CHALLENGE_PRIZE,"+")} и бустер.</p>`:""}
  <div class="tactic-row"><b>Тактика</b>${tacticsHtml()}</div>
  ${draft||gauntlet?"":'<section class="bstbox" id="matchBoosters"></section>'}
  <section id="contractPanel"></section>
  <button class="btn primary kickoff" id="matchStart">Играть матч ${Album.icon("next")}</button>
  ${gauntlet?'<button class="btn" id="relayBack">К составу этапа</button>':
    draft?'<button class="btn" id="draftBack">К составу драфта</button>':
    challenge?'<button class="btn" id="challengeBack">К испытаниям</button>':'<div class="wins">Побед всего · '+S.wins+'</div>'}
 </section>`;
 $("#matchStart").onclick=()=>play(draft,challenge,gauntlet);
 if(!draft && !gauntlet)renderBoosters();
 if(gauntlet)$("#relayBack").onclick=()=>cup("gauntlet");
 if(draft)$("#draftBack").onclick=()=>cup("draft");
 if(challenge)$("#challengeBack").onclick=()=>cup("challenge");
 offerContracts();
 window.scrollTo(0,0);
}
function liveMatch(m){
 $("#view").innerHTML=`<section class="game live">
  ${matchBoard(m.fixture,"0 : 0")}
  <div id="aimHint" hidden><b></b><span></span><i></i></div>
  <div class="match-stage"><canvas id="matchCanvas" width="960" height="540" aria-label="Поле матча"></canvas></div>
  <div class="match-controls">
   <button class="btn" id="speedToggle" onclick="toggleMatchSpeed()">Скорость ×2</button>
   <button class="btn" id="skipMatch" onclick="skipMatch()">Пропустить</button>
  </div>
  ${m.skipNote?`<p class="skip-note" id="skipNote">${escapeHtml(m.skipNote)}</p>`:""}
  ${boosterBadges(m.usedBoosters)}
  <section id="contractPanel" aria-live="polite"></section>
  <div class="match-events" id="matchEvents">0′ — Свисток! Матч начался.</div>
 </section>`;
 if(m.skipNote)$("#skipMatch").setAttribute("aria-describedby","skipNote");
 showContractProgress(m);
 // Tournament fixtures can live on the Cup tab as well as on Match.
 m.screen=tab;
 m.canvas=$("#matchCanvas");
 window.scrollTo(0,0);
 if(m.canvas.getBoundingClientRect().bottom>innerHeight)$(".game").scrollIntoView();
}
function updateBoard(m){
 const score=m.a+" : "+m.b,minute=Math.min(90,Math.floor(m.sec))+"′";
 if($("#score").textContent!==score)$("#score").textContent=score;
 if($("#minute").textContent!==minute)$("#minute").textContent=minute;
}
function addFloatingText(text,x,y,color='#fff',size=24,player=null){const m=match2dState;if(!m)return;m.floatingTexts=m.floatingTexts||[];m.floatingTexts.push({text,x,y:Math.max(30,y),color,size,player,life:1})}
function triggerGoalEffect(team){const m=match2dState;if(!m)return;const x=team===0?915:45,y=270,now=performance.now();m.goalEffect={x,y,started:now,duration:1250};m.particles=m.particles||[];for(let i=0;i<34;i++){const a=Math.random()*Math.PI*2,v=65+Math.random()*230,life=.65+Math.random()*.7;m.particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-35,life,maxLife:life,color:['#ffe65c','#ff6b2d','#48f7ff','#fff'][i%4],r:2+Math.random()*4})}addFloatingText('ГОЛ!',x,y-35,'#ffe65c',32)}
function updateMatchEffects(){const m=match2dState;if(!m)return;const now=performance.now(),dt=Math.min(.06,Math.max(0,(now-(m.visualTime||now))/1000));m.visualTime=now;for(const f of m.floatingTexts||[]){f.life-=dt;f.y-=24*dt}m.floatingTexts=(m.floatingTexts||[]).filter(f=>f.life>0);for(const p of m.particles||[]){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=160*dt}m.particles=(m.particles||[]).filter(p=>p.life>0)}
// Coordinates stay in the 960 × 540 pitch space, including the reserved UI rectangles.
// Use the same bounds for label placement and painting, even near the touchline.
function popupBounds(ctx,f){
 ctx.font="900 "+f.size+"px system-ui,Arial";
 const w=Math.min(950,ctx.measureText(f.text).width+10),h=f.size*1.35;
 return {x:clamp(f.x-w/2,4,956-w),y:Math.max(30,f.y)-h/2,w,h};
}
function drawPlayerLabels(x,players,m,owner,pass,unit,button){
 const narrow=unit>960/540;
 const size=Math.round(Math.max(13,unit*(narrow?12:10)));
 const height=size*1.35;
 const blocked=players.map(({px,py})=>({x:px-18,y:py-18,w:36,h:36}));
 blocked.push({x:m.ball.x-16,y:m.ball.y-16,w:32,h:32});
 if(button)blocked.push(button);
 if(m.keyMoment)blocked.push({x:857,y:145,w:103,h:245});
 const labels=players.filter(({p})=>!narrow||p===owner||p===pass);
 const priority=p=>p===owner?0:p===pass?1:2;
 labels.sort((a,b)=>priority(a.p)-priority(b.p));
 x.save();
 x.textAlign="center";x.textBaseline="middle";
 for(const f of m.floatingTexts||[]){
  const r=popupBounds(x,f);
  const candidates=[r.x];
  for(const obstacle of blocked){
   candidates.push(obstacle.x-r.w-2,obstacle.x+obstacle.w+2);
  }
  candidates.sort((a,b)=>Math.abs(a-r.x)-Math.abs(b-r.x));
  r.x=candidates.find(a=>a>=4 && a+r.w<=956 && Math.abs(a-r.x)<100 &&
   !blocked.some(b=>a<b.x+b.w && a+r.w>b.x && r.y<b.y+b.h && r.y+r.h>b.y))??r.x;
  blocked.push(r);
  f.bounds=r;
 }
 x.font="bold "+size+"px Arial";
 for(const {p,px,py} of labels){
  const skill=p===owner && !m.keyMoment && !m.floatingTexts?.some(f=>f.player===p)?SKILLS[p.skills?.[0]]?.n:"";
  const text=(narrow?p.name:p.name+" "+p.ovr)+(skill?" · "+skill:"");
  const w=Math.ceil(x.measureText(text).width+size*.7);
  const gap=p===owner||p===pass?36:23;
  const left=clamp(px-w/2,5,955-w);
  const positions=[[left,py-gap-height],[left,py+gap]];
  // Slide along either edge of a nearby obstruction before moving further away.
  const align=[left,px-gap-w,px+gap];
  for(const r of blocked){
   if(Math.abs(r.x-px)<w+r.w)align.push(r.x-w-4,r.x+r.w+4);
  }
  align.sort((a,b)=>Math.abs(a-left)-Math.abs(b-left));
  for(let i=0;i<5;i++){
   for(const a of align){
    if(Math.abs(a-left)>w/2+110)continue;
    positions.push([a,py-gap-height*(i+1)],[a,py+gap+height*i]);
   }
   if(!i)positions.push([px-gap-w,py-height/2],[px+gap,py-height/2]);
  }
  for(const [a,b] of positions){
   if(a<3||a+w>957||b<3||b+height>537)continue;
   if(blocked.some(r=>a<r.x+r.w&&a+w>r.x&&b<r.y+r.h&&b+height>r.y))continue;
   x.fillStyle=p===owner?"#131416":p===pass?"#ffdb83":"#092919bb";
   x.beginPath();x.roundRect(a,b,w,height,5);x.fill();
   x.fillStyle=p===pass?"#231906":"#fff";
   x.fillText(text,a+w/2,b+height/2+1);
   blocked.push({x:a,y:b,w,h:height});
   break;
  }
 }
 x.restore();
}
function drawBall(x,m,unit){
 const r=clamp(5*unit,9,14);
 x.save();x.translate(m.ball.x,m.ball.y);
 x.lineWidth=2.5;x.strokeStyle="#141619";x.fillStyle="#fff";
 x.beginPath();x.arc(0,0,r,0,Math.PI*2);x.fill();x.stroke();
 x.fillStyle="#141619";x.beginPath();x.arc(0,0,r*.39,0,Math.PI*2);x.fill();
 x.restore();
}
function drawPitch(){
 const m=match2dState,c=m?.canvas;
 if(!c?.isConnected)return;
 updateMatchEffects();
 const x=c.getContext("2d"),w=c.width,h=c.height,now=performance.now();
 x.clearRect(0,0,w,h);
 for(let i=0;i<8;i++){x.fillStyle=i%2?'#18833d':'#1c9145';x.fillRect(0,i*h/8,w,h/8)}x.strokeStyle='#ffffffbb';x.lineWidth=3;x.strokeRect(18,18,w-36,h-36);x.beginPath();x.moveTo(w/2,18);x.lineTo(w/2,h-18);x.stroke();x.beginPath();x.arc(w/2,h/2,70,0,Math.PI*2);x.stroke();x.strokeRect(18,h*.28,135,h*.44);x.strokeRect(w-153,h*.28,135,h*.44);x.strokeRect(18,h*.39,54,h*.22);x.strokeRect(w-72,h*.39,54,h*.22);
 const pulse=m?.goalEffect?Math.max(0,1-(now-m.goalEffect.started)/m.goalEffect.duration):0;for(const gx of [18,942]){const activePulse=m?.goalEffect&&((gx<100&&m.goalEffect.x<100)||(gx>900&&m.goalEffect.x>900))?pulse:0;x.save();x.translate(gx<100?-activePulse*Math.sin(now*.07)*5:activePulse*Math.sin(now*.07)*5,0);x.strokeStyle=activePulse?'rgba(255,226,74,'+(.5+activePulse*.5)+')':'#fff';x.lineWidth=activePulse?4:3;x.strokeRect(gx+(gx<100?-14:0),205,14,130);x.beginPath();for(let y=214;y<335;y+=18){x.moveTo(gx+(gx<100?-14:0),y);x.lineTo(gx+(gx<100?0:14),y+10)}x.stroke();x.restore()}
 if(pulse){x.save();x.strokeStyle='rgba(0,238,255,'+pulse+')';x.lineWidth=7;x.shadowColor='#00efff';x.shadowBlur=24;x.strokeRect(5,5,w-10,h-10);x.restore()}
 x.textAlign="center";if(m)updateBoard(m);
 const unit=w/c.clientWidth,pass=m?.keyMoment?.receiver;
 const players=[];
 if(m){for(const p of m.players){let px=p.x,py=p.y,scale=1;if(p.team===1 && p.gk && m.keyMoment){
    const lean=clamp((now-m.keyMoment.started)/450,0,1);
    py+=16*(m.keyMoment.gkDive-1)*lean;
    if(m.keyMoment.gkDive===1)px-=16*lean;
    x.fillStyle='#fff59e';
    x.font='bold 23px Arial';
    x.fillText(['▲','◆','▼'][m.keyMoment.gkDive],px-24,py-8);
   }
   if(p.gk&&p.jumpUntil>m.sec){const t=clamp(1-(p.jumpUntil-m.sec),0,1),e=Math.sin(t*Math.PI);px+=(p.team?-1:1)*34*e;py+=(p.jumpToY-p.jumpFromY)*e;scale=1+.48*e}x.save();x.translate(px,py);x.scale(scale,scale);x.beginPath();x.fillStyle=p.team?'#ff512f':'#00d9ff';x.shadowColor=p.team?'#ff8a44':'#54f7ff';x.shadowBlur=4;x.arc(0,0,p.gk?20:15,0,Math.PI*2);x.fill();x.shadowBlur=0;x.font='bold 20px Arial';x.textAlign='center';x.textBaseline='middle';x.fillStyle='#061327';x.fillText(String(p.number),0,1);x.restore();
   players.push({p,px,py});
  }
 const owner=m.ball.flight?null:m.players[m.lastTouch];
 const button=pass?drawPassTarget(x,m.keyMoment,unit):null;
 if(owner){
  x.save();x.beginPath();x.arc(owner.x,owner.y,16,0,Math.PI*2);
  x.strokeStyle="#15382e";x.lineWidth=5;x.stroke();
  x.strokeStyle="#fff";x.lineWidth=3;x.stroke();
  x.restore();
 }
 drawPlayerLabels(x,players,m,owner,pass,unit,button);

 if(m.ball.trail)m.ball.trail.forEach((pt,i)=>{const flame=m.activeSkill&&['sniper','power','clutch','poacher'].includes(m.activeSkill);x.beginPath();x.fillStyle=flame?'rgba(255,172,34,'+((i+1)/m.ball.trail.length*.45)+')':'rgba(80,245,255,'+((i+1)/m.ball.trail.length*.4)+')';x.arc(pt.x,pt.y,3+i/m.ball.trail.length*6,0,Math.PI*2);x.fill()});if(m.shot){x.strokeStyle='#ffec57';x.lineWidth=5;x.beginPath();x.moveTo(m.ball.x,m.ball.y);x.lineTo(m.shot.x,m.shot.y);x.stroke()}

 if(m.keyMoment){const k=m.keyMoment,remain=clamp((k.deadline-now)/(k.deadline-k.started),0,1);x.save();x.setLineDash([8,8]);x.strokeStyle='rgba(255,236,87,.9)';x.lineWidth=2;x.beginPath();x.moveTo(m.ball.x,m.ball.y);x.lineTo(915,GOAL_SECTORS[k.hoverDir??1]);x.stroke();x.setLineDash([]);GOAL_SECTORS.forEach((y,i)=>{const z=1+Math.sin(now*.012+i)*.16,hot=k.hoverDir===i;x.beginPath();x.fillStyle=hot?'rgba(255,255,120,.5)':'rgba(255,225,70,.2)';x.strokeStyle=hot?'#fff99a':'#ffe65c';x.lineWidth=hot?4:3;x.shadowColor='#ffe65c';x.shadowBlur=hot?25:14;x.ellipse(915,y,20*z,26*z,0,0,Math.PI*2);x.fill();x.stroke();x.beginPath();x.arc(915,y,5,0,Math.PI*2);x.fillStyle='#fff';x.fill()});x.restore();
  $("#aimHint span").textContent=(Math.max(0,k.deadline-now)/1000).toFixed(1)+" с";
  $("#aimHint i").style.transform="scaleX("+remain+")";
 }
 drawBall(x,m,unit);
 for(const p of m.particles||[]){x.globalAlpha=clamp(p.life/p.maxLife,0,1);x.fillStyle=p.color;x.shadowColor=p.color;x.shadowBlur=12;x.beginPath();x.arc(p.x,p.y,p.r,0,Math.PI*2);x.fill()}x.globalAlpha=1;x.shadowBlur=0;
 x.save();
 x.textAlign="center";x.textBaseline="middle";
 x.strokeStyle="#121217";x.lineWidth=5;x.lineJoin="round";
 for(const f of m.floatingTexts||[]){
  const r=f.bounds,cx=r.x+r.w/2,cy=r.y+r.h/2;
  x.font="900 "+f.size+"px system-ui,Arial";
  x.globalAlpha=clamp(f.life*3,0,1);
  x.fillStyle=f.color;
  x.strokeText(f.text,cx,cy,940);
  x.fillText(f.text,cx,cy,940);
 }
 x.restore();
}
}
function toggleMatchSpeed(){if(!match2dState)return;match2dState.speed=match2dState.speed===2?1:2;$('#speedToggle').textContent=match2dState.speed===2?'Скорость ×1':'Скорость ×2'}
function addMatchEvent(text){
 const list=$("#matchEvents"),m=match2dState;
 if(!list || !m)return;
 const log=m.eventLog??=[];
 log.unshift(String(text));
 if(log.length>4)log.pop();
 const row=document.createElement("div");
 row.textContent=log[0];
 list.prepend(row);
 while(list.childNodes.length>log.length)list.lastChild.remove();
}
function shortPlayerName(fullName){
 const parts=fullName.trim().split(/\s+/);
 const last=parts[parts.length-1];
 return parts.length>=2 && last.length<3?parts.join(" "):last;
}
function makePlayers(lineup=S.lineup,opponent=S.next){
 const team=[],xs=[80,205,205,205,360,360,440],ys=[270,115,270,425,190,350,270];
 lineup.forEach((id,i)=>{
  const c=DB[id];
  const stats=cardStats(c);
  team.push({id,team:0,x:xs[i],y:ys[i],baseX:xs[i],baseY:ys[i],tx:xs[i],ty:ys[i],
   name:shortPlayerName(c.n),number:i+1,
   ovr:lineupOvr(c),spd:stats[0],pass:stats[2],def:stats[3],shot:stats[1],gk:i===0,skills:lineupSkills(c)});
 });
 const oppnames=['Громов','Тигров','Ветров','Огнев','Стрелков','Молниев','Буревестник'];for(let i=0;i<7;i++){let x=960-xs[i],y=ys[i];team.push({team:1,x,y,baseX:x,baseY:y,tx:x,ty:y,name:oppnames[i],number:i+1,ovr:opponent.r,spd:opponent.r,pass:opponent.r,def:opponent.r,shot:opponent.r,gk:i===0,skills:[]})}return team}
function play(draft=null,challenge=null,gauntlet=null){
 if(gauntlet && (draft || challenge || gauntlet!==S.gauntlet || gauntlet.prize ||
    !validGauntletLineup(gauntlet.lineup,S.own,gauntlet.usedIds)))return;
 if(busy || (draft && (challenge || draft!==S.draft || draft.prize || draftPickIndex(draft)!==-1)))return;
 if(challenge){
  challenge=availableChallenge(challenge.id,challenge.day);
  if(!challenge)return;
 }
 const tournament=gauntlet||draft;
 if(tournament?.pendingModifierChoices)return;
 const lineup=tournament?.lineup||S.lineup,opponent=tournament?.opponent || challenge?.opponent || S.next;
 if(lineup.some(x=>x==null)){toast('Сначала выставь всех 7 игроков в составе!');return}
 const players=makePlayers(lineup,opponent);
 const skills=players.filter(p=>p.team===0).flatMap(p=>p.skills);
 const bonuses=teamBonuses(skillCounts(skills));
 const used=tournament?[]:validSelection();
 if(!tournament){
  const boosters={...S.boosters};
  for(const key of used)boosters[key]--;
  const next={...S,boosters};
  if(!save(next))return;
  S=next;
  selectedBoosters=[];
 }
 busy=true;
 finished=false;
 const ratingBoost={strike:2,speed:1,pass:1,motivation:5};
 const dMod=used.reduce((sum,key)=>sum+(ratingBoost[key]||0),bonuses.rating);
 const atkBonus=Math.min(35,bonuses.atk)/100;
 const defBonus=Math.min(45,bonuses.def+(used.includes("shield")?15:0))/100;
 const luckBonus=bonuses.luck+(used.includes("luck")?100:0);
 const diff=teamRate(lineup)+tournamentRating(tournament)-opponent.r+TACTICS[tactic].mod+dMod;
 const fixture=fixtureInfo(draft,challenge,gauntlet);
 const skipNote=gauntlet?"Пропуск завершит эстафету без XP и приза за финал.":
  draft?(draft.stage===CUP_ROUNDS.length-1?"Пропуск завершит драфт без XP и приза за финал.":"При пропуске победа выводит в следующий раунд. XP за матч не начисляются."):
  challenge?"Пропуск не засчитывает испытание":
  fixture.mode==="Дивизион" && S.div===7?"Пропуск не увеличивает серию и не даёт сундук. Поражение сбрасывает серию.":"";
 match2dState={log:[],matchStats:{},lastPasser:null,fixture,tactic,usedBoosters:used,skipNote,
 draft,challenge,gauntlet,lineup:lineup.slice(),
 cupStage:!tournament && !challenge && S.cup.active && S.cup.matchPending ? S.cup.stage : null,
 skipped:false,
 contractKey:selectedContract,contractDone:0,contractTarget:COACH_CONTRACTS[selectedContract].target,players,ball:{x:480,y:270,flight:null},a:0,b:0,sec:0,speed:1,shots:0,chanceCount:Math.random()<.5?3:4,nextAction:1.2,keyCount:0,lastTouch:6,diff,atkBonus,defBonus,boostPass:used.includes("pass"),speedBoost:used.includes("speed"),opponent:opponent.r,luckBonus,possessionPasses:0,shot:null,floatingTexts:[],particles:[],done:false};
 liveMatch(match2dState);
 sfx("whistle");
 bindMatchAim(match2dState.canvas);
 startMatchClock(match2dState);
}

function bindMatchAim(canvas){
 const m=match2dState;
 canvas.onpointermove=handleMatchHover;
 canvas.onpointerdown=event=>{
  if(!event.isPrimary || event.button!==0 || !m.keyMoment || m.pausedAt!=null)return;
  canvas.setPointerCapture(event.pointerId);
  m.pointerStart={id:event.pointerId, point:canvasPoint(event), moment:m.keyMoment};
 };
 canvas.onpointercancel=canvas.onlostpointercapture=()=>{m.pointerStart=null};
 canvas.onpointerup=event=>{
  const start=m.pointerStart;
  if(!start || start.id!==event.pointerId)return;
  m.pointerStart=null;
  if(canvas.hasPointerCapture(event.pointerId))canvas.releasePointerCapture(event.pointerId);
  if(!m.keyMoment || start.moment!==m.keyMoment)return;
  const end=canvasPoint(event);
  if(Math.hypot(end.x-start.point.x,end.y-start.point.y)>28){
   handleMatchSwipe(start.point,end);
  }else{
   const sector=aimSector(end);
   if(sector!==null)resolveKeyShot(sector);
  }
 };
}
function activePitch(m){
 if(m!==match2dState || m.done || m.pausedAt!=null)return false;
 if(tab!==m.screen || !m.canvas.isConnected){
  stopMatch2d();
  return false;
 }
 if(document.hidden){
  pauseMatch2d();
  return false;
 }
 return true;
}
// Game time advances only on the fixed tick. Several changes can share one paint.
function requestPitchFrame(m){
 if(m.frame!=null || m.pausedAt!=null || m.done)return;
 m.frame=requestAnimationFrame(()=>{
  m.frame=null;
  if(activePitch(m))drawPitch();
 });
}
function tickMatch(m){
 if(!activePitch(m))return;
 if(m.keyMoment && performance.now()>=m.keyMoment.deadline)resolveKeyShot(Math.floor(Math.random()*3),true);
 stepMatch();
 m.sec=Math.min(90,m.sec+.14*m.speed*(m.keyMoment?.slowMo ? .25 : 1));
 if(m.sec>=90)endMatch2d();
 else requestPitchFrame(m);
}
function startMatchClock(m){
 if(m.timer!=null || !activePitch(m))return;
 m.timer=setInterval(()=>tickMatch(m),40);
 requestPitchFrame(m);
}
function stopMatchClock(m){
 clearInterval(m.timer);
 if(m.frame!=null)cancelAnimationFrame(m.frame);
 m.timer=m.frame=null;
}
function pauseMatch2d(){
 const m=match2dState;
 if(!m || m.done || m.pausedAt!=null)return;
 m.pausedAt=performance.now();
 m.pointerStart=null;
 stopMatchClock(m);
}
function resumeMatch2d(){
 const m=match2dState;
 if(!m || m.done || m.pausedAt==null || document.hidden)return;
 const now=performance.now(),elapsed=now-m.pausedAt;
 m.pausedAt=null;
 // Preserve the player's remaining aim time and any pass in flight.
 if(m.keyMoment){
  m.keyMoment.started+=elapsed;
  m.keyMoment.deadline+=elapsed;
 }
 if(m.goalEffect)m.goalEffect.started+=elapsed;
 m.visualTime=now;
 startMatchClock(m);
}
document.addEventListener("visibilitychange",()=>document.hidden?pauseMatch2d():resumeMatch2d());
window.addEventListener("pagehide",event=>event.persisted===false?stopMatch2d():pauseMatch2d());
window.addEventListener("pageshow",resumeMatch2d);

function passTo(m,carrier,receiver,keyPass=false){
 const dir=carrier.team?-1:1;
 receiver.tx=clamp(receiver.x+dir*15,60,900);
 receiver.ty=clamp(receiver.y+(receiver.y<270?-6:6),55,485);
 const distance=Math.hypot(receiver.tx-m.ball.x,receiver.ty-m.ball.y);
 m.ball.flight={kind:'pass',keyPass,receiver:m.players.indexOf(receiver),sx:m.ball.x,sy:m.ball.y,
  ex:receiver.tx,ey:receiver.ty,t:0,duration:clamp(distance/(420+carrier.pass*2),.28,.82),arc:16};
 addMatchEvent(Math.floor(m.sec)+'′ — '+carrier.name+' пасует '+receiver.name);
 sfx('kick');
}

function passingOption(m,carrier,candidates){
 const opponents=m.players.filter(p=>p.team!==carrier.team);
 const dir=carrier.team?-1:1;
 let best=null,bestScore=-Infinity;
 for(const p of candidates){
  const space=Math.min(...opponents.map(q=>Math.hypot(q.x-p.x,q.y-p.y)));
  const score=Math.min(140,space)+dir*(p.x-carrier.x)*.32-Math.abs(p.y-carrier.y)*.12;
  if(score>bestScore){best=p;bestScore=score}
 }
 return best;
}

function laneDistance(p,a,b){
 const dx=b.x-a.x,dy=b.y-a.y;
 const t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
 return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
}
function keyReceiver(m,carrier){
 const defenders=m.players.filter(p=>p.team===1&&!p.gk);
 let best=null,score=-Infinity;
 for(const p of m.players){
  if(p.team!==0||p.gk||p===carrier)continue;
  const goal=Math.hypot(915-p.x,270-p.y);
  const range=Math.hypot(p.x-m.ball.x,p.y-m.ball.y);
  if(p.x<555||goal>380||range<55||range>360)continue;
  const space=Math.min(...defenders.map(d=>Math.hypot(p.x-d.x,p.y-d.y)));
  if(space<48||defenders.some(d=>laneDistance(d,m.ball,p)<25))continue;
  const value=Math.min(space,140)-goal*.55-range*.15;
  if(value>score){best=p;score=value}
 }
 return best;
}
function drawPassTarget(x,k,unit){
 const p=k.receiver,button=k.button;
 const w=button.offsetWidth*unit,h=button.offsetHeight*unit;
 const edge=Math.min(600,p.x-52);
 const cy=clamp(p.y,h/2+6,540-h/2-6);
 button.style.right=(100-edge/9.6)+'%';
 button.style.top=cy/5.4+'%';
 x.save();
 x.strokeStyle='#ffdb75';x.lineWidth=5;
 x.setLineDash([10,8]);x.beginPath();x.moveTo(edge,cy);x.lineTo(p.x-31,p.y);x.stroke();
 x.beginPath();x.arc(p.x,p.y,31,0,Math.PI*2);x.stroke();
 x.restore();
 return {x:edge-w,y:cy-h/2,w,h};
}
function matchLine(m,id){
 m.matchStats??={};
 return m.matchStats[id]??={g:0,a:0,t:0,s:0,keyG:0};
}
function logPlay(m,kind,player,assist=null,key=false){
 const min=Math.floor(m.sec);
 const playerId=player?.id??null,name=player?.name||"Игрок";
 (m.log??=[]).push({min,kind,playerId,name,assistId:assist?.id??null,assistName:assist?.name??null,key:!!key});
 if(playerId!=null){
  const line=matchLine(m,playerId);
  if(kind==="goal"){
   line.g++;
   if(key)line.keyG++;
   if(assist)matchLine(m,assist.id).a++;
  }else if(kind==="save")line.s++;
  else if(kind==="tackle")line.t++;
 }
 if(!m.skipped && kind!=="tackle"){
  const event=kind==="goal"?"ГОЛ! "+name+(assist?" (пас: "+assist.name+")":""):
   kind==="oppGoal"?"Гол соперника ("+name+")":"Сейв! "+name;
  addMatchEvent(min+"′ — "+event);
 }
}
function recordShot(m,shot){
 m.lastPasser=null;
 if(shot.goal){
  const our=shot.team===0;
  if(our)m.a++;else m.b++;
  logPlay(m,our?"goal":"oppGoal",shot.shooter||m.players[m.lastTouch],our?shot.assist:null,shot.keyMoment);
 }else if(shot.team===1)logPlay(m,"save",shot.goalie||m.players[0],null,shot.keyMoment);
}
function matchMvp(m){
 let best=null;
 for(const p of m.players||[]){
  if(p.team!==0)continue;
  const line=matchLine(m,p.id),clean=p.gk && m.b===0;
  const score=line.g*3+(line.a+line.t+line.s)*2+line.keyG+(clean?2:0);
  if(!best || score>best.score || (score===best.score &&
    (p.ovr>best.ovr || (p.ovr===best.ovr && p.number<best.number)))){
   best={id:p.id,name:p.name,ovr:p.ovr,number:p.number,score,clean,...line};
  }
 }
 return best;
}
function restartAfterShot(m,shot){
 recordShot(m,shot);
 m.possessionPasses=0;
 m.activeSkill=null;
 m.shot=null;
 if(shot.goal){
  if(shot.team===0){
   advanceContract(m,'goals');
   if(shot.keyMoment && m.players[m.lastTouch].team===0)advanceContract(m,'key');
  }
  triggerGoalEffect(shot.team);
  sfx('goal');
  m.lastTouch=shot.team===0?13:6;
  m.ball.x=480;
  m.ball.y=270;
  m.restart='kickoff';
  m.nextAction=m.sec+3.5;
 }else{
  const keeper=shot.goalie;
  m.lastTouch=m.players.indexOf(keeper);
  m.ball.x=keeper.x;
  m.ball.y=keeper.y;
  if(shot.team===0)addMatchEvent(Math.floor(m.sec)+'′ — вратарь соперника спасает!');
  addFloatingText('СУПЕРСЕЙВ!',keeper.x,keeper.y-68,'#72f5ff',26);
  sfx('miss');
  m.restart='save';
  m.nextAction=m.sec+1.6;
 }
}

function takePossession(m,tackler){
 m.lastPasser=null;
 if(tackler.team===0)logPlay(m,"tackle",tackler);
 m.nextAction=m.sec+1.3;
 m.lastTouch=m.players.indexOf(tackler);
 if(tackler.team===0)advanceContract(m,'tackles');
 m.possessionPasses=0;
 addMatchEvent(tackler.name+' перехватывает мяч');
 addFloatingText('ПЕРЕХВАТ!',tackler.x,tackler.y-68,'#75f6ff',25);
 sfx('miss');
}
function shootFromPass(m,receiver){
 const keeper=m.players[7];
 const dive=aimSector(keeper);
 const direction=keeper.y<270?2:0;
 shootNow(true,receiver,direction,dive);
}
const MARK_DISTANCE=31;
function separatePlayers(players){
 const field=players.filter(p=>!p.gk);
 for(let pass=0;pass<3;pass++){
  let moved=false;
  for(let i=0;i<field.length;i++)for(let j=i+1;j<field.length;j++){
   const a=field[i],b=field[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
   if(d>=30)continue;
   const shift=(30-d)/2,sx=d?dx/d*shift:shift,sy=d?dy/d*shift:0;
   a.x=clamp(a.x-sx,40,920);a.y=clamp(a.y-sy,45,495);
   b.x=clamp(b.x+sx,40,920);b.y=clamp(b.y+sy,45,495);
   moved=true;
  }
  if(!moved)break;
 }
}
function stepMatch(){
 const m=match2dState;if(!m||m.done)return;
 const dt=.04*m.speed*(m.keyMoment&&m.keyMoment.slowMo?0.25:1),ballX=m.ball.x,ballY=m.ball.y,carrier=m.players[m.lastTouch];
 for(const p of m.players){
  const dir=p.team?-1:1,teamHasBall=!!carrier&&p.team===carrier.team;
  const ballProgress=(ballX-480)*.34;
  const tactical=m.tactic==='attack'?dir*58:m.tactic==='defense'?-dir*38:0;
  let tx=p.baseX+ballProgress+tactical,ty=p.baseY+(ballY-270)*(p.gk?.035:.14);
  if(p.gk){tx=p.team?900:60;ty=clamp(ballY,185,355)}
  else if(carrier&&p===carrier){
   const defenders=m.players.filter(q=>q.team!==p.team&&!q.gk).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));
   const near=defenders[0],goalSide=p.team?60:900;
   const run=clamp(Math.abs(goalSide-p.x)*.62,0,190);
   tx=p.team?clamp(p.x-run,130,220):clamp(p.x+run,740,830);
   if(near){const danger=Math.max(0,1-Math.hypot(near.x-p.x,near.y-p.y)/145);const preferred=p.y<=near.y?-1:1;ty+=preferred*clamp(48* danger,0,48)}
   ty=clamp(ty,65,475);
  }else if(carrier&&p.team!==carrier.team){
   const defenders=m.players.filter(q=>q.team===p.team&&!q.gk).sort((a,b)=>Math.hypot(a.x-ballX,a.y-ballY)-Math.hypot(b.x-ballX,b.y-ballY));
   if(defenders[0]===p){
    tx=m.ball.flight?ballX:carrier.x-dir*MARK_DISTANCE;
    ty=m.ball.flight?ballY:carrier.y;
   }
  }else if(teamHasBall&&!p.gk){
   const teammates=m.players.filter(q=>q.team===p.team&&!q.gk&&q!==carrier);
   const support=teammates.sort((a,b)=>Math.abs(a.baseY-carrier.baseY)-Math.abs(b.baseY-carrier.baseY)).slice(0,3).includes(p);
   if(support){tx=clamp(carrier.x+dir*(105+(p.baseX%55)),70,890);ty=clamp(p.baseY+(p.baseY<carrier.y?-65:65),60,480)}
  }
  if(m.restart==='kickoff'){
   tx=p===carrier?480:p.baseX;
   ty=p===carrier?270:p.baseY;
  }else if(m.ball.flight?.kind==='pass' && p===m.players[m.ball.flight.receiver]){
   tx=m.ball.flight.ex;
   ty=m.ball.flight.ey;
  }
  p.tx=clamp(tx,40,920);p.ty=clamp(ty,45,495);
  const dx=p.tx-p.x,dy=p.ty-p.y,dist=Math.hypot(dx,dy),baseSpeed=.5+(p.spd+(m.speedBoost?12:0))/110;
  const step=m.restart==="kickoff"?dist*Math.min(1,dt*5):Math.min(dist,baseSpeed*dt*38*Math.min(1,.45+dist/28));
  if(dist>0){p.x+=dx/dist*step;p.y+=dy/dist*step}p.bob=Math.sin(m.sec*.12+p.baseY)*1.6;
 }
 separatePlayers(m.players);
 if(m.ball.flight){const f=m.ball.flight;f.t=Math.min(1,f.t+dt/f.duration);const ease=f.t*f.t*(3-2*f.t);m.ball.x=f.sx+(f.ex-f.sx)*ease;m.ball.y=f.sy+(f.ey-f.sy)*ease-Math.sin(f.t*Math.PI)*f.arc;m.ball.trail=m.ball.trail||[];m.ball.trail.push({x:m.ball.x,y:m.ball.y});if(m.ball.trail.length>12)m.ball.trail.shift();
  if(f.keyPass){
   // A marker behind the passer cannot cut out a ball moving away from them.
   const defender=m.players.find(p=>p.team===1 && !p.gk &&
    (p.x-f.sx)*(f.ex-f.sx)+(p.y-f.sy)*(f.ey-f.sy)>0 &&
    laneDistance(p,{x:ballX,y:ballY},m.ball)<=21);
   if(defender || carrier.team!==0){
    m.ball.flight=null;
    m.ball.trail=[];
    takePossession(m,defender||carrier);
    return;
   }
  }
  if(f.t>=1){m.ball.x=f.ex;m.ball.y=f.ey;m.ball.trail=[];if(f.kind==='pass'){
   const receiver=m.players[f.receiver];
   f.wait=(f.wait||0)+dt;
   if(Math.hypot(receiver.x-f.ex,receiver.y-f.ey)<=24 || f.wait>=.4){
    m.lastPasser=receiver.team===0 && carrier.team===0 && carrier.id!==receiver.id?
     {id:carrier.id,name:carrier.name}:null;
    m.ball.flight=null;
    m.lastTouch=f.receiver;
    m.possessionPasses++;
    m.nextAction=m.sec+1.4;
    addMatchEvent(Math.floor(m.sec)+'′ — пас принят');
    if(receiver.team===0)advanceContract(m,'passes');
    sfx('receive');
    if(f.keyPass)shootFromPass(m,receiver);
   }
  }else{
   m.ball.flight=null;
   restartAfterShot(m,f);
  }
 }}
 else if(m.restart){
  if(m.restart==='save'){m.ball.x=carrier.x;m.ball.y=carrier.y}
  if(m.sec>=m.nextAction){
   const candidates=m.players.filter(p=>p.team===carrier.team && !p.gk && p!==carrier && p!==m.players[carrier.team?13:6]);
   m.restart=null;
   passTo(m,carrier,passingOption(m,carrier,candidates));
  }
 }
 else if(carrier){
  const tackler=m.players.filter(p=>p.team!==carrier.team&&!p.gk).sort((a,b)=>Math.hypot(a.x-carrier.x,a.y-carrier.y)-Math.hypot(b.x-carrier.x,b.y-carrier.y))[0];
  const distance=tackler?Math.hypot(tackler.x-carrier.x,tackler.y-carrier.y):Infinity;
  // Dribble to the side when tightly marked so the ball leaves both numbers visible.
  const dir=carrier.team?-1:1;
  const pressure=clamp((64-distance)/30,0,1);
  const lead=dir*(22-10*pressure),side=(carrier.baseY>270?-1:1)*26*pressure;
  m.ball.x+=(carrier.x+lead-m.ball.x)*Math.min(1,dt*9);
  m.ball.y+=(carrier.y+side-m.ball.y)*Math.min(1,dt*9);
  if(!m.keyMoment && distance<=MARK_DISTANCE+1 && Math.random()<(.012+tackler.def/20000)*m.speed)takePossession(m,tackler);
 }
 if(!m.restart && !m.ball.flight && !m.keyMoment && m.sec>=m.nextAction){
  m.nextAction=m.sec+2.6;
  matchAction();
 }
}
function matchAction(){
 const m=match2dState;if(!m||m.done||m.keyMoment||m.ball.flight)return;
 const carrier=m.players[m.lastTouch];
 if(!carrier || carrier.gk)return;
 const our=carrier.team===0,dir=our?1:-1,goalZone=our?carrier.x>660:carrier.x<300;
 const skill=carrier.skills?.find(s=>['sniper','maestro','power','clutch','engine','poacher','tackle','rock'].includes(s));
 if(skill&&m.activeSkill!==skill){m.activeSkill=skill;addMatchEvent(carrier.name+' активирует '+(SKILLS[skill]?.n||skill));const label=SKILLS[skill].n.toUpperCase();addFloatingText(label,carrier.x,carrier.y-68,'#ffe65c',22,carrier);sfx('kick')}
 if(goalZone){if(our&&m.keyCount<2&&Math.random()<.42){showKeyMoment(carrier);return}shootNow(our,carrier);return}
 const passes=m.possessionPasses||0;
 if(passes<2){
  const candidates=m.players.filter(p=>p.team===carrier.team&&!p.gk&&p!==carrier&&dir*(p.x-carrier.x)>24);
  const receiver=passingOption(m,carrier,candidates);
  const passChance=clamp(.46+(carrier.pass||50)/300+(m.boostPass?.05:0),.52,.84);
  if(receiver&&Math.random()<passChance){
   passTo(m,carrier,receiver);
  }
 }
}
function showKeyMoment(p){
 const m=match2dState;
 if(!m || m.done || m.keyMoment || m.ball.flight)return;
 if(m.keyCount>=2)return shootNow(true,p);
 m.keyCount++;
 const now=performance.now();
 const moment={p,started:now,deadline:now+3500,slowMo:true,hoverDir:null,gkDive:Math.floor(Math.random()*3)};
 m.keyMoment=moment;
 moment.receiver=keyReceiver(m,p);
 if(moment.receiver){
  const button=document.createElement('button');
  moment.button=button;
  button.type='button';
  button.className='key-pass';
  button.setAttribute('aria-label','Пас → '+moment.receiver.name);
  button.innerHTML='Пас '+Album.icon('next')+' ';
  button.append(moment.receiver.name);
  button.onclick=()=>{
   if(match2dState===m && m.keyMoment===moment)resolveKeyChoice('pass');
  };
  $('.match-stage').appendChild(button);
 }
 const hint=$("#aimHint");
 hint.hidden=false;
 hint.firstElementChild.textContent=moment.receiver?"Бей или пасуй":"Выбери угол ворот";
 requestPitchFrame(m);
}
function closeAim(m){
 if($("#aimHint"))$("#aimHint").hidden=true;
 m.keyMoment?.button?.remove();
 m.keyMoment=null;
 m.pointerStart=null;
}
function resolveKeyShot(direction,automatic=false){
 resolveKeyChoice('shot',direction,automatic);
}
function resolveKeyChoice(action,direction,automatic=false){
 const m=match2dState, moment=m?.keyMoment;
 if(!moment || m.done || m.pausedAt!=null)return;
 if(!automatic && performance.now()>=moment.deadline){automatic=true;direction=Math.floor(Math.random()*3)}
 if(action==='pass'&&!automatic&&!moment.receiver)return;
 closeAim(m);
 if(action==='pass'&&!automatic){
  passTo(m,moment.p,moment.receiver,true);
 }else{
  if(automatic)addMatchEvent('Время вышло — автоудар');
  shootNow(true,moment.p,direction,moment.gkDive);
 }
 requestPitchFrame(m);
}
function canvasPoint(e){const c=$('#matchCanvas'),r=c.getBoundingClientRect();return{x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height}}
function aimSector(point){
 if(point.x<640 || point.x>960 || point.y<0 || point.y>540)return null;
 // Boundaries halfway between target centres keep every visible target in its own sector.
 if(point.y<(GOAL_SECTORS[0]+GOAL_SECTORS[1])/2)return 0;
 if(point.y<(GOAL_SECTORS[1]+GOAL_SECTORS[2])/2)return 1;
 return 2;
}
function handleMatchSwipe(a,b){const m=match2dState;if(!m?.keyMoment||Math.hypot(a.x-m.ball.x,a.y-m.ball.y)>88||b.x-a.x<28)return;const dy=b.y-a.y;resolveKeyShot(dy<-24?0:dy>24?2:1)}
function handleMatchHover(event){
 const moment=match2dState?.keyMoment;
 if(moment)moment.hoverDir=aimSector(canvasPoint(event));
}
function keyShot(direction){resolveKeyShot(direction)}
function shotChance(m,our,direction,dive){
 const plan=TACTICS[m.tactic];
 const base=our?.5+m.diff*.02+plan.atk:.5-m.diff*.02+plan.opp;
 const bonus=our?m.atkBonus:-m.defBonus;
 const diveBonus=[-.25,.15,.35][Math.abs(direction-dive)];
 const chance=clamp(base+bonus+diveBonus,our?.12:.15,our?.95:.8);
 const run=m.draft||m.gauntlet;
 if(our && hasModifier(run,"atk_boost"))return Math.min(1,chance*1.1);
 if(!our && hasModifier(run,"def_boost"))return chance*.85;
 return chance;
}
function shootNow(our,p,direction=1,gkDive){
 const m=match2dState;
 if(!m||m.ball.flight)return;
 m.shots++;
 m.lastTouch=m.players.indexOf(p);
 m.activeSkill=p.skills?.find(s=>['sniper','power','clutch','poacher'].includes(s))||null;
 const gx=our?915:45,gy=GOAL_SECTORS[direction]??270;
 const goalie=m.players[our?7:0],dive=gkDive??Math.floor(Math.random()*3);
 goalie.jumpFromY=goalie.y;
 goalie.jumpToY=GOAL_SECTORS[dive];
 goalie.jumpStart=m.sec;
 goalie.jumpUntil=m.sec+1;
 const goal=Math.random()<shotChance(m,our,direction,dive);
 goalie.ty=clamp(goalie.jumpToY,185,355);goalie.jumpDir=dive;
 m.ball.flight={kind:'shot',shooter:p,assist:our && m.lastPasser && m.lastPasser.id!==p.id?m.lastPasser:null,
  sx:m.ball.x,sy:m.ball.y,ex:gx,ey:gy,t:0,duration:.58,arc:50,
  goal,keyMoment:gkDive!==undefined,team:our?0:1,goalie};
 m.shot={x:gx,y:gy};
 if(!m.skipped)sfx('kick');
}
function clearMatch2dTimers(m){
 stopMatchClock(m);
 m.pausedAt=null;
 closeAim(m);
 if(m.ball.flight?.keyPass)m.ball.flight=null;
}
function stopMatch2d(){
 selectedBoosters=[];
 if(match2dState)clearMatch2dTimers(match2dState);
 match2dState=null;
 clearMatchTimers();
 cancelPenaltyShootout?.();
 busy=false;
}
function endMatch2d(){
 const m=match2dState;
 if(!m||m.done)return;
 m.done=true;
 clearMatch2dTimers(m);
 addMatchEvent('90′ — Финальный свисток!');
 sfx('whistle');
 updateBoard(m);
 if(m.a!==m.b){
  finish(m.a,m.b,m.luckBonus);
  return;
 }
 penaltyShootout().then(result=>{
  if(!result||match2dState!==m)return;
  finish(m.a,m.b,m.luckBonus,result);
 });
}
function skipMatch(){
 const m=match2dState;
 if(!m || m.done || m.pausedAt!=null)return;
 m.skipped=true;
 const flight=m.ball.flight;
 if(flight?.kind==="shot")recordShot(m,flight);
 else if(flight?.kind==="pass" && !flight.keyPass)m.lastTouch=flight.receiver;
 m.ball.flight=null;
 m.lastPasser=null;
 const plan=TACTICS[m.tactic];
 while(m.shots<m.chanceCount){
  m.sec+=(90-m.sec)/(m.chanceCount-m.shots+1);
  const our=Math.random()<clamp(.5+m.diff*.02+(plan.atk-plan.opp)*.5,.25,.75);
  const attackers=our?m.players.slice(1,7):m.players.slice(8,14);
  const player=pick1(attackers);
  if(!player)break;
  shootNow(our,player);
  if(m.ball.flight)recordShot(m,m.ball.flight);
  m.ball.flight=null;
 }
 m.sec=90;
 endMatch2d();
}
