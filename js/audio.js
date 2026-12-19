const SOUND_KEY="fut_mini_sound_v1";
let soundOn=false,audioCtx=null,audioBus=null,crowdNoise=null;
function savedSound(){
 try{return localStorage.getItem(SOUND_KEY)==="1"}catch{return soundOn}
}
soundOn=savedSound();
function renderSound(){
 const button=$("#soundToggle");
 button.setAttribute("aria-pressed",String(soundOn));
 button.title=soundOn?"Звук вкл — нажми, чтобы выключить":"Звук выкл — нажми для эффектов";
 button.setAttribute("aria-label",button.title);
 button.innerHTML=Album.icon(soundOn?"sound":"silent");
}
function setSound(enabled){
 soundOn=enabled;
 try{localStorage.setItem(SOUND_KEY,soundOn?"1":"0")}catch{}
 renderSound();
 if(!soundOn && audioBus){
  try{audioBus.gain.setTargetAtTime(0,audioCtx.currentTime,.008)}catch{}
 }
}
function toggleSound(){
 setSound(!soundOn);
 if(soundOn)sfx("click");
}
function audioUnlock(){
 if(!soundOn)return;
 try{
  const Context=window.AudioContext||window.webkitAudioContext;
  if(!Context)return;
  if(!audioCtx || audioCtx.state==="closed"){
   audioCtx=new Context();
   audioBus=null;
   crowdNoise=null;
  }
  if(!audioBus){
   audioBus=audioCtx.createGain();
   audioBus.connect(audioCtx.destination);
  }
  if(audioCtx.state==="suspended" || audioCtx.state==="interrupted"){
   audioCtx.resume().catch(()=>{});
  }
  return audioCtx;
 }catch{return null}
}
function voice(source,start,length,volume,attack=.006){
 const gain=audioCtx.createGain();
 gain.gain.setValueAtTime(.0001,start);
 gain.gain.exponentialRampToValueAtTime(volume,start+attack);
 gain.gain.exponentialRampToValueAtTime(.0001,start+length);
 source.connect(gain);
 gain.connect(audioBus);
 return gain;
}
function tone(hz,start,length,volume,endHz=hz,type="sine"){
 const osc=audioCtx.createOscillator();
 osc.type=type;
 osc.frequency.setValueAtTime(hz,start);
 if(hz!==endHz)osc.frequency.exponentialRampToValueAtTime(endHz,start+length*.75);
 voice(osc,start,length,volume);
 osc.start(start);
 osc.stop(start+length);
 return osc;
}
function noise(start,length,volume,frequency,attack=.004){
 if(!crowdNoise){
  crowdNoise=audioCtx.createBuffer(1,audioCtx.sampleRate,audioCtx.sampleRate);
  const samples=crowdNoise.getChannelData(0);
  // Keep sound generation independent of pack and match randomness.
  let seed=87;
  for(let i=0;i<samples.length;i++){
   seed=(seed*16807)%2147483647;
   samples[i]=seed/1073741824-1;
  }
 }
 const source=audioCtx.createBufferSource(),filter=audioCtx.createBiquadFilter();
 source.buffer=crowdNoise;
 filter.type="bandpass";
 filter.frequency.value=frequency;
 filter.Q.value=.75;
 source.connect(filter);
 voice(filter,start,length,volume,attack);
 source.start(start);
 source.stop(start+length);
}
function notes(frequencies,start,step,length,volume){
 frequencies.forEach((hz,i)=>{
  const at=start+i*step;
  tone(hz,at,length,volume,hz,"triangle");
  tone(hz*2.002,at,length*.6,volume*.22);
 });
}
function sfx(key){
 const ctx=audioUnlock();
 if(!ctx)return;
 try{
  const now=ctx.currentTime;
  audioBus.gain.setTargetAtTime(.8,now,.008);
  switch(key){
   case "click":
    tone(620,now,.06,.045,290);
    tone(1150,now,.035,.012,700);
    break;
   case "whistle":{
    const trill=ctx.createOscillator(),depth=ctx.createGain();
    trill.frequency.value=27;
    depth.gain.value=65;
    trill.connect(depth);
    for(const hz of [1880,1910])depth.connect(tone(hz,now,.34,.042,hz*1.04).frequency);
    trill.start(now);
    trill.stop(now+.34);
    break;
   }
   case "kick":
    tone(180,now,.17,.22,46);
    noise(now,.075,.15,860);
    break;
   case "receive":
    tone(235,now,.095,.085,93);
    noise(now,.055,.05,480);
    break;
   case "goal":
    notes([392,494,587,784],now,.026,.72,.066);
    noise(now,.88,.24,1000,.11);
    break;
   case "miss":
    tone(440,now,.29,.085,155,"triangle");
    tone(220,now,.25,.04,78);
    break;
   case "win":notes([392,523,659,784],now,.115,.48,.085);break;
   case "pack":notes([262,392,523,659,988,1319],now,.072,.63,.054);break;
   case "flip":
    noise(now,.09,.08,2300);
    tone(440,now,.075,.045,680);
    break;
   case "flipEpic":notes([554,659,831],now,.045,.58,.075);break;
   case "flipIcon":
    notes([330,494,659,988],now,.09,.69,.077);
    notes([659,831,988],now+.36,.015,.6,.045);
    break;
   case "levelUp":notes([659,831,988,1319],now,.064,.34,.06);break;
  }
 }catch{
  // A blocked or partially supported audio device must never interrupt play.
 }
}
document.addEventListener("pointerdown",audioUnlock);
document.addEventListener("keydown",audioUnlock);
document.addEventListener("click",event=>{
 if(!event.target.closest("#soundToggle") && event.target.closest("button,.btn"))sfx("click");
});
