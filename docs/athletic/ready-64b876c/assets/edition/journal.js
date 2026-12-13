function createJournal({I,foodOverview,ownPanel,formOf,state,write,route,draw,e,b,field,head,muted,read,save,nonce,notice}) {
  let metric='sets',exercise='',period=7, selected='', edit='', intakeDay='', ending=false;
  let trainingTab='sets', mealType='', composing=false, manualCatalog=null;
  let techniquePhase=0, techniqueMuscle='';
  const trainingCards=createTrainCards({b,e,formOf});
  const number=n=>Number(n.toFixed(1)).toLocaleString('ru-RU');
  const weight=value=>Number(String(value).trim().replace(',','.'));
  const validDay=value=>{
    const time=new Date(value+'T12:00:00Z');
    return Number.isFinite(time.getTime())&&time.toISOString().slice(0,10)===value;
  };
  const labels={grams:'Порция, г',kcal:'ккал',protein:'Белки, г',fat:'Жиры, г',carbs:'Углеводы, г'};
  const macros=['kcal','protein','fat','carbs'];
  const active=()=>(state()?.workouts||[]).find(w=>w.status==='active');
  const elapsed=w=>Math.max(0,Number(w?.elapsed_seconds||0)+(w?.resumed_at!=null?Math.max(0,Date.now()/1000-w.resumed_at):0));
  const duration=seconds=>{const total=Math.floor(Math.max(0,seconds));return (total>=3600?Math.floor(total/3600)+':':'')+String(Math.floor(total/60)%60).padStart(2,'0')+':'+String(total%60).padStart(2,'0');};
  const dateLabel=value=>new Date(value+'T12:00:00Z').toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'});
  const catalog=id=>Workouts.find(w=>w.id===id);
  function finishControls(w){return ending?panel('<h2>Сохранить результат?</h2>'+muted('Записанные данные останутся в истории. Публикации в круге не будет.')+b(w.mode==='timed'?'Сохранить фактическое время':'Завершено полностью','jr-end:complete','btn full')+(w.mode!=='timed'?b('Сохранить частично','jr-end:partial','linebtn full'):'')+b('Продолжить занятие','jr-end:cancel','linebtn full')+b('Удалить это занятие','jr-end:discard','textbtn full')):b('Завершить занятие','jr-finish','linebtn full');}
  function timed(w){const seconds=elapsed(w), remaining=Math.max(0,w.planned_seconds-seconds),item=catalog(w.catalog);return head(w.title,w.catalog==='walk'?'Прогулка':'Самостоятельное занятие')+panel('<p>План · '+Math.round(w.planned_seconds/60)+' мин</p><output class="timer" id="jr-session-clock">'+duration(seconds)+'</output><p id="jr-session-remaining">'+(remaining?'До выбранного времени · '+duration(remaining):'Выбранное время прошло')+'</p>'+b(w.resumed_at!=null?'Пауза':'Продолжить','jr-clock:'+(w.resumed_at!=null?'paused':'running'),'btn full',w.resumed_at!=null?'pause':'play'))+muted(w.resumed_at!=null?'Время идёт, пока не поставишь паузу. Можно вернуться к этому занятию после закрытия приложения.':'Пауза. Продолжи, когда будешь готов.')+(w.catalog==='walk'?muted('Сохраняем длительность прогулки. Шаги в этой версии не измеряются.'):muted('Выполняй свой знакомый блок. Здесь таймер и запись результата; готового комплекса с показом техники пока нет.'))+(item?'<details><summary>Подготовка</summary><ol class="steps">'+item.steps.map(x=>'<li>'+e(x)+'</li>').join('')+'</ol></details>':'')+finishControls(w);}
  function manualForm(){const item=catalog(manualCatalog);return head('Записать выполненное')+muted('Для занятия, которое уже закончилось. Текущий таймер не изменится.')+panel('<label>Вид занятия<select id="jr-manual-kind">'+[['','Тренировка'],['strength','Сила'],['studio','Разминка'],['walk','Прогулка']].map(([id,name])=>'<option value="'+id+'" '+(id===(manualCatalog||'')?'selected':'')+'>'+name+'</option>').join('')+'</select></label>'+field('jr-manual-title','Название',item?.title||'Моё занятие')+field('jr-manual-day','Дата',state().day,'date','max="'+state().day+'"')+field('jr-manual-minutes','Фактическая длительность, мин',item?.mins||20,'number','min="1" max="1440" step="1"')+b('Сохранить в историю','jr-log-save','btn full')+b('Отмена','jr-log-cancel','linebtn full'));}
  async function startCatalog(id,minutes,steps=[]){const item=catalog(id);if(!item)throw Error('Занятие недоступно.');if(active()){route('journalTrain');notice('Продолжи уже начатое занятие.');return;}await write('journal_start',{title:item.title,mode:id==='strength'?'sets':'timed',catalog:id,minutes,steps});ending=false;trainingTab='sets';route('journalTrain');}

  const numField=(id,name,value)=>field(id,name,value,'number','step="any" min="0" inputmode="decimal" required');
  const panel=(html)=>'<section class="journal-panel">'+html+'</section>';
  const title=(text,kicker)=>head(text,kicker);
  function cover(section,heading,kicker){
    return '<header class="jr-cover jr-cover-'+section+'"><div>'+title(heading,kicker)+'</div></header>';
  }
  // DOM port of coss NumberField, with RITM parsing and journal command routing.
  function numberField(id,title,unit,value,icon,step,lift=false){
    const attrs=id==='kg'?'type="text" inputmode="decimal" autocomplete="off"':
      id==='reps'?'type="number" inputmode="numeric" min="1" max="10000" step="1"':
        'type="number" inputmode="decimal" min="0" step="any" required';
    const control=(name,sign)=>'<button type="button" class="linebtn" data-slot="number-field-'+name+
      '" data-a="jr-adjust:jr-'+id+':'+sign*step+'" aria-label="'+(sign<0?'Уменьшить ':'Увеличить ')+e(unit)+'">'+I(sign<0?'minus':'plus',16)+'</button>';
    return '<div data-slot="number-field" class="'+(lift?'lift-metric lift-set-field':'portion-field')+'"><label for="jr-'+id+'">'+(icon?I(icon,16):'')+e(title)+
      '</label><div data-slot="number-field-group" class="'+(lift?'set-wheel':'portion-wheel')+'">'+control('decrement',-1)+
      '<input data-slot="number-field-input" id="jr-'+id+'" '+attrs+' value="'+e(String(value))+'">'+control('increment',1)+'</div></div>';
  }
  function counter(id,name,value,increment){
    return '<div class="jr-counter">'+numField(id,name,value)+'<div class="jr-adjust">'+
      b('−','jr-adjust:'+id+':-'+increment,'linebtn')+b('+','jr-adjust:'+id+':'+increment,'linebtn')+'</div></div>';
  }
  function setTable(rows,repeat=true){
    if(!rows.length)return '';
    return '<table class="jr-table"><caption>Записанные подходы</caption><thead><tr><th>№</th><th>Упражнение</th><th>кг</th><th>Раз</th></tr></thead><tbody>'+
      rows.map(s=>'<tr class="journal-row"><td>'+(repeat?'<button class="jr-repeat" data-a="jr-repeat:'+s.position+'" aria-label="Повторить вес и повторы подхода '+s.position+'">'+s.position+'</button>':s.position)+'</td><th scope="row">'+e(s.exercise)+'</th><td>'+number(s.kg)+'</td><td>'+s.reps+'</td></tr>').join('')+'</tbody></table>';
  }
  function restClock(w){
    const local=read('rest-clock-'+w.id);
    return local?.stamp===w.rest_until?local:{stamp:w.rest_until,end:w.rest_until};
  }
  function remaining(clock){return Math.max(0,clock.paused??Math.ceil(clock.end-Date.now()/1000));}
  function train(){
    const w=active();
    if(!w)return cover('train','Дневник тренировок','Твоя история')+
      (composing?panel('<h2>Свой план с подходами</h2>'+muted('Добавь знакомые упражнения из своего плана. Готового комплекса с проверенной техникой здесь пока нет.')+field('jr-name','Название занятия','Моя тренировка')+'<label>Упражнения по порядку<textarea id="jr-plan" rows="3" placeholder="По одному упражнению на строку"></textarea></label>'+b('Начать тренировку','jr-start','btn full','play')+b('Отмена','jr-compose-cancel','linebtn full')):
      panel(b('Выбрать занятие','go:train','btn full','play')+b('Свой план с подходами','jr-compose','linebtn full')+b('Записать выполненное','jr-log:','textbtn full')))+
      '<h2>Сохранённые занятия</h2>'+(history()||muted('Здесь появится результат первого занятия.'));
    if(w.mode==='timed')return timed(w);
    const last=w.sets.at(-1), draft=read('set-'+w.id)||{};
    const step=w.steps.find(s=>s.status==='next');
    if(w.steps.length&&!step)return head(w.title,'Тренировка')+panel('<h2>Упражнения пройдены</h2>'+muted('Проверь записанные подходы и сохрани результат.')+setTable(w.sets,false))+finishControls(w);
    const previous=state().workouts.filter(item=>item.id!==w.id).flatMap(item=>item.sets.slice().reverse()).find(s=>s.exercise===(step?.title||draft.title||last?.exercise));
    const name=step?.title||draft.title||last?.exercise||w.title;
    const material=RitmTrainLibrary.exercise(name);
    const rows=w.sets.filter(r=>r.exercise===name);
    const points=state().workouts.slice().reverse().flatMap(item=>item.sets.filter(r=>r.exercise===name).map(r=>({...r,day:item.day}))).slice(-12);
    const max=Math.max(1,...points.map(r=>r.kg)), min=Math.max(0,Math.min(...points.map(r=>r.kg))-1);
    const coords=points.map((r,i)=>[8+i*204/Math.max(1,points.length-1),48-(r.kg-min)*40/Math.max(1,max-min)]);
    const chart=points.length?'<svg viewBox="0 0 220 55" role="img" aria-label="Рабочий вес, последние подходы"><polyline fill="none" stroke="#d5fc53" stroke-width="2" points="'+coords.map(p=>p.join(',')).join(' ')+'"/>'+coords.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="3" fill="#d5fc53"/>').join('')+'</svg><small>'+e(points[0].day)+' — '+e(points.at(-1).day)+' · '+number(points.at(-1).kg)+' кг</small>':muted('Запиши первый подход для графика.');
    const picture=material?.illustration?RitmMedia.image(material.illustration,'Учебная иллюстрация упражнения','atlas','exerciseAnatomy'):'';
    const target=(read('targets-'+w.id)||{})[name]||0;
    const nextNumber=rows.length+1;
    const lastSet=rows.at(-1)||previous;
    const heading='<header class="lift-heading"><div>'+b('SMART TRAIN','back','lift-back','arrow-left')+'<small>'+e(w.title)+'</small></div><h1>'+e(name)+'</h1></header>';
    const left=remaining(restClock(w));
    const displayTime=String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0');
    const segmented=target>0&&target<=12;
    const restDock='<section class="lift-rest" data-duration="'+(Number(draft.rest)||90)+'" '+(left?'':'hidden')+'><span id="rest-ring" aria-hidden="true" style="--rest:'+Math.min(100,left*100/Math.max(1,Number(draft.rest)||90))+'%"></span><span><small>Отдых</small><output id="jr-clock" role="timer">'+displayTime+'</output></span><button class="lift-cta" data-a="jr-rest-toggle" '+(left?'':'disabled')+' aria-pressed="'+(restClock(w).paused!=null)+'">'+(restClock(w).paused!=null?I('play',16)+'Продолжить':I('pause',16)+'Пауза')+'</button><button type="button" class="rest-end" aria-label="Завершить отдых" data-a="jr-rest-end">'+I('x',20)+'</button></section>';
    const gallery=RitmUI.group('Разделы упражнения','chips ritm-options',
      [['sets','Подходы'],['history','История'],['tech','Техника']].map(([id,label])=>
        b(label,'jr-tab:'+id,'chip '+(trainingTab===id?'on':''),'',trainingTab===id)));
    const backButton=b('К подходам','jr-tab:sets','linebtn full');
    if(trainingTab==='tech')return '<article class="lift">'+heading+gallery+
      trainingCards.technique(name,techniquePhase,techniqueMuscle,window.ritmDemo?.isReviewProfile)+backButton+restDock+'</article>';
    if(trainingTab==='history')return '<article class="lift">'+heading+gallery+panel('<h2>Результаты по занятиям</h2>'+state().workouts.filter(q=>q.sets.some(r=>r.exercise===name)).map(q=>'<section><h3>'+e(q.day)+'</h3>'+q.sets.filter(r=>r.exercise===name).map(r=>'<p>'+number(r.kg)+' кг × '+r.reps+'</p>').join('')+'</section>').join('')+backButton)+restDock+'</article>';
    const input=(id,title,unit,value,icon,step)=>numberField(id,title,unit,value,icon,step,true);
    const done=target&&rows.length>=target;
    const status=target?(done?'Цель выполнена':'Подход '+nextNumber+' из '+target):'Подход '+nextNumber;
    const slots=segmented?'<span class="set-slots" aria-hidden="true">'+Array.from({length:target},(_,i)=>'<i class="'+(i<rows.length?'logged':i===rows.length?'next':'')+'"></i>').join('')+'</span>':'';
    const progress=segmented?slots:target?'<progress aria-label="Записанные подходы" value="'+Math.min(rows.length,target)+'" max="'+target+'"></progress>':'<span>'+rows.length+' записано</span>';
    const draftName=step?'<input type="hidden" id="jr-name" value="'+e(step.title)+'">':field('jr-name','Упражнение',draft.title??last?.exercise??'');
    const controls=(step?'<div class="stack">'+b('Следующее упражнение','jr-next:done','linebtn full')+b('Пропустить упражнение','jr-next:skipped','textbtn full')+'</div>':'')+'<details class="lift-options"><summary>План подходов и отдых</summary><label>План подходов<input id="jr-target" type="number" min="1" max="99" placeholder="Не задан" value="'+(target||'')+'"></label>'+numField('jr-rest','Отдых, с',draft.rest??90)+'</details>'+setTable(w.sets);
    return '<article class="lift">'+heading+picture+gallery+'<div class="lift-status"><b>'+status+'</b>'+progress+'</div>'+
      (queue().length?b('Синхронизировать · '+queue().length,'jr-sync','linebtn full'):'')+draftName+(previous?muted('В прошлый раз: '+number(previous.kg)+' кг × '+previous.reps):muted('Это первое сохранённое занятие с этим упражнением.'))+
      '<div class="lift-metrics lift-set-editor">'+input('kg','Вес, кг','вес',draft.kg??lastSet?.kg??0,'dumbbell',.5)+
      input('reps','Повторения','число повторений',draft.reps??lastSet?.reps??'','repeat-2',1)+'</div>'+
      '<p class="lift-set-total">Повторов записано · <strong>'+rows.reduce((n,r)=>n+r.reps,0)+'</strong></p>'+
      b('Записать подход','jr-set','btn full','check')+
      '<button class="lift-plot setplot" data-a="jr-tab:history"><b>'+I('chart-no-axes-column',16)+'Прогресс упражнения</b><div>'+chart+(lastSet?'<em>'+number(lastSet.kg)+' кг × '+lastSet.reps+'</em>':'')+'</div></button>'+
      controls+
      finishControls(w)+
      (!document.getElementById('head')?.textContent.includes('без сети')?b('Личный тренер · условия','product:TRAIN','textbtn full'):'')+restDock+'</article>';

  }
  function history(kind='all'){
    const workouts=state().workouts.filter(w=>w.status!=='active').map(w=>({id:w.id,day:w.day,at:w.finished_at||w.started,title:w.title,kind:w.catalog==='walk'?'walk':'move',status:w.status==='partial'?'Частично':'Завершено',action:'session-history:'+w.id,summary:w.mode==='timed'||w.mode==='manual'?duration(w.elapsed_seconds):w.sets.length+' '+formOf(w.sets.length,'подход','подхода','подходов')}));
    const linked=new Set(state().workouts.map(w=>w.linked_action).filter(Boolean));
    const marks=(state().history||[]).filter(a=>a.kind!=='food'&&!a.session_id&&!linked.has(a.id)).map(a=>({id:a.id,day:a.day,at:a.at,kind:a.kind,title:a.workout?catalog(a.workout)?.title:a.kind==='walk'?'Прогулка':'Тренировка',status:'Отметка выполнения',action:'activity-history:'+a.id,summary:number(a.minutes)+' мин'}));
    return [...workouts,...marks].filter(x=>kind==='all'||x.kind===kind).sort((a,b)=>b.day.localeCompare(a.day)||b.at-a.at).map(w=>'<button class="history-session" data-a="'+e(w.action)+'"><span><strong>'+e(w.title)+'</strong><small>'+e(dateLabel(w.day))+' · '+e(w.status)+'</small></span><span>'+e(w.summary)+'</span>'+I('chevron-right',16)+'</button>').join('');
  }
  function activity(id){const a=(state().history||[]).find(x=>x.id===id);if(!a)return head('Запись недоступна');return head(a.kind==='walk'?'Прогулка':'Тренировка','Запись активности')+muted(dateLabel(a.day))+panel('<p>'+number(a.minutes)+' мин</p>'+muted('Это отметка выполнения. Таймер и подходы для неё не записывались.')+muted(a.shared?'Делом поделились с кругом.':'Личная запись.'))+b('История тренировок','go:training-settings','linebtn full')+b('Выбрать новое занятие','go:train','btn full');}
  function session(id){
    const w=state().workouts.find(w=>w.id===id);
    if(!w)return head('Запись недоступна')+b('К истории','go:training-settings','linebtn full');
    if(w.status==='active')return head('Занятие ещё идёт')+b('Продолжить занятие','go:journalTrain','btn full');
    const volume=w.sets.reduce((n,s)=>n+s.kg*s.reps,0),info=w.credited_plan&&state().solo?.[w.credited_plan],plan=info?.enrollment_id===w.enrollment_id?info:info?.history?.find(x=>x.enrollment_id===w.enrollment_id);
    const games=w.linked_action&&w.day===state().day?(state().games||[]).filter(g=>g.active&&['duel','relay'].includes(g.mode)&&g.participants.some(p=>p.id===state().profile.id&&p.kind===(w.catalog==='walk'?'walk':'move'))&&(g.mode!=='relay'||g.host!==state().profile.id)):[];
    const result=panel('<h2>'+(w.status==='partial'?'Частичное занятие сохранено':'Занятие сохранено')+'</h2>'+(w.finished_at&&w.elapsed_seconds>0?'<p>Длительность · <strong>'+(w.elapsed_seconds<1?'Меньше секунды':duration(w.elapsed_seconds))+'</strong></p>':'')+(w.mode==='manual'?muted('Длительность указана вручную.'):'')+(w.sets.length?'<p>'+w.sets.length+' '+formOf(w.sets.length,'подход','подхода','подходов')+' · '+w.sets.reduce((n,s)=>n+s.reps,0)+' повторений</p><p>Объём: '+number(volume)+' кг</p>':'')+muted('Результат виден только тебе. В круг друзей ничего не опубликовано.')+(plan?'<p>Твоя программа · '+plan.days+' из 3 дней</p>':''));
    const actions=RitmUI.group('После занятия','ritm-actions',[
      b('На сегодня','go:today','btn full'),b('История тренировок','go:training-settings','linebtn full'),
      b(active()?'Продолжить текущее занятие':'Начать такое же занятие',active()?'go:journalTrain':'jr-restart:'+w.id,'textbtn full','play'),
    ]);
    return head(w.title,'Результат занятия')+muted(dateLabel(w.day))+result+actions+setTable(w.sets,false)+trainingCards.workload(w.sets)+
      (games.length?'<section><h2>Зачесть в соревновании</h2>'+muted('Это отдельное действие. В дуэли засчитывается не более одного дня; личные занятия можно записывать без этого ограничения.')+games.map(g=>{const marked=g.participants.find(p=>p.id===state().profile.id).days.includes(state().day);return marked?muted('Сегодня уже засчитано · '+(g.mode==='duel'?'дуэль':'эстафета')):b('Зачесть · '+(g.mode==='duel'?'дуэль':'эстафета'),'jr-credit:'+w.id+':'+g.id,'linebtn full');}).join('')+'</section>':'');
  }
  function foodPreview(dialog){
    const output=dialog.querySelector('#jr-food-preview');
    if(!output)return;
    const serving=dialog.dataset.unit==='portion', quantity=Number(dialog.querySelector(serving?'#jr-quantity':'#jr-grams')?.value);
    for(const preset of dialog.querySelectorAll('.meal-presets button'))
      preset.setAttribute('aria-pressed',String(Number(preset.dataset.a.split(':')[1])===quantity));
    const factor=serving?quantity:quantity/100;
    const complete=macros.every(k=>dialog.querySelector('#jr-'+k)?.value!=='');
    const nutrients=macros.map(k=>Number(dialog.querySelector('#jr-'+k)?.value)*factor);
    output.textContent=complete&&quantity>0&&nutrients.every(Number.isFinite)?'Будет записано: '+number(nutrients[0])+' ккал · Б '+number(nutrients[1])+' г · Ж '+number(nutrients[2])+' г · У '+number(nutrients[3])+' г.':'Укажи количество и пищевую ценность.';
  }
  function foodEditor(id,category,day,preset=null){
    edit=id;mealType=category;intakeDay=day;
    intakeDay=intakeDay||state().day;if(['food','journalFood'].includes(document.body.dataset.screen))draw();
    const row=state().food_log.find(r=>r.id===edit)||preset||{}, serving=row.unit==='portion';
    const units=serving?'quantity':'grams';
    const original=Number(row[units]);
    const presets=row.repeatOf&&original>0?RitmUI.group('Размер порции','meal-presets',[.5,1,1.5].map(mult=>{
      const amount=Number((original*mult).toFixed(3));
      return b(amount.toLocaleString('ru-RU',{maximumFractionDigits:3})+(serving?' порц.':' г'),'jr-portion:'+amount,'chip','',amount===original);
    })):'';
    const nutrition='<p>По этикетке на 100 г</p><div class="grid">'+macros.map(k=>numField('jr-'+k,labels[k],row[k]??'')).join('')+'</div>';
    const portionFields=serving?numberField('quantity','Съедено, порций','порцию',row.quantity??1,null,0.25)+presets+
      '<p>В одной порции базового рецепта: '+number(Number(row.kcal))+' ккал · Б '+number(Number(row.protein))+' г · Ж '+number(Number(row.fat))+' г · У '+number(Number(row.carbs))+' г.</p>'+muted('Укажи фактически съеденную часть. Граммы готового блюда здесь не рассчитываются.')+
      macros.map(k=>'<input type="hidden" id="jr-'+k+'" value="'+e(row[k])+'">').join(''):
      numberField('grams',labels.grams,'массу',row.grams??'',null,10)+presets+
      (row.repeatOf?'<details><summary>Пищевая ценность</summary>'+nutrition+'</details>':nutrition);
    const titleField=field('jr-name','Блюдо или продукт',row.title||'');
    const product=row.repeatOf?'<details class="meal-name"><summary>'+e(row.title)+'</summary>'+titleField+'</details>':titleField;
    const form=edit?panel('<header class="meal-head"><div><h2>'+ (row.id?'Изменить съеденное':row.repeatOf?'Повторить запись':'Записать съеденное')+'</h2>'+muted(new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(intakeDay+'T12:00:00Z')))+'</div><button type="button" aria-label="Закрыть без сохранения" data-a="jr-cancel">'+I('x',20)+'</button></header>'+'<label>Приём пищи<select id="jr-category" required><option disabled value="">Выбери приём пищи</option>'+['','Завтрак','Обед','Перекус','Ужин'].map(k=>'<option value="'+(k||'none')+'" '+(k===(row.category??mealType)&&(k||row.id)?'selected':'')+'>'+(k||'Без категории')+'</option>').join('')+'</select></label>'+product+portionFields+'<div class="meal-confirm"><output id="jr-food-preview" aria-live="polite"></output>'+b(row.id?'Сохранить изменения':'Записать съеденное','jr-food-save','btn full')+'</div>'+b('Отмена','jr-edit:','linebtn full')+(row.id?b('Удалить запись','jr-remove:'+row.id,'textbtn full'):'') ):'';
    const dialog=document.createElement('dialog');
    dialog.id='jr-food-sheet';dialog.className='jr-sheet';dialog.setAttribute('aria-label',row.id?'Изменить съеденное':'Записать съеденное');dialog.innerHTML=form;
    dialog.dataset.unit=serving?'portion':'g';dialog.dataset.recipe=row.recipe_id||'';
    if(!row.id&&!row.category&&!mealType)dialog.querySelector('#jr-category').value='';
    const key='ritm-food-draft/'+[window.ritmDemo?.storagePrefix||'live',state().profile.id,day,id,category,row.repeatOf?'repeat-'+row.repeatOf:row.recipe_id||'manual'].join('/');
    const data=JSON.parse(sessionStorage.getItem(key)||'{}');
    for(const input of dialog.querySelectorAll('input,select'))if(data[input.id]!=null)input.value=data[input.id];
    const remember=()=>sessionStorage.setItem(key,JSON.stringify(Object.fromEntries(Array.from(dialog.querySelectorAll('input,select'),el=>[el.id,el.value]))));
    const refresh=()=>{
      const summary=dialog.querySelector('.meal-name summary');
      if(summary)summary.textContent=dialog.querySelector('#jr-name').value||'Указать название';
      foodPreview(dialog);
    };
    dialog.addEventListener('input',()=>{remember();refresh();});dialog.addEventListener('change',remember);refresh();
    dialog.addEventListener('close',()=>{if(dialog.dataset.finished)sessionStorage.removeItem(key);dialog.remove();},{once:true});
    document.body.append(dialog);ownPanel(dialog,()=>{if(id==='new'||state().food_log.some(r=>r.id===id))foodEditor(id,category,day,preset);},undefined,{kind:'food',id,category,day,preset});dialog.showModal();
  }
  function food(){return foodOverview(intakeDay||state().day,true);}
  function stats(){
    const end=Date.parse(state().day+'T12:00:00Z');
    const start=end-(period-1)*86400000;
    const sessions=state().workouts.filter(w=>{
      const day=Date.parse(w.day+'T12:00:00Z');
      return w.status!=='active'&&w.sets.length&&day>=start&&day<=end;
    });
    const count=sessions.reduce((n,w)=>n+w.sets.length,0);
    const days=Array.from({length:period},(_,i)=>new Date(start+i*86400000).toISOString().slice(0,10));
    const exercises=[...new Set(sessions.flatMap(w=>w.sets.map(s=>s.exercise)))];
    if(!exercises.includes(exercise))exercise=exercises[0]||'';
    const values=sessions.flatMap(w=>w.sets.map(s=>({...s,day:w.day})));
    const sums=days.map(d=>{
      const daily=values.filter(s=>s.day===d);
      if(metric==='weight')return summary(daily);
      if(metric==='volume')return daily.reduce((total,s)=>total+s.kg*s.reps,0);
      return daily.length;
    });
    const metricName={sets:'Подходы',weight:'Рабочий вес',volume:'Объём'}[metric];
    const unit=metric==='sets'?'':' кг';
    const priorStart=start-period*86400000;
    const prior=state().workouts.filter(w=>w.status!=='active'&&Date.parse(w.day+'T12:00:00Z')>=priorStart&&w.day<days[0]).flatMap(w=>w.sets);
    function summary(rows){
      if(metric==='sets')return rows.length;
      if(metric==='volume')return rows.reduce((v,s)=>v+s.kg*s.reps,0);
      const weights=rows.filter(s=>s.exercise===exercise).map(s=>s.kg);
      return weights.length?Math.max(...weights):null;
    }
    const prev=summary(prior),curr=summary(values);
    const comparison=prior.length&&prev!==null&&curr!==null?'Предыдущие '+period+' дн. · '+number(prev)+unit+' / сейчас '+number(curr)+unit:'За предыдущие '+period+' дн. нет сопоставимых записей';
    const group=items=>metric==='weight'?(items.some(v=>v!==null)?Math.max(...items.filter(v=>v!==null)):null):items.reduce((a,b)=>a+b,0);
    if(!days.includes(selected))selected=days.at(-1);
    const step=period===7?1:5;
    const bins=days.filter((_,i)=>i%step===0).map((d,i)=>({d,v:group(sums.slice(i*step,i*step+step))}));
    const peak=Math.max(1,...bins.map(b=>b.v));
    const measured=bins.map((bin,i)=>({x:8+284*i/Math.max(1,bins.length-1),y:88-76*bin.v/peak,value:bin.v})).filter(point=>point.value!==null);
    const points=measured.map(p=>p.x+','+p.y).join(' ');
    const area=measured.length>1?'<polygon points="'+measured[0].x+',100 '+points+' '+measured.at(-1).x+',100" fill="#d5fc5317"/>':'';
    const plot='<svg class="jr-trend" viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">'+area+'<polyline points="'+points+'" fill="none" stroke="#d5fc53" stroke-width="3" vector-effect="non-scaling-stroke"/>'+measured.map(p=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="3" fill="#d5fc53"/>').join('')+'</svg>';
    const selectedValue=sums[days.indexOf(selected)];
    return title('Силовые результаты')+
      RitmUI.group('Период результатов','chips ritm-options',[7,30,90].map(n=>b(n+' дней','jr-period:'+n,'chip '+(n===period?'on':''),'',n===period)))+
      '<dl class="strength-summary">'+RitmUI.statTile('Подходы',count,e)+RitmUI.statTile('Занятия',sessions.length,e)+
      RitmUI.statTile('Повторения',values.reduce((sum,row)=>sum+row.reps,0),e)+RitmUI.statTile('Объём, кг',number(values.reduce((sum,row)=>sum+row.reps*row.kg,0)),e)+'</dl>'+
      (count?panel('<h2>'+metricName+(step===1?' по дням':' за 5 дней')+(unit?', кг':'')+'</h2><div class="chips">'+[['sets','Подходы'],['weight','Вес'],['volume','Объём']].map(([k,n])=>b(n,'jr-metric:'+k,'chip '+(metric===k?'on':''),'',metric===k)).join('')+'</div>'+
      (metric==='weight'&&exercises.length?'<label>Упражнение<select id="jr-exercise">'+exercises.map(n=>'<option '+(n===exercise?'selected':'')+'>'+e(n)+'</option>').join('')+'</select></label>':'')+
      (metric==='volume'?muted('Сумма веса × повторения в выполненных подходах.'):metric==='weight'?muted('Максимальный записанный вес выбранного упражнения. Учитываются завершённые и частичные занятия.'):'')+
      '<div class="jr-graph-scroll"><div style="min-width:'+bins.length*44+'px"><div class="jr-plot">'+plot+'</div><div class="journal-chart">'+bins.map(bin=>b(bin.d.slice(8),'jr-day:'+bin.d,'jr-point '+(selected>=bin.d&&days.indexOf(selected)<days.indexOf(bin.d)+step?'on':''))).join('')+'</div></div></div>'+muted(step===1?'Точки показывают дни.':'Точка объединяет пять дней. Ниже можно выбрать отдельную дату.')+
      RitmUI.daySelector({date:selected,today:state().day,min:days[0],calendar:field('jr-stats-date','Дата',selected,'date','min="'+days[0]+'" max="'+days.at(-1)+'"'),action:'jr-day',escape:e})+
      '<p>'+new Date(selected+'T12:00:00Z').toLocaleDateString('ru-RU',{day:'numeric',month:'long',timeZone:'UTC'})+' · '+metricName+' '+(selectedValue===null?'· нет записи':number(selectedValue)+unit)+'</p>'):panel('<h2>'+(sessions.length?'Занятия за период':'Первая точка прогресса')+'</h2>'+muted(sessions.length?sessions.length+' '+formOf(sessions.length,'сохранённое занятие','сохранённых занятия','сохранённых занятий')+'. Подходы в этих занятиях не записывались.':'За выбранный период нет сохранённых подходов. Другие виды активности доступны в истории занятий.')+(sessions.length?muted('Измеренное и указанное вручную время · '+duration(sessions.reduce((n,w)=>n+Number(w.elapsed_seconds||0),0))):'')+b(sessions.length?'Открыть историю':'Выбрать занятие',sessions.length?'go:training-settings':'go:train','btn full')))+
      (count?muted(comparison)+trainingCards.workload(values):'')+muted('Прогулки и занятия с таймером доступны в истории.')+b('История всех занятий','go:training-settings','textbtn full');
  }
  const val=id=>document.getElementById('jr-'+id)?.value??'';
  const draft=()=>({title:val('name'),kg:val('kg'),reps:val('reps'),rest:val('rest')});
  const queue=()=>read('pending-sets')||[];
  let syncing=null;
  async function flush(){
    if(syncing)return syncing;
    const owner=state().profile.id;
    syncing=(async()=>{
      while(state().profile.id===owner && queue().length){
        const item=queue()[0];
        try{await write('journal_set',item);}
        catch(error){notice(error.message+' Подходы сохранены на устройстве.');return false;}
        if(state().profile.id!==owner)return false;
        save('pending-sets',queue().filter(x=>x.nonce!==item.nonce));
      }
      return true;
    })();
    try{return await syncing;}finally{syncing=null;}
  }
  async function act(cmd,v){
    if(cmd==='jr-compose'){composing=true;manualCatalog=null;draw();return;}
    if(cmd==='jr-compose-cancel'){composing=false;draw();return;}
    if(cmd==='jr-log'){manualCatalog=v||'';route('workout-log');return;}
    if(cmd==='jr-log-cancel'){manualCatalog=null;route('train');return;}
    if(cmd==='jr-log-save'){
      const out=await write('journal_log',{title:val('manual-title'),day:val('manual-day'),minutes:Number(val('manual-minutes')),catalog:val('manual-kind')});
      manualCatalog=null;route('session-history',out.workout);return;
    }
    if(cmd==='jr-clock'){await write('journal_clock',{id:active().id,state:v});draw();return;}
    if(cmd==='jr-credit'){const [id,game]=v.split(':');const out=await write('journal_credit',{id,game});notice(out.credited?'Сегодня засчитано. Результат остался личным.':'Сегодня уже было засчитано.');draw();return;}
    if(cmd==='jr-restart'){
      if(active()){route('journalTrain');return;}
      const old=state().workouts.find(w=>w.id===v);if(!old)return;
      await write('journal_start',{title:old.title,mode:old.mode==='manual'?'timed':old.mode||'sets',catalog:old.catalog||'',minutes:Math.max(1,Math.round((old.planned_seconds||old.elapsed_seconds||1200)/60)),steps:old.steps.map(s=>s.title)});
      trainingTab='sets';ending=false;route('journalTrain');return;
    }
    if(cmd==='jr-rest-toggle'||cmd==='jr-rest-end'){
      const w=active();if(!w)return;const clock=restClock(w),left=remaining(clock);
      const next=cmd==='jr-rest-end'?{end:0}:clock.paused!=null?{end:Date.now()/1000+left}:{paused:left};
      save('rest-clock-'+w.id,{stamp:w.rest_until,...next});
      draw();
      const target=cmd==='jr-rest-toggle'&&left?'jr-rest-toggle':'jr-tab:'+trainingTab;
      document.querySelector('button[data-a="'+target+'"]')?.focus({preventScroll:true});
      return;
    }
    if(cmd==='jr-tab'||cmd==='jr-frame'||cmd==='jr-muscle'){
      if(cmd==='jr-tab')trainingTab=v;
      if(cmd==='jr-frame')techniquePhase=Number(v);
      if(cmd==='jr-muscle')techniqueMuscle=v;
      draw();
      document.querySelector('button[data-a="'+CSS.escape(cmd+':'+v)+'"]')?.focus({preventScroll:true});
      if(cmd==='jr-tab')document.querySelector('.lift-heading')?.scrollIntoView({block:'start'});
      return;
    }
    if(cmd==='jr-start')trainingTab='sets';
    if(cmd==='jr-repeat'){
      const prior=active()?.sets.find(s=>s.position===Number(v));
      if(!prior)return;
      for(const [id,value] of [['jr-kg',prior.kg],['jr-reps',prior.reps]]){
        const input=document.getElementById(id);
        input.value=value;
        input.dispatchEvent(new Event('input',{bubbles:true}));
      }
      document.getElementById('jr-kg').focus();
      notice('Вес и повторы перенесены в новый подход.');return;
    }
    if(cmd==='jr-adjust'){
      const [id,step]=v.split(':');
      const input=document.getElementById(id);
      if(id==='jr-quantity'||id==='jr-grams'){
        input.value=Math.max(0,Number(((input.valueAsNumber||0)+Number(step)).toFixed(3)));
        input.dispatchEvent(new Event('input',{bubbles:true}));return;
      }
      const isReps=id==='jr-reps';
      input.value=Math.min(isReps?10000:1500,Math.max(isReps?1:0,Math.round(((weight(input.value)||0)+Number(step))*100)/100));
      input.dispatchEvent(new Event('input',{bubbles:true}));return;
    }
    if(cmd==='jr-start'){await write('journal_start',{title:val('name'),mode:'sets',steps:val('plan').split(/\n/).map(s=>s.trim()).filter(Boolean)});composing=false;}
    if(cmd==='jr-sync'){await flush();draw();return;}
    if(cmd==='jr-set'){
      const data=draft();
      if(!/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(data.kg.trim())||!Number.isFinite(weight(data.kg))||weight(data.kg)>1500)throw Error('Укажи вес от 0 до 1500 кг. Можно использовать запятую.');
      if(!data.title.trim()||data.title.length>80||Number(data.reps)<1||!Number.isInteger(Number(data.reps))||Number(data.reps)>10000||data.rest===''||Number(data.rest)<0||Number(data.rest)>3600)throw Error('Проверь упражнение, повторения и отдых.');
      data.kg=weight(data.kg);
      save('pending-sets',[...queue(),{...data,id:active().id,nonce:nonce()}]);
      if(await flush())notice(window.ritmDemo?'Подход сохранён на устройстве.':'Подход сохранён.','success');
    }
    if(cmd==='jr-next'){
      if(queue().length&&!await flush())return;
      const w=active(), step=w.steps.find(s=>s.status==='next');
      if(step){await write('journal_next',{id:w.id,idx:step.idx,status:v});save('set-'+w.id,{});}
    }
    if(cmd==='jr-finish')ending=true;
    if(cmd==='jr-end'){
      if(v!=='cancel'){
        if(queue().length&&!await flush())return;
        if(v==='discard'&&!window.confirm('Удалить занятие и все его подходы?'))return;
        const out=await write('journal_end',{id:active().id,status:v});
        ending=false;route(v==='discard'?'train':'session-history',v==='discard'?'':out.workout);return;
      }
      ending=false;
    }
    if(cmd==='jr-portion'){
      const input=document.querySelector('#jr-food-sheet :is(#jr-grams,#jr-quantity)');
      if(input){input.value=v;input.dispatchEvent(new Event('input',{bubbles:true}));}
      return;
    }
    if(cmd==='jr-repeat-meal'){
      const source=state().food_log.find(r=>r.id===v);
      if(!source)return;
      const {id,day,...values}=source;
      foodEditor('new',source.category||'',intakeDay||state().day,{...values,repeatOf:id});
      return;
    }
    if(cmd==='jr-meal'||cmd==='jr-edit'||cmd==='jr-cancel'){
      const dialog=document.getElementById('jr-food-sheet');
      if(cmd==='jr-cancel'||cmd==='jr-edit'&&!v){if(dialog){dialog.dataset.finished='cancel';dialog.close();}return;}
      const row=cmd==='jr-edit'?state().food_log.find(r=>r.id===v):null;
      foodEditor(row?.id||'new',row?.category||v,row?.day||(['food','journalFood'].includes(document.body.dataset.screen)?intakeDay:state().day)||state().day);return;
    }
    if(cmd==='jr-remove'){if(!window.confirm('Удалить эту запись питания?'))return;await write('journal_delete',{id:v});edit='';}
    if(cmd==='jr-food-save'){
      const dialog=document.getElementById('jr-food-sheet'),unit=dialog?.dataset.unit||'g';
      if(!val('category')){dialog.querySelector('#jr-category').reportValidity();return;}
      const data={title:val('name'),category:val('category')==='none'?'':val('category'),day:intakeDay,unit,recipe_id:dialog?.dataset.recipe||''};
      for(const k of [unit==='portion'?'quantity':'grams',...macros]){
        if(val(k)==='')throw Error(unit==='portion'?'Укажи съеденное количество порций.':'Заполни массу и показатели с этикетки.');
        data[k]=Number(val(k));
      }
      await write('journal_food',{...data,id:edit==='new'?'':edit});edit='';
      notice(window.ritmDemo?'Порция сохранена на устройстве.':'Порция сохранена в дневнике.','success');
    }
    if(cmd==='jr-metric')metric=v;
    if(cmd==='jr-period')period=Number(v);
    if(cmd==='jr-day'||cmd==='jr-food-day'){
      if(!validDay(v)||v>state().day)return;
      if(cmd==='jr-day')selected=v;
      else {intakeDay=v;edit='';}
      draw();
      document.querySelector('.ritm-days [data-a="'+CSS.escape(cmd+':'+v)+'"]')?.focus({preventScroll:true});
      return;
    }
    if(cmd==='jr-today')intakeDay=state().day;
    if(cmd==='jr-food-save'||cmd==='jr-remove'){
      const dialog=document.getElementById('jr-food-sheet');if(dialog){dialog.dataset.finished='saved';dialog.close();}
    }
    draw();
  }
  document.addEventListener('input',ev=>{if(document.body.dataset.screen==='journalTrain'&&active()&&ev.target.id.startsWith('jr-'))save('set-'+active().id,draft());});
  document.addEventListener('change',ev=>{if(ev.target.id==='jr-target'&&active()){const key='targets-'+active().id, plan=read(key)||{}, n=Number(ev.target.value);if(n===0||Number.isInteger(n)&&n>0&&n<=99){plan[val('name')]=n;save(key,plan);draw();}else notice('Выбери от 1 до 99 подходов.');}if(ev.target.id==='jr-exercise'){exercise=ev.target.value;draw();}if(ev.target.id==='jr-date'&&ev.target.value){intakeDay=ev.target.value;edit='';draw();}if(ev.target.id==='jr-stats-date'&&ev.target.value){selected=ev.target.value;draw();}});
  setInterval(()=>{const timedOutput=document.getElementById('jr-session-clock'),w=active();const resume=document.getElementById("resume-clock");if(resume&&w)resume.textContent=duration(elapsed(w));if(timedOutput&&w){const sec=elapsed(w);timedOutput.textContent=duration(sec);const remaining=document.getElementById('jr-session-remaining');if(remaining)remaining.textContent=sec<w.planned_seconds?'До выбранного времени · '+duration(w.planned_seconds-sec):'Выбранное время прошло';}const el=document.getElementById('jr-clock');if(el&&w){const left=remaining(restClock(active()));const ring=document.getElementById('rest-ring');if(ring){const toggle=el.closest('.lift-rest').querySelector('button');toggle.disabled=!left;}const dock=el.closest('.lift-rest');dock.hidden=!left;el.textContent=String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0');document.getElementById('rest-ring')?.style.setProperty('--rest',Math.min(100,left*100/Math.max(1,Number(dock.dataset.duration)||90))+'%');}},300);
  window.addEventListener('online',async()=>{if(state()?.profile&&queue().length){await flush();if(document.body.dataset.screen==='journalTrain')draw();}});
  return {duration,train,food,stats,history,session,activity,manualForm,act,active,elapsed,startCatalog,sync:flush,catalogFood:(preset,day)=>foodEditor('new','',day,preset),recipeFood:(preset,day)=>foodEditor('new',preset.category||'Ужин',day||state().day,preset),restoreEditor:({id,category,day,preset})=>{if(id==='new'||state().food_log.some(r=>r.id===id))foodEditor(id,category,day,preset);}};
}
