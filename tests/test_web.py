"""Optional browser verification; requires playwright and a Chromium installation."""
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
URL=(ROOT/'app/src/main/assets/index.html').as_uri()
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=['--no-sandbox'])
    pg=browser.new_page(viewport={'width':390,'height':844},accept_downloads=True)
    errors=[]
    pg.on('pageerror',lambda e:errors.append(str(e)))
    pg.on('dialog',lambda d:d.accept())
    pg.goto(URL)
    assert pg.locator('#start').is_disabled()
    for case,expected in [('ortho','عيادة العظام'),('skin','عيادة الجلدية'),('mixed','لم يتم تحديد عيادة تلقائياً'),('urgent','اطلب مساعدة الطاقم الآن')]:
        pg.locator('#demoAgree').check()
        pg.locator('#sample').select_option(case)
        pg.locator('#trySample').click()
        assert expected in pg.locator('#view').inner_text()
        pg.locator('#reset').click()
    pg.locator('#demoAgree').check();pg.locator('#start').click()
    def submit(v):
        pg.locator('#answer').fill(v);pg.locator('#next').click()
    for val in ['لا','لا','ألم الركبة','خفيفة','أسبوعين','35 سنة']:submit(val)
    assert 'العظام والمفاصل' in pg.locator('h2').inner_text()
    submit('نعم');assert 'الحركة' in pg.locator('h2').inner_text()
    submit('ألم مع الحركة');submit('لا')
    for val in ['مريض تجريبي','ذكر','000','نعم','لا أعرف','صنعاء','لا يوجد','لا يوجد','لا أعرف','لا يوجد','لا يوجد','لا يوجد','لا يوجد']:submit(val)
    assert 'عيادة العظام' in pg.locator('#view').inner_text()
    assert pg.locator('#department').input_value()==''
    with pg.expect_download() as dl: pg.locator('#export').click()
    import json
    data=json.loads(Path(dl.value.path()).read_text())
    assert data['suggestedDepartment']=='العظام' and data['staffSelectedDepartment'] is None
    assert data['status']=='pending_clinical_review'
    assert not errors,errors
    browser.close()
print('PASS: browser, adaptive flow, suggestion, examples and export.')
