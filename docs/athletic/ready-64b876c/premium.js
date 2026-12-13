(()=>{'use strict';
const $=s=>document.querySelector(s),e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const I=(n,size=22)=>'<svg class="i" style="width:'+size+'px;height:'+size+'px" aria-hidden="true" viewBox="0 0 24 24">'+(iconShapes[n]||iconShapes.activity)+'</svg>';
const b=(txt,id,cls='btn',ic='',pressed)=>RitmUI.button(txt,id,cls,ic,e,I,pressed);
const ib=(ic,id,l)=>'<button type="button" class="iconbtn" data-a="'+e(id)+'" aria-label="'+e(l)+'">'+I(ic)+'</button>';
const photo=RitmMedia.image;
const nutrientFactor=RitmFood.factor;
const pic=(key,cap,title,meta,id)=>panelButton(id,'art-detail',RitmMedia.frame(RitmArt.assets[key]?.usage||'workoutCover',key)+'<span class="media-copy"><small>'+e(cap)+'</small><strong>'+e(title)+'</strong><span>'+e(meta)+'</span></span>');
const label=x=>'<span class="cap">'+e(x)+'</span>',muted=x=>'<p class="muted">'+e(x)+'</p>',num=n=>new Intl.NumberFormat('ru-RU').format(n),pct=(a,b)=>Math.min(100,Math.round(100*a/Math.max(1,b)));
const field=(id,title,v='',type='text',more='')=>'<label>'+e(title)+'<input id="'+id+'" type="'+type+'" value="'+e(v)+'" '+more+'></label>';
const wave='<svg class="wave" viewBox="0 0 140 100" aria-hidden="true">'+Array.from({length:7},(_,i)=>'<path d="M-10 '+(40+i*2)+' Q20 48 34 45 T52 38L63 '+(9+i*2)+'L78 '+(83-i*3)+'L93 '+(34+i)+'Q105 46 140 40"/>').join('')+'</svg>';
const ring=n=>'<svg class="ring" viewBox="0 0 80 80" role="img" aria-label="Выполнено '+n+' процентов плана"><circle cx="40" cy="40" r="33" stroke="#31362e"/><circle class="bar" cx="40" cy="40" r="33" stroke="#d5fc53" pathLength="100" stroke-dasharray="'+n+' 100" transform="rotate(-90 40 40)"/><path d="M19 42h12l6-12 8 23 6-13h11" fill="none" stroke="#d5fc53" stroke-width="2.5" stroke-linejoin="round"/></svg>';
let trainingPlace='Для тебя',trainingDuration=0,historyKind='all';
let formMode='quick';
const quickQuestions=[DnaSteps[0],DnaSteps.find(q=>q[0]==='minutes'),DnaSteps.find(q=>q[0]==='place')];
const questions=()=>formMode==='full'?DnaSteps:quickQuestions;
const goalLabels={'Регулярность тренировок':'Заниматься дома','Стать сильнее':'Вернуться к силовым','Питание в будни':'Готовить для себя','Больше движения':'Чаще гулять'};
const labels={move:'Тренировка',food:'Питание',walk:'Прогулка'},navs=[['today','Сегодня','house'],['train','Тренировки','dumbbell'],['pulse','PULSE','zap'],['food','Питание','utensils'],['store','Программы','book-open']];
if ('ResizeObserver' in window) {
 const nav=document.getElementById('nav');
 new ResizeObserver(()=>document.documentElement.style.setProperty('--ritm-nav-height',nav.offsetHeight+'px')).observe(nav);
}
const demo=!!window.ritmDemo;
let duelReward = '';
let S,view='intro',detail='',stack=[],busy=false,ready=false,draft={},step=0,time=15,mt='Ужин',pantry='',qPantry=false,onlyFav=false,portions=1,foodView='week',arenaMode='duel',gameKind='move',activeGame='',reply=null,taskKind='move',privateAction=true,confirm='',code='',statusText='',clock=null,sTimer=null,left=600,sets=1,reps=8,trainingKey='',timerBudget=0,pendingWorkout=null,activeSet=false,activeClock=null,calendarSlot='',toastTimer=null,recipeChoice='salad',pendingGuest=new URLSearchParams(location.search).get('invite'),guestInfo=null,lastFocus=null;
const read=k=>{try{return JSON.parse(localStorage.getItem(key(k))||'null')}catch{return null}}, save=(k,v)=>localStorage.setItem(key(k),JSON.stringify(v)),key=k=>(demo?window.ritmDemo.storagePrefix:'ritm-ui-live-')+(S?.profile.id||'init')+'-'+k;
const notice=(msg,tone)=>{statusText=msg;RitmUI.feedback($('#toast'),msg,tone);clearTimeout(toastTimer);toastTimer=setTimeout(()=>{RitmUI.feedback($('#toast'),'');},3500);};
const eventModes=['duel','relay','team','week','together'];
function normalizedEventDraft(mode,value={}) {
 const modeId=eventModes.includes(mode)?mode:'duel';
 return {mode:modeId,kind:['move','food','walk'].includes(value.kind)?value.kind:'move',
   slot:typeof value.slot==='string'?value.slot:'',reward:typeof value.reward==='string'?value.reward.slice(0,80):''};
}
function eventDraft() {return normalizedEventDraft(arenaMode,{kind:gameKind,slot:calendarSlot,reward:duelReward});}
function useEventDraft(mode,value) {
 const next=normalizedEventDraft(mode,value||read('event-draft-'+mode)||{});
 arenaMode=next.mode;gameKind=next.kind;calendarSlot=next.slot;duelReward=next.reward;
}
function captureRouteContext() {
 if(view==='setup')return {event:eventDraft()};
 if(view==='invite')return {invitation:{token:pendingGuest,info:guestInfo,kind:gameKind}};
 return {};
}
function restoreRouteContext(record) {
 if(record.view==='setup')useEventDraft(record.detail||record.context?.event?.mode||'duel',record.context?.event);
 if(record.view==='invite'&&record.context?.invitation){
   const value=record.context.invitation;pendingGuest=value.token;guestInfo=value.info;
   gameKind=['move','food','walk'].includes(value.kind)?value.kind:'move';
 }
}
function rememberEventDraft() {
 const value=eventDraft();save('event-draft-'+value.mode,value);
 if(view==='setup'&&history.state?.ritm)history.replaceState({...history.state,detail:value.mode,context:captureRouteContext()},'');
}
function meetingTimestamp(value) {
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value||''))return null;
 const stamp=Date.parse(value+':00+03:00')/1000;
 return Number.isFinite(stamp)?stamp:null;
}
function meetingTime(at) {
 return new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Moscow',hourCycle:'h23'}).format(new Date(at*1000))+' · МСК (UTC+3)';
}
function eventReady() {
 if(arenaMode==='together'){
   const at=meetingTimestamp(calendarSlot),now=Number(S.server_time)||Date.now()/1000;
   if(!at)return {ok:false,note:'Выбери дату и время встречи. Время указано по Москве (UTC+3).'};
   if(at<=now||at>now+7*86400)return {ok:false,note:'Выбери будущее время в пределах семи дней.'};
   return {ok:true,note:meetingTime(at)+' · твоё действие: '+labels[gameKind]};
 }
 if(arenaMode==='relay'&&!(S.actions||[]).some(a=>a.kind===gameKind))return {ok:false,note:'Сначала выполни и запиши своё дело: '+labels[gameKind].toLowerCase()+'. Затем можно передать приглашение другу.'};
 return {ok:true,note:arenaMode==='relay'?'Твоё дело уже записано. Друг выберет своё действие и ответит в течение 24 часов с создания приглашения.':''};
}
function updateEventPreview() {
 const value=eventReady(),text=document.getElementById('event-preview'),submit=document.getElementById('event-submit');
 if(text)text.textContent=value.note;if(submit)submit.disabled=!value.ok;
}
const panelRestorers=new Map();
const pluralRules=new Intl.PluralRules('ru');
const formOf=(n,one,few,many)=>({one,few,many})[pluralRules.select(n)]||many;
let invokingButton=null, pendingPanelFocus=null, finishAfterWrite=null;
function focusAfterPanel(action){
 const trigger=action && document.querySelector('[data-a="'+CSS.escape(action)+'"]');
 const fallback=['food','journalFood'].includes(view) && document.querySelector('[data-a="jr-meal:"]');
 if(trigger||fallback)(trigger||fallback).focus({preventScroll:true});
 else focusPageStart();
}
function ownPanel(panel,reopen,origin=invokingButton||document.activeElement,descriptor=null){
 const current=history.state||{};
 const id=current.panel||nonce();
 if(!current.panel){
   history.replaceState({...current,y:scrollY},'');
   history.pushState({...current,panel:id,overlay:descriptor,y:scrollY},'');
 }
 if(reopen)panelRestorers.set(id,reopen);
 const action=origin?.closest('[data-a]')?.dataset.a;
 if(action)panel.dataset.trigger=action;
 panel.addEventListener('close',()=>{
   if(panel.dataset.leaving)return;
   if(history.state?.panel===id){
     pendingPanelFocus={action,view,detail};
     history.back();
   }else focusAfterPanel(action);
 },{once:true});
}
function restorePanel(r){
 const remembered=panelRestorers.get(r.panel);
 if(remembered){remembered();return;}
 if(r.overlay?.kind==='food'&&['food','journalFood'].includes(view))journals.restoreEditor(r.overlay);
 else if(r.overlay?.kind==='plan'&&view==='today')showHomePlan();
 else if(r.overlay?.kind==='time')showHomeTime();
 else history.replaceState({...r,panel:null,overlay:null},'');
}
window.ritmOwnPanel=ownPanel;
function closePanels(){
 document.querySelectorAll('dialog[open]').forEach(panel=>{panel.dataset.leaving='route';panel.close();panel.remove();});
}
function focusPageStart() {
 const content = $('#content');
 const heading = content.querySelector('h1') || content.querySelector('h2');
 if (heading) {
   heading.tabIndex = -1;
   heading.dataset.routeFocus = '';
 }
 const target = heading || content.querySelector('button:not(:disabled), a[href], input:not(:disabled)') || content;
 target.focus({preventScroll:true});
}
const route=(name,arg='',push=true)=>{
 const here={ritm:true,view,detail,stack:[...stack],y:scrollY,context:captureRouteContext()},fromPanel=Boolean(history.state?.panel);
 if(view==='setup')rememberEventDraft();
 closePanels();
 if(push){
   if(!fromPanel)history.replaceState(here,'');
   stack.push([view,detail]);
 }
 view=name;detail=arg;
 if(view==='setup'){detail=eventModes.includes(arg)?arg:'duel';useEventDraft(detail);}
 if(view==='food-tools'&&arg)foodView=arg;
 const next={ritm:true,view,detail,stack:[...stack],y:0,context:captureRouteContext()};
 if(push)history[fromPanel?'replaceState':'pushState'](next,'');
 else if(history.state?.ritm)history.replaceState({...history.state,...next},'');
 draw();window.scrollTo(0,0);focusPageStart();
};
const back=()=>{if(history.state?.ritm&&stack.length&&history.state.depth!==0){history.back();return;}const old=stack.pop()||['today',''];route(...old,false);};
window.addEventListener('popstate',ev=>{
 const panel=document.querySelector('dialog[open]'),closed=pendingPanelFocus;
 pendingPanelFocus=null;
 closePanels();const r=ev.state;
 if(!ready||!r?.ritm)return;
 const changed=r.view!==view||r.detail!==detail;
 view=r.view;detail=r.detail;stack=r.stack||[];restoreRouteContext(r);
 if(view==='food-tools'&&detail)foodView=detail;
 draw();if(changed&&!r.panel)focusPageStart();
 requestAnimationFrame(()=>scrollTo(0,r.y||0));
 if(r.panel)restorePanel(r);
 else if(!changed && (panel || closed?.view===view && closed.detail===detail))focusAfterPanel(panel?.dataset.trigger||closed?.action);
});

const opt=(name,val)=>e(name)+'="'+e(val)+'"';
async function api(path,body){
 if(demo)return window.ritmDemo.api(path,body);
 let response;
 const controller=path==='/api/me'?new AbortController():null;
 const timeout=controller?setTimeout(()=>controller.abort(),4500):null;
 try{response=await fetch(path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:(controller?{signal:controller.signal}:{}));}
 catch{const err=Error('Нет связи с RITM. Проверь подключение и попробуй ещё раз.');err.networkDown=true;throw err;}finally{clearTimeout(timeout);}
 const result=await response.json().catch(()=>null);
 if(!response.ok||!result)throw Error(result?.error||'Сервис временно недоступен. Попробуй ещё раз.');
 return result;
}
const nonce=()=>Array.from(crypto.getRandomValues(new Uint32Array(3))).join('-');
let offlineJournal=false;
function rememberWorkout(){
 const workout=S.workouts?.find(w=>w.status==='active');
 if(workout)localStorage.setItem((window.ritmDemo?.reviewProfile?'ritmready64-ritm-review-active':'ritmready64-ritm-pilot-active'),JSON.stringify({profile:{id:S.profile.id},workouts:[workout]}));
 else localStorage.removeItem((window.ritmDemo?.reviewProfile?'ritmready64-ritm-review-active':'ritmready64-ritm-pilot-active'));
}
async function write(verb,fields={}){S=await api('/api/action',{verb,nonce:nonce(),...fields});rememberWorkout();return S.result||{};}
const shown=new Map();
function expose(k){
 if(!shown.has(k)){
   const recording=api('/api/action',{verb:'exposure',nonce:nonce(),step:k,channel:new URLSearchParams(location.search).get('channel')||'direct'})
     .then(()=>true,()=>{shown.delete(k);return false;});
   shown.set(k,recording);
 }
 return shown.get(k);
}
function weekly(anchor=S.day){const today=Date.parse(anchor+'T00:00:00Z'),offset=(new Date(today).getUTCDay()+6)%7;const days=Array.from({length:7},(_,i)=>new Date(today+(i-offset)*86400000).toISOString().slice(0,10));const counts=days.map(d=>(S.history||[]).filter(a=>a.day===d).length);const target=S.season?.plan.days||Number(read('days'))||5;return {days,counts,target,total:counts.filter(Boolean).length,percent:pct(counts.filter(Boolean).length,target)};}
const incoming=()=>S.pulse.filter(x=>x.person!==S.profile.id&&x.source&&!x.answered).sort((a,b)=>b.at-a.at)[0];
const allows=m=>{const p=S.dna||{},limit=p.limit||'';if(limit==='Указать свои'||limit.startsWith('Свои:'))return false;if(p.food==='Растительную'&&!m.plant||p.food==='Без мяса'&&!m.veg)return false;return !m.all.includes(limit)};
const dishes=()=>Meals.filter(allows),recipe=id=>Meals.find(m=>m.id===id),work=id=>Workouts.find(x=>x.id===id)||Workouts[0];
const logo='<span class="wordmark">ritm.</span>';
function activeTab(){
 if(['service','store','experts','expert','plus','product','solo','league-support','next-season'].includes(view))return 'store';
 if(['meal','food','journalFood','food-tools'].includes(view))return 'food';
 if(['work','tech','train','journalTrain','training-settings','training-library','workout-log','activity-history','session-history'].includes(view))return 'train';
 if(['pulse','arena','game','setup','share','invite','choice','choice-compose'].includes(view)||view==='action'&&reply)return 'pulse';
 return ['today','week','journalStats'].includes(view)?'today':'';
}
function head(title,cap=''){return (cap?label(cap):'')+'<h1>'+e(title)+'</h1>';}
const row = options => RitmVisual.photoRow(photo,I,e,options);
const hero = ({art,kicker,title,note,action}) => {
 const role=RitmArt.assets[art]?.usage||'workoutCover';
 return '<button class="art-detail" data-composition="'+role+'" data-a="'+e(action)+'">'+RitmMedia.frame(role,art)+'<span class="media-copy"><small>'+e(kicker)+'</small><strong>'+e(title)+'</strong><span>'+e(note)+'</span></span></button>';
};
const face = member => RitmVisual.figure(member,demo,e);
const programs = createProgramViews({programCard,expertCard,featuredProgram,orders,paidOrder,state:()=>S, photo,I,b,e,label,head,num});
const choice = window.RitmChoice({state:()=>S, write, route, draw, notice, e, b, I, face, label, demo, heartbeat, read, save});
const rewardLine = reward => reward ? '<span class="duel-reward">'+I('hand-heart',19)+'<span><small>Ваша награда</small><b>'+e(reward)+'</b></span></span>' : '';
const eventTime = stamp => S.server_time-stamp<86400?RitmHome.relative(stamp,S.server_time):new Date(stamp*1000).toLocaleDateString('ru-RU',{day:'numeric',month:'short'});
function homeHelpers() {
  return {I,e,demo,weekly,incoming,time,personal:programs.active(),dinner:(read('food-reviewed')||S.dna?.limit)&&currentDinner()};
}
const heartbeatPattern = [35, 85, 55];
let nextHeartbeat = 0;
function hapticsEnabled() {
  return read('pulseHaptics') ?? !matchMedia('(prefers-reduced-motion: reduce)').matches;
}
function heartbeat() {
  const now = performance.now();
  if (document.hidden || now < nextHeartbeat) return;
  nextHeartbeat = now + 240;
  document.querySelector('#nav .pulse-nav')?.classList.add('heartbeat');
  if (hapticsEnabled() && typeof navigator.vibrate === 'function') {
    try { navigator.vibrate(heartbeatPattern); } catch { /* Some hosts block device vibration. */ }
  }
}
function hapticSetting() {
  if (typeof navigator.vibrate !== 'function') return '';
  return '<h2>Отклик</h2><label class="checks"><input id="pulse-haptics" type="checkbox" '+(hapticsEnabled()?'checked':'')+'>Вибрация кнопки PULSE</label>';
}
function spotlight(art,kicker,title,note,action,cta){
 const role=action.startsWith('product:')?'programCover':action==='setup:duel'?'challengeCover':RitmArt.assets[art]?.usage||'workoutCover';
 return '<button class="art-detail" data-composition="'+role+'" data-a="'+e(action)+'">'+RitmMedia.frame(role,art)+'<span class="media-copy"><small>'+e(kicker)+'</small><strong>'+e(title)+'</strong><span>'+e(note)+'</span><em>'+e(cta)+' '+I('arrow-up-right',16)+'</em></span></button>';
}
function tile(art,title,note,action){
 return '<button class="club-tile" data-a="'+e(action)+'">'+photo(art,'')+'<span><strong>'+e(title)+'</strong><small>'+e(note)+'</small></span></button>';
}
function detailCover({art,eyebrow,title,note}){
 const role=RitmArt.assets[art]?.usage||'workoutCover';
 return '<header class="art-detail" data-composition="'+role+'">'+RitmMedia.frame(role,art)+'<div class="media-copy"><small>'+e(eyebrow)+'</small><h1>'+e(title)+'</h1><p>'+e(note)+'</p></div></header>';
}
function programCard(sku){
 const x=Catalog[sku], title=x.featured||sku+' 28';
 const note={RESET:'Тренировки и питание по одному плану',FOOD:'Меню, замены и групповой разбор питания',DUO:'Два личных плана и совместные задания'}[sku]||x.content[0];
 const owned=paidOrder(orderFor(sku));return programs.panel({action:(owned?'service:':'product:')+sku,img:x.pic,title,note,price:x.price,owned,term:owned?'Открыть свою программу':'28 дней · '+(sku==='DUO'?'за двоих':'за человека')});
}
function featuredProgram(){
 const sku=Catalog.RESET;
 return panelButton('product:RESET','featured-cover',RitmMedia.frame('programCover','edition/start')+
  '<span class="feature-copy"><small>Авторский сезон · 28 дней</small><strong>RESET LEAGUE</strong><span>Тренировки и питание с тренером и нутрициологом</span><b>'+num(sku.price)+' ₽ '+I('arrow-right',18)+'</b></span>');
}
function expertCard(key){
 const x=Experts[key], product=Catalog[x.product],owned=paidOrder(orderFor(x.product));
 return programs.panel({action:(owned?'service:':'product:')+x.product,img:x.photo,title:x.service,note:x.benefit,price:product.price,owned,term:owned?'Открыть свою программу':'28 дней · личное сопровождение'});
}
function expertRow(id){
 return expertCard(id);
}
function today(){
 const helpers=homeHelpers(),plan=programs.current()||programs.recommended(),food=plan==='kitchen',w=work(plan),week=weekly();
 const next=food?helpers.dinner:w;
 const selected=next && (!food||next.mins<=time);
 const date=new Date(S.day+'T12:00:00Z').toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'});
 const progress=RitmHome.week(S,weekly),entries=(S.food_log||[]).filter(item=>item.day===S.day);
 const nutrients=['kcal','protein','fat','carbs'].map(k=>entries.reduce((sum,row)=>sum+row[k]*nutrientFactor(row),0));
 const energy=[nutrients[1]*4,nutrients[2]*9,nutrients[3]*4],total=energy.reduce((a,b)=>a+b,0);
 const bars=energy.map((n,i)=>'<span>'+['Б','Ж','У'][i]+'<em style="--fill:'+Math.round(total?100*n/total:0)+'%;--tone:'+['#d5fc53','#daa883','#9fb4d0'][i]+'"></em></span>').join('');
 const marks=progress.days.map(d=>'<i class="'+(d.level?'done':'')+'" title="'+e(d.date)+'"></i>').join('');
 const metrics='<div class="console"><button data-a="go:journalStats">Активность<span class="instrument"><i style="--mark:'+Math.min(100,progress.percent)+'%"></i><strong>'+progress.percent+'%</strong></span><small>'+e(progress.caption)+'</small><span class="weekmarks">'+marks+'</span></button><button data-a="go:journalFood">Питание<strong>'+Math.round(nutrients[0])+'</strong><small>ккал в дневнике</small><small>'+['Б','Ж','У'].map((k,i)=>k+' '+Math.round(nutrients[i+1])+' г').join(' · ')+'</small></button></div>';
 const main=selected?row({art:next.pic,kicker:food?'Ужин':'Тренировка',title:food?next.name:next.title,note:(food?next.mins:Math.min(time,next.mins))+' мин',action:food?'meal:'+next.id:'work:'+next.id}):b('Выбрать блюдо','go:food','btn full');
 const dinner=helpers.dinner;
 const alternative=!food&&dinner&&dinner.mins<=time
   ? '<div class="day-alternative">'+label(next&&next.mins+dinner.mins<=time?'Затем · питание':'Другой вариант на сегодня')+row({art:dinner.pic,kicker:'Ужин',title:dinner.name,note:dinner.mins+' мин · приготовление',action:'meal:'+dinner.id})+'</div>' : '';
 return head('Время для себя.',date)+metrics+'<div class="between"><h2>Твой план</h2>'+b(time+' мин','quicktime','chip','clock')+'</div>'+main+alternative+
 (incoming()?RitmHome.pulse(S,helpers):b('Пригласить друга на неделю','setup:duel','club-social full','users'))+
 (seatActive()?helpers.personal:'<button class="compact-program" data-a="product:RESET">'+photo('athlete','')+'<span><small>Групповой сезон · 28 дней</small><b>RESET LEAGUE</b><small>Тренировки и питание с экспертами</small><em>'+num(Catalog.RESET.price)+' ₽</em></span></button>')+b('Мой прогресс','go:journalStats','linebtn full','activity')+b(food?'Выбрать тренировку':'Выбрать ужин',food?'go:train':'go:food','textbtn full')+
 (orders().some(paidOrder)?'':expertRow(food?'food':'train'));
}
function homeSheet(title,body) {
  const current=document.getElementById('home-sheet');
  if(current?.open){current.querySelector('.sheet-body').innerHTML=body;return;}
  current?.remove();
  const dialog=document.createElement('dialog');
  dialog.id='home-sheet';dialog.className='home-sheet';dialog.dataset.kind=title==='Мой план'?'plan':'action';dialog.setAttribute('aria-labelledby','sheet-title');
  dialog.innerHTML='<div class="sheet-top"><h2 id="sheet-title">'+e(title)+'</h2>'+ib('x','sheetclose','Закрыть')+'</div><div class="sheet-body">'+body+'</div>';
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.addEventListener('click',ev=>{if(ev.target===dialog){const r=dialog.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)dialog.close();}});
  document.body.append(dialog);ownPanel(dialog,title==='Мой план'?showHomePlan:title==='Сколько есть времени?'?showHomeTime:()=>homeSheet(title,body),invokingButton||document.activeElement,{kind:title==='Мой план'?'plan':title==='Сколько есть времени?'?'time':'other'});dialog.showModal();
}
function showHomeTime() {
  homeSheet('Сколько есть времени?',times());
  document.getElementById('home-sheet').dataset.picker='quick';
}
function showHomePlan() {
  const steps=dayPlan();
  homeSheet('Мой план',muted('Сколько времени есть сейчас?')+times()+'<div class="exact sheet-plan">'+planRows(steps)+'</div><p class="plan-summary">'+e(planSummary(steps))+' · доступно '+time+' мин</p>'+b(steps[0].kind==='Питание'?'Начать с рецепта':steps[0].kind==='Движение'?'Начать прогулку':'Начать с тренировки',steps[0].action,'btn full','arrow-right')+b('Настроить личный план','go:seasonplan','textbtn','settings'));
}
const times=()=>'<div class="chips" role="group" aria-label="Доступное время">'+[5,10,20,30,60].map(v=>'<button type="button" class="chip '+(v===time?'on':'')+'" data-a="time:'+v+'" aria-pressed="'+(time===v)+'">'+v+' мин</button>').join('')+'</div>';
const goalCards={
 'Регулярность тренировок':['Вернуться в форму','Постепенный старт','activity'],
 'Стать сильнее':['Стать сильнее','Силовые занятия','dumbbell'],
 'Питание в будни':['Наладить питание','Еда на каждый день','utensils'],
 'Больше движения':['Больше двигаться','Прогулки в своём темпе','footprints']
};
function intro(){
 const d=firstDraft||(view==='dna'?draft:{}), kitchen=d.goal==='Питание в будни', walking=d.goal==='Больше движения';
 const options=(key,values)=>values.map(v=>'<button type="button" data-a="quick-'+key+':'+e(v)+'" aria-pressed="'+(d[key]===v)+'">'+e(v)+(key==='minutes'?' мин':'')+'</button>').join('');
 const tasks={
  'Больше движения':['Прогулка','Таймер и сохранённый результат','footprints'],
  'Регулярность тренировок':['Разминка','Таймер для своих упражнений','activity'],
  'Стать сильнее':['Силовая тренировка','Вес, повторы и отдых','dumbbell'],
  'Питание в будни':['Питание','Запись еды и простые рецепты','utensils']
 };
 const ready=d.goal&&d.minutes&&(kitchen||walking||d.place);
 return '<section class="compact-start logic-start"><div class="entry-banner"><small class="cap">Твой первый шаг</small><h1>Что сделаем сегодня?</h1></div><p>Выбери одно дело. Результат сохранится, а план можно изменить в любой момент.</p><div class="goal-grid">'+
 Object.entries(tasks).map(([id,[title,note,icon]])=>'<button type="button" aria-pressed="'+(id===d.goal)+'" data-a="start-goal:'+e(id)+'">'+I(icon,24)+'<strong>'+e(title)+'</strong><small>'+e(note)+'</small></button>').join('')+'</div>'+
 (kitchen?'<h2>С чего начнём?</h2><div class="entry-food-actions">'+b('Записать съеденное','entry-food:diary','btn full','plus')+b('Найти рецепт','entry-food:recipes','linebtn full','book-open')+'</div>':d.goal?'<h2>Сколько времени выделишь?</h2><div class="quick-choices" role="group" aria-label="Доступное время">'+options('minutes',quickQuestions[1][2])+'</div>':'')+
 (!kitchen&&!walking&&d.goal?'<h2>Где будешь заниматься?</h2><div class="quick-choices" role="group" aria-label="Место занятия">'+options('place',quickQuestions[2][2])+'</div>':'')+
 (d.goal&&!kitchen?'<button class="btn full" data-a="quick-plan" '+(ready?'':'disabled')+'>Открыть мой день</button>':'')+
 '<p class="hint">Регистрация и покупка для первого действия не нужны. '+(demo?'В этой демоверсии данные сохраняются на устройстве.':'Записи сохраняются в твоём профиле.')+'</p><div class="entry-links">'+b('Есть приглашение от друга','invitation','linebtn full','users')+'<details><summary>Другие возможности</summary>'+b('Посмотреть программы','go:store','textbtn')+b('Открыть заполненный пример',demo?'demo-start':'open-demo','textbtn')+(!demo?b('Восстановить профиль','go:recover','textbtn'):'')+'</details></div></section>';
}
function dna(){
  if(formMode==='quick')return intro();
  const steps=questions(), [k,storedTitle,opts,optional]=steps[step];
  const title=formMode==='quick'?(k==='goal'?'С чего хочешь начать?':k==='minutes'?'Сколько минут у тебя есть?':'Где удобнее заниматься?'):storedTitle;
  const choices=opts.map(o=>{
    const txt=k==='goal'?(goalLabels[o]||o):k==='minutes'?o+' минут':o;
    const checked=draft[k]===o;
    return '<button type="button" class="answer-option" aria-pressed="'+checked+'" data-a="dnaopt:'+e(o)+'"><span>'+e(txt)+'</span><i aria-hidden="true">'+(checked?I('check',15):'')+'</i></button>';
  }).join('');
  const custom=k==='limit'&&draft[k]==='Указать свои';
  const next=step<steps.length-1?'Дальше':formMode==='quick'?'Посмотреть программу':'Сохранить ответы';
  return '<div class="onboarding-screen">'+label((formMode==='quick'?'Подбор программы':'Мои предпочтения')+' · '+(step+1)+' из '+steps.length)+
    '<div class="meter"><i style="width:'+pct(step+1,steps.length)+'%"></i></div><h1>'+e(title)+'</h1>'+
    (formMode==='quick'&&step===1?muted((goalLabels[draft.goal]||draft.goal)+' · выбери удобную длительность.'):'')+
    (optional?muted('Учитываем ответ при подборе блюд. Этот вопрос можно пропустить.'):'')+
    '<div class="answer-list">'+choices+'</div>'+(custom?field('customLimit','Какие продукты исключить?',draft.custom||'','text','maxlength="120"'):'')+
    '<button class="btn full" data-a="dnanext" '+(!draft[k]?'disabled':'')+'>'+next+I('arrow-right',18)+'</button>'+
    '<div class="onboard-links">'+(step?b('Назад','dnaback','textbtn'):'')+(optional?b('Пропустить вопрос','dnaskip','textbtn'):'')+
    b('Продолжить позже','dna-later','textbtn')+'</div></div>';
}
async function finishPersonalPlan(){
 if(draft.goal==='Больше движения')draft.place='На улице';
 if(draft.goal==='Регулярность тренировок'&&!draft.gear)draft.gear='Без оборудования';
 if(draft.goal==='Стать сильнее'&&!draft.gear)draft.gear='Есть инвентарь';
 await write('dna',{data:draft});
 await write('profile',{name:S.profile.name||'Участник',goal:({'Стать сильнее':'Физическая форма','Больше движения':'Прогулки','Питание в будни':'Питание'})[draft.goal]||'Регулярное движение',barrier:draft.barrier||'Мало времени',program:S.profile.program||'Своя программа'});
 save('entered',true);time=Number(draft.minutes)||20;save('available',{day:S.day,minutes:time});sessionStorage.removeItem(key('onboarding'));
 const pending=read('entry-return');save('entry-return',null);
 if(formMode==='quick'){
  stack=[];route(pending?.view||'today',pending?.detail||'',false);
  notice('Готово. Выбери первое действие — результат появится здесь.');
 }else route('profile');
}
function dnaMap(){const d=S.dna||{};return head('Твои предпочтения','Личный профиль')+'<div class="card">'+label('Личная цель')+'<h2>'+e(d.goal||S.profile.goal||'Выбери первую цель')+'</h2>'+muted(d.shape||'Карта строится из твоих ответов.')+'</div>'+[['Препятствие',d.barrier],['Режим',d.minutes?d.minutes+' минут · '+d.place:'Выбери доступное время'],['Поддержка',d.motivation||'Личный план'],['Первый шаг',d.goal==='Питание в будни'?'Выбери одно блюдо из доступных продуктов.':'Выбери короткий знакомый блок или прогулку.']].map(x=>'<div class="item"><span>'+e(x[0])+'</span><b>'+e(x[1]||'Можно уточнить')+'</b></div>').join('')+b('К моему дню','go:today','btn full')+b('Настроить предпочтения','editdna','textbtn');}
const moveLabel=kind=>({walk:'Отметить прогулку',move:'Отметить тренировку',food:'Отметить питание'})[kind]||'Отметить действие';
const readableDuration=minutes=>{const seconds=Math.max(0,Math.round(Number(minutes||0)*60));return seconds<60?seconds+' с':Math.floor(seconds/60)+' мин'+(seconds%60?' '+seconds%60+' с':'');};
const friendlyDay=day=>new Date(day+'T12:00:00Z').toLocaleDateString('ru',{day:'numeric',month:'long',timeZone:'UTC'});
function duelScore(duel,linked=false){
 const me=duel.participants.find(x=>x.id===S.profile.id),other=duel.participants.find(x=>x.id!==S.profile.id),start=new Date((duel.starts+10800)*1000).toISOString().slice(0,10),n=Math.min(7,1+(Date.parse(S.day)-Date.parse(start))/86400000);
 if(!me||!other)return '';
 const side=(p,name)=>'<span>'+face(p)+'<label>'+e(name)+'</label></span>';
 const days=Array.from({length:7},(_,i)=>{const date=new Date(Date.parse(start)+i*86400000),day=date.toISOString().slice(0,10),done=me.days.includes(day);return '<span>'+date.toLocaleDateString('ru',{weekday:'short',timeZone:'UTC'})+'<i class="'+(done?'lit':day===S.day?'current':'')+'">'+(done?'✓':'')+'</i></span>'}).join('');
  const content='<small>'+I('trophy',20)+'Арена · дуэль <label>'+(!duel.active?'Завершена · ':'')+'День '+n+' из 7</label></small><div class="score">'+side(me,'Ты')+'<strong>'+me.days.length+' : '+other.days.length+'</strong>'+side(other,other.name||'Друг')+'</div><div class="calendar">'+days+'</div>';
 return linked?panelButton('game:'+duel.id,'xduel',content):'<section class="xduel">'+content+'</section>';
}
function duelcard(g) {
  const me=g.participants.find(p=>p.id===S.profile.id),other=g.participants.find(p=>p.id!==S.profile.id);
  const start=g.starts?new Date((g.starts+3*3600)*1000).toISOString().slice(0,10):null;
  const dayNumber=start?Math.min(7,1+Math.floor((Date.parse(S.day)-Date.parse(start))/86400000)):0;
  const status=!start?'Ожидает друга':g.active?'День '+dayNumber+' из 7':'Завершена';
  function side(p,title) {
    const dates=new Set(p?.days||[]);
    const slots=Array.from({length:7},(_,i)=>start&&dates.has(new Date(Date.parse(start)+i*86400000).toISOString().slice(0,10)));
    return '<div class="rival">'+(p?face(p):I('user',30))+'<strong>'+dates.size+'</strong><b>'+e(title)+'</b><span class="seven">'+slots.map(on=>'<i class="'+(on?'lit':'')+'"></i>').join('')+'</span></div>';
  }
  if(start&&me&&other)return '<div class="exact">'+duelScore(g,true)+'</div>'+rewardLine(g.reward);
  return '<button class="scoreboard" data-a="game:'+e(g.id)+'"><span class="between"><span class="cap">Дуэль недели</span><small>'+status+'</small></span><span class="rivals">'+
    side(me,'Ты')+'<span class="vs">:</span>'+side(other,other?.name||'Друг')+'</span>'+rewardLine(g.reward)+(start?'<span class="ath-calendar">'+Array.from({length:7},(_,i)=>'<span class="'+(g.active&&i+1===dayNumber?'current':'')+'">'+new Date(Date.parse(start)+i*86400000).toLocaleDateString('ru-RU',{weekday:'short',timeZone:'UTC'})+'</span>').join('')+'</span>':'')+'<span class="score-link">История дуэли '+I('arrow-up-right',15)+'</span></button>';
}
function pulseEvents() {
  const circles=S.games.filter(g=>g.mode==='circle');
  const groups=circles.map(g=>'<section class="social-group"><div class="between"><h2>Твой круг</h2>'+
    ib('settings','circle:'+g.id,'Управление кругом')+'</div><div class="circle-faces">'+g.participants.map(p=>{
      const mark=S.pulse.find(x=>x.game===g.id&&x.person===p.id);
      return '<button data-a="circle:'+e(g.id)+'">'+face(p)+'<b>'+e(p.id===S.profile.id?'Ты':p.name||'Друг')+'</b><small>'+(mark?.count||0)+' '+(['дел','дело','дела','дела'][mark?.count||0]||'дел')+'</small></button>';
    }).join('')+'</div>'+(g.token&&g.invite_open?b('Пригласить в круг','share:'+g.id,'textbtn','link'):'')+'</section>').join('');
  const entries=(S.feed||[]).slice(0,16).map(x=>'<div class="social-event">'+face({id:x.person,name:x.name})+'<div>'+label(x.to_me?'Ответ тебе':labels[x.kind])+
    '<b>'+e(x.person===S.profile.id?'Ты':x.name||'Друг')+'</b><small>'+e(eventTime(x.at))+'</small></div>'+
    (x.person===S.profile.id?'<small>'+x.cheers+' реакций</small>':b(String(x.cheers),'cheer:'+x.circle+':'+x.action,'chip '+(x.cheered?'on':''),'heart'))+'</div>').join('');
  const event=incoming();
  const inviteTools='<div class="pulse-tools">'+b('Устроить дуэль','setup:duel','linebtn','swords')+
    b('Совместное время','together','linebtn','clock')+'</div>';
  const ongoing=S.games.filter(g=>g.active&&(g.mode==='relay'||g.proposed)).map(g=>
    b(g.proposed?'Договорённость · '+new Date(g.proposed*1000).toLocaleDateString('ru-RU'):'Эстафета · '+(g.name||'Открыть ход'),
      'game:'+g.id,'linebtn full',g.proposed?'clock':'repeat-2')).join('');
  return '<div class="pulse-events">'+(event?RitmHome.pulse(S,homeHelpers()):'')+choice.invitationCard()+choice.historyRows()+ongoing+(circles.length>1?groups:'')+
    '<details class="pulse-create"><summary>Ещё вместе</summary><div>'+inviteTools+b('Добавить круг','create:circle','textbtn','users')+'</div></details>'+
    (entries||circles.length?'<details><summary>История круга</summary>'+(entries||muted('Когда участник поделится делом, оно появится здесь.'))+'</details>':'')+
    '<details><summary>Мои действия и настройки</summary><div class="pulse-tools">'+b('Записать своё дело','action:move','linebtn','plus')+b('Настроить поддержку','context:social','textbtn')+b('Приватность','go:privacy','linebtn','lock')+'</div></details></div>';
}
function actionScreen(){
 const game=detail?S.games.find(g=>g.id===detail):null,member=game?.participants.find(p=>p.id===S.profile.id);
 if(member){
   if(!game.active||member.days.includes(S.day))return head(member.days.includes(S.day)?'Сегодня засчитано':'Игра завершена','PULSE')+b('Открыть счёт','game:'+game.id,'btn full');
   taskKind=member.kind;
 }
 const m=recipe(recipeChoice),kinds=member?muted('Твой ход · '+labels[member.kind]):activityChoices('kind',taskKind);
 return head(reply?'Ответить своим делом':'Моё действие',reply||member?'PULSE':'План на сегодня')+kinds+'<h2>Доступное время</h2>'+times()+'<div class="card">'+(taskKind==='food'?label('FOOD')+'<h3>'+e(m?.name||'Выбери блюдо')+'</h3>'+b('Выбрать другое блюдо','go:food','textbtn'):label('Твой план')+'<h3>'+e(pendingWorkout?work(pendingWorkout.workout).title:taskKind==='walk'?'Прогулка в своём темпе':'Своя разминка или упражнение')+'</h3>'+muted('Выбери движение из своего согласованного плана.'))+'</div>'+(reply||S.games.some(g=>g.mode==='circle')?'<label class="checks"><input type="checkbox" id="visible" '+(!privateAction||reply?'checked':'')+(reply?' disabled':'')+'>Поделиться видом действия с кругом</label>':'')+b(reply?'Ответить импульсом':'Отметить выполнение','complete','btn full','check')+b('Сегодня сложно · короткая версия','short','textbtn');}

function socialEventName(g) {
 return g.proposed?'Встреча':g.mode==='circle'?'Круг друзей':g.mode==='duel'?'Дуэль на неделю':g.mode==='relay'?'Эстафета':'Приглашение';
}
function activityChoices(command, selected) {
 return RitmUI.group('Вид действия','chips ritm-options',Object.entries(labels).map(([kind,title])=>
   b(title,command+':'+kind,'chip '+(selected===kind?'on':''),'',selected===kind)));
}
function socialEventRule(g) {
 if(g.proposed)return 'Договоритесь о встрече. Каждый выбирает своё действие; время одинаково показано всем участникам.';
 if(g.mode==='duel')return 'Семь дней с момента принятия. Каждый выполняет своё действие; не больше одного очка в день.';
 if(g.mode==='relay')return 'Автор уже выполнил своё дело. Друг выбирает своё действие и отвечает до окончания приглашения. Это обмен между двумя людьми.';
 return 'До четырёх участников. Общая цель — чтобы каждый поделился хотя бы одним делом за последние семь дней.';
}
function circleContributions(g) {
 const cutoff=S.server_time-7*86400;
 return g.participants.map(p=>{
   const feed=S.feed.filter(a=>a.circle===g.id&&a.person===p.id&&a.at>=cutoff);
   return {...p,sharedCount:Number.isInteger(p.shared_actions_7)?p.shared_actions_7:feed.length,
     sharedDays:Number.isInteger(p.shared_days_7)?p.shared_days_7:new Set(feed.map(a=>new Date((a.at+10800)*1000).toISOString().slice(0,10))).size,
     completeSource:Number.isInteger(p.shared_actions_7)};
 });
}
function arena() {
 const modes=[['Попросить выбрать для меня','Ты предлагаешь два дела. Друг выбирает, а выполняешь ты.','choice-new','zap'],
 ['Дуэль на неделю','У каждого своё действие. Сравниваются дни выполнения.','setup:duel','swords'],
 ['Передать эстафету','Сначала твоё выполненное дело, затем ответ друга.','setup:relay','repeat-2'],
 ['Общая цель круга','До четырёх участников делятся выполненными делами.','setup:team','users'],
 ['Встретиться по времени','Выбери дату и время, затем пригласи друга.','together','calendar-days']];
 const actions=items=>'<div class="mode-list ritm-link-list">'+items.map(([title,note,action,icon])=>RitmUI.linkRow(action,title,note,icon,e,I)).join('')+'</div>';
 return head('Создать приглашение','PULSE')+
   RitmUI.section('Вдвоём',actions([modes[0],modes[1],modes[4]]),e)+
   RitmUI.section('С друзьями',actions([modes[2],modes[3]]),e)+
 RitmUI.section('У тебя уже есть приглашение?',RitmUI.group('Действия с приглашением','ritm-actions',[
   b('Открыть ссылку или код','invitation','linebtn full','link'),b('Вернуться к событиям','go:pulse','textbtn full'),
 ]),e);
}
function setup() {
 const texts={duel:['Дуэль на неделю','Семь дней после принятия. У каждого своё действие; за день засчитывается одно очко.'],
 relay:['Передать эстафету','Ты уже выполнил своё дело. Друг выберет своё действие и ответит в течение 24 часов с создания приглашения.'],
 team:['Общая цель круга','До четырёх участников. Цель — чтобы каждый поделился хотя бы одним делом за последние семь дней.'],
 week:['Недельный челлендж','Семь дней и не больше одного очка за день. Это дуэль: каждый выбирает своё действие.'],
 together:['Встреча с другом','Укажи время встречи. Каждый участник выберет своё действие.']};
 const info=texts[arenaMode],status=eventReady();
 return head(info[0],'PULSE')+muted(info[1])+'<div class="card">'+label('Моё действие')+activityChoices('gamekind',gameKind)+
 (['duel','week'].includes(arenaMode)?field('duel-reward','Награда по желанию',duelReward,'text','maxlength="80" placeholder="Победитель выбирает фильм"')+'<small>Совместное впечатление: фильм, маршрут или встреча. Без денег и ставок.</small>':'')+
 (arenaMode==='together'?field('slot','Дата и время, МСК (UTC+3)',calendarSlot,'datetime-local','required aria-describedby="event-preview"'):'')+'</div>'+
 '<p class="muted" id="event-preview" aria-live="polite">'+e(status.note)+'</p>'+
 (arenaMode==='relay'&&!status.ok?b('Перейти к моему дню','go:today','linebtn full'):'')+
 '<button type="button" id="event-submit" data-a="create-mode" class="btn full" '+(status.ok?'':'disabled')+'>'+I('link',18)+'Создать приглашение</button>';
}
function game() {
 const g=S.games.find(x=>x.id===detail);
 if(!g)return head('Событие недоступно')+b('К событиям PULSE','go:pulse','linebtn full');
 const my=g.participants.find(p=>p.id===S.profile.id),opponent=g.participants.find(p=>p.id!==S.profile.id);
 const title=g.mode==='duel'&&opponent?'Дуэль · '+(opponent.name||'Друг'):socialEventName(g);
 let body=head(title,'PULSE')+muted(socialEventRule(g))+rewardLine(g.reward);
 if(g.proposed){
   body+='<section class="card"><h2>'+e(meetingTime(g.proposed))+'</h2><p>'+(g.proposed>S.server_time?'Встреча запланирована.':'Указанное время встречи уже прошло.')+'</p><p>Твоё действие: '+e(labels[my?.kind]||'ещё не выбрано')+'</p></section>';
 }else if(g.mode==='circle'){
   const people=circleContributions(g),count=people.filter(p=>p.sharedCount>0).length;
   body+='<section class="card"><h2>Общая цель за 7 дней</h2><p class="num">'+count+' из '+people.length+'</p><p>Столько участников поделились делом за последние семь дней.</p>'+
   (!people.every(p=>p.completeSource)?muted('Показаны действия из доступной общей ленты.'):'')+'</section>';
 }else if(g.mode==='duel'){
   if(g.starts){
     body+='<div class="exact duel-detail">'+duelScore(g)+(g.active&&!my?.days.includes(S.day)?b(moveLabel(my?.kind),'play:'+g.id,'btn full','check'):muted(my?.days.includes(S.day)?'Твоё действие сегодня засчитано.':'Дуэль завершена.'))+'</div>';
   }else body+='<section class="card"><h2>'+(g.invite_open?'Ждём второго участника':'Срок приглашения истёк')+'</h2><p>'+(g.invite_open?'Неделя начнётся, когда друг примет приглашение.':'Друг не присоединился. Можно отправить новое приглашение.')+'</p></section>';
 }else{
   const guest=g.participants.find(p=>p.id!==g.host),done=Boolean(guest?.days.length);
   body+='<section class="card"><h2>'+(done?'Обмен завершён':!g.active?'Время ответа истекло':g.host===S.profile.id?'Ждём ответа друга':'Теперь твоё действие')+'</h2>'+
     muted(done?'Оба участника отметили выполнение. Можно создать новую эстафету; она будет отдельным приглашением.':g.active?'Ответ нужно записать до '+meetingTime(g.expires)+'.':'В этом приглашении больше нельзя записать новый ответ.')+
     (!done&&g.active&&my&&g.host!==S.profile.id?b(moveLabel(my.kind),'play:'+g.id,'btn full','check'):'')+
     (done||!g.active?b('Создать новую эстафету','setup:relay','linebtn full','repeat-2'):'')+'</section>';
 }
 const participants=g.mode==='circle'&&!g.proposed?circleContributions(g):g.participants;
 body+='<h2>Участники</h2>'+participants.map(p=>{
   const name=p.id===S.profile.id?'Ты':p.name||'Друг';
   const meta=g.mode==='circle'&&!g.proposed?p.sharedCount+' '+formOf(p.sharedCount,'дело','дела','дел')+' за 7 дней · '+p.sharedDays+' '+formOf(p.sharedDays,'день','дня','дней'):
     g.proposed?labels[p.kind]:g.mode==='duel'?p.days.length+' из 7 дней':p.days.length?'Дело выполнено':'Ещё не выполнено';
   return '<section class="card"><div class="person">'+face(p)+'<div><h3>'+e(name)+'</h3><p>'+e(meta)+'</p></div></div></section>';
 }).join('');
 body+=(g.token&&g.invite_open?b('Пригласить друга','share:'+g.id,'btn full','link'):'')+
 (g.mode==='duel'&&!g.active&&(g.starts||!g.invite_open)?b('Предложить новую дуэль','setup:duel','linebtn full','repeat-2'):'')+
 b('К событиям PULSE','go:pulse','textbtn full')+(g.mode==='circle'?b('Покинуть круг','leave:'+g.id,'textbtn','user'):'');
 return body;
}
function mealsFiltered(){let list=dishes();if(onlyFav){let fav=read('favs')||[];list=list.filter(m=>fav.includes(m.id));}if(qPantry){const terms=pantry.toLowerCase().split(/[,\s]+/).filter(Boolean);if(terms.length)return list.map(m=>[m,terms.filter(t=>m.ing.some(([n])=>n.toLowerCase().includes(t))).length]).filter(x=>x[1]>0).sort((x,y)=>y[1]-x[1]).map(x=>x[0]);}return list.filter(m=>m.type===mt);}
function weekMenu(){
 const cap=S.dna?.goal==='Питание в будни'?Number(S.dna.minutes):parseInt(S.season?.plan?.cooking);
 return dishes().filter(m=>m.type!=='Завтрак'&&(!cap||m.mins<=cap)).sort((a,b)=>S.dna?.budget==='Важна доступная цена'?a.rub-b.rub:S.dna?.budget==='Важнее сэкономить время'?a.mins-b.mins:Number(b.type==='Ужин')-Number(a.type==='Ужин'));
}
function currentDinner(menu=weekMenu()){
 const chosen=read('dinner-today');
 return (chosen?.day===S.day&&menu.find(m=>m.id===chosen.id))||menu[0];
}
function selectedFoodIdeas(){
 const source=read('food-ideas')||{};
 return Object.fromEntries(Object.entries(source).filter(([id,n])=>recipe(id)&&allows(recipe(id))&&Number(n)>0).map(([id,n])=>[id,Number(n)]));
}
function foodIdeas(){
 const menu=weekMenu(), selected=selectedFoodIdeas(), count=Object.keys(selected).length, hasCartMenu=Object.keys(RitmFood.normaliseCart(read('cart')).menu).length>0;
 return '<section class="food-ideas"><h2>Идеи на ужин</h2>'+muted('Выбери блюда и количество порций для готовки и покупок.')+
 '<p class="food-selection-count" role="status">Выбрано блюд: '+count+'</p>'+
 (menu.length?menu.map(m=>'<article class="food-idea">'+photo(m.pic,'')+'<div><h3>'+e(m.name)+'</h3><p>'+m.mins+' мин · 1 порция</p><div class="food-idea-actions">'+b('Рецепт','meal:'+m.id,'linebtn')+b(selected[m.id]?'Убрать из меню':'Выбрать','idea-toggle:'+m.id,selected[m.id]?'linebtn':'btn')+'</div>'+(selected[m.id]?'<div class="food-idea-portions"><span>Порций: '+num(selected[m.id])+'</span>'+ib('minus','idea-quantity:'+m.id+':-1','Уменьшить порции: '+m.name)+ib('plus','idea-quantity:'+m.id+':1','Увеличить порции: '+m.name)+'</div>':'')+'</div></article>').join(''):muted('Под эти условия пока нет блюд. Измени предпочтения или посмотри другие рецепты.'))+
 '<button class="btn full" data-a="weekcart" '+(count||hasCartMenu?'':'disabled')+'>Обновить покупки по меню</button>'+muted('Покупки из меню обновятся. Продукты, добавленные из отдельных рецептов, сохранятся.')+'</section>';
}
function foodTabs(current){
 const tabs=[['diary','Дневник','go:food'],['week','Меню','food-section:week'],['recipes','Рецепты','food-section:recipes'],['cart','Покупки','food-section:cart']];
 return '<nav class="food-tabs" aria-label="Разделы питания">'+tabs.map(([id,title,action])=>'<button type="button" data-a="'+action+'" '+(id===current?'aria-current="page"':'')+'>'+title+'</button>').join('')+'</nav>';
}
function foodTools() {
  const list=mealsFiltered(),feature=list[0];
  const tabs=foodTabs(foodView);
  const filters=RitmUI.group('Приём пищи','chips meal-filters ritm-options',
    ['Завтрак','Обед','Ужин'].map(n=>b(n,'mealtype:'+n,'chip '+(mt===n?'on':''),'',mt===n)));
  const describe=m=>({art:m.pic,kicker:m.type,title:m.name,note:m.mins+' мин · 1 порция',action:'meal:'+m.id});
  let content;
  if(foodView==='cart') content=basket();
  else if(foodView==='week')content=foodIdeas();
  else content=filters+'<div class="food-tools">'+b('По продуктам дома','pantry','textbtn','search')+b(onlyFav?'Все блюда':'Избранное','favfilter','textbtn','bookmark')+'</div>'+
    (qPantry?'<div class="card">'+field('ingredients','Какие продукты есть дома?',pantry,'search','placeholder="Нут, рис, томат"')+b('Найти блюда','match','btn')+'</div>':'')+
    (feature?hero(describe(feature))+list.slice(1).map(m=>row(describe(m))).join(''):muted('Подходящих рецептов пока нет. Можно изменить продукты поиска или собрать меню со специалистом.'));
  return head(({week:'Меню',recipes:'Рецепты',cart:'Покупки'})[foodView]||'Питание','SMART FOOD')+tabs+content+b('Предпочтения питания','food-settings','textbtn full')+
    (foodView==='week'?'<section class="food-help"><h2>Помощь с питанием</h2><p>Меню и разборы со специалистом</p>'+b('Посмотреть форматы','food-offers','linebtn full','arrow-right')+'</section>':'');
}
function foodPreferences(){
 const p=S.dna||{};
 const select=(key,title,options)=>'<label>'+title+'<select id="pref-'+key+'">'+options.map(x=>'<option'+(p[key]===x?' selected':'')+'>'+e(x)+'</option>').join('')+'</select></label>';
 return select('food','Обычный рацион',['Разнообразную','Без мяса','Растительную'])+
 select('budget','Приоритет',['Важна доступная цена','Важнее сэкономить время'])+
 select('limit','Исключения',['Выбери вариант','Нет исключений','Яйца','Молочные продукты','Пшеница','Орехи',...(p.limit?.startsWith('Свои:')?[p.limit]:[]),'Другие или несколько'])+
 b('Применить к рациону','food-save','btn full');
}
// USDA SR Legacy: FDC ID, edible grams per unit, food description, kcal/protein/fat/carbs per 100 g.
const nutrientFoods={
 "овсяные хлопья": [
  "173904",
  1,
  "сухие хлопья",
  379.0,
  13.15,
  6.52,
  67.7
 ],
 "яблоко": [
  "171688",
  182,
  "яблоко с кожурой",
  52.0,
  0.26,
  0.17,
  13.81
 ],
 "рис готовый": [
  "168878",
  1,
  "готовый белый рис",
  130.0,
  2.69,
  0.28,
  28.17
 ],
 "томат": [
  "170457",
  120,
  "свежий томат",
  18.0,
  0.88,
  0.2,
  3.89
 ],
 "зелень": [
  "170416",
  1,
  "петрушка",
  36.0,
  2.97,
  0.79,
  6.33
 ],
 "огурец": [
  "168409",
  100,
  "огурец с кожурой",
  15.0,
  0.65,
  0.11,
  3.63
 ],
 "нут готовый": [
  "173757",
  1,
  "отварной нут",
  164.0,
  8.86,
  2.59,
  27.42
 ],
 "хлеб": [
  "172688",
  30,
  "цельнозерновой хлеб",
  252.0,
  12.45,
  3.5,
  42.71
 ],
 "яйцо": [
  "171287",
  50,
  "яйцо без скорлупы",
  143.0,
  12.56,
  9.51,
  0.72
 ],
 "авокадо": [
  "171705",
  150,
  "мякоть авокадо",
  160.0,
  2.0,
  14.66,
  8.53
 ],
 "фасоль готовая": [
  "175203",
  1,
  "отварная белая фасоль",
  139.0,
  9.73,
  0.35,
  25.09
 ],
 "паста без яиц": [
  "168927",
  1,
  "сухая пшеничная паста",
  371.0,
  13.04,
  1.51,
  74.67
 ]
};
function nutrition(m){
 const per=RitmFood.recipeNutrition(m,nutrientFoods);
 if(!per.available)return muted('Для этого рецепта пока нет полного расчёта пищевой ценности.');
 const sources=m.ing.filter(([name])=>name!=='вода').map(([name,amount,unit])=>{const [id,grams,text]=nutrientFoods[name];return '<a href="https://fdc.nal.usda.gov/food-details/'+id+'/nutrients" target="_blank" rel="noopener">'+e(text)+'</a> · '+num(amount*(unit==='г'?1:grams)*portions)+' г';});
 const display=key=>num(Math.round(per[key]*portions*10)/10);
 return '<section class="recipe-nutrition"><h2>Пищевая ценность</h2><p>На '+portions+' '+formOf(portions,'порцию','порции','порций')+' · около '+Math.round(per.kcal*portions)+' ккал</p><p>Белки '+display('protein')+' г · жиры '+display('fat')+' г · углеводы '+display('carbs')+' г</p><details><summary>Как рассчитано</summary><p>Сумма ингредиентов базового рецепта по USDA SR Legacy. При замене состава значения меняются.</p><small>'+sources.join(', ')+'.</small></details></section>';
}
function portion(){return '<div class="between"><b>Порций</b><div class="amount">'+ib('minus','portions:-1','Уменьшить порции')+'<b>'+portions+'</b>'+ib('plus','portions:1','Увеличить порции')+'</div></div>';}
function meal(){const m=recipe(detail);if(!m||!allows(m))return head('Рецепт недоступен')+muted('Ограничения в DNA исключили это блюдо.');let fav=read('favs')||[];return '<section class="recipe-detail">'+RitmMedia.frame('recipeImage',m.pic,m.name)+'<div class="copy">'+label(m.type+' · '+m.mins+' минут')+'<h1>'+e(m.name)+'</h1><div class="row">'+b(fav.includes(m.id)?'В избранном':'В избранное','fav:'+m.id,'linebtn','bookmark')+b('В покупки','cartadd:'+m.id,'linebtn','shopping-basket')+'</div></div></section>'+portion()+nutrition(m)+(m.type!=='Завтрак'?b('Выбрать ужином на сегодня','dinner:'+m.id,'linebtn full'):'')+'<h2>Ингредиенты</h2>'+m.ing.map(([i,q,u])=>'<div class="item"><span>'+e(i)+'</span><b>'+num(q*portions)+' '+e(u)+'</b></div>').join('')+muted('Расчётный бюджет · около '+num(m.rub*portions)+' ₽. Цена зависит от магазина.')+'<h2>Как приготовить</h2><ol class="steps">'+m.steps.map(x=>'<li>'+e(x)+'</li>').join('')+'</ol><div class="card">'+label('Замена продукта')+'<p>'+e(m.swap)+'</p></div>'+'<section class="recipe-log"><h2>Уже поел?</h2>'+b('Записать съеденную порцию','recipe-eaten:'+m.id,'btn full','plus')+muted('Количество и приём пищи уточним перед сохранением.')+'</section>'+b('Отметить только приготовление','mealaction:'+m.id,'textbtn full','check');}
function basket(){
 const cart=RitmFood.normaliseCart(read('cart')), items=RitmFood.ingredients(cart,Meals), selected=selectedFoodIdeas();
 const selectedCount=Object.keys(selected).length, checked=items.filter(item=>item.checked).length;
 return '<section class="food-shopping"><h2>Список продуктов</h2>'+muted('Куплено: '+checked+' из '+items.length)+
 (items.length?items.map(item=>'<div class="shopping-row '+(item.checked?'is-checked':'')+'"><button class="shopping-check" data-a="cart-check:'+e(item.key)+'" aria-pressed="'+item.checked+'" aria-label="'+e((item.checked?'Вернуть в покупки: ':'Отметить купленным: ')+item.name)+'">'+I(item.checked?'check':'circle',20)+'</button><span><b>'+e(item.name)+'</b><small>'+num(Math.round(item.quantity*10)/10)+' '+e(item.unit)+'</small></span><button class="iconbtn" data-a="cart-remove:'+e(item.key)+'" aria-label="'+e('Убрать из списка: '+item.name)+'">'+I('x',20)+'</button></div>').join(''):muted('В списке пока нет продуктов. Добавь их из рецепта или выбранного меню.'))+
 (Object.keys(cart.removed).length?b('Вернуть удалённые продукты','cart-restore','textbtn full'):'')+
 b('Выбрать рецепт','foodview:recipes','linebtn full','book-open')+(selectedCount?b('Обновить по выбранному меню','weekcart','linebtn full','repeat-2'):b('Собрать меню','foodview:week','linebtn full'))+
 (items.length?b('Очистить список','cartclear','textbtn full'):'')+'</section>';
}
function trainingSettings(){
 const items=journals.history(historyKind);
 const filters=RitmUI.group('Фильтр истории','chips ritm-options',
   [['all','Все'],['move','Тренировки'],['walk','Прогулки']].map(([id,title])=>
     b(title,'history-kind:'+id,'chip '+(historyKind===id?'on':''),'',historyKind===id)));
 return head('История тренировок')+filters+(items?'<div class="ritm-link-list">'+items+'</div>':muted('Сохранённых занятий пока нет.'))+
   RitmUI.group('Действия с занятиями','ritm-actions',[b('Выбрать новое занятие','go:train','btn full'),b('Записать выполненное','jr-log:','linebtn full')]);
}
function trainingLibrary(){
 const equip=read('equip')||'Все',places={'Для тебя':null,'Дома':['studio','strength'],'В зале':['strength','studio'],'На улице':['walk']};
 const list=Workouts.filter(w=>(equip==='Все'||w.gear===equip)&&(!trainingDuration||w.mins<=trainingDuration)&&(!places[trainingPlace]||places[trainingPlace].includes(w.id)));
 return head('Выбрать занятие')+muted('Самостоятельные занятия: свой знакомый план или прогулка с таймером.')+'<p>Длительность</p><div class="chips">'+[0,5,10,20,30,60].map(n=>b(n?'До '+n+' мин':'Любая','train-duration:'+n,'chip '+(trainingDuration===n?'on':''))).join('')+'</div><p>Инвентарь</p><div class="rail">'+['Все','Без оборудования','Есть инвентарь'].map(v=>b(v,'gear:'+v,'chip '+(equip===v?'on':''))).join('')+'</div><p>Место</p><div class="ath-tabs">'+Object.keys(places).map(k=>b(k,'train-place:'+k,'chip '+(trainingPlace===k?'on':''))).join('')+'</div>'+(list.length?list.map(w=>row({art:w.pic,kicker:w.theme,title:w.title,note:w.mins+' мин · '+w.gear,action:'work:'+w.id+':'+w.mins})).join(''):muted('Под эти условия готового варианта пока нет. Можно выбрать короткую прогулку со своим временем.')+b('Прогулка · '+(trainingDuration||5)+' мин','work:walk:'+(trainingDuration||5),'linebtn full'))+b('Настроить занятия','context:training','textbtn');
}
function workout(){
 const [id,chosen]=detail.split(':'),w=work(id),minutes=Number(chosen)||Number(read('work-duration-'+id))||w.mins;
 if(journals.active())return head('У тебя есть начатое занятие')+muted(journals.active().title)+b('Продолжить занятие','go:journalTrain','btn full');
 const strength=w.id==='strength';
 return head(w.title,strength?'Свой план с подходами':w.id==='walk'?'Прогулка с таймером':'Своя разминка с таймером')+muted(w.cue)+field('work-minutes','Плановая длительность, мин',minutes,'number','min="1" max="120" step="1"')+(strength?'<label>Упражнения из твоего плана<textarea id="work-plan" rows="3" placeholder="По одному знакомому упражнению на строку"></textarea></label>'+muted('Запишем вес, повторения и отдых. Готового комплекса с проверенной техникой в этой версии нет.'):muted(w.id==='walk'?'Таймер сохранит время прогулки. Измерение шагов пока не подключено.':'Выполняй знакомую разминку. Таймер и результат сохраняются; новых упражнений приложение не назначает.'))+b(strength?'Начать тренировку':w.id==='walk'?'Начать прогулку':'Начать разминку','work-start:'+w.id,'btn full','play')+b('Уже выполнено · записать','jr-log:'+w.id,'linebtn full')+'<details><summary>Подготовка</summary><ol class="steps">'+w.steps.map(x=>'<li>'+e(x)+'</li>').join('')+'</ol></details>';
}
const timeText=()=>String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0');
function experts(){
 const selected=Object.values(Experts).some(x=>paidOrder(orderFor(x.product)));
 return head(selected?'Твои специалисты':'Выбери специалиста','RITM EXPERT')+'<div class="media-grid">'+Object.keys(Experts).map(expertCard).join('')+'</div>'+muted('Демонстрационные портреты. Имена и квалификации будут опубликованы после подтверждения авторами.')+(demo?b('Рабочий кабинет · демо','go:league-desk','linebtn full','users'):'');
}
function expertIntro(x,title){
 return '<header class="expert-intro">'+photo(x.photo,'Демонстрационный портрет')+'<div>'+label(Catalog[x.product].who)+'<h1>'+e(title)+'</h1></div></header>';
}
function expert(){
 const x=Experts[detail]||Experts.train,product=Catalog[x.product];
 return expertIntro(x,x.service)+
 '<section class="expert-terms"><p>'+e(x.benefit)+'</p><div class="lc-price"><strong>'+num(product.price)+' ₽</strong><span>За 28 дней · учебная цена</span></div>'+
 b('Посмотреть условия','product:'+x.product,'btn full','arrow-right')+'</section>'+muted('Имя, квалификация и возможность записи ожидают подтверждения.')+
 '<h2>Как проходит сопровождение</h2>'+'<ol class="expert-steps">'+product.content.map((t,i)=>'<li><div><strong>'+['Знакомство','Твой план','Обратная связь'][i]+'</strong><p>'+e(t)+'</p></div></li>').join('')+'</ol><h2>Попробовать бесплатно</h2>'+
 b(detail==='food'?'Открыть рецепты':'Записать свою разминку',detail==='food'?'expert-recipes':'work:studio','linebtn full')+'<h2>Программы специалиста</h2>'+
 Object.entries(Catalog).filter(([,item])=>item.authorRoles?.includes(detail)).map(([sku,item])=>b(item.featured,'product:'+sku,'linebtn full','book-open')).join('')+
 b(S.interest.includes(detail+':consult')?'Интерес сохранён':'Оставить интерес к консультации','interest:'+detail+':consult','linebtn full');
}
const personalOffer = sku => sku === 'TRAIN' || sku === 'NUTRI';
function orders(){return S.bookings || (S.booking ? [S.booking] : []);}
function orderFor(sku){return orders().find(order=>order.sku===sku&&paidOrder(order))||orders().find(order=>order.sku===sku);}
function paidOrder(order){return order && order.paid_kopeks>order.refunded_kopeks;}
const seatActive=()=>paidOrder(orderFor('RESET'));
function bookingView(k) {
  const order=orderFor(k);
  if(!order){
    const title=demo?(personalOffer(k)?'Оформить в демо':'Выбрать в демо'):'Оставить заявку';
    return b(title,'book:'+k,'btn full','arrow-right');
  }
  const {paid_kopeks:paid,refunded_kopeks:refunded}=order;
  const status=refunded?(refunded===paid?'Возвращена вся сумма':'Частичный возврат'):paid?'Оплата подтверждена':'Ожидает оплаты';
  const receipt='<section class="order-state" tabindex="-1" aria-live="polite">'+label('Твоя заявка · '+order.ref)+'<h2>'+status+'</h2>'+
    (paid?'<p>Оплачено '+num(paid/100)+' ₽'+(refunded?' · возвращено '+num(refunded/100)+' ₽':'')+'</p>':'')+'</section>';
  if(!paid){
    if(demo)return receipt+b('Подтвердить учебную оплату','receipt:paid','btn full','check');
    return receipt+(order.checkout?'<a class="btn full" href="'+e(order.checkout)+'" rel="noreferrer" target="_blank">Перейти к оплате у организатора</a>':'');
  }
  if(paid<=refunded)return receipt+b('Подключить снова','book:'+k,'btn full');
  const next=b('Открыть мою программу','service:'+k,'btn full');
  const extra=k==='RESET'?Object.entries(Experts).filter(([,x])=>!orderFor(x.product)).map(([,x])=>b(x.service+' · '+num(Catalog[x.product].price)+' ₽','product:'+x.product,'linebtn full','arrow-right')).join(''):'';
  return receipt+next+extra+(demo?b('Оформить учебный возврат','refund-review','textbtn full'):'');
}
function product(){
  const k=Object.hasOwn(Catalog,detail)?detail:'RESET',x=Catalog[k],league=k==='RESET';
  const amount=orderFor(k)?.price??x.price;
  if(personalOffer(k)){
    return expertIntro(Experts[k==='NUTRI'?'food':'train'],x.title)+
      '<div class="offer-price"><strong>'+num(amount)+' ₽</strong><small>За 28 дней · один человек · разовая оплата</small></div>'+
      '<p class="program-note">'+(k==='NUTRI'?'Работа один на один. Твой дневник разбирает нутрициолог.':'Тренер ведёт тебя лично.')+' Можно начать без подписки PLUS.</p>'+
      bookingView(k)+'<h2>Как вы работаете</h2><dl class="offer-includes">'+['Знакомство','Программа','Обратная связь'].map((title,i)=>
        '<div><dt>'+e(title)+'</dt><dd>'+e(x.content[i])+'</dd></div>').join('')+'</dl>'+
      muted('Тестовая цена. Условия и дату старта предстоит согласовать со специалистом.'+(demo?' В демо деньги не списываются.':''));
  }
  const heroCopy=league?'Питание и тренировки с двумя специалистами':x.title;
  const art=detailCover({art:x.pic,eyebrow:league?'Групповой сезон · до 10 участников':'Авторский сезон',title:league?'RESET LEAGUE':k+' 28',note:heroCopy});
  const service=[
    ['Твой план на старте','Тренер и нутрициолог учитывают твою цель, расписание, оборудование и время на готовку.'],
    ['Питание и тренировки','Меню, рецепты и замены продуктов. План занятий с пояснениями по технике.'],
    ['Раз в неделю','Разбор того, что получилось. Если неделя изменилась, попроси специалиста заменить ужин или занятие.'],
    ['Команда и итог','Поддержка группы и совместные задания по желанию. На финише — личный отчёт и выбор следующей цели.']
  ];
  return art+'<div class="offer-price"><strong>'+num(amount)+' ₽</strong><small>28 дней · '+(k==='DUO'?'за двоих':'за человека')+' · разовая оплата</small></div>'+
    (demo?muted('Демо на этом устройстве. Деньги не списываются.'):'')+bookingView(k)+
    (league?'<h2>С чем помогут</h2><dl class="offer-includes">'+service.map(([t,s])=>'<div><dt>'+t+'</dt><dd>'+s+'</dd></div>').join('')+'</dl>':x.content.map(v=>'<div class="item">'+I('check')+'<b>'+e(v)+'</b></div>').join(''))+
    (league?muted('Предлагаемый состав сезона. Дату, специалистов, объём обратной связи и условия возврата организатор подтвердит до продажи.'):'');
}

function weekView(){
 const w=RitmHome.week(S,weekly);
 return head('Моя неделя')+muted(w.caption+'. Учитываются сохранённые действия по плану. Частичная тренировка может иметь другой зачёт.')+
 '<div class="logic-week">'+w.days.map(({date})=>{
 const items=(S.history||[]).filter(a=>a.day===date);
 return '<section class="card"><h2>'+e(friendlyDay(date))+'</h2>'+(items.length?items.map(a=>'<div class="logic-done">'+I('check',18)+'<span>'+e(labels[a.kind]||a.kind)+'</span><small>'+e(readableDuration(a.minutes))+'</small></div>').join(''):muted(date>S.day?'Ещё впереди':'Нет сохранённых действий'))+'</section>';
 }).join('')+b('История занятий','go:training-settings','linebtn full')+b('Настроить цель недели','go:seasonplan','textbtn full');
}
function profile() {
 const link=(target,title,note,icon)=>RitmUI.linkRow('go:'+target,title,note,icon,e,I);
 const section=(title,...links)=>RitmUI.section(title,'<div class="ritm-link-list">'+links.join('')+'</div>',e);
 return head(S.profile.name&&S.profile.name!=='Участник'?S.profile.name:'Мой профиль')+
 RitmUI.weekPanel(RitmHome.week(S,weekly),S.day,e)+
 section('Мои цели',link('dna-map','Условия занятий и питания','Время, место и предпочтения','target'),link('seasonplan','Цель недели','Как часто хочется заниматься','calendar-days'))+
 section('Результаты',link('week','Моя неделя','Дни и сохранённые действия','activity'),link('journalStats','Силовые результаты','Подходы, рабочий вес и объём','chart-no-axes-column'),link('activity-source','Активность и шаги','Источники записей','footprints'),link('checkin','Личная сверка','Замеры и удобство плана','list-checks'))+
 section('Программы и доступ',link('store','Мои программы','Активные программы и каталог','book-open'),link('settings','Настройки','Имя, приватность и доступ','settings'));
}
function serviceView(){
 const sku=Object.hasOwn(Catalog,detail)?detail:'RESET',x=Catalog[sku],order=orderFor(sku);
 if(!paidOrder(order))return head('Программа не подключена')+muted('Посмотри состав, срок и условия.')+b('Открыть условия','product:'+sku,'btn full');
 const brief=read('service-brief-'+order.ref),editing=read('service-edit-'+order.ref),food=['FOOD','NUTRI'].includes(sku),both=['RESET','DUO'].includes(sku);
 return '<div class="logic-service">'+head(x.featured||x.title,'Моя программа · 28 дней')+
 '<div class="logic-state">'+I('check',20)+'<span>'+(demo?'Учебная оплата подтверждена':'Оплата подтверждена')+'<small>Заявка '+e(order.ref)+'</small></span></div>'+
 '<section class="card"><small class="cap">'+(brief&&!editing?'Твои условия сохранены':'Первый шаг')+'</small><h2>'+(brief&&!editing?'Твои условия':'Расскажи, что тебе подходит')+'</h2>'+
 (brief&&!editing?'<p>'+e(brief)+'</p>'+muted(demo?'В демоверсии специалист не назначается. Здесь появятся согласованный план, дата старта и следующий разбор после подключения сопровождения.':'Назначение специалиста и индивидуальный план пока не подтверждены.')+b('Изменить условия','service-edit:'+sku,'linebtn'):muted('Коротко: цель, удобное время и что важно учесть. Это сохранится только на этом устройстве.')+'<label>Твои условия<textarea id="service-brief" maxlength="600" rows="4" placeholder="Например: два вечера в неделю, занятия дома">'+e(brief||'')+'</textarea></label>'+b('Сохранить условия','service-save:'+sku,'btn full')+(editing?b('Отменить изменение','service-cancel:'+sku,'textbtn full'):''))+'</section>'+
 '<section><h2>Самостоятельные действия</h2><p>Можно пользоваться своими записями. Это самостоятельные инструменты, а не назначение специалиста.</p>'+
 (!food?b('Открыть мои тренировки','go:journalTrain','linebtn full','dumbbell'):'')+(food||both?b('Открыть дневник питания','go:food','linebtn full','utensils'):'')+'</section>'+
 (sku==='RESET'&&demo?b('Учебные вопросы и ответы','go:league-support','linebtn full','message-circle'):'')+
 '<details><summary>Что входит в программу</summary><ul>'+x.content.map(t=>'<li>'+e(t)+'</li>').join('')+'</ul></details>'+b('Условия, оплата и возврат','product:'+sku,'textbtn full')+'</div>';
}
function seasonHistory(){
 const paid=orders().filter(o=>o.paid_kopeks>0);
 return head('История программ')+(paid.length?paid.map(o=>'<section class="card"><h2>'+e(Catalog[o.sku]?.featured||Catalog[o.sku]?.title||o.sku)+'</h2>'+muted(o.refunded_kopeks>=o.paid_kopeks?(demo?'Учебный возврат выполнен':'Оплата возвращена'):(demo?'Подключена в демо':'Программа подключена'))+b(paidOrder(o)?'Открыть программу':'Открыть условия',(paidOrder(o)?'service:':'product:')+o.sku,'linebtn')+'</section>').join(''):muted('Здесь появятся программы, которые ты подключишь.'))+b('Найти программу','go:store','linebtn full');
}
function recap() {
  const w=RitmHome.week(S,weekly), contacts=new Set((S.feed||[]).filter(a=>a.person!==S.profile.id&&a.to_me&&a.at>=S.server_time-604800).map(x=>x.person)).size;
  return head('Неделя в движении','RITM RECAP')+'<div class="recap-art"><span class="wordmark">ritm.</span><div class="metric"><div class="big">'+w.percent+'<em>%</em></div>'+RitmHome.ring(w.percent)+'</div><p>'+e(w.caption)+'</p></div>'+
    muted('Ответы от друзей за 7 дней · '+contacts+'. В общей карточке виден только итог твоего плана.')+
    b('Поделиться карточкой','share-recap','btn full','share-2')+b('Скачать PNG','download-recap','textbtn full');
}
function settingsView(){const n=read('notifs')||{};return head('Настройки')+field('nickname','Имя в круге',S.profile.name,'text','maxlength="30"')+b('Сохранить имя','rename','linebtn')+'<h2>Уведомления</h2>'+[['pulse','Новый импульс и ответ'],['duel','Дуэли'],['season','Экспертный сезон'],['report','Отчёт недели']].map(([k,v])=>'<label class="checks"><input type="checkbox" data-pref="'+k+'" '+(n[k]!==false?'checked':'')+'>'+v+'</label>').join('')+'<p class="hint">Настройки ленты на этом устройстве. Системные push для PULSE требуют отдельного согласия.</p>'+(demo?muted('На GitHub Pages работает демо на этом устройстве. Серверные уведомления и восстановление доступны в полной версии.'):'<div class="row">'+b('Включить push','pushon','linebtn')+b('Отключить push','pushoff','linebtn')+'</div><h2>Доступ к профилю</h2>'+b('Получить одноразовый код','getcode','linebtn')+(code?'<p class="safe">'+e(code)+'</p>':'')+field('recovery','Код восстановления','','password','autocomplete="off"')+b('Восстановить','restore','linebtn'))+hapticSetting()+b('Приватность действий','go:privacy','choice')+(demo?b('Сбросить демонстрацию','resetask','choice','rotate-ccw'):'');}
function notificationsView(){const pref=read('notifs')||{},notes=pref.pulse!==false?choice.noticeRows():[];if(pref.pulse!==false)(S.feed||[]).filter(x=>x.person!==S.profile.id).slice(0,4).forEach(x=>notes.push([x.to_me?'Друг ответил своим делом':'Друг уже в движении',(x.name||'Друг')+' · '+labels[x.kind],'pulse']));const duel=S.games.find(g=>g.mode==='duel'&&g.active);if(pref.duel!==false&&duel)notes.push(['Дуэль идёт','Открой счёт и историю своих дней.','game:'+duel.id]);if(pref.report!==false&&weekly().total)notes.push(['Доступен RITM RECAP','Посмотри, какие дела вошли в неделю.','recap']);if(pref.season!==false&&demo)notes.push(['Сезоны открыты для просмотра','Демонстрационная витрина FOOD, RESET и DUO.','store']);return head('Уведомления')+(notes.length?notes.map(([t,m,k])=>'<button class="choice" data-a="'+e(k.startsWith('choice-open:')||k.startsWith('game:')?k:'go:'+k)+'"><span>'+e(t)+'<br><small>'+e(m)+'</small></span>'+I('chevron-right')+'</button>').join(''):muted('Пока новых событий нет.'))+b('Настроить','go:settings','linebtn');}
function renderMisc(){switch(view){
 case 'activity-source':return head('Активность и шаги')+
   (window.webkit?.messageHandlers?.ritmSteps
     ? '<section class="card step-source"><h2>Шаги с iPhone</h2>'+muted('Показания за сегодня остаются на устройстве.')+b('Открыть шагомер','device-steps','btn full','footprints')+'</section>'
     :    '<section class="card step-source"><div class="source-symbol">'+I('footprints',32)+'</div><h2>Шаги не подключены</h2>'+muted('Сейчас источник активности — таймер прогулки и записи, внесённые вручную. Время прогулки сохраняется в истории.')+'</section>')+
   walkingHistory()+RitmUI.group('Записи активности','ritm-actions',[
     b('Записать прогулку вручную','jr-log:walk','btn full','plus'),b('Открыть историю','go:training-settings','linebtn full','activity'),
   ]);
 case 'recover':return head('Восстановить профиль')+muted('Введи одноразовый код, сохранённый в настройках профиля.')+field('recovery','Код восстановления','','password','autocomplete="off"')+b('Восстановить','restore','btn full')+b('Назад','back','textbtn full');
 case 'settings':return settingsView();case 'notifications':return notificationsView();
 case 'checkin':if(!S.season)return head('Личные измерения')+muted('Сначала выбери цель сезона. Измерения добровольные и видны только тебе.')+b('Настроить личный план','go:seasonplan');else{const z=S.season,w=Math.min(4,Math.floor((z.elapsed+1)/7));return head('Личная сверка','Твой прогресс')+muted(z.metric)+'<div class="card"><p>В начале · '+e(z.baseline??'Пропущено')+'</p><p>Цель · '+e(z.target??'Не задана')+'</p></div>'+z.checkins.map(x=>'<p>Неделя '+x.week+' · '+e(x.actual??'Без замера')+' · удобство '+x.ease+'/5</p>').join('')+(w?field('value',z.metric+' (по желанию)','','number','min="0" max="'+z.max+'"')+field('ease','Удобство плана, от 1 до 5',3,'number','min="1" max="5"')+b('Сохранить неделю '+w,'check:'+w):muted('Первая сверка откроется на седьмой день.'));}
 case 'seasonplan':{const d=S.dna||{},goal=S.season?.plan.focus||d.goal,strength=goal==='Стать сильнее',unit=strength?'повторения':goal==='Питание в будни'?'дни из 5':'дни из 7',range='min="0" step="1" max="'+(strength?300:goal==='Питание в будни'?5:7)+'"';return head('Персональный план')+muted(S.season?'День '+S.season.day+' из 28. Цель и исходная точка закреплены за сезоном.':d.goal||'Выбери условия личного сезона.')+field('days','Дней плана в неделю',S.season?.plan.days||5,'number','min="2" max="7"')+(S.season?'':field('base','В начале · '+unit+' (по желанию)','','number',range)+(strength?field('comp','Упражнение и нагрузка','','text','maxlength="100"'):''))+field('target','Цель · '+unit+' (по желанию)',S.season?.target??'','number',range)+'<p class="hint">'+e(S.season?.metric||((d.goal==='Стать сильнее')?'Повторения одного упражнения при одинаковой нагрузке':(d.goal==='Питание в будни'?'Будни с запланированной едой из пяти':'Активные дни из семи')))+'</p>'+b('Сохранить план','startseason','btn full')+b('Тренировки моего плана','go:train','linebtn');}
 case 'privacy':return head('Приватность')+muted('Цели, ограничения и замеры личные. Вид действия открывается кругу при твоём согласии. Скрыть опубликованное дело можно и позже.')+(S.history||S.actions).filter(x=>x.shared).map(x=>'<div class="item">'+e(labels[x.kind])+' · '+new Date(x.at*1000).toLocaleDateString('ru-RU')+b('Скрыть','hide:'+x.id,'linebtn','eye-off')+'</div>').join('')+b('Управление кругом','go:pulse','linebtn');
 case 'share':{const g=S.games.find(x=>x.id===detail);if(!g?.token)return head('Приглашение закрыто');let url=demo?window.ritmDemo.openFriend(g.token):new URL('?invite='+encodeURIComponent(g.token),location.href).href;return head(socialEventName(g)+' · приглашение','PULSE')+muted(socialEventRule(g))+(g.proposed?muted(meetingTime(g.proposed)):'')+rewardLine(g.reward)+muted(demo?'В этой демоверсии открой приглашение за второго участника на том же устройстве.':'Ссылка действует сутки и открывает гостевой вход.')+field('inviteurl','Ссылка',url,'text','readonly')+(demo?b('Открыть за друга','asguest','btn full','users'):b('Поделиться приглашением','sharelink','btn full','send'));}
 case 'invite':{
   const info=guestInfo||{},title=socialEventName(info),deadline=info.expires?meetingTime(info.expires):'';
   return head((info.name||'Друг')+' приглашает: '+title.toLowerCase(),'PULSE')+muted(socialEventRule(info))+rewardLine(info.reward)+
     (info.proposed?'<section class="card"><h2>'+e(meetingTime(info.proposed))+'</h2><p>Время встречи указано по Москве (UTC+3).</p></section>':'')+
     (deadline?muted('Принять приглашение можно до '+deadline+'.'):'')+
     (info.open&&!info.member?'<h2>Твоё действие</h2>'+muted('Выбираешь и выполняешь ты. Действие друга может быть другим.')+activityChoices('gamekind',gameKind)+b('Принять приглашение','join','btn full')+b('Отклонить','decline','textbtn'):
       muted(info.member?'Ты уже участвуешь в этом событии.':'Приглашение закрыто или все места заняты.')+(info.member&&info.game?b('Открыть это событие','game:'+info.game,'btn full'):b('К моим событиям','finishinvite','linebtn full')));
 }
 case 'invitation':return head('Вход по приглашению')+field('invtext','Ссылка или код приглашения','','text','placeholder="Вставь ссылку друга"')+b('Открыть','readinvite')+b('Назад','back','textbtn');
 case 'tech':return head('Техника и варианты','RITM TRAIN')+'<div class="card"><h3>'+e(work(detail).title)+'</h3><p>'+e(work(detail).cue)+'</p></div>'+muted('Учебное видео и индивидуальную адаптацию добавит тренер после проверки. Пока используй свою знакомую программу.')+b('Другой блок','go:train','linebtn')+b('Направление тренера','expert:train','linebtn');
 case 'ai':return head('Подстроить план','RITM AI · деморежим')+muted('Подбор по правилам из демонстрационного каталога. Объяснение появится при выборе.')+[['10 минут','timehelp'],['Сегодня не могу тренироваться','rest'],['Что есть дома?','homefood'],['Вернуться после паузы','comeback'],['Заменить упражнение','alttrain']].map(([t,k])=>b(t,k,'choice','sparkles')).join('')+b('Интерес к премиальному AI','interest:ai:plus','linebtn');
 case 'confirm':return head(confirm==='reset'?'Сбросить демо?':'Выйти из круга?')+muted(confirm==='reset'?'Удалятся демонстрационные отметки и заявки на этом устройстве.':'Друзья перестанут видеть твои действия в этом круге.')+b('Подтвердить','confirmed','btn')+b('Отмена','back','linebtn');
 case 'name':return head('Как тебя называть?','Профиль')+field('startname','Твоё имя',S.profile.name,'text','maxlength="30" autocomplete="given-name"')+b('Продолжить','named','btn full')+b('Назад','back','textbtn full');
 default:return head('Твой день')+b('На главную','go:today');
 }}
const journals=createJournal({ownPanel,formOf,I,foodOverview,state:()=>S,write,route,draw,e,b,field,head,muted,read,save,nonce,notice});
let picked = null;
const openChoice = () => (S.choices||[]).find(c=>c.role==='guest' && c.token && !c.selected && !c.expired);
const panelButton=(action,cls,html)=>'<button class="'+cls+'" data-a="'+e(action)+'">'+html+'</button>';
function dayPlan(){
 const unfinished=S.workouts.find(w=>w.status==='active'),currentEnrollment=S.solo?.[programs.current()]?.enrollment_id,completed=S.workouts.filter(w=>w.status!=='active'&&w.day===S.day&&(!currentEnrollment||w.enrollment_id===currentEnrollment)).sort((a,b)=>(b.finished_at||b.started)-(a.finished_at||a.started))[0];
 const preferred=programs.current()||programs.recommended(), goal=S.dna?.goal;
 let w=work(preferred==='walk'||goal==='Больше движения'?'walk':preferred==='strength'?'strength':'studio');
 if(w.gear==='Есть инвентарь'&&S.dna?.gear==='Без оборудования')w=work('studio');
 const minutes=Math.max(1,Math.min(time,w.mins));
 let movement={action:'work:'+w.id+':'+minutes,image:w.pic,title:w.title,kind:w.id==='walk'?'Прогулка':'Самостоятельное занятие',minutes};
 if(unfinished){const current=Workouts.find(x=>x.id===unfinished.catalog);movement={action:'go:journalTrain',image:current?.pic||'edition/strength',title:unfinished.title,kind:'Продолжить',minutes:Math.round((unfinished.planned_seconds||0)/60),active:true,workoutId:unfinished.id};}
 else if(completed){movement={action:'session-history:'+completed.id,image:Workouts.find(x=>x.id===completed.catalog)?.pic||'edition/strength',title:completed.title,kind:'Уже сохранено',minutes:0,completed:true,workoutId:completed.id};}
 const meal=currentDinner(weekMenu().filter(m=>m.mins<=time));
 const food=meal&&{action:'meal:'+meal.id,image:meal.pic,title:meal.name,kind:'Питание',minutes:meal.mins};
 const steps=unfinished?[movement,...(food?[food]:[])]:food&&(goal==='Питание в будни'||completed)?[food,movement]:[movement,...(food?[food]:[])];
 return steps.map((item,i)=>({...item,caption:item.completed?'Уже сохранено сегодня':item.active?'Продолжить начатое':(i&&steps[0].active?'После занятия · ':i&&!steps[0].completed?(steps[0].minutes+item.minutes<=time?'Затем · ':'На выбор · '):'')+item.kind+' · '+item.minutes+' мин'}));
}
function planSummary(steps){
 if(steps.some(step=>step.active))return 'Когда закончишь начатое';
 const total=steps.reduce((sum,step)=>sum+step.minutes,0);
 if(total>time)return 'Одно дело на выбор';
 return steps.length+' '+formOf(steps.length,'дело','дела','дел')+' · '+total+' мин';
}
function planRows(steps){
 return steps.map(s=>panelButton(s.action,'planline',photo(s.image)+'<span><small>'+e(s.caption)+'</small><b>'+e(s.title)+'</b></span>'+I('chevron-right',20))).join('');
}
function walkingHistory(){
 const days=Array.from({length:7},(_,i)=>{
   const date=new Date(Date.parse(S.day+'T12:00:00Z')-(6-i)*86400000);
   const key=date.toISOString().slice(0,10);
   const minutes=S.history.filter(a=>a.day===key&&a.kind==='walk').reduce((n,a)=>n+Number(a.minutes||0),0);
   return {name:date.toLocaleDateString('ru-RU',{weekday:'short',timeZone:'UTC'}),minutes};
 });
 const peak=Math.max(...days.map(d=>d.minutes));
 if(!peak)return '';
 return '<section class="source-days"><h2>Прогулки за 7 дней</h2><div class="walk-week">'+days.map(d=>
   '<span><b>'+e(num(d.minutes))+'</b><i style="--pct:'+100*d.minutes/peak+'%"></i>'+e(d.name)+'</span>').join('')+
   '</div><p>Время прогулок в минутах по записям дневника.</p></section>';
}
function exactToday(){
 const progress=RitmHome.week(S,weekly), entries=(S.food_log||[]).filter(x=>x.day===S.day);
 const factor=x=>x.unit==='portion'?Number(x.quantity||0):Number(x.grams||0)/100;
 const kcal=Math.round(entries.reduce((n,x)=>n+x.kcal*factor(x),0));
 const steps=dayPlan(),next=steps[0],later=steps.slice(1).filter(x=>!x.completed),unfinished=(S.workouts||[]).find(w=>w.status==='active');
 const completed=(S.history||[]).filter(a=>a.day===S.day),open=openChoice();
 const date=new Date(S.day+'T12:00:00Z').toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
 const title=unfinished?unfinished.title:next?.title||'Выбери первое действие';
 const action=unfinished?'go:journalTrain':next?.action||'go:train';
 const note=unfinished?(unfinished.steps?.find(step=>step.status==='next')?.title||'Прогресс сохранён'):next?.caption||'Тренировка, прогулка или питание — в удобном темпе.';
 const cta=unfinished?'Продолжить':next?.completed?'Посмотреть результат':next?.kind==='Питание'?'Открыть рецепт':'Открыть занятие';
 const metric=(a,t,v,n)=>panelButton(a,'logic-metric','<small>'+e(t)+'</small><strong>'+e(v)+'</strong><span>'+e(n)+'</span>');
 return '<div class="exact day-center logic-today"><header class="day-meta today-heading"><div><small>'+e(date)+'</small><h1>Сегодня</h1></div>'+b(time+' мин','quicktime','chip','clock')+'</header>'+
 panelButton(action,'today-next','<span class="next-content"><small>'+(unfinished?'Занятие не завершено':next?.completed?'Сделано сегодня':'Твой следующий шаг')+'</small><strong>'+e(title)+'</strong><span>'+e(note)+'</span></span>'+photo(unfinished?(unfinished.catalog==='walk'?'walk-park':'home/training'):next?.image||'home/training','','next-photo')+'<span class="next-cta">'+I('arrow-right',18)+e(cta)+'</span>')+
 RitmUI.group('Быстрые действия','logic-quick ritm-options',[
   b('Записать еду','food-add','linebtn','plus'),b('Уже позанимался','log-completed','linebtn','check'),
 ])+
 '<section><div class="day-metrics">'+metric('go:training-settings','SMART TRAIN',num(completed.filter(x=>['walk','move'].includes(x.kind)).reduce((n,x)=>n+Number(x.minutes||0),0))+' мин','Открыть историю')+metric('go:food','SMART FOOD',kcal?num(kcal)+' ккал':'Пока нет записей',entries.length?entries.length+' '+formOf(entries.length,'запись','записи','записей'):'Добавь первый приём пищи')+'</div></section>'+
 '<section>'+panelButton('go:pulse','invitebar',(open?face({id:open.owner,name:open.name}):I('users',24))+'<span><small>PULSE</small><b>'+e(open?open.name+' ждёт твоего выбора':'Пригласи друга')+'</b><small>'+e(open?'Выбери одно из двух действий для друга':'Выбор действия или дружеская дуэль')+'</small></span>')+'</section>'+
 RitmUI.weekPanel(progress,S.day,e)+
 (completed.length?'<section><div class="between"><h2>Сделано сегодня</h2>'+b('История','go:training-settings','textbtn')+'</div>'+completed.map(a=>'<div class="logic-done">'+I('check',18)+'<span>'+e(a.task&&a.task!==a.kind&&!a.task.startsWith('workout:')?a.task:labels[a.kind]||'Действие')+'</span><small>'+e(readableDuration(a.minutes))+'</small></div>').join('')+'</section>':'')+
 (later.length?'<section class="day-follow"><div><h2>Ещё одно дело</h2><small>'+e(planSummary(steps.filter(x=>!x.completed)))+'</small></div>'+planRows(later)+'</section>':'')+
 '<section><h2>'+(orders().some(paidOrder)||programs.current()?'Мои программы':'Хочешь поддержки?')+'</h2>'+(programs.active()||programCard('RESET'))+'</section></div>';
}
function exactPulse(){
 const circles=S.games.filter(g=>g.mode==='circle');
 const friends=Array.from(new Map(circles.flatMap(g=>g.participants).filter(p=>p.id!==S.profile.id).map(p=>[p.id,p])).values());
 const friend=p=>panelButton('homeperson:'+p.id,'xfriend','<span class="friendring">'+face(p)+'</span><b>'+e(p.name||'Друг')+'</b>');
 const choices=(S.choices||[]),open=choices.filter(c=>!c.completed&&!c.expired);
 const needs= open.filter(c=>c.role==='guest'&&!c.selected||c.role==='owner'&&c.selected);
 const ongoing=open.filter(c=>!needs.includes(c));
 const activeGames=S.games.filter(g=>(g.active||g.mode==='duel'&&!g.starts&&g.invite_open)&&(!g.proposed||g.proposed>=S.server_time)&&(g.mode!=='relay'||!g.participants.some(p=>p.id!==g.host&&p.days.length)));
 const pendingGames=activeGames.filter(g=>g.mode==='relay'&&g.host!==S.profile.id);
 const choiceCard=c=>{
   const chosen=c.options.find(o=>o.id===c.selected),owner=c.role==='owner';
   const title=owner?(chosen?'Друг выбрал твоё дело':'Ждём выбора друга'):chosen?'Твой выбор отправлен':(c.name||'Друг')+' просит выбрать';
   const note=chosen?chosen.title+' · '+c.minutes+' мин':c.options.map(o=>o.title).join(' или ')+' · '+c.minutes+' мин';
   const state=chosen?(owner?'Выполни дело и отметь результат.':'Ждём отметку о выполнении.'):(owner?'Отправь приглашение другу. Выполнять будешь ты.':'Выполнять будет '+(c.name||'друг')+'.');
   const preview=!owner&&!chosen?'<div class="quick-choice">'+c.options.map((o,i)=>panelButton('choice-preview:'+c.id+':'+i,'quick-option',I(o.kind==='walk'?'footprints':o.kind==='food'?'utensils':'activity',20)+'<span>'+e(o.title)+'<small>'+e(c.minutes)+' мин</small></span>')).join('')+'</div>':'';
   const action=owner&&chosen?'Открыть действие':chosen?'Открыть выбор':owner?'Открыть приглашение':'Выбрать дело';
   const person=owner?S.profile:{id:c.owner,name:c.name||'Друг'};
   return '<article class="pulse-card pulse-request'+(needs.includes(c)?' needs-response':'')+'" data-scroll-key="choice-'+e(c.id)+'"><div class="pulse-identity">'+face(person)+'<div><small class="pulse-card-type">'+I(chosen?'check':'zap',16)+' CHOICE</small><h3>'+e(title)+'</h3></div></div>'+(preview||'<p class="pulse-card-main">'+e(note)+'</p>')+'<p class="pulse-card-status">'+e(state)+'</p>'+b(action,'choice-open:'+c.id,'pulse-card-action','chevron-right')+'</article>';
 };
 const gameCard=g=>{
   const me=g.participants.find(p=>p.id===S.profile.id),rival=g.participants.find(p=>p.id!==S.profile.id);
   let note=g.proposed?meetingTime(g.proposed):g.mode==='circle'?g.participants.length+' участника · общая цель за 7 дней':g.mode==='relay'?(g.host===S.profile.id?'Ждём ответа друга':'Твоё дело ещё не отмечено'):g.starts?(me?.days.length||0)+' : '+(rival?.days.length||0)+' · '+(me?.days.includes(S.day)?'Сегодня засчитано':'Твоё действие: '+labels[me?.kind]):'Ждём принятия приглашения';
   const action=g.proposed?'Открыть встречу':({duel:'Открыть дуэль',circle:'Открыть круг',relay:'Открыть эстафету',team:'Открыть команду',week:'Открыть неделю'})[g.mode]||'Открыть приглашение';
   const score=g.mode==='duel'&&g.starts&&me&&rival?duelScore(g):'';
   if(score)note=!g.active?'Дуэль завершена':me?.days.includes(S.day)?'Сегодня засчитано':'Твоё дело: '+(labels[me?.kind]||'выбранное действие').toLowerCase();
   return '<article class="pulse-card" data-scroll-key="game-'+e(g.id)+'">'+(score||'<h3>'+e(socialEventName(g)+(rival&&g.mode!=='circle'?' · '+(rival.name||'друг'):''))+'</h3>')+'<p class="pulse-card-status">'+e(note)+'</p>'+b(action,'game:'+g.id,'pulse-card-action','chevron-right')+'</article>';
 };
 const closedChoices=choices.filter(c=>c.completed||c.expired),closedGames=S.games.filter(g=>!activeGames.includes(g));
 const historyRows=closedChoices.map(c=>'<button type="button" class="choice-history__row" data-a="choice-open:'+e(c.id)+'">'+I(c.completed?'check-check':'clock',24)+'<span class="choice-history__copy"><b>'+e(choice.status(c))+'</b><small>'+e((c.role==='owner'?'Твоё дело':c.name||'Друг')+' · '+(c.options.find(o=>o.id===c.selected)?.title||'Выбор не сделан'))+'</small></span>'+I('chevron-right',18)+'</button>').join('')+closedGames.map(gameCard).join('');
 const latest=S.feed.filter(a=>a.person!==S.profile.id).slice(0,8);
 const waiting=needs.length+pendingGames.length,participating=ongoing.map(choiceCard).join('')+activeGames.filter(g=>!pendingGames.includes(g)).map(gameCard).join('');
 const section=(title,content)=>'<section class="pulse-section" aria-label="'+e(title)+'"><h2>'+e(title)+'</h2><div class="pulse-cards">'+content+'</div></section>';
 return '<div class="exact logic-pulse"><header class="pulse-heading"><div class="pulsetitle"><h1>PULSE</h1>'+RitmVisual.pulseTrace+'</div><p>Дела и поддержка друзей</p></header>'+
 (friends.length?'<div class="friends" aria-label="Твои друзья">'+friends.map(friend).join('')+panelButton('go:arena','xfriend invite-friend','<span class="friendring">'+I('plus',24)+'</span><b>Позвать</b>')+'</div>':'')+
 (waiting?section('Твой следующий шаг',needs.map(choiceCard).join('')+pendingGames.map(gameCard).join('')):'')+
 (participating?section('В процессе',participating):!waiting?RitmUI.emptyState('Начни с одного друга',
   'Попроси выбрать дело для тебя или предложи дружескую дуэль.','','pulse-empty',e):'')+
 b('Создать приглашение','go:arena','btn full','plus')+
 '<div class="pulse-more"><details data-disclosure-key="pulse-history"><summary>История приглашений</summary><div class="pulse-cards">'+(historyRows||muted('Завершённые приглашения появятся здесь.'))+'</div></details>'+
 '<details data-disclosure-key="circle-activity"><summary>Последние дела друзей</summary><div class="pulse-cards">'+latest.map(a=>'<article class="pulse-card" data-scroll-key="activity-'+e(a.action)+'"><h3>'+e(a.name||'Друг')+'</h3><p class="pulse-card-status">'+e(labels[a.kind]||'Дело')+' · '+e(eventTime(a.at))+'</p>'+b('Открыть профиль','homeperson:'+a.person,'pulse-card-action','chevron-right')+'</article>').join('')+(!latest.length?muted('Здесь будут дела, которыми друзья поделились с кругом.'):'')+'</div></details>'+
 b('Настроить поддержку друзей','context:social','textbtn full','settings')+'</div></div>';
}

let themeFilter='Все';
function trainingOverview(){
 const tracks=Workouts.filter(w=>themeFilter==='Все'||w.theme===themeFilter),active=journals.active();
 const resume=active?RitmUI.section('Начатое занятие',RitmUI.resumeWorkoutBar({
   name:active.title,subtitle:active.mode==='timed'?'Таймер':active.steps.find(x=>x.status==='next')?.title||'Подходы сохранены',
   picture:photo(active.catalog==='walk'?'walk-park':'home/training','','session-photo'),
   elapsed:journals.duration(journals.elapsed(active)),paused:active.mode==='timed'&&active.resumed_at==null,
 },I,e),e):'';
 const themes=['Все',...new Set(Workouts.map(w=>w.theme))];
 const filters=RitmUI.group('Направление занятий','themechips ritm-options',
   themes.map(name=>b(name,'rp-filter:'+name,'chip '+(name===themeFilter?'on':''),'',name===themeFilter)));
 const diary=RitmUI.group('Действия дневника','ritm-actions',[
   b('История тренировок','go:training-settings','linebtn full'),
   b('Записать выполненное','jr-log:','textbtn full'),
 ]);
 const list=tracks.map(w=>row({art:w.pic,kicker:w.id==='walk'?'Прогулка с таймером':w.id==='strength'?'Свой план с подходами':'Своя разминка с таймером',title:w.title,note:w.mins+' мин · '+w.gear,action:'work:'+w.id+':'+w.mins})).join('');
 return '<div class="refplus training-overview">'+RitmMedia.hero('training-hero',
   head('Тренировки')+muted('Свой план, движение и прогресс.'),'traininghero')+
   resume+RitmUI.section('Выбрать занятие',filters+'<div class="ritm-link-list training-list">'+list+'</div>'+
     b('Подобрать по времени и месту','go:training-library','linebtn full'),e)+
   RitmUI.section('Дневник',diary,e)+
   RitmUI.section('Программы и помощь',b('Программы и личное сопровождение','go:store','linebtn full','book-open'),e)+'</div>';
}
function foodQuantityLabel(record){
 return record.unit==='portion'?num(record.quantity)+' '+(Number.isInteger(record.quantity)?formOf(record.quantity,'порция','порции','порций'):'порции'):num(record.grams)+' г';
}
// Search the current user's diary only. The existing repeat command owns portion and save.
function previousMeals(day,query=''){
 const normalize=value=>value.trim().toLocaleLowerCase('ru').replace(/ё/g,'е');
 const words=normalize(query).split(/\s+/);
 const seen=new Set();
 return S.food_log.filter(r=>r.day<=day).sort((a,b)=>b.day.localeCompare(a.day)).filter(r=>{
   const name=normalize(r.title);
   const id=JSON.stringify([name,r.unit,r.recipe_id,r.kcal,r.protein,r.fat,r.carbs]);
   if(!words.every(w=>name.includes(w))||seen.has(id))return false;
   seen.add(id);return true;
 });
}
let foodRequest=null, foundProducts=[];
function productFromOFF(hit){
 const n=hit.nutriments||{}, values=['energy-kcal','proteins','fat','carbohydrates'].map(k=>n[k+'_100g']);
 if(typeof hit.product_name!=='string'||!hit.product_name.trim()||!/^\d{8,14}$/.test(hit.code))return null;
 if(!values.every((v,i)=>Number.isFinite(v)&&v>=0&&v<=(i?100:1000)))return null;
 const [kcal,protein,fat,carbs]=values.map(v=>Math.round(v*100)/100);
 return {title:hit.product_name.trim().slice(0,80),code:hit.code,kcal,protein,fat,carbs};
}
let nextSearch=0;
async function lookupProducts(){
 const input=$('#meal-search'),results=$('#meal-hits'),query=input.value.trim();
 if(query.length<2){input.focus();results.innerHTML=muted('Введи хотя бы две буквы.');return;}
 if(Date.now()<nextSearch){results.innerHTML=muted('Повтори поиск через несколько секунд.');return;}
 nextSearch=Date.now()+6000;
 foodRequest?.abort();
 const request=foodRequest=new AbortController(),timer=setTimeout(()=>request.abort(),10000);
 const manual=b('Добавить вручную','jr-meal:','linebtn full','plus');
 results.innerHTML=muted('Ищем в Open Food Facts…');
 try{
   const url=new URL('https://search.openfoodfacts.org/search');
   url.search=new URLSearchParams({q:query,page_size:'10',fields:'code,product_name,nutriments'});
   const response=await fetch(url,{signal:request.signal,credentials:'omit',referrerPolicy:'no-referrer'});
   if(!response.ok)throw Error();
   const data=await response.json();
   if(request!==foodRequest||!results.isConnected)return;
   foundProducts=data.hits.map(productFromOFF).filter(Boolean);
   results.innerHTML='<small><a href="https://world.openfoodfacts.org/data" target="_blank" rel="noopener noreferrer">Open Food Facts · ODbL</a> · на 100 г. Сверь значения с упаковкой.</small>'+
    (foundProducts.map((r,i)=>'<button type="button" class="ritm-link-row" data-a="off-pick:'+i+'">'+I('plus',18)+'<span><strong>'+e(r.title)+'</strong><small>'+r.code+' · '+r.kcal+' ккал<br>Б '+r.protein+' г · Ж '+r.fat+' г · У '+r.carbs+' г'+'</small></span>'+I('chevron-right',16)+'</button>').join('')||muted('Нет продуктов с полными КБЖУ.'))+manual;
 }catch{
   if(request===foodRequest&&results.isConnected)results.innerHTML=muted('Каталог недоступен. Проверь сеть или внеси данные с упаковки.')+manual;
 }finally{clearTimeout(timer);}
}
document.addEventListener('input',event=>{
 const input=event.target;
 if(input.id!=='meal-search')return;
 foodRequest?.abort();foodRequest=null;foundProducts=[];
 const results=$('#meal-hits'),query=input.value.trim();
 if(!query){results.replaceChildren();return;}
 if(!S.food_log.length){results.replaceChildren();return;}
 const matches=previousMeals(input.dataset.day,query).slice(0,8);
 results.innerHTML=matches.map(r=>'<button type="button" class="ritm-link-row" data-a="jr-repeat-meal:'+e(r.id)+'">'+
   I('plus',18)+'<span><strong>'+e(r.title)+'</strong><small>'+e(foodQuantityLabel(r))+' · '+Math.round(r.kcal*nutrientFactor(r))+
   ' ккал · '+e(r.category||'Без категории')+'</small></span>'+I('chevron-right',16)+'</button>').join('')||
   muted('В твоём дневнике такого блюда пока нет.')+b('Добавить вручную','jr-meal:','linebtn full','plus');
});
function foodOverview(day=S.day){
 const entries=S.food_log.filter(r=>r.day===day),totals=RitmFood.totals(entries),t=['kcal','protein','fat','carbs'].map(k=>totals[k]),energy=t[1]*4+t[2]*9+t[3]*4;
 const goal=Number(read('energy-goal'))||0;
 const bars=['Белки','Жиры','Углеводы'].map((name,i)=>{const n=Math.round(energy?t[i+1]*[4,9,4][i]*100/energy:0);return '<div><span>'+name+' <b>'+Math.round(t[i+1])+' г</b> · '+n+'%</span><i style="--w:'+n+'%;--c:'+['#d5fc53','#dcad80','#92adc9'][i]+'"></i></div>'}).join('');
 const calendar='<div class="food-date">'+RitmUI.dateButton(day,S.day,I,e)+
   (day!==S.day?b('Сегодня','jr-today','linebtn'):'')+'</div>';
 const add=b('Добавить съеденное','jr-meal:','btn full','plus');
 const recent=previousMeals(day).slice(0,6);
 const search='<div class="meal-search"><input type="search" maxlength="80" autocomplete="off" id="meal-search" aria-label="Поиск блюд и продуктов" placeholder="'+(recent.length?'Найти блюдо или продукт':'Название продукта')+'" data-day="'+e(day)+'" aria-controls="meal-hits">'+b('Искать в Open Food Facts','off-search','linebtn full','search')+'<div id="meal-hits" aria-live="polite"></div></div>';
 const mealArt=r=>{
   const id=new Map([['Овсянка с ягодами','edition/oat'],['Курица с киноа','edition/chick'],['Лосось с овощами','food-hero']]).get(r.title);
   return id?photo(id,'','meal-thumb'):'<span class="meal-thumb">'+I('utensils',22)+'</span>';
 };
 const repeatButton=r=>'<button type="button" data-a="jr-repeat-meal:'+e(r.id)+'">'+I('plus',18)+'<span>'+e(r.title)+'<small>'+foodQuantityLabel(r)+'</small></span></button>';
 const repeat=recent.length?'<section class="repeat-meals"><h2>Записать ещё раз</h2><div class="recent-items">'+recent.slice(0,2).map(repeatButton).join('')+'</div>'+
   (recent.length>2?'<details><summary>Другие недавние блюда</summary><div class="recent-items">'+recent.slice(2).map(repeatButton).join('')+'</div></details>':'')+'</section>':'';
 const summary='<section class="nutri" aria-label="Записанное питание"><span class="kcal" style="--energy:'+Math.min(100,goal?t[0]*100/goal:0)+'%"><strong>'+Math.round(t[0])+'</strong>'+ (goal?'из '+goal+' ккал':'ккал в дневнике')+'</span><span class="nutribars"><small>Доля энергии из БЖУ</small>'+bars+'</span></section>';
 return '<div class="refplus food-diary">'+RitmMedia.hero('food-hero',
   head('Питание','SMART FOOD')+muted('Дневник и меню'),'foodhero')+foodTabs('diary')+
 RitmUI.daySelector({date:day,today:S.day,calendar,marked:new Set(S.food_log.map(r=>r.day)),action:'jr-food-day',escape:e})+
 (entries.length?summary+'<div class="food-entry">'+add+'</div>':
   RitmUI.emptyState('За этот день ещё нет записей','Добавь съеденное по этикетке или выбери порцию из рецепта.',add,'food-empty',e))+
 search+ '<h2>Приёмы пищи</h2>'+['Завтрак','Обед','Перекус','Ужин',...(entries.some(r=>!r.category)?['Без категории']:[])].map(k=>{
   const rows=entries.filter(r=>(r.category||'Без категории')===k),sum=RitmFood.totals(rows).kcal;
   return '<section class="food-meal-group"><header><h3>'+e(k)+'</h3><span>'+(rows.length?Math.round(sum)+' ккал':'Нет записей')+'</span>'+b('Добавить','jr-meal:'+(k==='Без категории'?'':k),'textbtn','plus')+'</header>'+
   rows.map(r=>'<button class="food-record" data-a="meal-edit:'+e(r.id)+'">'+mealArt(r)+'<span><b>'+e(r.title)+'</b><small>'+foodQuantityLabel(r)+'</small></span><em>'+Math.round(r.kcal*nutrientFactor(r))+' ккал</em>'+I('chevron-right',18)+'</button>').join('')+'</section>';
 }).join('')+repeat+'<nav class="foodlinks" aria-label="Планирование питания">'+b('Что приготовить','food-section:week','linebtn full','utensils')+b('Список покупок','food-section:cart','linebtn full','shopping-basket')+'</nav>'+
 '<div class="food-goal">'+b(goal?'Изменить цель · '+num(goal)+' ккал':'Задать цель по калориям','energy-settings','textbtn')+'</div></div>';
}

const screens={week:weekView,service:serviceView,'session-history':()=>journals.session(detail),'activity-history':()=>journals.activity(detail),'workout-log':journals.manualForm,'training-library':trainingLibrary,'training-settings':trainingSettings,'food-tools':foodTools,journalTrain:journals.train,journalFood:journals.food,journalStats:journals.stats,choice:()=>choice.detail(detail),'choice-compose':choice.composer,today:exactToday,food:journals.food,pulse:exactPulse,arena,profile,intro,dna,'dna-map':dnaMap,action:actionScreen,setup,game,meal,train:trainingOverview,work:workout,experts,expert,store:programs.list,plus:programs.plus,solo:()=>programs.detail(detail),product,recap};
const lifecycle=demo?createRitmLifecycle({read,save,route,draw,b,e,I,label,muted,head,num,price:Catalog.RESET.price,participantName:()=>S.profile.name||'Участник',hasSeat:seatActive,renewal:()=>S.demo_renewal}):null;
if(lifecycle)Object.assign(screens,{'season-story':seasonHistory,'next-season':lifecycle.offer,'league-desk':lifecycle.desk,'league-review':()=>lifecycle.review(detail),'league-support':lifecycle.support});
let lastPulseSource='',offerObserver;
function draw(){if(!S)return;
 if(offlineJournal){document.body.dataset.screen='journalTrain';$('#head').textContent='ritm. · Дневник без сети';$('#nav').innerHTML='';$('#content').innerHTML=journals.train();return;}const root=['today','train','pulse','food','store'],ballot=view==='choice'&&choice.isBallot(detail)&&stack.length===0,first=ballot||['intro','name','dna','invite','invitation','recover'].includes(view);
 document.body.classList.toggle('home-active',view==='today');
 document.body.dataset.screen=view;
 document.body.classList.toggle('choice-ballot',ballot);
 $('#head').innerHTML=first?'<div class="home-brand"><span class="home-wordmark">ritm.</span>'+(demo?'<span class="home-demo">Демо</span>':'')+'</div>'+(ballot?label('PULSE / CHOICE'):''):RitmHome.header(S,homeHelpers());
 $('#content').innerHTML='<div class="screen">'+(!root.includes(view)&&!first&&!(view==='journalTrain'&&S.workouts.some(w=>w.status==='active'))?b('Назад','back','back','arrow-left'):'')+(screens[view]?screens[view]():renderMisc())+'</div>';
 RitmMedia.mount($('#content'));
 const bar=$('#nav');
 if(first)bar.replaceChildren();
 else if(!bar.childElementCount)bar.innerHTML=RitmUI.nav(navs,activeTab(),I);
 else {
   const current='go:'+activeTab();
   for(const tab of bar.querySelectorAll('button')){
     const selected=tab.dataset.a===current;
     tab.classList.toggle('active',selected);
     if(selected)tab.setAttribute('aria-current','page');
     else tab.removeAttribute('aria-current');
   }
 }
 if(view==='store'&&'IntersectionObserver' in window){
   const firstOffer=document.querySelector('#content [data-a^="product:"]');
   if(firstOffer){offerObserver?.disconnect();offerObserver=new IntersectionObserver(([entry])=>{
     if(entry.isIntersecting){expose('offers');offerObserver.disconnect();}
   });offerObserver.observe(firstOffer);}
 }else offerObserver?.disconnect();
 if(view==='today'||view==='pulse'){const id=incoming()?.source;if(id&&id!==lastPulseSource)document.querySelector('.home-pulse')?.classList.add('pulse-arrived');lastPulseSource=id||'';}
 document.title='ritm. · '+(navs.find(x=>x[0]===view)?.[1]||'Твой ритм');
}
function redrawPreservingContext(){
 const root=document.getElementById('content'),y=scrollY;
 const open=Array.from(root.querySelectorAll('details')).filter(node=>node.open).map(node=>node.dataset.disclosureKey||node.id||node.querySelector('summary')?.textContent);
 const focused=root.contains(document.activeElement)?document.activeElement:null;
 const focusKey=focused?.dataset.a,focusId=focused?.id;
 const anchor=Array.from(root.querySelectorAll('[data-scroll-key]')).find(node=>{const rect=node.getBoundingClientRect();return rect.bottom>0&&rect.top<innerHeight;});
 const anchorKey=anchor?.dataset.scrollKey,anchorTop=anchor?.getBoundingClientRect().top;
 draw();
 for(const node of root.querySelectorAll('details'))node.open=open.includes(node.dataset.disclosureKey||node.id||node.querySelector('summary')?.textContent);
 const focus=focusId?document.getElementById(focusId):focusKey?Array.from(root.querySelectorAll('[data-a]')).find(node=>node.dataset.a===focusKey):null;
 focus?.focus({preventScroll:true});
 requestAnimationFrame(()=>{
   const same=anchorKey?Array.from(root.querySelectorAll('[data-scroll-key]')).find(node=>node.dataset.scrollKey===anchorKey):null;
   scrollTo(0,same?y+same.getBoundingClientRect().top-anchorTop:y);
 });
}
function readQuestionnaire(){
 try{
   const value=JSON.parse(sessionStorage.getItem(key('onboarding')));
   return Number.isInteger(value?.step)&&(value.mode==='quick'?quickQuestions:DnaSteps)[value.step]&&value.draft?value:null;
 }catch{return null;}
}
function finishOnboarding(){save('entered',true);stack=[];route('today','',false);}
function clearInvite(){pendingGuest=null;guestInfo=null;const u=new URL(location.href);u.searchParams.delete('invite');history.replaceState(null,'',u);}
async function seasonSave(){const existing=S.season,d=S.dna||{},plan=existing?{...existing.plan}:{focus:d.goal||'Регулярность тренировок',duration:Number(d.minutes)||20,place:d.place||'Дома',equipment:d.gear||'Без оборудования',adaptation:'Подойдёт привычная нагрузка',food_for:'Для себя',cooking:'15 минут',budget:d.budget||'Важна доступная цена'};plan.days=Number($('#days').value);let v=id=>$(id)?.value?Number($(id).value):null;
await write('season',{plan,comparison:existing?existing.comparison:($('#comp')?.value||''),baseline:existing?existing.baseline:v('#base'),target:v('#target')});save('days',plan.days);notice('Условия сезона сохранены.');route('profile');}
async function handle(id){const [cmd,...args]=id.split(':'),v=args.join(':');if(!['complete','time','short','kind','workdone'].includes(cmd))pendingWorkout=null;if(cmd.startsWith('jr-'))return journals.act(cmd,v);if(cmd.startsWith('choice-'))return choice.handle(cmd,v,detail);if(lifecycle&&cmd.startsWith('life-'))return lifecycle.handle(cmd,v);switch(cmd){
 case 'off-search':void lookupProducts();return;
 case 'off-pick':{
   const item=foundProducts[Number(v)];
   if(item&&$('#meal-search'))journals.catalogFood(item,$('#meal-search').dataset.day);
   return;
 }
 case 'device-steps':window.webkit?.messageHandlers?.ritmSteps?.postMessage('today');return;
 case 'go':if(v==='store'&&view!=='store')programs.filter('reset');if(view==='choice'||view==='choice-compose')choice.clearAddress();if(v==='today'&&view==='intro')save('entered',true);route(v);if(v==='pulse')heartbeat();break;
 case 'sheetclose':document.getElementById('home-sheet')?.close();break;
 case 'quicktime':showHomeTime();break;
 case 'homeplan':showHomePlan();break;
 case 'homeinvite':{
   const available=S.games.find(g=>g.mode==='circle'&&g.token&&g.invite_open);
   const id=available?.id||(await write('create',{mode:'circle',kind:'move'})).game;
   route('share',id);break;
 }
 case 'homeperson':{
   const member=RitmHome.people(S).find(p=>p.person===v);
   if(!member){notice('Участник вышел из круга.');break;}
   const action=member.source?'Последнее дело · '+labels[member.kind]+' · '+RitmHome.relative(member.at,S.server_time):'Пока нет новых дел, открытых кругу.';
   homeSheet(member.name||'Участник',muted(action)+'<div class="sheet-links">'+(member.source&&!member.answered?b('Ответить своим делом','memberreply:'+member.person,'','zap'):'')+b('Открыть круг','game:'+member.game,'','users')+'</div>');break;
 }
 case 'quick-minutes':case 'quick-place':{
   const k=cmd==='quick-minutes'?'minutes':'place';
   if(!quickQuestions.find(q=>q[0]===k)[2].includes(v))break;
   if(view!=='dna'){draft={...S.dna};formMode='quick';step=0;}
   draft[k]=v;if(view==='dna')draw();else route('dna');break;}
 case 'entry-food':{draft={goal:'Питание в будни'};formMode='quick';save('entry-return',v==='recipes'?{view:'food-tools',detail:'recipes'}:{view:'food',detail:''});await finishPersonalPlan();if(v!=='recipes'){await journals.act('jr-today','');await journals.act('jr-meal','');}break;}
 case 'quick-plan':
   if(!draft.goal||!draft.minutes||(!['Питание в будни','Больше движения'].includes(draft.goal)&&!draft.place))break;
   step=quickQuestions.length-1;await finishPersonalPlan();break;
 case 'start-goal':
   if(!quickQuestions[0][2].includes(v))break;
   expose('start');draft={...(view==='dna'?draft:S.dna),goal:v};formMode='quick';step=0;if(view==='dna')draw();else route('dna');break;
 case 'back':back();break;case 'start':expose('start');if(['product','service','solo','work'].includes(view))save('entry-return',{view,detail});draft={...S.dna};formMode='quick';step=0;route('dna');break;
 case 'named':{const name=$('#startname').value.trim();if(!name)throw Error('Введи имя для друзей.');await write('profile',{name,goal:S.profile.goal||'Регулярное движение',barrier:S.profile.barrier||'Мало времени',program:S.profile.program||'Своя программа'});draft={...S.dna};formMode='quick';step=0;route('dna');break;}
 case 'editdna':{
   const saved=readQuestionnaire();
   formMode=saved?(saved.mode||'full'):'full';step=saved?.step||0;draft={...(saved?.draft||S.dna)};
   if(draft.limit?.startsWith('Свои: ')){draft.custom=draft.limit.slice(6);draft.limit='Указать свои';}
   route('dna');break;
 }
 case 'dna-later':sessionStorage.setItem(key('onboarding'),JSON.stringify({step,mode:formMode,draft,paused:true}));save('entered',true);route('today');notice('К анкете можно вернуться из профиля.');break;case 'dnaopt':draft[questions()[step][0]]=v;draw();break;case 'dnaback':step=Math.max(0,step-1);draw();break;
 case 'dnaskip':delete draft[questions()[step][0]];delete draft.custom;step++;draw();break;
 case 'dnanext':{let k=questions()[step][0];if(!draft[k]&&!questions()[step][3])throw Error('Выбери подходящий ответ.');if(k==='limit'&&draft[k]==='Указать свои'){let cust=$('#customLimit')?.value.trim();if(!cust)throw Error('Введи продукты или пропусти вопрос.');draft.limit='Свои: '+cust.slice(0,110);}
 if(step<questions().length-1){step++;draw();}else{await finishPersonalPlan();}break;}
 case 'pickinline':{const c=openChoice();if(c&&c.options.some(o=>o.id===v)){picked={id:c.id,option:v};draw();document.querySelector('[data-a="pickinline:'+v+'"]')?.focus({preventScroll:true});}break;}case 'voteinline':{const c=openChoice();if(c&&picked?.id===c.id){await write('choice_vote',{token:c.token,option:picked.option});picked=null;draw();}break;}case 'demo-start':if(demo){await seed();finishOnboarding();}break;case 'open-demo':location.assign('https://sandovich.github.io/ritm-pulse/athletic/meeting/');break;
 case 'demomenu':if(!demo)break;document.body.classList.remove('home-active');document.body.dataset.screen='demo';$('#content').innerHTML=head('Демонстрационный режим')+muted('Два тестовых профиля хранятся в этом браузере. Заполненный пример показывает учебную неделю. Данные независимы от серверного пилота.')+b('Подготовить пример и открыть Сегодня','demo-start','choice','play')+b('Переключить участника','switchdemo','choice','users')+b('Пройти подбор заново','go:intro','choice')+b('Сбросить демонстрацию','resetask','choice','rotate-ccw')+b('Назад','redraw','linebtn');break;
 case 'redraw':draw();break;case 'switchdemo':location.assign(window.ritmDemo.openFriend());break;
 case 'time':time=Number(v);save('available',{day:S.day,minutes:time});draw();const sheet=document.getElementById('home-sheet');if(sheet?.open){if(sheet.dataset.picker==='quick'){sheet.close();document.querySelector('[data-a=quicktime]')?.focus();}else{showHomePlan();sheet.querySelector('[data-a="time:'+time+'"]')?.focus({preventScroll:true});}}break;case 'timehelp':time=10;taskKind='move';route('action');notice('Выбран короткий блок на 10 минут.');break;
 case 'rest':taskKind='food';privateAction=true;route('food');notice('Сегодня можно выбрать дело по питанию.');break;
 case 'context':{
  const keys=v==='training'?['place','gear','level']:['team','motivation'];
  const fields=DnaSteps.filter(([k])=>keys.includes(k)).map(([k,title,opts])=>'<label>'+e(title)+'<select data-preference="'+k+'"><option value="">Выбери вариант</option>'+opts.map(x=>'<option '+(S.dna?.[k]===x?'selected':'')+'>'+e(x)+'</option>').join('')+'</select></label>').join('');
  homeSheet(v==='training'?'Условия занятий':'Поддержка друзей',fields+b('Сохранить','context-save','btn full'));break;}
 case 'context-save':{
  const fields=document.querySelectorAll('dialog[open] [data-preference]'),data={...S.dna};
  for(const field of fields)if(field.value)data[field.dataset.preference]=field.value;
  await write('dna',{data});if([...fields].some(f=>f.dataset.preference==='gear'&&f.value))save('equip',['Без оборудования','Есть инвентарь'].includes(data.gear)?data.gear:'Все');
  document.querySelector('dialog[open]')?.close();draw();break;}
 case 'energy-settings':homeSheet('Моя дневная цель',field('energy-goal','Цель, ккал',read('energy-goal')||'','number','min="1"')+b('Сохранить','save-energy','btn full'));break;case 'save-energy':{const value=Number(document.getElementById('energy-goal')?.value);if(!Number.isInteger(value)||value<=0)throw Error('Введи положительное целое число.');save('energy-goal',value);draw();break;}case 'meal-edit':await journals.act('jr-edit',v);break;case 'food-section':if(view!=='food-tools'||detail!==v)route('food-tools',v);break;case 'rp-filter':themeFilter=v;redrawPreservingContext();break;case 'train-place':trainingPlace=v;draw();break;
 case 'author-series':programs.filter('reset');programs.filter('format','Авторские программы');route('store');break;
 case 'catalog-quick':programs.filter('reset');if(v==='Бесплатные')programs.filter('price','Бесплатно');else if(v!=='Все')programs.filter('format',v);draw();document.querySelector('[data-a="'+CSS.escape(id)+'"]')?.focus({preventScroll:true});break;
 case 'food-offers':programs.filter('reset');programs.filter('goal','Питание');route('store');break;
 case 'food-settings':homeSheet('Предпочтения питания',foodPreferences());break;
 case 'food-save':{
  const host=document.querySelector('dialog[open]')||document, limit=host.querySelector('#pref-limit').value;
  if(limit==='Выбери вариант')throw Error('Выбери вариант в поле исключений.');
  const data={...S.dna,food:host.querySelector('#pref-food').value,budget:host.querySelector('#pref-budget').value};
  if(limit==='Нет исключений')delete data.limit;else data.limit=limit==='Другие или несколько'?'Свои: требуется согласование':limit;
  await write('dna',{data});save('food-reviewed',true);document.querySelector('#home-sheet')?.close();draw();break;}
 case 'pair-meal':portions=2;route('meal',v);break;
 case 'dinner':save('dinner-today',{id:v,day:S.day});route('food-tools','week');notice('Блюдо выбрано на сегодня.');break;
 case 'homefood':qPantry=true;route('food-tools','recipes');break;case 'alttrain':route('train');notice('Выбери знакомый вариант под своё оборудование.');break;
 case 'comeback':return handle('work:walk:5');
 case 'action':if(v==='walk')return handle('work:walk:'+time);if(v==='move')return handle('work:studio:'+time);activeGame='';reply=null;taskKind=v||'move';privateAction=true;route('action');break;
 case 'pulse-reply':if(incoming())return handle('respond');homeSheet('Ответы друзей',muted('Когда кто-то из твоего круга поделится делом, здесь можно будет ответить своим.')+b('Пригласить друга в круг','homeinvite','linebtn full','users'));break;
 case 'memberreply':case 'respond':{const i=cmd==='memberreply'?RitmHome.people(S).find(p=>p.person===v&&p.source&&!p.answered):incoming();if(!i)throw Error('Открытых импульсов пока нет.');reply={source:i.source,game:i.game};activeGame='';privateAction=false;taskKind=(S.dna?.goal==='Питание в будни')?'food':'move';route('action');break;}
 case 'kind':if(taskKind!==v)pendingWorkout=null;taskKind=v;draw();break;case 'short':time=5;draw();notice('Выбрана короткая версия.');break;
 case 'complete':{const isAnswer=Boolean(reply),gameId=detail||activeGame;if(!S.profile.goal&&!S.games.length&&!programs.current()&&!orders().some(o=>personalOffer(o.sku))){route('name');notice('Сначала сохрани профиль или прими приглашение.');break;}
 if(taskKind==='food'&&!allows(recipe(recipeChoice)))throw Error('Выбери блюдо с подходящим составом.');
 const visibility=($('#visible')?.checked||reply)?'circle':'private';const out=await write('done',{kind:taskKind,minutes:time,task:taskKind==='food'?recipe(recipeChoice).name:taskKind,visibility,...(pendingWorkout?{training:pendingWorkout}:{}),variant:time<=5?'alternative':'original',...(reply||{}),...(gameId?{game:gameId}:{})});
 pendingWorkout=null;reply=null;activeGame='';privateAction=true;save('entered',true);
 if(gameId){
   if(stack.at(-1)?.[0]==='game'&&stack.at(-1)?.[1]===gameId)back();
   else{history.replaceState({...history.state,view:'game',detail:gameId,y:0},'');route('game',gameId,false);}
 }else route('today');
 if(isAnswer){document.querySelector('.home-pulse')?.classList.add('pulse-sent');heartbeat();}notice('Действие сохранено.');break;}
 case 'setup':route('setup',v);break;case 'together':route('setup','together');break;case 'gamekind':gameKind=v;if(view==='setup')rememberEventDraft();else if(view==='invite'&&history.state?.ritm)history.replaceState({...history.state,context:captureRouteContext()},'');redrawPreservingContext();break;
 case 'create-mode':{if(view!=='setup')break;rememberEventDraft();const eligible=eventReady();if(!eligible.ok)throw Error(eligible.note);const mode={team:'circle',week:'duel',together:'circle'}[arenaMode]||arenaMode;const res=await write('create',{mode,kind:gameKind,proposed:arenaMode==='together'?meetingTimestamp(calendarSlot):null,...(['duel','week'].includes(arenaMode)&&duelReward.trim()?{reward:duelReward.trim()}:{})});const createdMode=arenaMode;route('share',res.game);save('event-draft-'+createdMode,null);break;}
 case 'create':{const r=await write('create',{mode:v,kind:'move'});route('share',r.game);break;}
 case 'game':case 'circle':route('game',v);break;case 'play':{const g=S.games.find(x=>x.id===v);taskKind=g.participants.find(x=>x.id===S.profile.id).kind;reply=null;activeGame=v;privateAction=true;route('action',v);break;}
 case 'share':route('share',v);break;case 'asguest':location.assign($('#inviteurl').value);break;
 case 'sharelink':await shareText('RITM · приглашение',$('#inviteurl').value);break;case 'invitation':route('invitation');break;
 case 'readinvite':{let t=$('#invtext').value.trim();if(t.includes('://')){const query=new URL(t).searchParams;if(query.has('choice')){await choice.initialize(query);break;}t=query.get('invite');}if(!t)throw Error('Нужен код приглашения.');pendingGuest=t;guestInfo=await api('/api/invite?token='+encodeURIComponent(t));route('invite');break;}
 case 'join':{const result=await write('join',{token:pendingGuest,kind:gameKind});const accepted=result.game||guestInfo?.game;clearInvite();finishOnboarding();route(accepted?'game':'pulse',accepted||'');notice('Приглашение принято. Здесь ваши правила и следующий шаг.');break;}
 case 'decline':await write('decline',{token:pendingGuest});clearInvite();finishOnboarding();break;case 'finishinvite':clearInvite();finishOnboarding();break;
 case 'cheer':{const x=S.feed.find(y=>y.circle===args[0]&&y.action===args[1]);await write('cheer',{circle:x.circle,action:x.action,on:!x.cheered});draw();break;}
 case 'leave':confirm=v;route('confirm');break;case 'resetask':confirm='reset';route('confirm');break;
 case 'confirmed':if(confirm==='reset'){await window.ritmDemo.reset();return;}await write('leave',{game:confirm});route('pulse');break;
 case 'mealtype':mt=v;foodView='recipes';redrawPreservingContext();break;case 'foodview':route('food-tools',v);break;case 'pantry':qPantry=!qPantry;draw();break;
 case 'match':pantry=$('#ingredients').value.trim();draw();break;case 'favfilter':onlyFav=!onlyFav;draw();break;
 case 'meal':route('meal',v);break;case 'portions':portions=Math.min(8,Math.max(1,portions+Number(v)));draw();break;
 case 'fav':{let f=read('favs')||[];save('favs',f.includes(v)?f.filter(x=>x!==v):[...f,v]);draw();break;}
 case 'cartadd':{if(!recipe(v)||!allows(recipe(v)))break;const cart=RitmFood.addRecipe(read('cart'),v,portions);for(const [name,,unit]of recipe(v).ing)delete cart.removed[name+'|'+unit];save('cart',cart);notice('Ингредиенты добавлены в покупки.');break;}
 case 'weekcart':{save('cart',RitmFood.rebuildCart(read('cart'),selectedFoodIdeas()));route('food-tools','cart');notice('Покупки из меню обновлены.');break;}
 case 'idea-toggle':{if(!recipe(v)||!allows(recipe(v)))break;const chosen=selectedFoodIdeas();if(chosen[v])delete chosen[v];else chosen[v]=1;save('food-ideas',chosen);draw();break;}
 case 'idea-quantity':{const chosen=selectedFoodIdeas(),id=args[0];if(chosen[id]){chosen[id]=Math.min(8,Math.max(1,chosen[id]+Number(args[1])));save('food-ideas',chosen);draw();}break;}
 case 'cart-check':case 'cart-remove':{const cart=RitmFood.normaliseCart(read('cart'));if(cmd==='cart-check')cart.checked[v]=!cart.checked[v];else cart.removed[v]=true;save('cart',cart);draw();break;}
 case 'cart-restore':{const cart=RitmFood.normaliseCart(read('cart'));cart.removed={};save('cart',cart);draw();break;}
 case 'recipe-eaten':{const m=recipe(v);if(!m||!allows(m))break;const values=RitmFood.recipeNutrition(m,nutrientFoods);if(!values.available)throw Error('Для этого рецепта пока нет полного расчёта. Добавь фактический продукт по этикетке.');route('food');journals.recipeFood({title:m.name,unit:'portion',quantity:1,recipe_id:m.id,category:m.type,...Object.fromEntries(['kcal','protein','fat','carbs'].map(k=>[k,values[k]]))},S.day);break;}case 'cartclear':homeSheet('Очистить список покупок?',b('Очистить список','cart-empty','btn full')+b('Оставить продукты','sheetclose','textbtn full'));break;case 'cart-empty':save('cart',{});document.querySelector('#home-sheet')?.close();draw();break;
 case 'mealaction':reply=null;privateAction=true;recipeChoice=v;taskKind='food';activeGame='';route('action');break;
 case 'gear':save('equip',v);draw();break;
 case 'history-kind':historyKind=v;redrawPreservingContext();break;
 case 'train-duration':trainingDuration=Number(v);draw();break;
 case 'work':{if(journals.active()){route('journalTrain');notice('Продолжи начатое занятие.');break;}const [id,duration]=v.split(':'),w=work(id);route('work',w.id+':'+(Number(duration)||w.mins));break;}
 case 'work-start':{const minutes=Number($('#work-minutes')?.value),plan=($('#work-plan')?.value||'').split(/\n/).map(x=>x.trim()).filter(Boolean);if(!Number.isInteger(minutes)||minutes<1||minutes>120)throw Error('Выбери длительность от 1 до 120 минут.');if(v==='strength'&&!plan.length)throw Error('Добавь хотя бы одно знакомое упражнение из своего плана.');save('work-duration-'+v,minutes);await journals.startCatalog(v,minutes,plan);break;}
 case 'session-history':route('session-history',v);break;
 case 'activity-history':route('activity-history',v);break;
 case 'tech':route('tech',v.split(':')[0]);break;
 case 'solo-restart':if(!Object.hasOwn(SoloPlans,v))break;await write('solo-select',{plan:v,restart:true});save('entered',true);return handle('solo-next:'+v);
 case 'solo':if(Object.hasOwn(SoloPlans,v))route('solo',v);break;
 case 'solo-start':if(!Object.hasOwn(SoloPlans,v))break;
   await write('solo-select',{plan:v});save('entered',true);stack=[['today','']];return handle('solo-next:'+v);
 case 'solo-next':if(!Object.hasOwn(SoloPlans,v))break;
   if(v==='kitchen'){mt='Ужин';foodView=read('food-reviewed')||S.dna?.limit?'recipes':'week';onlyFav=false;qPantry=false;portions=1;route('food-tools',foodView);}
   else return handle('work:'+v);
   break;
 case 'expert-recipes':route('food-tools','recipes');break;case 'expert':route('expert',v);break;case 'product':route('product',v);expose('offers');break;
 case 'service':route('service',v);break;
 case 'service-edit':{const o=orderFor(v);if(!paidOrder(o))throw Error('Программа не подключена.');save('service-edit-'+o.ref,true);draw();break;}
 case 'service-cancel':{const o=orderFor(v);if(o)save('service-edit-'+o.ref,false);draw();break;}
 case 'service-save':{const o=orderFor(v),text=$('#service-brief')?.value.trim();if(!paidOrder(o))throw Error('Программа не подключена.');if(!text)throw Error('Добавь несколько слов о своих условиях.');save('service-brief-'+o.ref,text.slice(0,600));save('service-edit-'+o.ref,false);draw();notice('Условия сохранены на устройстве.');break;}
 case 'log-completed':return journals.act('jr-log','');
 case 'food-add':route('food');await journals.act('jr-today','');return journals.act('jr-meal','');
 case 'book':if(!await expose('offers'))throw Error('Не удалось открыть предложение. Проверь связь и повтори.');await write('book',{sku:v});draw();notice(demo?'Демозаявка сохранена.':'Заявка сохранена.');break;
 case 'refund-review':{
   const order=orderFor(detail);
   if(demo&&paidOrder(order)&&Object.hasOwn(Catalog,detail)){
     homeSheet('Вернуть оплату?',muted((Catalog[detail].featured||Catalog[detail].title)+' · заявка '+order.ref)+b('Вернуть '+num((order.paid_kopeks-order.refunded_kopeks)/100)+' ₽ в демо','receipt:refund','btn full')+b('Оставить покупку','sheetclose','textbtn full'));
   }
   break;
 }
 case 'receipt':if(demo&&view==='product'){
   const order=orderFor(detail);
   if(!order)throw Error('Открой заявку на выбранный продукт.');
   S=await api('/demo/receipt',{kind:v,ref:order.ref});notice('');draw();
   const focusReceipt=()=>document.querySelector('.order-state')?.focus({preventScroll:true});
   const sheet=document.querySelector('#home-sheet[open]');
   if(sheet)sheet.addEventListener('close',focusReceipt,{once:true});
   else focusReceipt();
 }break;
 case 'renewal-review':if(demo&&S.demo_renewal&&!S.demo_renewal.refunded_at)homeSheet('Вернуть оплату второго сезона?',muted('Заказ первого сезона сохранится.')+b('Подтвердить учебный возврат','renewal:refund','btn full')+b('Оставить сезон','sheetclose','textbtn full'));break;
 case 'renewal':if(demo){S=await api('/demo/renewal',{kind:v});draw();notice(v==='paid'?'Учебная покупка второго сезона подтверждена.':'Учебный возврат второго сезона подтверждён.');}break;
 case 'interest':await write('interest',{role:args[0],kind:args[1]});draw();notice('Интерес к предложению сохранён.');break;
 case 'download-recap':await recapShare(true);break;case 'share-recap':await recapShare();break;case 'hide':await write('hide',{action:v});draw();break;case 'startseason':await seasonSave();break;
 case 'check':await write('checkin',{week:Number(v),ease:Number($('#ease').value),actual:$('#value').value===''?null:Number($('#value').value)});draw();notice('Личная сверка записана.');break;
 case 'rename':await write('profile',{name:$('#nickname').value,goal:S.profile.goal||'Регулярное движение',barrier:S.profile.barrier||'Мало времени',program:S.profile.program||'Своя программа'});draw();notice('Имя сохранено.');break;
 case 'getcode':code=(await api('/api/recovery/create',{nonce:nonce()})).code;draw();break;case 'restore':await api('/api/recovery/restore',{nonce:nonce(),code:$('#recovery').value});location.reload();break;
 case 'pushon':case 'pushoff':if(!('serviceWorker'in navigator)||!('PushManager'in window)||!isSecureContext)throw Error('Web Push требует HTTPS и поддерживаемый браузер.');if(cmd==='pushon'&&!S.push_key)throw Error('Доставка Web Push ещё не настроена организатором.');
 {const granted=cmd==='pushon'?await Notification.requestPermission():null;await navigator.serviceWorker.register('/sw.js');const reg=await navigator.serviceWorker.ready;let sub=await reg.pushManager.getSubscription();if(cmd==='pushon'){if(granted!=='granted')throw Error('Разрешение не предоставлено.');if(!sub)sub=await reg.pushManager.subscribe({applicationServerKey:Uint8Array.from(atob(S.push_key.replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0)),userVisibleOnly:true});await write('subscribe',{subscription:sub.toJSON()});}else if(sub){await write('unsubscribe',{endpoint:sub.endpoint});await sub.unsubscribe();}if(cmd==='pushon'){choice.pushEnabled();if(view==='choice')draw();}notice('Настройки уведомлений сохранены.');}break;
 }}
function stopTimer(){clearInterval(activeClock);activeSet=false;activeClock=null;}
async function shareText(t,text){if(navigator.share){await navigator.share({title:t,text});return;}try{await navigator.clipboard.writeText(text);notice('Скопировано.');}catch{notice('Можно скопировать текст вручную.');}}
async function recapShare(downloadOnly=false){const w=RitmHome.week(S,weekly),canvas=document.createElement('canvas');canvas.width=800;canvas.height=530;const ctx=canvas.getContext('2d');ctx.fillStyle='#101110';ctx.fillRect(0,0,800,530);ctx.fillStyle='#d5fc53';ctx.font='bold 70px Arial';ctx.fillText('ritm.',50,100);ctx.fillStyle='#f5f6f2';ctx.font='bold 46px Arial';ctx.fillText('Моя неделя',50,220);ctx.font='bold 76px Arial';ctx.fillText(w.percent+'%',50,337);ctx.font='27px Arial';ctx.fillText(w.caption,50,405);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));const file=new File([blob],'RITM-RECAP.png',{type:'image/png'});if(!downloadOnly&&navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:'RITM RECAP'});}else{const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(u),5000);notice('Карточка подготовлена.');}}
async function seed(){if(demo){const seeded=await api('/demo/seed',{});S=seeded.profile?seeded:await api('/api/me');}}
// The entry questionnaire is local. No account data or synthetic state is shown while SQLite opens.
let firstDraft=null;
function paintEntry(){
 document.body.dataset.screen='intro';
 $('#head').innerHTML='<div class="home-brand"><span class="home-wordmark">ritm.</span><span class="home-demo">Демо</span></div>';
 $('#content').innerHTML='<div class="screen">'+intro()+'</div>';
}
function chooseBeforeReady(action){
 const [cmd,value]=action.split(':');
 const field={'start-goal':'goal','quick-place':'place','quick-minutes':'minutes'}[cmd];
 if(!field||!quickQuestions.find(q=>q[0]===field)?.[2].includes(value))return false;
 if(field==='goal')firstDraft={};
 firstDraft[field]=value;
 paintEntry();
 document.querySelector('[data-a="'+CSS.escape(action)+'"]')?.focus({preventScroll:true});
 return true;
}
const saveLabels={'jr-set':'Сохраняем подход…','jr-food-save':'Сохраняем порцию…','choice-vote':'Отправляем выбор…'};
document.addEventListener('click',async ev=>{
 const el=ev.target.closest('[data-a]');if(!el)return;
 if(firstDraft&&!busy&&chooseBeforeReady(el.dataset.a))return;
 if(busy){
   // Opening the finish prompt is reversible. Keep this gesture while the clock or set write settles.
   if(el.dataset.a==='jr-finish' && (invokingButton?.dataset.a.startsWith('jr-clock:') || invokingButton?.dataset.a==='jr-set') && view==='journalTrain')
     finishAfterWrite=journals.active()?.id;
   return;
 }
 // Reselecting a root tab should not push another copy of it onto Back.
 if(el.closest('#nav') && el.dataset.a==='go:'+view && !document.querySelector('dialog[open]')){
   window.scrollTo(0,0);
   return;
 }
 busy=true;invokingButton=el;
 const pendingLabel=saveLabels[el.dataset.a];
 const caption=pendingLabel?(el.querySelector('span')||el):null, original=caption?.textContent;
 const indicator=setTimeout(()=>{
   if(!el.isConnected)return;
   el.setAttribute('aria-busy','true');
   el.disabled=true;
   if(caption)caption.textContent=pendingLabel;
 },180);
 try{
   if(!ready){notice('Открываем приложение…');document.querySelectorAll('.compact-start button').forEach(button=>button.disabled=true);await startup;if(!ready)return;}
   if(el.dataset.a!=='redraw')notice('');
   const sheet=el.closest('#home-sheet');
   await handle(el.dataset.a);
   if(sheet?.open&&!el.dataset.a.startsWith('time:'))sheet.close();
   if(view==='dna')sessionStorage.setItem(key('onboarding'),JSON.stringify({step,mode:formMode,draft}));

 }catch(err){finishAfterWrite=null;if(err.name!=='AbortError')notice(err.message||'Попробуй ещё раз.','error');}
 finally{
   invokingButton=null;clearTimeout(indicator);
   if(el.hasAttribute('aria-busy')){
     el.removeAttribute('aria-busy');el.disabled=false;
     if(caption)caption.textContent=original;
   }
   busy=false;
   const workout=finishAfterWrite;finishAfterWrite=null;
   if(workout && view==='journalTrain' && journals.active()?.id===workout)
     document.querySelector('[data-a="jr-finish"]')?.click();
 }
});
document.addEventListener('keydown',ev=>{
 const group=ev.target.closest?.('.choice-options[role="radiogroup"]');
 if(!group||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(ev.key))return;
 const options=[...group.querySelectorAll('button[role="radio"]:not(:disabled)')];
 const index=options.indexOf(ev.target);
 if(index<0)return;
 ev.preventDefault();
 options[(index+(['ArrowRight','ArrowDown'].includes(ev.key)?1:-1)+options.length)%options.length].click();
});
document.addEventListener('input',ev=>{if(ev.target.id==='duel-reward'){duelReward=ev.target.value;rememberEventDraft();}
 if(view==='setup'&&ev.target.id==='slot'){calendarSlot=ev.target.value;rememberEventDraft();updateEventPreview();}
 if(view==='dna'&&ev.target.id==='customLimit'){draft.custom=ev.target.value;sessionStorage.setItem(key('onboarding'),JSON.stringify({step,mode:formMode,draft}));}});
document.addEventListener('change',ev=>{if(view==='setup'&&ev.target.id==='slot'){calendarSlot=ev.target.value;rememberEventDraft();updateEventPreview();}});
document.addEventListener('input',ev=>{if(lifecycle&&view==='league-review'&&ev.target.id==='lc-editor')lifecycle.edit(detail,ev.target.value);});
document.addEventListener('change',ev=>{const el=ev.target;if(el.dataset.catalog){programs.filter(el.dataset.catalog,el.value);draw();document.querySelector('[data-catalog="'+el.dataset.catalog+'"]')?.focus();return;}if(el.id==='pulse-haptics')save('pulseHaptics',el.checked);if(el.id==='visible')privateAction=!el.checked;if(el.dataset.pref){let o=read('notifs')||{};o[el.dataset.pref]=el.checked;save('notifs',o);}});
async function init(){
 window.ritmDemo?.freshEntry?.then(fresh=>{
   if(fresh&&!S&&!ready&&view==='intro'&&!location.search&&!history.state&&!read('entered')&&!readQuestionnaire()&&$('.splash')){
     firstDraft={};paintEntry();performance.mark('ritm-entry');
   }
 }).catch(()=>{});
 try{S=await api('/api/me');performance.mark('ritm-state-ready');}
 catch(err){
   const saved=readOfflineWorkout();
   if(!saved||!err.networkDown)throw err;
   S=saved;offlineJournal=true;view='journalTrain';ready=true;draw();
   const reconnect=setInterval(async()=>{try{await api('/api/me');clearInterval(reconnect);location.reload();}catch{}},2500);
   return;
 }
 rememberWorkout();
 if(demo&&navigator.serviceWorker&&window.isSecureContext)navigator.serviceWorker.register('./offline.js').catch(()=>{});
 if(read('pending-sets')?.length)await journals.sync();
 if(!S.allocation)await write('allocate',{channel:pendingGuest||new URLSearchParams(location.search).has('choice')?'friend':new URLSearchParams(location.search).get('channel')||'direct'});const saved=read('available');time=(saved?.day===S.day?saved.minutes:null)||S.season?.plan.duration||Number(S.dna?.minutes)||20;
 const query=new URLSearchParams(location.search);
 if(await choice.initialize(query)){/* The invitation supplies the first screen for guests. */}
 else if(pendingGuest){try{guestInfo=await api('/api/invite?token='+encodeURIComponent(pendingGuest));view='invite';}catch(err){clearInvite();notice(err.message);}}
 else if(demo&&['season-story','league-desk'].includes(query.get('screen'))){await seed();save('entered',true);view=query.get('screen');stack=[['profile','']];}
 else if(['coach','nutritionist'].includes(query.get('screen'))){
   view='product';detail=query.get('screen')==='coach'?'TRAIN':'NUTRI';stack=[[read('entered')||S.profile.goal?'today':'intro',''],['store','']];expose('offers');
 }
 else if(['programs','plus'].includes(query.get('screen'))){
   view=query.get('screen')==='plus'?'plus':'store';
   stack=[[read('entered')||S.profile.goal?'today':'intro','']];
   if(view==='plus')stack.push(['store','']);
 }
 else if(demo&&query.get('screen')==='reset-league'){await seed();save('entered',true);view='product';detail='RESET';stack=[['today',''],['arena','']];}
 else if(demo&&new URLSearchParams(location.search).get('screen')==='today'){await seed();if(window.ritmDemo.reviewProfile&&!read('review-settings')){save('energy-goal',2000);const w=S.workouts.find(x=>x.status==='active');if(w)save('targets-'+w.id,{'Жим гантелей лёжа':3});save('review-settings',true);}save('entered',true);view=window.ritmDemo.reviewProfile&&query.get('feature')==='train'?'train':'today';if(query.get('feature')==='choice')choice.start();}
 else if(readQuestionnaire()&&!readQuestionnaire().paused){
   const saved=readQuestionnaire();formMode=saved.mode||'full';step=saved.step;draft=saved.draft;view='dna';
 }
 else if(read('entered')||S.profile.goal||programs.current()||orders().some(paidOrder)){view='today';}
 const r=history.state;if(r?.ritm){view=r.view;detail=r.detail;restoreRouteContext(r);if(view==='food-tools'&&detail)foodView=detail;stack=r.stack||[];}else history.replaceState({ritm:true,view,detail,stack:[...stack],depth:0,y:0},'');
 const early=firstDraft;firstDraft=null;
 ready=true;draw();
 if(early?.goal&&view==='intro'){
   expose('intro');expose('start');draft={...S.dna,...early};formMode='quick';step=0;route('dna');
   sessionStorage.setItem(key('onboarding'),JSON.stringify({step,mode:formMode,draft}));
 }
 performance.mark('ritm-interactive');if(r?.panel)restorePanel(r);if(r?.y)requestAnimationFrame(()=>scrollTo(0,r.y));if(view==='intro')expose('intro');
 setInterval(async()=>{if(busy||document.hidden||!['today','pulse','arena','game','notifications','choice'].includes(view)||document.activeElement?.matches('input,select,textarea'))return;try{const before=S,next=await api('/api/me');if(busy||S!==before)return;const sig=s=>JSON.stringify([s.day,s.feed,s.actions,s.games,s.pulse,s.choices,s.solo]);if(sig(S)!==sig(next)||(view==='today'&&Math.floor(S.server_time/60)!==Math.floor(next.server_time/60)&&!document.querySelector('dialog[open]'))){const previousSource=incoming()?.source;
 const updates=(next.choices||[]).filter(item=>{const old=(before.choices||[]).find(c=>c.id===item.id);return item.completed&&!old?.completed&&item.role==='voter'||item.selected&&!old?.selected&&item.role==='owner'||item.target&&!old&&item.role==='guest';});
 S=next;redrawPreservingContext();if(updates.length&&(read('notifs')||{}).pulse!==false){const item=updates[0];notice(item.completed?'Друг выполнил выбранный ход.':item.selected?'Друг выбрал твой ход.':'Друг просит выбрать ответный ход.');}if(incoming()?.source&&incoming().source!==previousSource)document.querySelector('.home-pulse')?.classList.add('pulse-arrived');}}catch{}},5500);
}
function readOfflineWorkout(){
 try{return JSON.parse(localStorage.getItem((window.ritmDemo?.reviewProfile?'ritmready64-ritm-review-active':'ritmready64-ritm-pilot-active')));}catch{return null;}
}
const startup=init().catch(err=>{firstDraft=null;$('#content').innerHTML=head('Не удалось открыть RITM')+muted(err.message)+'<button class="btn" id="retry">Попробовать ещё раз</button>';$('#retry').onclick=()=>location.reload();});
})();
