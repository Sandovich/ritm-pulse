"""Run from this directory against the local Pages checkout."""
from pathlib import Path
import os
from PIL import Image
from playwright.sync_api import sync_playwright, expect

OUT=Path('review')
BASE=os.getenv('RITM_CHECK_URL','http://127.0.0.1:8796/docs/athletic/exact-plus/')
ENGINE=os.getenv('RITM_BROWSER','chromium')
SAVE=ENGINE=='chromium' and BASE.startswith('http://127.0.0.1')
sources=OUT/'refs'
refs={'session':'05-smart-train','train':'04-training','pulse':'02-pulse','today':'01-today','food':'03-food'}

def exercise_run(browser):
    page=browser.new_page(viewport={'width':390,'height':844},locale='ru-RU',timezone_id='Europe/Moscow')
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    def action(name):
        page.locator('[data-a="'+name+'"]').first.click()
    def nav(name):
        page.locator('#nav [data-a="go:'+name+'"]').click()
        expect(page.locator('dialog[open]')).to_have_count(0)
    def shot(name):
        page.evaluate('scrollTo(0,0)')
        page.evaluate("Promise.all([document.fonts.ready,...Array.from(document.images,i=>i.decode().catch(()=>{}))])")
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),name
        if SAVE:
            page.screenshot(path=OUT/(name+'.png'),animations='disabled')
            if name in refs:
                original=Image.open(sources/(refs[name]+'.png')).convert('RGB')
                pair=Image.new('RGB',(390,1700),'#a7acaa')
                pair.paste(original.resize((390,844),Image.Resampling.LANCZOS))
                pair.paste(Image.open(OUT/(name+'.png')),(0,856))
                pair.save(OUT/(name+'-compare.jpg'),quality=96)
    page.goto(BASE+'?screen=today&profile=review')
    page.locator('.weekbox').wait_for(timeout=90000)
    shot('today')
    nav('pulse');action('pickinline:move');shot('pulse');action('voteinline')
    expect(page.get_by_role('heading',name='Выбор сохранён')).to_be_visible()
    nav('train');shot('train');action('rp-filter:Сила');page.locator('.recwork').click();page.go_back()
    action('go:journalTrain');shot('session')
    plot=page.locator('.lift-plot').bounding_box()
    assert plot['y']+plot['height']<=page.locator('#nav').bounding_box()['y'],plot
    assert page.locator('.atlas').evaluate('im=>im.naturalWidth')>=500
    expect(page.locator('.phase-thumb img')).to_have_count(3)
    action('jr-tab:tech');expect(page.get_by_text('Ожидается проверка тренером.',exact=False)).to_be_visible()
    action('jr-tab:sets');action('jr-tab:history');expect(page.get_by_role('heading',name='Результаты по занятиям')).to_be_visible();action('jr-tab:sets')
    page.locator('#jr-kg').fill('14');page.locator('#jr-reps').fill('8');action('jr-set')
    expect(page.locator('.lift-status')).to_contain_text('Подход 3 из 3')
    action('jr-rest-toggle');expect(page.locator('[data-a="jr-rest-toggle"]')).to_have_attribute('aria-pressed','true')
    page.reload();page.locator('.lift-status').wait_for(timeout=60000)
    expect(page.locator('.lift-status')).to_contain_text('Подход 3 из 3')
    nav('food');shot('food')
    for key in ['food-section:week','food-section:recipes','food-section:cart','homefood']:
        action(key);expect(page.locator('body')).to_have_attribute('data-screen','food-tools');nav('food')
    page.locator('.mealrecord').first.click();page.locator('#jr-grams').fill('150');action('jr-food-save')
    expect(page.locator('#jr-food-sheet')).to_have_count(0);nav('food');expect(page.locator('.mealrecord').first).to_contain_text('510 ккал')
    nav('store');shot('store');action('product:RESET');shot('product');page.go_back();action('go:experts');shot('experts');action('expert:train');shot('expert')
    nav('today')
    for width in [320,375,390,430]:
        page.set_viewport_size({'width':width,'height':844})
        for route in ['pulse','food','train','store','today']:
            nav(route);assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,route)
    page.set_viewport_size({'width':390,'height':844})
    page.goto(BASE+'?screen=today');page.locator('.weekbox').wait_for(timeout=60000);nav('food');shot('food-empty')
    expect(page.locator('.mealrecord')).to_have_count(0)
    assert not errors,errors
    print(ENGINE,'PASS. Chart bottom',round(plot['y']+plot['height']), 'CSS px. Isolated review profile and fresh profile verified.')

if __name__=='__main__':
    with sync_playwright() as w:
        browser=getattr(w,ENGINE).launch()
        exercise_run(browser)
        browser.close()
