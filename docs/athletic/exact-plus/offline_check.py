from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import tempfile,os
axe=Path(os.getenv('RITM_AXE','../../../../refined-final/tools/visual-qa/node_modules/axe-core/axe.min.js')).resolve()
base=os.getenv('RITM_CHECK_URL','http://127.0.0.1:8796/docs/athletic/exact-plus/')
out=Path(os.getenv('RITM_REVIEW_OUT','review'))
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch()
 with tempfile.TemporaryDirectory() as td:
  ctx=b.new_context(viewport={'width':390,'height':844},locale='ru-RU',record_video_dir=td,record_video_size={'width':390,'height':844})
  pg=ctx.new_page();pg.goto(base+'?screen=today&profile=review');pg.locator('.today-next').wait_for(timeout=90000)
  def act(k):
   pg.locator('[data-a="'+k+'"]').first.click()
   pg.wait_for_timeout(580)
  def nav(k):
   pg.locator('#nav [data-a="go:'+k+'"]').click();pg.wait_for_timeout(460)
  def audit(k):
   pg.add_script_tag(path=axe);issues=pg.evaluate("async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>({id:v.id,n:v.nodes.length,examples:v.nodes.slice(0,3).map(i=>i.target)}))");print('AXE',k,issues,flush=True);assert not issues,(k,issues)
  audit('today');nav('pulse');audit('pulse');pg.get_by_role('button',name='Выбрать дело',exact=True).click();act('choice-pick:move');act('choice-vote');nav('pulse');audit('pulse-confirmed')
  nav('train');audit('train');act('go:journalTrain');act('jr-tab:tech');act('jr-tab:sets');audit('session')
  pg.locator('#jr-kg').fill('14');pg.locator('#jr-reps').fill('8');act('jr-set');pg.locator('.lift-status').wait_for()
  pg.screenshot(path=out/'session-progress.png');act('jr-tab:history');act('jr-tab:sets')
  nav('food');audit('food');pg.locator('[data-a^="meal-edit:"]').first.click();pg.wait_for_timeout(500)
  pg.locator('#jr-grams').fill('120');act('jr-food-save')
  nav('store');audit('store');act('product:RESET');pg.go_back();act('go:experts');act('product:TRAIN');expect(pg.locator('.expert-intro')).to_be_visible();nav('today')
  v=pg.video;ctx.close();v.save_as(out/'route.webm')
 ctx=b.new_context(viewport={'width':390,'height':844});pg=ctx.new_page()
 pg.goto(base+'?screen=today&profile=review');pg.locator('.today-next').wait_for(timeout=90000)
 pg.locator('#nav [data-a="go:train"]').click();pg.locator('[data-a="go:journalTrain"]').first.click()
 pg.locator('.lift').wait_for()
 pg.wait_for_function("Boolean(navigator.serviceWorker.controller)",timeout=40000)
 ctx.set_offline(True);pg.reload(wait_until='domcontentloaded');pg.locator('.lift-status').wait_for(timeout=40000)
 pg.locator('#jr-kg').fill('16');pg.locator('#jr-reps').fill('7');pg.locator('[data-a="jr-set"]').click()
 expect(pg.locator('.lift-status')).to_contain_text('3 из 3')
 pg.reload(wait_until='domcontentloaded');pg.locator('.lift-status').wait_for(timeout=40000);expect(pg.locator('.lift-status')).to_contain_text('3 из 3')
 ctx.set_offline(False);pg.reload();pg.locator('.lift-status').wait_for(timeout=40000);expect(pg.locator('.lift-status')).to_contain_text('3 из 3')
 print('OFFLINE: recorded, reloaded offline and reconnected.',flush=True)
 ctx.close();b.close()
