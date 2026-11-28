from playwright.sync_api import sync_playwright
from pathlib import Path
from PIL import Image,ImageDraw
out=Path('review');out.mkdir(exist_ok=True)
with sync_playwright() as w:
 b=w.chromium.launch();p=b.new_page(viewport=dict(width=390,height=844));p.on('pageerror',lambda e:print(e,flush=True));p.goto('http://127.0.0.1:8796/docs/athletic/exact-plus/?screen=today')
 def act(a):p.locator('[data-a="'+a+'"]').first.click()
 def shot(k):
  p.evaluate('scrollTo(0,0)');p.wait_for_timeout(240);assert p.evaluate('document.documentElement.scrollWidth<=390');p.screenshot(path=out/(k+'.png'))
 p.locator('.weekbox').wait_for(timeout=60000);shot('today');act('go:pulse');act('pickinline:move');shot('pulse');act('voteinline');p.get_by_role('heading',name='Выбор сохранён').wait_for()
 p.locator('#nav [data-a="go:food"]').click();shot('food');act('go:journalFood');p.locator('#jr-date').wait_for()
 p.locator('#nav [data-a="go:train"]').click();shot('train');act('rp-filter:Сила');p.locator('.recwork').click();p.go_back();act('go:journalTrain');p.locator('#jr-plan').fill('Жим гантелей лёжа');act('jr-start');p.locator('#jr-kg').fill('12');p.locator('#jr-reps').fill('10');act('jr-set');p.locator('.jr-table').wait_for();shot('session');p.reload();p.locator('.jr-table').wait_for(timeout=30000);assert '12' in p.locator('.jr-table').inner_text();b.close()
src=next(Path('C:/Users/User/.codex/codex-remote-attachments').glob('*/E68943C5-90B6-4852-8A08-3704451F6705'))
canvas=Image.new('RGB',(780*3,844));mini=Image.new('RGB',(195*5,422))
for i,k in enumerate(['food','train','session']):
 a=Image.open(next(src.glob(str(i+1)+'-*'))).resize((390,844));canvas.paste(a,(780*i,0));canvas.paste(Image.open(out/(k+'.png')),(780*i+390,0))
for i,k in enumerate(['today','pulse','food','train','session']):mini.paste(Image.open(out/(k+'.png')).resize((195,422)),(195*i,0))
canvas.save(out/'references.jpg',quality=95);mini.save(out/'overview.jpg',quality=95)
