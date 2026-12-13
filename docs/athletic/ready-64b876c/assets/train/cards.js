window.createTrainCards = ({b,e,formOf}) => {
  const {exercise,muscles,summarize}=RitmTrainLibrary;
  const setsLabel=n=>n+' '+formOf(n,'подход','подхода','подходов');
  const geometry='assets/train/body-geometry.svg';

  function diagram(groups,interactive=false) {
    return '<div class="train-diagram" aria-hidden="true">'+
      [['front','0 0 724 1448','Спереди'],['back','724 0 724 1448','Сзади']].map(([side,box,label])=>
        '<figure><svg viewBox="'+box+'" focusable="false">'+
        '<use href="'+geometry+'#'+side+'"/>'+
        Array.from(groups).filter(([slug])=>side==='front'||slug!=='chest').map(([slug,variant])=>
          '<use href="'+geometry+'#'+side+'-'+slug+'" '+(interactive?'data-a="jr-muscle:'+slug+'" ':'')+'class="'+variant+'"/>'
        ).join('')+'</svg><figcaption>'+label+'</figcaption></figure>'
      ).join('')+'</div>';
  }

  function technique(title,phase,selection,preview) {
    const entry=exercise(title);
    if(!entry||(!preview&&entry.review!=='approved')){
      return '<section class="train-card"><h2>Анатомия и техника</h2><p>Проверенные материалы для этого упражнения пока не опубликованы.</p></section>';
    }
    const groups=new Map([[entry.primary,'train-muscle-primary'],...entry.secondary.map(slug=>[slug,'train-muscle-secondary'])]);
    const selected=groups.has(selection)?selection:entry.primary;
    groups.set(selected,'train-muscle-selected');
    const frame=Number.isInteger(phase)&&entry.frames[phase]?phase:0;
    const pose=entry.frames[frame],credit=entry.credit;
    return '<section class="train-card"><header><h2>Фазы движения</h2><small>Учебная схема</small></header>'+
      '<figure class="train-technique-figure"><img src="assets/train/'+e(pose.file)+'" width="512" height="512" alt="'+e(pose.label)+'">'+
      '<figcaption>Фаза '+(frame+1)+' из '+entry.frames.length+' · '+e(pose.label)+'</figcaption></figure>'+
      RitmUI.group('Фазы движения','ritm-options train-phases',entry.frames.map((_,i)=>
        b('Фаза '+(i+1),'jr-frame:'+i,'chip','',frame===i).replace('<span>','<img alt="" width="44" height="44" src="assets/train/'+e(entry.frames[i].file)+'"><span>')))+
      '<p class="train-credit"><a href="'+e(credit.source)+'">'+e(credit.name)+'</a> · <a href="'+e(credit.terms)+'">'+e(credit.license)+'</a></p>'+
      (entry.review==='pending'?'<p class="muted">Ожидается проверка тренером.</p>':'')+'</section>'+
      '<section class="train-card"><h2>Какие мышцы работают</h2>'+diagram(groups,true)+
      RitmUI.group('Мышцы упражнения','ritm-options',Array.from(groups.keys(),slug=>
        b(muscles[slug],'jr-muscle:'+slug,'chip','',selected===slug)))+
      '<p aria-live="polite">'+e(muscles[selected])+' · '+(selected===entry.primary?'основная группа':'вспомогательная группа')+'</p>'+
      '</section>';
  }

  function workload(sets) {
    if(!sets.length)return '';
    const {counts,unknown}=summarize(sets);
    return '<section class="train-card"><h2>Мышцы в журнале</h2>'+
      (counts.size?'<p>Подходы по основной группе упражнения.</p>'+
        diagram(new Map(Array.from(counts.keys(),slug=>[slug,'train-muscle-primary'])))+
        '<dl class="train-muscle-counts">'+Array.from(counts,([slug,count])=>
          '<div><dt>'+e(muscles[slug])+'</dt><dd>'+setsLabel(count)+'</dd></div>').join('')+'</dl>':'')+
      (unknown?'<p class="muted">Группа не указана · '+setsLabel(unknown)+'. Эти записи доступны в истории.</p>':'')+
      '</section>';
  }

  return {technique,workload};
};
