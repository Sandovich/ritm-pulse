from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops
out=Path('review');out.mkdir(exist_ok=True)
src=next(Path('C:/Users/User/.codex/codex-remote-attachments').glob('*/EAF06C47-F26B-45B8-871D-C5B8978142FB'))
refs=Path('../../../../design-reference');refs.mkdir(exist_ok=True)
with sync_playwright() as w:
 b=w.chromium.launch();p=b.new_page(viewport={'width':390,'height':844});p.on('pageerror',lambda e: print(e));p.goto('http://127.0.0.1:8796/docs/athletic/exact/?screen=today');p.locator('.weekbox').wait_for(timeout=45000)
 for i,k in enumerate(['today','pulse'],1):
  if i==2:p.locator('#nav [data-a="go:pulse"]').click();p.locator('[data-a="pickinline:move"]').click()
  p.evaluate('document.fonts.ready');p.wait_for_timeout(300);p.screenshot(path=out/(k+'.png'));p.screenshot(path=out/(k+'-full.png'),full_page=True);(out/(k+'.html')).write_text(p.locator('.exact').evaluate('el=>el.outerHTML'),'utf8');ref=Image.open(next(src.glob(str(i)+'-*')));ref.save(refs/(f'0{i}-'+k+'.png'));a=ref.resize((390,844));z=Image.open(out/(k+'.png')).convert('RGB');sheet=Image.new('RGB',(790,844),'#757575');sheet.paste(a);sheet.paste(z,(400,0));sheet.save(out/(k+'-compare.jpg'),quality=94);ImageChops.difference(a,z).save(out/(k+'-diff.png'))
  p.add_script_tag(path='../../../../refined-final/tools/visual-qa/node_modules/axe-core/axe.min.js');print(k,p.evaluate('async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.length])'))
 p.locator('[data-a=voteinline]').click();p.get_by_role('heading',name='Выбор сохранён').wait_for();p.reload();p.get_by_role('heading',name='Выбор сохранён').wait_for();b.close()
