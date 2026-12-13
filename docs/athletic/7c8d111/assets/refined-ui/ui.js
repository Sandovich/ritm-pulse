/* Screen ownership is explicit so that a migrated screen has one CSS cascade. */
window.RitmUI = (() => {
  function button(label, action, classes, glyph, escape, icon, pressed) {
    const tokens = classes.split(/\s+/);
    const variant = tokens.includes('chip') ? 'choice' : tokens.includes('secondary') ? 'secondary' :
      tokens.includes('btn') ? 'primary' : tokens.includes('linebtn') ? 'secondary' :
      tokens.includes('textbtn') ? 'text' : '';
    const kind = variant ? ' data-ritm-control="' + variant + '"' : '';
    const state = pressed === undefined ? '' : ' aria-pressed="' + pressed + '"';
    const text = escape(label);
    const content = (glyph ? icon(glyph, 18) : '') + (variant ? '<span>' + text + '</span>' : text);
    return '<button type="button" class="' + escape(classes) + '" data-a="' + escape(action) + '"' +
      kind + state + '>' + content + '</button>';
  }

  function group(label, classes, content) {
    const accessibleName = label ? ' role="group" aria-label="' + label + '"' : '';
    return '<div class="' + classes + '"' + accessibleName + '>' + content.join('') + '</div>';
  }

  function section(title, content, escape) {
    return '<section class="ritm-section"><h2>' + escape(title) + '</h2>' + content + '</section>';
  }

  function emptyState(title, message, action, classes, escape) {
    return '<section class="'+classes+'"><h2>'+escape(title)+'</h2><p>'+escape(message)+'</p>'+action+'</section>';
  }

  function feedback(element, message, tone='neutral') {
    element.dataset.feedback = tone;
    element.textContent = message;
  }

  function linkRow(action, title, note, glyph, escape, icon) {
    return '<button type="button" class="ritm-link-row" data-a="' + escape(action) + '">' +
      icon(glyph, 22) + '<span><strong>' + escape(title) + '</strong><small>' + escape(note) + '</small></span>' +
      icon('chevron-right', 18) + '</button>';
  }

  function daySelector({date,today,min='',action,calendar,escape,marked=new Set()}) {
    const time=new Date(date+'T12:00:00Z');
    const monday=new Date(time);
    monday.setUTCDate(time.getUTCDate()-(time.getUTCDay()+6)%7);
    const labels=new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
    const weekdays=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
    const days=weekdays.map((label,index)=>{
      const current=new Date(monday);
      current.setUTCDate(monday.getUTCDate()+index);
      const key=current.toISOString().slice(0,10);
      const disabled=key>today||(min&&key<min);
      return '<button type="button" class="ritm-day" data-variant="'+(date===key?'default':key===today?'accent':'ghost')+'" data-a="'+escape(action+':'+key)+'" aria-label="'+
        escape(labels.format(current)+(marked.has(key)?', есть записи':''))+'" aria-pressed="'+(date===key)+'"'+(key===today?' aria-current="date"':'')+
        (marked.has(key)?' data-recorded':'')+(disabled?' disabled':'')+'><span>'+label+'</span><strong>'+current.getUTCDate()+'</strong></button>';
    });
    return '<div class="ritm-date-selector">'+calendar+group('Дни недели','ritm-days',days)+'</div>';
  }

  function dateButton(day, today, icon, escape) {
    const title=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));
    return '<label class="day-picker">'+icon('calendar-days',18)+'<span>'+(day===today?'Сегодня, ':'')+escape(title)+'</span>'+icon('chevron-down',16)+
      '<input type="date" id="jr-date" aria-label="День дневника" max="'+escape(today)+'" value="'+escape(day)+'"></label>';
  }
  function weekPanel(progress, today, escape) {
    const bars=progress.days.map(({date,level})=>{
      const name=new Date(date+'T12:00:00Z').toLocaleDateString('ru-RU',{weekday:'short',timeZone:'UTC'});
      return '<span class="week-day"'+(date===today?' aria-current="date"':'')+'><i style="--level:'+Math.round(Math.min(1,Math.max(0,level))*100)+'%"></i>'+escape(name)+'</span>';
    }).join('');
    const value=Math.max(0,Math.round(progress.percent||0));
    return '<button class="week-panel" data-a="go:week" aria-label="Активность недели. '+escape(progress.caption)+'">'+
      '<span class="week-copy"><strong>Активность недели</strong><small>'+escape(progress.caption)+'</small></span>'+
      '<span class="week-bars" aria-hidden="true">'+bars+'</span>'+
      '<span class="week-total" style="--ratio:'+Math.min(100,value)+'%"><b>'+(progress.percent==null?'—':value+'%')+'</b></span></button>';
  }
  function statTile(name, value, escape) {
    return '<div class="stat-tile"><dt>'+escape(name)+'</dt><dd>'+escape(String(value))+'</dd></div>';
  }
  // Ischys ResumeWorkoutBar and FitKit GlassCard, MIT. See SOURCE_LOCK.json.
  function glassCard(children,{intensity=12,noBorder=false}={}) {
    return '<span class="glass-card'+(noBorder?' borderless':'')+'" style="--blur:'+intensity+'px">'+children+'</span>';
  }
  function resumeWorkoutBar({name,subtitle,picture,elapsed,paused},icon,escape){
    const row=picture+'<span class="resume-middle"><strong>'+escape(name)+'</strong><small>'+escape(subtitle)+'</small>'+
      '<span class="resume-time"><i class="resume-halo'+(paused?' paused':'')+'"></i>'+(paused?'Пауза · ':'')+
      '<output id="resume-clock" role="timer">'+elapsed+'</output></span></span>'+
      '<span class="resume-pill">Продолжить'+icon('chevron-right',16)+'</span>';
    return '<button type="button" class="training-resume" data-a="go:journalTrain">'+glassCard(row,{intensity:20})+'</button>';
  }
  function nav(items, selected, icon) {
    return items.map(([id, name, glyph]) =>
      '<button type="button" data-a="go:' + id + '" class="' +
      (id === selected ? 'active ' : '') + (id === 'pulse' ? 'pulse-nav' : '') +
      '" ' + (id === selected ? 'aria-current="page"' : '') + '>' +
      icon(glyph, 24) + '<span>' + name + '</span></button>').join('');
  }
  return {resumeWorkoutBar, weekPanel, statTile, button, group, section, emptyState, linkRow, daySelector, dateButton, feedback, nav};
})();
