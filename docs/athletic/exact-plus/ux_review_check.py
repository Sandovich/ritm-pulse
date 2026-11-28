"""Exercise the after-action states reported against 29bb792 in an isolated browser."""
from pathlib import Path
from time import perf_counter
import json
import os
from playwright.sync_api import expect, sync_playwright
from check import BASE, ENGINE

out = Path('review/ux')
out.mkdir(exist_ok=True)
save = ENGINE == 'chromium' and BASE.startswith('http://127.0.0.1')
url = BASE + '?screen=today&profile=review'

def run(browser):
    page = browser.new_page(viewport={'width':390,'height':844}, locale='ru-RU')
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    def btn(key, scope=None):
        return (scope or page).locator('[data-a="' + key + '"]').first
    def act(key, scope=None):
        btn(key, scope).click()
    def nav(view):
        act('go:'+view, page.locator('#nav'))
        expect(page.locator('body')).to_have_attribute('data-screen',view)
    def shot(name):
        if save:
            page.evaluate('document.fonts.ready')
            page.screenshot(path=out/(name+'.png'), animations='disabled')
    def state():
        return page.evaluate("ritmDemo.api('/api/me')")
    def reload():
        page.reload()
        page.locator('#nav button').first.wait_for(timeout=90000)

    start=perf_counter()
    page.goto(url)
    page.locator('.weekbox').wait_for(timeout=90000)
    cold=perf_counter()-start
    start=perf_counter()
    reload()
    warm=perf_counter()-start
    nav('pulse'); nav('today')
    initial=page.evaluate('history.length')
    act('homeplan')
    sheet=page.locator('#home-sheet[open]')
    for minutes in (5,20,30):
        act('time:'+str(minutes),sheet)
        expect(sheet).to_be_visible()
        assert page.evaluate('history.length')==initial+1
        for rect in sheet.locator('.planline').evaluate_all("els=>els.map(el=>el.getBoundingClientRect().height)"):
            assert 44 <= rect <= 100, rect
        plan=sheet.locator('.planline').all_text_contents()
        visible_plan=page.locator('#content .planline').all_text_contents()
        assert sheet.locator(':focus').get_attribute('data-a')=='time:'+str(minutes)
        if visible_plan:
            assert visible_plan==plan[-len(visible_plan):]
        else:
            assert len(plan)==1
        if minutes==5:
            assert len(plan)==1 and 'прогулка' in plan[0].lower()
            first=plan
            shot('plan-5')
        if minutes==30:
            assert plan!=first and all('мин' in row for row in plan)
            shot('plan-30')
    act('sheetclose',sheet)
    page.wait_for_function('!history.state.panel')
    expect(btn('homeplan')).to_be_focused()
    assert abs(page.evaluate('scrollY'))<=1
    page.go_back()
    expect(page.locator('body')).to_have_attribute('data-screen','pulse')
    page.go_forward()
    expect(page.locator('body')).to_have_attribute('data-screen','today')
    expect(page.locator('dialog[open]')).to_have_count(0)
    reload()
    act('homeplan')
    assert plan==sheet.locator('.planline').all_text_contents()
    act('sheetclose')
    page.wait_for_function('!history.state.panel')

    nav('pulse')
    act('pickinline:walk')
    act('voteinline')
    expect(page.get_by_role('heading',name='Выбор сохранён')).to_be_visible()
    result=page.get_by_role('button',name='Посмотреть результат')
    colors=result.evaluate("""el=>[getComputedStyle(el).color,getComputedStyle(el).backgroundColor].map(v=>{
      const rgb=v.match(/[\\d.]+/g).slice(0,3).map(n=>Number(n)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
      return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
    })""")
    contrast=(max(colors)+.05)/(min(colors)+.05)
    assert contrast>=4.5,contrast
    shot('choice-result')
    result.click()
    expect(page.locator('body')).to_have_attribute('data-screen','choice')
    nav('pulse')
    game=next(g for g in state()['games'] if g['mode']=='duel' and g['starts'] and g['active'])
    act('game:'+game['id'])
    expect(page.locator('.calendar i')).to_have_count(7)
    expect(page.locator('.score')).to_be_visible()
    shot('duel')
    me=next(p for p in game['participants'] if p['id']==state()['profile']['id'])
    if state()['day'] not in me['days']:
        act('play:'+game['id']); act('complete')
        expect(page.locator('body')).to_have_attribute('data-screen','game')
    expect(page.get_by_text('Сегодня засчитано',exact=False)).to_be_visible()

    nav('food')
    meal=page.locator('.mealrecord').first
    original=meal.inner_text()
    meal.click()
    dialog=page.locator('#jr-food-sheet[open]')
    expect(dialog).to_be_visible()
    dialog.locator('#jr-grams').fill('132')
    page.keyboard.press('Escape');expect(dialog).to_have_count(0)
    page.wait_for_function('!history.state.panel')
    meal.click();expect(dialog.locator('#jr-grams')).to_have_value('132')
    page.go_back()
    expect(dialog).to_have_count(0)
    assert page.locator('body').get_attribute('data-screen')=='food'
    page.go_forward()
    expect(dialog.locator('#jr-grams')).to_have_value('132')
    reload()
    expect(dialog.locator('#jr-grams')).to_have_value('132')
    act('jr-edit:',dialog)
    expect(dialog).to_have_count(0)
    page.wait_for_function('!history.state.panel')
    assert meal.inner_text()==original
    meal.click();dialog.locator('#jr-grams').fill('150')
    act('jr-food-save',dialog)
    expect(meal).to_contain_text('510 ккал')
    page.wait_for_function('!history.state.panel')
    reload()
    expect(meal).to_contain_text('510 ккал')
    page.locator('.intake-add').first.click()
    for field,value in dict(name='Учебный продукт',grams='100',kcal='120',protein='5',fat='4',carbs='16').items():
        dialog.locator('#jr-'+field).fill(value)
    act('jr-food-save',dialog)
    expect(page.get_by_text('Учебный продукт',exact=False).first).to_be_visible()
    expect(page.locator('dialog[open]')).to_have_count(0)
    for name in ['week','recipes','cart']:
        act('food-section:'+name)
        expect(btn('food-section:'+name)).to_have_attribute('aria-current','page')
    page.go_back()
    expect(btn('food-section:recipes')).to_have_attribute('aria-current','page')

    nav('store');act('product:RESET');act('book:RESET');act('receipt:paid')
    expect(page.get_by_role('heading',name='Оплата подтверждена')).to_be_visible()
    nav('today')
    continuation=btn('go:league-support',page.locator('#content'))
    expect(continuation).to_be_visible()
    expect(page.locator('#content .featured-cover')).to_have_count(0)
    continuation.scroll_into_view_if_needed()
    assert continuation.bounding_box()['height']<=125
    shot('today-paid')
    continuation.click()
    expect(page.get_by_role('heading',name='Твой сезон')).to_be_visible()
    nav('today');reload();expect(continuation).to_be_visible()
    nav('store');act('product:RESET');act('refund-review');act('receipt:refund')
    expect(page.get_by_role('heading',name='Возвращена вся сумма')).to_be_visible()
    nav('today');expect(page.locator('.featured-cover')).to_be_visible()
    nav('train');act('go:training-settings')
    expect(page.get_by_role('heading',name='История тренировок')).to_be_visible()
    assert page.locator('.history-session').first.bounding_box()['y'] < page.get_by_role('heading',name='Подбор занятий').bounding_box()['y']
    page.locator('.history-session').first.click();expect(page.locator('.jr-table')).to_be_visible();page.go_back()
    expect(page.get_by_role('heading',name='История тренировок')).to_be_visible()
    nav('today');act('go:profile');act('go:seasonplan')
    expect(page.locator('#comp')).to_have_count(0)
    expect(page.get_by_label('Цель · дни из 7',exact=False)).to_be_visible()
    nav('store');act('go:experts')
    for key,price in [('train','4 990'),('food','12 900')]:
        card=btn('expert:'+key)
        assert price in card.inner_text().replace(chr(160),' ')
        card.click()
        assert price in page.locator('.lc-price').inner_text().replace(chr(160),' ')
        expect(page.get_by_text('учебная цена',exact=False)).to_be_visible()
        act('product:'+('TRAIN' if key=='train' else 'NUTRI'))
        assert price in page.locator('#content').inner_text().replace(chr(160),' ')
        expect(page.locator('#content')).to_contain_text('28 дней')
        page.go_back();page.go_back()
    nav('store');act('solo:studio')
    act('solo-start:studio')
    expect(page.locator('body')).to_have_attribute('data-screen','work')
    assert state()['solo']['studio']['selected']
    page.go_back()
    expect(page.locator('.solo-progress')).to_be_visible()
    page.go_back()
    expect(page.locator('body')).to_have_attribute('data-screen','store')
    nav('pulse');page.get_by_role('button',name='Посмотреть результат').click()
    act('choice-demo')
    expect(page.get_by_role('heading',name='Друг выбрал твой ход.')).to_be_visible(timeout=90000)
    act('choice-complete')
    expect(page.get_by_role('heading',name='Ход выполнен.')).to_be_visible()
    assert not errors, errors
    print(ENGINE, 'PASS', 'cold %.2fs warm %.2fs contrast %.2f'%(cold,warm,contrast),flush=True)
    return dict(engine=ENGINE,cold=round(cold,2),warm=round(warm,2),contrast=round(contrast,2))

if __name__=='__main__':
    with sync_playwright() as p:
        browser=getattr(p,ENGINE).launch()
        result=run(browser)
        if BASE.startswith('http://127.0.0.1'):
            (out/(ENGINE+'.json')).write_text(json.dumps(result,indent=2),'utf-8')
        browser.close()
