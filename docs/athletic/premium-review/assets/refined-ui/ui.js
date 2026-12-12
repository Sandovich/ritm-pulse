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

  function daySelector({date,today,min='',action,calendar,escape}) {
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
      return '<button type="button" class="ritm-day" data-a="'+escape(action+':'+key)+'" aria-label="'+
        escape(labels.format(current))+'" aria-pressed="'+(date===key)+'"'+(key===today?' aria-current="date"':'')+
        (disabled?' disabled':'')+'><span>'+label+'</span><strong>'+current.getUTCDate()+'</strong></button>';
    });
    return '<div class="ritm-date-selector">'+calendar+group('Дни недели','ritm-days',days)+'</div>';
  }

  function nav(items, selected, icon) {
    return items.map(([id, name, glyph]) =>
      '<button type="button" data-a="go:' + id + '" class="' +
      (id === selected ? 'active ' : '') + (id === 'pulse' ? 'pulse-nav' : '') +
      '" ' + (id === selected ? 'aria-current="page"' : '') + '>' +
      icon(glyph, 24) + '<span>' + name + '</span></button>').join('');
  }
  return {button, group, section, emptyState, linkRow, daySelector, feedback, nav};
})();
