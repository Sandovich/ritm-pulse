"""Measure R2 at mobile viewport sizes, plus a synthetic 200% text stress test."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

SCALE_TEXT = """() => {
 const text = [...document.querySelectorAll('#content *,#head *,#nav *')]
    .filter(el=>el instanceof HTMLElement && (el.childElementCount===0 || [...el.childNodes].some(n=>n.nodeType===3 && n.textContent.trim())));
 const sizes=text.map(el=>[el,parseFloat(getComputedStyle(el).fontSize)]);
 sizes.forEach(([el,size])=>{el.style.setProperty('font-size',size*2+'px','important');el.style.setProperty('line-height','1.35','important')});
}"""
GEOMETRY = """() => {
 const root=document.querySelector('.logic-pulse'),first=root.querySelector('.pulse-card');
 const check=el=>{const r=el.getBoundingClientRect();return r.width>0 && r.height>0;};
 const clips=[...document.querySelectorAll('#content :is(h1,h2,h3,p,.pulse-card-action),#nav button')]
  .filter(check).filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.textContent.trim().slice(0,45));
 const h=root.querySelector('h1');
 return {singleLineTitle:h.offsetHeight<=parseFloat(getComputedStyle(h).lineHeight)+2,width:innerWidth,scrollWidth:document.documentElement.scrollWidth,clips,
   sections:parseFloat(getComputedStyle(root).rowGap), cards:parseFloat(getComputedStyle(first.parentElement).rowGap),
   action:first.querySelector('button').getBoundingClientRect().height, active:document.querySelectorAll('#nav [aria-current=page]').length};
}"""

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('base')
    parser.add_argument('out',type=Path)
    parser.add_argument('--engine',default='chromium')
    args=parser.parse_args()
    results=[]
    with sync_playwright() as p:
        browser=getattr(p,args.engine).launch()
        for width in (320,375,390,430):
            page=browser.new_page(viewport={'width':width,'height':844},is_mobile=True,has_touch=True,locale='ru-RU')
            page.goto(args.base+'?screen=today&profile=review')
            next_step=page.locator('.today-next')
            next_step.wait_for(timeout=90000)
            page.locator('#nav [data-a="go:pulse"]').click()
            expect(page.get_by_role('heading',name='Твой следующий шаг')).to_be_visible()
            for factor in (1,2):
                if factor==2:page.evaluate(SCALE_TEXT)
                page.evaluate("document.fonts.ready")
                page.evaluate("scrollTo(0,0)")
                values=page.evaluate(GEOMETRY)
                values.update(typeSize=factor,width=width)
                results.append(values)
                page.mouse.move(0,0)
                page.screenshot(path=args.out/f'{args.engine}-pulse-{width}-{factor}x.png')
                last=page.get_by_role('button',name='Настроить поддержку друзей')
                last.scroll_into_view_if_needed()
                lastbox=last.bounding_box(); nav=page.locator('#nav').bounding_box()
                if lastbox['y']+lastbox['height']>nav['y']:
                    page.evaluate('scrollTo(0,document.documentElement.scrollHeight)')
                    lastbox=last.bounding_box()
                values['bottomClearance']=round(nav['y']-lastbox['y']-lastbox['height'],1)
                if width==390 and factor==1:
                    page.screenshot(path=args.out/f'{args.engine}-pulse-lower.png')
            page.keyboard.press('Tab')
            values['focused']=page.evaluate("document.activeElement.tagName")
            page.close()
        browser.close()
    (args.out/(args.engine+'-geometry.json')).write_text(json.dumps(results,indent=2,ensure_ascii=False),encoding='utf8')
    print(results)
    assert all(r['scrollWidth']==r['width'] and r['singleLineTitle'] and r['active']==1 and r['cards']==16 and r['sections']==24 and r['action']>=44 and not r['clips'] and r['bottomClearance']>=0 for r in results)

if __name__=='__main__':main()
