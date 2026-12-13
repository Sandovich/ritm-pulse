/* Image roles share source metadata. Text stays outside portraits, recipes and small covers. */
window.RitmMedia = (() => {
  const {tokens,assets}=window.RitmArt;
  const style=document.documentElement.style;
  for(const [key,type] of Object.entries(tokens.typography)){
    if(typeof type==='object'){style.setProperty('--type-'+key,type.size+'px');style.setProperty('--weight-'+key,type.weight);}
  }
  style.setProperty('--editorial-padding',tokens.imageLayouts.editorialCard.contentPadding+'px');
  style.setProperty('--expert-ratio',tokens.expertCard.portraitAspectRatio.replace(':',' / '));
  style.setProperty('--compact-gap',tokens.imageLayouts.compactMediaCard.imageTextGap+'px');
  const lengths={gap:tokens.global.minimumImageTextGap,padding:tokens.global.minimumContentPadding,iconGap:tokens.global.minimumIconTextGap,titleGap:tokens.expertPortrait.titleGap,priceGap:tokens.expertPortrait.priceGap};
  for(const [name,n] of Object.entries(lengths))style.setProperty('--media-'+name,n+'px');
  for(const [role,rule] of Object.entries(tokens)){
    if(rule.aspectRatio)style.setProperty('--ratio-'+role,rule.aspectRatio.replace(':',' / '));
  }
  style.setProperty('--hero-blend','linear-gradient(to right,'+tokens.screenHero.gradient.stops.map(([x,color])=>color+' '+(100*x)+'%').join(',')+')');
  const escape=value=>String(value).replace(/[&"<>]/g,c=>({'&':'&amp;','"':'&quot;','<':'&lt;','>':'&gt;'}[c]));
  function image(id,alt='',cls='',role){
    if(id==='walk-park')return '<img class="'+escape(cls)+'" src="assets/walk-park.svg" alt="" width="360" height="360">';
    const a=assets[id];
    if(!a)return '';
    const type=role||a.usage;
    return '<img data-asset="'+escape(id)+'" data-image-role="'+escape(type)+'" class="'+escape(cls)+'" width="'+a.width+'" height="'+a.height+'" src="'+a.src+'" style="--fx:'+a.focalPoint.x*100+'%;--fy:'+a.focalPoint.y*100+'%" alt="'+escape(alt)+'" decoding="async">';
  }
  function frame(role,id,alt=''){
    return '<span class="art-frame" data-frame="'+role+'">'+image(id,alt,'',role)+'</span>';
  }
  function hero(id,content,cls){
    return '<header class="image-hero '+cls+'" data-composition="screenHero">'+frame('screenHero',id)+'<div class="hero-content">'+content+'</div></header>';
  }
  function card({action,role,art,eyebrow,title,note,price,term,link,name},icon){
    return '<button type="button" class="media-card" data-composition="'+role+'" data-a="'+escape(action)+'">'+frame(role,art)+'<span class="media-copy"><small>'+escape(eyebrow)+'</small>'+'<strong>'+escape(title)+'</strong><span>'+escape(note)+'</span>'+(name?'<span>'+escape(name)+'</span>':'')+'<b>'+escape(price)+'</b><span>'+escape(term)+'</span><span class="media-link">'+escape(link)+icon('arrow-up-right',18)+'</span></span></button>';
  }
  // Resolve responsive media slots on container resize, including split view and rotation.
  const slots = new Set();
  function sizeSlot(el){
    const ratio = getComputedStyle(el).getPropertyValue('--slot-ratio').trim();
    if(!ratio)return;
    const height = Math.round(el.getBoundingClientRect().width / Number(ratio));
    if(height>0 && el.style.height!==height+'px')el.style.height=height+'px';
  }
  const observer = new ResizeObserver(entries=>entries.forEach(({target})=>sizeSlot(target)));
  function mount(root){
    for(const el of slots.keys())if(!el.isConnected){observer.unobserve(el);slots.delete(el);}
    for(const el of root.querySelectorAll('.media-card>.art-frame,.art-detail>.art-frame,.recipe-thumb')){
      if(!slots.has(el)){slots.add(el);observer.observe(el);}
      sizeSlot(el);
    }
  }
  return {image,frame,hero,card,mount};
})();
