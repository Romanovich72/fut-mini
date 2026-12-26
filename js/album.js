// Original club artwork. Draw once at print resolution, then reuse on every screen.
// No calls to the match or pack random generator.
const Album=(()=>{
 const paper="#fff8e9",ink="#15161a",red="#dc302e";
 const cache=new Map();
 function paint(w,h,scale,draw){
  const c=document.createElement("canvas");
  c.width=w*scale;c.height=h*scale;
  const x=c.getContext("2d");x.scale(scale,scale);draw(x);
  return c;
 }
 function fill(x,d,color){x.fillStyle=color;x.fill(new Path2D(d))}
 function stroke(x,d,color,width=1){
  x.strokeStyle=color;x.lineWidth=width;x.stroke(new Path2D(d));
 }
 function gradient(x,x1,y1,x2,y2,colors){
  const g=x.createLinearGradient(x1,y1,x2,y2);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
 }
 function disk(x,a,b,r,color){
  x.fillStyle=color;x.beginPath();x.arc(a,b,r,0,Math.PI*2);x.fill();
 }
 function badge(x){
  fill(x,"M50 1L96 13V50Q95 84 50 108Q5 84 4 50V13Z",paper);
  fill(x,"M50 6L91 17V50Q90 81 50 102Q10 81 9 50V17Z",red);
  fill(x,"M11 45L34 35L22 15L56 28L69 31L74 40L93 47L91 56L83 62L64 63L47 97L30 85L38 64L18 73L27 55L10 58Z",ink);
  fill(x,"M16 45L42 34L31 23L58 34L67 35L71 43L89 49L84 54L62 53L77 58L60 59L38 84L48 56L26 66L39 49L16 53L50 40L44 39Z",paper);
  fill(x,"M49 38L65 41L68 46L60 44Z M79 47L89 49L84 54L80 53Z M43 37L24 25L29 37L12 41Z",ink);
  fill(x,"M58 41L64 42L64 44Z","#ffbd48");
 }
 // A single, local SVG sprite. All controls reference the same 24-unit artwork.
 const speaker="M3 9h4l5-4v14l-5-4H3Z";
 const glyphs={
  chip:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Z M18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0Z M12 2v4 M12 18v4 M2 12h4 M18 12h4 M5 5l3 3 M16 16l3 3 M5 19l3-3 M16 8l3-3",
  goal:"M3 19V5h18v14 M3 12h18 M9 5v14 M15 5v14 M3 19h18",
  crown:"M3 6l5 5 4-8 4 8 5-5-2 11H5Z M6 21h12",
  museum:"M2 9l10-6 10 6H2Z M5 12v6 M12 12v6 M19 12v6 M3 21h18",
  calendar:"M4 5h16v16H4Z M8 3v4 M16 3v4 M4 10h16 M9 15l2 2 4-4",
  gem:"M3 9l4-5h10l4 5-9 12Z M3 9h18 M9 9l3 12 3-12-3-5Z",
  level:"M3 20h18 M5 14l7-7 7 7 M5 9l7-7 7 7",
  shop:"M4 8h16l1 11q0 2-2 2H5q-2 0-2-2Z M8 10V7a4 4 0 0 1 8 0v3 M9 15h6",
  squad:"M8 3l4 4 4-4 3 1 3 6-4 2-1-2v11H7V10l-1 2-4-2 3-6Z M7 17h10",
  match:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Z M12 7l5 3.6-2 5.4H9l-2-5.4Z M12 2v5 M7 10.6 2.5 9 M17 10.6 21.5 9 M9 16l-3 4 M15 16l3 4",
  cup:"M6 3h12v5c0 4-2.5 7-6 7s-6-3-6-7Z M6 5H2q0 7 6 7 M18 5h4q0 7-6 7 M12 15v4 M8 21h8 M10 19h4",
  train:"M7 17 17 7 M2 14l8 8 M4 11l9 9 M11 4l9 9 M14 2l8 8 M3 21l3-3 M18 6l3-3",
  coll:"M10 3h9q2 0 2 2v10q0 2-2 2h-9q-2 0-2-2V5q0-2 2-2Z M4 7l-2 12 12 3 M12 8h5 M12 12h3",
  ach:"M5 3h5l5 7 M19 3h-5l-5 7 M18 15a6 6 0 1 1-12 0 6 6 0 1 1 12 0Z M10 15l1.5 1.5L14 14",
  sound:speaker+" M16 9q3 3 0 6 M19 6q6 6 0 12",
  silent:speaker+" M16 9l6 6 M22 9l-6 6",
  coin:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Z M12 6.5 16.5 12 12 17.5 7.5 12Z",
  gift:"M2 8h20v4H2Z M4 12v9h16v-9 M12 21V8C1 8 5-2 10 4l2 4c11 0 7-10 2-4l-2 4",
  check:"M4 12l5 5L20 6",
  lock:"M5 10h14v11H5Z M8 10V7a4 4 0 1 1 8 0v3 M12 14v3",
  plus:"M12 4v16 M4 12h16",
  target:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z M12 11.9v.2",
  poacher:"M3 5l9 5 9-5-3 8-4 2-2 5-2-5-4-2Z M8 10l2 1 M16 10l-2 1",
  power:"M9 10V6l3-3 3 2-2 3v4c4-3 8-1 8 3 0 4-5 6-10 5l-7-2v-5l5-3Z",
  maestro:"M9 17V6l11-3v11 M9 9l11-3 M9 17a3 2 0 1 1-6 0 3 2 0 1 1 6 0Z M20 14a3 2 0 1 1-6 0 3 2 0 1 1 6 0Z",
  wall:"M3 5h18v14H3Z M3 12h18 M9 5v7 M15 12v7",
  engine:"M9 3h7v3l3 2h2v8h-3l-2 3H8l-3-4H3V9h4l2-3Z M12 10l-2 3h4l-2 3",
  rock:"M3 15l4-8 7-3 6 6 1 7-5 3H7Z M7 7l4 4 6 1 3-2 M11 11l-2 5 7 4",
  safe:"M8 13V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v5a7 7 0 0 1-7 7h-1c-3 0-5-2-6-4l-2-4c-1-2 1-3 2-2Z",
  bolt:"M14 2 4 14h7l-1 8 10-12h-7Z",
  clover:"M12 12C3 10 5 3 9 4c2 0 3 2 3 4 0-2 1-4 3-4 4-1 6 6-3 8 9-1 10 6 6 7-3 1-5-3-6-7-1 4-3 8-6 7-4-1-3-8 6-7Z M12 15v6",
  flame:"M12 2c1 5 8 8 8 13a8 7 0 0 1-16 0c0-3 2-5 4-7 0 3 1 4 2 4 2-2 3-6 2-10Z M12 14c-2 2-3 3-3 4a3 3 0 0 0 6 0c0-1-1-2-3-4Z",
  shield:"M12 3 4 6v5c0 5 3 8 8 10 5-2 8-5 8-10V6Z M8 12l3 3 5-6",
  speed:"M7 6h11 M3 12h18 M7 18h11",
  chevron:"M9 5l7 7-7 7",
  next:"M4 12h16 M13 5l7 7-7 7"
 };
 const turns={back:180,up:-90,down:90};
 const symbols=Object.entries(glyphs).map(([name,d])=>
  `<symbol id="club-${name}" viewBox="0 0 24 24"><path d="${d}"/></symbol>`
 ).join("");
 document.body.insertAdjacentHTML("afterbegin",
  `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">${symbols}</svg>`);
 function icon(name){
  const turn=turns[name];
  const ref=turn?"next":name;
  return `<svg class="glyph glyph-${name}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#club-${ref}"${turn?` transform="rotate(${turn} 12 12)"`:""}/></svg>`;
 }
 // Shared cut, with club colours and distinct trim.
 const kits={
  spartak:["#9a0019","#ff4043",paper,paper],
  barca:["#081960","#2448ae","#a50044","#ffca53"],
  real:["#c1bfd0","#fff","#d0a444","#443184"],
  bayern:["#a0001e","#fa1736","#ff6476",paper],
  liverpool:["#760019","#dc1234","#9d0c28","#74e0bd"],
  mu:["#970700","#ff3926",ink,paper],
  jersey:["#14151a","#38383e",red,paper],
  home:["#9b121f","#fc3839",ink,paper],
  away:["#b5b3ab","#fffdf7",red,ink],
  keeper:["#ac7018","#ffda60",ink,ink],
  legend:["#c9b991","#fff9e9","#b08031","#8d5a19"]
 };
 function jersey(x,kit){
  const [shadow,light,trim,cuff]=kits[kit];
  const body="M24 7L40 2Q50 12 60 2L76 7L97 31L83 47L74 39L77 90Q50 99 23 90L26 39L17 47L3 31Z";
  fill(x,body,gradient(x,2,12,100,70,[shadow,light,shadow,light,shadow]));
  x.save();x.clip(new Path2D(body));
  if(kit==="spartak" || kit==="mu"){
   fill(x,kit==="spartak"?"M24 37H76V52H24Z":"M0 0H25V50H0Z M75 0H100V50H75Z",trim);
  }else if(kit==="real" || kit==="liverpool"){
   stroke(x,"M23 18L32 90 M77 18L68 90",trim,3);
   stroke(x,"M23 86H77",cuff,2);
  }else if(kit==="keeper"){
   fill(x,"M0 0H25V50H0Z M75 0H100V50H75Z",trim);
   for(let i=0;i<4;i++)stroke(x,`M22 ${35+i*10}l28 12 28-12`,"#67270866",3);
  }else if(kit==="home"){
   fill(x,"M0 0H25V50H0Z M75 0H100V50H75Z M25 37H75V46H25Z",trim);
   fill(x,"M25 40H75V43H25Z",paper);
  }else if(kit==="away"){
   fill(x,"M23 4L76 56V72L24 23Z M23 29L76 77V81L24 33Z",trim);
  }else if(kit==="legend"){
   fill(x,"M0 20L30 0H0Z M70 0L100 20V0Z M25 40L50 51L75 40V48L50 59L25 48Z",trim);
   stroke(x,"M25 53L50 64L75 53 M25 85H75",trim,2);
  }else{
   fill(x,"M34 0L45 4L39 99H25Z M56 6L66 0L73 100H60Z",trim);
  }
  fill(x,"M2 26L21 44L17 51L0 34Z M98 26L79 44L83 51L100 34Z M35 0Q50 27 65 0Z",cuff);
  fill(x,"M40 1Q50 17 60 1Z",ink);
  stroke(x,"M32 6L20 17L10 30 M68 6L80 17L90 30",cuff,2);
  fill(x,"M23 27L36 66L28 50L23 83Z M74 27L67 65L74 58L77 86Z M26 86L58 78L41 87L76 85V97H25Z","#0004");
  x.translate(55,20);x.scale(.14,.14);badge(x);x.restore();
 }
 function asset(key,canvas){
  const url=canvas.toDataURL();
  document.documentElement.style.setProperty("--"+key,"url("+url+")");
  return url;
 }
 const favicon=document.createElement("link");
 favicon.rel="icon";
 favicon.href=asset("crest",paint(100,110,3,badge));
 document.head.appendChild(favicon);
 document.querySelector(".balance").insertAdjacentHTML("afterbegin",icon("coin"));
 for(const kit of Object.keys(kits))asset(kit,paint(100,100,2,x=>jersey(x,kit)));
 // Foil illustrations in a shared 240 × 344 print space.
 function football(x,a,b,r,light,dark){
  x.save();x.translate(a,b);x.scale(r/20,r/20);
  disk(x,0,0,20,light);stroke(x,"M20 0A20 20 0 1 1-20 0A20 20 0 1 1 20 0",dark,2);
  for(let i=0;i<5;i++){
   fill(x,"M-6-19L0-14L6-19Q0-21-6-19 M0 0L-5-3L0-8L5-3Z",dark);
   stroke(x,"M0-15V-6",dark,1.3);
   x.rotate(2*Math.PI/5);
  }
  x.restore();
 }
 function runner(x,shine,mid){
  const dark="#241923";
  // Back leg and arm
  fill(x,"M86 200L105 220L70 257Q63 266 52 256L17 228L7 227L6 218L21 204L27 204L24 218L56 233L65 207Z",dark);
  fill(x,"M24 221L57 239L67 223L63 246L59 254L51 250L54 245Z",mid);
  stroke(x,"M29 222L24 230M33 224L28 234",shine,2);
  fill(x,"M126 141L146 146L160 166L182 147L184 138L193 134L201 143L196 151L190 153Q175 176 163 183Q156 188 150 182L131 170Z",dark);
  fill(x,"M146 151L160 170L177 157L161 177Z",mid);
  // Raised knee and boot
  fill(x,"M101 194L126 202Q164 218 162 231L145 258L130 285L139 300Q122 299 110 282L114 274L121 273L131 246L141 234L107 228L95 209Z",dark);
  fill(x,"M122 207L154 224L154 236L143 230L119 224Z M137 237L150 244L126 273L133 246Z",mid);
  stroke(x,"M131 247L144 254M130 251L142 258",shine,2);
  fill(x,"M80 184L116 188L136 205L123 233L99 222L91 239L60 229L66 209Z",dark);
  fill(x,"M72 202L94 208L76 214L63 227Z M110 196L130 206L123 218L116 208L94 201Z",mid);
  stroke(x,"M79 193L64 217M84 194L68 221",shine,2);
  // Jersey
  fill(x,"M122 128L141 140L148 155L134 179L123 179L113 198L75 191L84 182L88 162L79 142L93 133Z",dark);
  fill(x,"M87 143L105 135L117 140L127 159L111 151L122 170L99 156L109 180L89 172L81 189L91 162Z M128 169L119 179L131 155Z",mid);
  stroke(x,"M91 141L109 134L119 138M94 144L108 138",shine,2);
  fill(x,"M82 138L66 143L46 160L44 188L37 200L39 213L46 212L47 207L50 206L52 197L59 185L62 167L90 159L97 143Z",dark);
  fill(x,"M78 144L53 163L50 185L57 169L90 151Z",mid);
  stroke(x,"M77 142L86 161M74 144L81 161",shine,2);
  // Profile
  fill(x,"M115 130L120 119L119 106L126 97L141 96L151 103L150 115L154 124L150 126L145 136L135 134L130 144Z",dark);
  fill(x,"M137 108L148 106L147 115L140 114L146 118L149 124L143 124L144 129L137 123L132 112L128 117L126 112Z M124 122L132 133L128 137L120 131Z",mid);
  football(x,179,267,22,shine,dark);
 }
 function striker(x,shine,mid){
  const dark="#16171a";
  // Trailing leg
  fill(x,"M101 202L129 219L98 252Q93 272 74 288L85 301L79 305L55 294L55 286L62 280L73 247L82 233Z",dark);
  fill(x,"M101 219L115 223L87 249L81 247Z M79 254L88 259L69 282Z",mid);
  stroke(x,"M73 255L88 262M72 259L84 265",shine,2);
  // Arm above the kicking leg
  fill(x,"M106 134L122 127L142 124L153 110L166 96L172 94L169 102L179 99L181 104L170 111L163 112L154 129Q152 135 143 138L113 149Z",dark);
  fill(x,"M127 131L145 126L159 111L148 131Z",mid);
  // Extended leg, sock and boot
  fill(x,"M121 190L154 174Q161 169 169 169L194 148L196 130L202 124L208 128L205 154L199 160L195 159L177 181L166 187L141 209Z",dark);
  fill(x,"M144 186L158 176L169 173L192 153L175 176L164 179L150 195Z",mid);
  stroke(x,"M174 165L182 175M177 162L185 172",shine,2);
  fill(x,"M99 186L125 177L145 174L156 204L133 213L119 234L87 222L98 204Z",dark);
  fill(x,"M108 195L140 179L144 190L123 196L133 198L113 207L118 222L101 211Z",mid);
  stroke(x,"M93 221L115 230M144 180L152 203",shine,2.4);
  // Balancing arm and shirt
  fill(x,"M84 138L55 149L35 160L17 181L8 183L5 191L12 198L23 192L26 187L44 172L77 166Z",dark);
  fill(x,"M58 153L40 160L22 181L44 166L59 165Z",mid);
  fill(x,"M80 130L95 135L112 126L126 125L132 144L117 151L119 163L133 175L125 187L95 198L89 180L72 167L59 171L53 147Z",dark);
  fill(x,"M59 149L79 139L87 146L108 145L93 152L111 163L84 155L101 179L91 175L72 160L65 165Z M128 175L111 180L116 169Z M94 191L111 185L102 193Z",mid);
  stroke(x,"M58 148L66 167M62 145L70 166M72 139L81 135L92 138M119 127L125 141",shine,2);
  // Head and hair
  fill(x,"M80 134L81 127L69 117L69 105L75 97L89 94L98 98L104 106L102 113L107 119L103 122L101 131L91 131L90 140Z",dark);
  fill(x,"M86 109L98 104L101 110L96 114L100 114L102 119L98 119L98 125L89 121L83 113L82 119L78 111Z M83 122L90 129L86 134Z",mid);
  football(x,206,104,17,shine,dark);
 }
 function captain(x){
  const black="#101118",shadow="#6c1021",scarlet="#ed292f";
  fill(x,"M100 104L101 91L111 83L133 83L143 92L144 110L148 112L145 125L141 128L142 141L168 151L72 151L98 141L99 128L95 125L92 112L97 110Z",black);
  fill(x,"M102 95L114 87L133 88L143 97L129 94L121 97Z M99 112L102 120L103 130L119 145L100 141Z M140 110L137 132L125 145L140 141Z",shadow);
  fill(x,"M97 137L119 145L142 137L151 144L193 156Q207 160 219 190L239 235L231 310H8L2 238L22 190Q33 157 47 155L89 144Z",black);
  fill(x,"M84 148L97 144L122 152L141 144L161 152L199 165L188 197L177 239L192 301L49 305L58 244L49 203L37 172Z",scarlet);
  fill(x,"M94 151L119 158L148 149L139 166L112 166Z M53 170L70 198L64 239L94 274L65 263L101 291L55 300L57 233Z M181 174L175 225L159 258L180 238L172 272L189 307L127 298L166 280L132 284L159 245Z M71 173L102 181L77 181Z",shadow);
  fill(x,"M21 199L39 168L55 211L32 228L12 231Z M202 173L223 206L229 233L200 222L187 210Z",scarlet);
  stroke(x,"M42 163L84 149M48 168L89 153M154 148L199 163M152 153L193 168 M9 232L47 224 M194 224L230 232",paper,3);
  fill(x,"M96 143Q120 154 144 143L142 149Q120 160 99 150Z",paper);
  fill(x,"M78 199L93 185H106V260H90V205L78 215Z M126 185H151L161 196V248L150 260H126L115 249V196Z",paper);
  fill(x,"M135 199H142L146 203V242L142 246H135L130 242V203Z","#c41927");
 }
 const foil={
  bronze:["#7a3d27","#ffd3a0","#c17650","#edb184","#844326"],
  gold:["#976324","#fff1a7","#deb14e","#ffeca2","#b77b26"],
  mega:["#14141a","#80828b","#24252d","#45454b","#15151a"]
 };
 function trim(x,k){
  const inset=k==="bronze"?12:k==="gold"?4:0;
  x.beginPath();
  const rim=flip=>{
   const y=flip?344:0,s=flip?-1:1;
   for(let i=0;i<=56;i++)x.lineTo(flip?232-i*4:8+i*4,y+s*(i%2?4:1));
  };
  x.moveTo(8,1);rim(false);
  x.lineTo(232,22);x.lineTo(232-inset,33);
  if(k==="mega"){x.lineTo(232,41);x.lineTo(224,49);x.lineTo(232,57)}
  x.lineTo(232-inset,311);x.lineTo(232,322);rim(true);
  x.lineTo(8,322);x.lineTo(8+inset,311);
  if(k==="mega"){x.lineTo(8,57);x.lineTo(16,49);x.lineTo(8,41)}
  x.lineTo(8+inset,33);x.lineTo(8,22);x.closePath();x.clip();
 }
 function packPrint(x,k){
  const colors=foil[k],mega=k==="mega",gold=k==="gold";
  x.fillStyle=gradient(x,0,0,226,65,colors);x.fillRect(0,0,240,344);
  if(gold){
   x.save();x.translate(113,169);
   for(let i=0;i<42;i++){
    x.rotate(Math.PI/21);
    fill(x,"M0 0L206-5L206 8Z",i%2?"#fffaaf73":"#ad671c40");
   }
   for(const r of [78,82,86,106,108,112,151]){
    x.beginPath();x.arc(0,0,r,0,Math.PI*2);x.strokeStyle="#fff6bbcc";x.lineWidth=r===86?3:.8;x.stroke();
   }
   x.restore();
   fill(x,"M0 131L178 18H240L0 183Z M0 296L240 197V330H0Z","#a66b1340");
   stroke(x,"M10 28H230V316H10Z M16 33H224V311H16Z","#fff9cead",1.3);
   striker(x,"#fff6ca","#655026");
  }else if(mega){
   fill(x,"M0 100L114 22H176L0 142Z M0 247L240 49V92L156 168L240 113V201L0 328Z","#c71621");
   fill(x,"M0 194L182 87L76 188L240 95L240 135L0 313Z","#ff3732");
   stroke(x,"M0 211L194 58M39 312L240 147M30 148L171 23","#ffb495",2);
   x.save();x.translate(0,6);captain(x);x.restore();
  }else{
   fill(x,"M0 173L202 25H240L0 231Z M0 279L240 120V167L69 319H0Z","#ffddb18c");
   fill(x,"M0 203L222 27L0 225Z M88 311L240 179V205Z","#7636158c");
   for(let j=0;j<9;j++)stroke(x,`M0 ${213+j*6}l240 -168`,"#78361564",1);
   runner(x,"#ffe7be","#95543c");
  }
  // Halftone and lower label.
  for(let a=18;a<225;a+=5)for(let b=70;b<296;b+=5){
   const r=(Math.abs(a-120)-41)/41;
   if(r>0)disk(x,a,b,r,mega?"#ffffff27":"#2613083c");
  }
  fill(x,"M0 303L240 281V325H0Z",mega?"#140e16":ink);
  stroke(x,"M0 300L240 278",mega?"#ff3535":colors[1],2);
  x.save();x.translate(120,307);x.rotate(-.08);x.font="900 15px Arial";
  x.textAlign="center";x.fillStyle=mega?paper:colors[1];
  const text=k.toUpperCase().split("").join(" ");
  x.fillText(text,0,0);
  stroke(x,"M-89-5H-56 M56-5H89",x.fillStyle,2);
  x.restore();
  // Slanted monogram printed on all three editions.
  x.save();x.translate(70,38);x.transform(1,0,-.17,1,0,0);
  fill(x,"M0 0H43V11H14V18H37V29H14V45H0Z M46 0H60V32H76V0H90V35L80 45H55L46 36Z M94 0H137V12H122V45H108V12H94Z",mega?paper:ink);
  x.restore();
  x.save();x.translate(28,42);x.scale(.32,.32);badge(x);x.restore();
 }
 function laminate(x,k){
  // Sharp specular folds along the edges, softer on the printed face.
  const steel=gradient(x,6,0,234,0,["#050301a6","#ffffffe1","#220c01bf","#ffffff55","#310c002a","#ffffff02","#ffffff27","#13121855","#ffffff55","#0b000199","#fff9","#0006"]);
  x.fillStyle=steel;x.globalAlpha=.32;x.fillRect(0,0,240,344);x.globalAlpha=1;
  for(const flip of [false,true]){
   x.save();if(flip){x.translate(240,344);x.rotate(Math.PI)}
   for(let j=0;j<20;j++){
    const a=10+((j*91+13)%220),dx=22*Math.sin(13*j);
    const y=30+Math.pow(Math.abs(a-120)/110,2)*(18+j%4*24);
    fill(x,`M${a} 22l${dx} ${y-22}L${a+7} 22Z`,j%2?"#fff3":"#17090133");
   }
   fill(x,"M13 20L19 24L23 301L16 317Z M214 37L222 30L220 291Z","#0004");
   stroke(x,"M16 21L21 296M218 300L223 35","#fff7",1);
   x.fillStyle=gradient(x,0,0,240,0,foil[k]);x.fillRect(0,0,240,22);
   x.fillStyle=steel;x.fillRect(0,0,240,22);
   for(let i=8;i<232;i+=4){
    x.fillStyle="#0007";x.fillRect(i,0,2,20);
    x.fillStyle="#fffc";x.fillRect(i+2,0,.8,20);
   }
   stroke(x,"M8 20H232 M10 24H230","#09060880",1.5);
   stroke(x,"M8 21H232","#fff9",1.4);
   x.restore();
  }
  x.fillStyle=gradient(x,16,30,211,154,["#fff0","#fff2","#fff0","#fff0","#fff1","#fff3","#fff0"]);
  x.fillRect(0,0,240,344);
 }
 function drawPack(canvas){
  const k=canvas.dataset.pack;
  if(!cache.has(k)){
   cache.set(k,paint(240,344,2,x=>{trim(x,k);packPrint(x,k);laminate(x,k)}));
  }
  canvas.getContext("2d").drawImage(cache.get(k),0,0);
 }
 // Home covers use the same print palette and player art as the packs.
 function coins(x){
  const rim=gradient(x,-55,0,55,0,["#924014","#fcb02b","#fff2a1","#d17a14","#ffdc51","#853815","#ffbd20"]);
  const gold=gradient(x,-38,-47,43,42,["#ffef9a","#ffbd24","#ffe26a","#ee8714"]);
  function coin(a,b,scale,tilt,angle){
   x.save();x.translate(a,b);x.rotate(angle);x.scale(scale,scale);
   const face=(dy,r,c)=>{
    x.beginPath();x.ellipse(0,dy,r,r*tilt,0,0,2*Math.PI);x.fillStyle=c;x.fill();
   };
   face(12,56,"#773414");
   face(10,55,rim);
   x.fillStyle=rim;x.fillRect(-55,0,110,10);
   for(let i=0;i<32;i++){
    const t=i*Math.PI/32,px=54*Math.cos(t),py=54*tilt*Math.sin(t);
    x.fillStyle="#a6481677";x.fillRect(px,py+1,1.3,9);
   }
   face(1,55,"#ae5415");face(0,55,"#fff5b4");face(0,52,gold);
   face(0,45,"#bc5a11");face(2,44,"#ffe98c");face(0,42,gold);
   x.scale(1,tilt);
   fill(x,"M-24 0L0-33L24 0L0 33Z","#fff3a7");
   fill(x,"M-24-3L0-36L24-3L0 30Z","#9f4811");
   fill(x,"M-17-3L0-27L0 20Z","#fff1a1");
   fill(x,"M17-3L0-27L0 20Z","#f09114");
   x.restore();
  }
  for(let i=0;i<8;i++)coin(221,179-i*13,1.08,.38,0);
  for(let i=0;i<4;i++)coin(121,195-i*12,1,.38,0);
  coin(258,185,.82,.39,.09);
  coin(178,157,1.28,.93,.32);
  coin(88,80,.72,.69,-.64);
  for(const [a,b,r] of [[85,48,13],[280,95,16],[134,132,9],[51,170,7],[274,39,7],[210,212,7],[145,57,6]]){
   x.save();x.translate(a,b);x.scale(r,r);
   fill(x,"M0-1Q.1-.12.8 0Q.1.12 0 1Q-.1.12-.8 0Q-.1-.12 0-1","#fffbdc");
   x.restore();
  }
 }
 function cover(x,art){
  if(art==="coins")return coins(x);
  if(art==="cards"){
   for(const [a,b,angle,kit] of [[105,140,-.29,"away"],[255,140,.29,"jersey"],[180,127,0,"home"]]){
    x.save();x.translate(a,b);x.rotate(angle);
    const frame="M-65-84L0-94L65-84V45L55 65L0 94L-55 65L-65 45Z";
    fill(x,frame,gradient(x,-60,-70,70,72,foil.gold));
    x.scale(.94,.95);fill(x,frame,gradient(x,0,-94,0,96,["#4a3733","#1e1f26","#131417"]));
    stroke(x,"M-62-35L60-69M-63-25L62-59M-55 48L64 11","#ffffff1c",7);
    x.translate(-56,-60);x.scale(1.12,1.12);jersey(x,kit);
    x.restore();
   }
   return;
  }
  if(art==="shirts"){
   for(const [a,b,s,kit] of [[9,56,1.65,"away"],[180,56,1.65,"jersey"],[82,48,2,"home"]]){
    x.save();x.translate(a,b);x.scale(s,s);jersey(x,kit);x.restore();
   }
   return;
  }
  if(art==="captain"){
   x.translate(29,-83);x.scale(1.25,1.25);captain(x);
  }else{
   x.translate(52,-87);x.scale(1.1,1.1);striker(x,paper,"#e93435");
  }
 }
 function drawCover(canvas){
  const art=canvas.dataset.cover;
  if(!cache.has(art))cache.set(art,paint(360,260,2,x=>cover(x,art)));
  canvas.getContext("2d").drawImage(cache.get(art),0,0);
 }
 return {icon,drawPack,drawCover};
})();
