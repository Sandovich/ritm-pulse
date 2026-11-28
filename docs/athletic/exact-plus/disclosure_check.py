"""Mobile interaction regression for RITM-23 through RITM-26. Run beside check.py."""
import argparse
import json
import os
import subprocess
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from check import BASE

OUT = Path(__file__).parent / 'review' / 'events-training'
FOCUS = """() => {
  const el = document.activeElement, css = getComputedStyle(el);
  return {tag: el.tagName, id: el.id, visible: el.matches(':focus-visible'),
    outline: css.outlineStyle, width: css.outlineWidth, color: css.outlineColor};
}"""


def nav(page, view):
    return page.locator('#nav [data-a="go:' + view + '"]')


def measure_gap(first, second):
    a, b = first.bounding_box(), second.bounding_box()
    return round(b['y'] - a['y'] - a['height'], 2)


def screenshot(page, name, stage, enabled):
    if enabled:
        page.evaluate("Promise.all([document.fonts.ready,...Array.from(document.images,i=>i.decode().catch(()=>{}))])")
        page.screenshot(path=OUT / (name + '-' + stage + '.png'), animations='disabled')


def audit(page, axe):
    if not axe:
        return
    if not page.evaluate('Boolean(window.axe)'):
        page.add_script_tag(path=axe)
    failures = page.evaluate("""async () => (await axe.run(document, {
        runOnly: {type:'tag', values:['wcag2a','wcag2aa','wcag21aa']}
    })).violations.map(v=>[v.id, v.nodes.map(n=>n.target)])""")
    assert not failures, failures


def training_text(page):
    """Check actual glyph lines and boundaries rather than the button's width alone."""
    labels = page.locator('.themes button b')
    card = page.locator('.media-grid [data-a="product:RESET"] .media-copy')
    for width in (320, 375, 390, 430):
        page.set_viewport_size({'width': width, 'height': 844})
        for scale in (1, 2):
            labels.evaluate_all("""(els, scale) => els.forEach(el => {
              if (scale === 1) el.style.removeProperty('font-size');
              else el.style.fontSize = (parseFloat(getComputedStyle(el).fontSize) * scale) + 'px';
            })""", scale)
            bounds = labels.evaluate_all("""els => els.map(el => {
              const range = document.createRange();
              range.selectNodeContents(el);
              const lines = [...range.getClientRects()], b = el.closest('button').getBoundingClientRect();
              return [el.textContent, lines.length, lines.every(r=>r.left>=b.left && r.right<=b.right),
                Math.abs((b.left+b.right-lines[0].left-lines[0].right)/2)];
            })""")
            assert all(n == 1 and inside and offset <= 1 for _, n, inside, offset in bounds), (width, scale, bounds)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), (width, scale)
        labels.evaluate_all("els=>els.forEach(el=>el.style.removeProperty('font-size'))")
        metrics = card.evaluate("""el=>{
          const text=el.querySelector('strong + span'), link=el.querySelector('.media-link');
          const title=el.querySelector('strong').getBoundingClientRect(), price=el.querySelector('b').getBoundingClientRect();
          const range=document.createRange(); range.selectNodeContents(text);
          return [text.clientWidth,link.clientWidth,price.left-title.right,
            Math.abs(title.top-price.top),range.getClientRects().length];
        }""")
        assert abs(metrics[0]-metrics[1])<=1 and metrics[2]>=11 and metrics[3]<=1, (width, metrics)
        if width >= 390:
            assert metrics[4] == 1, (width, metrics)
    page.set_viewport_size({'width': 390, 'height': 844})


def exercise(browser, stage, capture, axe):
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True,
                              has_touch=True, device_scale_factor=1, locale='ru-RU',
                              timezone_id='Europe/Moscow', service_workers='block')
    page = ctx.new_page()
    page.goto(BASE + '?screen=today&profile=review', wait_until='domcontentloaded', timeout=90000)
    page.locator('.weekbox').wait_for(timeout=90000)
    nav(page, 'train').tap()
    page.locator('.themes').wait_for()
    touch = page.evaluate(FOCUS)
    nav(page, 'today').tap()
    # Enter the same visible tab using a keyboard, to test :focus-visible modality.
    page.keyboard.press('Tab')
    nav(page, 'train').focus()
    nav(page, 'train').press('Enter')
    keyboard = page.evaluate(FOCUS)
    page.evaluate('scrollTo(0, document.documentElement.scrollHeight)')
    screenshot(page, 'training', stage, capture)
    themes = page.locator('.themes')
    history = page.locator('[data-a="go:training-settings"]')
    experts = page.locator('#content [data-a="go:experts"]').last
    training_gaps = [measure_gap(themes, history), measure_gap(history, experts)]
    page.keyboard.press('Tab')
    control = page.evaluate(FOCUS)
    if stage == 'after':
        expect(nav(page, 'train')).to_have_attribute('aria-current', 'page')
        expect(page.locator('#nav [aria-current]')).to_have_count(1)
        audit(page, axe)
        for mode in (touch, keyboard):
            assert not (mode['id'] == 'content' and mode['outline'] != 'none'), mode
        assert control['tag'] in ('BUTTON', 'A', 'INPUT', 'SUMMARY') and control['visible'] and control['outline'] != 'none', control
        assert 16 <= training_gaps[0] <= 20 and 10 <= training_gaps[1] <= 12, training_gaps
        training_text(page)
        history.click()
        expect(page.locator('body')).to_have_attribute('data-screen', 'training-settings')
        page.go_back()
        expect(page.locator('#content h1')).to_be_focused()
        experts.click()
        expect(page.locator('body')).to_have_attribute('data-screen', 'experts')
        page.go_back()
    nav(page, 'pulse').tap()
    summary = page.get_by_text('Все события и приглашения', exact=True)
    summary.tap()
    invite = page.locator('.pulse-invitation')
    event = page.locator('.home-pulse')
    moves = page.locator('.choice-history')
    row = moves.locator('button').first
    expect(row).to_be_visible()
    summary.evaluate('s=>window.scrollTo(0,scrollY+s.getBoundingClientRect().top-32)')
    screenshot(page, 'pulse', stage, capture)
    if stage == 'before':
        pulse_gaps = [measure_gap(event, invite), measure_gap(invite, moves)]
    else:
        create = page.locator('.pulse-create')
        pulse_gaps = [measure_gap(event, moves), measure_gap(moves, create)]
    row_gaps = []
    if stage == 'after':
        expect(nav(page, 'pulse')).to_have_attribute('aria-current', 'page')
        expect(page.locator('#nav [aria-current]')).to_have_count(1)
        audit(page, axe)
        assert 20 <= pulse_gaps[0] <= 24 and pulse_gaps[1] >= 12, pulse_gaps
        expect(invite).to_be_hidden()
        create.locator('summary').tap()
        expect(invite).to_be_visible()
        # Measure with long Russian copy, including a single unbroken word.
        row.locator('small').evaluate("el=>el.textContent='Прогуляться по набережной после работы / Выполнить восстановительную тренировку дома · '+ 'длинноеслово'.repeat(5)")
        for width in (320, 375, 390, 430):
            page.set_viewport_size({'width': width, 'height': 844})
            result = row.evaluate("""r=>{
              const [icon, copy, arrow] = [...r.children].map(x=>x.getBoundingClientRect());
              const [title, desc] = [...r.children[1].children].map(x=>x.getBoundingClientRect());
              return [copy.left-icon.right,arrow.left-copy.right,desc.top-title.bottom,
                r.scrollWidth-r.clientWidth, document.documentElement.scrollWidth-innerWidth,
                desc.height, icon.width, arrow.width];
            }""")
            assert min(result[:2]) >= 11.9 and 4 <= result[2] <= 6 and max(result[3:5]) <= 1, (width, result)
            assert result[5] >= 30 and min(result[6:]) >= 16, (width, result)
            row_gaps.append([width, *result])
        row.tap()
        expect(page.locator('body')).to_have_attribute('data-screen','choice')
    else:
        assert keyboard['id'] == 'content' and keyboard['width'] == '2px' and keyboard['visible']
        assert training_gaps == pulse_gaps == [0, 0]
    ctx.close()
    return dict(touch=touch, keyboard=keyboard, next_tab=control, training=training_gaps,
                pulse=pulse_gaps, long_row=row_gaps)


if __name__ == '__main__':
    args = argparse.ArgumentParser()
    args.add_argument('--stage', choices=('before', 'after'), default='after')
    args.add_argument('--engine', choices=('chromium', 'webkit'), default='webkit')
    args.add_argument('--capture', action='store_true')
    args.add_argument('--axe', action='store_true')
    opts = args.parse_args()
    if opts.stage == 'before':
        # Capture the archived layout only from the reviewed version of these sources.
        subprocess.run(['git', 'diff', '--quiet', '34a9840', '--', 'premium.js', 'design.css',
                        'exact.css', 'assets/exact-ui', 'assets/edition/choice.js'], check=True)
    axe = Path(os.getenv('RITM_AXE', '../../../../refined-final/tools/visual-qa/node_modules/axe-core/axe.min.js')).resolve() if opts.axe else None
    if opts.capture:
        OUT.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        with getattr(pw, opts.engine).launch() as browser:
            print(json.dumps(exercise(browser, opts.stage, opts.capture, axe), ensure_ascii=False))
