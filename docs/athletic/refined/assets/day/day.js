'use strict';
const $=id=>document.getElementById(id);
const state=new URLSearchParams(location.search).get('profile');
const profile=['new','season'].includes(state)?state:'active', fresh=profile==='new', member=profile==='season';
const base='../design-sprint/index.html?screen=', key='ritm:home-study:2:'+profile;
let saved={};try{saved=JSON.parse(sessionStorage.getItem(key))||{}}catch{}
const save=()=>{try{sessionStorage.setItem(key,JSON.stringify(saved))}catch{}};
const icon=ritmIcon, panel=document.querySelector('dialog');
const minutes=()=>[15,30,45].includes(saved.minutes)?saved.minutes:30;
const food=()=> (fresh?0:1248)+(saved.meal?380:0);
const ring=n=>'<svg class="ring" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16" fill="none" stroke="#36393e" stroke-width="4"/><circle cx="20" cy="20" r="16" fill="none" stroke="#d5fc53" stroke-linecap="round" stroke-width="4" pathLength="100" stroke-dasharray="'+n+' 100"/></svg>';
const row=(pic,title,note,p)=>'<button class="entry" data-panel="'+p+'"><img src="../'+pic+'.webp" alt=""><span><b>'+title+'</b><small>'+note+'</small></span>'+icon('chevron-right',20)+'</button>';
const link=(text,url)=>'<a class="cta" href="'+url+'">'+text+icon('arrow-right',18)+'</a>';
const pick=(name,action)=>'<button class="pick" data-pick="'+action+'">'+name+icon('chevron-right',18)+'</button>';
$('bell').innerHTML=icon('bell');
$('tabs').innerHTML=[['Сегодня','house','?profile='+profile],['Тренировки','dumbbell',base+'train'],['PULSE','zap','#pulse'],['Питание','utensils','#diary'],['Программы','book-open',base+'programs']].map(([title,g,url],i)=>'<a href="'+url+'" '+(i===0?'aria-current="page"':'')+'>'+icon(g,23)+title+'</a>').join('');
function draw(){
 const activity='<button class="metric" data-panel="activity"><b>Активность</b><div class="line"><strong>'+(fresh?'—':'3/4')+'</strong>'+ring(fresh?0:75)+'</div><small>'+(fresh?'Задать цель':'занятия за неделю')+'</small></button>';
 const intake='<button class="metric" data-panel="diary"><b>Питание</b><strong>'+(food()?food().toLocaleString('ru-RU'):'—')+'</strong><small>'+(food()?'ккал записано':'Записать еду')+'</small><div class="track" aria-hidden="true">'+(food()?'<i style="width:32%;background:#d5fc53"></i><i style="width:24%;background:#dcad80"></i><i style="width:44%;background:#92adc9"></i>':'')+'</div></button>';
 const social='<button class="person" data-panel="pulse">'+(fresh?icon('users',30):'<img class="face" src="../home/lena-small.webp" alt="">')+'<span><small>PULSE · '+(fresh?'Твой круг':'CHOICE')+'</small><b>'+(fresh?'Пригласи друга':saved.choice?'Твой выбор для Лены':'Лена просит выбрать')+'</b><small style="color:var(--muted)">'+(fresh?'Первое совместное действие':saved.choice||'Её следующий шаг')+'</small></span>'+icon('activity',26)+'</button>';
 $('day').innerHTML='<p class="date">Пятница, 27 ноября</p><h1>'+(fresh?'Добро пожаловать':member?'Твой день в лиге':'Твой день, Саша')+'</h1><div class="metrics">'+activity+intake+'</div><div class="between"><h2>План на сегодня</h2><button class="chip" data-panel="time">'+icon('clock',16)+minutes()+' мин '+icon('chevron-down',14)+'</button></div>'+(minutes()===15?'<small>Выбери одно действие</small>':'')+'<div class="plan">'+row('edition/mobility','Подвижность дома','15 мин · без инвентаря','work')+row('home/dinner-small','Боул с авокадо','15 мин · следующий обед','meal')+'</div>'+social+'<button class="season" data-panel="season"><img src="../edition/pair.webp" alt=""><span><small>'+(member?'Твоя программа · день 7 из 28':'Групповой сезон · 28 дней')+'</small><strong>RESET LEAGUE</strong><small>План занятий и питания с тренером и нутрициологом</small><b class="price">'+(member?'Открыть свой сезон →':'3 490 ₽ · Условия ↗')+'</b></span></button>';
}
let last;
function openSheet(id){last=id;let title='',body='';
 if(id==='time'){title='Время на сегодня';body=[15,30,45].map(n=>pick(n+' минут'+(minutes()===n?' · выбрано':''),'time'+n)).join('')}
 if(id==='work'){title='Подвижность дома';body='<p>Запланировано 15 минут без оборудования.</p>'+link('Открыть тренировочный дневник',base+'train')}
 if(id==='meal'||id==='diary'){title=id==='meal'?'Боул с авокадо':'Дневник питания';body='<p>'+ (food()?food().toLocaleString('ru-RU')+' ккал записано сегодня.':'Пока нет записей.')+'</p><p>Учебная порция боула · 380 ккал. Обед учитывается после подтверждения.</p>'+pick(saved.meal?'Убрать порцию из дневника':'Записать съеденную порцию','meal')}
 if(id==='activity'){title='Активность за неделю';body=fresh?'<p>Начни с первой записи в дневнике.</p>'+link('Открыть дневник',base+'train'):'<p>3 занятия из 4 запланированных. Нажми день для подробностей.</p><div class="bar">'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map((d,i)=>'<button data-pick="day'+i+'"><i style="height:'+([28,4,40,4,24,4,4][i])+'px"></i>'+d+'</button>').join('')+'</div><p id="reading" aria-live="polite">Пятница · 15 минут</p>'}
 if(id==='pulse'){title=fresh?'Первое приглашение':'Выбор для Лены';body=fresh?'<p>Друг сможет выбрать одно из двух действий для тебя.</p>'+link('Открыть гостевой сценарий','../../?screen=today&feature=choice'):'<p>Лена выбирает между прогулкой и разминкой. Какое действие предложишь ей сегодня?</p>'+pick('Прогулка','walk')+pick('Разминка','warm')+(saved.choice?'<p>Выбрано: '+saved.choice+'</p>':'')}
 if(id==='season'){title='RESET LEAGUE';body='<p>28 дней · до 10 участников. Тренер и нутрициолог помогают выстроить регулярные занятия и питание.</p>'+link(member?'Мой учебный сезон':'Условия сезона · 3 490 ₽','../../?screen='+(member?'season-story':'reset-league'))}
 if(id==='alerts'){title='Уведомления';body=fresh?'<p>Пока всё прочитано.</p>':pick('CHOICE от Лены','pulse')}
 if(id==='profile'){title='Личный центр';body='<p>Учебные состояния главной</p>'+['new','active','season'].map((v,i)=>'<a class="pick" href="?profile='+v+'">'+['Новый пользователь','Активный пользователь','С программой'][i]+'</a>').join('')+'<a class="pick" href="type.html">Сравнить шрифты</a>'}
 $('caption').textContent=title;$('panel').innerHTML=body;if(!panel.open)panel.showModal();
}
document.addEventListener('click',e=>{let a=e.target.closest('button,a');if(!a)return;if(a.dataset.panel)openSheet(a.dataset.panel);if(a.hash==='#pulse'||a.hash==='#diary'){e.preventDefault();openSheet(a.hash.slice(1))}if(a.id==='close')panel.close();let k=a.dataset.pick;if(!k)return;if(k.startsWith('day')){$('reading').textContent=['Понедельник · 20 минут','Вторник · без занятия','Среда · 30 минут','Четверг · без занятия','Пятница · 15 минут','Суббота · без записи','Воскресенье · без записи'][Number(k.slice(3))];return}if(k==='pulse'){openSheet(k);return}if(k.startsWith('time'))saved.minutes=Number(k.slice(4));if(k==='meal')saved.meal=!saved.meal;if(k==='walk'||k==='warm')saved.choice=k==='walk'?'Прогулка':'Разминка';save();draw();openSheet(last)});
draw();
