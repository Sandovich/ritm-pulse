const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');
const assert=require('node:assert/strict');
const base=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(base,'premium.js'),'utf8');
const choiceSource=fs.readFileSync(path.join(base,'assets/edition/choice.js'),'utf8');
function section(start,end){const a=source.indexOf(start),b=source.indexOf(end,a);assert.ok(a>=0&&b>a);return source.slice(a,b);}
function harness(seed={}){
 const storage={...seed},listeners={};let index=0,records=[{ritm:true,view:'pulse',detail:'',stack:[],y:0}],scroll=0;
 const context={console,Intl,Date,Map,Set,Number,JSON,Array,Math,CSS:{escape:v=>v},innerHeight:800,scrollY:0,
   document:{querySelector:()=>null,getElementById:()=>null},requestAnimationFrame:f=>f(),
   read:k=>structuredClone(storage[k]??null),save:(k,v)=>storage[k]=structuredClone(v),
   closePanels:()=>{},draw:()=>{},focusPageStart:()=>{},restorePanel:()=>{},
   scrollTo:(x,y)=>{scroll=y;context.scrollY=y;},
   history:{get state(){return records[index];},replaceState:r=>records[index]=structuredClone(r),pushState:r=>{records=records.slice(0,index+1);records.push(structuredClone(r));index++;},back:()=>{if(index){index--;listeners.popstate({state:records[index]});}},forward:()=>{if(index+1<records.length){index++;listeners.popstate({state:records[index]});}}}};
 context.window={addEventListener:(name,fn)=>listeners[name]=fn,scrollTo:context.scrollTo};
 vm.createContext(context);
 vm.runInContext("let S={server_time:1795860000,actions:[],feed:[]},view='pulse',detail='',stack=[],ready=true,arenaMode='duel',gameKind='move',calendarSlot='',duelReward='',pendingGuest=null,guestInfo=null,foodView='week'; const labels={move:'Тренировка',food:'Питание',walk:'Прогулка'};"+
   section("const eventModes=","const panelRestorers=")+section("const route=(name","\nconst opt=")+section('function circleContributions(g)','\nfunction arena()')+
   "globalThis.api={route,restoreRouteContext,eventDraft,eventReady,meetingTimestamp,circleContributions,rememberEventDraft,set:(v)=>{if(v.mode)arenaMode=v.mode;if(v.kind)gameKind=v.kind;if(v.slot!==undefined)calendarSlot=v.slot;if(v.reward!==undefined)duelReward=v.reward;if(v.actions)S.actions=v.actions;},restore:(r)=>{view=r.view;detail=r.detail;restoreRouteContext(r);},get:()=>({view,detail,...eventDraft()}),clock:()=>S.server_time};",context);
 return {context,api:context.api,storage,history:context.history,scroll:()=>scroll};
}
test('week → PULSE → relay → Back → Back restores week and its kind; Forward restores relay',()=>{
 const h=harness();h.api.route('setup','week');h.api.set({kind:'walk',reward:'Фильм'});h.api.rememberEventDraft();h.api.route('pulse');h.api.route('setup','relay');h.api.set({kind:'food'});h.api.rememberEventDraft();
 h.history.back();h.history.back();assert.equal(h.api.get().mode,'week');assert.equal(h.api.get().kind,'walk');assert.equal(h.api.get().reward,'Фильм');
 h.history.forward();h.history.forward();assert.equal(h.api.get().mode,'relay');assert.equal(h.api.get().kind,'food');
});
test('meeting date survives kind redraw, history restoration and a fresh JS context',()=>{
 const h=harness();h.api.route('setup','together');h.api.set({slot:'2026-11-29T10:00'});h.api.rememberEventDraft();h.api.set({kind:'walk'});h.api.rememberEventDraft();
 const record=structuredClone(h.history.state);h.api.route('pulse');h.history.back();assert.equal(h.api.get().slot,'2026-11-29T10:00');
 const reload=harness(h.storage);reload.api.restore(record);assert.equal(reload.api.get().mode,'together');assert.equal(reload.api.get().kind,'walk');assert.equal(reload.api.get().slot,'2026-11-29T10:00');
});
test('meeting cannot become an undated circle and timestamps have explicit Moscow offset',()=>{
 const h=harness();h.api.route('setup','together');assert.equal(h.api.eventReady().ok,false);h.api.set({slot:'2026-11-29T10:00'});assert.equal(h.api.meetingTimestamp('2026-11-29T10:00'),Date.parse('2026-11-29T07:00:00Z')/1000);assert.equal(h.api.eventReady().ok,true);
 h.api.set({slot:'2026-11-01T10:00'});assert.equal(h.api.eventReady().ok,false);h.api.set({slot:'2027-01-01T10:00'});assert.equal(h.api.eventReady().ok,false);
});
test('relay prerequisite is visible before creating the invitation',()=>{
 const h=harness();h.api.route('setup','relay');h.api.set({kind:'walk'});assert.equal(h.api.eventReady().ok,false);h.api.set({actions:[{kind:'walk'}]});assert.equal(h.api.eventReady().ok,true);
});
test('team total and participant contribution use the same full-window counters',()=>{
 const h=harness();const people=h.api.circleContributions({id:'c',participants:[{id:'a',days:[],shared_actions_7:3,shared_days_7:2},{id:'b',days:[],shared_actions_7:0,shared_days_7:0}]});
 assert.equal(people.filter(p=>p.sharedCount>0).length,1);assert.equal(people[0].sharedCount,3);assert.equal(people[0].sharedDays,2);assert.equal(people[1].sharedCount,0);assert.ok(people.every(p=>p.completeSource));
});
test('live redraw keeps disclosure, focus and the visible-card position',()=>{
 let after=false,y=-1,focused=false;const oldDetail={open:true,dataset:{disclosureKey:'pulse-history'}},newDetail={open:false,dataset:{disclosureKey:'pulse-history'}};
 const oldFocus={dataset:{a:'choice-open:abc'}},newFocus={dataset:{a:'choice-open:abc'},focus:()=>focused=true};
 const oldAnchor={dataset:{scrollKey:'choice-abc'},getBoundingClientRect:()=>({top:40,bottom:180})},newAnchor={dataset:{scrollKey:'choice-abc'},getBoundingClientRect:()=>({top:85,bottom:225})};
 const root={contains:node=>node===oldFocus,querySelectorAll:sel=>sel==='details'?[after?newDetail:oldDetail]:sel==='[data-scroll-key]'?[after?newAnchor:oldAnchor]:[newFocus]};
 const ctx={document:{getElementById:()=>root,activeElement:oldFocus},scrollY:500,innerHeight:800,draw:()=>after=true,requestAnimationFrame:f=>f(),scrollTo:(x,value)=>y=value};vm.createContext(ctx);vm.runInContext(section('function redrawPreservingContext(){','function readQuestionnaire(){'),ctx);ctx.redrawPreservingContext();assert.equal(newDetail.open,true);assert.equal(focused,true);assert.equal(y,545);
});
function makeChoice(storage={},choices=[]){
 const state={profile:{id:'owner'},choice_plan:[{id:'walk',kind:'walk',title:'Прогуляться',description:'10 минут'},{id:'move',kind:'move',title:'Размяться',description:'Знакомое упражнение'}],choices};
 const ctx={window:{},document:{querySelectorAll:()=>[]},navigator:{},history:{replaceState:()=>{}},location:{href:'https://example.test/'},URL,Intl,Date,Map,Set,Array,JSON};vm.createContext(ctx);vm.runInContext(choiceSource,ctx);
 const ui=ctx.window.RitmChoice({state:()=>state,write:async()=>{throw Error('No network write expected');},route:()=>{},draw:()=>{},notice:()=>{},e:v=>String(v??''),b:(txt,id)=>'<button data-a="'+id+'">'+txt+'</button>',I:()=>'',face:()=>'',label:()=>'',demo:false,heartbeat:()=>{},read:k=>storage[k],save:(k,v)=>storage[k]=JSON.parse(JSON.stringify(v))});return ui;
}
test('CHOICE draft survives a fresh module and explains that the author performs a NEW action',async()=>{
 const storage={},first=makeChoice(storage);first.start();await first.handle('choice-minutes','20');await first.handle('choice-option','walk');await first.handle('choice-option','move');const second=makeChoice(storage),html=second.composer();assert.equal(storage['choice-draft'].minutes,20);assert.deepEqual(storage['choice-draft'].options,['walk','move']);assert.match(html,/2 из 2/);assert.match(html,/Выполняешь ты/);assert.match(html,/новое действие/);assert.match(html,/Прежние записи не засчитываются/);
});
test('CHOICE chosen state identifies the performer and does not impose a tomorrow rule',()=>{
 const item={id:'c',role:'owner',name:'Саша',created:1795860000,voted:1795861000,selected:'walk',minutes:10,options:[{id:'walk',kind:'walk',title:'Прогуляться',description:'10 минут'}]};const html=makeChoice({},[item]).detail('c');assert.match(html,/Теперь выполняешь ты/);assert.match(html,/Я выполнил новое действие/);assert.doesNotMatch(html,/завтра/);
});
function socialRenderer(extra={}){
 const ctx={S:{profile:{id:'me'},server_time:1795860000,day:'2026-11-28',games:[],choices:[],feed:[],...extra},detail:'',Intl,Date,Map,Set,Array,Number,
   e:v=>String(v??''),I:(name)=>'<i data-icon="'+name+'"></i>',b:(title,action)=>'<button data-a="'+action+'">'+title+'</button>',
   panelButton:(action,cls,html)=>'<button class="'+cls+'" data-a="'+action+'">'+html+'</button>',
   head:title=>'<h1>'+title+'</h1>',muted:text=>'<p>'+text+'</p>',face:p=>'<img data-person="'+p.id+'">',formOf:(n,one,few,many)=>n===1?one:many,
   rewardLine:()=>'',duelScore:()=>'<div>duel-score</div>',moveLabel:kind=>'Отметить '+kind,labels:{move:'Тренировка',food:'Питание',walk:'Прогулка'},
   RitmVisual:{pulseTrace:''},choice:{status:c=>c.completed?'Выполнено':c.selected?'Друг выбрал':'Ждёт выбора',noticeRows:()=>[]},eventTime:()=>'',
   read:()=>({}),weekly:()=>({total:0}),demo:false};
 vm.createContext(ctx);vm.runInContext(section('function meetingTime(at)','function eventReady()')+section('function socialEventName(g)','function mealsFiltered()')+section('function exactPulse()','let themeFilter=')+section('function notificationsView()','function renderMisc()'),ctx);return ctx;
}
test('PULSE shows a waiting duel before history and each incoming choice only once',()=>{
 const circle={id:'circle',mode:'circle',active:true,participants:[{id:'me',days:[]},{id:'friend-a',name:'Лена',days:[]},{id:'friend-b',name:'Макс',days:[]}]};
 const duel={id:'waiting-duel',mode:'duel',host:'me',active:false,starts:null,invite_open:true,participants:[{id:'me',kind:'walk',days:[]}]};
 const c={id:'incoming',role:'guest',name:'Лена',minutes:10,options:[{id:'walk',title:'Прогуляться'}]};
 const ui=socialRenderer({games:[circle,duel],choices:[c]}),html=ui.exactPulse();
 assert.equal((html.match(/data-a="choice-open:incoming"/g)||[]).length,1);
 assert.equal((html.match(/data-a="go:arena"/g)||[]).length,1);
 assert.ok(html.indexOf('data-a="game:waiting-duel"')<html.indexOf('История приглашений'));
 assert.match(html,/homeperson:friend-a/);assert.match(html,/homeperson:friend-b/);assert.doesNotMatch(html,/undefined/);
});
test('expired duel and completed relay expose a concrete next invitation without pretending to forward a chain',()=>{
 const expired={id:'duel',mode:'duel',active:false,starts:null,invite_open:false,participants:[{id:'me',kind:'walk',days:[]}]};
 const relay={id:'relay',mode:'relay',host:'other',active:true,expires:1795861000,participants:[{id:'me',kind:'walk',days:['2026-11-28']},{id:'other',kind:'move',days:['2026-11-28']}]};
 const ui=socialRenderer({games:[expired,relay]});ui.detail='duel';const duel=ui.game();assert.match(duel,/Срок приглашения истёк/);assert.match(duel,/data-a="setup:duel"/);
 ui.detail='relay';const result=ui.game();assert.match(result,/Обмен завершён/);assert.match(result,/отдельным приглашением/);assert.match(result,/data-a="setup:relay"/);assert.doesNotMatch(result,/data-a="play:relay"/);
 ui.detail='missing';assert.match(ui.game(),/Событие недоступно/);
});
test('duel notification opens that duel rather than the invitation creation screen',()=>{
 const ui=socialRenderer({games:[{id:'active-duel',mode:'duel',active:true}]});assert.match(ui.notificationsView(),/data-a="game:active-duel"/);assert.doesNotMatch(ui.notificationsView(),/go:arena/);
});

test('chosen CHOICE waits for confirmation and is not shown as an unanswered invitation',()=>{
 const item={id:'chosen',role:'voter',name:'Лена',created:1795860000,voted:1795861000,selected:'walk',minutes:10,options:[{id:'walk',kind:'walk',title:'Прогуляться',description:'Прогулка в своём темпе'}]};
 const detail=makeChoice({},[item]).detail('chosen');
 assert.match(detail,/Твой выбор отправлен/);assert.match(detail,/Кому: Лена/);assert.match(detail,/результат не подтверждён/);assert.doesNotMatch(detail,/Теперь выполняет/);
 const html=socialRenderer({choices:[item]}).exactPulse();
 assert.match(html,/В процессе/);assert.match(html,/Ждём отметку о выполнении/);assert.match(html,/Открыть выбор/);
 assert.doesNotMatch(html,/Нужен твой ответ|Твой следующий шаг|выполняет выбранное дело/);
 assert.equal((html.match(/data-a="choice-open:chosen"/g)||[]).length,1);
});
test('empty PULSE has one invitation entry and no nonexistent tasks',()=>{
 const html=socialRenderer().exactPulse();assert.match(html,/Начни с одного друга/);
 assert.equal((html.match(/data-a="go:arena"/g)||[]).length,1);
 assert.doesNotMatch(html,/Твой следующий шаг|В процессе|Твои друзья|Нужен твой ответ|Вы участвуете/);
});
