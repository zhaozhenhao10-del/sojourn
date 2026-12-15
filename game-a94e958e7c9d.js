'use strict';
const {WORLD,ATMOS,SEASON,VIEWS,ART,COSTS}=window.sojournData;
function rentalShortcut(dialog){
 const room=dialog.querySelector('.roomChoice'), target=room||dialog.querySelector('.checkout');
 if(!target)return;
 const bar=dialog.querySelector('header'), jump=document.createElement('button');
 jump.type='button';
 jump.className='rentJump';
 jump.textContent=room?'挑房子':'看账单';
 jump.addEventListener('click',()=>{
  const top=target.getBoundingClientRect().top-bar.getBoundingClientRect().bottom;
  dialog.scrollTop+=top-10;
 });
 bar.insertBefore(jump,bar.querySelector('.x'));
}

'use strict';
const C=WORLD.cities, Y=WORLD.years;
const findCity=name=>C.findIndex(c=>c[2]===name);
// Year ids 0..3 are stored in existing saves. 2024 was appended at id 4.
const yearList=[...Y].sort((a,b)=>a-b);
const calendars=Y.map((yr,y)=>Array.from({length:WORLD.lengths[y]},(_,d)=>new Date(Date.UTC(yr,0,d+1))));
const nextIds=Y.map(y=>Y.indexOf(y+1));
const firstDate=g=>calendars[g.year]?.[g.start??0];
function validCalendar(g){
 const start=g.start??0;
 return Number.isInteger(g.year)&&Number.isInteger(start)&&!!firstDate(g)&&(!start||nextIds[g.year]>=0);
}
// A trip ends the day before its anniversary. Feb 29 rolls to Mar 1 next year.
function yearDays(g){
 if(!g.start)return WORLD.lengths[g.year];
 const d=firstDate(g);
 if(!d)return NaN;
 return (Date.UTC(Y[g.year]+1,d.getUTCMonth(),d.getUTCDate())-d.getTime())/86400000;
}
const lastDay=g=>yearDays(g)-1;
const recordCalendar=r=>({year:Y.indexOf(r.year),start:r.start??0});
const fullYear=r=>validCalendar(recordCalendar(r))&&r.days===yearDays(recordCalendar(r));
function calendarPoint(g,d){
 const absolute=(g.start||0)+d,span=WORLD.lengths[g.year];
 return absolute<span?[g.year,absolute]:[nextIds[g.year],absolute-span];
}
function dateAt(g,d){
 const [y,n]=calendarPoint(g,d);
 return calendars[y]?.[n]||new Date(firstDate(g).getTime()+d*86400000);
}
const stamp=(d,game=s)=>{const day=dateAt(game,d);return (day.getUTCMonth()+1)+'月'+day.getUTCDate()+'日'};
const dated=(g,d)=>(d+(g.start||0)>=WORLD.lengths[g.year]?'次年 ':'')+stamp(d,g);
const weatherSpan=g=>Y[g.year]+'年'+stamp(0,g)+' 至 '+dateAt(g,lastDay(g)).getUTCFullYear()+'年'+stamp(lastDay(g),g);
function departure(month,day,draw){
 const choices=[];
 for(const yr of yearList){
  const year=Y.indexOf(yr),start=calendars[year].findIndex(v=>v.getUTCMonth()===month-1&&v.getUTCDate()===day);
  if(start>=0&&validCalendar({year,start}))choices.push({year,start});
 }
 if(!choices.length)throw RangeError('无可用的连续天气');
 return choices[Math.floor(draw*choices.length)];
}
const offsets=WORLD.lengths.map((_,y)=>WORLD.lengths.slice(0,y).reduce((a,b)=>a+b,0));
const stride=WORLD.lengths.reduce((a,b)=>a+b,0);
const part=['上午','下午','晚上'];
const yuan=n=>'¥'+n.toLocaleString('zh-CN');
function rand(n){let t=Math.imul(n^n>>>16,0x7feb352d);t=Math.imul(t^t>>>15,0x846ca68b);return ((t^t>>>16)>>>0)/4294967296}
// Independent date axis, in WORLD order (the leap year was appended last).
const moistBytes=atob(ATMOS.rh),skyBytes=atob(ATMOS.sw),airBytes=atob(ATMOS.aq);
function weather(i,y,d){
 if(typeof y==='object')[y,d]=calendarPoint(y,d);
 if(!Number.isInteger(y)||!Y[y]||!Number.isInteger(d)||d<0||d>=WORLD.lengths[y])throw RangeError('无此日期');
 const p=C[i][5]*stride+offsets[y]+d;
 const num=k=>WORLD.wx.getInt16(6*p+k,true)/10;
 const [rh,sw,ref]=ATMOS.rows[i],day=offsets[y]+d,at=(sw*stride+day)*2,aq=(ref*stride+day)*2;
 const code=ref<0?0:airBytes.charCodeAt(aq)|(airBytes.charCodeAt(aq+1)<<8);
 return {lo:num(0),hi:num(2),mm:num(4),rh:moistBytes.charCodeAt(rh*stride+day),
  sun:skyBytes.charCodeAt(at)/10,wind:skyBytes.charCodeAt(at+1)/10,aqi:code?(code&511):null,
  hour:code?code>>9:null,station:ATMOS.labels[ref]||''};
}
const today=s=>weather(s.city,s,Math.min(lastDay(s),s.day));
const feel=w=>+(w.hi>=20&&w.hi<=28)+ +(w.mm<5);
// Compatibility only for the earlier three-cell weather trial. New games use a five-cell journal.
const weatherCare=['rest','airRoom','myCat'];
const weatherCareText=g=>'安排一段「留点空白」就能缓解。'+(g.withCat?'陪阿柚也可以。':'');
function lingeringWeather(s,w){
 if(s.dailyFrom!=null||s.climateVersion!==1||s.moving===3||s.day<2||feel(w)!==1)return '';
 const kind=w.hi<18?'偏冷':w.hi>30?'偏热':w.mm>=5?'多雨':'';
 // This is a reminder to take an occasional break, never a permanent daily penalty.
 if(!kind||s.log.slice(-2).some(r=>r.streak===kind))return '';
 for(let n=1;n<=2;n++){
  const r=s.log.at(-n);
  if(!r||r.d!==s.day-n||r.transit||r.moving===3)return '';
  const a=weather(r.city,s,r.d);
  if(!(kind==='偏冷'?a.hi<18:kind==='偏热'?a.hi>30:a.mm>=5))return '';
 }
 return kind;
}
const sky=w=>w.mm>=.1?w.hi<=2?'雪意':w.mm>=25?'大雨':w.mm>=10?'中雨':'小雨':w.hi>=33?'炎热':w.hi<6?'寒凉':w.sun<2?'阴天':w.sun<3.8?'多云':'晴好';
const skyIcon=w=>w.mm>=.1?w.hi<=2?'snow':'rain':w.hi<6||w.sun<3.8?'cloud':'sun';
const degrees=w=>w.lo+' ~ '+w.hi+'°C';
// Only past and current observations inform this fictional three-day forecast.
function trend(s,i,k){
 const d=Math.min(s.day,lastDay(s)),a=weather(i,s,d),b=weather(i,s,Math.max(0,d-1)),n=s.seed+C[i][5]*149+d*7+k;
 const diff=Math.round(Math.max(-4,Math.min(4,(a.hi-b.hi)*.3))+(rand(n)*2-1)*(k+1));
 return {hi:Math.round(a.hi+diff),lo:Math.round(a.lo+diff*.55),rain:Math.round(Math.min(.95,(a.mm>=1?.45:.05)+rand(n+930)*.5)*10)*10};
}
const coastal=c=>/厦门|北海|三亚|海口|舟山|烟台|青岛|大连|威海|秦皇岛|珠海|泉州|湛江|宁波|汕头|深圳|漳州|防城港|陵水|万宁|日照|文昌|钦州|台州/.test(c[1]+c[2]);
// Stable photo keys refer to the county and day, independent of the active address.
// Preserve the original 365-slot photo ids. Reserve a separate range for Dec 31 in leap years.
const extraPhoto=2000000;
const viewPic=pic=>Number.isInteger(pic)&&((pic>=1000&&pic<1000+C.length*365)||(pic>=extraPhoto&&pic<extraPhoto+C.length));
function scene(s,i=s.city,d=Math.min(s.day,lastDay(s))){return d===365?extraPhoto+i:1000+i*365+d}
const viewAt=id=>id>=extraPhoto?{i:id-extraPhoto,d:365}:{i:Math.floor((id-1000)/365),d:(id-1000)%365};
function viewWeather(s,pic){const {i,d}=viewAt(pic);return weather(i,s,d)}
const rooms=[
 {name:'巷口小单间',area:22,tags:['plug'],note:'早市五点开张。可以自带电磁炉。'},
 {name:'独厨一居室',area:36,tags:['quiet','gas'],note:'一室一卫，另有带窗的独立厨房。燃气和锅具齐全。'},
 {name:'老屋的院子',area:30,tags:['quiet','hearth','space'],note:'邻居共用土灶。能摆下大件。'},
 {name:'阁楼书房',area:45,tags:['quiet','desk','wall'],note:'长桌、白墙、好隔音。适合剪片和看电影，禁炊。'},
 {name:'带露台的整套房',area:65,tags:['quiet','gas','desk','wall','space'],note:'燃气厨具、大桌、白墙。放得下琴。'},
 {name:'地方小屋',tags:[]} // region-specific size, fittings and activity in roomAt
];
const halfDayPay=180;
// Packed kg, outer centimetres, protection charge and loading at both ends.
const parcels={
 stove:[5,40,32,28,8,0],bike:[15,82,65,36,32,26],guitar:[4,106,44,19,24,0],
 light:[3,36,30,24,15,0],pc:[4,50,38,24,28,0],piano:[48,148,58,52,120,160]
};
const gear={
 stove:['电磁炉和小锅',300,parcels.stove,'在允许用电的单间里开火，用当地食材省下一部分餐费。','pot',11],
 bike:['折叠自行车',1800,parcels.bike,'天好时骑到远处，适合沿途拍照。两天内骑过，重复骑行只计活动。','bike',9],
 guitar:['旅行吉他',800,parcels.guitar,'在家弹唱，或等街坊来合奏。六天内练过琴，独练只计活动分。','guitar',12],
 light:['便携投影仪',1600,parcels.light,'有白墙才能放电影。六天内放过电影，重放不计装备分。','film',6],
 pc:['剪辑电脑',6000,parcels.pc,'剪复杂短片，每七天一批新素材。熟悉相馆后也能接修片长单。','pc',10],
 piano:['立式电钢琴',3600,parcels.piano,'在能放大件的住处练一支完整的曲子。六天内独练过，不重复计装备分。','piano',6]
};
const has=(s,tag)=>roomAt(s.city,s.room).tags.includes(tag);
const owns=(s,id)=>s.bag.includes(id);
const dist=(a,b)=>{const p=Math.PI/180,x=C[a],y=C[b];return Math.round(12742*Math.asin(Math.sqrt(Math.sin((x[3]-y[3])*p/2)**2+Math.cos(x[3]*p)*Math.cos(y[3]*p)*Math.sin((x[4]-y[4])*p/2)**2)))};
// The checkout day is exclusive. One-night stays settle at bedtime.
const terms=[
 {name:'短租',n:1},{name:'周租',n:7},
 {name:'月租',n:30},{name:'季租',n:90},
 {name:'年租',n:365}
];
const nights=(s,k)=>k===4?yearDays(s):terms[k].n;
const leftNights=s=>Math.max(0,(s.lease?.end||0)-s.day);
const rentDue=s=>leftNights(s)?0:rent(s.city,s.room);
const expires=s=>s.lease?.end===s.day&&!s.ended;
const basics=(s,n)=>n*living(s)+Math.max(0,n-leftNights(s))*rent(s.city,s.room);
const endDate=d=>dated(s,d);
// A landlord's decision is fixed for this room throughout the run.
// Neither the day of the quote nor a potential new address enters the draw.
const earlyExit={floor:2000,chance:20,percent:30};
const exitTerms='提前退租通常不退款。未住租金超过 '+yuan(earlyExit.floor)+' 时，约 '+earlyExit.chance+'% 的房东愿意退回超出部分的 '+earlyExit.percent+'%。';
function surrender(s){
 const unused=leftNights(s)*(s.lease?.rate||0);
 const excess=Math.max(0,unused-earlyExit.floor);
 const roll=rand(s.seed^Math.imul(s.city+1,0x9e3779b1)^Math.imul(s.room+1,0x85ebca6b));
 const refund=roll<earlyExit.chance/100?Math.floor(excess*earlyExit.percent/100):0;
 return {unused,refund,loss:unused-refund};
}
const lostRent=s=>(s.rentLog||[]).reduce((sum,x)=>sum+x.loss,0);
function offer(s,i,r,k,mode){
 const q=quote(s,i,r,mode),rate=rateFor(i,r,k),wait=q.route?.wait||0;
 const depart=s.day+wait,over=roadNights(q.hours),arrive=depart+over;
 const slots=over?travelSlots(q.hours):q.time,transitCost=over?over*living(s):0;
 const end=arrive+nights(s,k),waitingCost=wait?basics(s,wait):0;
 const origin=wait?{...s,day:depart}:s;
 const prepay=k?rate*nights(s,k):0,exit=q.stay?{refund:0,loss:0,unused:0}:surrender(origin);
 const docs=preTrip(s,i)?permitPrice(s):0,limit=visitLimit({...s,day:arrive},i),reserve=travelReserve({...s,day:arrive},i);
 const kit=s.withCat&&q.first?catCosts.kit+catCosts.clean:0;
 const after=s.money-waitingCost+exit.refund-prepay-q.total-docs-kit-transitCost;
 const locked=q.stay&&leftNights(s)>0,affordable=after>=reserve+living(s,i)+(k?0:rate);
 const ok=canHost(s,r)&&!wait&&q.validMode&&!s.ended&&!s.moving&&!locked&&end<=yearDays(s)&&nights(s,k)<=limit&&affordable;
 return {...q,...exit,kit,wait,waitingCost,depart,arrive,over,slots,transitCost,unusedNights:leftNights(origin),rate,end,prepay,after,limit,docs,reserve,locked,affordable,ok};
}
function postRent(s,paid,refund,loss,term,city,room){
 s.money+=refund-paid;s.spent.房租+=paid-refund;
 // Lost rent was paid at signing. Only the actual refund changes the balance.
 if(paid||refund||loss)(s.rentLog??=[]).push({day:s.day,paid,refund,loss,term,city,room,...(loss||refund?{from:s.city}:{})});
}
function clearLease(s){
 const {refund,loss}=surrender(s);
 postRent(s,0,refund,loss,0,s.city,s.room);
 s.lease=null;
}
function validLease(s){
 const a=s.lease;
 if(a==null)return true;
 return Number.isInteger(a.term)&&a.term>0&&a.term<terms.length&&Number.isInteger(a.start)&&a.start>=0&&a.start<=s.day&&
   a.end===a.start+nights(s,a.term)&&a.end<=yearDays(s)&&a.end>=s.day&&(a.rate===rateFor(s.city,s.room,a.term)||(!a.localRate&&a.rate===previousRate(s.city,s.room,a.term)))&&s.chosen===true;
}
function emptyTown(){return {pet:0,aunt:0,photo:0,tofu:0,music:0,met:0,days:0,greeted:false}}
const knowsAunt=t=>!!(t.greeted||t.pet||t.aunt);
const local=s=>s.towns[s.city]||emptyTown();
const oldFriend=(s,withPets=false)=>Object.keys(s.towns).map(Number)
 .filter(i=>i!==s.city&&s.towns[i].met>=2&&(!withPets||s.towns[i].pet>=2))
 .sort((a,b)=>s.towns[b].met-s.towns[a].met)[0];
function newLife(year=Math.floor(Math.random()*Y.length),seed=Math.floor(Math.random()*1e8)){
 const city=Math.max(0,findCity('景洪市'));
 let s={version:1,planRevision:2,storyVersion:1,dailyFrom:0,withCat:false,papers:emptyPapers(),id:Date.now()+'-'+seed,seed,year,start:0,day:0,city,room:1,settle:3,stay:0,money:48000,moving:0,bag:[],towns:{},busy:false,
  photos:[],log:[],moves:[],spent:{房租:0,生活:0,活动:0,搬家:0,装备:0},earned:0,wins:0,ended:false,nickname:'旅人',style:'slow'};
 s.plan=suggest(s);return s;
}
function move(s,i,r,k=0,mode){
 if(!C[i]||!rooms[r]||!Number.isInteger(k)||!terms[k])return false;
 const q=offer(s,i,r,k,mode);
 if(!q.ok)return false;
 if(!q.first&&!q.stay){
  s.moves.push({from:s.city,to:i,d:s.day,arrive:q.arrive,cost:q.total,room:r,time:q.slots+q.over*3,route:q.route});
  s.money-=q.total;s.spent.搬家+=q.total;
 }
 if(q.kit){s.money-=q.kit;s.spent.养猫=q.kit}
 if(!q.stay){delete s.keptArrival;delete s.catBooking;delete s.inviteGuitar;delete s.mailHold;delete s.skipMail}
 if(q.over){
  clearLease(s);
  for(let n=0;n<q.over;n++)roadDay(s,i,q,n);
 }
 enterArea(s,i);
 postRent(s,q.prepay,q.over?0:q.refund,q.over?0:q.loss,k,i,r);
 s.lease=k?{term:k,start:s.day,end:q.end,rate:q.rate,localRate:true}:null;s.chosen=true;
 if(!q.stay){
  s.settle=(i===s.city&&!q.first?2:3)-Number(roomAt(i,r).host===1);s.stay=0;s.moving=q.slots;s.city=i;s.room=r;s.plan=suggest(s);
 }
 return true;
}
function trade(s,key,used=false){
 const g=gear[key];if(!g||s.ended||s.moving)return false;
 const sale=owns(s,key),price=sale?-resale(s,key):used?usedPrice(key):g[1];
 if(used&&(sale||!secondHand(s))||!sale&&!canBuy(s,key,used))return false;
 if(used)(s.usedBag??=[]).push(key);
 if(sale&&s.usedBag)s.usedBag=s.usedBag.filter(k=>k!==key);
 // The guitar affects the invitation draw. Preserve the accepted activity across trades.
 const before=actions(s),p=s.plan.slice();
 if(key==='guitar'&&p.includes('invite'))s.inviteGuitar??=sale;
 if(sale)s.bag.splice(s.bag.indexOf(key),1);else s.bag.push(key);
 s.money-=price;s.spent.装备+=price;
 const now=actions(s);
 for(let i=0;i<p.length;i++){
  const k=p[i];
  if(k!=='.'&&(!now[k]||k==='invite'&&before.invite?.id==='duet'&&!owns(s,'guitar')))
   p.fill('rest',i,i+before[k].dur);
 }
 applyPlan(s,p);
 return true;
}
// Story progress belongs to the town. Invitations wait for an actual visit.
// Moving before the first night still records the original address in moves.
const firstTown=s=>s.moves[0]?.from??s.log[0]?.city??s.city;
function names(s){
 const choices=[['年糕','小满','刘姨','老杜','小禾'],['橘子','汤圆','兰姨','老何','阿晨'],['栗子','元宝','陈姨','老周','阿夏'],['豆包','小米','张姨','老秦','小秋'],['柿饼','团子','徐姨','老杨','小竹'],['大橘','麻薯','袁姨','老林','阿宁']];
 const ids=[...new Set([firstTown(s),...s.moves.map(r=>r.to),s.city])];
 return choices[ids.indexOf(s.city)%choices.length];
}
function townText(s,line){
 const keys=['年糕','小满','刘姨','老杜','小禾'],who=names(s);
 return line.replace(/年糕|小满|刘姨|老杜|小禾/g,x=>who[keys.indexOf(x)]);
}
function invitation(s){
 const pinned=s.inviteGuitar;
 const snapshot=pinned==null||pinned===owns(s,'guitar')?s:
  {...s,bag:pinned?[...s.bag,'guitar']:s.bag.filter(k=>k!=='guitar')};
 const a=story(snapshot);
 if(!a||a.id==='letter')return a;
 for(const k of ['name','desc','line','title'])if(a[k])a[k]=townText(s,a[k]);
 return a;
}
function eventHeading(s,e){
 if(e.id==='letter')return '街坊来信';
 const t=local(s);
 if(e.where==='arc'||e.where==='aunt'||e.where==='tofu'&&t.tofu||e.where==='photo'&&t.photo||e.id==='market'||e.id==='blanket')return '街坊邀约';
 return '街角偶遇';
}
function story(s){
 const t=local(s);
 // A first night is for settling in. Preserve an outing already accepted in an older save.
 if(!t.days&&!(s.keptArrival===s.day&&s.plan?.includes('invite')))return null;
 const w=today(s),pool=[];
 const add=(id,name,desc,pic,line,dur=1,where='pet',icon='paw')=>pool.push({id,name,desc,pic,line,dur,where,icon});
 // Leave room for local invitations between the initial postcard and weekly reminders.
 const mailDue=!s.letter&&s.skipMail!==s.day&&s.stay>=1&&(s.stay%7===1||s.mailHold===s.day);
 const old=mailDue?oldFriend(s,true):undefined;
 if(old!==undefined){
  const sent=weather(old,s,s.day);
  const desc=(s.stay===1?C[old][2]+'寄来一张明信片':'摊开从'+C[old][2]+'寄来的明信片')+'，'+names({...s,city:old}).slice(0,2).join('和')+'又挤到了一块。';
  return {id:'letter',from:old,name:'回一封手写信',desc,pic:sent.mm>=.1&&sent.hi<=2?3:13,line:C[old][2]+'的街坊寄来了照片。写回信时，忽然想起那条长凳有多窄。',dur:1,where:'letter',icon:'mail'};
 }
 if(!t.pet&&petStoryHere(s))add('bench','去长凳坐坐','楼下的长凳上趴着一只小黄狗和一只橘猫。旁边还空着半个座位。',1,'刘姨过来牵狗，笑着介绍了两位新朋友。橘猫叫年糕，小黄狗叫小满。');
 else if(t.pet===1&&t.days>=2)add('blanket','给它们铺毯子','小满叼来一块旧毯子。年糕终于肯往里挪一挪了。',13,'刚把毯子铺平，两只就都挤过来了。');
 if(!petStoryHere(s)&&t.days<=1&&!t.met)add('hello','上前打个招呼','门口有位阿姨在择菜，旁边摆着一把空椅子。',scene(s),'她让我叫她刘姨，还告诉我菜场收摊前，常有人把小葱送给晚到的人。',1,'chance','chat');
 if(t.met>=2&&(t.pet>=2||!petStoryHere(s)&&knowsAunt(t))&&!t.aunt)add('dumpling','一起包饺子','刘姨掀开帘子。人都到了，你来凑一双筷子吧。',t.pet?2:scene(s),'临走时，刘姨往你手里塞了一盒冻好的饺子。',2,'aunt','pot');
 if(t.aunt===1&&w.mm<.1)add('quilt','把被子抱下楼','刘姨把晾衣绳空出来了一段。阳光正正好。',t.pet?14:scene(s),'被子抱回来的路上，闻得见一整天的太阳。',1,'aunt','sun');
 if(t.days>=3&&t.tofu<2)add('tofu',t.tofu?'帮阿婆看会儿摊':'到早市买豆腐',t.tofu?'阿婆把小马扎往摊里挪了挪，说这里能躲风。':'阿婆多舀了一勺豆花。明早，还给你留吗？',t.tofu?16:15,t.tofu?'坐在摊子里，才知道阿婆记得每个人的口味。':'装着热豆腐的袋子，在手心晃了一路。',t.tofu?2:1,'tofu','basket');
 if(t.days>=2&&t.photo<2)add('du',t.photo?'洗出老杜的底片':'逛逛街角相馆',t.photo?'老杜翻出一卷老底片，等你一起认旧街坊。':'街角的相馆开着门。老板正把一排老照片夹到窗前的细绳上。',10,t.photo?'今天洗出来的街景，多了一行两个人的字。':'相馆老板叫老杜。他递来一个取景框，街角顿时有了边。',t.photo?2:1,'photo','camera');
 if(t.days>=2&&!t.music&&owns(s,'guitar'))add('duet','隔着院墙合奏','琴声刚停，隔壁有人轻轻哼起了下一句。',12,'对方说自己叫小禾。最后两个音没对齐，笑完了，又从头弹了一遍。',2,'music','guitar');
 if(t.days>=6&&pool.length<2&&rand(s.day*89+s.city+s.seed)<.44){
  if(w.mm>=1)add('rain','把伞借给邻居','楼下的小姑娘抱着刚买的报纸，站在檐下等雨停。',scene(s),'晚饭前，门把上挂了一把晾干的伞，还有两粒水果糖。',1,'chance','rain');
  else if(w.hi<7)add('warm','帮邻居捧一壶热茶','广场上有人带来了两只保温壶，招呼你过来歇脚。',scene(s),'茶把手心焐热了。杯底还有两颗红枣。',1,'chance','tea');
  else if(t.tofu>0)add('market','去早市挑番茄','阿婆把几颗熟透的小番茄挑出来，说这个煮面最好吃。',15,'回去时，袋子里还多了两根没收钱的小葱。',1,'chance','basket');
  else add('quiet','跟着街坊走小路','今天有人领路，绕到菜场后面的那条小巷。',scene(s),'回程比去时短了好多，原来这里通着自己的街。',1,'chance','leaf');
 }
 if(s.storyVersion)neighborhood(s,t,pool);
 if(!pool.length||t.days>1&&s.stay>0&&rand(s.seed+s.day*101)<.22)return null;
 return pool[Math.floor(rand(s.seed+s.city+s.day*59)*pool.length)];
}
const scenesText=[
 ['今天不赶路。沿着街慢慢走，记住回家的那条小巷。','路过一扇开着的窗，有人正在练琴。'],
 ['窗外飘来一阵葱油香。楼下的小店刚开门。','回来时天还亮着，特地绕小巷多走了一段。'],
 ['楼下有人晒床单，风把它吹成了一面小小的帆。','没有特别的事。热水、干净的床单，刚刚好。'],
 ['街灯下多了一张小桌子，今晚有人在这里下棋。','窗外的灯一盏盏亮了。有人在楼下喊人回家吃饭。'],
 ['有人把一篮橘子留在门边，纸条上写着“自己拿”。','剥开的橘子很甜，皮留在桌上，香了一晚上。']
];
function daily(s){
 const t=local(s),w=today(s),h=roomAt(s.city,s.room),v=conditions(s,w);
 const notes=scenesText.slice();
 if(t.days>=4){
  const [street]=localDetails[h.style];
  notes.push(['经过'+street+'，听见自行车铃响了两声。','走到'+street+'，忽然想吃碗热的。'],
   ['住在这里的第 '+(t.days+1)+' 天。门钥匙已经不用试方向了。','钥匙一转就开了。窗台上的水杯，还在早上放下的地方。']);
  if(v.humid&&h.host!==2)notes.push(['被角摸着有些潮。今天可以留点时间烘一烘。','天阴了一阵，衣架上那件衬衫还没干。']);
  if(!w.mm&&h.bright===2)notes.push(['一格阳光落在窗边，刚好够坐下读几页书。','阳光爬上桌面，连杯底的水印都亮起来了。']);
  if(t.arcs?.[0]>=2)notes.push(['刚走过楼梯拐角，杯里的葱又长了一指高。','惦记着那点新绿，特意绕去了楼梯口。']);
  if(t.arcs?.[4]>=1)notes.push(['一楼的旧书架上又多了一本书，封皮有点卷。','还书时在书架上发现一片压干的叶子。']);
 }
 return notes[Math.floor(rand(s.seed+s.day*203+s.city)*notes.length)];
}
function actions(s){
 const a=menu(s);
 const who=names(s),keys=['年糕','小满','刘姨','老杜','小禾'];
 const translate=x=>x.replace(/年糕|小满|刘姨|老杜|小禾/g,y=>who[keys.indexOf(y)]);
 for(const b of Object.values(a)){
  if(b.key!=='invite'&&b.cat!=='寄信')for(const k of ['name','line','desc'])if(b[k])b[k]=translate(b[k]);
  if(b.key==='bike'&&s.log.slice(-2).some(r=>r.plan.includes('bike'))){
   b.eq=0;b.desc+=' 这两天刚骑过，今天计活动，隔两天再去探索新路才计装备分。';
  }
  if(['guitar','piano','light'].includes(b.key)&&s.log.slice(-6).some(r=>r.plan.includes(b.key))){
   b.eq=0;b.desc+=' 最近六天做过同一件事，今天计活动，不重复计装备分。';
  }
  if(['light','hike','bike','clay','bus','piano','pc','albumwork','localHobby'].includes(b.key)&&s.log.at(-1)?.city===s.city&&s.log.at(-1)?.plan.includes(b.key)){
   b.act=1;b.desc+=' 连着两天重复，活动只记 9 分。';
   if(b.key==='light'){b.eq=0;b.line='又看了一遍熟悉的开头，连台词都记住了。';}
  }
 }
 if(s.storyVersion&&s.log.at(-1)?.city===s.city&&s.log.at(-1)?.smallTalk&&s.log.at(-2)?.smallTalk&&local(s).met>=3){
  a.chat.rel=0;a.chat.desc='连续两天只聊家常，今天打招呼不再加交流分。一起做点事或认真谈谈吧。';
 }
 return a;
}
function menu(s){
 const w=today(s),t=local(s),e=invitation(s),old=oldFriend(s),a={};
 const add=(key,name,icon,desc,options={})=>a[key]={key,name,icon,desc,dur:1,cat:'日常',...options};
 add('travel','在路上','case','车票和搬运费已经结清。',{dur:s.moving||1});
 housingMenu(s,w,add);
 if(s.settle)add('unpack','收拾小屋','house','多理好一箱，提前一天安顿下来。',{act:1,line:'把杯子摆在窗边。现在，它有自己的位置了。'});
 add('walk',w.mm>=.1?'撑伞走走':'去街上走走','leaf','慢慢熟悉附近的街道。再画一页手账或留点空白，合起来算半天休闲。',{act:1});
 add('rest','留点空白','tea','坐下来喝杯茶，之后的长活动能重新投入。'+(lingeringWeather(s,w)?'今天还能缓解连续冷、热或雨天的疲倦。':''),{line:'热茶凉下去，心也静下来了。'});
 add('sketch','画一页手账','book','留一张今天的速写。',{act:1,line:'纸上歪歪扭扭的屋顶，越看越像。'});
 add('read','读完一个章节','book','连着读两段。每天接着上次的位置。',{dur:2,act:2,line:'把书签往后挪了厚厚一截，刚好到最喜欢的那一页。'});
 if(w.mm<10&&w.hi<36)add('hike','沿小路远足','hill','多走一程。路上自带水和干粮。',{dur:2,act:2,line:'沿着小路一直走到听不见车声的地方。'});
 add('bus','邻镇一日游','pin','坐慢车去隔壁镇，往返车票和小吃。',{dur:2,cost:localPrice(s.city,70),act:2,line:'车票的背面，记了一条下次想再走的小街。'});
 if(has(s,'gas'))add('gas','做一碗热汤面','pot','用燃气灶做饭，抵掉一部分餐费。',{home:1,act:1,meal:localPrice(s.city,10),pic:11,line:'最后撒上半把葱花，端到最亮的那扇窗前。'});
 if(has(s,'plug')&&owns(s,'stove'))add('induction','小锅煮一餐','pot','自带电磁炉，今晚可以在家吃。',{home:1,act:1,meal:localPrice(s.city,9),eq:1,pic:11,line:'只洗一只碗、一只锅，刚刚好。'});
 if(has(s,'hearth')||!s.storyVersion&&s.room===2&&s.plan?.includes('clay'))add('clay',t.met?'跟邻居学土灶菜':'试着做土灶菜','pot',t.met?'一起备菜、生火、等饭熟。':'照着房东留下的说明，慢慢做一顿饭。',{home:1,act:2,dur:2,meal:localPrice(s.city,8),pic:t.met?7:scene(s),line:t.met?'菜端上来的时候，桌边已经多了两副碗筷。':'揭开锅盖，米饭底下有一层薄薄的锅巴。'});
 if(e)add('invite',e.name,e.icon,e.desc,{cat:'街坊',act:e.where==='arc'?e.dur:0,rel:e.dur===2&&t.met>=2?2:1,...e,eq:+(e.id==='duet')});
 if(s.withCat){
  add('myCat','陪阿柚待一会儿','paw',catSettling(s)?'打开熟悉的小毯子，陪它熟悉新家。今天少一份安顿压力。':'坐在窗前给阿柚梳毛。',{home:1,act:1,pic:scene(s),line:catSettling(s)?'阿柚从箱子后面探出头来，把下巴轻轻搁在我脚上。':'窗外的鸟飞走了，阿柚还靠在我的胳膊上打呼噜。'});
  if(s.catBooking?.ready===null)add('prepareCat','办随行手续','case','安排检查、材料和运输。',{cat:'出行',line:'出发的事办妥了。把阿柚睡惯的小毯子留在了手边。'});
 }
 if(t.pet||s.withCat==null&&s.plan?.includes('cat'))add('cat','去看年糕和小满','paw','去邻居家门口，陪这里的猫狗玩一会儿。',{cat:'街坊',rel:1,pic:t.pet>=2?13:1,line:'年糕用脑袋蹭过你的裤脚，小满也凑了过来。'});
 add('chat',knowsAunt(t)?'和邻居聊聊':'出门打个招呼','chat',knowsAunt(t)?'交换两句家常，慢慢熟悉。':'在楼下问问，附近哪儿可以买菜。',{cat:'街坊',rel:1,line:knowsAunt(t)?'邻居说，拐过去第三家店的馄饨最好吃。':'在楼下问路，认识了刘姨。她说顺着巷子走，拐个弯就是菜场。'});
 if(old!==undefined)add('call','给老街坊打电话','mail','听听'+C[old][2]+'那边的近况。',{cat:'街坊',rel:1,line:s.towns[old].pet?'电话里传来了熟悉的狗叫，像从没搬走一样。':'电话那头说，街角又开了一家小店，下次回来一起去。'});
 if(t.met>=3&&rand(s.seed+s.day*77+s.city)>.39&&(!s.storyVersion||!s.log.slice(-2).some(r=>r.city===s.city&&r.plan.includes('talk'))))add('talk','陪老朋友散步谈心','heart','对方今天也有空，留出两段边走边聊。下次至少隔两天。',{cat:'街坊',dur:2,act:1,rel:2,line:'原来那阵子，大家都有点想家。'});
 const equip=(id,name,desc,opts={})=>add(id,name,gear[id][4],desc,{cat:'爱好',act:2,dur:2,eq:1,pic:gear[id][5],...opts});
 if(owns(s,'bike')&&w.mm<5&&w.hi<35&&w.lo>=0)equip('bike','骑车去看风景','雨小、路面适合骑行时出发。',coastal(C[s.city])?{line:'再往前骑五分钟，就看见船慢慢靠岸。'}:{pic:scene(s),line:'回来的路有一段长长的下坡，风把衣角吹了起来。'});
 if(owns(s,'guitar'))equip('guitar','练一首新歌','轻轻弹，不惊动隔壁。',{dur:1,act:1,pic:scene(s),line:'手指还记得前天没弹顺的那一段。'});
 if(owns(s,'light')&&has(s,'wall'))equip('light','把电影投在墙上','房间有一整面干净的白墙。',{home:1,line:'灯熄了，墙上亮起去年夏天的海。'});
 add('albumwork','整理旅居照片','photo','普通电脑就够了。有大桌时，能把照片一张张排开。',{cat:'爱好',act:2,dur:2,home:+has(s,'desk'),line:'把窗外的景色按日期排开，树叶都变了颜色。'});
 if(owns(s,'pc')){
  const ready=!s.log.slice(-6).some(r=>r.plan.includes('pc'));
  if(ready)equip('pc','剪一段旅行短片','七天攒够一批新素材。大桌面能让剪片更舒服。',{home:+has(s,'desk'),pic:t.photo?10:scene(s),line:t.pet?'暂停的那一帧，小满刚好跳了起来。':'把短片里的声音调大，录到的风声还挺好听。'});
 }
 if(owns(s,'piano')&&has(s,'space'))equip('piano','练完一支曲子','这间房摆得下你的琴。',{home:1,pic:scene(s),line:'最后一个音落下去，窗外恰好传来掌声。'});
 add('shift','远程做点零工','pc','用随身电脑整理资料，收工拿钱。',{cat:'工作',pay:60});
 add('job','接半天长单','case','交稿后到账。明天还会惦记着工作。',{cat:'工作',pay:halfDayPay,dur:2});
 streetMenu(s,t,w,add);
 moreHobbies(s,t,a,add);
 kitchenActions(s,t,add);
 mailActions(s,add);
 if(owns(s,'pc')&&t.photo>=2)add('edit','帮老杜修照片','camera','完成相馆的邀约后开放。明天还会惦记工作。',{cat:'工作',pay:220,dur:2});
 return a;
}

'use strict';
// The city average remains a pricing input. All descriptions and house conditions are fictional.
// Each regional room specifies an area, fittings and an actual use for its location.
const localHomes={
 lake:['洱海边的白族耳房',32,'plug desk','天井里摆着扎染架，窗下有张书桌。','在天井晒蓝布'],
 dai:['蕉叶下的傣家木楼',29,'plug space','竹帘外是木廊，楼下架空，雨落在芭蕉叶上。','在木廊编小篮'],
 plateau:['向阳的藏式暖廊',35,'gas desk','玻璃廊里摆着长桌，厨房能煮一锅热汤。','坐在暖廊煮茶'],
 yun:['瓦院里的烤茶房',28,'hearth space','穿过一扇木门是小院，土灶和邻居轮用。','在院里烤茶'],
 port:['椰荫下的通风套间',33,'gas wall','百叶窗能对流，厨房旁有面留白的墙。','在檐下做椰壳风铃'],
 arcade:['骑楼上的花砖间',27,'plug desk','沿窄楼梯上楼，百叶窗外是连着的骑楼。','拓一张花砖纹样'],
 south:['趟栊门后的青砖屋',31,'gas space','天井能晾衣，厨房通向一块能摆琴的空地。','给天井里的花换盆'],
 garden:['竹影里的吊脚楼',30,'plug space','木廊有一条长凳，屋后是竹坡。','跟着竹影画速写'],
 lane:['水巷旁的二层小楼',34,'gas desk','临水的书桌旁有块洗菜石，转身就到小厨房。','临窗写一张水彩卡'],
 north:['双层窗的暖气房',38,'gas wall','暖气旁留了晾衣架，厨房和卧室隔着厚门。','把窗台布置成小花园'],
 sea:['渔巷的晾网小院',31,'plug space','窗外是晾网架，院里能冲掉鞋上的沙。','在院里修旧渔网'],
 city:['旧公寓的转角窗',26,'desk wall','折叠桌推到窗下，腾出来的墙可以放电影。这里禁炊。','在窗台画街巷地图'],
 village:['葡萄架下的偏房',32,'hearth space','共用院子里有土灶，檐下有整排小竹凳。','修一修院里的藤架']
};
function localStyle(i){
 const [p,f,c,y]=C[i];
 if(c==='大理市')return 'lake';
 if(/西双版纳|德宏/.test(f))return 'dai';
 if(/迪庆|甘孜|阿坝/.test(f)||p==='西藏自治区')return 'plateau';
 if(p==='云南省')return 'yun';
 if(/^(龙华区|美兰区)$/.test(c)&&p==='海南省'||/广州|佛山|潮州|汕头|江门|梧州|泉州/.test(f))return 'arcade';
 if(p==='海南省')return 'port';
 if(coastal(C[i])&&!/深圳|珠海/.test(f))return 'sea';
 if(p==='广东省'||p==='广西壮族自治区')return 'south';
 if(/黔东南|湘西|恩施/.test(f))return 'garden';
 if(/苏州|湖州|嘉兴|绍兴|无锡|杭州|扬州/.test(f))return 'lane';
 if(y>=40)return 'north';
 return c.endsWith('区')||p.endsWith('市')||zone(i)?'city':'village';
}
const localDetails={
 lake:['石巷扎染铺','院角小灶','靠窗茶桌','能晒被子的平顶'],
 dai:['傍晚的夜市','木栏长廊','写字台旁的芭蕉','能放竹椅的阳台'],
 plateau:['背风的石巷','保温门帘','窗下长桌','一排朝阳的窗'],
 yun:['鲜花摊','一架晒茶匾','木格窗下','能种薄荷的阳台'],
 port:['椰子摊','百叶窗','穿堂风','乘凉的露台'],
 arcade:['骑楼早茶铺','花砖地','百叶木窗','能晾衣的骑楼后座'],
 south:['巷口肠粉店','青砖墙','满窗榕树叶','天台花架'],
 garden:['街口米粉摊','木栏小廊','山坡竹影','一排木凳'],
 lane:['小桥早市','磨石地','水巷上的窗','天井旁的石台'],
 north:['街角早市','双层玻璃','暖气片','封窗阳台'],
 sea:['巷尾鱼市','防风窗','晾网架旁','能晾渔具的露台'],
 city:['早点铺','推拉门','转角窗','宽阳台'],
 village:['村口菜摊','菜园旁的小窗','院边树荫','门前的花架']
};
function standardRoom(i,r,style){
 const template=rooms[r],details=localDetails[style];
 const urban=['city','arcade'].includes(style)||C[i][2].endsWith('区')&&['port','south','lane'].includes(style);
 if(r===2&&urban)return {name:'老楼一层的开间',area:30,tags:['plug','space'],note:'进门是大开间，能摆下电钢琴。没有燃气，需自带电磁炉。'};
 const intro=['楼下有'+details[0]+'。',details[1]+'，','',details[2]+'，','带'+details[3]+'，'][r];
 return {...template,note:intro+template.note};
}
const facilities=h=>[h.tags.includes('gas')?'燃气灶':h.tags.includes('plug')?'可自带电磁炉':h.tags.includes('hearth')?'共用土灶':'禁炊',
 h.tags.includes('desk')?'书桌':'',h.tags.includes('space')?'可放大件':'',h.tags.includes('wall')?'投影白墙':''].filter(Boolean).join(' · ');
const lightWords=['光线偏暗','半日光','采光好'],soundWords=['临街易吵','隔音一般','隔音好'],dampWords=['通风干爽','连雨易潮','雨天易潮'];
const hosts=['房东留下备用钥匙，自己打理','房东帮搬一箱，少一天收拾','房东备有除湿机，雨天自动开'];
// Fictional listing names. Local amenities, lease prices and the available activity
// still come from the home type, including the cooking restrictions.
const neighborhoodNames={
 5301:'花市边的绿窗小院',5303:'竹帘下的瓦院',5304:'蓝窗风铃小院',5305:'老巷木楼茶房',5306:'晒苹果的木楼',
 5307:'古城木梁小院',5308:'茶山边的竹席房',5309:'茶坡下的老院',5323:'素墙石台小院',5325:'暖帘烤茶小院',
 5326:'竹影瓦院',5329:'蓝布帘下的茶房',5331:'竹帘下的木廊房',5333:'木窗烤茶房',5334:'彩梁暖廊',
 4401:'绿窗花砖阁',4402:'竹帘青砖院',4403:'灯下的转角套间',4404:'白帘小套房',4405:'老埠骑楼间',
 4406:'绿窗花砖小阁',4407:'侨乡骑楼间',4408:'挂浮球的渔家院',4409:'藤台边的套间',4412:'花荫青砖屋',
 4413:'风铃窗边的套间',4414:'红砖围院厢房',4415:'船绳窗下的小屋',4416:'竹帘石台小院',4417:'挂网的老屋',
 4418:'竹影下的青砖屋',4419:'绿萝灯下的小间',4420:'老街彩窗屋',4451:'茶铺楼上的花砖间',4452:'红砖雕花小阁',
 4453:'白墙石台厢房',4601:'骑楼里的彩窗间',4602:'白纱海风套房',4604:'旧渔巷小套房',
 469001:'芭蕉下的竹楼',469002:'椰荫藤台房',469005:'椰林渔家小屋',469006:'扶桑花下的藤台房',469007:'旧码头的绳窗屋',
 469021:'花砖老街小间',469022:'竹帘果香套间',469023:'咖啡街的彩窗房',469024:'渔巷蓝帘小屋',469025:'茶园竹影房',
 469026:'百叶窗下的白屋',469027:'蕉叶旁的藤台房',469028:'小海湾的百叶窗房',469029:'芭蕉竹帘房',469030:'竹林卷帘屋',
 1101:'朱漆窗下的老屋',1201:'花玻璃小阁',3101:'弄堂里的蕾丝窗',3205:'月洞窗边的水阁',3301:'竹影圆窗小楼',
 3502:'浮球小院',3702:'蓝帘渔巷房',5101:'绿竹帘下的茶间',6501:'暖窗小套间',6543:'雪松木屋',
 440303:'老街的横窗套间',441303:'花窗榕荫小院',441323:'渔绳海风房',460105:'白帘迎风套间',460107:'百叶窗边的套房',
 310115:'横窗灯下的套间',110105:'长窗绿萝套房',110108:'绿萝书桌小屋'
};
function localRoomName(i,style,fallback){
 const code=+C[i][7],district=Math.floor(code/100);
 if(style==='lake'||style==='dai'&&district===5328)return fallback;
 if(district===4401&&C[i][2]==='荔湾区')return '西关花砖阁';
 return neighborhoodNames[code]||neighborhoodNames[district]||fallback;
}
const homes=new Map();
function roomAt(i,r){
 if(!C[i]||!rooms[r])return rooms[r];
 const key=i*rooms.length+r;
 if(homes.has(key))return homes.get(key);
 const style=localStyle(i),[name,area,features,note,hobby]=localHomes[style];
 const roll=n=>rand(Math.imul(i+1,73939)+r*607+n*47);
 const custom=r===5;
 const base=custom?{name:localRoomName(i,style,name),area,note,hobby,tags:features.split(' ')}:standardRoom(i,r,style);
 const bright=Math.min(2,Math.floor(roll(1)*3)+(r===4?1:0));
 const quiet=r===0?Number(roll(2)>.65):r===3?2:1+Number(roll(2)>.5);
 const wet=['port','arcade','south','sea','dai','lane','garden'].includes(style);
 const damp=Math.max(0,Math.min(2,Math.floor(roll(3)*3)+(wet?1:0)-(r===3||style==='north'||style==='plateau'?1:0)));
 const host=Math.floor(roll(4)*3);
 const labels=[lightWords[bright],soundWords[quiet],dampWords[damp]];
 const home={...base,bright,quiet,damp,host,labels,style};
 homes.set(key,home);return home;
}
function conditions(s,w=today(s)){
 const h=roomAt(s.city,s.room);
 const rain=w.mm>=1,wasWet=rain&&s.day>0&&weather(s.city,s,s.day-1).mm>=1;
 const humid=h.damp===2?(rain||w.rh>=80):h.damp===1&&(wasWet||w.rh>=90);
 const noisy=h.quiet===0||h.quiet===1&&[0,6].includes(dateAt(s,s.day).getUTCDay());
 return {h,humid,noisy};
}
function roomExperience(s,w,list,plan){
 const {h,humid,noisy}=conditions(s,w);
 const dry=humid&&h.host!==2&&!plan.includes('airRoom');
 const sun=h.bright===2&&w.sun>=3.5&&w.mm<5&&plan.some(k=>['read','sketch','albumwork','localHobby','rest'].includes(k));
 const used=list.some(v=>v.home);
 const base=+!noisy+Number(sun||used);
 const note=[noisy?'窗外有点吵':'夜里睡得安稳',sun?'在明亮的窗边歇了一会儿':used?'用上了房里的设施':'',dry?'被褥返潮，住宿打了折扣':humid?(h.host===2?'房东备的除湿机派上用场':'花时间把被褥理干了'):''].filter(Boolean).join('，');
 return {home:Math.max(0,base-Number(dry)),note};
}
function housingMenu(s,w,add){
 const {h,humid}=conditions(s,w);
 if(humid&&h.host!==2)add('airRoom','烘干被褥','house','小屋有些返潮，花一段整理床铺，免去今天的潮湿影响。',{act:1,line:'摸到干爽的被角，今晚能睡个好觉。'});
 if(h.hobby)add('localHobby',h.hobby,'leaf','这间地方小屋特有的日常。留出两段时间，慢慢把它做完。',{dur:2,act:2,home:1,pic:scene(s),line:h.hobby+'。没出远门，也有值得记住的下午。'});
}

'use strict';
// Not a global quest counter. Only an evening spent together advances this address.
const arcs=[
 ['葱根长出来了','leaf',t=>t.aunt>0,8,[
 ['留一截葱白','刘姨递来一个旧搪瓷杯，说根别切得太短。','两截葱白挨着站在杯里。她说，明天就记得换水。'],
 ['挪到光里','刘姨问起那两截葱根，杯沿已经冒出一点绿。','把它放到楼梯转弯的窗口。现在每天路过都有事可看。'],
 ['给葱分盆','杯子快装不下了。刘姨找出了两只缺口的碗。','一人端走一碗。我那只碗上画着一条蓝鱼。',2],
 ['剪葱花下锅','刘姨敲敲碗边。长这么高，今天能吃了吧？','她端了两碗面上楼。汤里的葱，一半是我种的。',2]]],
 ['一卷过期胶片','camera',t=>t.photo>=2,12,[
 ['辨认旧巷口','老杜从底片袋抖出一张旧照。你看这屋檐，眼熟吗？','屋檐下面有个旧门牌，我把号码记在手背上。'],
 ['找同一个角度','老杜把相机借给你，想重拍那张老街。','照片里的小树长高了，退到街对面，才把树冠装进去。',2],
 ['对着光拼照片','老杜把新旧照片搁在灯箱上。','两张照片贴齐，才发现修车铺的打气筒还靠在原处。',2],
 ['在橱窗留个名字','相馆要换橱窗，老杜留了正中间的位置。','两张照片中间写着拍摄年份，底下一行小字是我俩的名字。']]],
 ['早市最后一块豆腐','basket',t=>t.tofu>=2,17,[
 ['记下收摊的钟点','阿婆说每天都有人赶不上最后一块豆腐。','我画了张小表，留了一栏给下班晚的人。'],
 ['给晚归的人留一块','阿婆指给我看，小表上多了一行铅笔字。','来取豆腐的是个夜班护士。她摘下口罩笑了一下。',2],
 ['把空碗送回去','摊子上多了一碗豆花，还有一只叠好的纸船。','阿婆把纸船撑开，里面是护士画的两个人守着一口锅。'],
 ['替早起的人开摊','阿婆想晚起一次，问你肯不肯来帮忙。','掀开锅盖时，买豆腐的人排成了老样子。这回我记住了他们的名字。',2]]],
 ['小满的慢散步','paw',t=>t.pet===2,28,[
 ['等小满闻完一棵树','小满走到树根就不动了，牵绳的人也停下来。','今天没走多远。它慢慢闻，我慢慢看。'],
 ['画一张闻闻地图','年糕压着纸角，小满把鼻子凑到笔尖。','树根、包子铺、草丛，圈了三处小满最爱停的地方。',2],
 ['走一条新路','刘姨说小满最近总想在第二个路口拐弯。','顺着它走，发现墙后有一条晒得到太阳的小路。'],
 ['在地图上盖爪印','刘姨把地图带回了长凳边，年糕也来凑热闹。','地图背面，一大一小两枚泥爪印。我舍不得擦。']]],
 ['借书不用证','book',t=>t.met>=5,43,[
 ['认领一块空书架','楼下的杂物架空了一层，有人提议拿来换书。','擦掉灰，把看完的那本放了上去。'],
 ['给书缝个布套','隔壁送来一包碎布。借走的书，总要带着走一段。','穿了三次针，布套歪歪扭扭，正好套进那本书。',2],
 ['在第八页夹张纸条','还回来的书里，多了一张船票做的书签。','我在背面写了最喜欢的一句，夹回第八页。'],
 ['和读者坐一会儿','有人在船票上回了话，约在书架旁见。','我们都在同一页折了角。聊到楼道的灯亮了两回。',2]]],
 ['窗前的小合唱','guitar',t=>t.met>=7,68,[
 ['收集街上的声音','街坊想录一段属于这条街的声音。','开门铃、扫帚和自行车，放在一起竟有一点节拍。'],
 ['给录音配一段哼唱','有人带了个旧录音机，大家在找合适的调。','唱错了一句。回放的时候，那阵笑声最好听。',2],
 ['抄几份歌词','楼下有几位老人也想一起唱，字得大一些。','写完最后一张，手背蹭了一片蓝墨水。'],
 ['把歌唱给整栋楼','窗子一扇扇亮起来。有人在数，一、二、三。','第一句只有几个声音，到副歌时，对面楼也有人跟着唱。',2]]],
 ['一把空椅子','tea',t=>knowsAunt(t)&&t.met>=9,106,[
 ['帮刘姨扶一下椅背','刘姨从屋里拖出一把摇晃的藤椅。','她说以前等人时总坐这儿。椅子底下刻着一个小小的名字。'],
 ['给老藤椅缠新绳','新藤条泡软了，刘姨叫你来搭把手。','她压着绳头，我绕完最后一圈。坐下去，椅子不响了。',2],
 ['找一处背风的角落','藤椅要搬到楼下。刘姨问，哪里坐着最舒坦？','我们选了能看见巷口的地方，拐过弯就知道有人在等。'],
 ['留座给新来的住客','巷口又有人提着大箱子，像你刚来那天一样。','我把椅子往外挪了挪。先坐会儿吧，附近买菜的地方我熟。']]],
 ['十二张窗景','photo',t=>t.photo>=2,155,[
 ['找出第一张照片','老杜想看看你刚搬来时拍下了什么。','最早那张照片里，窗台上只有一把钥匙。'],
 ['给照片排个顺序','老杜留了一张长桌，今天相馆打烊得早。','按树影长短把日子排开，原来已经住了这么久。',2],
 ['做两本小小的相册','老杜找来线和打孔器。一本带走，一本留下。','他把打结的线头藏进书脊。封面是第一天的窗子。',2],
 ['在扉页写下地址','相册做好了，老杜把笔递给你。','我写下这条街的地址。老杜添了一句，有空回来吃饭。']]],
 ['年末那张长桌','pot',t=>t.met>=12,260,[
 ['量一量门的宽度','街坊想借一张长桌，凑一顿家常饭。','桌子太宽。把门卸了半扇，才挪进屋里。'],
 ['写一份家常菜单','大家各报一道拿手菜，有两个都要做番茄炒蛋。','两道都留下了。一份甜的，一份咸的。'],
 ['给每人画一张桌签','街坊带了一叠牛皮纸，等你分座位。','画了杯子、钥匙、葱花。每个人都认出了自己的位置。',2],
 ['吃一顿百家饭','门口摆满了鞋。还有一个座位，筷子已经摆好。','吃完饭没有人急着走，桌子还回去以后，大家就坐在台阶上。',2]]]
];
function neighborhood(s,t,pool){
 if(t.days<5)return; // Keep the introductory week and legacy accepted meetings stable.
 const seen=t.seen||{};
 for(let i=pool.length-1;i>=0;i--){
  const v=pool[i],gap=v.where==='chance'?35:t.days<8?2:9;
  if(t.days-(seen[v.id]??-100)<gap)pool.splice(i,1);
 }
 if(!t.met)return;
 for(const [n,[title,icon,ready,start,steps]] of arcs.entries()){
  const k=t.arcs?.[n]||0;
  if(k>=steps.length||!ready(t)||t.days<start+7*k||t.days-(t.lastArc?.[n]??-30)<6)continue;
  const id='arc'+n+'-'+k;
  if(t.days-(seen[id]??-30)<12)continue;
  const [name,desc,line,dur=1]=steps[k];
  pool.push({id,name,desc,line,dur,icon,pic:scene(s),where:'arc',arc:n,stage:k,title});
 }
}
function recordVisit(t,e,hit){
 if(e&&e.id!=='letter')(t.seen??={})[e.id]=t.days;
 if(hit?.where==='arc'){
  (t.arcs??={})[hit.arc]=hit.stage+1;
  (t.lastArc??={})[hit.arc]=t.days;
 }else if(hit&&!['letter','chance'].includes(hit.where))t[hit.where]++;
}
function validStories(t){
 const valid=(obj,check)=>obj==null||typeof obj==='object'&&!Array.isArray(obj)&&Object.entries(obj).every(([k,n])=>Number.isInteger(n)&&n>=0&&check(k,n));
 return valid(t.arcs,(k,n)=>Number.isInteger(+k)&&String(+k)===k&&Array.isArray(arcs[k])&&n>0&&n<=arcs[k][4].length&&t.lastArc?.[k]!=null)&&
  valid(t.lastArc,(k,n)=>Object.hasOwn(arcs,k)&&n<t.days)&&valid(t.seen,(k,n)=>n<t.days);
}

// In-game correspondence is separate from the original unsolicited pet postcard.
// Each conversation has to come from time actually spent together at that address.
const postTopics={
 pan:['问问那道菜','上回那顿饭，我一直记得。你们最近还做吗？'],
 pets:['问问猫狗','把这边的路画给你们看。两只小家伙还喜欢抢那块毯子吗？'],
 tune:['寄一段新词','把咱们没对齐的那几个音补上了。下一段该你来写了。'],
 photo:['寄张近照','冲洗照片的时候又想起了街角的相馆。最近橱窗换了什么？'],
 shelf:['给小书架添张书签','夹在第八页的纸条还在吗？信里有一张新书签。'],
 bowl:['问早市的老朋友','最近赶早市，想起坐在你摊子里头的那天。小马扎还好吗？'],
 home:['说说新家的样子','这边的钥匙也要转两下。以前回家走的那条路，我闭眼还能画出来。'],
 bench:['问楼下那把椅子','后来那把藤椅坐着还舒服吗？有没有人跟我一样，拎着箱子就坐下了？'],
 season:['互寄窗外的天气','想看看这几天你们那里的天色。把现在这扇窗也画给你。']
};
const isPost=k=>/^post\d+_[a-z]+$/.test(k);
function mailFriends(g){
 return Object.keys(g.towns).map(Number).filter(i=>i!==g.city&&g.towns[i].met>=3&&g.towns[i].days>=3)
  .sort((a,b)=>g.towns[b].met-g.towns[a].met);
}
function possibleTopics(g,i){
 const t=g.towns[i];
 if(!t||t.met<3||t.days<3||g.city===i)return [];
 const used=new Set((g.posts||[]).filter(p=>p.to===i).map(p=>p.topic));
 return [t.recipe?.stage===3&&'pan',t.pet>=2&&'pets',t.music&&'tune',t.photo>=2&&'photo',
  t.arcs?.[4]===4&&'shelf',t.tofu>=2&&'bowl',t.arcs?.[6]===4&&'bench','home','season'].filter(k=>k&&!used.has(k));
}
const postDue=(g,i)=>g.day+Math.min(7,3+Math.floor(dist(g.city,i)/660));
function mailActions(g,add){
 if(!g.moves.length||!g.stay||g.ended||g.day-(g.posts?.at(-1)?.d??-7)<7)return;
 for(const i of mailFriends(g)){
  const due=postDue(g,i);
  if(due>lastDay(g))continue;
  for(const k of possibleTopics(g,i)){
   const [title,desc]=postTopics[k];
   add('post'+i+'_'+k,'寄往'+C[i][2]+' · '+title,'mail',desc,{cat:'寄信',act:1,cost:2,to:i,topic:k,due,
    line:'把信投进邮筒，信封上写着从前的地址。'+desc});
  }
 }
}
function sendPost(g,a){
 const r=g.log.findLast(r=>r.city===a.to&&!r.transit);
 (g.posts??=[]).push({d:g.day,from:g.city,to:a.to,due:a.due,room:r.room,topic:a.topic});
}
function receivePost(g){
 const index=g.posts?.findIndex(p=>p.due===g.day);
 if(index==null||index<0)return;
 const p=g.posts[index];
 const i=p.to,there={...g,city:i},t=g.towns[i],w=weather(i,g,g.day),street=localDetails[roomAt(i,p.room).style][0];
 const [cat,dog,aunt,owner,musician]=names(there);
 const weatherLine=w.mm>=.1?w.hi<=2?'天冷得很，窗外白蒙蒙的。':'今天屋檐又滴起水了。':w.hi>=32?'热得很，大家都在找树荫。':w.hi<10?'刚添了衣裳。':'今天不用打伞，窗子开得大大的。';
 const here={
  pan:'又做了'+dishes[dishAt(i)][0]+'。'+(t.recipe?.gift?'上次饭盒里那朵纸花，我又折了几朵，摆在饭桌上。':'你坐的地方留给了一个新来的小伙子。他也添了两次饭。'),
  pets:dog+'把毯子拖到了长凳底下，'+cat+'就趴在它的背上。你瞧，毯子倒空出来了。——'+aunt,
  tune:'我把新词哼给院里的人听，晾衣服的人都跟着唱了。副歌还空着两小节，等你回来。——'+musician,
  photo:'换了你来的那年拍的老街。昨天有个孩子指着橱窗里的婴儿车，说那是他自己。——'+owner,
  shelf:'纸条还在，只是旁边多了一行小字。你寄来的书签，我夹在了下一本书的第八页。',
  bowl:'马扎还在，腿短了一点，拿纸垫着正合适。摊前的老客还记得坐在里头的你。——早市阿婆',
  bench:'椅子让新邻居坐去了。她每天带一小袋橘子，谁在旁边站一会儿就分一个。——'+aunt,
  home:'你从前常走的那条路上，'+street+'旁边多了一盏小灯。一到晚上，过路的人都看得清脚下了。',
  season:weatherLine+'给你画了眼前这扇窗。下回收到信，咱们再比一比，哪边先换季。'
 };
 g.photos.push({d:g.day,city:i,room:p.room,mailed:true,reply:index,pic:scene(g,i,g.day),line:here[p.topic]});
}
function validPosts(g){
 if(g.posts == null)return true;
 if(!Array.isArray(g.posts)||g.posts.length>53)return false;
 const seen=new Set();
 return g.posts.every((p,j)=>{
  const tag=p.to+'/'+p.topic;
  if(seen.has(tag)||!Object.hasOwn(postTopics,p.topic)||!Number.isInteger(p.d)||p.d<0||p.d>=g.day||!Number.isInteger(p.to)||!C[p.to]||
     !Number.isInteger(p.from)||g.log[p.d].city!==p.from||p.from===p.to||g.towns[p.to]?.met<3||!g.towns[p.to]||
     !Number.isInteger(p.room)||!rooms[p.room]||p.d-(g.posts[j-1]?.d??-7)<7||p.due!==postDue({day:p.d,city:p.from},p.to)||p.due>lastDay(g)||
     !g.log[p.d].plan.includes('post'+p.to+'_'+p.topic))return false;
  seen.add(tag);
  return p.due>=g.day||g.photos.some(v=>v.reply===j&&v.d===p.due&&v.city===p.to&&v.mailed);
 });
}

'use strict';
// Item use is counted at bedtime. A repeat still counts even if it earns no novelty point.
const usedPrice=k=>Math.round(gear[k][1]*({bike:.75,light:.75,pc:.6,piano:.6}[k]??.8));
const secondHand=s=>local(s).days>=7&&local(s).met>=3;
const resale=(s,k)=>Math.floor((s.usedBag?.includes(k)?usedPrice(k):gear[k][1])*.6);
const usesItem={induction:'stove',shareSoup:'stove',marketRide:'bike',song:'guitar',slides:'light',postcard:'pc',photoBook:'pc',edit:'pc',teach:'piano'};
const usedItem=(key,event)=>key==='invite'&&event==='duet'?'guitar':usesItem[key]||(Object.hasOwn(gear,key)?key:null);
const itemDays=(s,id)=>s.log.filter(r=>r.plan.some(k=>usedItem(k,r.event)===id)||id==='stove'&&r.potUsed).length;
const extraUses={
 stove:'带到能开火的房间，认识早市阿婆后能一起涮菜。',
 bike:'适合骑行的日子也能骑车赶早市，用一段省下部分日用。',
 guitar:'和小禾合奏后可以录一段双人小样。',
 light:'有白墙、结识相馆老板后，可以放老街幻灯片。',
 pc:'新照片可排版明信片，攒够三天的照片能和老杜编一本小志，每周还能剪片，熟识相馆后可接修片单。',
 piano:'大空间里能练琴，和邻居熟悉后还可以教一段四手联弹。'
};
function moreHobbies(s,t,a,add){
 function activity(key,name,desc,last,options){
  if(s.log.slice(-last).some(r=>r.plan.includes(key)))return;
  const id=usesItem[key];
  add(key,name,gear[id][4],desc,{cat:'爱好',eq:1,act:1,pic:scene(s),...options});
 }
 if(owns(s,'stove')&&t.tofu&&['plug','gas','hearth'].some(k=>has(s,k)))
  activity('shareSoup','和阿婆涮一锅菜','带上小锅，一起收拾早市剩下的菜。隔六天能再约。',5,
   {dur:2,home:1,rel:1,meal:localPrice(s.city,10),pic:11,line:'她把最后一片豆腐留在锅里，说煮久一些才好吃。'});
 if(a.bike)activity('marketRide','骑车赶早市','清早骑到远一点的集市，买一周的水果。每周一趟。',6,
  {morning:true,meal:localPrice(s.city,6),line:'车筐塞得满满的，一把青菜从布袋里探出头。'});
 if(owns(s,'guitar')&&t.music)activity('song','和小禾录一首歌','约好一周录一段，留足两段时间。',6,
  {dur:2,rel:2,pic:12,line:'小禾说别剪掉最后那段笑声。这才像我们。'});
 if(a.light&&t.photo>=1)activity('slides','借相馆的片子放映','白墙上放一场老街幻灯，邀请老杜。一周一次。',6,
  {dur:2,home:1,rel:1,line:'老杜指指墙上的孩子。那是他第一次学骑车。'});
 if(owns(s,'pc')){
  const start=s.log.findLast(r=>r.plan.includes('photoBook'))?.d??-1;
  if(t.photo>0&&new Set(s.photos.filter(p=>p.d>start&&p.d<s.day).map(p=>p.d)).size>=3)
   activity('photoBook','跟老杜编一本旅行小志','收齐三个新拍照日，挑出照片，排版、装订，和老杜各留一本。',6,
    {dur:2,home:+has(s,'desk'),rel:1,act:2,line:'把三天的光影印在同一本小册子里。老杜在封底盖上了相馆的戳。'});
  const last=s.log.findLast(r=>r.plan.includes('postcard'))?.d??-1;
  if(s.photos.some(p=>p.d>last&&p.d<s.day))activity('postcard','排一张旅行明信片','挑一张上次排版后新收进的照片，写下今天的地址。',2,
   {home:+has(s,'desk'),line:'试了几种字，最后还是把自己的手写字描在了照片下面。'});
 }
 if(a.piano&&t.met>=3)activity('teach','教邻居四手联弹','一起练一小节。每周留两段不赶时间的空闲。',6,
  {dur:2,home:1,rel:2,line:'最后一小节，两双手终于在同一个音上停了下来。'});
}

// One handwritten recipe per address. These are fictional family variations.
// The same illustration can belong to several recipes. Store the original city, not its display label.
const dishes=[
 ['小锅米线','酸腌菜','她把酸腌菜和韭菜分成两小包，说香气要一样一样来。','汤刚好淹到米线。吃到碗底，还能捞到几粒脆脆的酸腌菜。','一双筷子搅了两下，屋里全是韭菜的香气。'],
 ['玫瑰煎乳饼','玫瑰酱','小瓶盖里盛了一点玫瑰酱，尝一口，碎花瓣粘在唇边。','乳饼的边煎成了金黄。刚抹上玫瑰酱，就舍不得再翻面了。','最后一片乳饼掰成两半，中间牵着细细的糖丝。'],
 ['菠萝饭','熟菠萝','挑菠萝不用看个头，她递来一个小的，让我闻闻底下。','把饭装回菠萝壳里，像给它缝了一只暖烘烘的小肚子。','我们轮流拿勺子，连果皮角落的饭粒都没放过。'],
 ['椰奶清补凉','椰子和红豆','她说最费工夫的是等豆子绵软。小勺轻轻一碰，红豆就开了花。','椰奶沿着碗边淋进去，红豆和西瓜浮起了一小片。','两只勺子都在捞碗底的红豆，碰在一起叮了一声。'],
 ['腊味煲仔饭','腊肠','她教我分辨收干水分的声音。眼睛看着菜摊，耳朵倒先学会了。','米饭底下结了薄薄的锅巴。拿勺子一敲，整片翘了起来。','最脆的锅巴被铲成两块，谁也没舍得先动筷子。'],
 ['葱油肠粉','粘米粉','米浆要摊多薄？她用手指在空中比了比，像一张信纸。','头一张粉皮卷成了地图，第二张就有点样子了。','窗前透过来的光，能照见粉皮里卷着的葱花。'],
 ['姜丝蒸鱼','一把嫩姜','鱼摊边多送了一节嫩姜。切得细些，连怕辣的人也爱吃。','掀开盖，姜丝还是亮黄的。蒸鱼的汁刚好留着拌饭。','大家把鱼肉分完了，最后还添了饭，专门用来蘸盘底的汁。'],
 ['鱼片粥','一小袋新米','她抓了把米给我看。米粒煮开了花，鱼片才肯下锅。','端起碗才发现，藏在白粥里的鱼片多得像一群小船。','粥盛得满满的。我们吹着热气，把一句话分了三次说完。'],
 ['鲜汤小笼包','一团面','她在手心比画，说收口别太着急，给汤留一个小口袋。','第一只褶子有点歪，第二只圆鼓鼓的。揭笼时，两只都站稳了。','有人先数了数褶子，指着最歪的那只说，这个归我。'],
 ['白菜水饺','大白菜','她把白菜帮掰给我听，咔嚓一声。这个包进去才甜。','包好的饺子排了两排，最后多出一点面，捏成一只小鱼。','大家认领自己包的饺子。最胖的那只被推来推去。'],
 ['黄瓜丝拌面','一根脆黄瓜','她说面条可以等等，黄瓜丝一定要吃之前再切。','黄瓜切得有粗有细。拌开酱，最粗的那根倒最先被我挑走了。','两只碗一对照，原来各自都把黄瓜丝留到了最后。'],
 ['红油抄手','一小碟红油','红油里浮着芝麻。她用筷子点了一下，让我先闻再尝。','抄手一只只浮上来，薄薄的边在红油里打着卷。','一碗微辣，一碗多辣。吃到一半，大家换了位置。'],
 ['豆角土豆焖锅','长豆角','她示范掰豆角，老筋一扯到底。一把豆角刚好装满衣兜。','土豆边角炖化了，裹在每一截豆角上，玉米倒还是甜脆的。','锅往桌子中间一搁，有人专挑豆角，有人只找玉米。'],
 ['胡萝卜抓饭','黄胡萝卜','胡萝卜要切得粗一点。她递来一根，说太细就找不着了。','米粒吸饱了汤，拌起来都是胡萝卜的甜味。','一大盘饭从中间慢慢吃出一个洞，像张摊开的地图。'],
 ['番茄面片汤','沙瓤番茄','摊主挑出一只软番茄，笑说这个拿来熬汤比好看的更好。','面片扯得大小不一，最小的一块像只耳朵，兜着番茄汤。','每人捞了一块面片来比，最大的那块能盖住半个碗口。'],
 ['青椒煎豆腐','一块老豆腐','她把豆腐包进干净的布里。拎着走一段，正好沥干一点水。','豆腐的四个角都煎得焦黄。椒香散开时，我把窗子开了一条缝。','有人夹走一块，又夹走一块，终于开口问我用的是哪家的豆腐。']
];
const townDishes={
 5301:0,5304:0,5307:1,5329:1,5328:2,5331:2,5334:14,4601:3,4602:3,4401:4,4403:5,4404:6,4405:7,4406:4,4413:5,4419:5,4451:7,
 1101:10,3101:8,3205:8,3202:8,3301:8,5101:11,5001:11,3702:6,3502:7,2102:9,2301:12,2101:12,6501:13,6101:14
};
const regionalDishes={lake:1,dai:2,plateau:14,yun:0,port:3,arcade:5,south:4,garden:15,lane:8,north:12,sea:6,city:10,village:15};
function dishAt(i){
 const [p,f]=C[i],id=townDishes[Math.floor(C[i][7]/100)];
 if(id!=null)return id;
 if(p.startsWith('新疆'))return 13;
 if(p.startsWith('海南'))return /万宁|文昌/.test(f)?6:3;
 if(/四川|重庆/.test(p))return 11;
 if(/山东|辽宁/.test(p))return coastal(C[i])?6:9;
 if(/广东|香港|澳门/.test(p))return /汕|潮|揭/.test(f)?7:coastal(C[i])?6:5;
 if(/黑龙江|吉林/.test(p))return 12;
 if(/山西|陕西|甘肃|青海/.test(p))return 14;
 if(/河北|河南|天津|北京/.test(p))return 10;
 return regionalDishes[localStyle(i)];
}
const kitchenStep=t=>t.recipe?.stage||0;
const keepsakes=g=>Object.keys(g.towns).map(Number).filter(i=>kitchenStep(g.towns[i])===3)
 .sort((a,b)=>g.towns[b].recipe.day-g.towns[a].recipe.day);
const stoveAt=g=>has(g,'gas')?'gas':has(g,'hearth')?'clay':has(g,'plug')&&owns(g,'stove')?'induction':null;
const supperKey=k=>['marketLesson','deliLesson','cookHere','cookTogether','sendBowl','longTable'].includes(k)||/^oldTaste\d+$/.test(k);
const usesPot=k=>['gas','induction','clay','shareSoup','cookHere','cookTogether'].includes(k)||/^oldTaste\d+$/.test(k);
function kitchenActions(g,t,add){
 if(!t.days||!t.met)return;
 const stage=kitchenStep(t),dish=dishAt(g.city),[name,ingredient,lesson,first,table]=dishes[dish],stove=stoveAt(g);
 const addFood=(key,label,ico,text,b)=>add(key,label,ico,text,{cat:'灶边',act:1,pic:scene(g),source:g.city,...b});
 if(!stage){
  const pay=localPrice(g.city,15);
  addFood('marketLesson','早起挑'+ingredient,'basket','只占上午，帮摊主收拾摊子，换一张「'+name+'」的手写方子。',{morning:true,rel:1,line:lesson});
  addFood('deliLesson','小店尝一份'+name,'pot','什么时候都能去，付一份小菜钱，向店主请教。',{cost:pay,rel:1,line:'在小店尝了'+name+'。店主借我一支笔，原料写满了收据背面。'});
 }
 if(stage===1){
  const paper=t.recipe.shop?'收据上的':'摊主写的';
  if(stove){
   const clay=stove==='clay',meal=localPrice(g.city,clay?8:stove==='gas'?10:9);
   addFood('cookHere','试做'+name,'pot','按'+paper+'方子，用'+(clay?'土灶慢慢做。':stove==='gas'?'燃气灶开火。':'自带的小锅开火。'),
    {dur:clay?2:1,act:clay?2:1,home:1,eq:+(stove==='induction'),meal,line:first});
  }else if(t.met>=3)addFood('cookTogether','借街坊的厨房','house','带着'+paper+'方子和食材去街坊家，一起学做'+name+'。',{dur:2,act:2,rel:1,line:'街坊系好围裙，把位置让给了我。'+first});
 }
 if(stage===2&&t.days>=t.recipe.night+2){
  addFood('sendBowl','给街坊送一份','basket','把'+name+'装进饭盒，留一份给忙着赶工的邻居。',{cost:localPrice(g.city,6),rel:1,line:'送去的'+name+'换回一只洗净的饭盒，盖子里夹着一朵纸折的小花。'});
  addFood('longTable','约街坊一起吃','chat','带食材去街坊家，留两段给这一顿'+name+'，慢慢聊。',{dur:2,act:2,cost:localPrice(g.city,18),rel:t.met>=3?2:1,line:table});
 }
 if(!g.hasRecipes||!stove||t.met<2||g.log.slice(-6).some(r=>r.plan.some(k=>k.startsWith('oldTaste'))))return;
 const known=new Set();
 for(const i of keepsakes(g)){
  if(i===g.city||known.has(dishAt(i)))continue;
  const old=dishes[dishAt(i)][0];known.add(dishAt(i));
  const gift=g.towns[i].recipe.gift;
  addFood('oldTaste'+i,'再做一回'+old,'heart','把在'+C[i][2]+'学到的味道带到这里。每周只能请一次。',{source:i,dur:2,act:2,home:1,rel:1,eq:+(stove==='induction'),cost:localPrice(g.city,12),
   line:'在'+C[g.city][2]+'端出'+old+'，说起了'+C[i][2]+(gift?'饭盒里的那朵纸花。':'围桌吃饭的那个晚上。')});
 }
}
function recordSupper(g,t,b){
 if(!b)return;
 if(!b.key.startsWith('oldTaste')){
  t.recipe={...t.recipe,stage:kitchenStep(t)+1,day:g.day,night:t.days};
  if(t.recipe.stage===1)t.recipe.shop=b.key==='deliLesson';
  if(t.recipe.stage===3){t.recipe.gift=b.key==='sendBowl';g.hasRecipes=true}
 }
}
function validRecipe(t){
 const u=t.recipe;
 return u==null||[1,2,3].includes(u.stage)&&Number.isInteger(u.day)&&u.day>=0&&u.day<366&&Number.isInteger(u.night)&&u.night>=0&&u.night<t.days&&typeof u.shop==='boolean'&&(u.stage!==3||typeof u.gift==='boolean');
}

'use strict';
// Fictional neighbourhoods, matched by county code first. Each row supplies
// a short walk, a half day, a covered stop, morning, evening, and a three-visit
// project (first try, learn alongside someone, share), plus one keepsake.
const streets={
 wheat:['沿麦田找风声','坐慢车赶大集','面铺看人揉面','早集尝烧饼','看村口放电影','捏一只面燕','跟师傅捏面花','给街坊蒸花馍','面花小样'],
 rice:['沿水田找白鹭','走一圈田间水渠','进屋看人筛米','挑一包新米','沿埂听蛙声','扎一只稻草鸟','跟人编稻草垫','给邻里织草帘','稻草小鸟'],
 loess:['走坡道看窑窗','沿塬边画村落','门洞里听乡曲','赶集挑杂粮','看坡上灯火','剪一张喜鹊','跟老人剪窗花','给小院贴花鸟','喜鹊窗花'],
 lotus:['绕塘找水鸟','去水边画长堤','水榭听雨声','赶桥边早集','拍水面灯影','描一笔荷叶','跟画师点荷花','和街坊拼折屏','荷塘小屏'],
 ridge:['沿山道看云','上坡看远山','进山铺分点心','赶山货小集','到坡顶等晚霞','描一条山脊','跟画友调山色','合画家乡群山','山色折页'],
 rail:['去天桥看列车','坐车到终点站','车站书店读报','赶首班慢车','去站台拍夜色','画一张车票','听老乘客讲站名','办一桌车票展','手绘车票'],
 garden:['绕竹篱认花木','逛山间小院','屋檐下听竹声','找竹筐早摊','看小院点灯','编一枚竹蜻蜓','跟人学编竹篾','给孩子编小玩具','竹蜻蜓'],
 stone:['绕老墙找门楼','沿石巷画屋檐','老屋里看木雕','赶街口早点','看老街挂灯','描一朵砖花','跟木匠学刻花','给老街印门笺','砖花门笺'],
 artport:['沿街拍红屋顶','沿海寻老建筑','书屋里翻船照','逛码头早集','看海岸亮灯','做船形书签','跟师傅拼木船','和邻里办船展','木船小样'],
 terraceTown:['沿木廊找溪桥','去坡上望寨子','檐下听溪声','赶集挑花布','看木楼灯火','拣几根彩线','跟人学织彩带','和街坊拼布画','手织彩带'],
 dali:['沿洱海找水鸟','沿苍山脚访村','染坊檐下听雨','赶石巷早集','听古城晚歌','扎一朵小布花','跟师傅下蓝缸','和街坊拆花结','蓝染方巾'],
 yuxi:['绕红塔山认路','沿玉溪河拍桥','米线铺听乡音','挑酸腌菜','去河边听花灯','描一张花灯脸','跟票友学唱段','在小院唱花灯','手绘戏单'],
 lake:['去湖畔认芦苇','绕湖寻观鸟点','船棚记桨声','看湖边收鱼','画湖面晚霞','折芦苇小船','跟船家学编苇','给街坊编苇垫','芦苇小船'],
 spring:['去翠湖数柳影','串巷找旧书店','花铺挑干花','赶鲜花早市','听湖边合唱','压一朵小花','跟花商配花束','替邻居办花会','干花书签'],
 flower:['去花田辨叶子','逛花市选盆栽','温棚里看花苗','挑一把鲜切花','逛鲜花夜摊','包一枝小花','跟花农学扦插','和邻居换花苗','手包花束'],
 terrace:['看梯田的云影','去村口画田埂','廊下听水响','赶山街挑米','等田面映灯','画一层田埂','跟村人认水渠','合画一季梯田','梯田长卷'],
 lj:['沿水渠找小桥','走遍石板老巷','檐下听铜铃','赶古城早市','听水巷弹唱','拓一枚木纹','跟师傅印木版','办一桌木版画','木版小画'],
 dai:['江畔认芭蕉','沿江画金塔','木廊听蕉叶雨','赶集买糯米','逛江畔夜市','折一个叶包','跟摊主包糯米','请街坊尝叶包','手折蕉叶盒'],
 tea:['绕茶园认芽尖','去茶山画等高线','茶铺听壶响','闻早市新茶','看晒匾收茶','叠一只茶封','跟茶师辨焙香','请邻居盲品茶','手写茶签'],
 pottery:['去老窑看砖色','走访街边陶坊','坐窑边看修坯','赶陶器早摊','去陶市看灯','捏一只小碗','跟陶师试挂釉','和同桌一起开窑','手捏小碗'],
 teng:['绕和顺看水车','去古镇画石桥','洗衣亭下听雨','找一摊饵丝','逛石巷灯市','描窗格花样','跟木匠修窗格','替老街装花窗','花窗拓样'],
 yun:['顺坡找瓦院','坐慢车赶山街','檐下听烤茶','挑一篮山货','逛巷口夜摊','画一张茶罐','跟邻居学烤茶','支起小院茶席','陶罐茶签'],
 sanyabay:['沿沙滩认潮线','去海湾拍帆影','椰棚听浪','去海边看晨帆','看渔灯亮起来','画一张潮线','跟船家认帆色','和街坊画海图','海湾水彩'],
 reef:['沿海看礁石','去海角拍浪花','椰屋看旧船照','海边等晨光','去礁岸看晚霞','描一块礁纹','跟画友调海色','办一回海边画展','浪花色卡'],
 surf:['到湾边看浪','跟拍岸边冲浪','板店听浪声','去岸上数浪','沿湾听晚歌','画一块小浪板','跟店主补板漆','合办浪板涂鸦','彩绘板样'],
 coconut:['椰林下找阴凉','骑楼外看渔船','椰摊喝椰水','去早市挑青椰','逛椰影夜摊','磨一片椰壳','跟师傅穿椰珠','串风铃送街坊','椰壳风铃'],
 forest:['去林边辨叶脉','沿山径听鸟鸣','茶棚听山泉','赶集挑山果','山脚看暮色','压一片树叶','跟园丁认树种','合订一本草木册','叶脉标本'],
 hk:['沿港看渡轮','乘船看两岸','茶餐厅听粤语','喝一杯早茶','坐车看海港灯','画一张船票','听街坊讲码头','合印港湾小报','手绘船票'],
 haikou:['绕骑楼认铺号','去老街寻牌匾','廊下喝老爸茶','尝一碗海南粉','逛骑楼夜摊','描一块老招牌','跟茶客记老店','摆一桌老爸茶','骑楼小报'],
 gz:['沿荔枝湾找桥','坐船画西关','骑楼下喝早茶','去茶楼排头位','看湾涌灯影','画一扇满洲窗','跟师傅拼彩窗','摆一场彩窗展','彩窗纸样'],
 canton:['沿珠江听船笛','乘水巴看两岸','找间茶楼听曲','挑一笼点心','沿江看灯影','叠一个小蒸笼','跟师傅捏虾饺','请街坊叹早茶','点心图册'],
 hy:['沿淡水老街走','访老街客家铺','檐下尝艾粄','早市挑萝卜干','听老街夜曲','画一方粄印','跟师傅学做粄','给街坊分新粄','粄印花样'],
 chaoshan:['沿老铺寻茶香','访巷里小茶馆','檐下饮工夫茶','赶粿品早集','夜听街头潮曲','描一枚粿印','跟师傅包红桃粿','给街坊分桃粿','红桃粿印'],
 bay:['沿湾看楼影','去海边画天际线','书城里淘旧刊','到公园看晨练','沿湾数楼灯','画一页城市速写','跟画友练透视','合印湾区小志','湾区小志'],
 south:['沿榕荫找老屋','串巷找青砖门','榕树旁喝凉茶','早摊等肠粉','去树下听戏','画老屋门花','跟师傅织竹扇','围坐树下送扇','竹编小扇'],
 sea:['去岸边看归船','去渔港画船身','棚下看人补网','看鱼市开摊','数港里的渔灯','试打一个绳结','跟船家织网袋','给邻居编网兜','渔绳网兜'],
 island:['沿岸找灯塔','去海角画航标','听船屋里的潮声','在岸边看早船','等灯塔亮起来','折一座纸灯塔','跟船家认灯语','合画夜航灯影','纸灯塔'],
 north:['沿老街看橱窗','走一圈林荫路','进暖屋喝热饮','逛街口早市','看街边暖灯','剪一朵窗花','跟街坊刻剪纸','给小院贴窗花','红纸窗花'],
 hutong:['钻胡同找门墩','沿老城画屋脊','茶馆里听京韵','早起喝面茶','听院里拉胡琴','画一张脸谱','跟票友学念白','在院里演一折','彩绘脸谱'],
 campus:['沿校园找旧书','逛街边旧书店','阅览室翻旧刊','赶旧书早摊','听书店夜读','钉一本小册','和书友学装帧','主持街坊读书会','手订诗册'],
 sh:['梧桐下找弄堂','去江边看老楼','弄堂里吃馄饨','早点摊等生煎','沿外滩看灯','描老楼的窗线','跟街坊录乡音','放一晚弄堂故事','弄堂声笺'],
 lane:['沿水巷数小桥','过桥画白墙黛瓦','临水茶楼听曲','逛桥头菜市','去水边看灯船','描一朵绣花','跟绣娘学走针','和街坊缝香袋','手绣香袋'],
 westlake:['去湖堤认柳树','绕湖找塔影','茶馆里闻龙井','沿湖看晨练','去堤边看暮色','画一面小团扇','跟师傅绷扇面','和街坊办扇展','湖景团扇'],
 cd:['逛小巷找茶馆','去公园摆茶席','茶馆听人摆谈','找红油抄手摊','听街头弹唱','画一只盖碗','跟茶客学泡茶','摆一桌龙门阵','盖碗速写'],
 cq:['数山城的梯坎','坐车越岭看江','小面馆听雨','赶坡坎早市','去江边看桥灯','画一段石梯','跟街坊绘山城','带新邻居抄近道','山城折页'],
 karst:['去河畔数奇峰','沿河找倒影','竹棚里听水声','去早市嗦米粉','看江面落霞','画一幅墨山','跟画师学留白','和邻居拼山水卷','山水小品'],
 plateau:['晒一会高原太阳','去山脚看云影','暖廊里喝热茶','去早点铺喝茶','看雪峰染暮色','绕一枚毛线球','跟牧人捻羊毛','一同织条围巾','毛线小围巾'],
 steppe:['沿草坡辨野花','去草甸看云影','奶茶铺里暖手','尝早市奶饼','看草坡的夕照','编一段彩绳','跟牧人编花带','合编一条长花带','彩绳花带'],
 desert:['沿土墙看光影','转一圈老巴扎','茶铺分一张馕','逛干果早摊','去夜市听琴','画地毯纹样','跟师傅配彩线','织一块小桌毯','彩线杯垫'],
 wall:['绕城门认砖纹','顺老城走一圈','老街喝碗热汤','早市找饼摊','看城楼灯影','画一段城垛','跟师傅学刻章','给街坊印闲章','手刻闲章'],
 river:['沿河堤找渡口','走到下游看桥','廊下听水声','找河边早点','等桥灯亮起','折一只纸船','跟街坊画河湾','合印一张渡口图','渡口小画'],
 city:['找街角旧书摊','坐公交逛老街','进书店读旧刊','赶一趟早点摊','听小店夜歌','画一间小店','跟店主学排版','合印街坊小报','街坊小报'],
 village:['沿田埂认菜苗','赶一场乡集','进屋听农闲话','去菜摊挑新鲜','到院里听晚风','编一只草环','跟老人学编篮','帮邻居编小筐','手编小筐']
};
// Overrides are deliberately narrower than a province. A seaside city can
// contain a market town, a mountain neighbourhood and a beach.
const streetCodes={
 110101:'hutong',110102:'hutong',110108:'campus',110105:'city',310101:'sh',330106:'westlake',
 320508:'lane',370202:'artport',330483:'lane',330523:'forest',330127:'lake',350125:'island',350211:'campus',
 450321:'karst',450328:'terrace',450502:'sea',460105:'coconut',460106:'haikou',460107:'wall',
 460108:'river',460202:'island',460203:'sanyabay',460204:'reef',460205:'wall',460400:'coconut',
 469001:'forest',469002:'sanyabay',469005:'coconut',469006:'surf',469007:'reef',469021:'lake',
 469022:'forest',469023:'south',469024:'island',469025:'tea',469026:'south',469027:'forest',
 469028:'island',469029:'forest',469030:'forest',460302:'island',460303:'island',
 440103:'gz',440105:'canton',440106:'canton',440111:'forest',440114:'lake',440117:'river',
 440118:'south',440308:'sanyabay',440309:'city',440310:'south',440311:'village',
 440402:'bay',440403:'south',440404:'sea',440523:'island',441303:'hy',441302:'lake',441323:'sea',
 530102:'spring',530103:'river',530111:'wall',530112:'lake',530114:'flower',530115:'lake',530126:'karst',
 530402:'yuxi',530403:'lake',530423:'lake',530424:'pottery',530425:'river',530426:'tea',530427:'river',
 530481:'lake',530581:'teng',530702:'lj',530724:'lake',532501:'lake',532524:'pottery',532528:'terrace',
 532801:'dai',532822:'tea',532901:'dali',533103:'dai',533401:'plateau',540102:'plateau',
 230102:'north',232701:'north',130709:'north',654301:'north',710100:'city',710200:'sea'
};
const streetRegions=[
 [/西双版纳|德宏/,'dai'],[/普洱|临沧|武夷山|安溪|信阳|安化|湄潭/,'tea'],
 [/迪庆|甘孜|阿坝|西藏|青海/,'plateau'],[/云南/,'yun'],[/潮州|汕头|揭阳/,'chaoshan'],
 [/广州/,'canton'],[/深圳/,'bay'],[/香港/,'hk'],[/澳门|广东/,'south'],[/海南/,'coconut'],
 [/桂林|黔西南|石林|荔波|宜州|兴义/,'karst'],[/景德镇|宜兴|德化/,'pottery'],
 [/上海/,'sh'],[/北京/,'hutong'],[/成都/,'cd'],[/重庆/,'cq'],[/西安|大同|洛阳|平遥|开封|南京/,'wall'],
 [/苏州|湖州|嘉兴|绍兴|无锡|杭州|扬州|乌镇|徽州|周庄/,'lane'],
 [/舟山|平潭|东山岛|涠洲|澎湖|金门/,'island'],[/呼伦贝尔|锡林郭勒|乌兰察布|科尔沁|伊犁|阿勒泰|若尔盖/,'steppe'],
 [/甘肃|新疆|宁夏|吐鲁番/,'desert'],[/吉林|黑龙江|辽宁/,'north'],
 [/武汉|宜昌|南昌|柳州|长沙|芜湖|镇江|九江|兰州|松原/,'river'],
 [/黔东南|湘西|恩施|梧州|黄山|庐山|武陵|神农架|张家界|井冈山|大兴安岭/,'forest']
];
// Read the same view index as the window renderer. A local illustration
// overrides a generic regional pattern when it depicts a specific landscape.
const streetLandscape={
 field:'wheat',fields:'wheat',farm:'rice',loess:'loess',ridge:'ridge',slope:'ridge',town:'river',
 lotus:'lotus',garden:'garden',pines:'forest',tea:'tea',village:'terraceTown',canal:'lane',
 hui:'stone',tulou:'stone',cove:'sea',harbor:'sea',redport:'artport',karst:'karst',
 walls:'wall',prairie:'steppe',plateau:'plateau',alpine:'plateau',oasis:'desert',
 icecity:'north',towers:'rail',metro:'river',campus:'campus',arcade:'south',bay:'bay'
};
const drawnPlaces=[
 [/梯田/,'terrace'],[/茶园|茶山|古茶|茶马/,'tea'],[/湿地|湖|芦苇|天池|水库/,'lake'],
 [/灯塔|海岛/,'island'],[/渔港|渔村|沙滩|海岸|海湾|渔船|潮汐|滩涂|海角/,'sea'],
 [/牧场|草原|草场|草甸/,'steppe'],[/雪山|冰川/,'plateau'],[/竹海|竹林|竹径/,'garden'],
 [/木楼|苗寨|侗寨|木桥/,'terraceTown'],[/土楼|围屋|祠堂|大院|古村|粉墙/,'stone'],
 [/陶|窑/,'pottery'],[/稻田|稻谷/,'rice'],[/古城|城墙|城门/,'wall'],
 [/花市|花田|花海|花棚|花园/,'flower'],[/山谷|林海|松林|森林|树林|水杉|雨林/,'forest'],
 [/峰林|石林|溶洞/,'karst'],[/山|峡|岭|峰|云海/,'ridge'],[/江|河|溪|渡口/,'river']
];
const streetByCity=new Map();
function streetFor(i){
 if(streetByCity.has(i))return streetByCity.get(i);
 const [p,f,c,y,,,,code]=C[i],region=p+f+c;
 const [frame,,art]=VIEWS[i],painted=art&&drawnPlaces.find(([re])=>re.test(art.title))?.[1];
 const localFrame=streetLandscape[frame];
 const characteristic=['wheat','rice','loess','lotus','artport','terraceTown','steppe','karst','stone','tea','forest','garden','ridge'].includes(localFrame);
 const id=streetCodes[code]||painted||(characteristic&&localFrame)||(/舟山|平潭|涠洲|澎湖/.test(region)?'island':
  coastal(C[i])&&!/深圳|珠海|汕头|海南/.test(region)?'sea':streetRegions.find(([re])=>re.test(region))?.[1])||
  localFrame||(y>=40?'north':/区$/.test(c)||p.endsWith('市')?'city':/岭|山|林|谷/.test(c)?'forest':/河|江/.test(c)?'river':'village');
 streetByCity.set(i,id);
 return id;
}
const isNearby=k=>typeof k==='string'&&k.startsWith('nb_');
const localWalk=k=>k==='walk'||isNearby(k)&&k.startsWith('nb_out_walk_');
const outsideAction=k=>outdoorKeys.includes(k)||isNearby(k)&&k.startsWith('nb_out_');
const fitsSlot=(b,h)=>b&&(!b.morning||h===0)&&(b.hour==null||h===b.hour)&&h+b.dur<=3;
const slotReason=b=>b.hour!=null?'仅'+part[b.hour]:b.morning?'仅上午':'需要连续两段';
// These are game choices, not a forecast of hourly conditions or real shop schedules.
function streetWeather(w){
 if(w.aqi>100)return 'air';
 if(w.mm>=.1&&w.hi<=2)return 'snow';
 if(w.mm>=10)return 'rain';
 if(w.wind>=8)return 'wind';
 if(w.hi>=33)return 'heat';
 if(w.hi<7)return 'cold';
 if(w.mm>=1)return 'drizzle';
 if(w.wind>=5)return 'wind';
 if(w.mm>=.1)return 'drizzle';
 if(w.rh>=82)return 'damp';
 if(w.sun>=4)return 'sun';
 return w.sun<2?'grey':'soft';
}
const skyPastimes={
 air:['空气欠佳','屋里拼旧照片','录一段窗边电台','拉上窗帘，摊开一屋子的旧时光。'],
 wind:['风大','听窗缝里的风','做一只纸风车','窗外的树一阵一阵地晃，桌上的纸片也跟着打转。'],
 snow:['雪意','窗边剪雪花','描雪里的屋顶','窗纸上那一小片白，落在今天的手账里。'],
 rain:['雨正密','给雨声配节拍','临窗画雨幕','把杯子往窗边挪了一点，雨落在杯沿，声音清亮起来。'],
 heat:['天热','晾一壶凉茶','午后做纸扇','玻璃杯上的水珠滑下来，印了个圆圆的湿圈。'],
 cold:['天冷','捧热茶读书','补一条旧围巾','坐在窗边把手捂热，才舍得翻到下一页。'],
 drizzle:['细雨','檐下录雨声','画伞影','屋檐落下一串水珠，伞面上开满了小花。'],
 damp:['潮湿','给旧书换干纸','整理受潮的照片','把书一页页松开，掉出来一张当书签的小票。'],
 sun:['阳光好','印一张叶影','窗边晒洗好的布','一片影子慢慢从书页上移到了桌角。'],
 grey:['阴天','拍一组黑白街景','画一张灰调速写','没有刺眼的亮斑，倒看清了墙上细细的砖缝。'],
 soft:['天光柔和','去写生一小时','到街边录杂音','等了半晌，收进录音的最后一声是单车铃。']
};
const quietWeather=kind=>['air','wind','snow','rain','cold','heat'].includes(kind);
// A game-day average is not a tide or hourly forecast. A shorter nearby
// walk can remain available on days where exposed half-day routes disappear.
function streetAccess(w){
 const open=!(w.aqi>100)&&w.wind<8&&w.mm<10&&w.hi>2;
 const short=open&&w.mm<3&&w.hi>=7&&w.hi<33;
 return {open,short,long:short&&w.wind<5&&w.mm<1};
}
const neighbourhoodStage=n=>n>=60?4:n>=21?3:n>=7?2:n>=3?1:0;
const stayWords=['初到','住熟了','满一周','三周了','老街坊'];
// Local days and friendships carry across a move. Progress comes only from
// completed journal entries in this county, never from selecting a preview.
const streetDays=new WeakMap();
function streetHistory(g,t=local(g)){
 const id=streetFor(g.city),stage=neighbourhoodStage(t.days);
 const last=g.log.at(-1),cached=streetDays.get(last);
 if(cached&&cached.city===g.city&&cached.stage===stage&&cached.day===g.day)return cached;
 const seen=new Set(),recent=new Set();
 for(let n=g.log.length-1;n>=0;n--){
  const r=g.log[n];if(r.city!==g.city||r.transit)continue;
  for(const k of r.plan||[])if(isNearby(k)){
   if(k.startsWith('nb_in_story'))seen.add(k);
   if(g.day-r.d<=3)recent.add(k);
  }
  if(g.day-r.d>3&&seen.size===3)break;
 }
 const chapter=[0,1,2].find(n=>!seen.has('nb_in_story'+n+'_'+id))??3;
 const result={id,stage,chapter,recent,city:g.city,day:g.day};
 if(last)streetDays.set(last,result);
 return result;
}
function streetMenu(g,t,w,add){
 if(g.moving===3||g.ended)return;
 const {id,stage,chapter,recent}=streetHistory(g,t),row=streets[id];
 const [walk,trip,cover,morning,night,begin,lesson,share,keepsake]=row;
 const kind=streetWeather(w),[label,skyA,skyB,skyLine]=skyPastimes[kind],access=streetAccess(w);
 const seed=C[g.city][7],turn=Math.floor(rand(g.seed+seed+g.day*901)*999),d=t.days;
 const title=C[g.city][2],fee=n=>n?localPrice(g.city,n):0;
 const detail=VIEWS[g.city][2];
 const circle=circleFor[id];
 const marketMeal=['tea','music','cloth','books'].includes(circle);
 const fieldTrip=['hills','tide','lake'].includes(circle);
 const townDay=stayWords[stage],ready=t.met>=2;
 function put(tag,name,icon,why,line,options={}){
  const {outside=false,price=0,mark=townDay,...props}=options;
  const key='nb_'+(outside?'out_':'in_')+tag+'_'+id;
  if(recent.has(key)&&!['walk','cover'].includes(tag)&&!tag.startsWith('sky'))return;
  const dur=props.dur||1,cost=fee(price);
  const when=props.hour!=null?part[props.hour]+'开始，':'';
  const desc=why+'　'+when+'占'+(dur===2?'两段':'一段')+(cost?'，另花'+yuan(cost):'，不另花钱')+'。';
  add(key,name,icon,desc,{cat:'当地',nearby:true,tag,mark,act:dur,cost,line,pic:scene(g),...props});
 }
 if(access.short){
  put('walk',walk,'leaf','在住处附近转一圈，和画手账或留白搭在一起算半天休闲。',d<3?'今天'+walk+'，回来的路不用再低头看地图了。':walk+'。这条路又多了一个停下来的理由。',{outside:true,mark:label});
  if(access.long)put('trip',trip,'hill','腾出连续半天，车费和小吃一起算。','在'+title+'走了半天，车票背面添了一张小小的铅笔画。',{outside:true,dur:2,hour:fieldTrip?0:null,price:fieldTrip?14+seed%9:6+seed%7,mark:fieldTrip?'早出发':'半日'});
 }
 // A place-specific illustration can become a photograph in the journal.
 if(detail&&access.short&&d>0&&(g.day+seed)%5===0){
  const month=dateAt(g,g.day).getUTCMonth();
  const subject=detail.winter&&(month<3||month>=10)?detail.winter:detail;
  put('scene','去画'+(subject.title.length<=8?subject.title:'窗外的风景'),'camera','拿着手账去找窗外的景色。'+subject.title+'。',subject.intro,
   {outside:true,mark:'写生',hour:1,special:true,subject:subject.title});
 }
 if(access.open){
  put('am',morning,'dawn',marketMeal?'上午去，省一部分早餐钱。同日餐费优惠取最高。':'只在上午出发。',d<3?'把第一张小票夹进手账，记下摊子的位置。':'摊主朝我点点头，照旧多给了一张纸包。',{outside:true,hour:0,price:d>=3?3:6,meal:marketMeal?fee(6):0,mark:d>=3?'熟客价':'清早'});
  if(w.hi>=7&&w.mm<3)put('pm',night,'moon','留一段夜里的时间给街上的灯火。','绕了点远路，回来时小店的灯还亮着。',{outside:true,hour:2,mark:kind==='heat'?'避开午后':'入夜'});
 }
 put('cover',cover,'tea','找个有遮挡的地方消磨一段时光。',cover+'。'+(kind==='drizzle'?'屋檐的雨滴连成了一串。':'坐了很久才想起来看时间。'),{price:4+seed%6,mark:label,...(id==='gz'?{hour:0}:{})});
 // The two weather activities rotate independently of the town story.
 const skyOut=['soft','grey'].includes(kind);
 for(const n of [turn%2,1-turn%2]){
  put('sky'+kind+n,n?skyB:skyA,skyOut?'camera':'book','今天'+label+'，给自己留一点空闲。',skyLine,
   {outside:skyOut,mark:label,home:+(!skyOut&&has(g,'desk')),dur:n?2:1,price:0});
 }
 if(chapter===0)put('story0',begin,'book','先试一回。住满三晚再来，可以「'+lesson+'」。','第一次'+begin+'，手生得很。有人在纸角留了下次来的时间。',{price:3+seed%5,mark:'初试',chapter});
 if(chapter===1&&d>=3)put('story1',lesson,'chat','还记得上回的「'+begin+'」吗？这次留半天跟着学。','今天'+lesson+'，有人把凳子朝我这边挪了挪。',{dur:2,price:5+seed%7,rel:1,mark:'再访',chapter});
 if(chapter===2&&d>=7&&ready)put('story2',share,'heart','住满一周，跟街坊也来往过两次了。一起做完，留张照片。','大伙儿围着看了好一会儿。我把「'+keepsake+'」带回住处，放在窗边。',{dur:2,price:9+seed%9,rel:2,mark:'留念',chapter});
 if(chapter===3)put('return', '再做'+keepsake,'book','想起当初一起学的日子，自己再做一回。','这次比头一回顺手多了。',{home:+has(g,'desk'),dur:2,price:3,mark:'重温'});
 const place=({dali:'染坊',tea:'茶铺',gz:'彩窗铺',sanyabay:'椰摊',hy:'粄铺',yuxi:'戏社',canton:'茶楼',pottery:'陶坊',spring:'花铺',dai:'夜摊',flower:'花棚',lane:'绣坊',north:'剪纸铺',campus:'书店',island:'船屋',cd:'茶馆',chaoshan:'粿铺',sea:'渔铺',lj:'木版铺',surf:'板店',coconut:'椰摊',haikou:'茶馆',sh:'书摊',teng:'木工铺'})[id]||['小店','街坊铺','巷口小店'][seed%3];
 if(stage>=1){
  const job=turn%2;
  put('help'+job,job?'替'+place+'写招牌':'帮'+place+'理货','chat','住满三晚，店里愿意让你搭把手。认识人，没工钱。','临走时听见一句“明天见”，脚步都慢下来了。',{act:0,rel:1,mark:'搭把手'});
 }
 streetCalendar(g,t,w,put,{id,stage});
}
// A recurring neighbourhood gathering has one day of the local calendar.
// Names and fees are fictional. The same town and date give the same offer.
const streetCircles={
 cloth:['stone garden terraceTown dali lane gz lj north wall pottery teng village','裁一套花样','开手作小摊','带邻居逛工坊','去看新晒的布','挑一块碎花布','看老师傅配色','和街坊摆手作摊','book'],
 lake:['lotus lake spring westlake karst river cq canton hk','给小船画旗','交换渡口故事','约人看倒影','去岸边拍倒影','画一艘纸船','沿岸记录水鸟','认领一段河岸','camera'],
 tide:['artport sanyabay reef surf sea island bay coconut','做海边声音册','约街坊拼船模','给渔灯画海报','沿岸找雨后水洼','给小帆船涂色','借望远镜看船','跟街坊清理海滩','leaf'],
 tea:['cd tea chaoshan yun haikou south hy dai','叠几只茶包','猜一盏茶香','轮流讲茶桌故事','去闻雨后的茶香','写一页茶单','听茶师讲茶','带点心去茶会','tea'],
 hills:['ridge wheat rice terrace plateau forest steppe flower desert','分一包种子','交换草木画','帮邻居做标本','去看雨后的云','描三种叶脉','在路边拍云影','一起认路边草木','hill'],
 music:['loess yuxi hutong','替戏班写节目单','听老票友说戏','和街坊对台词','找雨后屋檐回音','摹一页工尺谱','听一场清唱','帮街坊搭戏台','guitar'],
 books:['rail campus sh city','给旧书包书皮','去听街坊朗读','交换旧地图','找街灯的倒影','拼半页旧海报','听小店夜读','给旧书摊当帮手','book']
};
const circleFor=Object.fromEntries(Object.entries(streetCircles).flatMap(([type,row])=>row[0].split(' ').map(id=>[id,type])));
function streetCalendar(g,t,w,put,context){
 const {id,stage}=context,type=circleFor[id],circle=streetCircles[type];
 const shelter=!streetAccess(w).long;
 const date=dateAt(g,g.day),code=C[g.city][7],marketDay=code%7;
 const pick=(Math.floor(g.day/2)+code)%3;
 const last=g.log.at(-1);
 if(streetAccess(w).short&&w.mm===0&&last?.city===g.city&&!last.transit&&g.day>0&&weather(g.city,g,g.day-1).mm>=1){
  put('break',circle[4],circle[8],'昨天这里下过雨，今天雨歇，留一段出门。','雨停了，路边的水洼里留了一小块天空。',{outside:true,mark:'雨刚停',special:true});
 }
 if(!streetAccess(w).short&&g.day>0&&last?.city===g.city&&!last.transit&&!streetAccess(weather(g.city,g,g.day-1)).short){
  put('inside',circle[5],circle[8],'接连两天不适合远走，用小桌慢慢做一件事。','摊开手边的材料，一忙就是半天，连窗上的雾气都散了。',{dur:2,home:+has(g,'desk'),mark:'屋里过',special:true});
 }
 if(date.getUTCDay()===marketDay){
  const mark='周'+'日一二三四五六'[marketDay];
  if(['tea','cloth','books','music'].includes(type)||!shelter){
   const morning=type==='tea'||type==='cloth',evening=type==='books';
   put('week',circle[6],circle[8],'只在'+mark+'有，'+(stage?'熟客不用再交材料费。':'刚来，付一份材料钱。'),
    '大家把自己的凳子带来，靠墙留着下周再用。',{hour:morning?0:evening?2:1,price:stage?0:7,rel:1,mark:mark+'限定',outside:['lake','tide','hills'].includes(type),special:true});
  }
 }
 if(stage>=2){
  const indoors=['tea','cloth','books','music'].includes(type);
  if(streetAccess(w).long||indoors)put('localDay',circle[7],circle[8],'住够一周，可以给附近的人搭把手。一起忙两个时段，不收钱。','今天有人把一把备用钥匙郑重地交到我手上。',{dur:2,act:1,rel:1,outside:!indoors,mark:'街坊约'});
  put('club'+pick,circle[pick+1],circle[8],'住满一周，熟人带你一起去。','散场时多了几张写有小名的便签。',{dur:2,rel:1,act:1,mark:'一周后'});
 }
 if(stage>=3&&t.met>=2){
  const n=(Math.floor(g.day/3)+code)%3;
  put('host'+n,['请街坊喝茶','给街坊办影展','张罗一桌点心'][n],'heart','住满三周，今天换你张罗。茶钱和点心由你出。','收桌的时候，大家已经约好了下一回。',{dur:2,rel:2,act:1,price:16,mark:'做东'});
 }
 if(stage>=4){
  const n=(date.getUTCDate()+code)%2;
  put('guide'+n,shelter?['给新人写路书','替新邻居画地图'][n]:['带新邻居认路','给新邻居当向导'][n],'map','在这里住满六十晚，轮到你带人熟悉附近了。','“拐过去第三家。”说出口才想起，自己刚来的时候也这样问过。',{outside:!shelter,rel:1,mark:'带新人'});
 }
}

// Ordering is deterministic for the whole day. Never change the menu because
// a preview was opened or an unrelated slot was edited.
function localChoices(g,a,hour=null){
 const t=local(g),{stage,recent}=streetHistory(g,t),kind=streetWeather(today(g));
 const closed=quietWeather(kind);
 const priority=kind==='heat'?['pm','cover','am']:closed||kind==='drizzle'?['cover','walk','am','pm']:['walk','am','trip','pm','cover'];
 const first=priority[(t.days+Math.floor(g.day/5))%priority.length];
 function rank(b){
  const k=b.tag;
  if(b.special)return -12;
  if(b.chapter>0)return -10;
  let n=k===first?0:priority.includes(k)?4+priority.indexOf(k):k.startsWith('sky')?5+b.dur:10;
  if(k==='story0')n=t.days%3===0?1:7;
  if(k==='return')n=4;
  if(k.startsWith('help'))n=stage===1?1:6;
  if(k.startsWith('club')||k==='localDay')n=stage===2?1:6;
  if(k.startsWith('host'))n=stage===3?1:6;
  if(k.startsWith('guide'))n=stage===4?1:6;
  if(recent.has(b.key))n+=7;
  if(hour===b.hour)n-=6;
  return n;
 }
 return Object.values(a).filter(b=>b.nearby&&(hour==null||hour>=g.moving&&fitsSlot(b,hour))).sort((a,b)=>rank(a)-rank(b));
}
function streetHint(g){
 const {id,chapter}=streetHistory(g),t=local(g),row=streets[id];
 if(g.plan?.includes('nb_in_story'+chapter+'_'+id))return ['今晚留个样，住满三晚再来','学完后，住满一周可相聚','今晚会留一张照片'][chapter];
 if(!chapter)return '试试「'+row[5]+'」';
 if(chapter===1&&t.days<3)return '再住 '+(3-t.days)+' 晚 · '+row[6];
 if(chapter===2&&t.days<7)return '再住 '+(7-t.days)+' 晚 · '+row[7];
 if(chapter===2&&t.met<2)return '再来往 '+(2-t.met)+' 天可相聚';
 if(chapter<3)return '接着做 · '+row[chapter+5];
 return '已留念 · '+row[8];
}
function streetGuide(g){
 const t=local(g),{id,chapter}=streetHistory(g),row=streets[id],kind=streetWeather(today(g));
 const access=streetAccess(today(g));
 const reason=!access.open?'，在屋里找点事做。':!access.short?'，赶个早或找个有遮挡的地方。':!access.long?'，适合在附近走走，不排半日远行。':'。';
 return '在'+C[g.city][2]+'共住了 '+t.days+' 晚，和街坊来往过 '+t.met+' 天。'+skyPastimes[kind][0]+reason+
  '　'+row.slice(5,8).map((x,i)=>(i<chapter?'✓ ':'')+x).join(' → ')+
  '。分三天完成，住满 3 晚可再访，满 7 晚且来往过 2 天可一起收尾，留下一张照片。搬回来也能接着做。';
}

'use strict';
// Only display and search use aliases. Saves, geography and weather use the source rows.
const provinceName=p=>p.replace(/(特别行政区|壮族自治区|维吾尔自治区|回族自治区|自治区|省|市)$/,'');
const localRoots={
 '海西蒙古族藏族自治州直辖':'州直辖','神农架林区':'神农架','井陉矿区':'井陉矿区','东乡族自治县':'东乡',
 '鄂温克族自治旗':'鄂温克旗','鄂伦春自治旗':'鄂伦春旗','莫力达瓦达斡尔族自治旗':'莫力达瓦旗',
 '达尔罕茂明安联合旗':'达茂旗','科尔沁左翼中旗':'科左中旗','科尔沁左翼后旗':'科左后旗',
 '科尔沁右翼前旗':'科右前旗','科尔沁右翼中旗':'科右中旗','察哈尔右翼前旗':'察右前旗',
 '察哈尔右翼中旗':'察右中旗','察哈尔右翼后旗':'察右后旗'
};
// Match administrative suffixes only. Protect two-character names such as 芒市 and 赵县.
const autonomy=/(?:朝鲜族|满族|达斡尔族|蒙古族?|回族|哈萨克族?|土家族|苗族|藏族|羌族|彝族|布依族|侗族|哈尼族|壮族|傣族|白族|景颇族|傈僳族|柯尔克孜|畲族|瑶族|各族|仫佬族|毛南族|黎族|仡佬族|水族|纳西族|拉祜族|佤族|布朗族|独龙族|怒族|普米族|裕固族|保安族|东乡族|撒拉族|土族|塔吉克|锡伯)+(?:自治[州县]|区)$/;
function shortName(name){
 if(localRoots[name])return localRoots[name];
 const base=name.replace(autonomy,'');
 if(base!==name)return base;
 return name.replace(/^(.{2,}?)(?:新区|矿区|地区|区|县|市|盟)$/,'$1');
}
function locationParts([p,f,c]){
 const province=provinceName(p),district=shortName(c);
 const flat=p.endsWith('市')||p.endsWith('特别行政区')||p===f;
 const city=flat?'':shortName(f);
 const middle=flat||f===c?'':city===province?f:city;
 const county=middle===district?district+c.slice(-1):district;
 const label=[province,middle,county===province&&!middle?null:county].filter(Boolean).join('-');
 const full=[p,middle?f:'',province===c&&p.endsWith('特别行政区')?'':c].filter(Boolean).join(' · ');
 return {province,city,label,full};
}
const locations=C.map(locationParts);
const place=i=>locations[i].label;
const shortClashes=new Set(),usedLabels=new Set();
for(const {label} of locations){
 if(usedLabels.has(label))shortClashes.add(label);
 usedLabels.add(label);
}
for(const [i,row] of locations.entries()){
 const [p,f,c]=C[i];
 if(shortClashes.has(row.label))row.label+=c.slice(-1);
 const alias=f.endsWith('自治州')?row.city+'州':f;
 row.search=[p+f+c,p+c,row.label.replaceAll('-',''),row.province+shortName(c),alias+shortName(c),C[i][7]].join('|');
}
const searchTokens=q=>q.trim().split(/[\s/·.，,、—–－>-]+/).filter(Boolean);
const matchesPlace=(i,words)=>words.every(word=>locations[i].search.includes(word)
 ||VIEWS[i][2]?.title.includes(word)||VIEWS[i][2]?.winter?.title.includes(word));

'use strict';
// Local game rules for a mainland traveller. Weather year does not select legal policy.
const regions={hk:'香港',mo:'澳门',tw:'台湾',isles:'三沙'};
const zone=i=>({'香港特别行政区':'hk','澳门特别行政区':'mo','台湾省':'tw'})[C[i]?.[0]]||(C[i]?.[1]==='三沙市'?'isles':'');
const visitor=z=>z==='hk'||z==='mo';
const browseOnly=i=>['tw','isles'].includes(zone(i));
const processing=10,validDays=90,visitDays=7;
const exitCities={hk:findCity('罗湖区'),mo:findCity('香洲区'),tw:findCity('思明区')};
function emptyPapers(){return {booklet:false,tickets:{},fees:[],stay:null}}
function upgradePapers(v){
 if(!v.papers){
  v.papers=emptyPapers();
  const z=zone(v.city);
  if(z&&!v.ended)v.papers.stay={zone:z,end:Math.min(yearDays(v),Math.max(v.lease?.end||0,v.day+visitDays)),legacy:true};
 }
 return v;
}
const permitPrice=s=>15+(s.papers.booklet?0:60);
function statusFor(s,z){
 const t=s.papers.tickets[z];
 if(!t)return 'none';
 return s.day<t.ready?'waiting':s.day<t.until?'ready':'expired';
}
const nightsHere=s=>s.papers.stay?Math.max(0,s.papers.stay.end-s.day):Infinity;
const mustLeave=s=>!s.ended&&nightsHere(s)===0;
const issuedNow=s=>Object.values(s.papers.tickets).filter(t=>t.ready===s.day);
const preTrip=(s,i)=>!s.chosen&&!s.day&&s.prepared===zone(i)&&visitor(zone(i));
function visitLimit(s,i){
 const z=zone(i);
 if(!z)return Infinity;
 if(!visitor(z)||s.withCat)return 0;
 if(s.papers.stay?.zone===z)return nightsHere(s);
 return (preTrip(s,i)||statusFor(s,z)==='ready')?visitDays:0;
}
// Keep enough cash for an affordable mainland room, luggage and a ride out.
function travelReserve(s,i=s.city){
 const z=zone(i),to=exitCities[z];
 if(!visitor(z)||s.papers.stay?.legacy&&z===s.papers.stay.zone)return 0;
 return routes(s,i,to)[0].total+rent(to,0)+dailyBudget(to);
}
function filePossible(s,i){
 const z=zone(i);
 if(s.withCat||!visitor(z)||s.ended||s.moving||zone(s.city)||s.day+processing>=yearDays(s))return false;
 return ['none','expired'].includes(statusFor(s,z))&&s.money>=permitPrice(s)+(s.city<0?0:dailyBudget(s.city)+rentDue(s));
}
function payPapers(s,i,early){
 const price=permitPrice(s);
 s.money-=price;s.spent.证件=(s.spent.证件||0)+price;
 s.papers.booklet=true;
 s.papers.fees.push({day:s.day,i,price,early});
}
function filePermit(s,i){
 const z=zone(i);
 if(!filePossible(s,i))return false;
 if(!s.chosen&&s.day===0){
  s.prepared=z; // Quote only. No change to the old save or actual cash until arrival.
  return true;
 }
 payPapers(s,i,false);
 const ready=s.day+processing;
 s.papers.tickets[z]={i,ready,until:Math.min(yearDays(s),ready+validDays)};
 return true;
}
function enterArea(s,i){
 const z=zone(i),p=s.papers;
 if(preTrip(s,i))payPapers(s,i,true);
 delete s.prepared;
 if(!z){p.stay=null;return}
 if(p.stay?.zone===z)return;
 delete p.tickets[z];
 p.stay={zone:z,end:Math.min(s.day+visitDays,yearDays(s))};
}
function validPapers(s){
 if(!s.papers)return false;
 const p=s.papers,v=p.stay,num=Number.isInteger;
 if(typeof p.booklet!=='boolean'||!Array.isArray(p.fees)||!p.tickets||typeof p.tickets!=='object'||s.prepared!=null)return false;
 if(!p.fees.every((r,j)=>num(r.i)&&visitor(zone(r.i))&&num(r.day)&&r.day>=0&&r.day<=s.day&&r.price===(j?15:75)&&typeof r.early==='boolean'))return false;
 if((s.spent.证件||0)!==p.fees.reduce((n,v)=>n+v.price,0)||p.booklet!==!!p.fees.length)return false;
 for(const [z,t] of Object.entries(p.tickets)){
  if(!visitor(z)||!t||!num(t.i)||zone(t.i)!==z||!num(t.ready)||t.ready>=yearDays(s)||t.until!==Math.min(yearDays(s),t.ready+validDays)||
     !p.fees.some(r=>!r.early&&r.i===t.i&&r.day+processing===t.ready))return false;
 }
 if(!v)return !zone(s.city)||s.ended;
 return !!zone(s.city)&&v.zone===zone(s.city)&&num(v.end)&&v.end>=s.day&&v.end<=yearDays(s)&&(!s.lease||s.lease.end<=v.end)&&
  (v.legacy===true||visitor(v.zone)&&v.end<=s.day+visitDays&&p.booklet&&!p.tickets[v.zone]);
}

'use strict';
// One snapshot, independent of the historical weather year. The build checks all area keys.
const unitRent=(i,r)=>roomAt(i,r).area<40&&COSTS[i].small||COSTS[i].unit;
// Residents' total spending includes housing. Use its relative level only.
const dailyBudget=i=>Math.round(50*(COSTS[i].daily/70)**.72);
const localPrice=(i,base)=>Math.round(base*dailyBudget(i)/50);
function rateFor(i,r,k){
 const base=unitRent(i,r)*roomAt(i,r).area/30;
 const month=Math.round(base),quarter=Math.min(month-1,Math.round(base*.93));
 return [Math.round(base*1.6+dailyBudget(i)*.5),Math.round(base*1.28+dailyBudget(i)*.2),
         month,quarter,Math.min(quarter-1,Math.round(base*.85))][k];
}
const rent=(i,r)=>rateFor(i,r,0);
// Only used to validate the prepaid amount of a lease in an older save.
function previousRate(i,r,k){
 const old=[30,49,39,62,94][r]+Math.floor(rand(C[i][7]+91)*13)-5+
  (/北京|上海|深圳|广州|杭州|三亚/.test(C[i][0]+C[i][1])?21:0);
 return Math.round(old*[100,88,76,68,60][k]/100);
}
const canBuy=(s,key,used=false)=>s.money>=(used?usedPrice(key):gear[key][1])+living(s)+rentDue(s)+
 travelReserve({...s,bag:[...s.bag,key]});

// Each piece is shipped separately. The ordinary suitcase travels with the player.
function cargo(bag){
 let weight=0,billed=0,packing=0,handling=0;
 for(const id of bag){
  const [kg,x,y,z,pack,carry]=gear[id][2];
  weight+=kg;billed+=Math.ceil(Math.max(kg,x*y*z/6000));packing+=pack;handling+=carry;
 }
 return {weight,billed,packing,handling,pieces:bag.length};
}
const ways={petVan:'宠物专车联程',car:'打车换房',van:'搬家车',bus:'城际客运',rail:'铁路联程',air:'飞机联程',port:'口岸接驳',boat:'车船联程'};
const bridge=i=>C[i][1]==='珠海市'||zone(i)==='mo';
const ferryArea=i=>['嵊泗县','长海县'].includes(C[i][2])?C[i][2]:C[i][0]==='海南省'?'海南':'';
const railSamples=[
 // Endpoints of specific reference corridors, not fares for arbitrary counties.
 [[110101,110102,110105,110106,110108],[310101,310104,310105,310106,310107,310112],1318,598],
 [[110101,110102,110105,110106,110108],[440103,440104,440105,440106,440111,440113],2298,865],
 [[530102,530103,530111,530112,530114],[532801],null,182]
];
function connector(i,kind){
 const distance=COSTS[i][kind],km=Math.max(2,Math.round(distance*1.32));
 const local=(dailyBudget(i)/50)**.45;
 // Local ride to a stop, then a shared shuttle for distant terminals.
 const fee=Math.round((11+Math.min(30,km)*1.65+Math.max(0,km-30)*.57)*local);
 return {km,fee};
}
const roadNights=hours=>hours?Math.floor((hours-1)/24):0;
function travelSlots(hours){
 const h=hours-24*roadNights(hours);
 return h<=4?1:h<=8?2:3;
}
function routeTime(x){
 const n=roadNights(x.hours);
 return n?n+' 整天 ＋ '+travelSlots(x.hours)+' 段':x.time+' 段';
}
function routes(s,from,to){
 const km=dist(from,to),p=C[from],q=C[to],z1=zone(from),z2=zone(to);
 const cross=z1!==z2&&(visitor(z1)||visitor(z2));
 const a=ferryArea(from),b=ferryArea(to),islands=a===b?[]:[a,b].filter(Boolean);
 // Model the two shores as a corridor, not a train running across the bay.
 const south=c=>c[1]==='烟台市'||c[1]==='威海市';
 const bohai=p[1]==='大连市'&&south(q)||q[1]==='大连市'&&south(p);
 const crossings=islands.length+Number(bohai),airCrossings=islands.filter(x=>x!=='海南').length;
 const byBridge=(z1==='hk'&&bridge(to))||(z2==='hk'&&bridge(from));
 const terrain=[p,q].some(c=>/西藏|云南|贵州|四川|重庆|青海|新疆/.test(c[0]));
 const road=Math.max(5,Math.round(km*(terrain?1.38:1.24)));
 const bag=cargo(s.bag),local=(dailyBudget(from)*dailyBudget(to)/2500)**.22;
 const list=[],date=dateAt(s,s.day),peak=[1,2,7,8].includes(date.getUTCMonth()+1)||(date.getUTCMonth()===9&&date.getUTCDate()<=7);
 const remote=/西藏|新疆/.test(p[0]+q[0])&&p[0]!==q[0];
 const shippingRate=cross?11:remote?7:p[0]===q[0]?2.6:road<800?3.6:road<1800?4.6:5.6;
 const freight=bag.pieces?Math.ceil((bag.billed-3*bag.pieces)*shippingRate+bag.pieces*(cross?45:remote?32:p[0]===q[0]?16:24)):0;
 const packing=bag.packing,handling=Math.round(bag.handling*local);
 function add(mode,distance,hours,ticket,{start=0,end=0,fees=0,transfer=0,firstKm=0,lastKm=0,delivery=freight,sample=false,ferries=0}={}){
  const fare=ticket+start+end+fees+transfer,boxes=packing+handling+delivery;
  const hoursTotal=Math.ceil(hours+bag.pieces*.25+(bag.handling?1:0));
  list.push({mode,distance,hours:hoursTotal,time:hoursTotal<=4?1:hoursTotal<=8?2:3,
   ticket,start,end,fees,transfer,firstKm,lastKm,delivery,packing,handling,billed:bag.billed,pieces:bag.pieces,
   ...(ferries?{ferries,viaPort:cross&&mode!=='air'}:{}),...(bohai&&mode!=='air'?{bohai:true}:{}),sample,fare,boxes,total:fare+boxes});
 }
 if(!cross&&!crossings&&road<=130){
  const van=!!bag.pieces;
  const price=van?38+Math.max(0,road-5)*3:16+Math.max(0,road-3)*2.7;
  add(van?'van':'car',road,1+road/43,Math.round(price*local),{delivery:0});
 }
 const port=cross?(byBridge?58:35):0,boat=55; // Per simulated crossing, not a live fare.
 if(cross&&road<=145){
  add('port',road,2.4+road/45,port,{start:localPrice(from,13),end:localPrice(to,13),transfer:Math.round(Math.max(0,road-(byBridge?56:25))*.45)});
 }else{
  if(road<=430&&from!==to&&(road>34||crossings)){
   add(crossings?'boat':'bus',road,1.4+road/63+crossings*1.5,Math.max(15,Math.round(Math.max(0,road-35*crossings)*.32)),
    {start:localPrice(from,12),end:localPrice(to,12),transfer:boat*crossings+port,ferries:crossings});
  }
  const railA=connector(from,'rail'),railB=connector(to,'rail'),access=railA.km+railB.km;
  const sample=railSamples.find(([a,b])=>a.includes(+p[7])&&b.includes(+q[7])||b.includes(+p[7])&&a.includes(+q[7]));
  if(road>105&&access<road*.8&&Math.max(railA.km,railB.km)<380){
   let railRoad=road;
   if(bohai){
    // County points near Yingkou, Jinzhou, Shanhaiguan, Tianjin and Jinan.
    // Apply the existing detour factor to the polyline, in either direction.
    const [northEnd,southEnd]=south(q)?[from,to]:[to,from];
    const path=[northEnd,...['站前区','太和区','山海关区','滨海新区','历下区'].map(findCity),southEnd];
    railRoad=1.24*path.slice(1).reduce((sum,v,i)=>sum+dist(path[i],v),0);
   }
   const lineKm=sample?.[2]||Math.max(60,Math.round(railRoad-.48*access));
   const ticket=sample?.[3]||Math.round(.46*Math.min(1000,lineKm)+.34*Math.max(0,lineKm-1000));
   add('rail',lineKm,1.15+access/42+lineKm/(terrain?145:205)+islands.length*2+Number(cross)*1.3,ticket,
    {start:railA.fee,end:railB.fee,firstKm:railA.km,lastKm:railB.km,transfer:boat*islands.length+port,ferries:islands.length,sample:!!sample});
  }
  const airA=connector(from,'air'),airB=connector(to,'air'),shuttle=airA.km+airB.km;
  if(km>=460&&shuttle<km*.95){
   const airKm=Math.round(km*1.06);
   const ticket=10*Math.round((220+airKm*.36)*(peak?1.15:1)/10);
   add('air',airKm,3+shuttle/46+airKm/730+Number(cross)+airCrossings*1.5,ticket,
    {start:airA.fee,end:airB.fee,firstKm:airA.km,lastKm:airB.km,fees:airKm<=800?90:110,transfer:boat*airCrossings,ferries:airCrossings});
  }
 }
 if(!list.length)add(crossings?'boat':'bus',road,2+road/58+crossings*1.5,Math.round(road*.36),{start:25,end:25,transfer:boat*crossings+port,ferries:crossings});
 return (s.withCat?catRoutes(list,s,from,to):list).sort((a,b)=>Number(!!a.blocked)-Number(!!b.blocked)||a.total-b.total);
}
function quote(s,i,r,mode){
 const first=!s.day&&!s.chosen,km=first?0:dist(s.city,i),stay=!first&&i===s.city&&s.room===r;
 let options=first||stay?[]:routes(s,s.city,i);
 // A pet reservation may move the flight across a seasonal fare boundary.
 if(s.withCat&&options.length){
  options=options.map(x=>{
   const wait=catWait(s,i,x);
   const fare=x.mode==='air'&&wait?routes({...s,day:s.day+wait},s.city,i).find(y=>y.mode==='air'):x;
   return {...fare,wait};
  }).sort((a,b)=>Number(!!a.blocked)-Number(!!b.blocked)||a.total-b.total);
  const booking=s.catBooking;
  if(booking?.to===i){
   const selected=options.findIndex(x=>x.mode===booking.mode);
   if(selected>0)options.unshift(...options.splice(selected,1));
  }
 }
 const route=mode?options.find(x=>x.mode===mode):options[0];
 return {km,time:0,fare:0,boxes:0,total:0,night:rent(i,r),stay,first,options,route,...route,validMode:!route?.blocked&&(!mode||!!route)};
}

'use strict';
// The personal cat is a year-long choice. Local pets remain indexed by town.
const catCosts={daily:12,kit:200,clean:120};
const catDay=s=>s.withCat?catCosts.daily:0;
const living=(s,i=s.city)=>dailyBudget(i)+catDay(s);
const canHost=(s,r)=>!s.withCat||[1,2,4,5].includes(r);
const cheapestRoom=s=>s.withCat?2:0;
const catSettling=s=>!!s.withCat&&s.stay<3;
// 2025 pilot same-train fare table, not a live quote (see 价格与搬家说明.md).
const railCatRate=km=>km<=1000?360:km<=1500?460:km<=2000?660:860;
// Directional historical examples, never live seat inventory. See 价格与搬家说明.md.
const petServices=[
 ['rail','北京市','上海市','G119','北京南 → 上海虹桥','2025-04'],
 ['rail','北京市','济南市','G119','北京南 → 济南西','2025-04'],
 ['rail','上海市','北京市','G670','上海虹桥 → 北京南','2026-04'],
 ['rail','上海市','杭州市','G255','上海南 → 杭州东','2026-04'],
 ['rail','上海市','南京市','G16','上海站 → 南京南','2026-04'],
 ['rail','上海市','厦门市','G259','上海虹桥 → 厦门北','2026-04'],
 ['rail','上海市','广州市','G1301','上海虹桥 → 广州南','2026-04'],
 ['air','武汉市','银川市','MU2583','武汉 → 银川','2026-01'],
 ['air','南昌市','上海市','MU9028','南昌 → 上海浦东','2025-07'],
 ['air','沈阳市','深圳市','CZ6311','沈阳 → 深圳','2025-07']
];
function petExample(from,to,mode){
 const at=(i,name)=>C[i][0]===name||C[i][1]===name;
 return petServices.find(r=>r[0]===mode&&at(from,r[1])&&at(to,r[2]));
}
function petKey(from,to,x,day){
 const code=petExample(from,to,x.mode)?.[3]||'sim';
 return [from,to,x.mode,code,day].join('/');
}
function catRoutes(list,s,from,to){
 // Normal buses and shared rides are replaced by a dedicated road transfer.
 const options=list.filter(x=>!['port','boat','bus'].includes(x.mode));
 if(!options.length)options.push({...list[0],mode:'petVan'});
 // Without a matching service a road move can still be made directly, at a price.
 if(s.sampleOnly&&!options.some(x=>['car','van','petVan'].includes(x.mode)||petExample(from,to,x.mode))&&
    !list.some(x=>x.bohai)&&!ferryArea(from)&&!ferryArea(to)&&!zone(from)&&!zone(to)){
  const d=Math.ceil(dist(from,to)*1.38),base=list[0],ticket=Math.round(d*.42+45);
  const fare=ticket;
  options.push({...base,mode:'petVan',distance:d,hours:Math.ceil(d/55)+2,ticket,start:0,end:0,fees:0,
   firstKm:0,lastKm:0,transfer:0,bohai:false,sample:false,ferries:0,fare,total:fare+base.boxes});
 }
 return options.map(x=>{
  const flight=x.mode==='air',rail=x.mode==='rail',direct=x.mode==='car'||x.mode==='van';
  const lead=flight?3:rail?2:direct?0:1;
  const petRide=rail?railCatRate(x.distance):flight?Math.round(480+x.distance*.16):
    direct?80:Math.max(150,Math.round(x.distance*1.9));
  const petService=lead?150:0,clean=catCosts.clean,hours=x.hours+(direct?1:3);
  const pet=petRide+petService+clean;
  const example=petExample(from,to,x.mode),unknown=(flight||rail)&&!example||!!x.ferries;
  return {...x,blocked:!!(s.sampleOnly&&unknown),service:example?.[3]||'',petRide,petService,clean,lead,pet,hours,time:hours<=4?1:hours<=8?2:3,total:x.total+pet};
 });
}
function catWait(s,to,route){
 if(!s.withCat||!route?.lead)return 0;
 const b=s.catBooking;
 if(!b||b.to!==to||b.mode!==route.mode||b.ready==null||b.ready<s.day)return route.lead+Number(!!s.moving);
 if(b.serviceKey!=null&&b.serviceKey!==petKey(s.city,to,route,b.ready)||s.sampleOnly&&!b.serviceKey)return route.lead;
 return Math.max(0,b.ready-s.day);
}
function planCat(s,to,room,term,mode,slot){
 if(!s.withCat||!s.chosen||s.ended||s.moving||!Number.isInteger(slot)||slot<0||slot>2||
    !C[to]||zone(to)||!terms[term]||!canHost(s,room))return false;
 const q=quote(s,to,room,mode);
 if(!q.validMode||q.blocked||!q.route?.lead||s.day+q.wait+roadNights(q.hours)+nights(s,term)>yearDays(s))return false;
 const b=s.catBooking;
 if(b?.ready!=null&&b.to===to&&b.mode===mode)return false;
 const catBooking={to,room,term,mode,ready:null,serviceKey:petKey(s.city,to,q,s.day+q.wait)};
 const plan=editPlan({...s,catBooking},slot,'prepareCat');
 if(!plan)return false;
 s.catBooking=catBooking;applyPlan(s,plan);
 return true;
}
function cancelCat(s){
 if(!s.catBooking)return false;
 if(s.catBooking.ready==null)s.plan=s.plan.map(k=>k==='prepareCat'?'rest':k);
 delete s.catBooking;
 return true;
}
function confirmCat(s){
 const b=s.catBooking;
 if(b?.ready!=null&&b.ready<=s.day){delete s.catBooking;return}
 if(b&&b.ready==null){
  if(s.plan.includes('prepareCat'))b.ready=s.day+quote(s,b.to,b.room,b.mode).lead;
  else delete s.catBooking;
 }
}
function validCat(s){
 if(s.sampleOnly!=null&&typeof s.sampleOnly!=='boolean')return false;
 if(s.withCat!=null&&typeof s.withCat!=='boolean')return false;
 if(!s.withCat)return s.catBooking==null;
 if(!canHost(s,s.room)||zone(s.city))return false;
 const b=s.catBooking;
 if(!b)return true;
 if(![b.to,b.room,b.term].every(Number.isInteger)||!C[b.to]||zone(b.to)||!canHost(s,b.room)||!terms[b.term])return false;
 const route=routes(s,s.city,b.to).find(x=>x.mode===b.mode);
 return !!route?.lead&&!route.blocked&&(b.serviceKey==null&&!s.sampleOnly||b.serviceKey===petKey(s.city,b.to,route,b.ready??s.day+route.lead))&&(b.ready===null||Number.isInteger(b.ready)&&b.ready>=s.day&&b.ready<=s.day+route.lead&&b.ready<yearDays(s));
}
function petStoryHere(s){
 // Earlier saves allowed neighbors' pets in every town.
 const t=local(s);
 return s.withCat==null&&(s.legacyPetTown==null||s.legacyPetTown===s.city)||!!t.pet||s.city===firstTown(s)||rand(+C[s.city][7]^s.seed)<.34;
}

'use strict';
function suggest(s){
 if(s.ended||s.day>=yearDays(s))return [];
 const a=actions(s),p=s.moving?['travel',...Array(s.moving-1).fill('.')]:[];
 const put=k=>{if(a[k]&&(!a[k].morning||!p.length)&&p.length+a[k].dur<=3&&!p.includes(k)){p.push(k);if(a[k].dur===2)p.push('.')}};
 const food=a.gas?'gas':a.induction?'induction':'clay';
 if(s.settle)put('unpack');
 if(a.airRoom&&!p.length&&s.style!=='friends'&&s.day%2===0)put('airRoom');
 if(s.busy)put('rest');
 const indoorDay=quietWeather(streetWeather(today(s)));
 const leisure=['bike','pc','piano','light','hike','read'].filter(k=>a[k]&&(!indoorDay||!outsideAction(k)));
 if(s.style==='hobby'){
  // Automatic days never take a paid job or accept a social invitation.
  const free=['pc','postcard','bike','piano','light','marketRide','guitar','localHobby'].filter(k=>a[k]&&
   (!a[k].morning||!p.length)&&(!indoorDay||!outsideAction(k))&&a[k].eq!==0&&!s.log.at(-1)?.plan.includes(k));
  const available=free.filter(k=>p.length+a[k].dur<=3);
  const hobby=available[s.day%available.length];
  if(hobby)put(hobby);
  else if(s.day%2)put('read');
  if(p.length===1&&local(s).days)put('chat');
  put(food);
  if(p.length===2&&local(s).days)put('chat');
 }else if(s.style==='friends'&&local(s).days){
  if(!indoorDay)put('talk');
  if(!p.includes('talk'))put(s.day%2||!a.cat?'chat':'cat');
  put(food);
  if(!p.includes('talk'))put('walk');
 }
 else if(s.style==='cook'&&a.clay)put('clay');
 if(!p.length&&s.style==='slow'&&[1,3,6].includes(s.day%7)){
  put('walk');put(s.day%2?'sketch':'rest');
 }
 if(!p.length)put(leisure[s.day%leisure.length]);
 if(p.length===1&&s.style==='slow')put(s.day%2?'walk':'sketch');
 if(s.style!=='friends'&&s.style!=='cook'&&s.stay%3===2)put(s.day%2&&a.cat?'cat':'chat');
 put(food);
 for(const k of local(s).days?['chat','walk','sketch']:['walk','sketch','rest'])put(k);
 // A routine may explore for free. Never spend, make promises, or advance
 // a workshop without an explicit choice. Weekly appointments have priority.
 const slot=p.includes('walk')?p.indexOf('walk'):!s.stay?p.indexOf('sketch'):-1;
 if(slot>=0){
  const free=Object.values(a).filter(b=>b.nearby&&!b.cost&&!b.rel&&b.dur===1&&fitsSlot(b,slot));
  const trip=free.find(b=>b.tag==='walk'),inside=free.find(b=>b.tag.startsWith('sky')&&!outsideAction(b.key));
  const weatherChoice=indoorDay||today(s).mm>=1?inside||trip:trip||inside;
  if(weatherChoice)p[slot]=weatherChoice.key;
  else if(indoorDay&&p[slot]==='walk')p[slot]='rest';
 }
 return followWeek(s,a,p);
}
const startOf=(p,i)=>p[i]==='.'?startOf(p,i-1):i;
// Preserve unaffected time slots. A pending task only exists while it occupies a slot.
function applyPlan(s,plan){
 s.plan=plan;
 if(!plan.includes('invite')){delete s.inviteGuitar;delete s.keptArrival}
 if(s.catBooking?.ready===null&&!plan.includes('prepareCat'))delete s.catBooking;
}
function validPlan(s,menu){
 const p=s.plan;
 if(!Array.isArray(p)||p.length!==3)return false;
 const a=menu||actions(s),seen=new Set();
 for(let i=0;i<3;){
  const k=p[i];
  if(!Object.hasOwn(a,k)||!fitsSlot(a[k],i)||(k==='travel')!==(i===0&&s.moving>0)||
    k!=='rest'&&seen.has(k)||k==='invite'&&a[k].id==='duet'&&!owns(s,'guitar'))return false;
  for(let j=1;j<a[k].dur;j++)if(p[i+j]!=='.')return false;
  seen.add(k);i+=a[k].dur;
 }
 if(p.filter(isPost).length>1||p.filter(supperKey).length>1||p.some(k=>supperKey(k)&&usesPot(k))&&p.filter(usesPot).length>1)return false;
 return !seen.has('prepareCat')||s.catBooking?.ready===null;
}
function editPlan(s,i,k,menu){
 const a=menu||actions(s),p=s.plan.slice(),b=a[k];if(!Number.isInteger(i)||!fitsSlot(b,i)||k==='travel'||i<s.moving)return null;
 const erase=j=>{const h=startOf(p,j),n=a[p[h]].dur;p.fill('rest',h,h+n)};
 for(let j=i;j<i+b.dur;j++)erase(j);
 for(let n=0;n<p.length;n++){
  if(isPost(k)&&isPost(p[n])||supperKey(k)&&supperKey(p[n])||usesPot(k)&&usesPot(p[n])&&(supperKey(k)||supperKey(p[n])))erase(n);
 }
 if(k!=='rest'&&p.includes(k))erase(p.indexOf(k));
 p[i]=k;if(b.dur===2)p[i+1]='.';
 return p;
}
// A day stands on its own. Only the last two unadjusted experiences affect today's outlook.
const happyLine=60;
const happyDay=r=>r.win??(r.score>=5);
const outdoorKeys=['walk','hike','bike','marketRide','talk','bus'];
function weatherMarks(w,outside){
 const temp=Math.max(0,11-Math.ceil(Math.max(0,20-w.hi,w.hi-28)*1.12)-Number(w.lo<4||w.lo>23)*2);
 const rain=w.mm<.5?6:w.mm<5?5:w.mm<10?3:w.mm<25?1:0;
 const humidity=w.rh<22||w.rh>=92||w.hi>=30&&w.rh>=80?0:w.rh<35||w.rh>=80?1:w.rh>72?2:3;
 const sun=w.sun<1?0:w.sun<2?1:w.sun<3?2:w.sun<4?3:(w.hi>31&&w.sun>=6?1:4);
 const wind=w.wind>=7?0:w.wind>=4?1:w.wind<.6&&w.hi>=28?1:w.wind<1?2:3;
 const air=w.aqi===null?null:w.aqi<=50?3:w.aqi<=100?2:w.aqi<=150?0:-2;
 const exposure=outside?-(Number(w.wind>=5)*2+Number(w.aqi>100)*2+Number(w.mm>=10)*2):0;
 const total=temp+rain+humidity+sun+wind+exposure;
 // Do not treat missing air as either clean or polluted. Reweight the remaining inputs.
 return {temp,rain,humidity,sun,wind,air,exposure,points:Math.max(0,air===null?Math.round(total*30/27):total+air)};
}
function recentMood(log,end=log.length){
 let v=0;
 for(let j=1;j<=2;j++){
  const r=log[end-j];if(!r||r.base==null)continue;
  v+=(3-j)*(r.base>=63?1:r.base<45?-1:0);
 }
 return v;
}
const baseValue=(p,sky)=>sky+p[1]*8+p[2]*9+p[3]*9+p[4]*6+p[5]*8;
function oneDay(s,plan,w,pts){
 const skyPoints=s.moving===3?0:weatherMarks(w,plan.some(outsideAction)).points;
 const base=baseValue(pts,skyPoints),recent=s.moving===3?0:recentMood(s.log);
 const score=s.moving===3?0:Math.max(0,Math.min(100,base+recent));
 return {base,score,skyPoints,recent,win:score>=happyLine};
}
// The old carry calculation is used only to verify already written, immutable history.
const moodScale=g=>g.moodScale===5?5:3;
const moodUnits=(score,width)=>Math.max(0,Math.min(width,score-(width===5?2:3)));
function validMood(log,wins,width,from=log.length){
 if(!Number.isInteger(from)||from<0||from>log.length)return false;
 let carry=0,count=0,modern=false;
 for(let n=0;n<log.length;n++){
  const row=log[n];
  if(n>=from){
   const {skyPoints,base,recent,score}=row,road=row.moving===3;
   if(!Number.isInteger(skyPoints)||skyPoints<0||skyPoints>30||row.carryMood!=null||
    recent!==(road?0:recentMood(log,n))||base!==baseValue(row.pts,skyPoints)||
    score!==(road?0:Math.min(100,Math.max(0,base+recent)))||road&&skyPoints||
    row.win!==(score>=happyLine))return false;
  }else if(row.base!=null||row.score>9)return false;
  else if(row.win==null){
   if(modern||row.carryMood!=null||width===5)return false;
  }else{
   modern=true;const units=carry+moodUnits(row.score,width);
   if(row.win!==(units>=width)||row.carryMood!==units%width)return false;
   carry=units%width;
  }
  count+=Number(happyDay(row));
 }
 return count===wins;
}
function evaluate(s,plan=s.plan,menu){
 const a=menu||actions(s),w=today(s),list=plan.filter(k=>k!=='.').map(k=>a[k]);
 const high=k=>Math.max(0,...list.map(v=>v[k]||0)),sum=k=>list.reduce((n,v)=>n+(v[k]||0),0);
 const {home,note:homeNote}=roomExperience(s,w,list,plan);
 let wx=s.moving===3?0:feel(w),rel=high('rel'),act=high('act'),eq=high('eq'),pen=+!!s.settle;
 // A walk and time to sketch or unwind make one long leisure activity.
 if(act===1&&plan.some(localWalk)&&(plan.includes('sketch')||plan.includes('rest')))act=2;
 const streak=lingeringWeather(s,w);
 const tired=!!streak&&!plan.some(k=>weatherCare.includes(k));
 if(tired)wx--;
 const worried=catSettling(s)&&!plan.includes('myCat');
 if(worried)pen++;
 // A busy day affects the next sustained activity, never an ordinary meal or greeting.
 const impaired=s.busy&&(act===2&&high('act')<2?!plan.includes('rest'):list.some((v,j)=>(v.act===2||v.rel===2)&&!list.slice(0,j).some(b=>b.key==='rest')));
 if(impaired){if(act===2)act--;else rel--}
 const pts=[wx,home,rel,act,eq,-pen];
 const work=list.reduce((n,v)=>n+(v.pay?v.dur:0),0),income=sum('pay'),night=rentDue(s),food=dailyBudget(s.city)-high('meal'),extra=sum('cost');
 const catCare=catDay(s),cost=night+food+extra+catCare,net=cost-income,can=!mustLeave(s)&&s.money>=net+travelReserve(s);
 const hit=a.invite&&plan.includes('invite')?a.invite:null;
 const supper=list.find(v=>v.cat==='灶边');
 const post=list.find(v=>v.cat==='寄信');
 const nearby=list.find(v=>v.chapter!=null)||list.find(v=>v.tag==='scene')||list.find(v=>v.nearby);
 const main=hit||supper||post||nearby||plan.includes('chat')&&!knowsAunt(local(s))&&a.chat||a.myCat&&plan.includes('myCat')&&a.myCat||list.find(b=>b.pic&&b.eq)||list.find(b=>b.dur===2&&b.line)||list.find(b=>b.pic)||list.find(b=>b.line);
 let line=main?.line||daily(s)[1];
 if(!hit&&!supper&&s.log.slice(-4).some(r=>r.line===line)){
  const town=C[s.city][2],notes=[
   '刚来的时候还得看地图。今天顺着饭香，就走回了家。',
   '今天在'+town+'，留了一点时间给自己。',
   '听得出楼道里的脚步声了。两下轻、一下重，隔壁回来了。',
   '楼下的小店已经认得你了。有人隔着马路也朝你点了点头。',
   '从前要翻来覆去才睡着，现在枕头上有熟悉的味道。',
   '没赶着去下一站，刚好碰见傍晚窗外最漂亮的一刻。'];
  if(w.mm>=1)notes.push('水沿着屋檐滴下来，一滴一滴，把窗边的安静拉得很长。');
  if(w.hi<8)notes.push('掀开被子，热水袋还有一点温度。');
  const visible=notes.filter((x,i)=>(s.stay>=3||![0,2,4].includes(i))&&(i!==3||local(s).met>=2)&&!s.log.slice(-4).some(r=>r.line===x));
  line=visible[Math.floor(rand(s.day+s.seed+15)*visible.length)]||line;
 }
 if(s.moving===3)line='车窗外的灯慢慢亮起来。今晚睡在'+C[s.city][2]+'。';
 else if(work>=2&&!hit&&!supper)line='合上电脑时，窗外的天色已和开工时不同。';
 else if(impaired&&!hit&&!supper)line='手边做着别的事，心里还在琢磨昨天那份活。';
 return {w,pts,supper,post,nearby,catCare,worried,streak,tired,...oneDay(s,plan,w,pts),homeNote,work,income,night,food,extra,cost,net,can,impaired,line,hit,pic:main?.pic,carry:work>=2||!!(work&&s.log.at(-1)?.work)};
}
function addPhoto(s,pic,line){
 if(s.photos.some(p=>p.d===s.day&&p.pic===pic&&p.city===s.city&&(!viewPic(pic)||p.room===s.room)))return false;
 s.photos.push({d:s.day,pic,city:s.city,line,room:s.room});return true;
}
// The booking covers the complete journey. Advance only full days at confirmation.
function roadDay(s,to,q,n){
 const food=dailyBudget(s.city),catCare=catDay(s),cost=food+catCare;
 s.spent.生活+=food;if(catCare)s.spent.养猫+=catCare;
 s.money-=cost;
 const text=['把箱子靠在脚边，车窗外的灯一盏盏往后退。','醒来时，外面的山已经换了模样。','把最后一块饼干掰开，路的那一头越来越近了。'];
 s.log.push({d:s.day,city:s.city,to,room:s.room,transit:true,plan:['travel','.','.'],names:['全天赶路','',''],
  night:0,catCare,leaseType:0,score:0,win:false,recent:0,skyPoints:0,base:0,pts:[0,0,0,0,0,0],
  line:text[Math.min(n,2)]+'离'+C[to][2]+'还有约 '+(q.hours-24*(n+1))+' 小时。',cost,food,income:0,work:0,moving:3,balances:s.money,pic:scene(s)});
 receivePost(s);s.day++;s.busy=false;
}
function sleep(s){
 if(s.ended)return false;
 // Resolve offers once per day. No state is shared across edits or nights.
 const a=actions(s);
 if(!validPlan(s,a))return false;
 const v=evaluate(s,s.plan,a);if(!v.can)return false;
 const p=s.plan,t=s.towns[s.city]??=emptyTown();
 v.line=eveningNote(s,v,p);
 const row={d:s.day,...(v.streak?{streak:v.streak,tired:v.tired}:{}),smallTalk:p.includes('chat')&&v.pts[2]===1&&!v.hit,...(v.hit?{event:v.hit.id}:{}),city:s.city,room:s.room,plan:p.slice(),names:p.map(k=>k==='.'?'':a[k].name),
  night:v.night,catCare:v.catCare,worried:v.worried,leaseType:leftNights(s)?s.lease.term:0,score:v.score,win:v.win,base:v.base,recent:v.recent,skyPoints:v.skyPoints,homeNote:v.homeNote,pts:v.pts,line:v.line,cost:v.cost,food:v.food,income:v.income,work:v.work,impaired:v.impaired,moving:s.moving,balances:s.money-v.net,pic:v.pic||scene(s)};
 if(v.nearby){
  const b=v.nearby;
  row.nearNote=b.line;
  const drawing=p.map(k=>a[k]).find(x=>x?.tag==='scene');
  if(b.chapter===2||drawing)addPhoto(s,scene(s),b.chapter===2?b.line:drawing.line);
 }
 if(v.post)sendPost(s,v.post);
 if(s.week){const result=noteWeek(s,a,p);if(result)row.habit=result}
 if(v.supper){
  row.dishFrom=v.supper.source;
  row.supperLine=v.supper.line;
  if(v.supper.eq)row.potUsed=true;
  recordSupper(s,t,v.supper);
 }
 recordVisit(t,a.invite,v.hit);s.storyVersion=1;
 if(v.hit){
  if(v.hit.id==='letter')s.letter=true;
  if(v.hit.id==='letter'){
   const from=v.hit.from,last=s.log.findLast(r=>r.city===from);
   s.photos.push({d:s.day,pic:v.hit.pic,city:from,room:last?.room??0,line:v.hit.line,mailed:true});
  }else addPhoto(s,v.hit.pic,v.hit.line);
 }else if(p.includes('photoBook')||p.includes('postcard'))addPhoto(s,scene(s),a[p.includes('photoBook')?'photoBook':'postcard'].line);
 else if(v.pic&&!s.photos.some(x=>x.city===s.city&&(x.pic===v.pic||viewPic(x.pic)&&viewPic(v.pic))))addPhoto(s,v.pic,v.line);
 else if(!s.stay)addPhoto(s,scene(s),'住进'+C[s.city][2]+'的第一晚。');
 if(v.supper){
  addPhoto(s,scene(s),v.supper.line);
  const card=s.photos.find(p=>p.d===s.day&&p.pic===scene(s)&&p.city===s.city&&p.room===s.room);
  if(card){card.dishFrom=row.dishFrom;card.supperLine=v.supper.line}
 }
 if(p.includes('chat')||v.hit?.id==='hello'||v.hit?.id==='bench')t.greeted=true;
 if(p.some(k=>a[k]?.nearby&&a[k].rel)||v.supper?.rel||p.some(k=>['chat','talk','shareSoup','song','slides','teach'].includes(k))||v.hit&&v.hit.id!=='letter')t.met++;
 t.days++;s.stay++;s.settle=Math.max(0,s.settle-1-Number(p.includes('unpack')));
 confirmCat(s);
 delete s.reviewPlan;delete s.keptArrival;delete s.inviteGuitar;delete s.mailHold;delete s.skipMail;
 if(v.catCare)s.spent.养猫=(s.spent.养猫||0)+v.catCare;
 s.spent.房租+=v.night;s.spent.生活+=v.food;s.spent.活动+=v.extra;
 s.money-=v.net;s.earned+=v.income;s.busy=v.carry;s.wins+=Number(v.win);s.log.push(row);
 receivePost(s);
 if(expires(s))s.lease=null;
 s.day++;s.moving=0;s.ended=s.day===yearDays(s);s.plan=suggest(s);
 return row;
}
function ranked(rows,year){
 const best=new Map();
 for(const item of rows){
  if(!fullYear(item)||year&&item.year!==year)continue;
  if(!best.has(item.name)||best.get(item.name).n<item.n)best.set(item.name,item);
 }
 const list=Array.from(best.values()).sort((a,b)=>b.n-a.n);
 return list.map(r=>({...r,rank:list.findIndex(v=>v.n===r.n)+1}));
}

// The diary uses the actual plan in chronological order, the weather and local history.
// Store the finished prose in the nightly record so future edits never rewrite old entries.
const smallMoments={
 walk:['往回走时，我特意走了马路的另一边。','拐过两条小巷，鞋底沾了一粒小石子。','走到街角，正赶上面包出炉。','绕着住处走了一圈，发现一条更安静的路。','街上有个小孩，一路踩着方砖的缝走。','出门没带耳机，听了一路自行车铃。','把没走过的岔路走到了头。','小店门口摆了一排矮凳，我也坐了一会儿。','走到一扇开着的窗下，听人弹完半首曲子。','沿街有户人家，把薄荷种在旧脸盆里。'],
 rest:['茶叶慢慢沉下去，杯底显出一条青花鱼。','双脚搭在凳子上，什么也没急着做。','枕着叠好的衣服，打了一个短短的盹。','给自己削了个苹果，果皮一直没断。','坐得够久，才听见屋里钟摆的声音。','手机扣在桌上，水喝完了才想起来。','一杯水从烫嘴放到了温热。','有只小鸟叫了半天，我始终没找到它。'],
 chat:['隔壁说最近菜价便宜，买半棵白菜也给送葱。','碰到邻居，站着聊起小时候吃的糖。','邻居说话时爱比画，我也跟着学会了一点。','聊到哪家早点好吃，我们各投一票。','有人问我睡得好不好。我认真想了想才答。','在门口说了两遍回见，又接着聊了几句。','邻居指给我看一只藏在树杈里的旧鸟窝。','听人讲了个笑话，走出几步才笑出来。','聊起老家的天气，发现我们都怕冷。','隔壁学了一句我的口头禅，尾音拐了个弯。','一见面，邻居就问上回说的那条路找到了没有。','在门边听了一小段旧事，忘了手里还握着钥匙。'],
 talk:['我们走了好久，才说到那件一直想讲的事。','聊起各自离家最远的那一次，两人都放慢了脚步。','我说有时会想家。对方点点头，陪我又多走了一站。','有人记得我第一次搬来时的样子，连箱子的颜色都记得。','我们在路边停下，把各自的烦恼讲给对方听。','谈起以后想住的房子，我们都画了一扇很大的窗。','那句藏了一路的话，走到拐弯处终于说了出来。','我们交换了小时候的绰号，说好了只叫这一次。','聊到最惦记的一顿饭，走着走着都饿了。'],
 read:['书里的人出了趟远门，我只挪了挪椅子。','把书签往后挪了一章，空出来的半页正好写字。','读到一封很长的信，又从头看了一遍。','这一章读得很慢，喜欢的几句都折了页角。','翻了几页才发现，上次停的地方还夹着一张小票。','书摊在膝盖上，纸页有一股很淡的木头味。','合上书，故事里那条街还留在眼前。','给书里的陌生地名画了条细细的线。'],
 sketch:['画窗台时把杯子画歪了，索性给它添了双脚。','手账上多了一小块蓝，刚好用完一截铅笔。','画了把钥匙，旁边留了块空白给以后的家。','一只手压着纸，另一只手描下窗外的轮廓。','把今天穿的鞋画在纸的最下边。','没有橡皮，画错的那根线就变成了一条小路。','画到桌角才想起，忘了给杯子留位置。'],
 gas:['汤面出锅，葱花在碗沿漂成一圈。','把最后几片青菜卧在面上，绿油油的。','卧了个荷包蛋，蛋黄刚好裹住面条。','这次水放得正好，面吃完，汤也喝完了。','碗边淋了几滴香油，香味跟着筷子往上跑。','热汤扑在脸上，才发现自己有点饿了。','面条底下埋了几片番茄，最后一口是酸甜的。','把剩下的一小把面全下了，刚够一碗。','关了火，把烫手的面碗垫在旧报纸上。','今天切葱没切得满桌都是，给自己记一笔。','洗面碗时又哼起一支老歌。','吸溜一口面，汤汁溅在袖子上，像一粒小痣。'],
 induction:['小锅咕嘟了一阵，一人份的饭就齐了。','蒸汽把锅盖蒙白了，我从边上看菜熟了没有。','关掉电磁炉，锅底的汤还冒着小泡。','吃完直接拿小锅接了一点水，明天又能用。','最后一片菜叶放进锅里，恰好没溢出来。','用小锅焖了一顿饭，揭盖那一瞬最香。'],
 clay:['把一只红薯埋进灶灰里，饭后多了份甜点。','柴火慢下来，锅边留了一圈焦脆的米。','火光照得灶边暖烘烘的，菜也炖得正好。','揭锅盖的功夫，袖口就沾上了柴烟。','添了最后一根柴，坐下等锅里的汤慢慢收。'],
 cat:['小满把爪子搭在我鞋上，年糕只肯挨着鞋带。','年糕伸了个长长的懒腰，小满也跟着打了个哈欠。','小满把叶子叼来给我看，年糕抬了一下眼皮。','两只都竖起耳朵，原来有人在拆零食袋。','小满在脚边绕了三圈，年糕一次也没挪窝。','摸摸小满，再摸摸年糕，手背上留下了两种颜色的毛。'],
 myCat:['阿柚在膝盖上团成一个圈，腿麻了也舍不得动。','阿柚追着一粒灰尘，郑重其事地扑了个空。','梳下来的毛团被阿柚一爪子拨走了。','阿柚把脑袋埋进我的手心，耳尖还在动。','阿柚睡得翻过了肚皮，爪尖轻轻抖了一下。'],
 bike:['自行车滑过一段缓坡，风从袖管里钻了进去。','顺着一串车辙骑，找到一家招牌很小的杂货店。','骑到折返点，停下来喝了半瓶水。','故意多骑过一个路口，回来的路就新鲜了。','车铃响了一声，路边的小鸟跟着叫了一声。','把车靠在树边，拍下今天骑得最远的地方。'],
 hike:['走到高处，认出了来时拐错的那条路。','背包里的干粮吃完了，回程轻了一点。','鞋边粘了颗草籽，跟我一起走了很远。','半路歇脚，把水壶里的最后一口水留给回程。','想看看弯道后面是什么，就又走了一段。'],
 guitar:['指尖有点疼，好在换和弦时终于没停顿。','把旋律哼给自己听，忽然想起了一段词。','调了两次弦，尾音总算不发颤了。','轻轻扫了几下弦，又把最喜欢的一段弹了一遍。','弹到中间忘了谱，索性接了一小段自己的。','放下琴，桌沿还在跟着那根低音弦震。'],
 light:['片尾的字慢慢滚完，我还在等下一幕。','关了投影，那面白墙一时显得好大。','把坐垫往前挪了两次，终于像坐在影院中排。'],
 piano:['左手慢了半拍，右手停下来等了一等。','练到最后一行时，头一次没再低头看手。','把速度放慢，反倒听见了藏在低音里的旋律。'],
 pc:['把片头剪短两秒，这条路一下就连起来了。','剪片时留了一小段空镜，舍不得删掉风声。','戴上耳机，才听见画面外有一阵笑声。'],
 albumwork:['把照片排好，才发现自己总爱拍路边的小店。','原想删掉一张拍糊的，放大看了一会儿，又留下了。','给几张照片写下了只有自己看得懂的小标题。'],
 shift:['把资料理顺，屏幕上的空格一个个填满了。','交完零工，揉了揉酸胀的眼睛。','合起随身电脑，手里的钱宽裕了一点。'],
 job:['交完长单，窗子上已经能照见自己的脸。','收好客户的修改意见，我把电脑挪到一边。','最后又核对了一遍数字，这才舍得按发送。','赶完这笔活儿，才发现杯里的水一口没动。'],
 bus:['慢车沿路停了好多次，回程我认出了几个站名。','买了邻镇的小吃，回来的车上还剩最后一块。','下了慢车，跟着拎菜篮的人逛了一条街。']
};
function dayTexture(s,w){
 const {h,humid,noisy}=conditions(s,w),street=localDetails[h.style][0];
 const notes=w.mm>=.1?(w.hi<=2?['窗玻璃上浮着一层淡淡的雾。','天色白得像一张没写过的信纸。']:['雨点敲着窗沿，忽快忽慢。','楼下有人在檐边抖伞。','玻璃上的水珠汇成了一条弯弯的小路。','空气里有一股湿漉漉的草木味。','窗外有一把红伞慢慢过去。']):['屋里很亮，墙上的影子一寸寸挪了位置。','窗边有点风，正好吹动一张小纸片。','抬头的时候，一只鸟从窗前掠过去。','隔着窗子，听得见街上的自行车铃。','光落在手背上，暖了一小块。'];
 if(w.mm>=10)notes.push('一阵急雨过来，远处的景物全躲进雾里。','水从屋檐上淌下来，像挂起一幅珠帘。');
 if(w.hi>=30)notes.push('把椅子搬到阴凉里，才觉出一点风。','凉水杯上挂满了细细的水珠。');
 if(w.hi<12)notes.push('窗子关得严严实实，手心还捧着热水。','毛衣的袖口一直拉到了指尖。');
 if(noisy)notes.push('今天窗外有点闹，人声里夹着两声喇叭。');
 if(humid)notes.push('挂在门后的湿毛巾，拧过一遍还是潮潮的。');
 if(s.stay>=5)notes.push('想起'+street+'，已经能画出从家走过去的路线了。','门口那双鞋，鞋尖自然地朝着回家的方向。');
 if(s.withCat&&s.stay>2)notes.push('阿柚在身边翻了个身，把尾巴搭在我脚上。');
 return notes;
}
function eveningNote(s,v,p){
 if(v.hit||v.supper||v.post||s.moving===3||p.includes('chat')&&!knowsAunt(local(s))||p.includes('myCat')&&catSettling(s))return v.line;
 if(v.impaired)return v.line;
 const keys=p.filter(k=>k!=='.'&&k!=='travel');
 if(keys.some(k=>!smallMoments[k])&&!s.log.slice(-10).some(r=>r.line===v.line))return v.line;
 const seed=s.seed+Math.imul(s.day+1,9137)+s.city*29,history=s.log.slice(-18);
 const draw=(opts,n)=>{
  const start=Math.floor(rand(seed+n)*opts.length);
  for(let j=0;j<opts.length;j++){
   const candidate=opts[(start+j)%opts.length];
   if(!history.slice(-4).some(r=>r.line.includes(candidate)))return candidate;
  }
  return opts[start];
 };
 const parts=keys.map((k,i)=>smallMoments[k]?draw(smallMoments[k],i*109):null).filter(Boolean);
 if(!parts.length)return v.line;
 const frame=draw(dayTexture(s,v.w),280);
 const combos=[];
 for(let i=0;i<parts.length;i++){
  combos.push(frame+parts[i]);
  for(let j=i+1;j<parts.length;j++)if(parts[i]!==parts[j])combos.push(parts[i]+parts[j]);
 }
 const offset=Math.floor(rand(seed+581)*combos.length);
 for(let i=0;i<combos.length;i++){
  const line=combos[(i+offset)%combos.length];
  if(!history.some(r=>r.line===line))return townText(s,line);
 }
 return v.line;
}

// The seven-day cycle belongs to the traveller. It never reads tomorrow's weather.
// Only explicit, free or paid-work actions are permitted. No invitation, purchase,
// household story or pet paperwork can be accepted by a routine.
const weekHabits={
 cookMeal:['在家开火','pot',2,'燃气或电磁炉一段，土灶两段。'],
 walk:['出门走走','leaf',1],read:['读一章书','book',2],sketch:['画手账','book',1],rest:['留点空白','tea',1],
 hike:['沿小路远足','hill',2,'雨量不到 10 mm，最高温低于 36℃。'],
 chat:['打个招呼','chat',1],talk:['散步谈心','heart',2,'熟人有空时才能去。'],myCat:['陪阿柚','paw',1,'带阿柚出发才能选到。'],
 cat:['看街坊的猫狗','paw',1,'见过这家的猫狗才能去。'],
 localHobby:['当地小屋的爱好','leaf',2,'只在有特色活动的房子里。'],
 bike:['骑折叠车','bike',2,'须有车，低温不低于 0℃、高温不到 35℃、雨量不足 5 mm。'],
 guitar:['练吉他','guitar',1,'要有吉他。'],light:['放一场电影','film',2,'要有投影仪和白墙。'],
 piano:['练电钢琴','piano',2,'要有琴和大空间。'],pc:['剪短片','pc',2,'用剪辑电脑，每七天一批素材。'],
 albumwork:['整理照片','photo',2],
 shift:['做零工','pc',1,'每次赚 60 元。'],job:['接半天长单','case',2,'每次赚 180 元，次日会惦记工作。'],
 edit:['相馆修片','camera',2,'每次赚 220 元。需剪辑电脑和相熟的相馆，次日会惦记工作。']
};
const habitJobs=['shift','job','edit'];
const fitsTime=(k,h)=>Number.isInteger(h)&&h>=0&&h<=2&&Object.hasOwn(weekHabits,k)&&(k==='cookMeal'||h+weekHabits[k][2]<=3);
function validWeek(s){
 const w=s.week;
 return w==null||Number.isInteger(w.from)&&w.from>=1&&w.from<=s.day+1&&w.from<yearDays(s)&&
  Array.isArray(w.items)&&w.items.length===7&&w.items.every(t=>t===null||t&&fitsTime(t.k,t.h)&&
  (t.alt===''||t.alt!==t.k&&!habitJobs.includes(t.alt)&&fitsTime(t.alt,t.h)));
}
function habitToday(g,a){
 if(!g.week||g.week.from>g.day||g.ended)return null;
 const item=g.week.items[(g.day-g.week.from)%7];if(!item)return null;
 const {k,h,alt}=item;
 const resolve=key=>{const id=key==='cookMeal'?stoveAt(g):key;return id&&a[id]&&h+a[id].dur<=3?id:null};
 const first=resolve(k),chosen=g.moving?null:first||resolve(alt);
 return {k,h,chosen,back:!!chosen&&!first};
}
function followWeek(g,a,plan){
 if(!g.week)return plan;
 const task=habitToday(g,a);
 if(!task?.chosen)return plan;
 return editPlan({...g,plan},task.h,task.chosen,a)||plan;
}
function noteWeek(g,a,p){
 const task=habitToday(g,a);if(!task)return;
 if(!task.chosen)return g.moving?'路上':'未安排';
 return p[task.h]===task.chosen?(task.back?'备用':'如约'):'另排';
}

'use strict';
// Independent 2016–2020 grid cells. Look up only month/day, never the drawn year's weather.
let seasonBytes,seasonSpan=90,seasonKitchen=true;
const seasonRanges=new Map();
function seasonWindow(g,i,n){
 const d=g.day||0,days=Math.min(n,yearDays(g)-d);
 if(!(days>0)||!C[i])return null;
 const key=[g.year,g.start||0,d,days].join('/');
 let range=seasonRanges.get(key);
 if(!range){
  if(seasonRanges.size>=4)seasonRanges.delete(seasonRanges.keys().next().value);
  const dates=Array.from({length:days},(_,k)=>{
   const v=dateAt(g,d+k);
   return (Date.UTC(2020,v.getUTCMonth(),v.getUTCDate())-Date.UTC(2020,0,1))/86400000;
  });
  range={dates,values:new Map()};seasonRanges.set(key,range);
 }
 const id=C[i][5];
 if(range.values.has(id))return range.values.get(id);
 seasonBytes??=atob(SEASON.cells);
 let mild=0,dry=0,both=0;
 for(const j of range.dates){
  const bits=seasonBytes.charCodeAt(id*366+j);
  // Each ordinary date has five observations. Only two reference years have Feb 29.
  if(!(bits<216)){range.values.set(id,null);return null}
  const weight=j===59?5:2;
  mild+=(bits%6)*weight;dry+=(Math.floor(bits/6)%6)*weight;both+=Math.floor(bits/36)*weight;
 }
 const v={days,mild:mild/10,dry:dry/10,both:both/10,points:(mild+dry)/10};
 range.values.set(id,v);return v;
}
const kitchenPrice=i=>rateFor(i,1,2)+dailyBudget(i);
function seasonalKitchen(i){
 const h=roomAt(i,1);
 return !zone(i)&&h.quiet===2&&(!h.damp||h.host===2)&&kitchenPrice(i)<=100;
}
function seasonLength(g){return Math.min(seasonSpan,yearDays(g)-g.day)}
const weatherDiff=n=>n>0?'多 '+n+' 天':n<0?'少 '+(-n)+' 天':'一样多';
function seasonControls(){
 const remain=yearDays(s)-s.day,len=seasonLength(s);
 const original=beginning()?null:seasonWindow(s,s.city,len);
 const choices=[[30,'住一个月'],[90,'住一季'],[400,'余下全程']].filter(([n])=>n===400||n<remain);
 const active=choices.some(([n])=>n===seasonSpan)?seasonSpan:400;
 return '<div class="seasonNote">'+cluster(choices.map(([n,t])=>chip(t,'seasonSpan:'+n,active===n)).join('')+
  chip('安静独厨一居 · 日均百元内'+(seasonKitchen?' ✓':''),'seasonKitchen',seasonKitchen))+
  '<b>'+stamp(s.day)+' 至 '+dated(s,s.day+len-1)+' · '+len+' 天</b>　2016—2020 同期'+
  (original?tip('留在'+place(s.city)+'，往年温度与降水都合适的日子约有 '+Math.round(original.both)+' 天。'):'')+
  '<details><summary>怎么算，怎样选房</summary>'+tip('适温指最高温 20 至 28℃，少雨指日降水不足 5 毫米。按两项达标天数之和排序，同分优先显示吃住便宜的地方。列表中的天数已四舍五入。好心情还取决于住宿、交流和当天的安排。')+
  tip('百元内指 36 ㎡ 独厨一居室按月租折算，加一人基本日用。只看隔音好且干爽或配除湿机的房子，港澳台及三沙不参与此筛选。不含猫、搬家和活动费。取消筛选可以看全部地点。')+
  tip('用另一组年份的逐日网格按月日统计，闰日只有两次样本。来自 NOAA PSL 的 CPC，三个海岛参考点用 Open-Meteo 的 ERA5。只供选季节，实际天气逐日揭晓。')+'</details></div>';
}
function seasonCard({i,w,ref}){
 const same=!beginning()&&s.city===i;
 const status=documentStatus(i);
 const fare=beginning()||same||zone(i)||!ref?null:quote(s,i,1).route;
 const cost=same?'现在住这儿':status||(fare?(fare.blocked?'随行受限':'搬家 '+yuan(fare.total)+(fare.hours>24?' · 跨日':'')):'');
 return button('<span class="miniView">'+im(scene(s,i),lookoutName(i,w))+'</span><div><strong>'+place(i)+'</strong>'+
  (ref?'<small>适温 '+Math.round(ref.mild)+' 天 · 少雨 '+Math.round(ref.dry)+' 天</small><small>都合适约 <b>'+Math.round(ref.both)+' 天</b></small>':'<small>这段时间参考不足</small>')+
  '<small>今天 '+degrees(w)+'</small></div><b>'+yuan(kitchenPrice(i))+'/天<small>厨房与日用</small><small>'+cost+'</small></b>','city:'+i,'choice seasonChoice');
}
function seasonInfo(i){
 const len=seasonLength(s),v=seasonWindow(s,i,len);
 if(!v)return '';
 const active=sortKey==='season';
 const other=beginning()||i===s.city?null:seasonWindow(s,s.city,len);
 const delta=other?Math.round(v.both)-Math.round(other.both):0;
 const via=other&&!zone(i)?quote(s,i,1).route:null;
 const dates=stamp(s.day)+' 至 '+dated(s,s.day+len-1);
 return '<details class="seasonInfo" '+(active?'open':'')+'><summary>往年同期 · '+len+' 天中约 '+Math.round(v.both)+' 天温度和雨量都合适</summary>'+
  tip('2016—2020 年的 '+dates+'，按月日逐日统计。只供选季节，和本局天气年份分开。')+
  line('最高温 20 至 28℃','约 '+Math.round(v.mild)+' 天')+line('降水不足 5 mm','约 '+Math.round(v.dry)+' 天')+
  (other?line('两项都合适的日子，与'+place(s.city)+'比',weatherDiff(delta)):'')+
  (via?tip(via.blocked?'当前没有可选的带猫路线。':'按当前行李，'+ways[via.mode]+'约 '+yuan(via.total)+'，需 '+routeTime(via)+'。另看租期和退租损失。'):'')+
  (other&&leftNights(s)?tip('原房还剩 '+leftNights(s)+' 晚，今天退房会损失 '+yuan(surrender(s).loss)+'。'):'')+
  tip('往年舒适天数不等于好心情天数。还要留时间安顿和认识街坊。')+
  (active&&seasonKitchen&&seasonalKitchen(i)?tip('符合筛选的是「独厨一居室」。按月折合吃住 '+yuan(kitchenPrice(i))+'/天，未计养猫和搬家。'):'')+
  '</details>';
}

'use strict';
// Small ink-and-gouache drawings. Keep icons local even on an airplane.
const shapes={
 expand:'<path stroke="currentColor" stroke-width="2.6" d="M5 13V5h8M19 5h8v8M5 19v8h8M27 19v8h-8"/>',
 dawn:'<path stroke="#db8443" stroke-width="2" fill="#ffcd75" d="M3 22h26M8 22a8 8 0 0 1 16 0ZM16 5v4M4 10l3 3m21-3-3 3M9 27h14"/>',
 sun:'<g stroke="#cf8127" stroke-width="2.3"><path d="M16 2v3m0 22v3M2 16h3m22 0h3M6 6l2 2m16 16l2 2M6 26l2-2M24 8l2-2"/><circle cx="16" cy="16" r="8" fill="#fac555"/><path d="M11 14q1-3 4-3" stroke="#fff1aa"/></g>',
 moon:'<path fill="#ffdb87" stroke="#ffe59c" d="M25 22A12 12 0 0 1 11 4a12 12 0 1 0 14 18Z"/><path fill="#ffe3a1" stroke="none" d="m23 3 1.6 5L29 10l-4.4 1.5L23 17l-1.6-5.5L17 10l4.4-2Z"/>',
 cloud:'<path fill="#d8edf0" d="M8 23a6 6 0 0 1 0-12 8 8 0 0 1 15 2 5 5 0 1 1 1 10Z"/>',
 rain:'<path fill="#adcfd7" d="M8 19a5 5 0 1 1 0-10 8 8 0 0 1 15 2 4.5 4.5 0 0 1 1 9Z"/><path stroke="#4c96b9" stroke-width="2.5" d="m10 23-2 4m9-4-2 5m9-5-2 4"/>',
 snow:'<path stroke="#78b2c4" stroke-width="2.4" d="M16 2v28M4 9l24 14M4 23 28 9M12 5l4 4 4-4m-8 22 4-4 4 4M4 14l6-1-1-6m19 11-6 1 1 6M4 18l6 1-1 6m19-11-6-1 1-6"/>',
 map:'<path fill="#f6d394" d="m2 7 9-4 10 4 9-4v22l-9 4-10-4-9 4z"/><path fill="#89b9a3" d="M11 3v22l10 4V7Z"/><path stroke-dasharray="2 3" d="M5 22q6-15 14-6"/><path fill="#dd6b53" d="M24 19q-11-12 0-14 10 2 0 14Z"/><circle fill="#fff9e7" cx="24" cy="10" r="2"/>',
 pin:'<path fill="#db6d50" d="M16 29C12 24 5 17 5 12a11 10 0 0 1 22 0c0 5-7 12-11 17Z"/><circle fill="#ffeed1" cx="16" cy="12" r="4"/>',
 case:'<path d="M11 9V5q0-2 2-2h6q2 0 2 2v4"/><rect fill="#da9058" x="2" y="8" width="28" height="20" rx="4"/><path fill="#f6c274" d="M8 8h3v20H8zm13 0h3v20h-3Z"/><path fill="#f9e3b9" d="m14 16 6-3 2 5-6 3Z"/>',
 book:'<path fill="#ce8053" d="M6 5 25 3q2 0 2 2v22L7 29a3 3 0 0 1-3-3V8Z"/><path fill="#fff2ca" d="M27 23 7 25q-3 2 0 4l20-2Z"/><path d="M9 6v18"/><path fill="#ffdfa5" d="m13 10 10-1v6l-10 1z"/><path fill="#6eb49b" d="M19 24v6l3-2 2 2v-6"/>',
 paw:'<g fill="#c57646"><ellipse cx="6" cy="13" rx="3.2" ry="4"/><ellipse cx="12" cy="7.5" rx="3" ry="4"/><ellipse cx="21" cy="7.5" rx="3" ry="4"/><ellipse cx="27" cy="14" rx="3.2" ry="4"/><path d="M9 19Q16 7 24 20q6 11-6 7-3-1-6 0-12 2-3-8Z"/></g>',
 camera:'<path fill="#89b6ac" d="M5 9h4l3-5h8l3 5h4q3 0 3 3v12q0 3-3 3H5q-3 0-3-3V12q0-3 3-3z"/><path fill="#f4cd91" d="M3 12h26v5H3Z"/><circle cx="16" cy="18" r="7" fill="#fff7dd"/><circle cx="16" cy="18" r="4" fill="#405665"/><circle cx="25" cy="12" r="1" fill="#fff"/>',
 photo:'<path fill="#f7cc95" d="m3 8 20-5 6 21-20 5Z"/><path fill="#fff5d9" d="m10 3 20 4-5 23-20-4Z"/><path fill="#a1d1d1" d="m12 6 15 3-3 13-15-3Z"/><path fill="#659678" d="M9 19l7-6 3 4 3-2 2 7Z"/><circle cx="21" cy="11" r="2" fill="#fad05e" stroke="none"/>',
 heart:'<path fill="#ed805f" stroke="#b95c48" d="M16 28Q0 16 3 9 6 0 16 8 26 0 29 9q3 7-13 19Z"/><path stroke="#ffd5a7" stroke-width="2.4" d="M7 12q0-3 3-3"/>',
 wallet:'<path fill="#72a28e" d="M5 13 8 2l18 5-2 9Z"/><path fill="#d58a56" d="M6 8h18v19H6q-4 0-4-4V11q0-3 4-3Z"/><rect x="3" y="10" width="25" height="18" rx="3" fill="#f0b35e"/><rect x="18" y="15" width="12" height="8" rx="2" fill="#ebd8a5"/><circle cx="22" cy="19" r="1.2"/>',
 trophy:'<path fill="#f1b958" d="M9 7H3q0 10 10 10m10-10h6q0 10-10 10M9 28v-3q7 0 6-6h2q-1 6 6 6v3Z"/><path fill="#ffce68" d="M7 4h18q-1 16-9 16T7 4Z"/><path fill="#fff4b3" stroke="none" d="m16 7 1 3 4 .5-3 2 .5 4-2.5-2-3 2 .5-4-3-2L15 10Z"/>',
 house:'<path fill="#ffe3aa" d="M6 14h20v15H6Z"/><path fill="#dc7553" d="M22 9V4h4v10M2 15 16 3l14 12-2 3L16 8 4 18Z"/><path fill="#83b4ac" d="M10 19h6v10h-6zm10 0h4v5h-4z"/>',
 leaf:'<path fill="#76ad80" d="M8 25Q1 8 29 3 27 29 8 25Z"/><path d="M4 30q8-12 18-19M13 19l1-6m-1 7 8-1"/>',
 hill:'<circle cx="22" cy="10" r="6" fill="#f7be64"/><path fill="#80ac91" d="m1 27 11-20 6 11 4-4 9 13z"/><path fill="#fff3da" d="m8 15 4-8 4 8-4-2Z"/>',
 tea:'<path fill="#e2a26b" d="M24 13q11 0 2 8l-4 1"/><path fill="#a3bfa7" d="M4 11h21q0 15-11 15T4 11Z"/><path d="M2 27h26M10 8q-3-3-1-5m8 5q-3-3-1-6"/>',
 pot:'<path d="M2 16h28M16 8V5m-3 0h6"/><path fill="#d76f4d" d="M4 15h24l-2 10q0 3-5 3H11q-5 0-5-3Z"/><path fill="#f1ae64" d="M4 14Q16 1 28 14Z"/><path stroke="#ffd693" stroke-width="2.4" d="M10 19l1 5"/>',
 chat:'<path fill="#aad8b3" d="M6 21C-2 12 5 4 16 4s18 9 11 17q-4 5-14 4l-8 4Z"/><path d="M10 13h12m-12 5h8"/>',
 mail:'<path fill="#f8d69f" d="M2 7h28v19H2Z"/><path d="m2 7 14 12L30 7M2 26l10-10m8 0 10 10"/><circle cx="16" cy="17" r="3" fill="#d45843"/>',
 basket:'<path fill="#e6a565" d="M2 12h28l-4 15H6Z"/><path d="m8 12 6-9m10 9-6-9m-8 14 1 6m5-6v6m6-6-1 6"/>',
 pc:'<path fill="#79a5ae" d="M5 5h22v17H5Z"/><path fill="#eed4a6" d="m5 22-4 5h30l-4-5Z"/><path d="m10 14 5-5m-1 8 6-6"/>',
 film:'<rect fill="#8fb4ac" x="2" y="6" width="28" height="21" rx="3"/><path fill="#fff5c1" d="m13 11 8 6-8 5Z"/>',
 piano:'<path fill="#fff4de" d="M2 7h28v19H2Z"/><path d="M8 7v19m8-19v19m8-19v19"/><path stroke-width="4" d="M8 7v9m8-9v9m8-9v9"/>',
 guitar:'<path fill="#e99e5d" d="M5 17q5 0 5-5 2-5 8-1l8-9 4 4-10 9q3 7-4 7 0 8-7 7-11-2-4-12Z"/><circle cx="13" cy="18" r="3" fill="#68412c"/>',
 bike:'<g fill="#bcd9d2"><circle cx="7" cy="22" r="6"/><circle cx="25" cy="22" r="6"/></g><path d="m7 22 5-10h10l-7 10H7m8 0L10 8H7m18 14L21 6h4"/>',
 settings:'<path d="M4 8h24M4 16h24M4 24h24" stroke-width="2.4"/><circle cx="11" cy="8" r="3" fill="#e8ae64"/><circle cx="21" cy="16" r="3" fill="#83b496"/><circle cx="14" cy="24" r="3" fill="#d97c5d"/>',
 more:'<path stroke="currentColor" stroke-width="3" d="m12 7 9 9-9 9"/>',
 down:'<path stroke="currentColor" stroke-width="3" d="m7 12 9 9 9-9"/>',
 next:'<path fill="currentColor" stroke="none" d="M4 6v20l13-10zm13 0v20l13-10Z"/>',
 close:'<path stroke="currentColor" stroke-width="2.6" d="m8 8 16 16M24 8 8 24"/>'
};
function icon(key,n=28){return '<svg class="ico '+key+'" width="'+n+'" height="'+n+'" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="#544638" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round">'+(shapes[key]||shapes.leaf)+'</svg>'}

'use strict';
// Regional paintings use quadrants. Local paintings carry their own sheet and crop.
const vistaSheets=[
 ['canal','hui','lake','tulou'],
 ['dali','karst','village','alpine'],
 ['capital','bund','canton','chongqing'],
 ['prairie','oasis','plateau','loess'],
 ['palm','redport','cove','bay'],
 ['field','town','metro','pines'],
 ['walls','farm','icecity','arcade'],
 ['north','south','slope','towers'],
 ['fields','ridge','lotus','tea'],[],[],
 ['beihai','campus','lanes','dock'],['cbd','victoria','lhasa','ski']
];
const viewNames={
 beihai:'白塔与湖岸',campus:'塔影与校园',lanes:'梧桐与里弄',dock:'滨江老码头',cbd:'京城天际线',victoria:'山海之间',lhasa:'高原古城',ski:'雪道与松林',
 river:'金塔与江湾',harbor:'海港与渔帆',garden:'花树与山城',canal:'白墙与水巷',hui:'粉墙黛瓦',lake:'湖心与柳岸',tulou:'山坳里的土楼',
 dali:'高原湖畔',karst:'峰林与竹筏',village:'木楼与溪桥',alpine:'雪峰下的屋脊',capital:'老城胡同',bund:'江畔天际线',canton:'珠江两岸',chongqing:'山城与跨江桥',
 prairie:'草原与河曲',oasis:'沙丘与绿洲',plateau:'高原与雪山',loess:'黄土沟壑',palm:'椰林海湾',redport:'红瓦与海岸',cove:'渔村与海岬',bay:'湾区天际线',
 field:'平原麦田',town:'街坊与河堤',metro:'沿江新城',pines:'山林与溪谷',walls:'城门与街巷',farm:'竹林与田畴',icecity:'北国老街',arcade:'榕树与骑楼',
 north:'杨树下的街市',south:'南方小城',slope:'山间长街',towers:'楼宇与轨道',fields:'北方村集',ridge:'山野牧场',lotus:'荷塘与柳岸',tea:'层层茶山'
};
const tileIndex=Object.fromEntries(vistaSheets.flatMap((row,k)=>row.map((key,j)=>[key,[k+22,j]])));
const pictureOk=(p,i,d)=>Number.isInteger(p)&&((p>=0&&p<=20&&Object.hasOwn(ART,p))||p===scene(null,i,d));
function upgradePictures(v){
 for(const p of [...v.log,...v.photos]){
  if([0,4,5,17,18,19,20].includes(p.pic))p.pic=scene(v,p.city,p.d);
 }
 return v;
}
const photoCache=new Map(),decodedViews=new Map();
function bitmap(id){
 // Keep the room layers hot and bound the decoded outdoor sheets while browsing.
 if(decodedViews.has(id)){
  const entry=decodedViews.get(id);
  decodedViews.delete(id);decodedViews.set(id,entry);
  return entry;
 }
 const img=new Image();img.src=artURL(id);
 const entry=img.decode().then(()=>img).catch(error=>{
  if(decodedViews.get(id)===entry)decodedViews.delete(id);
  throw error;
 });
 decodedViews.set(id,entry);
 if(decodedViews.size>14)decodedViews.delete(decodedViews.keys().next().value);
 return entry;
}
function brushRandom(key){
 let n=key>>>0;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
}
function layout(i){
 const [type,seed]=VIEWS[i],next=brushRandom(seed),special=['capital','bund','canton','chongqing','lake','redport','tulou','icecity','alpine','cbd','lhasa','beihai','campus','victoria','dock'].includes(type);
 return {seed,type,mirrored:next()<.5&&!special,zoom:1+next()*(special?.13:.37),offset:next(),vertical:next(),side:next()<.52?-1:1,
  framing:next(),hue:next(),growth:next(),detail:next(),light:next()};
}
function snowMonths(day,game=s){const month=dateAt(game,day).getUTCMonth();return month<3||month>=10}
function localArt(i,d,game=s){
 const art=VIEWS[i][2];
 return art?.winter&&snowMonths(d,game)?art.winter:art;
}
function lookoutName(i,w,d=Math.min(s.day,lastDay(s)),game=s){
 const art=localArt(i,d,game);
 if(art)return art.title;
 if(VIEWS[i][0]==='icecity'&&!snowMonths(d,game))return '北城街巷';
 return viewNames[VIEWS[i][0]];
}
function canvas2d(width,height){
 const a=document.createElement('canvas');a.width=width;a.height=height;return a.getContext('2d');
}
const clamp01=n=>Math.min(1,Math.max(0,n));
function tileFor(i,d,w,game=s){
 const type=VIEWS[i][0],art=localArt(i,d,game);
 if(art)return {id:art.sheet,j:art.slot,crop:art.crop,focus:art.focus};
 if(type==='river')return {id:w.mm>=.1?4:0};
 if(type==='harbor')return {id:18};
 if(type==='icecity'&&!snowMonths(d,game))return {id:29,j:0};
 const [id,j]=type==='garden'?[19,-1]:tileIndex[type];
 return {id,j};
}
// Test source paintings before framing and colour effects, including the snowy and rainy variants.
function sourcePaintings(i){
 const ids=new Set();
 for(const day of [0,150])for(const mm of [0,5]){
  const {id,j}=tileFor(i,day,{mm},{year:0,start:0});
  ids.add(j==null||j===-1?String(id):id+'-'+(j+1));
 }
 return [...ids];
}
let exclusiveViews;
function ownView(i){
 if(!exclusiveViews){
  const counts=new Map(),sources=VIEWS.map((_,index)=>sourcePaintings(index));
  for(const ids of sources)for(const id of ids)counts.set(id,(counts.get(id)||0)+1);
  exclusiveViews=sources.map(ids=>ids.every(id=>counts.get(id)===1));
 }
 return exclusiveViews[i];
}
function seasonAt(i,d,w,game){
 const lat=C[i][3],month=dateAt(game,d).getUTCMonth()+1;
 if(w.hi<3||w.lo<0&&w.hi<10)return 'winter';
 if(lat>=27&&month>=9&&month<=11&&w.hi<25)return 'autumn';
 if(month>=2&&month<=5&&w.hi>=10&&w.hi<29)return 'spring';
 return 'green';
}
function sceneryColors(ctx,W,H,season,w){
 if(season==='green'||season==='spring')return;
 const pixels=ctx.getImageData(0,0,W,H),a=pixels.data;
 const frost=season==='winter',strength=frost?Math.min(.91,.54+Math.max(0,-w.hi)*.032):.69;
 for(let n=0;n<a.length;n+=4){
  const r=a[n],g=a[n+1],b=a[n+2];
  if(g<b*.97||b>r*1.8||g<r*.73)continue;
  const v=clamp01((g-b)/42)*clamp01((g-r*.72)/28)*strength;
  if(frost){
   const l=(r+g*2+b)/4,light=Math.min(249,l*1.19+35);
   a[n]+=v*(light-r-10);a[n+1]+=v*(light-g);a[n+2]+=v*(light-b+18);
  }else{
   a[n]+=v*(Math.min(255,g*1.27+22)-r);a[n+1]-=v*30;a[n+2]-=v*12;
  }
 }
 ctx.putImageData(pixels,0,0);
}
// A winding edge of individual brush strokes, with seed-fixed gaps and depth.
function crown(ctx,x,y,rx,ry,tones,rng,scale=1){
 const count=Math.min(2600,Math.ceil(rx*ry*.20/(scale*scale)));
 ctx.save();ctx.fillStyle=tones[0];ctx.beginPath();ctx.ellipse(x,y,rx*.69,ry*.69,0,0,7);ctx.fill();
 for(let j=0;j<count;j++){
  const a=rng()*6.283,r=Math.sqrt(rng())*(.92+Math.cos(5*a)*.065+Math.sin(11*a)*.035);
  const dx=Math.cos(a)*r,dy=Math.sin(a)*r;
  const h=Math.min(tones.length-1,Math.max(0,Math.floor((-dy*.36+dx*.13+.15+rng()*.59)*tones.length)));
  const size=scale*(2+rng()*5);
  ctx.fillStyle=tones[h];
  ctx.fillRect(Math.round(x+dx*rx),Math.round(y+dy*ry),size*(.55+rng()*.99),size*(.5+rng()*.53));
 }
 ctx.restore();
}
function treeTones(season,hue){
 if(season==='winter')return ['#24404e','#35566c','#60849c','#9db2c6','#d6e4ef','#fff9ed'];
 if(season==='autumn')return hue>.4?['#672e22','#944324','#ae5623','#dc7429','#ef9c37','#ffd456']:['#594527','#905f18','#ba801c','#d8a32d','#fac94d','#fff39f'];
 if(season==='spring'&&hue>.65)return ['#5c424c','#8e5359','#c7737d','#ea98a0','#ffccd0','#fff8ed'];
 return hue>.5?['#132f34','#254341','#305b3b','#538438','#8fb94b','#dddb68']:['#0b3442','#104543','#226650','#388750','#67a744','#b2d756'];
}
function poly(ctx,color,...points){
 ctx.fillStyle=color;ctx.beginPath();for(let i=0;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);ctx.closePath();ctx.fill();
}
function nearbyBuildings(ctx,p,season){
 const rng=brushRandom(p.seed+202),old=/^(walls|capital|canal|village|hui|garden|farm|lotus|tea|fields|slope|lake|karst|tulou)$/.test(p.type),
  tall=/^(town|north|south|arcade|towers|metro|bund|canton|bay|chongqing|icecity)$/.test(p.type);
 if(!tall&&!old||p.detail<.13)return;
 const snow=season==='winter',warm=p.light>.6;
 ctx.save();
 if(p.side<0){ctx.translate(1536,0);ctx.scale(-1,1)}
 const count=tall?2+Math.floor(rng()*3):2+Math.floor(rng()*2);
 let x=-60;
 for(let a=0;a<count&&x<540;a++){
  const width=(old?176:114)+rng()*(old?134:88),y=Math.round(630-rng()*(tall?189:83)+a*13),depth=width*.21;
  const base=warm?'#eeb985':old?'#f5edcf':'#eddcc2',shade=warm?'#815b47':'#6a7881',trim=warm?'#935435':'#495966';
  ctx.fillStyle=base;ctx.fillRect(x,y,width,755-y);
  poly(ctx,shade,x+width,y,x+width+depth,y-12,x+width+depth,755,x+width,755);
  for(let k=0;k<40;k++){
   ctx.fillStyle=rng()>.5?'#b78a6322':'#fff4d33a';ctx.fillRect(x+rng()*width,y+rng()*128,2+rng()*5,1+rng()*13);
  }
  for(let v=y+12;v<715;v+=old?52:34){
   ctx.fillStyle=trim;ctx.fillRect(x,v-11,width,3);
   for(let j=12;j<width-12;j+=old?42:31){
    ctx.fillStyle='#f6daa5';ctx.fillRect(x+j-2,v-1,20,21);
    ctx.fillStyle=rng()>.8?'#f6ae51':'#3d5060';ctx.fillRect(x+j,v,16,18);
    ctx.fillStyle='#87969b';ctx.fillRect(x+j+1,v+2,6,7);
    ctx.fillStyle=base;ctx.fillRect(x+j+8,v,1,18);
    ctx.fillStyle='#66544c';ctx.fillRect(x+j-2,v+18,21,2);
   }
   for(let j=6;j<depth-6;j+=14){ctx.fillStyle='#374453';ctx.fillRect(x+width+j,v-6,7,17)}
  }
  if(old){
   const top=y-30;
   poly(ctx,snow?'#a8bbc9':'#364452',x-12,y+5,x+depth*.76,top,x+width+depth,top,x+width+15,y+5);
   for(let j=0;j<width+18;j+=5){
    ctx.strokeStyle=snow?'#f5f6ed':rng()>.4?'#6b7374':'#59656f';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+j-10,y);ctx.lineTo(x+j+depth*.76,top);ctx.stroke()
   }
   ctx.fillStyle=trim;ctx.fillRect(x-12,y+3,width+26,5);
   ctx.fillStyle=snow?'#fff5df':'#9d8a73';ctx.fillRect(x+depth*.76,top-2,width+10,3);
  }else{
   poly(ctx,snow?'#f1f7f7':'#baaba0',x,y,x+depth,y-12,x+width+depth,y-12,x+width,y);
   ctx.fillStyle='#ffeece';ctx.fillRect(x-2,y-2,width+3,4);
   if(rng()>.32){ctx.fillStyle=shade;ctx.fillRect(x+25,y-31,3,26);ctx.fillRect(x+15,y-26,25,2);ctx.fillRect(x+18,y-32,19,2)}
  }
  x+=width*.84;
 }
 const colors=treeTones(season,p.hue);
 for(let j=0;j<7;j++)crown(ctx,90+rng()*x,682-rng()*46,50+rng()*85,47+rng()*41,colors,rng,1.2);
 ctx.restore();
}
function foliage(ctx,p,season){
 const rng=brushRandom(p.seed+933),tones=treeTones(season,p.hue);
 ctx.save();
 if(p.framing<.52){ctx.translate(1536,0);ctx.scale(-1,1)}
 if(p.growth>.19){
  const length=130+Math.floor(p.growth*455);
  for(let j=0;j<14;j++){
   const x=70+rng()*length,y=15+rng()*(175-150*x/(length+70))-40;
   crown(ctx,x,y,48+rng()*95,38+rng()*66,tones,rng,1.16);
  }
  if(p.framing>.34&&season!=='winter'){
   for(let j=0;j<12;j++){
    const start=100+rng()*(length-50),end=64+rng()*Math.max(60,245*(1-start/(length+100)));
    for(let y=10;y<end;y+=6+rng()*8){
     ctx.fillStyle=tones[Math.floor(rng()*5)];ctx.beginPath();ctx.ellipse(start+Math.sin(y/40)*8+rng()*5,y,3+rng()*4,7+rng()*7,rng()-.4,0,7);ctx.fill()
    }
   }
  }
 }
 ctx.restore();ctx.save();
 if(p.side<0){ctx.translate(1536,0);ctx.scale(-1,1)}
 const height=p.growth>.4?220:125;
 for(let i=0;i<12;i++){
  const x=rng()*390,y=676-Math.max(15,1-x/440>0?rng()*height*(1-x/440):15);
  crown(ctx,x,y,65+rng()*63,50+rng()*43,tones,rng,1.32);
 }
 ctx.restore();
}
function air(ctx,p,d,w,season){
 const rain=w.mm>=.1,snow=rain&&w.hi<=2,cold=season==='winter',drizzle=rain&&!snow&&w.mm<2&&(w.sun??0)>=3.5;
 const g=ctx.createLinearGradient(0,0,0,702);
 if(rain){
  g.addColorStop(0,snow?'#cadbeef2':w.mm>=10?'#254363df':'#566d88b8');g.addColorStop(.49,snow?'#c4d6e473':'#a5b4c464');g.addColorStop(1,'#2a466559');
 }else if(cold){
  g.addColorStop(0,'#15599b38');g.addColorStop(.45,'#bdd7eb30');g.addColorStop(1,'#a8d7fa11');
 }else{
  g.addColorStop(0,'#14669e1f');g.addColorStop(.45,'#ffe89415');g.addColorStop(1,'#f989390c');
 }
 ctx.save();if(drizzle)ctx.globalAlpha=.42;ctx.fillStyle=g;ctx.fillRect(0,0,1536,730);ctx.restore();
 const rng=brushRandom(p.seed+d*3961);
 if(!rain){
  const x=p.light*840+350,y=105+50*p.hue;
  const sun=ctx.createRadialGradient(x,y,8,x,y,460);
  sun.addColorStop(0,'#fffaebb0');sun.addColorStop(.22,'#ffe7bd49');sun.addColorStop(1,'#ffdbaa00');
  ctx.save();ctx.globalAlpha=Math.min(1,(w.sun??5)/4);ctx.fillStyle=sun;ctx.fillRect(0,0,1536,683);ctx.restore();
  if(p.growth<.77){
   const base=395+p.framing*660,top=90+p.hue*108;
   for(let j=0;j<3;j++){
    const sx=base+j*41,sy=top+rng()*50,a=3+rng()*8;
    ctx.strokeStyle='#2b494bba';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(sx-a,sy-5);ctx.quadraticCurveTo(sx,sy-3,sx+1,sy+2);ctx.quadraticCurveTo(sx+4,sy-5,sx+a+2,sy-4);ctx.stroke()
   }
  }
  return;
 }
 const n=snow?470:w.mm<2?60+Math.round(w.mm*70):240+Math.min(750,Math.round(w.mm*18));
 for(let i=0;i<n;i++){
  const x=rng()*1536,y=rng()*710;
  ctx.globalAlpha=.07+rng()*(snow?.74:.35);
  if(snow){ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y,1+rng()*4,0,7);ctx.fill()}
  else{ctx.lineWidth=rng()*1.6+.5;ctx.strokeStyle='#dbf4ff';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-1-Math.min(11,w.wind??2),y+4+rng()*(w.mm<2?8:19));ctx.stroke()}
 }
 ctx.globalAlpha=1;
}

'use strict';
// Interior art is independent of rent, climate scores and the building's actual facilities.
// Each row is a transparent window on a 2×2 sheet, followed by a locally chosen still life.
const houseWindows=[
 ['蓝染木窗','蓝花布帘拢在雕花窗下，日头一动，桌上的亮斑也跟着走。',4],
 ['竹楼卷帘','竹帘卷到梁上，芭蕉叶的影子落在竹桌上。',1],
 ['满洲窗','彩色玻璃嵌在绿窗棂里，下面是一排旧花砖。',6],
 ['海风百叶窗','白纱搭在百叶窗上，桌面刷了一层薄薄的白漆。',3],
 ['朱漆格窗','红绳结垂在朱漆窗下，老木桌被袖口磨得发亮。',12],
 ['月洞花窗','一扇圆窗把远处圈了起来，几枝竹叶垂到窗沿。',17],
 ['暖灯长窗','一盏小吊灯，一盆绿萝，浅木台面正好铺开一张地图。',8],
 ['暖阁双窗','厚格帘束在两边，窗台上还搭着一条针织围巾。',16],
 ['木楼暖窗','旧梁上挂着玉米和辣椒，粗木台面还留着年轮。',18],
 ['彩绘暖廊','梁上描着一圈彩云，条纹织毯从桌角垂下来。',15],
 ['青花拱窗','拱顶一圈蓝釉花砖，黄铜小灯悬在一旁。',13],
 ['竹影茶窗','青竹探到帘边，手肘底下是细细的藤编。',7],
 ['风铃蓝窗','蓝漆木窗向外推开，风铃贴着水磨石台面轻轻响。',14],
 ['花荫绿窗','三角梅从绿窗扇旁探进来，窗台是浅金色的木头。',0],
 ['琥珀气窗','琥珀色小玻璃拼成菱格，白蕾丝帘留着手钩的花边。',11],
 ['渔家绳窗','条纹帘子扎在一边，旧船绳上系着两枚玻璃浮球。',14],
 ['椰影藤台','绳编流苏下是宽宽的藤台，扶桑花藏在大叶子间。',3],
 ['红砖花窗','红砖嵌着深木雕花，檐下挂一盏小红灯。',2],
 ['城景横窗','百叶帘拉到了顶，一盏奶白小灯垂在桌角。',11],
 ['素墙竹帘','米白布帘配一卷竹帘，几枝小花绕过了窗角。',10]
];
const tableThings=['山茶花','一篮热带水果','红陶茶具','鲜椰子','扎染方巾','一碗汤粉','两笼点心','青瓷盖碗','一盆多肉','几颗柑橘','绣球花','旧书和眼镜','搪瓷水壶','一碗葡萄','小帆船','铜壶','一篮苹果','小盆景','提灯','阿柚','盆松','搪瓷茶杯','小风扇','一杯野花','旧书和眼镜','一篮桃子','木座钟','旧相机','青花多肉','山景小画','钢笔手账','陶壶盖碗','露营灯','收音机','麦穗花瓶','针线篮'];
// First window is used for the kitchen, the others for a quiet study or an open terrace.
// The fourth and fifth fields are the local objects, not additions to the inventory.
const cityRooms={
 昆明:[13,6,12,0,5],玉溪:[12,13,19,14,5],曲靖:[19,6,13,8,5],保山:[8,19,11,2,0],
 昭通:[8,7,19,16,12],丽江:[8,0,13,18,12],普洱:[11,8,1,2,1],临沧:[11,19,1,7,9],
 楚雄:[19,8,13,8,4],红河:[8,13,11,12,5],文山:[11,19,13,10,5],西双版纳:[1,11,16,1,5],
 大理:[0,12,13,4,7],德宏:[1,13,11,1,2],怒江:[8,11,19,18,2],迪庆:[9,8,7,15,12],
 海口:[2,14,3,3,6],三亚:[3,6,16,3,1],儋州:[15,17,3,1,9],五指山:[1,11,16,1,7],
 琼海:[16,12,3,1,3],文昌:[15,2,16,3,14],万宁:[16,6,15,3,14],东方:[15,12,3,14,9],
 定安:[2,19,13,6,9],屯昌:[11,19,16,1,7],澄迈:[2,14,3,9,7],临高:[15,19,16,14,6],
 白沙:[11,1,19,2,1],昌江:[3,19,15,1,8],乐东:[16,1,3,1,9],陵水:[3,16,15,14,5],
 保亭:[1,11,13,1,3],琼中:[11,19,1,9,1],三沙:[3,6,16,14,3],
 广州:[2,14,13,6,2],韶关:[19,11,8,2,9],深圳:[18,6,3,8,11],珠海:[3,6,18,14,10],
 汕头:[17,2,15,2,6],佛山:[2,19,13,2,17],江门:[14,2,13,7,9],湛江:[15,2,16,14,1],
 茂名:[16,2,3,1,7],肇庆:[13,2,19,17,6],惠州:[12,6,3,10,7],梅州:[17,19,11,2,9],
 汕尾:[15,17,3,14,2],河源:[19,11,12,9,2],阳江:[15,2,3,14,9],清远:[11,19,13,7,6],
 东莞:[6,18,2,9,6],中山:[2,14,13,9,2],潮州:[17,2,19,2,7],揭阳:[17,19,2,7,6],云浮:[19,11,13,8,9],
 北京:[4,14,6,12,7],天津:[14,6,18,12,6],上海:[14,6,18,11,7],重庆:[11,6,18,9,5],
 杭州:[5,6,13,7,10],苏州:[5,14,19,17,7],扬州:[5,19,13,7,6],南京:[14,5,13,17,9],
 无锡:[5,6,12,7,13],绍兴:[5,19,14,12,7],嘉兴:[5,14,19,10,7],湖州:[5,11,19,8,7],
 黄山:[19,5,11,2,17],上饶:[19,5,11,0,7],福州:[2,14,13,7,9],泉州:[17,2,15,2,7],
 厦门:[17,14,3,14,7],漳州:[17,19,3,0,2],舟山:[15,12,3,14,7],宁波:[14,5,15,10,9],
 成都:[11,6,13,7,17],乐山:[11,19,13,7,5],攀枝花:[13,11,12,1,5],甘孜:[9,8,7,12,15],
 阿坝:[9,8,19,15,18],贵阳:[11,6,19,5,2],黔东南:[8,11,19,4,12],湘西:[8,11,13,12,2],
 黔西南:[19,11,13,5,10],桂林:[11,19,12,5,7],北海:[3,2,15,14,6],南宁:[13,6,2,5,9],
 柳州:[11,6,13,5,9],武汉:[14,18,12,5,12],长沙:[13,6,18,9,5],九江:[12,14,19,7,17],
 青岛:[15,14,6,10,14],大连:[15,6,18,14,16],威海:[15,12,6,14,10],烟台:[12,14,15,16,14],
 哈尔滨:[7,14,6,12,16],长春:[7,6,14,16,11],沈阳:[7,14,18,12,11],延边:[7,8,19,16,12],
 锦州:[15,7,6,16,14],保定:[4,6,19,9,17],池州:[5,19,11,7,0],新乡:[19,6,8,12,16],
 遵义:[8,11,13,2,9],海东:[19,7,8,12,15],
 西安:[4,19,6,17,5],洛阳:[4,19,13,0,7],大同:[4,7,19,12,5],拉萨:[9,8,7,15,2],
 西宁:[9,6,7,12,5],乌鲁木齐:[6,7,10,13,15],喀什:[10,19,8,15,13],阿勒泰:[8,7,19,18,12],
 伊犁:[19,8,7,13,10],吐鲁番:[10,19,8,13,15],敦煌:[19,8,6,13,15],
 香港:[18,14,3,6,11],澳门:[2,14,17,6,7],台北:[6,14,18,7,11],台南:[17,14,2,2,9],高雄:[3,6,18,14,1]
};
const localWindows={
 lake:[0,12,13],dai:[1,11,16],plateau:[9,8,7],yun:[8,13,19],port:[3,16,15],
 arcade:[2,17,14],south:[2,13,19],garden:[8,11,19],lane:[5,14,19],north:[7,6,19],
 sea:[15,12,3],city:[6,18,14],village:[19,8,11]
};
function roomRegion(i,cityHash){
 const [p,f,c]=C[i],town=shortName(c);
 const city=p.endsWith('市')||p.endsWith('特别行政区')?provinceName(p):p===f?town:shortName(f);
 if(p==='广东省'&&/惠东|大亚湾/.test(c))return [15,6,3,14,7];
 if(p==='广东省'&&c==='惠阳区')return [13,6,2,8,9];
 if(p==='广东省'&&/天河|南山|福田/.test(c))return [18,6,2,8,6];
 if(p==='上海市'&&/浦东/.test(c))return [18,14,6,11,8];
 if(p==='北京市'&&/朝阳|海淀/.test(c))return [6,18,4,11,12];
 if(p==='海南省'&&f==='海口市'&&/秀英|琼山/.test(c))return [3,2,16,3,6];
 if(f==='重庆郊县')return [8,11,13,9,5];
 if(city==='酒泉'&&town==='敦煌')return cityRooms.敦煌;
 if(cityRooms[city])return cityRooms[city];
 // Smaller places share a regional family, with a stable combination chosen per city.
 const choices=(styles,items)=>{
  const pool=styles.slice(),props=items.slice();
  const pick=xs=>{const n=cityHash%xs.length;cityHash=Math.floor(cityHash/xs.length);return xs.splice(n,1)[0]};
  return [pick(pool),pick(pool),pick(pool),pick(props),pick(props)];
 };
 if(/喀什|和田|阿克苏|克孜勒苏/.test(f))return choices([10,19,8],[13,15,2,16,18]);
 if(p==='西藏自治区'||/玉树|果洛|黄南|海北/.test(f))return choices([9,8,7],[15,12,2,18,16]);
 if(/内蒙古|新疆|吉林|黑龙江|辽宁/.test(p))return choices([7,8,6,19,18],[16,12,11,18,13,15]);
 if(/浙江|江苏|安徽/.test(p))return choices([19,5,13,14,6],[17,7,11,10,0,2]);
 if(/晋中|开封|忻州|渭南|邯郸/.test(f))return choices([4,19,8,14],[12,17,2,16,15]);
 if(/福建/.test(p))return choices([17,19,13,2],[7,2,9,0,17]);
 if(/台湾/.test(p))return [13,6,3,7,1];
 if(/四川|贵州|重庆|湖南|湖北|广西/.test(p)&&!coastal(C[i]))return choices([11,19,13,8,6],[7,9,10,2,0,12]);
 const family=localStyle(i);
 const palette={north:[7,6,8,19,4],sea:[15,12,3,6],city:[6,18,14,13],village:[19,8,11,13]};
 return choices(palette[family]||localWindows[family],[7,12,9,10,8,11,17,2,16]);
}
const innerRooms=new Map();
function interior(i,room){
 const key=i*rooms.length+room;
 if(innerRooms.has(key))return innerRooms.get(key);
 const h=roomAt(i,room),kind=h.style;
 const citySeed=C[i][0]+'·'+C[i][1],cityHash=Array.from(citySeed).reduce((a,b)=>Math.imul(a^b.charCodeAt(0),16777619)>>>0,2166136261);
 const [main,study,open,signature,localAccent]=roomRegion(i,cityHash);
 // Keep the architectural family recognizable. A local room uses the appropriate
 // building form, even in a city with modern studios (e.g. Guangzhou and Haikou).
 const native={lake:0,dai:1,plateau:9,arcade:2,garden:8,lane:5,sea:15}[kind];
 const options={
  city:[19,14,6,18,13],north:[8,19,7,6,18],sea:[15,19,12,3,6],port:[16,15,3,13,19],
  yun:[8,19,11,13,6],lake:[8,19,13,12,0],arcade:[2,17,19,14,13],south:[19,2,13,6,11],
  lane:[19,5,14,6,13],garden:[8,19,11,13,6],plateau:[8,19,7,9,6],dai:[1,11,19,13,16],village:[8,19,11,13,6]
 }[kind];
 // A courtyard and a street rental have different beams, even in the same town.
 const other=options.filter(n=>![main,study,open].includes(n));
 const oldHouse=other[0],simple=other[1];
 const windowId=[simple,main,oldHouse,study,open,native??main][room];
 const prominent=signature;
 const dailyObject=localAccent;
 const left=[8,prominent,h.tags.includes('hearth')?12:17,11,10,houseWindows[windowId][2]][room];
 const food={0:5,1:5,2:6,3:3,4:12,5:7,7:12,8:5,9:15,10:13,11:7,12:5,13:5,14:7,15:9,16:3,17:2};
 const right=[prominent,food[main]??12,dailyObject,8,prominent,dailyObject][room];
 const preferred=[11,9,16,7,17,4][room];
 const objects=[left,right===left?(preferred===left?9:preferred):right];
 if(room===1&&!objects.includes(dailyObject))objects.push(dailyObject);
 if(room===4)objects.push([2,7,9,13].find(k=>!objects.includes(k)));
 const seed=VIEWS[i][1]>>>0;
 // Give each room two stable keepsakes. Keep similar silhouettes apart.
 const twins={0:17,1:7,3:10,4:11,5:16,8:8,11:2,12:18};
 const accents=[[1,4,6,8,10,13],[1,2,3,5,6,11,14],[0,3,11,12,14,15],[4,6,7,9,10,13],[0,2,5,7,9,12],[2,3,8,11,12,13,14,15]][room];
 const first=(seed+room*13)%accents.length;
 for(let n=0,next=0;n<accents.length&&next<2;n++){
  const k=accents[(first+n*(accents.length%3?3:5))%accents.length];
  if(!objects.includes(twins[k])&&!objects.includes(k+20)){objects.push(k+20);next++}
 }
 const [name,note]=houseWindows[windowId];
 const decor={windowId,name,note,objects,flip:!!(seed&1),side:!!(seed&2),
  cloth:(cityHash+room)%6,pattern:(seed>>>4)%4,offset:((seed>>>10)%13)-6,bright:h.bright};
 innerRooms.set(key,decor);return decor;
}

// Bounding boxes refer to the unscaled source painting, including a few pixels of antialiasing.
const tableSprites=[
 [11,6,279,292],[304,26,551,272],[568,33,846,274],[872,21,1115,286],[1118,54,1397,282],
 [9,316,280,552],[298,303,544,552],[554,310,839,548],[862,300,1102,552],[1120,326,1390,545],
 [10,560,285,826],[291,593,550,815],[555,571,840,813],[857,583,1116,818],[1125,555,1388,823],
 [14,836,276,1109],[284,854,548,1102],[552,830,846,1112],[867,830,1068,1110],[1089,874,1395,1091],
 [35,35,306,308],[354,94,584,293],[670,35,895,310],[1022,39,1175,310],
 [28,383,297,604],[340,384,602,593],[665,379,892,600],[957,391,1229,605],
 [56,661,252,899],[341,669,602,902],[642,696,919,884],[960,666,1225,889],
 [79,948,227,1226],[336,1000,594,1215],[678,949,876,1227],[958,967,1220,1220]
];
const clothTints=['#3d6676','#a34f39','#b6813f','#587961','#724458','#386783'];
function runner(g,design,room){
 const {side,cloth,pattern}=design;
 g.save();
 if(side){g.translate(1536,0);g.scale(-1,1)}
 const y=[5,7,12,13,14,15].includes(design.windowId)?777:760;
 // A strip of handwoven cloth follows the perspective of the sill.
 g.transform(1,0,-.26,1,192,y);
 const w=room===5?346:248;
 g.fillStyle='#41231457';g.fillRect(2,3,w+5,263);
 g.fillStyle=clothTints[cloth];g.fillRect(0,0,w,263);
 for(let j=0;j<266;j+=6){
  g.fillStyle=j%12?'#e1ad653b':'#51201819';g.fillRect(0,j,w,2);
 }
 g.fillStyle='#fff0c5ba';
 for(const x of [6,14,w-14,w-6])g.fillRect(x-1,0,3,270);
 for(let j=13;j<260;j+=31)for(let x of [38,w-38]){
  for(let k=-3;k<=3;k++){
   const d=(3-Math.abs(k))*4;
   g.fillRect(x-d,j+4*k,4,4);g.fillRect(x+d,j+4*k,4,4);
   if(pattern%2===0&&k===0)g.fillRect(x,j,4,4);
  }
  if(pattern>=2)g.fillRect(x-10,j+15,24,2);
 }
 g.restore();
}
// Source padding, footprint centre/width and depth differ between a cup, a tray
// and a book lying diagonally. Coordinates below are relative to the opaque sprite.
const feet=[
 [5,.50,.33],[8,.50,.62],[9,.5,.94],[8,.54,.70],[9,.44,.86,.18],
 [9,.46,.32],[7,.61,.65],[9,.5,.93],[6,.48,.47],[10,.52,.34],
 [7,.50,.36],[9,.46,.85,.14],[9,.54,.78],[11,.5,.42],[10,.52,.60],
 [14,.50,.73],[9,.5,.56],[11,.43,.57],[11,.49,.60],[12,.52,.86],
 [2,.42,.42],[2,.49,.62],[2,.48,.58],[3,.48,.58],[2,.47,.86,.105],
 [3,.5,.57],[3,.48,.90],[2,.48,.8],[2,.5,.50],[2,.50,.92,-.075],
 [2,.5,.92],[2,.36,.67,-.15],[2,.5,.78],[3,.46,.83,.055],[3,.4,.42],[2,.51,.68]
];
const stillLife=new Map();
function tabletopArt(id,atlas){
 if(stillLife.has(id))return stillLife.get(id);
 const [l,t,r,b]=tableSprites[id],width=r-l,height=b-t-feet[id][0];
 const art=canvas2d(width,height),mask=canvas2d(width,height);
 art.drawImage(atlas,l,t,width,height,0,0,width,height);
 mask.drawImage(art.canvas,0,0);
 mask.globalCompositeOperation='source-in';
 mask.fillStyle='#361c11';mask.fillRect(0,0,width,height);
 // Soft reflected wood colour under the lip. Keep each sprite's transparency.
 art.globalCompositeOperation='source-atop';
 const bounce=art.createLinearGradient(0,0,0,height);
 bounce.addColorStop(0,'#ffebba21');bounce.addColorStop(.42,'#f2d2a000');
 bounce.addColorStop(.8,'#6135242a');bounce.addColorStop(1,'#2d160b80');
 art.fillStyle=bounce;art.fillRect(0,0,width,height);
 const sprite={art:art.canvas,mask:mask.canvas};
 stillLife.set(id,sprite);return sprite;
}
function tableLayout(design,withCat,aspect){
 const list=design.objects,mirror=design.side,j=design.offset;
 // Two irregular groups leave the middle of the table open. Taller objects
 // stand behind the bowls/books. A travelling cat needs the whole middle.
 const slots=list.length===5?
  [[213,837,268],[1181,889,232],[1353,824,207],[412,894,209],[withCat?508:988,817,withCat?157:191]]:
  [[224,837,281],[1316,842,259],[439,897,217],[1108,894,214]];
 const stretch=1.5/aspect;
 const items=list.map((id,n)=>{
  const [x,y,size]=slots[n];
  return {id,x:(mirror?1536-x:x)+j*2,y:y+j,size:size+j};
 });
 if(withCat)items.push({id:19,x:768,y:872,size:333});
 for(const obj of items){
  const [l,t,r,b]=tableSprites[obj.id],h=b-t-feet[obj.id][0];
  const ratio=obj.size/Math.max(r-l,h)*Math.min(1.24,aspect/1.32);
  obj.w=(r-l)*ratio*stretch;obj.h=h*ratio;
 }
 return items.sort((a,b)=>a.y-b.y);
}
function contactShade(g,x,y,rx,ry,tilt,strength){
 g.save();g.translate(x,y);g.transform(rx,tilt,0,ry,0,0);
 const v=g.createRadialGradient(0,0,0,0,0,1);
 v.addColorStop(0,'#1b0e08');v.addColorStop(.46,'#311708e0');v.addColorStop(.74,'#4d291577');v.addColorStop(1,'#4d291500');
 g.globalAlpha=strength;g.fillStyle=v;g.fillRect(-1,-1,2,2);g.restore();
}
function layTable(g,atlas,decor,design,room,withCat,aspect,sun){
 const items=tableLayout(design,withCat,aspect),stretch=1.5/aspect;
 if(room===2||room===3||room===5)runner(g,design,room);
 // Sunbeams land on the wood first. They must not bleach the contact shadows.
 g.save();
 const edge=g.createLinearGradient(0,705,0,1024);
 edge.addColorStop(0,'#45212a00');edge.addColorStop(1,'rgba(54,34,29,'+(.24-.1*sun)+')');
 g.fillStyle=edge;g.fillRect(0,705,1536,319);
 if(design.flip){g.translate(1536,0);g.scale(-1,1)}
 const light=g.createLinearGradient(130,720,1330,295);
 for(const [at,a] of [[0,.04],[.12,.11],[.15,.36],[.29,.28],[.31,.05],[.37,.04],[.4,.33],[.63,.18],[.66,.02],[.70,.02],[.74,.28],[.93,.2],[1,.04]]){
  light.addColorStop(at,'rgba(255,217,145,'+a*sun+')');
 }
 g.globalCompositeOperation='screen';g.fillStyle=light;g.fillRect(0,0,1536,1024);g.restore();
 const side=design.flip?-1:1,px=g.canvas.height/1024;
 for(const item of items){
  const {x,y,id,w,h}=item,[,cx,foot,slope=0]=feet[id];
  const {art,mask}=tabletopArt(id,id>=20?decor:atlas);item.art=art;
  const baseX=x+w*(cx-.5),baseY=y-h*(.011+Math.abs(slope)*.46);
  const broad=w/stretch;
  g.save();g.globalCompositeOperation='multiply';
  // The silhouette goes away from the window with its FOOT at the pivot.
  // Flattening a right-side-up sprite used to put its top next to the base.
  g.save();g.translate(x,y-h*.035);
  g.globalAlpha=.20+sun*.28;
  g.filter='blur('+Math.max(.45,(3.8+(1-sun)*5)*px)+'px)';
  g.transform(.96,0,-side*(.20+sun*.42)*stretch,-(.19+sun*.095),0,0);
  g.drawImage(mask,-w/2,-h,w,h);g.restore();
  contactShade(g,baseX+side*w*.05,baseY+1,w*(.40+.32*foot),broad*.129,h*slope*.45,.39);
  contactShade(g,baseX,baseY,w*foot*.70,Math.max(6,broad*.053),h*slope*.56,.81);
  // The last few pixels follow the exact lower edge, including the two feet
  // under a tray, a crooked book and the arch below the model boat.
  g.save();g.beginPath();g.rect(x-w*.54,y-h*.23,w*1.1,h*.35);g.clip();
  g.filter='blur('+Math.max(.38,px*2.6)+'px)';g.globalAlpha=.72;
  g.drawImage(mask,x-w*.5+side*1.4*stretch,y-h+Math.max(2,broad*.021),w,h);
  g.restore();g.restore();
 }
 for(const {x,y,w,h,art} of items){
  g.save();g.filter='saturate('+(.87+sun*.14)+') brightness('+(.81+.145*sun+.022*design.bright)+')';
  g.drawImage(art,x-w/2,y-h,w,h);g.restore();
 }
}
function furnish(outside,frame,objects,design,room,withCat,weather,season,aspect,decor){
 const crop=design.windowId%4,wet=weather.mm>=.1,cold=season==='winter';
 const width=Math.round(outside.height*aspect),height=outside.height;
 const g=canvas2d(width,height);
 g.scale(width/1536,height/1024);
 g.fillStyle='#5d412b';g.fillRect(0,0,1536,1024);
 const scale=Math.max(1.5/aspect,1);
 const winW=1536*scale,winH=778*scale*aspect/1.5;
 g.drawImage(outside,0,0,outside.width,outside.height*.75,(1536-winW)/2,(778-winH)*.45,winW,winH);
 const sun=Math.min(1,Math.max(0,((weather.sun??4)-1)/4.5))*(wet?(weather.mm<2?.78:.36):1)*(.75+design.bright*.125);
 const light=[.92,.98,1.04][design.bright]*(wet?.81+.16*sun:cold?.91:.88+.12*sun);
 g.save();
 g.filter='brightness('+light+') saturate('+(wet?.78:cold?.88:1)+')';
 if(design.flip){g.translate(1536,0);g.scale(-1,1)}
 // Bring the viewer closer to the glass. Keep the entire horizontal
 // sill at its original height so objects never intersect the distant view.
 const inset=design.windowId===5?26:42;
 const fx=768*(crop%2)+4+inset,fy=512*(crop>>1)+4;
 g.drawImage(frame,fx,fy+23,760-2*inset,343,0,0,1536,744);
 g.drawImage(frame,fx,fy+366,760-2*inset,138,0,744,1536,280);
 g.restore();
 g.save();
 if(wet||cold)g.filter=wet?'brightness(.87) saturate(.84)':'brightness(.95)';
 layTable(g,objects,decor,design,room,withCat,aspect,sun);
 g.restore();
 return g.canvas;
}

// A lamp in the gap between the two groups. When the cat is there the light
// stays off the edge of the frame. Never draw a second lamp over the first.
function previewLight(i,room,withCat){
 const design=interior(i,room),items=tableLayout(design,withCat,1.5);
 const placed=items.find(o=>o.id===18||o.id===32);
 const add=!placed&&!withCat;
 const x=placed?placed.x/15.36:withCat?(design.flip?92:8):50;
 const glow=add?'<canvas class="deskLight" width="330" height="360"></canvas>':'';
 return '<div class="daylight" style="--lamp:'+x+'%" aria-hidden="true">'+glow+'</div>';
}
async function lightLamp(canvas){
 const sheet=await bitmap('trinkets');
 if(!canvas.isConnected)return;
 const g=canvas.getContext('2d'),{art}=tabletopArt(32,sheet);
 contactShade(g,165,307,136,30,0,.59);
 contactShade(g,165,304,90,12,0,.9);
 g.drawImage(art,91,27,148,278);
 const light=g.createRadialGradient(165,161,2,165,161,135);
 for(const [at,col] of [[0,'#fffef1'],[.15,'#fffacc'],[.33,'#ffde7ddf'],[.53,'#ffac4272'],[1,'#ffad5100']])light.addColorStop(at,col);
 g.globalCompositeOperation='screen';g.fillStyle=light;g.fillRect(0,0,330,310);
}

'use strict';
// Rebuild a window from its stable address, the chosen historical year and the date.
async function renderWindow(pic,year,small=false,override=null,start=0,withCat=false,room=1,aspect=1.5){
 const game={year,start};
 const {i,d}=viewAt(pic),w=override||weather(i,game,d),p=layout(i);
 const season=seasonAt(i,d,w,game),rain=w.mm>=.1,cold=season==='winter',tile=tileFor(i,d,w,game);
 const design=interior(i,room);
 const [src,frame,objects,decor]=await Promise.all([bitmap(tile.id),bitmap('room'+(design.windowId>>2)),bitmap('room5'),bitmap('trinkets')]);
 const width=small?576:1536,height=width*2/3,ctx=canvas2d(width,height);
 ctx.scale(width/1536,width/1536);
 // Local scenes keep their painted orientation and skyline. Trim the atlas seams first.
 const iw=src.naturalWidth,ih=src.naturalHeight;
 let tw,th,tx,ty;
 if(tile.crop){
  const [left,top,right,bottom]=tile.crop,pad=5;
  const sw=(right-left)*iw-pad*2,sh=(bottom-top)*ih-pad*2;
  tw=Math.min(sw,sh*2);th=tw/2;
  tx=left*iw+pad+(sw-tw)*.5;ty=top*ih+pad+(sh-th)*tile.focus;
 }else{
  const j=tile.j??-1;
  const region=j===-1?[iw*.18,ih*.04,iw*.62,ih*.465]:[iw*(j%2)*.5+9,ih*(j>>1)*.5+9,iw*.5-18,ih*.5-18];
  tw=region[2]/p.zoom;th=Math.min(region[3],tw*.5);
  tx=region[0]+(region[2]-tw)*p.offset;
  ty=region[1]+(region[3]-th)*(/^(canton|bund|cbd|towers|victoria|metro|lhasa|bay)$/.test(p.type)?.005:.04+p.vertical*.38);
 }
 const bw=tile.crop&&!small?Math.ceil(tw/2)*2:768,base=canvas2d(bw,bw/2);
 base.drawImage(src,tx,ty,tw,th,0,0,bw,bw/2);
 sceneryColors(base,bw,bw/2,season,w);
 ctx.save();if(!tile.crop&&p.mirrored){ctx.translate(1536,0);ctx.scale(-1,1)}
 const afterRain=!rain&&d>0&&weather(i,game,d-1).mm>=1;
 ctx.filter=rain&&w.sun>=3.5&&w.mm<2&&!cold?'brightness(.96) saturate(.90)':rain?(cold?'brightness(.96) saturate(.50) contrast(.91)':'brightness(.75) saturate(.60) contrast(.87)'):
  cold?'saturate(.79) brightness(1.02)':afterRain?'saturate(1.09) brightness(1.03)':'none';
 ctx.imageSmoothingEnabled=!!tile.crop;
 ctx.drawImage(base.canvas,0,0,1536,768);ctx.restore();
 if(!tile.crop)nearbyBuildings(ctx,p,season);
 if(afterRain){
  const g=ctx.createLinearGradient(0,0,1536,550);g.addColorStop(0,'#ffb9585a');g.addColorStop(1,'#e8833714');ctx.fillStyle=g;ctx.fillRect(0,0,1536,753);
 }
 if(!tile.crop)foliage(ctx,p,season);
 air(ctx,p,d,w,season);
 if(w.aqi>100||w.rh>84||w.sun<2){
  ctx.fillStyle=w.aqi>100?'rgba(211,188,157,'+Math.min(.34,(w.aqi-100)/450+.09)+')':w.rh>84?'#dee8ec24':'#45537820';
  ctx.fillRect(0,0,1536,768);
 }
 return furnish(ctx.canvas,frame,objects,design,room,withCat,w,season,aspect,decor);
}
const viewCacheKey=(year,pic,small)=>year+'-'+pic+'-'+Number(small);
async function encodeWindow(pic,year,small,start,withCat,room,aspect){
 const surface=await renderWindow(pic,year,small,null,start,withCat,room,aspect);
 const blob=await new Promise(resolve=>surface.toBlob(resolve,'image/jpeg',small?.86:.94));
 if(!blob)throw new Error('窗景输出失败');
 return URL.createObjectURL(blob);
}
function windowURL(pic,year,small,start=0,withCat=false,room=1,aspect=1.5){
 const key=room+'-'+aspect+'-'+Number(withCat)+'-'+start+'-'+viewCacheKey(year,pic,small);
 if(photoCache.has(key)){
  const entry=photoCache.get(key);photoCache.delete(key);photoCache.set(key,entry);return entry;
 }
 const rendering=encodeWindow(pic,year,small,start,withCat,room,aspect);
 rendering.catch(()=>{if(photoCache.get(key)===rendering)photoCache.delete(key)});
 photoCache.set(key,rendering);
 if(photoCache.size>48){
  const oldest=photoCache.keys().next().value,drop=photoCache.get(oldest);
  photoCache.delete(oldest);drop.then(url=>setTimeout(()=>URL.revokeObjectURL(url),10000)).catch(()=>{});
 }
 return rendering;
}
function showView(img,aspect=1.5){
 const {pic,yr,small,start,cat,room}=img.dataset;
 const token=img.dataset.render=String(aspect);
 const current=()=>img.isConnected&&img.dataset.render===token;
 delete img.dataset.ready;
 function failed(err){
  if(!current())return;
  img.onerror=img.onload=null;
  console.error('窗景加载失败',pic,room,aspect,err);
  img.src=artURL(27);img.dataset.ready='error';
 }
 windowURL(+pic,+yr,small==='1',+start,cat==='1',+room,aspect).then(url=>{
  if(!current())return;
  img.onload=()=>{if(current()&&img.currentSrc===url)img.dataset.ready='true'};
  img.onerror=failed;img.src=url;
 }).catch(failed);
}
// Measure the available space, so narrow screens keep both the window and the desk.
const roomSize=new ResizeObserver(entries=>{
 for(const {target:img,contentRect:box} of entries){
  if(!img.isConnected||!box.height||!box.width)continue;
  const aspect=Math.max(.4,Math.min(2.8,Math.round(40*box.width/box.height)/40));
  if(Number(img.dataset.render)!==aspect)showView(img,aspect);
 }
});
const pendingViews=new Set();
let paintFrame=0;
function paintNext(){
 paintFrame=0;
 for(const img of pendingViews){
  pendingViews.delete(img);
  if(img.isConnected){watchView.unobserve(img);showView(img);break}
 }
 if(pendingViews.size)paintFrame=requestAnimationFrame(paintNext);
}
const watchView=new IntersectionObserver(items=>{
 for(const e of items)if(e.isIntersecting)pendingViews.add(e.target);else pendingViews.delete(e.target);
 if(!paintFrame&&pendingViews.size)paintFrame=requestAnimationFrame(paintNext);
},{rootMargin:'130px'});
function hydrate(container){
 for(const img of container.querySelectorAll('img[data-pic]')){
  if(img.classList.contains('backdrop')){roomSize.disconnect();roomSize.observe(img)}
  else if(img.closest('.photos,#places,.roomChoice,.visitList'))watchView.observe(img);
  else showView(img);
 }
}
function sceneryImg(pic,alt,cls,room,includeCat=!!s.withCat){
 if(!rooms[room])room=1;
 const small=cls==='previewArt'||cls==='coverScene'||cls==='backdrop'||cls==='framed'||cls==='hero'?0:1;
 return '<img class="'+cls+'" data-pic="'+pic+'" data-room="'+room+'" data-cat="'+Number(includeCat&&canHost(s,room))+'" data-yr="'+s.year+'" data-start="'+(s.start||0)+'" data-small="'+small+'" alt="'+clean(alt)+'">';
}

'use strict';
const $=id=>document.getElementById(id),pop=$('pop'),storeKey='sojourn.window.1.2021.2022.2023.2025';
const clean=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(text,cmd,cls='',extra='')=>'<button type="button" class="'+cls+'" data-go="'+cmd+'" '+extra+'>'+text+'</button>';
const storyArt=pic=>pic===6&&!s?.withCat?38:pic;
const im=(pic,alt='',cls='',room=1)=>viewPic(pic)?sceneryImg(pic,alt,cls,room):'<img alt="'+clean(alt)+'" class="'+cls+'" src="'+artURL(storyArt(pic))+'">';
const arrow=icon('more',17);
const line=(a,b)=>'<div class="kv"><span>'+a+'</span><strong>'+b+'</strong></div>';
const tip=x=>'<p class="note">'+x+'</p>';
const warn=x=>'<p class="warn">'+x+'</p>';
const section=x=>'<h3>'+x+'</h3>';
const tag=(x,cls='')=>'<span class="tag '+cls+'">'+x+'</span>';
const bar=(a,b)=>'<div class="bar"><span style="width:'+Math.min(100,100*a/b)+'%"></span></div>';
const primary=(t,cmd,disabled=false)=>button(t,cmd,'primary',disabled?'disabled':'');
const chip=(t,cmd,on=false)=>button(t,cmd,'chip '+(on?'selected':''));
const cluster=x=>'<div class="cluster">'+x+'</div>';
let s,book=[],sound=false,unsaved=false,audioCtx,toastId,autoTimer,autoEnd,autoPause;
let unreadable=null;
function load(){
 try{
  unreadable=localStorage.getItem(storeKey);
  const v=JSON.parse(unreadable);
  book=Array.isArray(v?.book)?v.book:[];sound=!!v?.sound;profile=v?.profile||'旅人';
  if(v?.s?.version===1&&validSave(upgradeSave(v.s))){s=slot=upgradePictures(v.s);profile=v.profile||s.nickname}
  if(slot||v&&v.s===null)unreadable=null;
 }catch{unsaved=!unreadable}
 s??=newLife();
}
function save(){
 // Changing preferences must never erase a save that failed to load.
 if(unreadable&&mode!=='game')return;
 if(mode==='game')slot=s;
 try{
  if(slot&&!validSave(slot)){unsaved=true;return}
  if(unreadable)localStorage.setItem(storeKey+'.recovery',unreadable);
  localStorage.setItem(storeKey,JSON.stringify({s:slot,book,sound,profile}));
  unreadable=null;unsaved=false;
 }catch{unsaved=true}
}
const scoreEdition=g=>g.dailyFrom===0?'daily':g.dailyFrom<g.day?'mixed':g.log.some(r=>r.win==null)?'legacy':moodScale(g)===5?'fifths':g.climateVersion===1?'seasons':'thirds';
function finish(){
 s.ended=true;
 const rec={id:s.id,scoring:scoreEdition(s),year:Y[s.year],start:s.start||0,days:s.day,n:s.wins,name:s.nickname,money:s.money,moves:s.moves.length,photos:s.photos.length};
 book=book.filter(b=>b.id!==s.id);book.unshift(rec);save();
}
function chime(){
 if(!sound||!window.AudioContext)return;
 audioCtx??=new AudioContext();const ctx=audioCtx,t=ctx.currentTime;
 const osc=ctx.createOscillator(),g=ctx.createGain();osc.frequency.value=523+Math.random()*50;osc.connect(g);g.connect(ctx.destination);
 g.gain.value=.035;g.gain.exponentialRampToValueAtTime(.00001,t+.26);osc.start();osc.stop(t+.3);
}
function toast(msg){$('toast').textContent=msg;$('toast').className='visible';clearTimeout(toastId);toastId=setTimeout(()=>$('toast').className='',3000)}
function modal(title,body,wide=false){
 for(const img of pop.querySelectorAll('img[data-pic]'))watchView.unobserve(img);
 pop.className=wide?'wide':'';
 pop.innerHTML='<header><h2 id="heading">'+title+'</h2>'+button(icon('close',26),'close','x','aria-label="关闭"')+'</header><div class="contents">'+body+'</div>';
 hydrate(pop);
 if(!pop.open)pop.showModal();rentalShortcut(pop);
 pop.scrollTop=0;pop.querySelector('.x').focus({preventScroll:true});
}
function closePanel(){for(const img of pop.querySelectorAll('img[data-pic]'))watchView.unobserve(img);if(pop.open)pop.close();pop.innerHTML=''}
const navItems=[['map','找住处','map'],['case','行囊','bag'],['paw','街坊','people'],['photo','相册','album'],['book','手账','journal'],['trophy','榜单','rank']];
function dock(){
 return '<nav aria-label="旅居工具">'+navItems.map(([k,t,cmd])=>button(icon(k,33)+'<span>'+t+'</span>',cmd,'dockBtn')).join('')+'</nav>';
}
function ambience(w){
 const how=skyIcon(w),kind=how==='rain'?'drops':how==='snow'?'snowy':'motes',n=kind==='drops'?Math.min(78,10+Math.round(w.mm*4)):kind==='motes'&&w.sun<2?0:18;
 return '<div class="weatherFX '+kind+'" style="--slant:'+Math.min(28,Math.round(3+w.wind*2.6))+'deg;--drop:'+(w.mm<2?11:25)+'px;--drift:'+Math.min(14,Math.round(w.wind*1.6))+'%">'+Array.from({length:n},(_,i)=>'<i style="left:'+rand(i+12)*100+'%;animation-delay:-'+rand(i+91)*15+'s;animation-duration:'+((kind==='drops'?.6:4)*(1+rand(i+31)))+'s"></i>').join('')+'</div>';
}
// Keep the same scene node so watching the weather doesn't reset the plan or the day.
let windowScroll=0;
function toggleView(force){
 const node=$('game'),toggle=node.querySelector('.windowToggle');
 if(!toggle||pop.open)return;
 const open=force??!node.classList.contains('windowOpen');
 if(open)windowScroll=window.scrollY;
 node.classList.toggle('windowOpen',open);
 toggle.setAttribute('aria-expanded',String(open));
 toggle.setAttribute('aria-label',open?'收起窗景':'放大窗景');
 toggle.focus({preventScroll:true});
 if(!open)window.scrollTo(0,windowScroll);
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&$('game').classList.contains('windowOpen'))toggleView(false);
});
function home(){
 $('game').className='';
 const w=today(s),pic=scene(s),d=Math.min(s.day,lastDay(s)),loc=place(s.city);
 const daylight=w.mm>=10||w.sun<2?0.33:w.mm>1?0.58:1;
 const scenePart='<section class="view" id="view" aria-label="今天的窗景" style="--glow:'+daylight+'">'+im(pic,loc+' · '+interior(s.city,s.room).name,'backdrop',s.room)+
 (s.ended?'':previewLight(s.city,s.room,s.withCat))+ambience(w)+
 button('<span>'+icon('expand',19)+'<b>看窗景</b></span><em>'+icon('close',19)+' 收起窗景</em>','lookWindow','windowToggle','aria-label="放大窗景" aria-expanded="false"')+
 '<div class="hud"><div class="hudLeft">'+button('<strong>'+loc+icon('down',15)+'</strong><span>'+icon('house',18)+'<span class="windowName">'+interior(s.city,s.room).name+' · </span>'+roomAt(s.city,s.room).name+'</span>','map','where')+
 (s.ended?button(icon(skyIcon(w),28)+degrees(w),'weather','temp'):'')+'</div>'+
 '<div class="hudRight">'+button(icon('wallet',24)+yuan(s.money),'cash','stat')+button(icon('heart',23)+s.wins+' 天','mood','stat')+'</div></div>'+
 (!s.ended&&s.withCat?button(icon('paw',24),'myCat','catMark','aria-label="我的猫阿柚" title="看看阿柚"'):'')+
 '<div class="viewBtns">'+button(icon('settings',24),'settings','circle','aria-label="游戏设置与帮助" title="设置与帮助"')+(!s.ended?button(icon('camera',29),'snap','circle','aria-label="拍张打卡照" title="拍张打卡照"'):'')+'</div>'+dock()+'</section>';
 const a=s.ended?{}:actions(s),v=!s.ended?evaluate(s,s.plan,a):null;
 const heading='<div class="today"><div><div class="dayNo">第 '+String(Math.min(yearDays(s),d+1)).padStart(2,'0')+' 天 <span>/ '+yearDays(s)+'</span></div><h1>'+stamp(d)+'</h1></div>'+
 button('<span class="sprig">'+icon('leaf',20)+'</span>旅居<br>手记','settings','seal','aria-label="旅居模拟器 · 玩法与设置"')+'</div>'+bar(s.day,yearDays(s));
 const sheet=s.ended?'':daySheet(a,v);
 const end='<section class="endNote">'+icon('heart',45)+'<h2>'+s.wins+' 个好心情日</h2><p>在 '+Object.keys(s.towns).length+' 个地方住过，留下 '+s.photos.length+' 张照片。</p>'+primary('翻开全年手账','end')+button('再过一年','reset','outline')+'</section>';
 $('game').innerHTML=scenePart+'<aside class="paper"><div class="page'+(s.ended?'':' live')+'">'+(s.ended?heading+end:sheet)+(unsaved?warn('浏览器未能保存，请到设置里导出存档。'):'')+'</div></aside>';
 hydrate($('game'));
 const lamp=$('game').querySelector('.deskLight');
 if(lamp)lightLamp(lamp).catch(err=>{if(lamp.isConnected)console.error(err)});

}
function refresh(){save();home()}

'use strict';
const priceUnit=(i,r=0)=>yuan(+unitRent(i,r).toFixed(2))+'/㎡·月';
const housingSource=i=>clean(C[i][1].endsWith('自治州')?COSTS[i].housing.replace(C[i][1],shortName(C[i][1])):COSTS[i].housing);
function costCard(i){
 const v=COSTS[i],visit=!!zone(i);
 const month=visit?'36 ㎡ 月租参考':'36 ㎡ 独厨一居月租';
 const monthly=rateFor(i,1,2)*30;
 const base=priceUnit(i)+(v.small?'（40 ㎡ 以下）':'');
 return '<div class="costCard"><div class="budgetTop"><div><small>'+month+'</small><b>'+yuan(monthly)+'</b></div>'+
 '<div><small>三餐和日用</small><b>'+yuan(dailyBudget(i))+' / 天</b></div>'+
 '<div><small>邻镇一日游</small><b>'+yuan(localPrice(i,70))+'</b></div></div>'+
 '<details><summary>价格依据 · '+housingSource(i)+'</summary>'+
 line('住宅月租参考',base)+(v.small?line('40 至 69.9 ㎡',priceUnit(i,4)):'')+
 line(clean(v.spending),yuan(+v.daily.toFixed(2))+' / 人 / 天')+
 line('最近车站 / 机场'+(v.proxy?'（代理）':''),v.rail+' / '+v.air+' km')+
 tip('金额均为人民币。居民支出按原资料换算至约 2025 年价格，仅用于估算日用和出游。月租按面积折算，单晚取整后乘 30。'+
 (visit?'月租仅供比较，实际停留以出行准备为准。':'地市参考可能由多个区县共用。')+'价格不随天气年份变化。')+'</details></div>';
}
function tripOptions(q,key,k){
 if(!q.route)return '';
 const items=q.options.map(x=>button('<span>'+ways[x.mode]+'<small>约 '+x.hours+' 小时 · '+routeTime(x)+'</small>'+(x.blocked?'<small>无承运记录</small>':x.lead?'<small>'+(x.service||'模拟')+' · '+(x.wait?'等 '+x.wait+' 天':'今天可出发')+'</small>':'')+'</span><b>'+yuan(x.total)+'</b>',
  'via:'+key+k+':'+x.mode,'way','aria-pressed="'+(x===q.route)+'" '+(x.blocked?'disabled':''))).join('');
 return '<div class="wayList"><div class="hrow"><b>怎么搬过去？</b><small>含行李 · 估算</small></div><div class="wayOptions">'+items+'</div>'+
 tip('两地直线约 '+q.km+' 公里。路线可能需要换乘，未查询实时班次。'+(q.over?'抵达 '+dated(s,q.arrive)+'，当天占 '+q.slots+' 段。':''))+'</div>';
}
function routeDetails(x){
 const ticket={petVan:'陆路接送',air:'经济舱机票',rail:'火车票',port:'过关交通',car:'打车',van:'搬家车',boat:'陆路车票',bus:'客车票'}[x.mode];
 const ferries=Number.isInteger(x.ferries)&&x.ferries>0?x.ferries:0;
 const transfer=ferries?'渡轮'+(x.viaPort?'及口岸':'')+' · '+ferries+' 次过海估算':'渡轮或口岸换乘';
 const leg=ferries&&['boat','petVan'].includes(x.mode)?'车船约 '+x.distance+' km · 陆路票':ticket+' · 约 '+x.distance+' km';
 const access=(text,km,price)=>price?line(text+(km?' · '+km+' km':''),yuan(price)):'';
 return '<div class="fareRows">'+line(leg,yuan(x.ticket))+
 (x.fees?line('机建及燃油预估',yuan(x.fees)):'')+
 access('出发接驳',x.firstKm,x.start)+access('到达接驳',x.lastKm,x.end)+
 (x.transfer?line(transfer,yuan(x.transfer)):'')+
 (x.bohai?tip(x.mode==='rail'?'铁路沿渤海绕行，经天津、济南附近估算里程。':'按大连与山东半岛间的车船联程估算。'):'')+
 (ferries?tip('过海时间和船费为游戏估算。'+(x.pet?'带猫过海需另查实际承运条件。':'')):'')+
 (x.delivery?line('寄运 · 计费 '+x.billed+' kg',yuan(x.delivery)):'')+
 (x.packing?line('装箱保护 · '+x.pieces+' 件',yuan(x.packing)):'')+
 (x.handling?line('两头搬运',yuan(x.handling)):'')+
 (x.pet?line(x.mode==='air'&&x.service?'阿柚 · 携宠客舱估算':x.mode==='rail'||x.mode==='air'?'阿柚 · 专项托运':'阿柚 · 宠物接送',yuan(x.petRide))+
  (x.petService?line('检查与手续',yuan(x.petService)):'')+line('新房宠物清洁',yuan(x.clean)):'')+
 (x.sample?tip('票价参考这条线路的公开历史样本。'): '')+'</div>';
}
function movingBill(x){
 return '<div class="movingBill">'+line(ways[x.mode]+' · 搬家合计',yuan(x.total))+routeDetails(x)+'</div>';
}
function moveHistory(m){
 if(!m.route)return line('另付搬家费',yuan(m.cost));
 return '<details class="tripRecord"><summary>'+stamp(m.d)+' · '+ways[m.route.mode]+'　'+yuan(m.cost)+'</summary>'+
 tip(place(m.from)+' → '+place(m.to)+(m.route.service?' · '+clean(m.route.service):'')+(m.arrive>m.d?' · '+stamp(m.arrive)+' 抵达':''))+routeDetails(m.route)+'</details>';
}
function validMove(m,n){
 const x=m.route;
 if(!n(m.cost))return false;
 if(x==null)return true;
 return !!C[m.from]&&!!C[m.to]&&n(m.d)&&Object.hasOwn(ways,x.mode)&&
 ['distance','ticket','start','end','transfer','fees','firstKm','lastKm','delivery','packing','handling','billed','pieces','hours'].every(k=>n(x[k]))&&
 x.fare===x.ticket+x.start+x.end+x.fees+x.transfer&&x.boxes===x.delivery+x.packing+x.handling&&x.total===m.cost&&
 (x.pet==null||[x.pet,x.petRide,x.petService,x.clean].every(n)&&x.pet===x.petRide+x.petService+x.clean)&&
 x.total===x.fare+x.boxes+(x.pet||0);
}

'use strict';
function companionSwitch(){
 return button(icon('paw',25)+'<span><b>'+(s.withCat?'带阿柚一起住':'一个人出发')+'</b><small>'+
  (s.withCat?'猫粮猫砂 ¥12 / 天 · 只找能养猫的房子':'想带自家的猫？先算算花销')+'</small></span>'+arrow,'companion','companionSwitch');
}
function chooseCompanion(){
 if(!beginning())return;
 modal('这一年，和谁一起住？',
  tip('一个人出发，也能在街坊家遇见猫和狗。你搬走后，它们留在原来的院子里。')+
  section('如果带上自家的橘猫阿柚')+
  line('首站用品与清洁','¥200 ＋ ¥120')+line('猫粮和猫砂 · 每天 ¥12','全年 '+yuan(yearDays(s)*catCosts.daily))+
  line('不搬家也要多留',yuan(yearDays(s)*catCosts.daily+catCosts.kit+catCosts.clean))+
  tip('只住独厨一居室、院子或一层开间、露台整套房和当地特色房。本局带猫不开放跨境入住。每次换房另付清洁费和宠物运输费。长途要花一段时间办手续，提前 1 至 3 天准备。')+
  tip('阿柚在新家会紧张。前三天留一点时间陪它，能让你也安下心。第一站确认入住后，这一年的选择就定了。')+
  tip('带猫时可限定铁路和航空只用有公开案例的班次。没有案例的路线可能需要改坐专车，部分跨海地点会受限。也可允许游戏模拟。未预约时可在爪印里切换。')+
  primary('一个人出发','bring:0')+button('带阿柚 · 仅用有案例的车次和航班','bring:1','outline')+button('带阿柚 · 也接受模拟班次','bring:2','outline'));
}
function catStatus(){
 const b=s.catBooking;
 if(b){
  const name=shortName(C[b.to][2]);
  if(b.ready===null&&s.plan.includes('prepareCat'))return '今天给阿柚办手续 · '+name;
  if(b.ready!=null)return name+' · '+(b.ready<=s.day?'预约在今天，记得出发':'还要等 '+(b.ready-s.day)+' 天');
 }
 return catSettling(s)?'阿柚在适应新家 · 还要 '+(3-s.stay)+' 天':'阿柚在窗边打盹';
}
function catPage(){
 if(!s.withCat||s.ended)return;
 const b=s.catBooking;
 let body=im(scene(s),'窗边的阿柚','hero')+section(catStatus());
 body+=tip(s.sampleOnly?'铁路、航空只用有案例的班次，专车为模拟。':'已允许使用模拟班次。现实能否承运和余位均未确认。')+
  (!b?chip(s.sampleOnly?'也允许模拟班次':'只用有案例的车次和航班','catScope'):tip('已有随行预约，取消后可以更改班次范围。'));
 if(b)body+=petInfo(s.city,b.to,quote(s,b.to,b.room,b.mode).route)+choice('case',place(b.to)+' · '+ways[b.mode],b.ready==null?'过完今天后，才能办好预约。':dated(s,b.ready)+' 当天出发，点这里回选房页确认。','catReturn')+
   tip('预约只在出发当天有效。错过后要重新安排，出发前取消不扣钱。')+chip('取消这次随行安排','cancelCat');
 body+=tip(catSettling(s)?'小毯子已经从箱子里拿出来了。今天留一段陪阿柚，安顿压力会少 8 分。':'它已经知道哪个角落最暖了。有空坐一会儿，给它梳梳毛。')+
  line('猫粮和猫砂 · 每晚结算',yuan(catDay(s)))+tip('换住处前先看房东是否允许养猫。长途要提前办手续，准备好后再结算运输和清洁费用。');
 for(let j=s.moving;j<3;j++){
  const plan=editPlan(s,j,'myCat');
  body+=choice('paw',part[j]+'陪阿柚',planNames(plan,actions(s)),'choose:'+j+':myCat');
 }
 if(s.moving===3)body+=tip('今天都在路上，到家就先让它安静休息。');
 modal('我的猫 · 阿柚',body+cluster(chip('生活账本','cash')+chip('去看当地街坊','people')));
}
function petInfo(from,to,x){
 if(!x||!x.pet)return '';
 const sample=petExample(from,to,x.mode);
 if(sample)return section(sample[3]+' · '+sample[4])+tip(sample[5]+' 公开'+(x.mode==='air'?'携宠进客舱':'同车托运')+'案例。游戏按这段行程模拟预约，接驳、出发日、费用和余位需另查。');
 if(x.blocked)return warn('这段行程没有对应的宠物承运记录。可改走其他路线，或点爪印调整班次范围。');
 return tip(['rail','air'].includes(x.mode)||x.ferries?'模拟联程 · 没有对应班次资料，实际承运资格未知。':'模拟专车接送，费用按距离估算。');
}
function catMoveNote(q,key,k){
 if(!s.withCat||q.stay)return '';
 if(q.first)return tip('首次入住付随行用品和房屋清洁费。以后换房还要安排阿柚的交通。');
 const b=s.catBooking,matching=b&&b.to===+key.split(':')[0]&&b.mode===q.mode;
 if(q.blocked)return petInfo(s.city,+key.split(':')[0],q.route);
 const pet=petInfo(s.city,+key.split(':')[0],q.route)+tip('合计已含阿柚的 '+yuan(q.pet)+'。新家前三晚，记得陪陪它。');
 if(!q.wait)return pet+(q.lead?tip('预约在今天，确认搬家后扣费。今天不走，明天需要重新预约。'):b?warn('现在搬家会取消之前的随行安排。'):'');
 if(matching&&b.ready!=null)return pet+warn('阿柚还要等 '+q.wait+' 天，预约在 '+dated(s,b.ready)+' 当天出发。');
 if(matching&&s.plan.includes('prepareCat'))return pet+tip('今天已安排办手续，计划 '+dated(s,q.depart)+' 当天出发。');
 if(q.arrive+nights(s,k)>yearDays(s))return pet+warn('准备好再出发，剩下的天数已不够这份租期。');
 return button('预约 '+dated(s,q.depart)+' 带阿柚出发 · 1 段','catBook:'+key+k+':'+q.mode,'outline catBook',s.moving||s.ended?'disabled':'')+
  tip(s.moving?'今天正在搬家，明天才能办。':'今天用一段时间办手续，出发当天再付费。')+pet;
}
function bookCat(i,r,k,via){
 if(!s.withCat||s.moving||s.ended)return;
 const q=offer(s,i,r,k,via);
 if(!q.wait||q.blocked)return;
 let body=section(place(i)+' · '+ways[via])+petInfo(s.city,i,q.route)+line('预约出发日',dated(s,q.depart))+
  tip('仅当天有效，错过要重新预约。出发前可在窗边爪印里取消，不扣钱。')+
  tip('联系承运方、安排检查、准备材料。先占用今天一段时间，搬家时再扣费。只为这个目的地和交通方式做准备，房间可以再选。')+
  (s.catBooking?warn('确认新安排会替换上一次随行准备。'):'');
 for(let j=0;j<3;j++){
  const draft={...s};
  if(planCat(draft,i,r,k,via,j))body+=choice('case',part[j]+'办理',planNames(draft.plan,actions(draft)),
    'catSlot:'+i+':'+r+':'+k+':'+via+':'+j);
 }
 modal('给阿柚办随行手续',body+tip('如改掉今天的办理安排，手续不会生效。游戏仅模拟时间与花费，实际班次和可托运条件需另查。'));
}

'use strict';
const choice=(k,title,note,cmd,price='',disabled=false)=>button(icon(k,30)+'<div><strong>'+title+'</strong><small>'+note+'</small></div>'+(price?'<b>'+price+'</b>':'')+arrow,cmd,'choice',disabled?'disabled':'');
const planNames=(p,a)=>p.filter(x=>x!=='.').map(x=>a[x].name).join(' · ');
const reason=(r,detail=false)=>{
 if(r.base!=null)return dailyReason(r,detail);
 const [w,h,l,a,e,t]=r.pts;
 const rows=[['天气',w,r.moving===3?'全天在路上':r.streak?'连续三天'+clean(r.streak)+(r.tired?'，天气少 1 点。'+weatherCareText(s):'，给自己留了时间，保住天气分。'):'最高温 20 至 28℃、降水不足 5 mm，各算一点'],['住宿',h,r.homeNote?clean(r.homeNote):'当时的住处和使用的设施'],['交流',l,l===2?'一次聊到了心里':l?'有人回应了你':'今天独自过'],['活动',a,a===2?'留了两段给喜欢的事':a?'抽空做了一件自己的事':'时间用在了别处'],['装备',e,e?'带来的东西派上了用场':'只算实际用上的装备'],['安顿',t,r.worried?(t===-2?'还有行李，阿柚也在适应新家':'阿柚还在适应新家'):t?'早晨还有没收拾好的行李':'生活已经安稳']];
 return (detail?rows.map(([name,num,desc])=>line(name+'<br><small>'+desc+'</small>',num>0?'+'+num:String(num))).join(''):rows.map(([name,num])=>tag(name+' '+(num>0?'+':'')+num)).join(''))+(r.impaired?warn('昨天的工作还挂在心上，长活动或谈心少投入了 1 点。'):'')+tip('这是过去的日子，按当时的规则保留记录。');
};
function toggleRoomView(){
 const btn=pop.querySelector('button.viewPreview');
 const expanded=btn.parentNode.classList.toggle('enlarged');
 btn.setAttribute('aria-expanded',String(expanded));
 btn.querySelector('span').textContent=expanded?'收起':'看大图';
}
function roomPreview(i,r){
 const h=roomAt(i,r),style=interior(i,r),a=style.objects.map(o=>tableThings[o]);
 return '<div class="interiorPreview">'+button(im(scene(s,i),h.name+' · '+style.name,'previewArt',r)+'<span>看大图</span>','expandView','viewPreview','aria-expanded="false"')+
  '<div class="interiorText"><strong>'+style.name+'</strong><p>'+style.note+'</p><small>窗边有'+a.slice(0,-1).join('、')+'和'+a.at(-1)+'。</small></div></div>';
}
function roomChoice(i,r){
 const h=roomAt(i,r),style=interior(i,r),ok=canHost(s,r);
 const cost=yuan(rent(i,r))+'/晚'+(zone(i)?'':'<small>'+yuan(rateFor(i,r,2)*30)+'/月</small>');
 return button(im(scene(s,i),style.name,'roomThumb',r)+'<div><strong>'+(h.hobby?'当地特色 · ':'')+h.name+(!beginning()&&i===s.city&&s.room===r?' · 在住':'')+
  '</strong><small class="roomStyle">'+style.name+' · '+h.area+' ㎡</small><small>'+h.labels.join(' · ')+'</small><small class="amenities">'+facilities(h)+' · '+['自助入住','房东帮搬','配除湿机'][h.host]+'</small>'+
  (ok?'':'<small>房东不接受养猫</small>')+'</div><b>'+(ok?cost:'不可带猫')+'</b>'+arrow,'room:'+i+':'+r,'choice roomChoice',ok?'':'disabled');
}
function roomFacts(i,r){
 const h=roomAt(i,r);
 return '<div class="homeFacts">'+h.labels.map(label=>tag(label)).join(' ')+tip(facilities(h))+tip(hosts[h.host]+(h.hobby?'。住这里可以「'+h.hobby+'」。':'。'))+
 '<details><summary>住起来怎么样</summary>'+tip('隔音一般的房间周末较吵。采光好、日照能量至少 3.5 kWh/㎡、雨量不足 5 mm 时，读书、画手账或留白也能享受窗边。返潮会影响休息，可花一段烘干被褥。房源情况和房东服务为游戏设定。')+'</details></div>';
}
function mood(){
 if(s.ended)return endPage();
 const v=evaluate(s);
 modal('今天，过得舒服吗？','<div class="big">预计 '+v.score+' 分</div>'+tip(planNames(s.plan,actions(s)))+reason({...v,room:s.room,moving:s.moving,plan:s.plan},true)+
 (v.worried?tip('阿柚刚搬来，今天陪它一段能减轻 8 分安顿压力。'):'')+(s.settle?tip('每晚都会收好一箱。安排「收拾小屋」能多清一箱，全部清完次日就能安顿好。'):'')+(s.busy?tip('在长活动或谈心前先「留点空白」，就能重新投入。'):'')+primary('回去安排今天','close'));
}
function schedule(i,cat='日常'){
 const a=actions(s),original=evaluate(s,s.plan,a),categories=['当地','日常','街坊','爱好','工作'],options=Object.values(a).filter(x=>x.key!=='travel'&&x.cat===cat);
 let body=cluster(categories.map(c=>chip(c,'slot:'+i+':'+c,c===cat)).join(''))+
 tip('从'+part[i]+'开始。空出的时段留白。下方是换好之后一整天的预计，括号是分数变化。当天满 60 分记 1 个好心情日。')+previewLine(original);
 if(cat==='当地')body+=tip(streetGuide(s));
 for(const b of options){
  const p=editPlan(s,i,b.key,a);
  const price=b.pay?'赚 '+yuan(b.pay):b.meal?'省 '+yuan(b.meal):b.cost?yuan(b.cost):'';
  body+=choice(b.icon,b.name+(s.plan[i]===b.key?' ✓':''),tag(b.dur+' 段')+(b.eq?tag('用装备'):'')+(p?b.desc+effect(p,original,a):slotReason(b)+'。'),'choose:'+i+':'+b.key,price,!p);
 }
 if(cat==='日常')body+=button('灶边小本 · '+dishes[dishAt(s.city)][0],'cookbook','outline');
 if(cat==='工作')body+=warn('一天工作两段，或连续两天开工，第二天会惦记着活儿。长活动或谈心前「留点空白」可以缓过来。');
 if(cat==='爱好'&&owns(s,'pc')&&!a.pc)body+=tip('正在攒下一部短片的素材，还需 '+(7-(s.day-s.log.findLast(r=>r.plan.includes('pc')).d))+' 天。普通整理也可以在大桌上完成。');
 if(cat==='爱好')body+=tip('骑车需要最低温不低于 0℃、最高温低于 35℃且降雨不足 5 mm。放电影需要白墙，电钢琴需要大空间。')+button('去看看行囊','bag','outline');
 if(cat==='街坊'&&mailFriends(s).length)body+=button('往原来的住处寄信','mailbox','outline');
 if(cat==='街坊'&&!a.talk)body+=tip('和当地人来往至少三次，对方有空就能一起谈心。每次谈心后，隔两天再约。');
 if(cat==='日常'&&!(a.clay||a.gas||a.induction))body+=tip(has(s,'plug')?'房东允许用电，带一套电磁炉就能自己做饭。':'这间房禁炊，餐费已经算进日用。');
 modal('安排'+part[i],body);
}
function invitationPage(){
 const e=invitation(s);if(!e||s.ended)return weatherPanel();
 const a=actions(s),letter=e.id==='letter',chance=eventHeading(s,e)==='街角偶遇';
 const later=letter?'晚点再回':chance?'先回家':'改天再约';
 let body=(e.title?section(e.title+' · 第 '+(e.stage+1)+' 次'):'')+im(e.pic,e.name,'hero',s.room)+'<p class="quote">'+e.desc+'</p>'+tip((letter?'回信':'去一趟')+'要留 '+e.dur+' 段时间。今天不方便的话，以后还有机会。');
 const before=evaluate(s,s.plan,a);body+=previewLine(before);
 for(let i=s.moving;i+e.dur<=3;i++){
  const p=editPlan(s,i,'invite',a);
  body+=choice(e.icon,part[i]+(e.dur>1?'到'+part[i+1]:'')+(letter?'回信':'去'),planNames(p,a)+effect(p,before,a),'choose:'+i+':invite');
 }
 if(s.moving+e.dur>3)body+=tip('今天路上花了太久，等下次有空吧。');
 modal(e.name,body+button(later,'close','outline'));
}
function people(){
 if(s.ended)return s.posts?.length?mailbox():album();
 const t=local(s),e=invitation(s),old=oldFriend(s);
 let body=im(t.pet?(t.pet>1?13:1):scene(s),t.pet?'邻居家的猫狗':'这里的窗景','hero',s.room)+'<p class="quote">'+(t.met>1?'渐渐地，走在街上也有人叫你了。':t.met?'下次在街上遇见，就能打个招呼了。':'在这里还没有认识的人。等安顿好了，去楼下问问路吧。')+'</p>';
 if(mailFriends(s).length||s.posts?.length)body+=choice('mail','旧址信箱','写给从前的街坊，看看寄回来的窗景。','mailbox');
 if(e&&e.id!=='letter')body+=choice(e.icon,e.name,(e.title?e.title+' · 第 '+(e.stage+1)+' 次 · ':'')+e.desc,'invite');
 body+=section(C[s.city][2]+' · 已住 '+t.days+' 晚');
 if(knowsAunt(t))body+=line('刘姨',['已经打过招呼','一起包过饺子','晒过同一片太阳'][t.aunt]);
 if(t.pet)body+=line('邻居家的年糕和小满',t.pet===1?'长凳让出了一半':'毯子上多了两个小窝');
 if(t.tofu)body+=line('早市阿婆',t.tofu===1?'豆腐给你留着呢':'你坐过摊子里头了');
 if(t.photo)body+=line('老杜',t.photo===1?'借过他的取景框':'可以带好电脑来接单了');
 if(t.music)body+=line('小禾','一起合奏过一曲');
 for(const [index,n] of Object.entries(t.arcs||{})){
  const [title,,,start,steps]=arcs[index],wait=Math.max(start+7*n,t.lastArc[index]+6)-t.days;
  body+=line(title+' · '+n+' / '+steps.length,n===steps.length?'留在相册里了':wait>0?'再住至少 '+wait+' 晚':'等下次碰面');
 }
 if(t.pet)body+=tip('年糕和小满由这里的邻居照顾。以后搬走了，再回到这里还能来看它们。');
 if(secondHand(s))body+=tip('街坊愿意帮忙找二手装备了。到行囊里挑一件看看。');
 if(t.met)body+=tip('与当地街坊来往 '+t.met+' 次。搬家后要和新邻居熟悉，回来还认得旧朋友。邀约会随住下的时间、天气和行囊变化。');
 if(old!==undefined)body+=tip('有空也可以打电话回'+C[old][2]+'。');
 if(!t.met)body+=tip('安排一次打招呼，或在街上偶遇时停下来聊聊。过完这一天，认识的人就会记在这里。');
 body+=choice('pot','灶边小本',dishes[dishAt(s.city)][0]+' · '+kitchenStep(t)+' / 3','cookbook');
 if(s.moving<3)body+=primary(t.met?'安排一次相处':'去认识新街坊','slot:'+s.moving+':街坊');
 modal('街坊和朋友',(e?.id==='letter'?choice(e.icon,e.name,(e.title?e.title+' · 第 '+(e.stage+1)+' 次 · ':'')+e.desc,'invite'):'')+townText(s,body)+(s.withCat?button('看看自家的阿柚','myCat','outline'):''));
}
const styles={slow:['慢慢过','读书或散步，有厨房就做顿饭，偶尔聊聊天。'],friends:['有人一起','有空就散步谈心，平时看看猫狗、和街坊聊天，留时间开火。'],hobby:['留给爱好','先用手边的装备。天气合适也会出门。'],cook:['在家开火','做饭优先，有土灶就留时间慢慢炖。']};
function routine(){
 modal('日常偏好',weekButton()+section('其余时间怎么过')+tip('选择下方偏好会重排今天和之后的日常。每周指定的活动优先，其余时间不接活、不花钱购物或答应邀约。')+
 Object.entries(styles).map(([k,[t,b]],i)=>choice(['book','paw','bike','pot'][i],t+(s.style===k?' ✓':''),b,'setstyle:'+k)).join(''));
}
function forecast(i){
 const w=weather(i,s,Math.min(lastDay(s),s.day)),c=C[i];
 const past=Array.from({length:Math.min(7,s.day)},(_,k)=>{const d=s.day-Math.min(7,s.day)+k;return {d,w:weather(i,s,d)}});
 const info=past.length?'<details><summary>前 '+past.length+' 天里，有 '+past.filter(v=>feel(v.w)===2).length+' 天温度、降水都舒服</summary>'+past.map(o=>line(stamp(o.d),degrees(o.w)+' · '+o.w.mm+' mm')).join('')+'</details>':'';
 return '<div class="weatherTable"><div>今天'+icon(skyIcon(w),27)+'<b>'+w.lo+'~'+w.hi+'°</b>'+w.mm+' mm</div>'+
 Array.from({length:Math.min(3,Math.max(0,lastDay(s)-s.day))},(_,j)=>{const f=trend(s,i,j+1);return '<div>'+stamp(s.day+j+1)+icon(f.rain>=50?'rain':'cloud',27)+'<b>'+f.lo+'~'+f.hi+'°</b>降水 '+f.rain+'%</div>'}).join('')+'</div>'+
 skyDetail(w,i,mode==='game'&&s.city===i&&!s.ended?s.plan:null)+tip((WORLD.era5[c[7]]?WORLD.era5[c[7]]+'附近 · ERA5 再分析网格':'CPC 逐日网格')+'距参考点 '+c[6]+' 公里。后三天为游戏预报。')+
 (w.mm>=10?tip('雨比较大，今天不安排远足。'):w.hi>=36?tip('今天很热，换个日子远足吧。'):tip('今天可以留两段时间去远足。'))+info;
}
function weatherPanel(){
 const c=C[s.city],g=WORLD.grid[c[5]];
 modal(place(s.city),im(scene(s),'当天窗景','hero',s.room)+section(lookoutName(s.city,today(s)))+forecast(s.city)+seasonInfo(s.city)+line('参考点',c[3].toFixed(2)+'°N, '+c[4].toFixed(2)+'°E')+line('逐日网格中心',g[0]+'°N, '+g[1]+'°E')+
 tip('这一年全国使用同一套历史天气，旅居结束时揭晓。图里的晴光、雪意和地貌是氛围插画。')+
 tip('搬家会占用时间，入住后还要收拾行李。')+primary('去别处看看','map'));
}
let search='',prov='',pref='',sortKey='star',limit=20,otherViews=false;
const featuredRegions=['云南省','海南省','广东省'];
function pickViewRegion(region){
 otherViews=region==='other';
 prov=featuredRegions.includes(region)?region:'';
 pref='';limit=20;
 $('province').value=prov;selectCities();filterPlaces();
}
const regionsByProvince=new Map();
for(const [i,[p,f]] of C.entries()){
 if(!regionsByProvince.has(p))regionsByProvince.set(p,new Map());
 if(locations[i].city)regionsByProvince.get(p).set(f,locations[i].city);
}
function selectCities(){
 const picker=$('prefecture');
 const groups=prov?[[prov,regionsByProvince.get(prov)]]:[...regionsByProvince];
 picker.hidden=prov!==''&&!groups[0][1].size;
 picker.innerHTML='<option value="">全部地市</option>'+groups.map(([p,cities])=>{
  if(!cities.size)return '';
  const entries=[...cities].map(([f,label])=>'<option data-province="'+p+'" value="'+f+'" '+(pref===f?'selected':'')+'>'+label+'</option>').join('');
  return prov?entries:'<optgroup label="'+provinceName(p)+'">'+entries+'</optgroup>';
 }).join('');
}
const special=['景洪市','五华区','崇礼区','海拉尔区','大理市','香格里拉市','思明区','青秀区','阳朔县','婺源县','大同区','漠河市','理塘县','荔波县','腾冲市','吉阳区','汉滨区','威宁彝族回族苗族自治县','南澳县','都江堰市'].map(findCity);
function atlas(){
 const body=(s.withCat&&s.catBooking?choice('paw',catStatus(),'查看随行准备和选过的房子','myCat'):'')+(beginning()?tip(stamp(0)+' 出发，第一站免路费。可查看 '+C.length.toLocaleString('zh-CN')+' 个地点的天气。'):
  choice('house',place(s.city)+' · '+roomAt(s.city,s.room).name,leaseLabel(s),'lease')+
  cluster(compareLink()+chip('看看同城其他房间','city:'+s.city)+chip('港澳台出行准备','docs'))+
  (s.moving?warn('今天已出发，明早可以接着搬。'):tip('房价按当地租金和房间面积估算。选房后可比较租期、交通和行李费用。'))) +
 (beginning()?cluster(compareLink()+chip('港澳台出行准备','docs')):'')+
 '<div class="locationFilters"><input id="query" type="search" placeholder="搜地名或窗景，如 抚仙湖" aria-label="搜地名或窗景" value="'+clean(search)+'">'+
 '<select id="province" aria-label="省份"><option value="">全国</option>'+[...regionsByProvince.keys()].map(p=>'<option value="'+p+'" '+(prov===p?'selected':'')+'>'+provinceName(p)+'</option>').join('')+'</select>'+
 '<select id="prefecture" aria-label="地级市、州或地区"></select></div>'+
 '<div id="sorts" class="cluster"></div><div id="artRegions" role="group" aria-label="按地区看画"></div><div id="count" class="small"></div><div class="results" id="results"><div id="places"></div><div id="pages"></div></div>';
 modal(beginning()?'第一站，住哪儿？':'下一站，住哪儿？',body,true);
 $('query').oninput=e=>{search=e.target.value;limit=20;filterPlaces()};
 $('province').onchange=e=>{prov=e.target.value;pref='';otherViews=false;limit=20;selectCities();filterPlaces()};
 $('prefecture').onchange=e=>{
  otherViews=false;pref=e.target.value;
  if(pref&&!prov){prov=e.target.selectedOptions[0].dataset.province;$('province').value=prov;selectCities()}
  limit=20;filterPlaces();
 };
 selectCities();filterPlaces();
}
function filterPlaces(){
 $('sorts').innerHTML=[['star','随便逛逛'],['nice','今天舒适'],['season','追着好天气'], ['near','离我最近'],['cheap','房租最低'],['budget','吃住最省'],['art','独有窗景'],['visited','住过的']].filter(([k])=>!beginning()||!['near','visited'].includes(k)).map(([k,t])=>chip(t,'sort:'+k,sortKey===k)).join('');
 const gallery=sortKey==='art',seasonal=sortKey==='season';
 $('artRegions').innerHTML=seasonal?seasonControls():gallery?cluster(['',...featuredRegions,'other'].map(p=>
  chip(p==='other'?'三省以外':provinceName(p)||'全国','viewRegion:'+p,p===(otherViews?'other':prov))
 ).join('')):'';
 const matches=[],words=searchTokens(search);
 C.forEach((c,i)=>{
  if(prov&&c[0]!==prov||pref&&c[1]!==pref||!matchesPlace(i,words)||gallery&&(!ownView(i)||otherViews&&featuredRegions.includes(c[0]))||sortKey==='visited'&&!s.towns[i])return;
  if(seasonal){
   if(seasonKitchen&&!seasonalKitchen(i))return;
   const ref=seasonWindow(s,i,seasonLength(s));
   matches.push({i,ref,w:weather(i,s,Math.min(lastDay(s),s.day)),val:ref?-ref.points:Infinity});
   return;
  }
  const km=beginning()?0:dist(s.city,i),r=rent(i,cheapestRoom(s)),w=weather(i,s,Math.min(lastDay(s),s.day)),index=special.indexOf(i);
  let val={art:i,near:km,nice:(2-feel(w))*1e5+Math.abs(24-w.hi)*100+km/1000,cheap:r,budget:r+living(s,i),star:index<0?100+rand(s.seed+s.day+i):index,visited:-Number(s.towns[i]?.days||0)}[sortKey];
  if(['cheap','budget'].includes(sortKey)&&(browseOnly(i)||s.withCat&&zone(i)))val=Infinity;
  matches.push({i,km,r,w,val});
 });
 matches.sort((x,y)=>x.val-y.val||(seasonal?kitchenPrice(x.i)-kitchenPrice(y.i)||x.i-y.i:0));
 $('count').textContent=seasonal?(matches.length?'找到 '+matches.length+' 处 · 按适温天数与少雨天数之和排列，右侧为独厨一居月租折算加日用。':seasonKitchen?'没有符合条件的房子。关掉「安静独厨一居」再看看。':'没有匹配的地方，试试换个关键词。'):matches.length?'找到 '+matches.length+' 处 · '+stamp(Math.min(s.day,lastDay(s)))+' 当日天气与短租起价':sortKey==='art'?'这里暂时没有独有窗景，点「随便逛逛」看全部地点。':'没有匹配的地方，试试换个关键词。';
 for(const img of $('places').querySelectorAll('img[data-pic]'))watchView.unobserve(img);
 $('places').classList.toggle('artGrid',gallery);
 $('places').innerHTML=matches.slice(0,limit).map(({i,km,r,w,ref})=>seasonal?seasonCard({i,w,ref}):gallery?
  button(im(scene(s,i),lookoutName(i,w))+'<strong>'+place(i)+'</strong><span>'+lookoutName(i,w)+'</span><small>'+degrees(w)+' · '+(documentStatus(i)||yuan(r)+' / 晚起')+'</small>',
   'city:'+i,'artCard','title="'+clean(locations[i].full)+'"'):button(
  '<span class="miniView">'+im(scene(s,i),lookoutName(i,w))+'</span><div><strong>'+place(i)+'</strong><small><span>'+degrees(w)+'</span><span> · '+w.mm+' mm</span></small><small>'+(s.withCat?'日用含猫 ':'日用 ')+yuan(living(s,i))+' / 天</small></div><b>'+(documentStatus(i)||yuan(r)+' / 晚起')+(beginning()?'':'<small>'+km+' km</small>')+'</b>'+arrow,'city:'+i,'choice','title="'+clean(locations[i].full)+'"')).join('');
 hydrate($('places'));
 $('pages').innerHTML=matches.length>limit?button('再看 20 处','more','outline'):'';
 if(limit===20)$('results').scrollTop=0;
}
function cityPage(i){
 const known=s.towns[i];
 const head='<div class="hrow">'+chip('‹ 换个地方','map')+(beginning()?'':tag('距这里 '+dist(s.city,i)+' 公里'))+
  '<details class="fullName"><summary>地名全称</summary>'+clean(locations[i].full)+'</details></div>';
 const info=browseOnly(i)&&!VIEWS[i][2]?(zone(i)==='tw'?'先把喜欢的地方记下来，看看这里的天气。':'海风吹过窗台，远处的浪花一闪一闪。'):backdropText(i);
 const title=lookoutName(i,weather(i,s,Math.min(s.day,lastDay(s))));
 const preview=button(im(scene(s,i),title,'previewArt',!beginning()&&s.city===i?s.room:1)+'<span>看大图</span>','expandView','viewPreview','aria-expanded="false"');
 const label=ownView(i)?'<small class="ownView">独有窗景</small>':'<small class="sharedView">共用窗景</small>';
 const localInfo='<div class="introPlace">'+preview+'<p><b class="viewName">'+title+label+'</b>'+info+'</p></div>';
 const docs=costCard(i)+paperwork(i);
 if(!visitLimit(s,i))return modal(place(i),head+localInfo+docs+forecast(i)+seasonInfo(i)+primary('再看别处','map'));
 modal(place(i),head+localInfo+seasonInfo(i)+docs+forecast(i)+(known?tip('曾在这里住过 '+known.days+' 晚。'+(known.met?'老街坊还记得你。':'')):'')+
 section('挑一间房')+tip(zone(i)?'只能选择停留期内的租约。':'下方列出短租和月租，点开可比较五种租期。')+
 (s.withCat?tip('带阿柚只能选允许养猫的住处。每次换房另付 ¥120 清洁费，猫粮和猫砂每天 ¥12。'):'') +
 rooms.map((_,j)=>roomChoice(i,j)).join(''));
}
function bag(){
 modal('随身行囊',line('可用的钱',yuan(s.money))+line('额外行李 · '+s.bag.length+' 件',cargo(s.bag).weight+' kg')+tip('日常行李和基础电脑随身带。跨城寄装备按实际重量和体积重取大值，另计打包与大件搬运。短途可以合用一辆搬家车。')+
 Object.entries(gear).map(([k,g])=>choice(g[4],g[0]+(owns(s,k)?' · 已带上':''),'装箱 '+g[2][0]+' kg · 寄运计费 '+cargo([k]).billed+' kg','gear:'+k,owns(s,k)?'可转卖':yuan(g[1]))).join('')+
 (s.moving?warn('行李已经装车，明天才能买卖。'):''));
}
function equipment(k){
 const g=gear[k],owned=owns(s,k),ok=owned||canBuy(s,k);
 modal(g[0],chip('‹ 回到行囊','bag')+section(g[3])+tip(townText(s,extraUses[k]))+line('这一年实际用了',itemDays(s,k)+' 天')+line('全新价',yuan(g[1]))+line(s.usedBag?.includes(k)?'二手转卖':'全新购入后转卖',yuan(resale(s,k)))+line('装箱尺寸',g[2].slice(1,4).join(' × ')+' cm')+line('实重 / 寄运计费',g[2][0]+' / '+cargo([k]).billed+' kg')+line('每次装箱保护',yuan(g[2][4]))+tip('寄运和搬运费随目的地变化，选好住处后可以看明细。')+line('手里的钱',yuan(s.money))+
 (k==='stove'&&!has(s,'plug')?warn('这间房不能单独用电磁炉做饭。有燃气或土灶时，还能和早市阿婆一起涮菜。'):'')+
 (k==='light'&&!has(s,'wall')?warn('这间房没有合适的白墙。'):'')+(k==='piano'&&!has(s,'space')?warn('这里放不下琴，老屋院子或整套房更合适。'):'')+
 (!ok?warn('买完还要留够今天吃住的钱。'):'')+tip('买完后点开任意时段，在「爱好」或「日常」里安排使用。')+
 (!owned?(secondHand(s)?button('街坊二手 · '+yuan(usedPrice(k))+' 买入，转卖可收 '+yuan(Math.floor(usedPrice(k)*.6)),'trade:'+k+':used','outline',canBuy(s,k,true)&&!s.moving&&!s.ended?'':'disabled'):tip('在本地累计住满 7 晚、与街坊来往 3 次后，可以按 '+yuan(usedPrice(k))+' 淘二手。')):'')+
 primary(owned?'转卖，拿回 '+yuan(resale(s,k)):'花 '+yuan(g[1])+' 带走','trade:'+k,!ok||s.moving||s.ended));
}
function cash(){
 const v=!s.ended?evaluate(s):null,remain=Math.min(yearDays(s)-s.day,nightsHere(s)),short=basics(s,remain)+travelReserve(s)-s.money;
 let body='<div class="big">'+yuan(s.money)+'</div>'+tip('出发时有 50,000 元，其中 2,000 元单独留作返程和回家后的生活费。');
 if(v){
  if(travelReserve(s))body+=line('其中留给返程和落脚',yuan(travelReserve(s)))+paperReminder()+
   (s.money-v.net<travelReserve(s)?warn('今晚的安排会动用返程钱。可以少花一点或提前动身。'):'');
  body+=choice('house',leaseLabel(s),roomAt(s.city,s.room).name,'lease')+section('今天还要结算')+line('房租和日用',yuan(v.night)+' + '+yuan(v.food))+(v.catCare?line('阿柚的猫粮和猫砂',yuan(v.catCare)):'')+line('额外活动',yuan(v.extra))+line('工作进账','+'+yuan(v.income))+line('今晚将剩',yuan(s.money-v.net))+
  tip('当地三餐和日用每天 '+yuan(dailyBudget(s.city))+'。自己做饭可省 '+yuan(localPrice(s.city,8))+' 到 '+yuan(localPrice(s.city,10))+'，同一天只记最高一次。装备和搬家在确认时结清。')+
  (short>0?warn('已付的房租不再算。之后按短租和当地日用，住满剩余 '+remain+' 晚还差 '+yuan(short)+'。'):tip('已付的房租不再算。之后按短租和当地日用，住满剩余 '+remain+' 晚还剩 '+yuan(-short)+'。'))+
  line('接下来 '+Math.min(7,remain)+' 天基本吃住'+(s.withCat?'和养猫':''),yuan(basics(s,Math.min(7,remain))))+stretchCash(remain);
  if(!v.can||s.money<basics(s,Math.min(7,remain)))body+=warn('可以接活、转卖物件，或者提前回家。返程金会一直留着。');
  body+=cluster((s.moving<3?chip('花时间接活','slot:'+s.moving+':工作'):'')+chip('换房','map')+chip('整理行囊','bag')+chip('提前回家','retire'));
 }
 body+=section('本次旅居已结算')+Object.entries(s.spent).map(([t,n])=>line(t+(t==='装备'?'净支出':''),yuan(n))+
  (t==='房租'&&lostRent(s)?tip('其中 '+yuan(lostRent(s))+' 是提前退租没能收回的房租。'):'')).join('')+line('工作收入',yuan(s.earned));
 if(s.moves.length)body+='<details><summary>搬家记录 · '+s.moves.length+' 次</summary>'+s.moves.slice().reverse().map(moveHistory).join('')+'</details>';
 if(s.rentLog?.length)body+='<details><summary>预付与退租记录</summary>'+rentHistory(s)+'</details>';
 modal('生活账本',body);
}

'use strict';
function monthPage(d){return (d+(s.start||0)>=WORLD.lengths[s.year]?12:0)+dateAt(s,d).getUTCMonth()}
function journal(m=monthPage(Math.max(0,s.day-1))){
 const days=Array.from({length:yearDays(s)},(_,i)=>i).filter(i=>monthPage(i)===m),rows=days.map(d=>s.log[d]).filter(Boolean);
 modal('这一年的手账','<div class="hrow">'+button('‹ 上月','month:'+(m-1),'chip',m===monthPage(0)?'disabled':'')+'<h2>'+(m>=12?'次年 ':'')+(m%12+1)+' 月</h2>'+button('下月 ›','month:'+(m+1),'chip',m===monthPage(lastDay(s))?'disabled':'')+'</div>'+
 '<div class="calendar">'+days.map(d=>button(dateAt(s,d).getUTCDate(),'entry:'+d,s.log[d]?(happyDay(s.log[d])?'won':''):'empty',s.log[d]?'':'disabled')).join('')+'</div>'+tip('画圈的是好心情日。点一个过完的日子，翻回那天。')+
 line('本月好心情',rows.filter(happyDay).length+' / '+rows.length+' 天')+line('全年累计',s.wins+' / '+s.day+' 天')+line('住过的地方',Object.keys(s.towns).length+' 处')+line('累计搬家',s.moves.length+' 次')+
 cluster(chip('这一路','route')+chip('散步手帖','trail:'+s.city)+chip('灶边小本','cookbook')+(s.posts?.length?chip('旧址信箱','mailbox'):'')+chip('看打卡照','album')+chip('生活账本','cash')+(s.ended?chip('全年手账','end'):chip('好心情怎么算','mood'))));
}
function entry(i,now=false){
 const r=s.log[i],w=weather(r.city,s,i),fee=s.moves.find(m=>m.d===i);
 if(r.transit)return modal(stamp(i)+' · 在路上',received(i)+section(place(r.city)+' → '+place(r.to))+'<p class="quote">'+clean(r.line)+'</p>'+tip('这天全程在路上，不计住房、当地天气和好心情日。')+line('途中餐食与日用',yuan(r.food))+(r.catCare?line('养猫',yuan(r.catCare)):'')+rentEntry(r)+(fee?moveHistory(fee):'')+line('当晚余钱',yuan(r.balances))+primary('回到日历','month:'+monthPage(i)));
 const body=im(r.pic,r.line,'hero',r.room)+'<p class="quote">'+clean(r.line)+'</p>'+dishMemory(r)+
 (r.nearNote&&r.nearNote!==r.line?tip(clean(r.nearNote)):'')+
 '<div class="hrow"><h3>'+(happyDay(r)?'好心情日':'平常的一天')+'</h3><b>'+r.score+(r.base==null?' 点 · 旧版':' 分')+'</b></div>'+
 '<div class="small">'+place(r.city)+' · '+roomAt(r.city,r.room).name+'<br>'+degrees(w)+'　降水 '+w.mm+' mm</div>'+skyStrip(w,false)+
 '<p>'+r.names.filter(Boolean).map(clean).join(' · ')+'</p>'+
 '<details><summary>心情从哪儿来</summary>'+reason(r,true)+'</details>'+
 line(r.catCare?'吃住、活动和养猫':'吃住和活动',yuan(r.cost))+(r.catCare?tip('含阿柚的猫粮和猫砂 '+yuan(r.catCare)+'。'+(!i?'入住时另付随行用品与清洁费 '+yuan(catCosts.kit+catCosts.clean)+'。':'')):'')+rentEntry(r)+paperEntry(i)+(fee?moveHistory(fee):'')+(r.income?line('工作收入','+'+yuan(r.income)):'')+line('当晚余钱',yuan(r.balances))+
 received(i)+(now&&s.busy?tip('明早可能还惦记工作。安排一段「留点空白」就能放松下来。'):'')+
 (now&&s.catBooking?.ready===s.day?choice('paw','今天带阿柚出发','仅今天有效，回到预约的住处确认。','catReturn'):'')+(now?paperReminder():'')+(now&&expires(s)&&!mustLeave(s)?warn('上一期租约已结束。可以续租、换地方，或者继续按晚住。')+button('看看租约','lease','outline'):'')+primary(now?'翻到 '+stamp(s.day):'回到日历',now?'close':'month:'+monthPage(i));
 modal(stamp(i)+' · '+(now?'晚安':'旧日手记'),body);
}
function album(){
 modal('打卡相册',tip('共 '+s.photos.length+' 张。按窗边相机拍照，重要的相遇也会自动留下照片。')+(s.log.some(r=>r.dishFrom!=null)?cluster(chip('翻开灶边小本','cookbook')):'')+
 (s.photos.length?'<div class="photos">'+s.photos.map((p,i)=>button(albumArt(p,'')+stamp(p.d)+' · '+C[p.city][2]+(p.mailed?' 寄来':''),'photo:'+i,'framed')).reverse().join('')+'</div>':
 im(scene(s),'窗外的景色','hero',s.room)+(!s.ended?primary('留下今天的窗景','snap'):'')),true);
}
function photo(i){
 const p=s.photos[i],w=weather(p.city,s,p.d);
 modal(stamp(p.d)+' · '+place(p.city),albumArt(p,'framed')+'<p class="quote">'+clean(p.line)+'</p>'+dishMemory(p)+tip((p.mailed?'老街坊寄来 · 原住地':interior(p.city,p.room).name+' · '+roomAt(p.city,p.room).name)+' · '+sky(w)+' · '+degrees(w)+' · '+w.mm+' mm')+
 cluster(chip('回相册','album')+(p.reply!=null?chip('旧址信箱','mailbox'):'')+(s.log[p.d]?chip('那天的手账','entry:'+p.d):'')+chip('保存明信片','print:'+i)),true);
}
async function postcard(i){
 const p=s.photos[i],img=viewPic(p.pic)?await renderWindow(p.pic,s.year,false,null,s.start||0,!!s.withCat&&!p.mailed,p.room):await bitmap(storyArt(p.pic));
 const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=1250;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#fffaec';ctx.fillRect(0,0,1600,1250);ctx.drawImage(img,32,32,1536,1024);
 if(p.dishFrom!=null){
  const plate=await bitmap('dishes'),j=dishAt(p.dishFrom),z=plate.width/4;
  ctx.fillStyle='#fff7e4';ctx.beginPath();ctx.arc(1384,883,140,0,Math.PI*2);ctx.fill();
  ctx.drawImage(plate,(j%4)*z,Math.floor(j/4)*z,z,z,1254,753,260,260);
 }
 ctx.fillStyle='#294e3f';ctx.font='bold 42px "Songti SC",serif';ctx.fillText(place(p.city)+(p.mailed?' 寄来　':'　')+stamp(p.d),56,1134);
 ctx.font='36px "Kaiti SC",serif';ctx.fillText(p.line,56,1201,1450);
 ctx.font='bold 32px "Songti SC",serif';ctx.fillStyle='#b7543e';ctx.fillText('旅 居 手 记',1336,1134);
 canvas.toBlob(blob=>download(blob,stamp(p.d)+'-'+C[p.city][2]+'.jpg'),'image/jpeg',.94);
}
function endPage(){
 const yr=Y[s.year],wet=s.log.filter(r=>happyDay(r)&&!r.transit&&weather(r.city,s,r.d).mm>=5).length;
 const edition=scoreEdition(s),archived=edition!=='daily';
 const list=ranked(book.filter(r=>(r.scoring||'legacy')===edition),archived?null:yr),entry=list.find(v=>v.name===s.nickname);
 const most=Object.keys(s.towns).sort((a,b)=>s.towns[b].days-s.towns[a].days)[0];
 const snippet=s.photos.at(-1);
 const front=[...new Map(s.photos.map((p,i)=>[p.pic+'-'+p.room,i])).values()];
 const featured=front.length<3?(snippet?albumArt(snippet,'hero'):im(scene(s),'旅居手账','hero',s.room)):'<div class="triptych">'+[front[0],front[Math.floor(front.length/2)],front.at(-1)].map(i=>button(albumArt(s.photos[i],'framed'),'photo:'+i)).join('')+'</div>';
 const body=featured+
 '<div class="big">'+s.wins+' 个好心情日</div>'+(s.day===yearDays(s)?cluster(chip((archived?(edition==='mixed'?'跨版续玩榜':edition==='fifths'?'原五格榜':edition==='thirds'?'三格榜':edition==='seasons'?'天气试验榜':'旧版记录'):'同出发年榜')+' · 最好第 '+(entry?.rank||1)+' 名  ›','rank:'+(archived?edition:yr))+chip('历年榜','rank')):'')+'<p class="quote">'+clean(snippet?.line||'今天，回家看看。')+'</p>'+
 (keepsakes(s).length?choice('pot','带走了 '+keepsakes(s).length+' 张手写方子','翻开灶边小本','cookbook'):'')+line('完成街坊故事',Object.values(s.towns).reduce((n,t)=>n+Object.values(t.arcs||{}).filter(x=>x===4).length,0)+' 段')+line('天气时段',weatherSpan(s))+line('旅居时间',s.day+' 天')+line('雨量至少 5 mm 也过得开心',wet+' 天')+line('用来工作的时间',s.log.reduce((n,r)=>n+r.work,0)+' 段')+
 (most!==undefined?line('住得最久',C[most][2]+' · '+s.towns[most].days+' 天'):'')+
 (s.withCat?line('阿柚 · 用品与日常',yuan(s.spent.养猫))+line('带猫换住 · 已含在搬家费中',yuan(s.moves.reduce((n,m)=>n+(m.route?.pet||0),0))):'')+
 line('搬家费 · '+s.moves.length+' 次',yuan(s.spent.搬家))+(lostRent(s)?line('提前退租损失 · 已含在房租中',yuan(lostRent(s))):'')+line('余款和返程金',yuan(s.money)+' + ¥2,000')+
 (s.day===yearDays(s)?tip('只有好心情天数计入排名，余款、行李和路程都留给自己。'):tip('这次提前回家，记录留在个人手账，未计入全年排名。'))+
 cluster(chip('看榜单','rank')+chip('这一年','journal')+chip('这一路','route')+(s.log.some(r=>!r.transit)?chip('手账长图','printYear'):'')+chip('相册','album')+chip('导出存档','export'))+primary('再过一年','reset');
 modal(s.day===yearDays(s)?'这一年，辛苦啦':'到家了',body);
}
function leaderboard(group='all'){
 const old=book.filter(r=>!r.scoring||r.scoring==='legacy'),early=book.filter(r=>r.scoring==='thirds'),trial=book.filter(r=>r.scoring==='seasons'),fifth=book.filter(r=>r.scoring==='fifths'),mixed=book.filter(r=>r.scoring==='mixed'),current=book.filter(r=>r.scoring==='daily');
 let records=group==='mine'?book:group==='mixed'?ranked(mixed,null):group==='fifths'?ranked(fifth,null):group==='legacy'?ranked(old,null):group==='thirds'?ranked(early,null):group==='seasons'?ranked(trial,null):ranked(current,group==='all'?null:+group);
 const tabs=cluster(chip('历年榜','rank:all',group==='all')+(mixed.length?chip('跨版续玩榜','rank:mixed',group==='mixed'):'')+(fifth.length?chip('原五格榜','rank:fifths',group==='fifths'):'')+(trial.length?chip('天气试验榜','rank:seasons',group==='seasons'):'')+(early.length?chip('三格榜','rank:thirds',group==='thirds'):'')+(old.length?chip('旧版记录','rank:legacy',group==='legacy'):'')+yearList.map(y=>chip(y+' 年','rank:'+y,group==y)).join('')+chip('每次旅居','rank:mine',group==='mine'));
 const body=tabs+tip('按出发年分组，完整旅居一年后上榜。同一昵称只取最高好心情天数，同分并列。旧成绩保留，跨版续玩另列。可在设置中改名。')+
 ((mode==='game'||slot)&&!s.ended?line('这次已过 '+s.day+' 天',clean(s.nickname)+' · '+s.wins+' 个好心情日'):'')+
 (records.length?records.map(r=>line((r.rank?'第 '+r.rank+' 名 · ':'')+clean(r.name)+'<br><small>'+r.year+'年'+stamp(0,recordCalendar(r))+' 出发 · '+(fullYear(r)?'全年':'提前归来 · '+r.days+' 天')+'</small>',r.n+' 天')).join(''):
 section('这页还在等第一份手账。'))+
 (mode==='title'?primary('回到首页','close'):s.ended?primary('回到总结','end'):primary('接着过今天','close'));
 modal('好心情排行榜',body);
}
function quick(){
 if(s.ended)return endPage();
 if(mustLeave(s))return documents();
 const n=yearDays(s)-s.day;
 modal('让日子慢慢往前走',weekButton()+(s.catBooking?.ready===s.day?
   warn('今天是阿柚预约出发的日子。继续快进会错过预约，需要重新办理。')+button('回到预约的住处','catReturn','outline'):'')+tip('今天按你排的过，明天起按「'+styles[s.style][0]+'」。逐日结算吃住。只按你在每周安排里指定的时段接活，不替你购物、搬家或接受邀请。')+
 '<div class="pair"><label for="days">往前过</label><input id="days" type="number" min="1" max="'+n+'" value="'+Math.min(n,7)+'"> 天</div>'+
 cluster([7,30,90].filter(x=>x<n).map(x=>chip(x+' 天','days:'+x)).join('')+chip('住满一年','days:'+n))+
 '<p><label><input type="checkbox" id="pause" checked> 遇到新鲜事或来信时停一停</label><br><label><input type="checkbox" id="pauseMeal"> 有下一步灶边故事时停一停</label></p>'+tip('随行预约到了出发日、证件办好、停留期将满、租约到期、手里不够七天基本吃住，或今天的安排付不起时，也会停下。快进期间可以随时停。')+primary('开始快进','begin'));
}
function runFast(){
 let n=Number($('days').value);if(!Number.isInteger(n)||n<1||n>yearDays(s)-s.day){$('days').reportValidity();return}
 autoEnd=s.day+n;autoPause=$('pause').checked;const seen=new Set([invitation(s)?.id]);
 const from=s.day,before=s.wins,cash=s.money,mealStage=$('pauseMeal').checked?(recipeReady(s)?kitchenStep(local(s)):-1):null;
 const stop=reason=>{
  clearInterval(autoTimer);autoTimer=null;refresh();
  if(s.ended){finish();endPage();return}
  modal('到了 '+stamp(s.day),'<div class="big">'+(s.day-from)+' 天里，圈了 '+(s.wins-before)+' 天</div>'+line('这段时间的净支出',yuan(cash-s.money))+tip(reason)+
  (s.catBooking?.ready===s.day?choice('paw','今天带阿柚出发',place(s.catBooking.to)+' · 回到预约的住处','catReturn'):'')+
  received(s.day-1)+(mealStage!=null&&recipeReady(s)?choice('pot','灶边小本',dishes[dishAt(s.city)][0],'cookbook'):'')+paperReminder()+(expires(s)&&!mustLeave(s)?choice('house','原房续住或搬家','也可继续按晚结算。','lease'):'')+(invitation(s)?choice('mail',invitation(s).name,invitation(s).desc,'invite'):'')+cluster(chip('翻看手账','journal')+chip('看账本','cash'))+primary('回到今天','close'));
 };
 modal('日子一天天过去','<div id="passing"></div>'+primary('停在这里','stop'));
 autoTimer=setInterval(()=>{
  if(!pop.open){clearInterval(autoTimer);autoTimer=null;refresh();return}
  if(s.money<basics(s,Math.min(7,yearDays(s)-s.day))||!evaluate(s).can)return stop('先算算剩下的生活费，再考虑明天怎么过。');
  sleep(s);
  if(s.ended)return stop('');
  if(mustLeave(s))return stop('今天要离开这里了。挑好下一站再出发。');
  if(nightsHere(s)===1)return stop('还可以住最后一晚。要不要先看看下一站？');
  if(s.catBooking?.ready===s.day)return stop('今天是阿柚预约出发的日子，错过后要重新办理。');
  if(issuedNow(s).length)return stop('签注已办好。准备好就可以动身。');
  if(expires(s))return stop('租约到期了。先决定接下来住哪儿，暂时没有扣新房租。');
  if(autoPause&&letterAt(s.day-1)>=0)return stop('有回信到啦，去看看旧街坊写了什么。');
  if(s.day>=autoEnd)return stop('已经按你的安排，一天一天记进手账了。');
  if(mealStage!=null&&recipeReady(s)&&mealStage!==kitchenStep(local(s)))return stop('灶边小本里有件事可以接着做了。');
  if(s.day%7===0)save();
  const e=invitation(s);
  if(autoPause&&e&&!seen.has(e.id))return stop(e.id==='letter'?'有一封老街坊的来信，坐下来读读吧。':eventHeading(s,e)+' · '+e.name+'。今天要不要去，由你来定。');
  $('passing').innerHTML='<p class="big">'+stamp(s.day)+'</p>'+bar(s.day-from,autoEnd-from)+tip('这段时间收获了 '+(s.wins-before)+' 个好心情日。');
 },40);
}
const about="<details class=\"webPrivacy\"><summary>网页版存档与隐私</summary>\n<p>旅居记录、昵称、相册和好心情榜只保存在当前浏览器。游戏不要求登录，不使用广告或分析工具。清除网站数据、关闭无痕窗口或切换浏览器可能使进度无法找回，请先导出 JSON 存档。换设备时在设置里选择「导入存档」。</p>\n<p>网页需要联网获取游戏和插画，会在本机缓存天气资料。网站由 GitHub Pages 托管，打开页面时浏览器会向托管方请求文件。开发者不接收游戏存档。打开外部资料时适用相应网站的隐私政策。</p>\n<p><a href=\"https://zhaozhenhao10-del.github.io/sojourn-support/\" rel=\"noopener noreferrer\" target=\"_blank\">游戏帮助和联系方式</a>　<a href=\"https://docs.github.com/zh/site-policy/privacy-policies/github-general-privacy-statement\" rel=\"noopener noreferrer\" target=\"_blank\">GitHub 隐私声明</a></p>\n</details>\n"+'<details><summary>每天怎么玩</summary><p>点左上角换住处，点天气看三天模拟预报。「找住处」里的「追着好天气」会对比往年同一段日子。参考年份与这次旅居的天气分开，选址时也要留意租金和路费。点窗景放大，再点一次回到日程。选择时段时的晨光和晚灯只供预览，天气和相册照常按天记录。选「整天」能比较当天的活动、心情和净开销，点一行就能排好，也可以点上午、下午和晚上单独换。看看「手账」里的「散步手帖」，分几天认路、听街坊说、画一页手账。刚到一处新地方，先安顿下来。可以在「街坊」里安排打招呼，也可以等日后偶遇。认识的朋友会记在当地，搬走后可能收到老街坊的来信。点相机给今天留张照片。</p><p>每天从头计算心情，达到 60 分，这一天就记作好心情日。前两天的状态最多影响 3 分。改日程就能看到当天预计和花费。旧存档已过的日子保留原判定。工作能赚钱，搬家占时间，新房的行李也得慢慢理。</p><p>点「日常偏好 → 每周安排」，可从明天起每七天重复一件常做的事，另选不合适时的备用安排。搬家当天跳过，平时可手动改。点「灶边小本」跟街坊学一道菜，换地方还能做给新朋友。选租期时点「加入对比」，按同一段日子算留下和搬走各要花多少钱。</p><p>默认独自出发。街坊家的猫狗住在原地。新旅居可选择带自己的橘猫阿柚同行，首站入住后固定。点窗边爪印看阿柚的近况和出行准备。搬进新家后的前三晚，它需要时间适应。费用和办事天数为游戏估算。</p><p>去香港或澳门前，在「找住处」的「港澳台出行准备」里分别办理签注。申请后第 10 天办好，换房不会延长停留期。</p><p>短租按晚结算，周、月、季、年租预付。'+exitTerms+'搬家和提前回家按同一规则结算。任选月日，随机抽取能连续住满一年的历史天气。含闰日时共 366 天，其余 365 天。过完全年，按好心情天数上本机榜。每晚和做出选择后自动保存在当前浏览器。换机器前可以导出存档。</p></details>'+
 '<details><summary>天气和创作说明</summary><p>'+C.length+' 个地点，共 '+WORLD.grid.length+' 个网格。'+yearList.join('、')+' 年。抽取能住满一年的起始年份，跨年接续下一年的逐日资料。2025 年只能从元旦开始，2 月 29 日仅 2024 年可选。嵊泗、三沙西沙及南沙使用 <a href="https://open-meteo.com/en/docs/historical-weather-api" target="_blank" rel="noreferrer">Open-Meteo 提供的 ERA5 再分析</a>（北京时间，<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>），其他地点用 CPC 原日界。均取逐日最高温、最低温与降水。湿度、太阳辐射和风使用 <a href="https://psl.noaa.gov/data/gridded/data.ncep.reanalysis.html" target="_blank" rel="noreferrer">NOAA PSL 的 NCEP/NCAR 再分析</a>逐日资料，区域网格比温度更粗。城市 AQI 取<a href="https://quotsoft.net/air/" target="_blank" rel="noreferrer">中国空气质量历史数据</a>每天首个有效时次，缺值不计。往年同期另取 2016 至 2020 年的逐日最高温、降水，按月日统计两项达标的次数。参考年不参与抽签。邻近区县可能共用网格。气温和降水保留一位小数。</p><p>各地窗景根据地方风貌与区县参考点组合绘制，同一地区可以共用部分素材。窗景为艺术想象，晴雨图标和雪意为天气演绎，后三日预报由今天和昨天的数据模拟。房租与日用根据本地 Slopeguide 租金、居民支出折算。部分地区使用地市、区域或相似地区的估算。交通采用当地站点距离与模拟票价，行李按装箱重量和体积估算。房源、行程、报酬和人物故事均为游戏设定。</p><p>区县参考点来自本地 Slopeguide 快照。窗景和手账为本作插画。天气来自 <a href="https://psl.noaa.gov/data/gridded/data.cpc.globaltemp.html" target="_blank" rel="noreferrer">CPC 逐日温度</a> 和 <a href="https://psl.noaa.gov/data/gridded/data.cpc.globalprecip.html" target="_blank" rel="noreferrer">CPC 逐日降水</a>。</p><small>Data provided by the NOAA PSL, Boulder, Colorado, USA, from their website at https://psl.noaa.gov.</small></details>';
function settings(){
 if(mode==='title'){
  let recovery=unreadable;
  try{recovery||=localStorage.getItem(storeKey+'.recovery')}catch{}
  modal('设置',chip('新手教程 · 试住两天','learn')+about+'<div class="pair"><label for="name">新旅居昵称</label><input id="name" maxlength="12" value="'+clean(profile)+'">'+chip('记下','name')+'</div>'+
   cluster(chip(sound?'提示音已开':'提示音已关','sound',sound)+(slot?chip('导出存档','export'):'')+chip('导入存档','import')+(recovery?chip('导出原始记录','recovery'):''))+
   '<input type="file" id="file" accept=".json" hidden>'+tip('进度保存在本机浏览器里。新旅居确认入住前，旧手账仍可继续。')+primary('返回首页','close'));
  $('file').onchange=importGame;return;
 }
 modal('旅居模拟器 · 窗边这一年',chip('新手教程 · 试住两天','learn')+about+
  '<div class="pair"><label for="name">昵称</label><input id="name" maxlength="12" value="'+clean(s.nickname)+'" '+(s.ended?'disabled':'')+'>'+(!s.ended?chip('记下','name'):'')+'</div>'+
  cluster(chip(sound?'提示音已开':'提示音已关','sound',sound)+chip('导出存档','export')+chip('导入存档','import'))+
  '<input type="file" id="file" accept=".json" hidden>'+tip(unsaved?'浏览器未能保存，请先导出存档。':'进度和榜单自动保存在本机当前浏览器。更换浏览器、文件路径或清理数据前，请导出存档。')+
  cluster((s.ended?chip('全年手账','end'):chip('提前回家','retire'))+chip('新的旅居','reset'))+primary('保存并回到首页','title'));
 $('file').onchange=importGame;
}
function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
function exportGame(){download(new Blob([JSON.stringify({key:storeKey,s:mode==='game'?s:slot,book})],{type:'application/json'}),'旅居存档-第'+(mode==='game'?s:slot).day+'晚.json')}
let staged,stagedBook;
async function importGame(ev){
 const file=ev.target.files[0];if(!file)return;
 try{
  if(file.size>4e6)throw Error();
  const data=JSON.parse(await file.text()),v=data.s;
  if(data.key!==storeKey||!Array.isArray(data.book)||!validSave(upgradeSave(v)))throw Error();
  staged=upgradePictures(v);
  stagedBook=data.book.filter(r=>r&&typeof r.id==='string'&&typeof r.name==='string'&&Y.includes(r.year)&&Number.isInteger(r.days)&&r.days>=0&&validCalendar(recordCalendar(r))&&r.days<=yearDays(recordCalendar(r))&&Number.isInteger(r.n)&&r.n>=0&&r.n<=r.days);
  modal('要接着这次旅居吗？',tip(clean(v.nickname)+' · '+place(v.city)+' · 已过 '+v.day+' 天')+
  warn('导入会覆盖当前进度。榜单按旅居记录合并，保留本机其他成绩。')+(slot?primary('先导出当前存档','export'):'')+button('确认导入','restore','outline'));
 }catch{modal('没有读到存档',tip('请选择从这个版本导出的完整 JSON 存档。当前进度已保留。')+primary('回到设置','settings'))}
}
// Recover the *unsettled* day only. Past spending, scores and photos stay untouched.
function upgradeSave(v){
 if(v.dailyFrom==null)v.dailyFrom=v.day;
 upgradePapers(v);
 if(v.withCat==null&&v.legacyPetTown==null)v.legacyPetTown=v.city;
 if(v.planRevision>=2)return v;
 const previous=v.planRevision;
 v.planRevision=2;
 if(!v.ended&&!local(v).days&&v.plan?.includes('invite'))v.keptArrival=v.day;
 for(const [id,t] of Object.entries(v.towns)){
  if(t.greeted==null)t.greeted=!!(t.pet||t.aunt||v.log.some(r=>r.city===Number(id)&&(r.plan.includes('chat')||r.names.includes('认认新街坊'))));
 }
 if(previous!=null)return v;
 if(v.ended){delete v.catBooking;return v}
 const b=v.catBooking;
 if(b?.ready===null&&!v.plan.includes('prepareCat'))delete v.catBooking;
 if(b?.ready!=null&&b.ready<v.day)b.ready=v.day;
 if(v.plan.length===3&&v.plan.includes('invite')){
  // Before reminders were spaced out a pending reply took priority every day.
  if(v.stay>=1&&!v.letter){
   if(v.towns[oldFriend(v)]?.pet>=2)v.mailHold=v.day;
   else v.skipMail=v.day;
  }
  if(!validPlan(v)){
   // Buying a guitar used to reroll a one-slot visit into a two-slot duet.
   v.inviteGuitar=!owns(v,'guitar');
   if(!validPlan(v)){
    delete v.inviteGuitar;
    const i=v.plan.indexOf('invite');
    v.plan.fill('rest',i,i+(v.plan[i+1]==='.'?2:1));
    v.reviewPlan=true;
   }
  }
 }
 return v;
}
function validSave(v){
 const between=(x,l,h)=>Number.isInteger(x)&&x>=l&&x<=h,number=x=>between(x,0,1e7);
 const validPlace=p=>between(p.city,0,C.length-1)&&between(p.room,0,rooms.length-1);
 if(v?.version!==1||!validCalendar(v)||!between(v.day,0,yearDays(v))||!between(v.year,0,Y.length-1)||!validPlace(v)||!number(v.money)||!between(v.wins,0,v.day)||typeof v.nickname!=='string'||typeof v.id!=='string'||!Object.hasOwn(styles,v.style)||!between(v.settle,0,3)||!between(v.moving,0,3)||!between(v.stay,0,yearDays(v))||!number(v.earned)||!between(v.seed,0,99999999))return false;
 if(v.climateVersion!=null&&v.climateVersion!==1)return false;
 if(v.moodScale!=null&&(v.moodScale!==5||v.climateVersion!=null))return false;
 if(!validCat(v)||!validLease(v)||!validPapers(v)||v.rentLog!=null&&(!Array.isArray(v.rentLog)||!v.rentLog.every(a=>validPlace(a)&&between(a.day,0,v.day)&&between(a.term,0,4)&&[a.paid,a.refund,a.loss].every(number)&&(a.from==null||between(a.from,0,C.length-1)))))return false;
 if(!Array.isArray(v.bag)||!Array.isArray(v.log)||!Array.isArray(v.moves)||!Array.isArray(v.photos)||!Array.isArray(v.plan)||typeof v.busy!=='boolean'||typeof v.ended!=='boolean'||!['生活','房租','活动','装备','搬家'].every(k=>number(v.spent[k])))return false;
 if(v.usedBag!=null&&(!Array.isArray(v.usedBag)||new Set(v.usedBag).size!==v.usedBag.length||!v.usedBag.every(k=>v.bag.includes(k))))return false;
 if(!v.bag.every(k=>Object.hasOwn(gear,k))||!Object.values(v.spent).every(number)||!v.moves.every(m=>validMove(m,number))||!v.photos.every(p=>validPlace(p)&&between(p.d,0,lastDay(v))&&pictureOk(p.pic,p.city,p.d)&&typeof p.line==='string'))return false;
 if(v.log.length!==v.day||!v.log.every((r,i)=>r.d===i&&(r.leaseType==null||between(r.leaseType,0,4))&&validPlace(r)&&(!r.transit||between(r.to,0,C.length-1)&&r.score===0&&!r.night)&&between(r.score,0,100)&&r.pts.length===6&&r.pts.every((x,j)=>between(x,j===5&&v.withCat&&r.worried?-2:-1,2))&&[r.cost,r.income,r.work,r.balances].every(number)&&pictureOk(r.pic,r.city,i)&&typeof r.line==='string'&&r.names.every(n=>typeof n==='string')))return false;
 for(const [key,t] of Object.entries(v.towns))if(!C[Number(key)]||!validRecipe(t)||!validStories(t)||!['pet','aunt','photo','tofu','music','met','days'].every(k=>between(t[k],0,k==='days'||k==='met'?yearDays(v):2)))return false;
 if(!pinValid(v)||!validWeek(v)||!validPosts(v))return false;
 if(v.hasRecipes!=null&&typeof v.hasRecipes!=='boolean'||!!v.hasRecipes!==!!keepsakes(v).length)return false;
 if([...v.photos,...v.log].some(p=>p.dishFrom!=null&&(!Number.isInteger(p.dishFrom)||!C[p.dishFrom]||typeof p.supperLine!=='string')))return false;
 if(v.day===yearDays(v)&&!v.ended)return false;
 if(v.keptArrival!=null&&(v.keptArrival!==v.day||!v.plan.includes('invite')||local(v).days))return false;
 if(Object.values(v.towns).some(t=>t.greeted!=null&&typeof t.greeted!=='boolean'))return false;
 if(v.inviteGuitar!=null&&typeof v.inviteGuitar!=='boolean')return false;
 if(v.withCat&&(v.spent.养猫!==catCosts.kit+catCosts.clean+v.day*catCosts.daily||
   v.log.some(r=>r.catCare!==catCosts.daily)))return false;
 if(v.log.some(r=>!Array.isArray(r.plan)||r.plan.length!==3||r.names.length!==3)||
   !validMood(v.log,v.wins,moodScale(v),v.dailyFrom))return false;
 if(!v.ended){
  if(!validPlan(v)||v.catBooking?.ready===null&&!v.plan.includes('prepareCat'))return false;
  evaluate(v);
 }
 return true;
}

function pinValid(v){
 const pins=v.pins;
 return pins==null||Array.isArray(pins)&&pins.length<=3&&pins.every(x=>x&&Number.isInteger(x.i)&&C[x.i]&&Number.isInteger(x.r)&&!!rooms[x.r])&&new Set(pins.map(x=>x.i+'/'+x.r)).size===pins.length;
}

'use strict';
// A square sheet with four rows of dishes, also used on exported cards.
function dishPicture(i){
 const id=dishAt(i);
 return '<span class="dishPicture" role="img" aria-label="'+dishes[id][0]+'" style="background-image:url('+artURL('dishes')+');background-position:'+(id%4)*100/3+'% '+Math.floor(id/4)*100/3+'%"></span>';
}
function dishMemory(r){
 if(r.dishFrom==null)return '';
 const i=r.dishFrom;
 return button(dishPicture(i)+'<span><b>'+dishes[dishAt(i)][0]+'</b><small>'+(r.supperLine!==r.line?clean(r.supperLine):'从'+place(i)+'学来的味道')+'</small></span>'+arrow,'cookbook:'+i,'dishMemo');
}
function recipeLink(){
 const stage=kitchenStep(local(s));
 return button(icon('pot',20)+'灶边小本'+(stage===3?'<i>✓</i>':''),'cookbook','littleCook');
}
function storyStatus(g,t){
 if(!t.days)return '今晚先把行李放下，住过一晚再来。';
 if(!t.met)return '先和附近的人打个招呼，过完今天再来问问这道菜。';
 if(!kitchenStep(t))return '早起帮忙换张方子，或去小店尝一份。选一种就好。';
 if(t.recipe.stage===1){
  if(stoveAt(g))return '方子已经收好。今天可以自己动手试一回了。';
  const left=Math.max(0,3-t.met);
  const pot=has(g,'plug')?'这儿能用自带的电磁炉。':'房东不让开火。';
  return pot+(left?'再跟街坊来往 '+left+' 次，就能借用厨房。':'也可以带上食材，去借街坊的厨房。');
 }
 if(t.recipe.stage===2)return t.days<t.recipe.night+2?'头一回试做，留一晚给自己尝尝。再住一晚就能分给街坊了。':'送一份给忙着赶工的人，或等大家都有空，坐下来吃顿饭。';
 return '这张方子已经能带走了。换了地方，有灶、和新街坊来往两次，就能做给他们尝。';
}
function recipeReady(g){
 const t=local(g);
 return !!t.days&&!!t.met&&(kitchenStep(t)===0||kitchenStep(t)===1&&(!!stoveAt(g)||t.met>=3)||kitchenStep(t)===2&&t.days>=t.recipe.night+2);
}
function recipePage(i=s.city){
 if(!C[i]||i!==s.city&&!s.towns[i]?.recipe)i=s.city;
 const t=s.towns[i]||emptyTown(),stage=kitchenStep(t),current=s.city===i&&!s.ended;
 const name=dishes[dishAt(i)][0],entries=s.log.filter(r=>r.dishFrom===i&&r.city===i),saved=keepsakes(s);
 const active=Object.keys(s.towns).map(Number).filter(n=>s.towns[n].recipe&&kitchenStep(s.towns[n])<3);
 const hero='<div class="recipeHead">'+dishPicture(i)+'<div><small>'+place(i)+'</small><h2>'+name+'</h2><p>'+['街坊家的菜','记下了方子','头一次试做','可以带去下一站'][stage]+'</p></div></div>';
 const steps=['问方子','自己试做','分给街坊'];
 const path='<div class="foodSteps">'+steps.map((label,k)=>'<span class="'+(k<stage?'done':k===stage?'here':'')+'">'+(k<stage?'✓ ':k+1+' ')+label+'</span>').join('')+'</div>';
 const acts=current?actions(s):{},plans=Object.values(acts).filter(v=>v.cat==='灶边');
 const waysToCook=b=>choice(b.icon,b.name+(s.plan.includes(b.key)?' · 已安排':''),b.desc,'meal:'+b.key,b.dur+' 段'+(b.cost?'<small>花 '+yuan(b.cost)+'</small>':b.meal?'<small>省 '+yuan(b.meal)+'</small>':''));
 let body=hero+path;
 if(current){
  body+=tip(storyStatus(s,t))+plans.filter(b=>b.source===i).map(waysToCook).join('');
  if(!t.met||stage===1&&!stoveAt(s)&&t.met<3)body+=cluster((s.moving<3?chip('去打个招呼','meal:chat'):'')+(stage===1&&!stoveAt(s)&&has(s,'plug')?chip('看电磁炉','gear:stove'):''));
 }else if(!s.ended)body+=tip(stage===3?'这页跟着你一起搬了家。':'攒下的进度还留在这里，回去就能接着学。')+cluster(chip('回到今天的厨房','cookbook')+chip('看看原来的地方','city:'+i));
 if(entries.length){
  body+=section('沾着油点的几页')+entries.map(r=>button('<span>'+stamp(r.d)+'</span><b>'+clean(r.supperLine)+'</b>'+arrow,'entry:'+r.d,'foodNote')).join('');
 }
 const past=plans.filter(b=>b.source!==i);
 if(current&&past.length)body+=section('做一道别处学来的菜')+past.map(waysToCook).join('');
 else if(current&&saved.some(n=>n!==i)){
  const ago=s.log.findLast(r=>r.plan.some(k=>k.startsWith('oldTaste')));
  body+=tip(!stoveAt(s)?'想请新朋友吃旧日的菜，要有一处能开火的住处和合适的炉具。':t.met<2?'再跟这里的街坊来往 '+(2-t.met)+' 次，就能请他们尝尝旧日的菜。':ago?'前几天刚请过客，再等 '+(7+ago.d-s.day)+' 天。':'');
 }
 const other=[...saved,...active].filter(n=>n!==i);
 if(other.length)body+=section('别处的手写方子')+'<div class="recipes">'+other.map(n=>button(dishPicture(n)+'<b>'+dishes[dishAt(n)][0]+'</b><small>'+place(n)+' · '+kitchenStep(s.towns[n])+'/3</small>','cookbook:'+n,'savedRecipe')).join('')+'</div>';
 body+=tip('方子和邻里故事是游戏创作。一天推进一件灶边事，睡前结算，取消或换掉安排不会扣钱。自己开火时，一顿只记一次省下的餐费。')+cluster(chip('看手账','journal')+chip('看相册','album'));
 modal('灶边小本',body);
}
function pickMeal(k){
 const a=actions(s),b=a[k];if(!b||s.ended)return;
 let body=(b.source!=null?'<div class="plate">'+dishPicture(b.source)+'</div>':'')+tip(b.desc);
 const v=evaluate(s,s.plan,a);let count=0;
 for(let i=s.moving;i+b.dur<=3;i++){
  const plan=editPlan(s,i,k,a);
  if(!plan)continue;
  count++;
  body+=choice(b.icon,part[i]+(b.dur===2?'到'+part[i+1]:''),planNames(plan,a)+effect(plan,v,a),'choose:'+i+':'+k);
 }
 if(!count)body+=warn('今天的路程占了时间，改天再来吧。');
 modal(b.name,body+(isPost(k)?button('回信箱','mailbox','outline'):button('回灶边小本','cookbook','outline')));
}
const signed=n=>n===0?'相同':(n>0?'多 ':'少 ')+yuan(Math.abs(n));
function effect(plan,before,a){
 const v=evaluate(s,plan,a);
 const removed=[['invite','赴约'],['prepareCat','阿柚的手续']].filter(([key])=>s.plan.includes(key)&&!plan.includes(key)).map(t=>t[1]);
 if(s.plan.some(isPost)&&!s.plan.some(k=>isPost(k)&&plan.includes(k)))removed.push('原来的寄信安排');
 if(s.plan.some(supperKey)&&!s.plan.some(k=>supperKey(k)&&plan.includes(k)))removed.push('原来的灶边安排');
 const change=v.score-before.score;
 const rel=change?'（'+(change>0?'+':'')+change+'）':'';
 const parts=[v.score+' 分'+rel+(v.win?' · 好心情日':' · 差 '+(happyLine-v.score)+' 分'),v.net===before.net?'':'余钱'+signed(before.net-v.net),
  !v.can?'今晚的钱不够':v.carry&&!before.carry?'明天还会惦记工作':v.impaired&&!before.impaired?'还惦记着工作':''];
 return '<span class="outcome'+(!v.can?' tight':'')+'">'+parts.filter(Boolean).join('　')+'</span>'+
   (removed.length?'<span class="tight">会取消'+removed.join('、')+'</span>':'');
}
function previewLine(v){
 return '<div class="previewLine"><b>原安排</b> '+v.score+' 分'+(v.win?' · 好心情日':' · 满 60 分记一天')+'　今晚'+(v.net<0?'净赚 ':'花 ')+yuan(Math.abs(v.net))+'</div>';
}

let draftWeek;
const habitSummary=w=>w.items.filter(Boolean).length+' 件常做的事'+(w.items.some(t=>t&&habitJobs.includes(t.k))?'，含 '+w.items.filter(t=>t&&habitJobs.includes(t.k)).length+' 次工作':'');
function weekButton(){
 return s.day<lastDay(s)?choice('book','每周安排',s.week?'每七天 '+habitSummary(s.week):'留出固定时段，遇到雨天还可以换个安排。','week',s.week?'查看':'自己排'):'';
}
function beginWeek(){
 if(s.day>=lastDay(s)||s.ended)return;
 draftWeek=s.week?structuredClone(s.week):{from:s.day+1,items:Array(7).fill(null)};showWeek();
}
function nextHabitDay(w,j){return s.day+1+(w.from+j-s.day-1+7*55)%7}
function showWeek(){
 const rows=draftWeek.items.map((t,j)=>({t,j,d:nextHabitDay(draftWeek,j)})).sort((a,b)=>a.d-b.d);
 const work=rows.filter(({t})=>t&&habitJobs.includes(t.k));
 const body=tip('今天保持原样。从明天起，每七天重复一次，跟着你搬家。一天最多固定一件事，其余按日常偏好填。')+
 '<div class="weekly">'+rows.filter(({d})=>d<=lastDay(s)).map(({t,j,d})=>button('<span>'+dated(s,d)+'<small>'+(d===s.day+1?'明天':'再过 '+(d-s.day)+' 天')+'</small></span>'+
 icon(t?weekHabits[t.k][1]:'leaf',25)+'<span>'+(t?'<b>'+part[t.h]+' · '+weekHabits[t.k][0]+'</b><small>'+(t.alt?'备用 · '+weekHabits[t.alt][0]:'没空就照常过')+'</small>':'照日常偏好')+'</span>'+arrow,'weekRow:'+j,'weekRow'+(t?' fixed':''))).join('')+'</div>'+
 (work.length?warn('每轮指定 '+work.length+' 次工作。连续两天开工或一天做两段，次日会惦记工作，可能影响长活动或谈心。'):'')+
 tip('抵达当天若要赶路，就跳过。天气、房子、装备或朋友不合适时，换成备用，仍不合适就照常过。每天都能手动改。')+
 primary('保存每周安排','weekSave')+cluster(chip('先不改了','close')+(draftWeek.items.some(Boolean)?chip('清空本轮安排','weekEmpty'):''));
 modal('每周安排',body);
}
function editHabit(j){
 const t=draftWeek.items[j]||{h:0,k:'walk',alt:''};
 const page='<div class="weekEdit"><label>开始时段<select id="habitTime">'+part.map((label,h)=>'<option value="'+h+'" '+(t.h===h?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'+
  '<label>想做的事<select id="habit"></select></label><p id="habitHint"></p><label>做不了就换成<select id="backup"></select></label><p id="backupHint"></p></div>';
 modal(dated(s,nextHabitDay(draftWeek,j))+' 起，每七天',page+primary('放进每周安排','weekAccept:'+j)+cluster(chip('‹ 返回','weekList')+(draftWeek.items[j]?chip('这天照常过','weekClear:'+j):'')));
 function fill(id,selected){
  const opts=Object.entries(weekHabits).filter(([k])=>fitsTime(k,+$('habitTime').value)&&(id==='habit'||k!==$('habit').value&&!habitJobs.includes(k)));
  $(id).innerHTML=(id==='backup'?'<option value="">照常过</option>':'')+opts.map(([k,[text,,dur]])=>'<option value="'+k+'" '+(selected===k?'selected':'')+'>'+text+' · '+(k==='cookMeal'?'1 或 2':dur)+' 段</option>').join('');
 }
 function explain(id){
  const k=$(id).value,desc=weekHabits[k]?.[3];
  $(id+'Hint').textContent=desc||(k?'按当天的实际情况安排。':'不额外安排，按日常偏好过。');
 }
 const update=()=>{explain('habit');fill('backup',$('backup').value);explain('backup')};
 fill('habit',t.k);update();$('backup').value=t.alt;explain('backup');
 $('habitTime').onchange=()=>{fill('habit',$('habit').value);update()};
 $('habit').onchange=update;$('backup').onchange=()=>explain('backup');
}
function takeHabit(i){
 const item={h:+$('habitTime').value,k:$('habit').value,alt:$('backup').value};
 if(!fitsTime(item.k,item.h))return;
 draftWeek.items[i]=item;showWeek();
}
function saveWeek(){
 if(!validWeek({...s,week:draftWeek}))return;
 if(!draftWeek.items.some(Boolean))delete s.week;else s.week=draftWeek;
 draftWeek=null;closePanel();refresh();
 toast(s.week?'明天起，按新的每周安排过。':'从明天起只按日常偏好安排。');
}
function weeklyReminder(a){
 const item=habitToday(s,a);if(!item||s.moving||!item.chosen||s.plan[item.h]!==item.chosen)return '';
 return '<small class="habitFlag">'+(item.back?'备用':'每周')+'</small>';
}

function albumArt(p,cls){
 return viewPic(p.pic)?sceneryImg(p.pic,p.line,cls,p.room,!p.mailed&&!!s.withCat):im(p.pic,p.line,cls,p.room);
}
function letterAt(d){return s.posts?.some(m=>m.due===d)?s.photos.findIndex(p=>p.reply!=null&&p.d===d):-1}
function received(d){
 const j=letterAt(d);
 return j<0?'':choice('mail',C[s.photos[j].city][2]+'的回信到了','打开旧街坊寄来的窗景','photo:'+j);
}
function mailbox(){
 const dest=mailFriends(s),posts=s.posts||[],next=posts.length?posts.at(-1).d+7:0;
 let body='';
 if(!s.ended&&dest.length){
  body+=tip('在这里住过一晚，就可以写给以前认识的街坊。寄信占一段时间，花 2 元邮资。回信随路程等三到七天，搬家也收得到。')+
  (!s.stay?warn('刚到新家。今晚先安顿，明天再写信吧。'):next>s.day?tip(next>lastDay(s)?'接下来先等回音吧。':'下一次可以在 '+dated(s,next)+' 寄信。'):'')+
  dest.map(i=>{
   const local=s.towns[i],topics=possibleTopics(s,i),late=postDue(s,i)>lastDay(s);
   const label=topics.length?late?'今年来不及收回信了':'有 '+topics.length+' 件事想聊聊':'信里聊过的事都留在下面了';
   return choice('mail',place(i),'住过 '+local.days+' 晚 · '+label,'address:'+i,'',!topics.length||late||!s.stay||next>s.day);
  }).join('');
 }
 if(posts.length){
  body+=section('信封里的日子');
  for(let j=posts.length-1;j>=0;j--){
   const m=posts[j],idx=s.photos.findIndex(p=>p.reply===j);
   body+=choice(idx<0?'case':'mail',stamp(m.d)+' · '+postTopics[m.topic][0],place(m.from)+' → '+place(m.to)+'<br>'+(idx<0?'预计 '+dated(s,m.due)+' 晚收到回信':stamp(m.due)+' 收到回信，打开看看。'),idx<0?'entry:'+m.d:'photo:'+idx);
  }
 }
 if(!body)body=tip('在一个地方住过三晚、与街坊来往三次，搬走后就能给他们寄信。');
 modal('旧址信箱',body+cluster(chip('去相册','album')+chip('看手账','journal')));
}
function addressBook(i){
 const letters=Object.values(actions(s)).filter(b=>b.cat==='寄信'&&b.to===i);
 if(!letters.length)return mailbox();
 const prev=s.log.findLast(r=>r.city===i&&!r.transit);
 const content=sceneryImg(scene(s,i,prev.d),place(i),'hero',prev.room,false)+
 tip('邮资 2 元，留一段给这封信。写完七天后可以再寄。预计 '+dated(s,letters[0].due)+' 晚收到回信。')+
 letters.map(b=>choice('mail',postTopics[b.topic][0]+(s.plan.includes(b.key)?' · 已安排':''),b.desc,'meal:'+b.key)).join('');
 modal('写给'+C[i][2]+'的街坊',content+button('回信箱','mailbox','outline'));
}

// Give the morning note a local, actionable observation. Tips do not reseed invitations.
function windowNote(g,w){
 const t=local(g),{humid,h}=conditions(g,w);
 const month=dateAt(g,g.day).getUTCMonth()+1;
 const todayD=localDetails[h.style][0],pending=g.posts?.find(v=>v.due===g.day);
 if(pending)return '上一封信已经寄出去几天了。今天傍晚，兴许能等到'+C[pending.to][2]+'的回信。';
 const remaining=leftNights(g);
 if(remaining&&g.day+remaining<yearDays(g)&&[3,1].includes(remaining))return remaining===1?'这是租约里的最后一晚了。今晚可以再走走常去的路，明天再决定留不留。':'租期还剩三晚。趁行李还没打包，看看下一站的天气和房子吧。';
 if(humid&&h.host!==2&&g.day%2===1)return '被角摸着有点潮。留一段烘干被褥，晚上会睡得舒服些。';
 if(g.stay===1&&t.days>1)return t.met?'回到熟悉的地方，记得去跟老街坊打个招呼。':'还是这条路。走过'+todayD+'，有些地方又想起来了。';
 if(g.day>0&&g.day%30===0&&g.wins)return '已经记了 '+g.day+' 天手账。翻回第一天，看看刚来时的那扇窗。';
 if(g.stay>=7&&[7,14,30,60,100,180,300].includes(g.stay))return '在这间房里，已经住过 '+g.stay+' 晚了。要不要从同一扇窗，再拍一张照片？';
 const notes=dayTexture(g,w).slice();
 if(w.mm>=5){
  notes.push('雨在窗沿汇成一条小河，手边的书还剩一半。','外面滴滴答答。今天不用把时间排得太满。');
  if(stoveAt(g))notes.push('下雨天，最适合听着锅里的水慢慢烧开。');
  if(owns(g,'light')&&has(g,'wall'))notes.push('天色暗下来，墙上正好留给一部电影。');
 }else if(w.hi>=20&&w.hi<=28){
  notes.push(todayD+'那边已经热闹起来了，今天出去走走吧。','穿件薄外套正好。楼下有人把小凳子搬出来了。');
  if(owns(g,'bike')&&w.lo>=0)notes.push('车还折着，今天的天气倒适合把它支起来。');
 }
 if(t.pet>=1)notes.push(townText(g,'路过长凳，想起小满和年糕，今天要去打个招呼吗？'));
 if(t.photo>=2)notes.push(townText(g,'老杜的相馆又开门了。想想手里还有哪几张照片舍不得删。'));
 if(t.recipe?.stage===3)notes.push('再看到菜摊上的'+dishes[dishAt(g.city)][1]+'，已经知道能做成什么了。');
 if(g.busy)notes.push('手头的活儿交了，心思还没回来。先给自己留一点空白吧。');
 if(month===2&&dateAt(g,g.day).getUTCDate()===29)return '今天是二月二十九日。多出来的一格日历，留给一件小事吧。';
 const start=Math.floor(rand(g.seed+g.day*113+g.city)*notes.length);
 return g.day%4===0?daily(g)[0]:notes[start];
}

'use strict';
// Exact cover over the same calendar interval. Every contract must finish inside
// the window. A day already paid for cannot become a second purchase.
function fitNights(g,i,r,n){
 const options=terms.map((t,k)=>({k,len:nights(g,k),unit:rateFor(i,r,k)})).reverse();
 const rows=[{value:0,count:0}],steps=[0,0,0,0,0];
 for(let d=1;d<=n;d++){
  let best;
  for(const b of options){
   if(b.len>d)continue;
   const prev=rows[d-b.len],value=prev.value+b.len*b.unit,count=prev.count+1;
   if(!best||value<best.value||value===best.value&&count<best.count)best={value,count,...b};
  }
  rows.push(best);
 }
 for(let d=n;d;d-=rows[d].len)steps[rows[d].k]++;
 const sequence=[4,3,2,1,0].filter(k=>steps[k]);
 const label=sequence.map(k=>k?terms[k].name+(steps[k]===1?'':' × '+steps[k]):'按晚 '+steps[k]+' 晚').join(' ＋ ');
 return {steps,label,rent:rows[n].value,term:sequence[0]??0};
}
function comparison(g,i,r,waitForEnd,n){
 const same=g.chosen&&i===g.city&&r===g.room;
 const offset=waitForEnd?leftNights(g):0;
 const begin=g.day+offset,count=Math.min(yearDays(g)-begin,n);
 const before=offset?basics(g,offset):0;
 const state=offset?{...g,day:begin,money:g.money-before,moving:0}:g;
 const core={i,r,same,begin,count,before};
 const stop=why=>({...core,why});
 if(count<=0)return stop('原租约已经覆盖剩下的旅程。');
 if(!same&&state.moving)return stop('今天已经出发，明早再考虑换房。');
 if(!canHost(state,r))return stop('这间房不能带阿柚。');
 if(offset&&nightsHere(g)<offset)return stop('原住处的停留期不够。');
 const q=offer(state,i,r,0);
 if(!q.validMode||q.blocked)return stop('没有可选的随行路线。');
 if(q.wait>nightsHere(state))return stop('随行准备会超过当前停留期。');
 if(q.wait+q.over>=count)return stop('这段时间不够抵达并住一晚。');
 const stay=count-q.wait-q.over;
 if(!q.limit)return stop('暂不能入住，先查看出行准备。');
 if(q.limit<stay)return stop('停留期只够 '+q.limit+' 晚，无法住到对比结束。');
 const covered=same?Math.min(leftNights(state),stay):0;
 const contract=fitNights(g,i,r,stay-covered);
 const roomCost=contract.rent,food=stay*living(g,i);
 const extra=q.waitingCost+q.total+q.docs+q.kit+q.transitCost-q.refund;
 const cost=roomCost+food+extra;
 const balance=state.money-cost,gap=Math.max(0,q.reserve-balance);
 // Full travel days (including a full arrival day) do not award local weather points.
 const lost=q.over+Number(q.slots===3);
 const active=stay-Number(q.slots===3);
 const origin=q.wait?seasonWindow(state,g.city,q.wait):null;
 const ref=active?seasonWindow({...state,day:q.arrive+Number(q.slots===3)},i,active):null;
 const mild=(!q.wait||origin)&&(!active||ref)?(ref?.both||0)+(origin?.both||0):null;
 return {...core,q,stay,food,covered,contract,roomCost,extra,cost,balance,gap,lost,mild,known:!!g.towns[i]?.met,
  boxes:same?0:(i===g.city&&!q.first?2:3)-Number(roomAt(i,r).host===1)};
}
let compareSpan=90,compareLater=false;
const isHome=(i,r)=>s.chosen&&i===s.city&&r===s.room;
const isPinned=(i,r)=>s.pins?.some(p=>p.i===i&&p.r===r);
const compareLink=()=>chip('比住处'+(s.pins?.length?' · '+s.pins.length:''),'compare');
const pinButton=(i,r)=>button(isHome(i,r)||isPinned(i,r)?'查看对比':'＋ 加入对比','pin:'+i+':'+r,'pinRoom');
function pinRoom(i,r,replace=-1){
 if(!C[i]||!rooms[r]||s.ended)return;
 if(!isHome(i,r)&&!isPinned(i,r)){
  const pins=(s.pins||[]).filter(p=>!isHome(p.i,p.r));
  if(pins.length===3){
   if(replace<0||replace>=3)return modal('想换下哪一间？',tip('可以留下三间备选，当前住处另算。换下备选不退房。')+
    pins.map((p,j)=>choice('house',place(p.i),roomAt(p.i,p.r).name,'pin:'+i+':'+r+':'+j,'换下')).join('')+primary('保留原来的三间','compare'));
   pins.splice(replace,1);
  }
  s.pins=[...pins,{i,r}];if(!beginning())save();
 }
 compareRooms();
}
function compareItem(v,base){
 const {i,r,q,same,why,mild,contract,gap,covered}=v,h=roomAt(i,r);
 const badges=same?tag('在住'):button('移出','unpin:'+i+':'+r,'dropRoom');
 const top='<div class="compareImg">'+im(scene(s,i),h.name,'previewArt',r)+badges+'</div>'+
 '<h3>'+place(i)+'</h3><p>'+h.name+'</p><small>'+h.labels.join(' · ')+'<br>'+facilities(h)+'</small>';
 const card=body=>'<article class="comparison">'+top+body+'</article>';
 if(why)return card(warn(why)+button('查看地点','city:'+i,'outline'));
 const vs=base&&!same&&!base.why;
 const diff=vs&&mild!=null&&base.mild!=null?Math.round(mild)-Math.round(base.mild):null;
 const costDelta=vs?v.cost-base.cost:0;
 const before=q.wait?line('出发前 '+q.wait+' 晚',yuan(q.waitingCost)):'';
 let travel=q.first?'第一站免路费':same?'不用打包':ways[q.mode]+' · '+routeTime(q.route);
 if(q.wait)travel='等 '+q.wait+' 天 · '+travel;
 const home=covered?'已付 '+covered+' 晚'+(contract.label?' ＋ ':''):'';
 const detail=before+line('搬家与行李',yuan(q.total))+(q.over?line('路上 '+q.over+' 晚日用',yuan(q.transitCost)):'')+
  (q.docs||q.kit?line('证件或阿柚用品',yuan(q.docs+q.kit)):'')+
  (q.unused?line('退回旧租','−'+yuan(q.refund)):'')+line('还要付的房租',yuan(v.roomCost))+
  line((s.withCat?'日用和猫':'日用')+' · '+v.stay+' 晚',yuan(v.food))+
  line('期末手头余钱',yuan(v.balance))+(q.reserve?line('其中预留返程',yuan(q.reserve)):'');
 const whyCost=vs?(costDelta?'比留下'+signed(costDelta):'和留下花费一样'):'';
 const caption=beginning()?'去签约':same&&leftNights(s)?'看原租约':compareLater?'看这间房':'看租期和路线';
 const cmd=same&&leftNights(s)?'lease':compareLater?'city:'+i:'room:'+i+':'+r+':'+contract.term;
 return card('<div class="vsFacts"><div><small>同期温度和雨量都合适</small><b>'+(mild==null?'暂无参考':'约 '+Math.round(mild)+' 天')+'</b>'+
  (diff!=null?'<small>'+(diff?'比留下'+weatherDiff(diff):'和留下相同')+'</small>':'')+'</div><div><small>'+(v.cost<0?'这段时间净退回':'这段时间还要花')+'</small><b>'+yuan(Math.abs(v.cost))+'</b>'+(vs?'<small>'+whyCost+'</small>':'')+'</div></div>'+
  '<div class="suggestLease">'+home+contract.label+'</div>'+
  '<p>'+travel+'</p>'+(!same&&!q.first?'<small>'+dated(s,q.arrive)+' 到 · '+v.boxes+' 箱待收拾<br>'+(v.known?'还有认识的街坊':'重新认识街坊')+(v.lost?' · 全天赶路 '+v.lost+' 天':'')+'</small>':'')+
  (q.loss?warn('不退的旧租 '+yuan(q.loss)+'，已付过。'):'')+
  (gap?warn('按这些安排还缺 '+yuan(gap)+'。'):tip('期末余钱 '+yuan(v.balance)))+
  '<details><summary>看开销明细</summary>'+detail+'</details>'+button(caption,cmd,'outline'));
}
function compareRooms(){
 const left=leftNights(s),remain=yearDays(s)-s.day;
 const later=left>0&&left<remain;
 if(!later)compareLater=false;
 const offset=compareLater?left:0,start=s.day+offset,length=remain-offset,n=Math.min(compareSpan,length);
 if(n<=0||s.ended)return;
 const options=[7,30,90,400].filter(x=>x===400||x<length);
 const active=options.includes(compareSpan)?compareSpan:400;
 const list=(s.pins||[]).filter(p=>!isHome(p.i,p.r));
 if(!beginning())list.unshift({i:s.city,r:s.room});
 const rows=list.map(({i,r})=>comparison(s,i,r,compareLater,n));
 const base=beginning()?null:rows[0];
 const period=stamp(start)+' 至 '+dated(s,start+n-1);
 const intro='<div class="compareTop"><div><h3>'+period+' · '+n+' 晚</h3><small>同一段日子，比较往年天气和接下来的开销。</small></div>'+button('再挑一间','map','chip')+'</div>'+
  cluster((later?chip('从今天','timing:0',!compareLater)+chip('租满再走','timing:1',compareLater):'')+
   options.map(x=>chip(x===400?'余下全程':x+' 晚','horizon:'+x,active===x)).join(''));
 const note=(offset?tip('原房还住 '+left+' 晚。到期前另花 '+yuan(basics(s,left))+' 基本日用，已从期末余钱扣除。以下从退房日开始比较，不会提前签约。'):'')+
  (base?.why?tip('在住的房子无法住满整段，只列出其余备选的开销。'):'');
 const help='<details class="compareHelp"><summary>怎么算的</summary>'+tip('天气取 2016—2020 同月同日参考，最高温 20 至 28℃ 且降水不足 5 mm。等待随行手续的日子算原住处，全天在路上的日子不算。实际天气逐日揭晓，好心情还要看住处和安排。图片为今天的窗景。')+
 tip('假定房源能按当前价格续住，用刚好住满这段时间的最低房租组合。已付房租不再扣，能退的钱冲抵开销。按默认路线和当前行李计入交通、途中日用、宠物与必要手续，未计做饭、接活、添置和额外活动。结果是游戏估算。')+
 tip('不会自动搬家、办手续或续租。点进签约页只会预选组合里的第一期，最终交通和租期由你确认。')+'</details>';
 const empty=!(s.pins||[]).some(p=>!isHome(p.i,p.r));
 modal(beginning()?'第一站，哪间住得合适？':'留下，还是去别处？',intro+note+(empty?'<div class="emptyPins">'+icon('house',32)+'<p>在选租期那页点「＋ 加入对比」，最多放三间。比较同城的厨房和书房也可以。</p>'+button('去挑房子','map','outline')+'</div>':'')+
  (rows.length?'<div class="compareGrid count'+rows.length+'">'+rows.map(v=>compareItem(v,base)).join('')+'</div>':'')+help,true);
}

// No future weather or earnings are assumed. The cheaper scenario is a plan
// for renewals, never an automatic withdrawal.
function costToStay(g,n){
 const i=g.city,r=g.room,left=Math.min(leftNights(g),n);
 const unit=living(g),reserve=travelReserve(g),plan=fitNights(g,i,r,n-left);
 const short=basics(g,n),cost=plan.rent+unit*n;
 const gap=Math.max(0,cost+reserve-g.money);
 const stove=stoveAt(g),savePer=stove?localPrice(i,stove==='gas'?10:stove==='clay'?8:9):0;
 const available=Math.max(0,g.money-reserve-plan.rent);
 return {left,plan,unit,reserve,short,cost,gap,savePer,margin:g.money-reserve-cost,allowance:n?Math.floor(available/n):0};
}
function stretchCash(n){
 if(n<=0)return '';
 const v=costToStay(s,n),saved=v.short-v.cost,first=leftNights(s);
 const cooking=v.savePer?line('每周开火五天，还可省约',yuan(v.savePer*Math.floor(n/7)*5)):'';
 const advice=v.gap?warn('仍差 '+yuan(v.gap)+'。按收入折算，约需 '+Math.ceil(v.gap/halfDayPay)+' 份半天长单。工作也会占用时间。'):
  line('扣除吃住与必要预留后',yuan(v.margin));
 return '<details class="moneyPlan" '+(v.short+v.reserve>s.money?'open':'')+'><summary>如果按合适的租期住完'+(saved?'，还能省 '+yuan(saved):'')+'</summary>'+
  tip('同一间房，刚好住满接下来 '+n+' 晚。'+(first?'先住完已付的 '+v.left+' 晚。':'')+'不提前解约。')+
  (v.plan.label?line('以后这样续租',v.plan.label)+line('还要付的房租',yuan(v.plan.rent)):'')+
  line('基本日用'+(s.withCat?'和养猫':''),yuan(v.unit*n))+
  line('留出房租和返程钱后，每天可用',yuan(v.allowance))+
  advice+(n>=7?cooking:'')+
  tip('按现价和手头余额测算，假定能续租。未计未来收入、额外活动、添置或搬家。开火节省另列，按能用的炉具计算。')+
  cluster((!first&&v.plan.term&&!s.moving?chip('看看'+terms[v.plan.term].name,'room:'+s.city+':'+s.room+':'+v.plan.term):'')+compareLink()+(s.day<lastDay(s)?chip('每周安排','week'):''))+'</details>';
}

'use strict';
// Compare exactly the dates already written down. A full day on the road cannot
// earn weather points, but the same date would have existed at the other address.
function chapters(g){
 const list=[];
 for(const r of g.log){
  if(r.transit)continue;
  const last=list.at(-1);
  if(last&&r.d===last.last+1&&last.city===r.city&&last.room===r.room)last.last=r.d;
  else list.push({city:r.city,room:r.room,d:r.d,last:r.d,from:last?last.last+1:0});
 }
 return list;
}
function storyTotals(g,rows,origin){
 let fine=0,stay=0,road=0,rough=0,work=0,hours=0,earned=0,penalty=0,cooked=0,met=0,planned=0,backup=0,adjust=0;
 const circles=rows.filter(happyDay).length;
 for(const r of rows){
  const transit=r.transit||r.moving===3;
  road+=Number(transit);stay+=Number(feel(weather(origin,g,r.d))===2);
  if(!transit){
   const good=feel(weather(r.city,g,r.d))===2;
   fine+=Number(good);
   rough+=Number(!good&&happyDay(r));
  }
  if(r.work){work++;hours+=r.work;earned+=r.income}
  penalty+=Number(!!r.impaired);met+=Number(r.pts[2]>0);
  cooked+=Number(r.plan.some(usesPot));planned+=Number(r.habit==='如约');backup+=Number(r.habit==='备用');
  adjust+=Number(r.habit==='另排'||r.habit==='路上'||r.habit==='未安排');
 }
 return {circles,fine,stay,road,rough,work,hours,earned,penalty,cooked,met,planned,backup,adjust};
}
const goodSky=(g,r)=>!r.transit && r.moving!==3&&feel(weather(r.city,g,r.d))===2;
function keepsakeRows(g){
 const rows=g.log.filter(r=>!r.transit),first=rows[0],last=rows.at(-1);
 if(!first)return [];
 const middle=rows.slice(1,-1);
 const grade=r=>5*Number(!!r.event||r.dishFrom!=null)+3*Number(happyDay(r))+Number(!goodSky(g,r))+2*Number(r.city!==first.city&&r.city!==last.city);
 const peak=middle.sort((a,b)=>grade(b)-grade(a)||Math.abs(a.d-g.day/2)-Math.abs(b.d-g.day/2))[0];
 return [first,peak,rows.length>=2?last:null].filter(Boolean);
}
function albumStats(t,rows){
 return '<div class="dayNumbers">'+[['好心情',t.circles,'天'],['自己开火',t.cooked,'天'],['有交流',t.met,'天'],['做了工作',t.work,'天']].map(([label,n,u])=>'<span><small>'+label+'</small><b>'+n+'</b>'+u+'</span>').join('')+'</div>'+
 (t.work?line('工作 '+t.hours+' 段 · 收入',yuan(t.earned))+line('工作牵挂影响了长活动或谈心',t.penalty+' 天'):'')+
 (t.planned+t.backup+t.adjust?line('每周安排 · 如约 / 备用 / 其他',t.planned+' / '+t.backup+' / '+t.adjust+' 天'):'')+
 line('天气未同时达标，仍画了圈',t.rough+' 天')+
 tip('共 '+rows.length+' 天。开火按做饭、涮菜和灶边试做等记录，交流按当天有交流点统计。各项可能在同一天发生。');
}
function journeyWeather(t,origin,n){
 const diff=t.fine-t.stay;
 return '<div class="weatherLook"><small>同期逐日回看　·　'+n+' 天</small>'+
  '<h3>假如这段时间都住在'+shortName(C[origin][2])+'</h3>'+
  [['走过的路线',t.fine,''],['留在原地',t.stay,'still']].map(([label,d,cls])=>'<div class="skyBar '+cls+'"><span>'+label+'</span>'+bar(d,n)+'<b>'+d+' 天</b></div>').join('')+
  '<p>温度和雨量都合适的日子'+(diff?'，这趟'+(diff>0?'多了 ':'少了 ')+Math.abs(diff)+' 天。':'一样多。')+'</p>'+
  tip('用已过日期的逐日资料，最高温 20 至 28℃ 且雨量不足 5 mm。'+(t.road?'实际路线中全天赶路 '+t.road+' 天，未计入合适日。':'')+'只对比天气。换房后的心情还受安顿、伙伴、工作和日常安排影响。')+'</div>';
}
function visitPage(j){
 const stops=chapters(s),v=stops[j];if(!v)return;
 const start=stops[j-1]?.city??firstTown(s),rows=s.log.slice(v.from,v.last+1);
 const t=storyTotals(s,rows,start);
 const illustrated=keepsakeRows({...s,log:rows,day:v.last+v.from+1});
 const moments=illustrated.map(r=>button(im(scene(s,r.city,r.d),place(r.city),'',r.room)+'<span><small>'+stamp(r.d)+(happyDay(r)?' · 画了圈':'')+'</small><b>'+clean(r.line)+'</b></span>'+arrow,'entry:'+r.d,'paperMoment')).join('');
 const recent=s.moves.filter(m=>m.d>=v.from&&m.d<=v.last);
 const paid=recent.reduce((n,m)=>n+m.cost,0);
 const loss=(s.rentLog||[]).filter(m=>m.day>=v.from&&m.day<=v.last&&m.from!==undefined).reduce((n,m)=>n+m.loss,0);
 const body=section(place(v.city)+' · '+roomAt(v.city,v.room).name)+
 tip(stamp(v.d)+' 至 '+dated(s,v.last)+' · 住了 '+(v.last-v.d+1)+' 晚'+(v.d>v.from?'，另有 '+(v.d-v.from)+' 晚在路上。':''))+
 albumStats(t,rows)+
 (recent.length?line('路费、搬运和随行',yuan(paid)):'')+(loss?line('提前退租损失 · 已计入房租',yuan(loss)):'')+
 (start!==v.city?journeyWeather(t,start,rows.length):'')+section('想记下的几天')+moments+
 cluster((j?chip('‹ 上一站','visit:'+(j-1)):'')+chip('回整段旅程','route')+(j+1<stops.length?chip('下一站 ›','visit:'+(j+1)):''));
 modal('第 '+(j+1)+' 站的手账',body);
}
function route(){
 const visits=chapters(s);
 if(!visits.length)return modal('一路住过的地方',tip(s.ended?'还没有过夜的记录。':'今晚就是第一晚。')+primary('回到日历','journal'));
 const first=firstTown(s),t=storyTotals(s,s.log,first),n=s.day;
 const long=visits.some(v=>v.city!==first);
 const rows=visits.map((v,j)=>{
  const span=s.log.slice(v.d,v.last+1),n=span.length,happy=span.filter(happyDay).length;
  return button(im(scene(s,v.city,v.d),place(v.city),'',v.room)+'<span><b>'+place(v.city)+'</b><small>'+stamp(v.d)+' · '+roomAt(v.city,v.room).name+' · '+n+' 晚</small></span><strong>'+happy+' 圈</strong>'+arrow,'visit:'+j,'paperMoment visitLink');
 }).join('');
 modal('一路住过的地方',albumStats(t,s.log)+(long?journeyWeather(t,first,n):'')+
  section('点开一站，翻看那几天')+'<div class="visitList">'+rows+'</div>'+
  cluster(chip('把这段日子存成图','printYear')+chip('灶边小本','cookbook')+chip('回日历','journal')+(s.ended?chip('看总结','end'):'')));
}
function wrapInk(ctx,text,x,y,width,step,lines=2){
 const words=Array.from(text);let line='',n=1;
 for(const letter of words){
  if(ctx.measureText(line+letter+'…').width>width){
   if(n===lines){ctx.fillText(line+'…',x,y);return}
   ctx.fillText(line,x,y);line='';n++;y+=step;
  }
  line+=letter;
 }
 ctx.fillText(line,x,y);
}
// Export a keepsake from a snapshot so changing days while the images load is safe.
async function printYear(){
 const g=structuredClone(s),rows=keepsakeRows(g);if(!rows.length)return;
 const t=storyTotals(g,g.log,firstTown(g)),good=rows[1]||rows[0];
 const sheet=document.createElement('canvas');sheet.width=1500;sheet.height=2000;
 const c=sheet.getContext('2d'),red='#aa4e39',pine='#284f42',ink='#493e2d';
 const paper='#fbf4e1',serif='"Songti SC","Noto Serif CJK SC",serif',pen='"Kaiti SC","KaiTi",serif';
 const rect=(x,y,w,h,v)=>{c.fillStyle=v;c.fillRect(x,y,w,h)};
 const text=(t,x,y,size,color=pine,family=serif,bold=true,max=1336)=>{
  c.fillStyle=color;c.font=(bold?'bold ':'')+size+'px '+family;c.fillText(t,x,y,max)
 };
 rect(0,0,1500,2000,paper);
 for(let k=0;k<36000;k++)rect(rand(k+601)*1500,rand(k+6110)*2000,2,2,'#8246060a');
 c.strokeStyle='#be9b66';c.lineWidth=2;c.strokeRect(36,36,1428,1928);
 text('旅 居 手 记     /     窗 边 这 一 年',88,115,34,red);
 text(stamp(0,g)+'  —  '+dated(g,g.day-1),924,115,34,ink,pen,false,470);
 text(g.day===yearDays(g)?'这一年，我在这里住过。':'这些天，我在这里住过。',84,232,80);
 text(g.nickname+' 的 '+g.day+' 天',94,294,36,ink,pen,false);
 try{
  const load=r=>renderWindow(scene(g,r.city,r.d),g.year,false,null,g.start||0,!!g.withCat,r.room);
  const img=await load(good);
  c.save();c.shadowColor='#482b172f';c.shadowBlur=20;c.shadowOffsetY=9;rect(85,340,1330,786,'#fffef8');c.restore();
  c.drawImage(img,0,img.height*.09,img.width,img.height*.82,105,360,1290,704);
  text(stamp(good.d,g)+'　'+place(good.city)+' · '+interior(good.city,good.room).name,125,1110,32,ink,pen,false,1210);
  const recipe=good.dishFrom??keepsakes(g)[0];
  if(recipe!==undefined){
   const plate=await bitmap('dishes'),j=dishAt(recipe),side=plate.width/4;
   c.fillStyle='#fffcf2';c.beginPath();c.arc(1255,997,130,0,2*Math.PI);c.fill();
   c.drawImage(plate,(j%4)*side,Math.floor(j/4)*side,side,side,1137,879,236,236);
  }
  c.fillStyle=ink;c.font='43px '+pen;wrapInk(c,good.line,102,1210,1285,60);
  rect(90,1320,1320,2,'#deccad');
  [[t.circles,'好心情日'],[Object.keys(g.towns).length,'住过的地方'],[t.cooked,'开火的日子'],[g.photos.length,'打卡照']].forEach(([n,k],i)=>{
   const x=125+i*338;text(n,x,1420,76,i===0?red:pine);text(k,x,1473,34,ink,pen,false);
  });
  let spots=rows.filter(r=>r!==good);
  if(spots.length){
   for(const [j,r] of spots.entries()){
    const x=102+j*666,pic=await load(r);
    rect(x-8,1534,636,286,'white');c.drawImage(pic,0,pic.height*.18,pic.width,pic.height*.65,x,1542,620,270);
    text((r===rows[0]?'初到　':'后来　')+stamp(r.d,g)+' · '+place(r.city),x,1879,32,ink,pen,false,620);
   }
  }
  if(spots.length<2){
   text('一顿热饭，一盏灯。',spots.length?790:108,1660,48,pine,pen);
   text('这里也慢慢像家了。',spots.length?830:148,1750,48,red,pen);
  }
  sheet.toBlob(blob=>{if(blob)download(blob,'窗边手账-'+g.day+'天.jpg');else toast('这张图没能保存，请再试一次。')},'image/jpeg',.95);
 }catch(err){console.error(err);toast('画稿还没准备好，请稍后重试。')}
}

'use strict';
// Reconstruct the walk from settled days. This also works for existing journals,
// an interrupted stay and a later return, with no extra counters in the save.
const trailWords={
 lake:['石巷里的蓝布','一块刚漂洗过的蓝布挂在石墙边，水滴落在青石板上。','布帘一掀，原来后面还有一条通向湖边的小路。','巷口那一抹蓝，留到最后才涂。'],
 dai:['芭蕉叶下','一片叶子垂到木栏外，刚够给路人遮一小段太阳。','顺着木廊再走一段，拐角有人卖糯米饭。','把那片最大的叶子画成了一把伞。'],
 plateau:['向阳的墙根','风从路口穿过去，墙根却暖得像一张毯子。','原来下午大家都爱坐在背风的这一面。','我在墙边添了两只并排的小板凳。'],
 yun:['茶香拐弯的地方','远远闻到烤茶香，循着香气走进一条小巷。','原来要认那户门前摆着红陶罐的人家。','一小团茶色，正好点在地图转弯的地方。'],
 port:['椰树下的小店','小店门前，剖开的青椰子在筐里叠了一座小山。','原来旁边的小门一推开，里面还有一排凉椅。','一笔画歪了，正好拿来画斜斜的椰树。'],
 arcade:['骑楼下的花砖','檐下的一排旧砖，走过三间店铺也没断。','最老的那几块花砖，藏在铺子收起的门板后面。','照着记忆，把砖上那朵四瓣花描在了纸角。'],
 south:['榕树下的荫凉','榕树底下有块凉快的空地，旁边停着一辆旧单车。','午后有人会把竹凳搬过来，在树荫里慢慢摇扇。','给树冠多留了一点空，画下阳光漏进来的地方。'],
 garden:['小桥那边','过桥时看见水里也有一座摇摇晃晃的小桥。','不走大路，沿竹篱笆也能回到街上。','我用一条细细的绿线把两条路连了起来。'],
 lane:['桥头的石阶','拐过巷口，几级石阶一直伸到水里。','原来那级特别宽的台阶，是留给人坐下歇脚的。','纸上两条平行的线，一条小河，一条回家的路。'],
 north:['一扇暖窗','沿街一扇小窗，窗里摆满了高高低低的花盆。','有人告诉我，店里的花苗都是街坊送的。','地图上挤不下那么多花，只好画一只红花盆。'],
 sea:['晒网的巷子','小巷里的渔网挂得很低，网眼里透出一小片海。','顺着墙边的旧浮球走，拐弯就能听见浪声。','我给海边的路画了一圈细细的浪花。'],
 city:['转角的旧书摊','书摊躲在街角的树荫里，摊主用一块石头压着书页。','听说摊主偶尔会把读过的旧杂志装进一个免费的小筐。','一枚小小的书签，标出了我想再来的地方。'],
 village:['院墙外的小路','路边有一扇旧木门，门上搭着几枝新藤。','小路通往集市，走熟了能少绕一个弯。','我把那扇门画得大了些，让人一眼就认得出来。']
};
const trailSteps=[
 {label:'认路',keys:['walk','hike','bike','marketRide'],hint:'出门走走、远足或骑车，记住一个路口。'},
 {label:'听街坊说',keys:['chat','talk'],hint:'改天和邻居打个招呼，或陪老朋友散步谈心。'},
 {label:'画进手账',keys:['sketch'],hint:'再找一天画一页手账，收好这张散步图。'}
];
function trailMatch(step,k){
 return step.keys.includes(k)||step===trailSteps[0]&&(localWalk(k)||k.startsWith('nb_out_trip_'));
}
function trails(g){
 const places=new Map();
 for(const r of g.log){
  if(r.transit||r.moving===3||!r.plan)continue;
  const seen=places.get(r.city)||[],step=trailSteps[seen.length];
  if(step&&r.plan.some(k=>trailMatch(step,k))){
   seen.push(r);places.set(r.city,seen);
  }
 }
 return places;
}
function trailLabel(){
 const n=trails(s).get(s.city)?.length||0,step=trailSteps[n];
 return icon('map',17)+'散步手帖 · '+(step?'第'+(n+1)+'页 '+step.label:'已画好')+arrow;
}
// An illustrated keepsake, not a navigation map. The fold, route, and colours
// reflect the address. Each new mark appears on a different settled date.
function trailDrawing(i,rows){
 const seed=VIEWS[i][1]>>>0,kind=localStyle(i),count=rows.length;
 const shore=['lake','lane','sea','port','garden'].includes(kind);
 const tint=({lake:'#4773aa',port:'#26827d',sea:'#27758e',arcade:'#b65732',north:'#6b7d95',dai:'#4b7c46'})[kind]||'#43755b';
 const y=53+seed%24,z=108-seed%14;
 const path='M35 102 Q67 97 67 '+y+' T125 '+y+' Q161 109 190 82 T251 56 Q282 47 279 79 T326 '+z;
 const mark=(n,x,y,key)=>'<g opacity="'+(n<=count?1:.32)+'" transform="translate('+x+' '+y+')"><circle r="20" stroke="#bfaa7a" fill="#fff9e9"/><g transform="translate(-14 -14)">'+shapes[key]+'</g></g>';
 const ids=rows.map((r,n)=>'<text x="'+[116,223,318][n]+'" y="144" text-anchor="middle">'+stamp(r.d)+'</text>').join('');
 const land=shore?'<path d="M0 35Q56 10 77 31T180 22T282 21T360 10V0H0Z" fill="#7fbdc4"/><path d="M4 17q9-6 18 0t18 0m115 2q9-6 18 0t18 0" stroke="white"/>':
  '<path d="M0 10L25 17L47 11L76 30L99 16L136 31L158 18L178 27L209 12L258 34L293 10L333 28L360 20V0H0Z" fill="#a2bc8d"/>';
 return '<svg class="trailMap" viewBox="0 0 360 155" role="img" aria-label="散步手绘图，完成 '+count+' 页，游戏插画" fill="none" stroke="#615431" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+
  '<g opacity=".8" stroke="none">'+land+'</g><path d="M89 0l3 155M185 0l-4 155M271 0l3 155" stroke="#ac7743" opacity=".18" stroke-width="4"/>'+
  '<path d="'+path+'" stroke="#fffbee" stroke-width="13"/><path d="'+path+'" stroke="'+tint+'" stroke-dasharray="4 5" stroke-width="2.8"/>'+
  '<g transform="translate(15 41) scale(.72)">'+shapes.leaf+'</g><g transform="translate(159 35) scale(.68)">'+shapes.hill+'</g>'+
  mark(0,34,101,'house')+mark(1,116,y,rows[0]?.plan.includes('bike')||rows[0]?.plan.includes('marketRide')?'bike':'pin')+mark(2,223,67,'chat')+mark(3,319,z,'book')+
  '<g stroke="none" fill="'+tint+'" font-size="13"><text x="34" y="144" text-anchor="middle">住处</text>'+ids+'</g></svg>';
}
function trailBook(i=s.city){
 if(!C[i])return;
 const all=trails(s),done=all.get(i)||[],[title,...notes]=trailWords[localStyle(i)];
 const now=i===s.city&&!s.ended;
 const rows=trailSteps.map(({label,hint,keys},j)=>{
  const r=done[j];
  if(r){
   const n=r.plan.findIndex(k=>trailMatch(trailSteps[j],k));
   return button(sceneryImg(scene(s,i,r.d),'那天的窗外','trailPhoto',r.room)+
    '<span><b>'+stamp(r.d)+' · '+part[n]+' · '+clean(r.names[n])+'</b>'+notes[j]+'</span>'+arrow,'entry:'+r.d,'trailStep');
  }
  const arranged=now&&j===done.length&&s.plan.some(k=>trailMatch(trailSteps[j],k));
  return '<div class="trailStep pending"><b>'+label+'</b><span>'+hint+(arranged?' 今天已排好，过完今天就能翻到这一页。':'')+'</span></div>';
 }).join('');
 const other=[...new Set([s.city,...all.keys()])].filter(n=>n!==i);
 modal('散步手帖',section(place(i)+' · '+title)+trailDrawing(i,done)+
  (done.length===3?'<span class="trailSeal">三日留念</span>':tip('分三天，留一张自己的散步图。中途搬走也没关系，回来接着画。'))+
  rows+(now&&done.length<3&&s.moving<3?primary('回主页排今天','close'):'')+
  (other.length?section('沿途的手帖')+cluster(other.map(n=>chip(shortName(C[n][2])+' '+(all.get(n)?.length||0)+'/3','trail:'+n)).join('')):'')+
  tip('这些街巷故事是游戏创作。每页配的是那天住处的窗景，点照片能翻回当天的手账。'));
}
// Build day trips from the actual menu, keeping paid jobs, bookings, weekly
// commitments and travel at their original times. No changes until the player taps.
function fixedSlots(g,a){
 const habit=habitToday(g,a);
 return g.plan.map((k,i)=>{
  const h=startOf(g.plan,i),id=g.plan[h],b=a[id];
  return id==='travel'||id==='invite'||id==='prepareCat'||isPost(id)||supperKey(id)||b.cost||b.pay||
   habit?.h===h&&habit.chosen===id?k:null;
 });
}
function dayIdeas(g,a){
 const w=today(g),town=local(g),fixed=fixedSlots(g,a);
 if(!fixed.includes(null))return [];
 const free=fixed.filter(k=>!k).length,ideas=[],used=new Set();
 const food=['gas','induction','clay'].find(k=>a[k]&&a[k].dur<=free);
 const kind=streetWeather(w),indoors=quietWeather(kind);
 const townName=shortName(C[g.city][2]);
 function offer(title,pic,anchor,...extras){
  if(!anchor||!a[anchor]||fixed.includes(anchor))return;
  const p=fixed.slice();
  for(const key of [anchor,...extras,'sketch','rest','rest','rest']){
   const b=a[key];if(!b||key!=='rest'&&p.includes(key))continue;
   if(usesPot(key)&&p.some(usesPot)||supperKey(key)&&p.some(supperKey))continue;
   const h=p.findIndex((k,i)=>!k&&fitsSlot(b,i)&&(b.dur===1||!p[i+1]));
   if(h<0)continue;
   p[h]=key;if(b.dur===2)p[h+1]='.';
  }
  if(!p.includes(anchor)||!validPlan({...g,plan:p},a))return;
  const id=p.join('|');if(used.has(id))return;
  used.add(id);
  const v=evaluate(g,p,a);
  ideas.push({title,pic,plan:p,v,anchor});
 }
 const atHome=g.busy?'rest':a.airRoom?'airRoom':a.myCat?'myCat':'sketch';
 const firstFree=fixed.indexOf(null);
 const step=trails(g).get(g.city)?.length||0;
 const newFriend=!knowsAunt(town);
 const social=step===1?'chat':a.talk&&free>=2?'talk':a.cat?'cat':'chat';
 const album=step===2?'sketch':step===1?'chat':indoors||step===3?null:'walk';
 function shift(){
  if(fixed.some(k=>a[k]?.pay))return;
  if(tight||g.day%6===5)offer('留半天接长单',38,'job',food,'rest');
  offer('做点零工补贴日用',38,'shift',g.settle?'unpack':g.day%3===2?'chat':'rest',food,'chat');
 }
 const tight=g.money<basics(g,Math.min(yearDays(g)-g.day,7));
 if(tight)shift();
 // Front-load distinct local choices. The first one reflects today's weather.
 // Also offer a different use of the same hours, such as learning or helping.
 const localList=localChoices(g,a),skyChoice=localList.find(b=>b.tag.startsWith('sky')&&b.dur===1);
 const {recent}=streetHistory(g,town);
 const regular=localList.filter(b=>['walk','cover','am','pm','trip'].includes(b.tag));
 const firstLocal=regular.find(b=>!recent.has(b.key))||regular[0];
 const join=localList.find(b=>/^(club|help|guide|host|localDay|return)/.test(b.tag));
 const tryIt=localList.find(b=>b.chapter===0);
 const nextLocal=tryIt&&town.days%4===0?tryIt:join||tryIt;
 const placeOffer=b=>{
  const repeatYesterday=g.log.at(-1)?.city===g.city&&g.log.at(-1)?.plan.includes(b.key);
  const newFace=town.met<2&&town.days>0;
  const softDay=indoors||kind==='drizzle';
  const anchorArt=b.chapter!=null||b.tag.startsWith('sky')?38:b.rel?16:b.tag==='am'?15:scene(g);
  const extra=softDay&&b.chapter==null&&!b.tag.startsWith('sky')?skyChoice?.key:null;
  const settle=g.settle?'unpack':null;
  const first=b.rel?food:b.chapter===0?'chat':localWalk(b.key)?'sketch':newFace?'chat':settle||extra;
  offer(b.name,anchorArt,b.key,first,extra,settle,food,b.rel?'rest':repeatYesterday?'sketch':'chat','rest');
 };
 const prior=g.log.at(-1);
 const follow=localList.find(b=>b.chapter>0&&
  (prior?.city!==g.city||prior.plan.some(k=>k.startsWith('nb_in_story'))||town.days===(b.chapter===1?3:7)||town.days%3===1));
 const special=localList.find(b=>b.special);
 const alternative=localList.find(b=>b.tag.startsWith('sky')&&!recent.has(b.key));
 const repeat=firstLocal&&recent.has(firstLocal.key);
 const order=[special,follow,repeat?alternative:firstLocal,nextLocal,firstLocal,...localList].filter(Boolean);
 for(const b of new Set(order)){
  if(ideas.filter(x=>a[x.anchor].nearby).length>=2)break;
  placeOffer(b);
 }
 if(a.myCat&&catSettling(g))offer('让阿柚熟悉新家',6,'myCat','unpack',food,'rest');
 if(g.settle)offer('把新家收拾好',14,'unpack','chat',food,'rest');
 if(a.invite)offer(a.invite.name,viewPic(a.invite.pic)?16:a.invite.pic,'invite',g.busy?'rest':indoors?'sketch':'walk',food,'rest');
 if(g.busy)offer(free===3?'先歇一会儿再读书':'坐下来喝杯茶',38,'rest','read','sketch',food);
 if(indoors&&!g.log.at(-1)?.plan.includes('read'))offer(w.mm>=10?(w.hi<=2?'下雪天读半天书':'听雨读半天书'):w.hi>=33?'热天在家读书':'窗边留半天给自己',38,'read',food,'rest');
 if(a.airRoom)offer('把被褥烘得暖暖的',14,'airRoom','rest',food,'sketch');
 const kitchen=a.marketLesson&&firstFree===0?'marketLesson':a.deliLesson?'deliLesson':a.cookHere?'cookHere':a.cookTogether?'cookTogether':a.sendBowl?'sendBowl':a.longTable?'longTable':null;
 const hobbies=['localHobby','marketRide','postcard','song','shareSoup','slides','photoBook','teach','bike','guitar','light','piano','pc'].filter(k=>a[k]&&a[k].dur<=free&&!(a[k].morning&&firstFree>0)&&!(indoors&&outdoorKeys.includes(k))&&!g.log.at(-1)?.plan.includes(k));
 const hobby=hobbies[(g.day+g.city)%hobbies.length];
 function trail(){
  if(album)offer(step===2?'画完'+townName+'散步图':step===1?'问问街坊，哪条路好走':w.mm>=.1?'撑伞认一认小巷':'去'+townName+'认认路',step===1?16:step===2?38:10,album,indoors?'sketch':step===0?'rest':'walk',food,'chat');
 }
 function cook(){if(kitchen)offer(a[kitchen].name,'dish',kitchen,indoors?'rest':'walk',food,'sketch')}
 function own(){if(hobby)offer(a[hobby].name,({guitar:12,bike:9,marketRide:15,song:12,albumwork:10})[hobby]??38,hobby,food,'chat',atHome)}
 const stroll=localDetails[localStyle(g.city)][0];
 const rotating=[
  own,cook,
  ()=>{if(!indoors&&stroll!=='傍晚的夜市'&&!firstFree)offer('一路逛到'+stroll,15,'walk','sketch',food,'chat')},
  ()=>offer(newFriend?'认识一位新邻居':a[social].name,social==='cat'?13:16,social,indoors?atHome:'walk',food,'rest'),
  ()=>{if(!indoors)offer('沿小路去远一点',10,'hike','chat',food)},
  ()=>offer('把照片按日子排好',10,'albumwork',food,'chat'),
  ()=>{if(food)offer('在家开火省餐费',11,food,atHome,'rest')},
  ()=>{if(a.call)offer('听听老街坊的近况',16,'call','sketch',food,'rest')},
  ()=>offer('给今天留一页手账',38,'sketch',a.myCat?'myCat':'rest',food,'chat'),
  ()=>{if(a.myCat)offer('在窗边陪阿柚',6,'myCat','read',food,'rest')},
  ()=>{if(!indoors&&g.stay>2)offer('坐慢车逛邻镇',10,'bus',food,'rest')},
  ()=>offer('给自己一点空闲',38,'rest','read','sketch')
 ];
 // Rotate the ordinary days as well as the special events. Avoid a fixed
 // list of the same three choices all year, without drawing a new random event.
 if(step===1||step===2||!g.day)trail();
 if(hobby&&g.day%2===1)own();
 if(kitchen&&g.day%3===2)cook();
 const first=(g.day*5+g.city)%rotating.length;
 for(let n=0;n<rotating.length;n++)rotating[(first+n)%rotating.length]();
 trail();
 for(const b of localList)placeOffer(b);
 if(!tight)shift();
 // One earning option remains visible alongside the social and leisure paths.
 const paid=ideas.find(x=>a[x.anchor].pay);
 if(paid&&!tight){ideas.splice(ideas.indexOf(paid),1);ideas.splice(2,0,paid)}
 return ideas;
}

let ideaIndex=0;
function visibleIdeas(a){
 const list=dayIdeas(s,a),taken=undoPlan?.after===s.plan&&undoPlan.idea;
 // After taking a job or invitation it's a commitment. Keep the checked
 // row visible even when that time is now locked in all the other choices.
 if(taken&&!list.some(t=>packPlan(t.plan)===packPlan(s.plan))){
  list.splice(Math.min(list.length,taken.index),0,{...taken,v:evaluate(s,s.plan,a)});
 }
 return list;
}
function takeIdea(n){
 if(s.ended||s.moving===3||activeGroup!=='整天')return;
 const a=actions(s),item=visibleIdeas(a)[n];
 if(!item||!item.v.can||!validPlan({...s,plan:item.plan},a))return;
 if(fixedSlots(s,a).some((k,i)=>k&&item.plan[i]!==k))return;
 commitPlan(item.plan,{...item,index:n});
}
function ideaCards(a,undo){
 const list=visibleIdeas(a);
 if(ideaIndex>=list.length)ideaIndex=0;
 if(!list.length)return tip('今天的时段已留给赶路或约好的事。点上方时段，可以单独调整。')+undo;
 const rows=list.slice(ideaIndex,ideaIndex+3).map(({title,pic,v,plan:p,anchor},n)=>{
  const applied=packPlan(p)===packPlan(s.plan),money=v.net<0?'净赚 '+yuan(-v.net):'花 '+yuan(v.net);
  const small={chat:knowsAunt(local(s))?'聊家常':'打招呼',read:'读书',walk:v.w.mm>=.1?'撑伞散步':'散步',rest:'喝茶',gas:'煮汤面',sketch:'画手账',shift:'零工',job:'长单',unpack:'收拾屋子',induction:'小锅做饭',albumwork:'理照片',myCat:'陪阿柚',hike:'远足',travel:'赶路',prepareCat:'办随行手续',guitar:'弹吉他',bike:'骑车',invite:a.invite?.where==='letter'?'回信':a.invite&&eventHeading(s,a.invite)==='街角偶遇'?'偶遇':'赴约'};
  const short=k=>small[k]||(isPost(k)?'寄信':({marketLesson:'逛早市',deliLesson:'尝菜',cookHere:'试做菜',cookTogether:'借厨房',sendBowl:'送菜',longTable:'聚餐'})[k]||a[k].name);
  const localIdea=a[anchor].nearby;
  const route=p.map((k,h)=>k==='.'?'':localIdea&&k===anchor?(a[k].dur===2?part[h]+'至'+part[h+1]:part[h])+ ' · '+a[k].mark:short(k)+(a[k].dur>1?'两段':'')).filter(Boolean).join(' → ');
  const detail=p.map((k,h)=>part[h]+' '+(k==='.'?'接着':'')+a[p[startOf(p,h)]].name).join('，');
  const memo=(applied?'已排':!v.can?'钱不够':v.carry?'明天会挂心':a[anchor].pay?'收入 '+yuan(a[anchor].pay):localIdea&&a[anchor].cost?'含 '+yuan(a[anchor].cost):'');
  const thumb=pic==='dish'?dishPicture(s.city):a[anchor].pay?
   '<span class="ideaArt workVignette">'+icon('pc',36)+'</span>':im(pic,'','ideaArt',s.room);
  return button(thumb+'<span class="ideaCopy"><b>'+clean(title)+(memo?'<i>'+memo+'</i>':'')+'</b><small>'+clean(route)+'</small></span>'+
   '<span class="ideaOutcome"><b>'+v.score+' 分'+(v.win?' ✓':'')+'</b><small>'+money+'</small></span>',
   'idea:'+(ideaIndex+n),'idea'+(applied?' present':'')+(localIdea?' localIdea':''),'aria-pressed="'+applied+'" title="'+clean(detail+(localIdea?'。'+a[anchor].desc:''))+'" aria-label="'+clean([title,detail,v.score+' 分',money,memo].join('，'))+'" '+(!v.can?'disabled':''));
 }).join('');
 return '<div class="ideaRows">'+rows+'</div><div class="quickHelp"><span>点一行排整天，点时段微调。</span>'+undo+
  (list.length>3?button('换一批 '+arrow,'nextIdeas','allChoices'):'')+'</div>';
}
function currentStatus(v){
 if(v.carry)return '明天可能还惦记工作';
 if(v.tired)return '连日'+v.streak+' · 留点空白缓一缓';
 if(v.impaired)return '工作挂心 · 先歇歇';
 if(s.busy)return '还惦记着昨天的工作';
 if(s.settle)return '安顿中 · '+s.settle+' 箱待收拾';
 return s.stay?'在这里的第 '+(s.stay+1)+' 天':'今天刚到';
}

'use strict';
const positive=n=>n>0?'+'+n:String(n);
function skyStrip(w,link=true){
 const entries=[['降水',w.mm+' mm'],['湿度',w.rh+'%'],['光照',w.sun.toFixed(1)+' kWh/㎡'],['风速',w.wind.toFixed(1)+' m/s'],['空气',w.aqi==null?'暂无':'AQI '+w.aqi]];
 const labels=entries.map(([label,val])=>'<span>'+label+' <b>'+val+'</b></span>').join('');
 if(!link)return '<div class="skyStrip">'+labels+'</div>';
 const temp='<span class="outsideTemp">'+icon(skyIcon(w),30)+'<b>'+sky(w)+'</b><span>最低 <strong>'+w.lo+'°</strong></span><span>最高 <strong>'+w.hi+'°C</strong></span><small>天气详情 '+arrow+'</small></span>';
 return button(temp+'<span class="skyStrip">'+labels+'</span>','weather','dailyWeather','aria-label="气温 '+degrees(w)+'，'+sky(w)+'，查看湿度、风速等详情和预报"');
}
function outsideText(w){
 if(w.aqi>100)return '空气有些浑浊，今天在屋里更自在。';
 if(w.wind>=5)return '风把衣角吹得鼓鼓的，出门会费点力。';
 if(w.mm>=10)return '雨下得密，留在家里读书也好。';
 if(w.rh>=80)return '潮气重，看看被褥需不需要烘干。';
 if(w.hi>=32)return '日头有些晒，慢一点，给午后留点空。';
 if(w.sun>=3.5&&w.mm<5)return '光线正好，采光好的房间适合读书画画。';
 return '天光柔和，给自己留一段喜欢的时间。';
}
function skyDetail(w,i,plan=null){
 const [, , ,rd,vd]=ATMOS.rows[i],out=plan?.some(outsideAction),m=weatherMarks(w,out);
 const at=w.aqi==null?(w.station?w.station+'当日缺报':'本地暂无匹配城市'):w.station+' '+String(w.hour).padStart(2,'0')+':00 · AQI '+w.aqi;
 return '<section class="skyDetail">'+section('窗外的体感　'+m.points+' / 30 分')+
  line('气温　'+degrees(w),m.temp+' / 11')+line('降水　'+w.mm+' mm',m.rain+' / 6')+
  line('相对湿度　'+w.rh+'%',m.humidity+' / 3')+
  line('日照能量　'+w.sun.toFixed(1)+' kWh/㎡',m.sun+' / 4')+
  line('风速　'+w.wind.toFixed(1)+' m/s',m.wind+' / 3')+
  line('空气　'+at,m.air==null?'不计':m.air+' / 3')+
  (m.exposure?line('出门遇上风雨或空气浑浊',m.exposure+' 分'):'')+
  tip(outsideText(w)+(m.air==null?' 空气缺报，其他五项等比例折算到 30 分。':''))+
  '<details><summary>天气怎么算，资料离我多远？</summary>'+
  tip('气温适中、少雨、湿度适宜、光线充足、风轻和空气清透都能添分。酷热时强光也会晒。散步、骑车、远足等户外安排遇到风速达到 5 m/s、降水达到 10 mm 或 AQI 超过 100，各少 2 分，每项一天只算一次。')+
  tip('湿度取近地层逐日网格，中心距参考点约 '+rd+' 公里。光照取每天落到地面的太阳能量，风速用 10 米高度的日平均风矢量合成，两项网格中心距参考点约 '+vd+' 公里。天气用原资料日期，附近区县可能共用。')+
  tip('AQI 取当天城市表首个有效时次的快照，24 小时内会有变化。日照能量与日照时长不同。以上均用作区域参考，分数属于游戏设定。')+
  '</details></section>';
}
function dailyReason(r,detail){
 const [,h,l,a,e,t]=r.pts;
 const reset=r.plan.some(localWalk)&&(r.plan.includes('sketch')||r.plan.includes('rest'));
 const w=r.w||weather(r.city,s,r.d),road=r.moving===3;
 const yesterday=r.recent===0?'前两天的状态没有改变今天的分数':r.recent>0?'前两天的轻松延续了一点':'前两天的疲惫还留了一点';
 const rows=[['天气',r.skyPoints,road?'今天一直在路上':outsideText(w)],['住宿',h*8,clean(r.homeNote||'今天住处的舒适度')],
  ['交流',l*9,l===2?'聊到了心里':l?'和人有了来往':r.plan.includes('chat')?'最近常聊家常，今天换个话题吧':'今天独自过'],['活动',a*9,a===2?(reset?'散步配上手账或喝茶，凑成了悠闲的半天':'留了两段给喜欢的事'):a?'做了一件自己的事':'少了点自己的时间'],
  ['装备',e*6,e?'用上了带来的装备':r.plan.some(k=>['guitar','bike','piano','light'].includes(k))?'最近刚用过，今天只算活动':'要实际用上才加分'],['安顿',t*8,r.worried?'阿柚还要适应新家':t?'还有箱子没收好':'已经安顿好'],
  ['近况',r.recent,yesterday]];
 return '<div class="dayVerdict"><b>'+(r.win?'好心情日':'平常的一天')+' · '+r.score+' 分</b>'+
  tip('当天满 '+happyLine+' 分记 1 天，分数每天重新算。'+(r.win?'':road?'全天赶路不计好心情日。':'还差 '+(happyLine-r.score)+' 分。'))+'</div>'+
  (detail?rows.map(([label,value,explain])=>line(label+'<br><small>'+explain+'</small>',positive(value))).join(''):rows.map(([k,v])=>tag(k+' '+positive(v))).join(''))+
  (r.impaired?warn('昨天的工作还挂在心上，今天的长活动或交流少了 9 分。'):'')+
  tip('基础分 '+r.base+'，近况 '+positive(r.recent)+'。昨天最多影响 2 分，前天最多 1 分。各看当时的基础分，达到 63 分有余兴，低于 45 分有些疲惫。')+
  (detail&&!road?'<details><summary>看看天气的 '+r.skyPoints+' 分</summary>'+skyDetail(w,r.city??s.city,r.plan)+'</details>':'');
}

// The schedule lives on the main page. Only the time/category selection is transient.
let activeTime=0,activeGroup='整天',planIdentity='',undoPlan=null;
const planKey=()=>[s.id,s.day,s.city,s.room].join('/');
function initPlanner(){
 if(planIdentity!==planKey()){
  planIdentity=planKey();activeTime=Math.min(s.moving,2);activeGroup='整天';ideaIndex=0;undoPlan=null;
 }
}
const packPlan=p=>p.join('|');
function dailyTabs(a){
 return '<div class="timeChips" role="group" aria-label="选择要改的时段">'+s.plan.map((k,i)=>{
  const b=a[s.plan[startOf(s.plan,i)]],cont=k==='.',on=activeGroup!=='整天'&&activeTime===i;
  return button('<span>'+icon(['dawn','sun','moon'][i],16)+part[i]+(habitToday(s,a)?.h===i?weeklyReminder(a):'')+'</span><strong>'+(cont?'续 · ':'')+b.name+'</strong>','time:'+i,'timeChip'+(on?' active':''),'aria-pressed="'+on+'" '+(b.key==='travel'?'disabled':''));
 }).join('')+'</div>';
}
// Only the last edit of this plan can be undone. Keep the metadata that
// applyPlan removes, without rolling back unrelated purchases or game state.
function commitPlan(next,idea=null){
 if(packPlan(next)===packPlan(s.plan))return;
 const restore={};
 if(s.plan.includes('invite')&&!next.includes('invite')){
  for(const key of ['inviteGuitar','keptArrival'])if(Object.hasOwn(s,key))restore[key]=s[key];
 }
 if(s.catBooking?.ready===null&&!next.includes('prepareCat'))restore.catBooking={...s.catBooking};
 undoPlan={before:s.plan.slice(),after:next,restore,idea};
 applyPlan(s,next);save();paintPlanner();
}
function canUndoPlan(){
 if(!undoPlan||undoPlan.after!==s.plan||planIdentity!==planKey()||s.ended)return false;
 const {before,restore}=undoPlan;
 const previous={...s,...restore,plan:before};
 return (!restore.catBooking||!s.catBooking&&validCat(previous))&&validPlan(previous);
}
function undoLastPlan(){
 if(!canUndoPlan())return;
 Object.assign(s,undoPlan.restore);
 applyPlan(s,undoPlan.before);undoPlan=null;save();paintPlanner();
}
function tapAction(key,hour=activeTime){
 if(s.ended||s.moving===3)return;
 const a=actions(s),next=editPlan(s,hour,key,a);
 if(next&&validPlan({...s,plan:next},a))commitPlan(next);
}
function paintPlanner(){
 // Keep the scenery, animation and the current scroll position when choosing activities.
 if(s.ended||!$('planner'))return;
 const a=actions(s),v=evaluate(s,s.plan,a);
 $('planner').innerHTML=planner(a,v);
 hydrate($('planner'));
 $('costNow').innerHTML=dayCharge(v);
 $('dayStatus').innerHTML=dayStatus(v);
 $('dayStory').innerHTML=dayStory(a.invite,v.w);
 if(matchMedia('((max-width:840px) or (orientation:portrait))').matches){
  // Reveal all choices above the sticky night controls, even on short screens.
  const panel=$('planner'),bottom=document.querySelector('.dayFooter .rowbtn').getBoundingClientRect().top;
  if(panel.getBoundingClientRect().bottom>bottom)panel.scrollIntoView({block:'nearest'});
 }
 const choose=$('sleepNow');if(choose)choose.innerHTML=nextAction(v);
}
function dayCharge(v){
 const low=s.money<basics(s,Math.min(yearDays(s)-s.day,7));
 return button((low?'余钱紧张 · ':'')+(v.net<0?'净赚 ':'支出 ')+'<b>'+yuan(Math.abs(v.net))+'</b>','cash','todayCost'+(low?' low':''));
}
function nextAction(v){
 const amount=(v.net<0?'净赚 ':'花 ')+yuan(Math.abs(v.net));
 return icon('moon',22)+(mustLeave(s)?'安排离开':v.can?'过完今天<small class="nightCost"> · '+amount+'</small>':'看看周转办法');
}
function planner(a,v){
 const hour=activeTime,road=s.moving===3;
 const outdoor=v.w.aqi>100||v.w.wind>=5||v.w.mm>=10||v.w.hi>=33;
 const nearby=localChoices(s,a,hour);
 const primary=[nearby[0]?.key,'invite','unpack','airRoom','myCat','chat'];
 const leisure=outdoor?['rest','sketch','read','guitar','light','albumwork']:['walk','marketRide','bike','localHobby','guitar','rest','sketch','read'];
 const common=[...primary,...(hour===2?['gas','induction','clay',...leisure]:[...leisure.slice(0,1),'gas','induction','clay',...leisure.slice(1)]),'shift'];
 const groups=['整天',...(nearby.length?['当地']:[]),'常用','日常','街坊','爱好','工作'];
 if(Object.values(a).some(b=>b.cat==='灶边'))groups.push('灶边');
 if(!groups.includes(activeGroup))activeGroup='常用';
 const keys=activeGroup==='常用'?common.filter(k=>a[k]&&editPlan(s,hour,k,a)).slice(0,6):activeGroup==='当地'?nearby.map(b=>b.key):Object.keys(a).filter(k=>k!=='travel'&&a[k].cat===activeGroup);
 const actionsHTML=keys.map(k=>{
  const b=a[k],p=editPlan(s,hour,k,a),q=p?evaluate(s,p,a):null;
  const on=s.plan[hour]===k,delta=q?beforeMoney(v,q):'';
  const title=b.name+' · '+b.desc;
  const diff=q?q.score-v.score:0;
  const first=on?'已排':b.nearby&&b.dur===1?b.mark:b.dur===2?'两段':outsideAction(k)&&weatherMarks(v.w,true).exposure?'风雨或空气':k==='unpack'?'早安顿':k==='airRoom'?'去潮':k==='rest'?'歇一歇':k==='chat'?(b.rel?'交往':'聊过了'):k==='sketch'?'手绘':k==='myCat'?'陪伴':'';
  const change=diff!==0?' ('+positive(diff)+')':'';
  const desc=q?(first&&(!delta||b.nearby)?first+' · ':'')+q.score+' 分'+(delta||change||(q.win?' ✓':'')):slotReason(b);
  return button(icon(b.icon,22)+'<span><b>'+b.name+'</b><small>'+desc+'</small></span>','do:'+k,'quickAction'+(on?' present':''),'title="'+clean(title)+'" aria-pressed="'+on+'" '+(!p?'disabled':''));
 }).join('');
 const tabs=groups.map(k=>button(k,'group:'+k,k===activeGroup?'selected':'','aria-pressed="'+(activeGroup===k)+'"')).join('');
 const extras=activeGroup==='街坊'&&mailFriends(s).length?chip('寄信','mailbox'):activeGroup==='爱好'?chip('看装备','bag'):'';
 const detail=activeGroup==='当地'?streetHint(s):activeGroup==='工作'?'长单或连续接活会影响明天。':activeGroup==='灶边'?'一天做一件，睡前算完成。':'换好后的全天分数和余钱变化。';
 const status='<span class="spirit">'+(v.win?'好心情日 ✓':road?'全天在路上':'还差 '+(happyLine-v.score)+' 分')+'</span>';
 const card=button('<span>'+icon('heart',20)+' 预计 <b>'+v.score+' 分</b></span>'+status+'<small>当天满 '+happyLine+' 分记 1 天 '+arrow+'</small>','mood','dailyMood'+(v.win?' happy':''),'aria-live="polite"');
 const undo=canUndoPlan()?button('撤销','undoPlan','undo'):'';
 const head=dailyTabs(a)+card;
 if(!road&&activeGroup==='整天')return head+'<div class="actionGroups">'+tabs+'</div>'+ideaCards(a,undo);
 return head+(road?tip('路上没有可以安排的时段。到家后再慢慢收拾。'):
  '<div class="actionGroups">'+tabs+'</div>'+
  '<div class="quickGrid">'+(actionsHTML||tip('手头还没有合适的安排。'))+'</div>'+
  '<div class="quickHelp"><span>'+detail+'</span>'+extras+undo+
  button('详看'+part[hour]+arrow,'slot:'+hour+':'+(activeGroup==='常用'||activeGroup==='灶边'?'日常':activeGroup),'allChoices')+'</div>');
}
function beforeMoney(before,after){
 const diff=before.net-after.net;
 return !after.can?' · 钱不够':diff?' · '+(diff>0?'+':'−')+yuan(Math.abs(diff)):'';
}
function dayStory(e,w){
 const fresh=!local(s).days;
 const headingNote=s.moving===3?'路上小记':e?eventHeading(s,e):fresh?'初来乍到':'窗边小记';
 const settling=s.withCat?'先给阿柚找个安静的角落，把它熟悉的小毯子铺好。':w.mm>=1?'门口放好湿伞，烧一壶热水。等雨小一点，再去认认附近的路。':'钥匙还攥在手里。先把箱子放下，开窗透透气，晚点再去附近转转。';
 const foodTip=!fresh&&recipeReady(s)&&s.day%6===2;
 const note=s.moving===3?'今天一路都在车上。先把行李放好，明天再和街坊打招呼。':e?e.desc:fresh?settling:foodTip?'附近有人做了'+dishes[dishAt(s.city)][0]+'。'+(kitchenStep(local(s))?'翻翻手写的方子，今天要不要接着做？':'要不要把这道菜学回家？'):windowNote(s,w);
 const noteLink=e&&s.moving<3?'invite':foodTip?'cookbook':leftNights(s)&&[1,3].includes(leftNights(s))?'lease':'weather';
 const intro=s.day===0?'点「当地」逛逛，也能选一行排好整天。':s.day===s.dailyFrom?'从今天起，每天单独计分。过去的成绩已保留。':note;
 return button('<strong>'+(s.day===0?'初来乍到':headingNote)+'</strong><span>'+clean(intro)+'</span>',s.day===0?'learn':noteLink,'storyLine');
}
function dayStatus(v){
 const petNotice=s.withCat&&(s.catBooking||catSettling(s))?catStatus():'',notice=petNotice||travelNote();
 const status=notice?clean(notice):'<span id="livingNow">'+currentStatus(v)+'</span>';
 return button('<i class="statusDot"></i>'+status+arrow,petNotice?'myCat':notice?'docs':'mood','status');
}
function daySheet(a,v){
 initPlanner();
 const last=s.log.at(-1),mail=letterAt(s.day-1),due=mustLeave(s);
 const yest=last?button('昨天 '+(happyDay(last)?'好心情':'平常')+' · '+last.score+(last.base==null?' 点':' 分')+arrow,'entry:'+last.d,'lastDay'):'';
 const reminders=(mail>=0?button('收到回信','photo:'+mail,'newLetter'):'')+(issuedNow(s).length?button('证件已办好','docs','newLetter'):'');
 const reminder=(s.reviewPlan?warn('原邀约时间冲突，已将相关时段留白。'):'')+
  '<div class="windowNote" id="dayStory">'+dayStory(a.invite,v.w)+'</div>';
 return '<section class="daySheet">'+
  '<div class="dateLine"><h1>'+stamp(s.day)+'</h1><span>第 '+(s.day+1)+' / '+yearDays(s)+' 天</span>'+yest+button('新手教程','learn','learnLink')+'</div>'+
  bar(s.day,yearDays(s))+skyStrip(today(s))+reminder+
  '<div class="planTitle"><h2>今天怎么过</h2>'+recipeLink()+button('日常偏好 '+icon('down',14),'style','plain')+'</div>'+
  '<div id="planner">'+planner(a,v)+'</div>'+
  '<div class="statusLine"><span id="dayStatus">'+dayStatus(v)+'</span>'+(reminders||button(trailLabel(),'trail:'+s.city,'trailLink'))+'</div>'+
  '<div class="dayFooter"><div class="rentLine">'+button(icon('house',17)+leaseLabel(s)+arrow,'lease','leaseLink'+(expires(s)?' due':''))+'<div id="costNow">'+dayCharge(v)+'</div></div>'+
  '<div class="rowbtn">'+button(nextAction(v),due?'docs':'sleep','primary','id="sleepNow"')+button(icon('next',21)+'快进','fast','skip',due?'disabled':'')+'</div></div></section>';
}


// A disposable practice day. No assignment to s, no saves, and no leaderboard calls.
let lesson;
function teach(step=0,key=''){
 if(step===0||!lesson){
  lesson=newLife(Y.indexOf(2024),3107);
  lesson.start=calendars[lesson.year].findIndex(date=>date.getUTCMonth()===3&&date.getUTCDate()===9);
  lesson.city=findCity('大理市');lesson.plan=suggest(lesson);step=0;
 }
 const g=lesson,i=g.city;
 const lead='<div class="practice"><b>试住大理 · '+(step+1)+' / 3</b><span>独立练习，不写入存档</span></div>';
 const leave=button('结束练习','close','outline');
 if(step===0){
  const monthly=rateFor(i,1,2)*30,week=rateFor(i,1,1)*7;
  modal('新手教程 · 选住处',lead+section('手里有 48,000 元，先试住一周')+
   tip('已经另留 2,000 元回家。长租均价低，但提前搬走通常拿不回剩下的租金。试着挑一个租期。')+
   choice('house','独厨一居室 · 周租','7 晚，预付后每天只算吃饭和活动。','lesson:1:1',yuan(week))+
   choice('house','独厨一居室 · 月租','30 晚，住满更划算。','lesson:1:2',yuan(monthly))+leave);
  return;
 }
 if(step===1){
  move(g,i,1,+key);
  const prepaid=48000-g.money;
  applyPlan(g,['unpack','sketch','gas']);sleep(g);
  applyPlan(g,['walk','rest','gas']);
  const w=today(g),a=actions(g);
  const sample=(k,why)=>{const v=evaluate(g,editPlan(g,1,k,a),a);return choice(a[k].icon,a[k].name,why+' · 全日预计 '+v.score+' 分','lesson:2:'+k,v.net<0?'赚 '+yuan(-v.net):'花 '+yuan(v.net))};
  modal('新手教程 · 排一天',lead+section('房租预付 '+yuan(prepaid)+'，住一晚后剩 '+yuan(g.money))+
   tip((+key===1?'还可以住 6 晚。':'现在搬走，还剩 29 晚房租没用上。')+' '+degrees(w)+'，降水 '+w.mm+' mm。'+outsideText(w))+
   skyStrip(w,false)+section('第二天，上午散步，晚上做饭，下午呢？')+
   tip('主页「整天」能挑一整天的过法。也可以点时段，再点活动。每天单独算，满 60 分记 1 个好心情日。试选一次，看看结果。')+
   sample('chat','认识附近的人')+sample('shift','挣 60 元，少一段自己的时间')+sample('rest','散步配喝茶也算半天休闲')+leave);
  return;
 }
 applyPlan(g,editPlan(g,1,key));const r=sleep(g);
 modal('新手教程 · 过完今天',lead+section('两天里，有 '+g.wins+' 个好心情日')+
  tip(r.names.join(' · '))+dailyReason(r,false)+line('今晚余钱',yuan(g.money))+
  tip('首日收拾行李得了 '+g.log[0].score+' 分。'+(r.work?'今天接单多赚了 60 元，也少了一段空闲。':'给自己留点时间，小事也能让人开心。')+'到新地方要重新交朋友。可以点「找住处」比较下一站的天气和开销，点相机给今天留张照片。')+
  primary(mode==='title'?'开始一段新旅居':'回到我的旅居',mode==='title'?'new':'close')+(mode==='title'&&slot?button('继续原存档','resume','outline'):'')+cluster(chip('再试一次','learn')));
}

'use strict';
// Only an accepted first address replaces the current local save.
let mode='title',slot=null,profile='旅人';
const beginning=()=>mode==='picking';
function clearSearch(){compareLater=false;compareSpan=90;seasonKitchen=true;seasonSpan=90;otherViews=false;search='';prov='';pref='';sortKey='star';limit=20}
function titleScreen(){
 closePanel();if(mode==='game')save();
 mode='title';s=slot||newLife();s.nickname=slot?.nickname||profile;
 clearSearch();window.scrollTo(0,0);
 const info=slot?(slot.ended?'已归来 · '+slot.wins+' 个好心情日':stamp(slot.day,slot)+'　'+place(slot.city)):'还没有旅居记录';
 const crest='<div class="crest"><i></i>'+icon('leaf',23)+' 窗 边 这 一 年 <i></i></div>';
 const menu='<section class="coverNote"><div class="coverInner">'+crest+
  '<h1>旅居模拟器</h1><p class="tagline">在喜欢的地方，多住几天。</p>'+
  '<div class="coverMenu">'+button(icon('case',30)+'<b>新的旅居</b>'+arrow,'new','startNew')+
  button(icon('book',30)+'<span><b>'+(slot?.ended?'翻看手账':'继续生活')+'</b><small>'+info+'</small></span>'+arrow,'resume','resumeBtn',slot?'':'disabled')+'</div>'+
  '<div class="coverFoot">'+button(icon('leaf',21)+' 新手教程','learn')+button(icon('trophy',22)+' 好心情榜','rank')+button(icon('settings',22)+' 设置','settings')+'</div>'+
  (unreadable?warn('有一份进度暂时读不出来。原记录已保留。')+chip('导出原始记录','recovery'):'')+
  (unsaved?warn('当前浏览器无法保存进度，请记得导出存档。'):'')+'</div></section>';
 $('game').innerHTML='<div class="cover">'+im(scene(s,findCity('思明区'),0),'窗外的渔船归港','coverScene')+menu+'</div>';hydrate($('game'));
}
function resume(){
 if(!slot)return;
 closePanel();mode='game';s=slot;clearSearch();window.scrollTo(0,0);home();
 if(s.ended)endPage();
}
const stops=[
 ['景洪市','江边的慢早晨','天还没亮，早点摊已经升起了热气。买一碗热汤，等江面慢慢亮起来。'],
 ['思明区','听船回港','小巷尽头能听见汽笛。傍晚拎着菜往回走，风里还带着一点海盐的味道。'],
 ['五华区','绕翠湖走一圈'],
 ['海拉尔区','北方的灯火']
];
function backdropText(i){
 const art=localArt(i,Math.min(s.day,lastDay(s)));
 if(art)return art.intro;
 const c=C[i],chosen=stops.find(p=>p[0]===c[2]),w=weather(i,s,Math.min(s.day,lastDay(s)));
 return chosen?.[2]||(w.mm>=1?'雨点敲着窗沿。今天可以先认认楼下的铺子，等雨停了再出门。':w.hi<6?'小街的风有点冷。若在这里过冬，你想有间什么样的厨房？':coastal(c)?'想在海边住多久呢？把车靠在巷口，下次再来就能认出回家的路。':'刚到'+shortName(c[2])+'，手里的钥匙还很陌生。从菜场走回住处，慢慢就记得路了。');
}
let drawYear;
function randomDeparture(){
 const d=calendars[Y.indexOf(2024)][Math.floor(Math.random()*366)];
 chooseDeparture(d.getUTCMonth()+1,d.getUTCDate());
}
function chooseDeparture(m,d){
 const count=new Date(Date.UTC(2024,m,0)).getUTCDate();
 Object.assign(s,departure(m,Math.min(count,d),drawYear));
 showDeparture();
}
function dateFields(){
 const day=firstDate(s),m=day.getUTCMonth()+1,d=day.getUTCDate();
 const opts=(n,v,label)=>Array.from({length:n},(_,j)=>'<option value="'+(j+1)+'" '+(j+1===v?'selected':'')+'>'+(j+1)+label+'</option>').join('');
 return '<div class="departDate"><b>出发日</b><select id="departM" aria-label="出发月份">'+opts(12,m,' 月')+'</select><select id="departD" aria-label="出发日期">'+opts(new Date(Date.UTC(2024,m,0)).getUTCDate(),d,' 日')+'</select>'+button('随机一天','randomDay','plain')+'</div>';
}
function picking(){
 closePanel();mode='picking';clearSearch();
 s=newLife();s.city=-1;s.room=-1;s.plan=[];s.nickname=profile;
 drawYear=Math.random();randomDeparture();window.scrollTo(0,0);
}
function showDeparture(){
 const letter='<section class="leaving"><div class="letterNote"><div class="letterTop">'+icon('mail',29)+' 写给一年后的我</div>'+
  '<p>退掉长租房的那天，我把行李收进一只箱子。还剩下一年的空白日历，想去几个喜欢的地方，认真住一住。</p>'+
  '<p>带上五万元，留两千元回家。追着好天气走，也为一顿热饭、一个新朋友，多留几天。</p>'+
  '<p>一年后，看看这 '+yearDays(s)+' 天里，有多少天是带着好心情入睡的。</p><div class="signoff">'+stamp(0)+'，出发。</div></div></section>';
 const picks=stops.map(([name,label])=>{
  const i=findCity(name);if(i<0)return '';
  const w=weather(i,s,0),caption=name==='海拉尔区'&&!snowMonths(0)?'草原的风':label;
  return button('<div class="picCrop">'+im(scene(s,i),caption)+'<span>'+caption+'</span></div><div class="startInfo"><b>'+place(i)+'</b><div>'+icon(skyIcon(w),20)+' '+degrees(w)+'</div><small>短租 '+yuan(rent(i,cheapestRoom(s)))+' / 晚起</small></div>','city:'+i,'placeCard');
 }).join('');
 $('game').innerHTML='<div class="departure">'+im(scene(s,findCity('五华区'),0),'翠湖的柳荫','coverScene')+
  '<div class="startGrid">'+letter+'<section class="startPlaces"><div class="hrow"><span class="overline">新的旅居　·　住满一年</span>'+button('‹ 返回首页','title','plain')+'</div>'+
  '<h1>第一站，想住哪儿？</h1>'+dateFields()+'<p>住到 <strong>'+dated(s,lastDay(s))+'</strong>，共 '+yearDays(s)+' 天。第一站免路费。</p>'+companionSwitch()+
  '<div class="pickGrid">'+picks+'</div>'+primary(icon('map',25)+' 在 '+C.length.toLocaleString('zh-CN')+' 个地点里找找 '+arrow,'map')+
  (slot?'<small>确认入住前，原来的进度会一直保留。</small>':'')+'</section></div></div>';
 const selectDay=e=>{const id=e.target.id;chooseDeparture(+$('departM').value,+$('departD').value);$(id).focus({preventScroll:true})};
 $('departM').onchange=selectDay;$('departD').onchange=selectDay;
 hydrate($('game'));
}
function commitRoom(i,r,k,replace=false,via){
 const first=beginning(),same=!first&&i===s.city&&r===s.room;
 if(!offer(s,i,r,k,via).ok)return;
 if(first&&unreadable&&!replace){
  modal('要另开一本手账吗？',warn('旧进度无法读取。入住前可导出原始记录。确认后会在本机备份旧记录，再保存新进度。')+
   button('导出原始记录','recovery','outline')+primary('备份旧记录并入住','accept:'+i+':'+r+':'+k));
  return;
 }
 if(first&&slot&&!replace){
  const desc=slot.ended?slot.wins+' 个好心情日':stamp(slot.day,slot)+' · '+place(slot.city);
  modal('把新钥匙收好吗？',section(place(i)+' · '+terms[k].name)+tip('之前的手账停在「'+desc+'」。确认入住后，新旅居将替换旧进度和相册，历史成绩会保留。')+
   cluster(chip('先导出旧存档','export')+chip('再看看','room:'+i+':'+r+':'+k))+primary('替换进度，入住新家','accept:'+i+':'+r+':'+k));
  return;
 }
 if(!move(s,i,r,k,via))return;
 mode='game';closePanel();clearSearch();refresh();window.scrollTo(0,0);
 if(!first)toast(same?'原房续住，行程和街坊都没变。':'到了'+C[i][2]+'，行程已重新排好。');
}

'use strict';
function leaseLabel(s){
 if(expires(s))return '租约到期了 · 续租或按晚住';
 if(!leftNights(s))return '短租 · '+yuan(rent(s.city,s.room))+'/晚 · 换租期';
 return terms[s.lease.term].name+' · 还剩 '+leftNights(s)+' 晚 · '+endDate(s.lease.end)+' 退房';
}
function refundInfo(s,q=surrender(s)){
 if(!q.unused)return '';
 const label=q.refund?'房东同意退回':q.unused<=earlyExit.floor?'可退金额':'房东不接受退款';
 return '<div class="refund">'+line('原房未住 '+(q.unusedNights??leftNights(s))+' 晚的租金',yuan(q.unused))+
  line(label,(q.refund?'+':'')+yuan(q.refund))+
  '<p>退租损失 '+yuan(q.loss)+'，已含在预付房租里。</p></div>';
}
function rentHistory(s){
 return (s.rentLog||[]).slice().reverse().map(v=>{
  const date=stamp(v.day)+' · ';
  const paid=v.paid?line(date+place(v.city)+' · '+terms[v.term].name,'预付 '+yuan(v.paid)):'';
  const exit=v.loss||v.refund?line(date+(v.from==null?'旧房':place(v.from))+' · 退租',
   (v.refund?'退回 '+yuan(v.refund):'未退款')+'<br><small>损失 '+yuan(v.loss)+'</small>'):'';
  return exit+paid;
 }).join('');
}
function leasePage(){
 if(mustLeave(s))return documents();
 const n=leftNights(s),l=s.lease;
 const history=rentHistory(s);
 const note=n?line('本期',stamp(l.start)+' 至 '+endDate(l.end)+' 退房')+line('每晚折合',yuan(l.rate))+line('本期已预付',yuan((l.end-l.start)*l.rate))+tip('今晚不用再付房租。到期后可续租、换地方或按短租继续住。')+
 section('如果今天搬走')+refundInfo(s)+tip('搬家车费和行李费另算。'):
 tip((expires(s)?'原租约今天退房。':'')+'按晚住，睡前结算，随时能走。也可以从今晚起，在原房签一份长约。');
 modal('我的住处',paperReminder()+section(place(s.city)+' · '+roomAt(s.city,s.room).name)+roomPreview(s.city,s.room)+line('当前租期',n?terms[l.term].name+' · 还剩 '+n+' 晚':'短租 · '+yuan(rent(s.city,s.room))+'/晚')+note+
  roomFacts(s.city,s.room)+costCard(s.city)+(s.moving?tip('已经在路上，明天可以再换住处。'):'')+
  (!n?primary('看看原房的租期和价格','room:'+s.city+':'+s.room,!!s.moving):'')+
  cluster(compareLink()+chip('去找新住处','map')+chip('看生活账本','cash'))+
  (history?'<details><summary>预付与退租记录</summary>'+history+'</details>':''));
}
function roomPage(i,r,k=0,adjust=false,via){
 let q=offer(s,i,r,k,via);
 const remain=Math.max(0,yearDays(s)-q.arrive),shortened=k>0&&nights(s,k)>remain;
 if(shortened){k=0;q=offer(s,i,r,k,via)}
 const suffix=q.route&&q.route!==q.options[0]?':'+q.mode:'',t=terms[k],key=i+':'+r+':';
 if(!q.limit||!canHost(s,r))return cityPage(i);
 if(q.locked&&!s.ended){leasePage();return}
 const rows=terms.map((v,j)=>{
  const n=rateFor(i,r,j),days=nights(s,j),over=days>q.limit,late=days>remain||over;
  return button('<span class="radioMark"></span><span><b>'+v.name+'</b><small>'+(j?days+' 晚':'按晚付')+'</small></span><span class="average">'+yuan(n)+'<small> / 晚</small></span><span class="subtotal">'+yuan(days*n)+'<small>'+(over?'超出停留期':late?'剩余天数不足':j?'共省 '+yuan((q.night-n)*days):'每晚结算')+'</small></span>','option:'+key+j+suffix,'priceOption'+(k===j?' picked':''),'aria-pressed="'+(k===j)+'" '+(late?'disabled':''));
 }).join('');
 const title=q.first?'选好第一份租约':q.stay?'原房续住':'搬家前算一算';
 const horizon=Math.min(q.limit,remain),perDay=q.rate+living(s,i);
 const estimate=horizon*living(s,i)+Math.max(0,horizon-(k?nights(s,k):0))*q.night;
 const gap=estimate+q.reserve-q.after;
 const warning=k?warn(q.prepay<=earlyExit.floor?'这份租约提前退房，剩下的租金不退。':exitTerms):'';
 const side='<div class="rates"><div class="hrow"><b>选租期</b><small>'+(q.wait||q.over?'抵达后还剩 ':'本局还剩 ')+remain+' 晚</small></div>'+rows+
  (shortened?warn('所选路线抵达后住不满原租期，已切回按晚付。'):'')+
  '<p class="note">月、季按固定晚数计算。最迟在 '+endDate(Math.min(yearDays(s),q.arrive+q.limit))+' 退房。</p>'+tripOptions(q,key,k)+catMoveNote(q,key,k)+(q.unused?warning:'')+'</div>';
 let bill='<div class="checkout"><b>'+t.name+' · '+(q.wait?'预计 ':'')+dated(s,q.arrive)+(k?' 入住':' 起')+'</b>'+
  (q.wait?line('等候 '+q.wait+' 晚 · 原住处生活费',yuan(q.waitingCost))+tip('含日用、养猫及未预付的房租。暂不计做饭、活动和接活，出发时按实际余额结算。'):'')+
  (q.over?line(dated(s,q.depart)+' 出发 · 途中 '+q.over+' 晚',yuan(q.transitCost))+tip('确认后直接推进 '+q.over+' 整天，手账逐日记途中吃用'+(s.withCat?'和养猫':'')+'。出发日退旧租，抵达日才起新租。途中不安排工作或活动。'):'')+
  (k?line('退房日',endDate(q.end)):'')+
  (q.first?line('第一站路费','免费'):q.stay?line('原房续住','免搬家费'):movingBill(q.route))+
  (q.kit?line('阿柚 · 用品与清洁',yuan(q.kit)):'')+
  (q.docs?line('通行证与一次签注',yuan(q.docs)):'')+
  (q.limit<Infinity?line('本次最多可住',Math.min(q.limit,remain)+' 晚')+tip('到期要离开，换房不延长停留。预留 '+yuan(q.reserve)+' 供返程和落脚。'):'')+
  refundInfo(s,q)+
  line((q.unused?'新房':'')+(k?'预付 '+nights(s,k)+' 晚':'预付房租'),yuan(q.prepay))+line(q.wait?'预计签约后余钱':'签约后手头还剩',yuan(q.after))+line((q.wait||q.over?'抵达当晚':'今晚')+(s.withCat?'吃住和养猫另留':'吃住另留'),yuan(living(s,i)+(k?0:q.rate)))+
  (perDay>halfDayPay?tip('吃住折合每天 '+yuan(perDay)+'，接一份 '+yuan(halfDayPay)+' 的半天长单还差 '+yuan(perDay-halfDayPay)+'。'):'')+
  (k?tip('住满 '+(Math.floor(q.prepay/q.night)+1)+' 晚，'+t.name+'就比短租省钱。到期不自动续约。')+
      (q.unused?'':warning):
     tip('每晚结算 '+yuan(q.night)+' 房租，可提早退房。日常餐食和生活费另算。'));
 if(!q.first&&!q.stay)bill+=tip('搬家占 '+routeTime(q.route)+'。'+(s.city===i||s.towns[i]?'街坊还在。':'要重新认识街坊。')+'入住要收 '+((s.city===i?2:3)-Number(roomAt(i,r).host===1))+' 箱。');
 if(owns(s,'piano')&&!roomAt(i,r).tags.includes('space'))bill+=tip('这里放不下琴，运输仍需付费。');
 if(!q.affordable)bill+=warn(q.wait?'按目前开销，等候后余钱不够搬家和落脚。可以换个租期，或趁这几天接活。':'请给今晚吃住和必要的返程安排留钱。');
 else if(gap>0)bill+=warn((k?'到期改按晚住，':'')+'余下 '+horizon+' 晚'+(s.withCat?'吃住和养猫':'吃住')+'还差 '+yuan(gap)+'。');
 if(s.moving||s.ended)bill+=tip(s.ended?'本次旅居已经结束。':'今天已经在路上，明早再动身。');
 const net=q.total+q.transitCost+q.prepay+q.docs+q.kit-q.refund;
 const label=(q.stay?(k?'确认续住':'继续按晚住'):q.first?'确认入住':'确认搬家')+(net?' · '+(net<0?'净退 ':q.refund?'净付 ':'付 ')+yuan(Math.abs(net)):'');
 bill+=primary(q.blocked?'没有班次记录':q.wait?'等阿柚准备好再搬':label,'move:'+key+k+suffix,!q.ok)+'</div>';
 if(!remain&&q.over)bill='<div class="checkout">'+warn('抵达时本次旅居已结束，试试更快的交通或更近的住处。')+'</div>';
 else if(!remain&&q.wait)bill='<div class="checkout">'+warn('等阿柚办完手续，本次旅居已结束。可以换个出行方式，或在附近找房。')+'</div>';
 const top='<div class="roomHead">'+chip('‹ 换间房','city:'+i)+'<b>'+place(i)+'<span class="roomTail"> · '+roomAt(i,r).name+'</span></b>'+pinButton(i,r)+'</div>'+tip(roomAt(i,r).area+' ㎡ · '+priceUnit(i,r)+' · '+housingSource(i)+'。'+roomAt(i,r).note)+'<div class="rentalOverview">'+roomPreview(i,r)+roomFacts(i,r)+'</div>';
 const expanded=adjust&&pop.querySelector('.interiorPreview.enlarged');
 const old=pop.scrollTop;
 modal(title,top+'<div class="contract">'+side+bill+'</div>',true);
 if(expanded)toggleRoomView();
 if(adjust){pop.scrollTop=old;pop.querySelector(via?'.way[aria-pressed="true"]':'.picked')?.focus({preventScroll:true})}
}
function rentEntry(r){
 const items=s.rentLog?.filter(x=>x.day===r.d)||[];
 return items.map(x=>(x.paid?line('另付'+terms[x.term].name+'租金',yuan(x.paid)):'')+(x.loss||x.refund?line('旧房退租 · 已付租金损失 '+yuan(x.loss),x.refund?'退回 '+yuan(x.refund):'未退款'):'')).join('')+
  (r.leaseType?tip(terms[r.leaseType].name+'房租已预付，今晚的吃住开支不再扣租金。'):'');
}

'use strict';
const examples={hk:C.findIndex(c=>c[0]==='香港特别行政区'),mo:findCity('澳门'),tw:findCity('台北市')};
const references='<details class="paperRefs"><summary>出行规则从哪儿来</summary>'+tip('角色设定为符合港澳个人游条件的内地居民。按一次旅游签注模拟。受理、取件合计按 10 个游戏日，签注可用期简化为 90 天，每次最多住 7 晚。真实期限、适用地区和所需材料请查官方指南。天气年份只影响气象。')+
 '<p><a href="https://www.nia.gov.cn/n741445/n741604/n1787214/c1817874/content.html" target="_blank" rel="noreferrer">港澳通行证和签注指南</a>　<a href="https://www.nia.gov.cn/n741445/n741604/n1787214/c1791051/content.html" target="_blank" rel="noreferrer">往来台湾通行证和签注指南</a></p></details>';
function paperEntry(d){
 return s.papers.fees.filter(f=>f.day===d).map(f=>line((f.early?'出发前':'当日')+' · '+regions[zone(f.i)]+'证件费',yuan(f.price))).join('');
}
function travelNote(){
 if(s.ended)return '';
 const stay=s.papers.stay;
 if(stay)return regions[stay.zone]+(mustLeave(s)?' · 今天离开，选下一站':' · 还能住 '+nightsHere(s)+' 晚，'+endDate(stay.end)+' 离开');
 const active=Object.entries(s.papers.tickets).filter(([z])=>statusFor(s,z)!=='expired');
 return active.map(([z,t])=>regions[z]+(s.day<t.ready?' · '+(t.ready-s.day)+' 天后取件':' · 签注已备好')).join('　');
}
function paperReminder(){
 const note=travelNote();
 return note?choice('case',note,mustLeave(s)?'别忘了行李，看看下一站。':'打开出行准备，查看日期和行程。','docs'):'';
}
function documentStatus(i){
 const z=zone(i),here=s.papers.stay?.zone===z&&z;
 if(here)return mustLeave(s)?'今天离开':'余 '+nightsHere(s)+' 晚';
 if(browseOnly(i)||z&&s.withCat)return '仅查看';
 if(!z)return '';
 if(preTrip(s,i))return '已备妥';
 return {none:'需签注',waiting:'办理中',ready:'可出发',expired:'待重办'}[statusFor(s,z)];
}
function documentBox(title,state,info){
 return '<section class="document"><div class="hrow"><b>'+title+'</b>'+tag(state)+'</div>'+info+'</section>';
}
function paperwork(i){
 const z=zone(i);
 if(!z)return '';
 if(z==='isles')return documentBox('海岛天气手记','仅供查看',tip('这里展示'+WORLD.era5[C[i][7]]+'附近的海上网格，岛礁各处可能不同。本局没有可供自由租住的房源。'));
 if(z==='tw')return documentBox('赴台个人旅行','仅供查看',tip('本局按从大陆出发的普通个人游设定，暂不开放赴台入住。往来台湾通行证、相应签注及入台许可须按身份和事由分别核实。港澳证件不能通用。')+references);
 if(s.withCat)return documentBox('带猫出行','仅供查看',tip('这局没有模拟跨境携宠手续，带阿柚时暂不开放在这里入住。'));
 const name=regions[z],state=statusFor(s,z),t=s.papers.tickets[z],stay=s.papers.stay;
 let body='';
 if(stay?.zone===z){
  body=tip((stay.legacy?'旧存档保留原租期。':'本次签注入境时已经使用。')+'在'+name+'换房不延长停留。')+
    line('最迟离开',endDate(stay.end))+(mustLeave(s)?primary('去选下一站','docs'):chip('看返程安排','docs'));
 }else if(preTrip(s,i)){
  body=tip('已安排在出发前 10 天办理。确认在'+name+'入住时才扣 ¥75，改去别处不扣钱。最多住 7 晚。');
 }else if(state==='waiting'){
  body=line('预计办好',dated(s,t.ready)+' · 还需 '+(t.ready-s.day)+' 天')+tip('这几天继续在原地生活，或先去其他地方。办好时快进会暂停。')+chip('查看出行准备','docs');
 }else if(state==='ready'){
  body=line('一次签注 · 最迟出发',dated(s,t.until-1))+tip('本次最多住 7 晚。离开后再去，需要新签注。');
 }else{
  const before=beginning(),fee=permitPrice(s),ok=filePossible(s,i);
  body=tip((state==='expired'?'上次签注已过期。':'')+'内地居民个人游 · '+(s.papers.booklet?'通行证无需重复付费。':'港澳通行证 ¥60，')+'赴'+name+'一次签注 ¥15。每次最多住 7 晚。');
  if(!ok)body+=warn(zone(s.city)?'本局需回到内地办理新签注。':s.moving?'今天在路上，明天再申请。':s.day+processing>=yearDays(s)?'距离旅居结束已不足以办好再出发。':'先留够今天吃住和办证的钱。');
  else body+=before?tip('出发前 10 天递交。选定这里入住才扣钱，不占旅居天数。'):
   line('模拟办理 10 天',dated(s,s.day+processing)+' 可出发')+tip('申请时扣款，签注办好后 90 天内可用一次。到期日最晚显示到本局最后一天。');
  body+=primary((before?'出发前办好':'今天申请')+' · '+yuan(fee),'apply:'+i,!ok);
 }
 return documentBox(name+' · 出行准备',documentStatus(i),body)+references;
}
function documents(){
 const stay=s.papers.stay;
 let body=tip(s.withCat?'带猫旅居暂不开放跨境入住。各地天气和价格仍可查看。':'香港和澳门共用一本往来港澳通行证，签注分开办理。各地天气都可以先看。');
 if(stay){
  const to=exitCities[stay.zone],fare=travelReserve(s);
  body=documentBox(regions[stay.zone]+' · 下一站',mustLeave(s)?'今天离开':'还可住 '+nightsHere(s)+' 晚',
   line('最迟离开',endDate(stay.end))+(fare?tip('已为行李、返程车费和一晚吃住预留 '+yuan(fare)+'。可以提前走，也能自己选其他地方。'):'')+
   primary('看看'+C[to][1]+C[to][2]+'的住处','city:'+to)+button('自己选下一站','map','outline'))+body;
 }
 const pending=Object.values(s.papers.tickets).some(t=>t.ready>s.day&&s.papers.fees.some(f=>f.price===75&&f.i===t.i&&f.day+processing===t.ready));
 body+=line('往来港澳通行证',pending?'办理中':s.papers.booklet?'已持有':'尚未办理');
 for(const z of ['hk','mo','tw']){
  const t=s.papers.tickets[z],i=t?.i??examples[z];
  const desc=z==='tw'?'了解证件和本局开放范围':t&&s.day<t.ready?'预计 '+dated(s,t.ready)+' 办好':t&&s.day<t.until?'可用一次，最迟 '+dated(s,t.until-1)+' 出发':C[i][2]+' · 查看出发条件';
  body+=choice('pin',regions[z],desc,'city:'+i,documentStatus(i));
 }
 body+=references+cluster(chip('去找住处','map')+(beginning()?'':chip('看生活账本','cash')));
 modal('港澳台出行准备',body);
}

'use strict';
function go(cmd){
 const [k,x,y,z,via,partId]=cmd.split(':'),i=Number(x),j=Number(y);
 switch(k){
 case 'lookWindow':toggleView();break;
 case 'learn':teach();break;
 case 'lesson':teach(i,y);break;
 case 'trail':trailBook(i);break;
 case 'idea':takeIdea(i);break;
 case 'nextIdeas':ideaIndex+=3;paintPlanner();break;
 case 'time':if(i>=s.moving&&i<3){activeTime=i;if(activeGroup==='整天')activeGroup='常用';paintPlanner()}break;
 case 'group':activeGroup=x;ideaIndex=0;paintPlanner();break;
 case 'do':tapAction(x);break;
 case 'undoPlan':undoLastPlan();break;
 case 'title':titleScreen();break;
 case 'companion':chooseCompanion();break;
 case 'bring':if(beginning()){s.withCat=!!i;s.sampleOnly=i===1;if(s.withCat)delete s.prepared;closePanel();showDeparture()}break;
 case 'myCat':catPage();break;
 case 'catScope':if(s.withCat&&!s.catBooking){s.sampleOnly=!s.sampleOnly;save();catPage()}break;
 case 'catBook':bookCat(i,j,+z,via);break;
 case 'catSlot':if(planCat(s,i,j,+z,via,+partId)){closePanel();refresh();toast('今天留了一段时间办阿柚的随行手续。')}break;
 case 'cancelCat':if(cancelCat(s)){closePanel();refresh();toast('已取消随行安排，未收取费用。')}break;
 case 'catReturn':{const b=s.catBooking;if(b)roomPage(b.to,b.room,s.day+nights(s,b.term)<=yearDays(s)?b.term:0,false,b.mode);break}
 case 'randomDay':if(beginning())randomDeparture();break;
 case 'new':case 'restart':picking();break;
 case 'resume':resume();break;
 case 'docs':documents(i);break;
 case 'apply':if(filePermit(s,i)){if(mode==='game')refresh();cityPage(i);toast(beginning()?'出发前已备妥，确认入住时再扣证件费。':'已递交申请，办好时会提醒你。')}break;
 case 'lease':leasePage();break;
 case 'accept':commitRoom(i,j,+z,true);break;
 case 'close':closePanel();break;
 case 'compare':compareRooms();break;
 case 'pin':pinRoom(i,j,z==null?-1:+z);break;
 case 'unpin':s.pins=(s.pins||[]).filter(p=>p.i!==i||p.r!==j);if(!beginning())save();compareRooms();break;
 case 'timing':compareLater=!!i;compareRooms();break;
 case 'horizon':if([7,30,90,400].includes(i)){compareSpan=i;compareRooms()}break;
 case 'map':limit=20;atlas();break;
 case 'viewRegion':pickViewRegion(x);break;
 case 'sort':if(x!=='art')otherViews=false;sortKey=x;limit=20;filterPlaces();break;
 case 'seasonSpan':if([30,90,400].includes(i)){seasonSpan=i;limit=20;filterPlaces()}break;
 case 'seasonKitchen':seasonKitchen=!seasonKitchen;limit=20;filterPlaces();break;
 case 'more':limit+=20;filterPlaces();break;
 case 'city':cityPage(i);break;
 case 'expandView':toggleRoomView();break;
 case 'room':roomPage(i,j,+z||0);break;
 case 'via':case 'option':roomPage(i,j,+z,true,via);break;
 case 'move':commitRoom(i,j,+z||0,false,via);break;
 case 'people':people();break;
 case 'mailbox':mailbox();break;
 case 'address':addressBook(i);break;
 case 'invite':invitationPage();break;
 case 'weather':weatherPanel();break;
 case 'bag':bag();break;
 case 'gear':equipment(x);break;
 case 'trade':{
  const before=s.plan.join();
  if(trade(s,x,y==='used')){
   closePanel();refresh();
   toast((owns(s,x)?'行囊里多了'+gear[x][0]+'。':'把它交给下一位需要的人了。')+
    (before===s.plan.join()?'':'原先要用它的时段已留白。'));
  }
  break;
 }
 case 'cookbook':recipePage(x===undefined?s.city:i);break;
 case 'meal':pickMeal(x);break;
 case 'slot':schedule(i,y);break;
 case 'choose':closePanel();tapAction(y,i);break;
 case 'cash':cash();break;
 case 'style':routine();break;
 case 'week':beginWeek();break;
 case 'weekRow':editHabit(i);break;
 case 'weekList':showWeek();break;
 case 'weekClear':draftWeek.items[i]=null;showWeek();break;
 case 'weekAccept':takeHabit(i);break;
 case 'weekSave':saveWeek();break;
 case 'weekEmpty':draftWeek.items.fill(null);showWeek();break;
 case 'setstyle':{
  const pending=s.catBooking?.ready===null;
  s.style=x;applyPlan(s,suggest(s));closePanel();refresh();
  toast(pending?'日程已重排，今天的随行手续已取消。':'今天起，按「'+styles[x][0]+'」安排日常。');break;
 }
 case 'mood':mood();break;
 case 'sleep':{
  if(mustLeave(s)){documents();break}
  const r=sleep(s);if(!r){cash();break}
  if(s.ended)finish();refresh();window.scrollTo(0,0);
  if(s.ended)endPage();
  else if(mustLeave(s))documents();
  else if(expires(s))toast('租约到期。可在主页续租、换房，或继续按晚住。');
  else if(letterAt(s.day-1)>=0)toast('收到回信了。点「收到回信」看看。');
  else if(s.catBooking?.ready===s.day)toast('今天带阿柚出发，记得确认行程。');
  else if(issuedNow(s).length)toast('证件已经办好。');
  else if(r.hit||r.supperLine||r.work||r.post)toast(r.line);
  break;
 }
 case 'fast':quick();break;
 case 'days':$('days').value=i;break;
 case 'begin':runFast();break;
 case 'stop':closePanel();break;
 case 'journal':journal();break;
 case 'month':journal(i);break;
 case 'entry':entry(i);break;
 case 'route':route();break;
 case 'visit':visitPage(i);break;
 case 'printYear':printYear();break;
 case 'snap':{
  const pic=scene(s);addPhoto(s,pic,stamp(s.day)+'，'+sky(today(s))+'。从这扇窗看出去，正好是我喜欢的样子。');save();
  photo(s.photos.findIndex(p=>p.city===s.city&&p.d===s.day&&p.pic===pic&&p.room===s.room));break;
 }
 case 'album':album();break;
 case 'photo':photo(i);break;
 case 'print':postcard(i);break;
 case 'rank':leaderboard(x);break;
 case 'end':endPage();break;
 case 'settings':settings();break;
 case 'sound':sound=!sound;save();settings();break;
 case 'name':profile=$('name').value.trim().slice(0,12)||'旅人';if(mode==='game')s.nickname=profile;closePanel();if(mode==='game')refresh();else save();toast('记下了「'+profile+'」。');break;
 case 'recovery':{
  const raw=unreadable||localStorage.getItem(storeKey+'.recovery');
  if(raw)download(new Blob([raw],{type:'application/json'}),'旅居原始记录.json');
  break;
 }
 case 'export':exportGame();break;
 case 'import':$('file').click();break;
 case 'restore':if(staged){mode='game';s=staged;profile=s.nickname;clearSearch();staged=null;for(const rec of stagedBook)if(!book.some(r=>r.id===rec.id))book.push(rec);stagedBook=[];if(s.ended)finish();closePanel();refresh();toast('已回到'+C[s.city][2]+'。')}break;
 case 'retire':modal('提前回家吗？',tip('这次住了 '+s.day+' 晚，已经有 '+s.wins+' 个好心情日。提前回家会结束这次旅居，保留手账，不计入全年榜。')+refundInfo(s)+primary('留下来再住一晚','close')+button('收拾行囊，回家','return','outline'));break;
 case 'return':cancelCat(s);clearLease(s);finish();refresh();endPage();break;
 case 'reset':if(mode==='game')save();picking();break;
 }
}
function dismiss(){
 if(autoTimer){clearInterval(autoTimer);autoTimer=null;refresh()}
 if(pop.open)closePanel();
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-go]');
 if(b&&!b.disabled){
  if(autoTimer&&['stop','close'].includes(b.dataset.go)){dismiss();return}
  go(b.dataset.go);chime();return;
 }
 if(e.target===pop){const r=pop.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss()}
});
pop.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
// Discrete choices already save immediately. Only fast-forward can have pending nights.
window.addEventListener('pagehide',()=>{if(mode==='game'&&autoTimer)save()});
// A new game only needs a handful of the embedded paintings.
function artURL(key){
 const source=ART[key];
 if(!source.startsWith('data:'))return source;
 const raw=atob(source.slice(source.indexOf(',')+1)),bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 ART[key]=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}));
 return ART[key];
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='game'&&autoTimer)dismiss()});
load();titleScreen();
