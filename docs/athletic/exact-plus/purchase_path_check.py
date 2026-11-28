"""Acceptance paths for daily planning and additive synthetic orders."""
import argparse
import subprocess
from tempfile import TemporaryDirectory
from pathlib import Path
from time import perf_counter

from playwright.sync_api import expect, sync_playwright
from check import BASE

OUT = Path(__file__).parent / 'review' / 'events-training'


def run(browser, capture, video_dir=None):
    recording = dict(record_video_dir=video_dir, record_video_size={'width':390,'height':844}) if video_dir else {}
    context = browser.new_context(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True,
                                  locale='ru-RU',timezone_id='Europe/Moscow',device_scale_factor=1, **recording)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))

    def act(key, parent=page):
        parent.locator('[data-a="'+key+'"]').first.tap()

    def nav(view):
        act('go:'+view,page.locator('#nav'))

    def shot(key):
        if capture:
            page.evaluate("Promise.all([document.fonts.ready,...Array.from(document.images,i=>i.decode().catch(()=>{}))])")
            page.screenshot(path=OUT / (key+'.png'), animations='disabled')

    def state():
        return page.evaluate("ritmDemo.api('/api/me')")

    start=perf_counter()
    page.goto(BASE+'?screen=today&profile=review')
    page.locator('.weekbox').wait_for(timeout=90000)
    cold=perf_counter()-start
    expect(page.locator('.today-next')).to_contain_text('Продолжить тренировку')
    shot('today')
    page.locator('.today-next').tap()
    expect(page.locator('body')).to_have_attribute('data-screen','journalTrain')
    nav('today')
    act('homeplan')
    sheet=page.locator('#home-sheet')
    for minutes in (5,20,30):
        act('time:'+str(minutes),sheet)
        expect(sheet.locator('.planline').first).to_be_visible()
        expect(sheet.locator('.sheet-body > .btn')).to_have_count(1)
        expect(sheet.locator('.sheet-body > .textbtn')).to_have_count(1)
        assert len(sheet.locator('.planline').all_text_contents()) in (1,2)
    expect(sheet.locator('.plan-summary')).to_have_text('2 дела · 20 мин · доступно 30 мин')
    shot('plan')
    step=sheet.locator('.sheet-body > .btn')
    step.tap()
    expect(page.locator('dialog[open]')).to_have_count(0)
    expect(page.locator('body')).to_have_attribute('data-screen','work')
    instructions=page.locator('details').filter(has_text='Подготовка к занятию')
    expect(instructions).to_have_attribute('open','')
    nav('today')
    act('homeplan')
    sheet.locator('.sheet-body > .btn').tap()
    expect(instructions).not_to_have_attribute('open','')
    expect(page.locator('[data-a="timer"]')).to_be_in_viewport()
    act('timer')
    act('timer')

    nav('food')
    expect(page.locator('.food-entry button')).to_be_in_viewport()
    page.locator('.food-entry button').tap()
    editor=page.locator('#jr-food-sheet')
    editor.locator('#jr-category').select_option('Обед')
    for key,value in dict(name='Учебная запись',grams='150',kcal='120',protein='4',fat='3',carbs='10').items():
        editor.locator('#jr-'+key).fill(value)
    act('jr-food-save',editor)
    expect(editor).to_have_count(0)
    expect(page.locator('#content')).to_contain_text('Учебная запись')
    page.evaluate('scrollTo(0,0)')
    shot('diary')

    nav('store')
    expect(page.locator('.format-switch')).to_be_in_viewport()
    for format_name in ('Самостоятельно','В группе','С экспертом'):
        act('catalog-quick:'+format_name)
        expect(page.locator('.format-switch [aria-pressed=true]')).to_have_count(1)
        assert page.locator('.compare-list button,.featured-cover').count()>0
    expect(page.locator('.compare-offer')).to_have_count(2)
    expect(page.locator('.compare-offer').first).to_contain_text('4 990 ₽')
    shot('compare')
    act('catalog-quick:Все')
    act('product:RESET')
    act('book:RESET')
    act('receipt:paid')
    expect(page.locator('.order-state')).to_contain_text('Оплата подтверждена')
    act('product:TRAIN',page.locator('#content'))
    act('book:TRAIN')
    act('receipt:paid')
    expect(page.locator('.order-state')).to_contain_text('4 990 ₽')
    orders=state()['bookings']
    assert len({o['ref'] for o in orders})==2
    assert {o['sku']:o['paid_kopeks'] for o in orders}=={'RESET':349000,'TRAIN':499000}
    start=perf_counter()
    page.reload()
    page.locator('#nav button').first.wait_for(timeout=90000)
    warm=perf_counter()-start
    nav('today')
    expect(page.locator('.program-row')).to_have_count(2)
    expect(page.locator('.program-row[data-a="go:league-support"]')).to_have_count(1)
    page.locator('.program-row').first.scroll_into_view_if_needed()
    page.evaluate('scrollTo(0,document.documentElement.scrollHeight)')
    shot('owned')
    act('product:TRAIN',page.locator('#content'))
    act('refund-review')
    act('receipt:refund',page.locator('#home-sheet'))
    expect(page.locator('.order-state')).to_contain_text('Возвращена вся сумма')
    expect(page.locator('.order-state')).to_be_focused()
    page.locator('.order-state').scroll_into_view_if_needed()
    shot('refund')
    nav('today')
    act('go:league-support',page.locator('#content'))
    expect(page.locator('body')).to_have_attribute('data-screen','league-support')
    page.reload()
    page.locator('#nav button').first.wait_for(timeout=90000)
    orders=state()['bookings']
    assert {o['sku']:o['paid_kopeks']-o['refunded_kopeks'] for o in orders}=={'RESET':349000,'TRAIN':0}
    nav('pulse')
    page.locator('.xduel').tap()
    content=page.locator('#content')
    turn=content.locator('[data-a^="play:"]')
    if turn.count():
        assert turn.bounding_box()['y'] < content.get_by_text('Отметки участников',exact=True).bounding_box()['y']
        turn.tap()
        expect(page.locator('body')).not_to_have_attribute('data-screen','game')
    else:
        expect(content).to_contain_text('Сегодня засчитано')
    assert not errors,errors
    context.close()
    if video_dir:
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(page.video.path()),
                        '-an','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',
                        str(OUT/'purchase.mp4')],check=True)
    return cold,warm


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--engine',choices=['chromium','webkit'],default='chromium')
    parser.add_argument('--capture',action='store_true')
    parser.add_argument('--video',action='store_true')
    args=parser.parse_args()
    with sync_playwright() as pw:
        with getattr(pw,args.engine).launch() as browser, TemporaryDirectory() as directory:
            print('PASS mobile',args.engine,'cold %.2fs, reload %.2fs'%run(browser,args.capture,directory if args.video else None))
