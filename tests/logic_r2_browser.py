"""Exercise R2 through mobile browser controls. Use a fresh synthetic context for each path."""
import argparse
import json
from pathlib import Path
from time import perf_counter
from playwright.sync_api import expect, sync_playwright


def run(browser, base, output, engine, width=390):
    report = {}
    context = browser.new_context(viewport={'width': width, 'height': 844}, is_mobile=True,
                                  has_touch=True, device_scale_factor=1, locale='ru-RU')
    page = context.new_page()
    page.set_default_timeout(30000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))

    def open_page(query=''):
        started = perf_counter()
        page.goto(base + query,wait_until='domcontentloaded',timeout=90000)
        page.locator('#content [data-a]').first.wait_for(timeout=90000)
        return round(perf_counter() - started, 2)

    def action(key, root=None):
        (root if root is not None else page).locator('[data-a="' + key + '"]:visible').first.click()

    def nav(view):
        action('go:' + view, page.locator('#nav'))
        expect(page.locator('dialog[open]')).to_have_count(0)

    def state():
        return page.evaluate("ritmDemo.api('/api/me')")

    def shot(name, top=True):
        if top:
            page.evaluate('scrollTo(0,0)')
        page.evaluate("Promise.all([document.fonts.ready,...Array.from(document.images,i=>i.decode().catch(()=>{}))])")
        page.wait_for_function("!document.getElementById('toast')?.textContent",timeout=6500)
        page.mouse.move(0, 0)
        page.screenshot(path=output / f'{engine}-{width}-{name}.png', animations='disabled')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), name

    try:
        report['first_action_seconds'] = open_page()
        expect(page.get_by_role('heading', name='Что сделаем сегодня?')).to_be_visible()
        shot('first')
        action('start-goal:Больше движения')
        action('quick-minutes:10')
        action('quick-plan')
        page.locator('.today-next').wait_for()
        shot('today')
        nav('pulse')
        expect(page.get_by_role('heading', name='Твой следующий шаг')).to_have_count(0)
        expect(page.get_by_role('button', name='Создать приглашение')).to_have_count(1)
        shot('pulse-empty')
        nav('today')
        page.locator('.today-next').click()
        action('work-start:walk')
        page.wait_for_function("document.querySelector('#jr-session-clock')?.textContent && !/^0+:00$/.test(document.querySelector('#jr-session-clock').textContent)")
        action('jr-clock:paused')
        page.locator('[data-a="jr-clock:running"]').wait_for()
        before = state()['workouts'][0]
        page.reload(wait_until='domcontentloaded',timeout=90000)
        page.locator('#content [data-a]').first.wait_for(timeout=90000)
        if not page.locator('[data-a="jr-clock:running"]').count():
            page.locator('.today-next').click()
        page.locator('[data-a="jr-clock:running"]').wait_for()
        # Two taps in one task, before the clock write returns.
        page.evaluate("""() => {
          document.querySelector('[data-a="jr-clock:running"]').click();
          document.querySelector('[data-a="jr-finish"]').click();
        }""")
        action('jr-end:complete')
        page.get_by_role('button',name='На сегодня',exact=True).wait_for()
        finished=state()['workouts'][0]
        assert finished['id']==before['id'] and finished['elapsed_seconds']>=before['elapsed_seconds']
        assert finished['status']=='partial'
        shot('walk-result')
        report['walk'] = {'status':finished['status'], 'seconds':finished['elapsed_seconds']}
        page.get_by_role('button',name='На сегодня',exact=True).click()
        action('food-add')
        form=page.locator('#jr-food-sheet')
        for key,value in dict(name='Обед для проверки',grams='150',kcal='90',protein='4',fat='3',carbs='9').items():
            form.locator('#jr-'+key).fill(value)
        action('jr-food-save',form)
        expect(form).to_have_count(0)
        nav('food')
        row=next(x for x in state()['food_log'] if x['title']=='Обед для проверки')
        assert row['kcal']*row['grams']/100==135
        action('meal-edit:'+row['id'])
        form.locator('#jr-grams').fill('50')
        action('jr-edit:',form)
        expect(form).to_have_count(0)
        assert next(x for x in state()['food_log'] if x['id']==row['id'])['grams']==150
        action('meal-edit:'+row['id'])
        form.locator('#jr-grams').fill('200')
        action('jr-food-save',form)
        expect(form).to_have_count(0)
        assert next(x for x in state()['food_log'] if x['id']==row['id'])['grams']==200
        shot('food')
        report['food_kcal_before_after']=[135,180]

        action('food-section:week')
        page.locator('[data-a^="idea-toggle:"]').first.click()
        action('weekcart')
        shopping=page.locator('.shopping-row')
        original=shopping.all_inner_texts()
        assert original
        nav('food')
        action('food-section:week')
        action('weekcart')
        assert shopping.all_inner_texts()==original
        page.locator('[data-a^="cart-check:"]').first.click()
        expect(page.locator('.shopping-check[aria-pressed=true]')).to_have_count(1)
        page.locator('[data-a^="cart-remove:"]').first.click()
        expect(shopping).to_have_count(len(original)-1)
        action('cart-restore')
        expect(shopping).to_have_count(len(original))
        nav('food')
        action('food-section:week')
        page.locator('[data-a^="meal:"]').first.click()
        page.locator('[data-a^="recipe-eaten:"]').first.click()
        form.locator('#jr-quantity').fill('0.5')
        action('jr-food-save',form)
        expect(form).to_have_count(0)
        saved=next(x for x in state()['food_log'] if x['unit']=='portion')
        assert saved['quantity']==0.5 and saved['grams'] is None
        report['recipe_kcal']=saved['kcal']*saved['quantity']
        report['shopping_items']=len(original)

        # The initial food action replaces its original onboarding trigger.
        entry=browser.new_page(viewport={'width':390,'height':844},locale='ru-RU')
        entry.goto(base,wait_until='domcontentloaded',timeout=90000)
        entry.locator('[data-a="start-goal:Питание в будни"]').click(timeout=90000)
        entry.locator('[data-a="entry-food:diary"]').click()
        entry.locator('#jr-food-sheet[open]').wait_for()
        entry.keyboard.press('Escape')
        entry.wait_for_function("!history.state?.panel && !document.querySelector('dialog[open]') && document.activeElement?.dataset.a==='jr-meal:'")
        entry.close()
        report['entry_food_keyboard_return']=True

        open_page('?screen=today&profile=review')
        page.locator('.today-next').click()
        page.locator('#jr-kg').fill('12.5')
        page.locator('#jr-reps').fill('8')
        action('jr-set')
        action('jr-finish')
        action('jr-end:partial')
        page.get_by_role('button',name='На сегодня',exact=True).wait_for()
        lift=state()['workouts'][0]
        volume=sum(x['kg']*x['reps'] for x in lift['sets'])
        assert volume==220 and len(lift['sets'])==2
        shot('strength-result')
        report['strength_volume_kg']=volume
        nav('pulse')
        expect(page.get_by_role('heading',name='Твой следующий шаг')).to_be_visible()
        shot('pulse-before')
        page.get_by_role('button',name='Выбрать дело',exact=True).first.click()
        action('choice-pick:walk')
        action('choice-vote')
        expect(page.get_by_role('heading',name='Твой выбор отправлен')).to_be_visible()
        nav('pulse')
        expect(page.get_by_text('Ждём отметку о выполнении.',exact=True)).to_be_visible()
        page.reload(wait_until='domcontentloaded',timeout=90000)
        page.get_by_text('Ждём отметку о выполнении.',exact=True).wait_for(timeout=90000)
        expect(page.get_by_role('heading',name='Твой следующий шаг')).to_have_count(0)
        shot('pulse-after')
        report['pulse_gaps']=page.locator('.pulse-card').first.evaluate("el=>({cards:getComputedStyle(el.parentElement).rowGap, sections:getComputedStyle(el.parentElement.parentElement.parentElement).rowGap})")
        page.get_by_role('button',name='Открыть дуэль').click()
        shot('duel')
        page.go_back()
        expect(page.get_by_text('Ждём отметку о выполнении.',exact=True)).to_be_visible()
        page.go_forward()
        expect(page.locator('body')).to_have_attribute('data-screen','game')
        nav('pulse')
        action('go:arena')
        action('together')
        slot=page.evaluate("new Date(Date.now()+86400000+10800000).toISOString().slice(0,16)")
        expect(page.locator('#event-submit')).to_be_disabled()
        page.locator('#slot').fill(slot)
        page.go_back()
        page.go_forward()
        expect(page.locator('#slot')).to_have_value(slot)
        action('create-mode')
        expect(page.locator('#inviteurl')).to_be_visible()
        assert any(g['proposed'] for g in state()['games'])
        report['meeting_draft_and_submit']=True
        nav('store')
        action('product:FOOD')
        action('book:FOOD')
        action('receipt:paid')
        action('service:FOOD')
        page.locator('#service-brief').fill('Мои условия для учебной проверки')
        action('service-save:FOOD')
        shot('food-owned')
        nav('today')
        action('service:FOOD')
        expect(page.get_by_text('Мои условия для учебной проверки',exact=True)).to_be_visible()
        action('product:FOOD')
        action('refund-review')
        action('receipt:refund')
        page.get_by_text('Возвращена вся сумма',exact=False).first.wait_for()
        action('book:FOOD')
        action('receipt:paid')
        orders=[o for o in state()['bookings'] if o['sku']=='FOOD']
        assert len(orders)==2 and orders[0]['ref']!=orders[1]['ref']
        assert orders[0]['paid_kopeks']==orders[1]['refunded_kopeks']==249000 and orders[0]['refunded_kopeks']==0
        report['food_orders']=['paid','refunded']
        assert not errors,errors
        print(engine,width,report,flush=True)
    except Exception:
        print('SCREEN',page.locator('body').get_attribute('data-screen'),page.locator('body').inner_text()[-1200:],flush=True)
        print('BUTTONS',page.locator('button:visible').evaluate_all('els=>els.map(e=>e.dataset.a)'),flush=True)
        raise
    finally:
        context.close()
    return report


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('base')
    parser.add_argument('output',type=Path)
    parser.add_argument('--engine',default='chromium',choices=['chromium','webkit'])
    args=parser.parse_args()
    args.output.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as p:
        browser=getattr(p,args.engine).launch()
        result=run(browser,args.base,args.output,args.engine)
        (args.output/(args.engine+'.json')).write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
        browser.close()
