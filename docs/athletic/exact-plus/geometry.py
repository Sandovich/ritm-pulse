"""Audit rendered composition at mobile widths. Use --capture to refresh review evidence."""
import io
import os
import sys
from collections import Counter
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

URL=os.getenv('RITM_CHECK_URL','http://127.0.0.1:8796/docs/athletic/exact-plus/')
scan=r"""()=>{
 const errors=[], probes=[];
 const intersects=(a,b)=>a.x<b.x+b.width-1&&a.x+a.width>b.x+1&&a.y<b.y+b.height-1&&a.y+a.height>b.y+1;
 const inside=(a,b,t=1.6)=>a.x>=b.x-t&&a.y>=b.y-t&&a.x+a.width<=b.x+b.width+t&&a.y+a.height<=b.y+b.height+t;
 const rect=r=>({x:r.x,y:r.y,width:r.width,height:r.height});
 for(const img of document.querySelectorAll('main img[data-asset], #head img[data-asset]')){
  const asset=RitmArt.assets[img.dataset.asset], r=img.getBoundingClientRect();
  if(!r.width||!r.height)continue;
  const css=getComputedStyle(img), warn=type=>errors.push(asset.id+' '+type);
  if(!img.complete||!img.naturalWidth){warn('missing image');continue}
  const ow=img.naturalWidth,oh=img.naturalHeight;
  if(css.objectFit==='fill'&&Math.abs(ow/oh-r.width/r.height)>.03)warn('stretched');
  const contain=css.objectFit==='contain', scale=(contain?Math.min:Math.max)(r.width/ow,r.height/oh);
  const dw=ow*scale, dh=oh*scale, [xp,yp]=css.objectPosition.split(' ').map(v=>parseFloat(v)/100);
  const image={x:r.x+(r.width-dw)*xp,y:r.y+(r.height-dh)*yp,width:dw,height:dh};
  const box=img.closest('[data-composition],.image-hero,.recwork,.featured-cover,.resetcover,.picture,.edition-hero,.offer-tile,.xfriend,.planline,.recipe-detail');
  const clip=img.closest('.art-frame')?.getBoundingClientRect()||r;
  const faceBoxes=asset.faceSafeZones.map(z=>({x:image.x+z.x*dw,y:image.y+z.y*dh,width:z.width*dw,height:z.height*dh}));
  for(const z of faceBoxes)if(!inside(z,clip,3))warn('head clipped '+JSON.stringify([rect(clip),z]).slice(0,190));
  if(!box)continue;
  const outer=box.getBoundingClientRect(), walker=document.createTreeWalker(box,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
   const n=walker.currentNode;if(!n.textContent.trim()||n.parentElement.closest('svg'))continue;
   const range=document.createRange();range.selectNodeContents(n);
   for(const tx of range.getClientRects()){
    if(!tx.width||!tx.height)continue;
    if(!inside(tx,outer,2))warn('text outside '+n.textContent.trim().slice(0,28)+' '+JSON.stringify([rect(tx),rect(outer)]));
    if(faceBoxes.some(z=>intersects(z,tx)))warn('face/text '+n.textContent.trim().slice(0,28));
    if(intersects(tx,clip)&&intersects(tx,image))probes.push({r:rect(tx),text:n.textContent.trim(),color:getComputedStyle(n.parentElement).color});
   }
  }
  const link=box.querySelector('.media-link'), icon=link?.querySelector('svg');
  if(icon){const a=icon.getBoundingClientRect(),rg=document.createRange();rg.selectNodeContents(link.firstChild);
   const t=rg.getBoundingClientRect();if(a.x-(t.x+t.width)<7.8||!inside(a,outer))warn('icon contrast/spacing');}
  const copy=box.querySelector('.media-copy');
  if(copy&&parseFloat(getComputedStyle(copy).paddingInlineStart)<RitmArt.tokens.imageLayouts.editorialCard.contentPadding)warn('caption padding');
 }
 if(document.documentElement.scrollWidth>innerWidth)errors.push('horizontal overflow');
 return {errors,probes};
}"""
def luminance(rgb):
    channels=[x/255 for x in rgb]
    vals=[x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in channels]
    return sum(x*y for x,y in zip(vals,[.2126,.7152,.0722]))
def check_page(page):
    import re
    page.evaluate("Promise.all([document.fonts.ready,...Array.from(document.images,i=>i.decode().catch(()=>{}))])")
    page.evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
    result=page.evaluate(scan)
    probes=result['probes']
    if probes:
        style=page.add_style_tag(content='main *{-webkit-text-fill-color:transparent!important;text-shadow:none!important}')
        initial_scroll=page.evaluate('scrollY')
        try:
            for probe in probes:
                r=probe['r']
                absolute=r['y']+initial_scroll
                page.evaluate('(y)=>window.scrollTo({top:y,behavior:"instant"})',max(0,absolute-240))
                page.evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
                top=page.evaluate('scrollY')
                shot=Image.open(io.BytesIO(page.screenshot())).convert('RGB')
                fg=luminance([int(n) for n in re.findall(r'\d+',probe['color'])[:3]])
                samples=[]
                for dx,dy in [(.2,.5),(.5,.3),(.8,.7)]:
                    x=int(r['x']+r['width']*dx);y=int(absolute+r['height']*dy-top)
                    if 0<=x<shot.width and 0<=y<shot.height:
                        bg=luminance(shot.getpixel((x,y)));samples.append((max(fg,bg)+.05)/(min(fg,bg)+.05))
                if samples and min(samples)<4.5:result['errors'].append('text on photo contrast '+str(round(min(samples),2))+' '+probe['text'])
        finally:
            style.evaluate('(e)=>e.remove()')
            page.evaluate('(y)=>window.scrollTo({top:y,behavior:"instant"})',initial_scroll)
    return result['errors']
with sync_playwright() as pw:
    engine=os.getenv('RITM_BROWSER','chromium')
    browser=getattr(pw,engine).launch()
    pg=browser.new_page(viewport=dict(width=390,height=844))
    pg.goto(URL+'?screen=today&profile=review');pg.locator('.weekbox').wait_for(timeout=90000)
    problems=Counter()
    def nav(r):pg.locator('#nav [data-a="go:'+r+'"]').click()
    def act(k):pg.locator('[data-a="'+k+'"]').first.click()
    def audit(route,long=False):
        for width in [320,375,390,430]:
            pg.set_viewport_size(dict(width=width,height=844));pg.evaluate('scrollTo(0,0)')
            for issue in check_page(pg):problems[(route,width,issue)]+=1
        pg.set_viewport_size(dict(width=390,height=844))
        if '--capture' in sys.argv and route in ('arena','profile','recipes','FOOD','DUO'):
            pg.evaluate('scrollTo(0,0)')
            pg.screenshot(path='review/'+route.lower()+'-detail.png',animations='disabled')
    audit('today');nav('pulse');audit('pulse');act('go:arena');audit('arena');nav('train');audit('train')
    if '--capture' in sys.argv:
        pg.locator('.media-grid').first.screenshot(path='review/author-programs.png')
    for selector in ['.image-hero h1','.media-card strong']:
        node=pg.locator(selector).first;old=node.inner_text()
        node.evaluate("(e)=>e.textContent='Персональная программа восстановления и функциональной подготовки'")
        audit('long '+selector);node.evaluate('(e,v)=>e.textContent=v',old)
    act('go:journalTrain');audit('session');nav('food');audit('food');act('food-section:recipes');audit('recipes')
    nav('store');audit('store');act('product:RESET');audit('RESET');pg.go_back();act('product:FOOD');audit('FOOD');pg.go_back();act('product:DUO');audit('DUO');pg.go_back();act('go:experts');audit('experts');act('expert:train');audit('expert');nav('today');act('go:profile');audit('profile')
    print(engine,'geometry:',sum(problems.values()),'findings')
    for item,n in problems.items():print(*item,n)
    browser.close()
    if problems:sys.exit(1)
