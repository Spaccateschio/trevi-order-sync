import asyncio,json
from pathlib import Path
from playwright.async_api import async_playwright,expect
from lovable_playwright_defaults import signed_in_context
BASE=Path('/tmp/browser/customer-link-inbox')
BASE.mkdir(parents=True,exist_ok=True)
expect.set_options(timeout=15000)
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  context=await signed_in_context(browser,viewport={"width":1280,"height":1800})
  page=await context.new_page()
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  try:
   async with page.expect_response(lambda r:'rpc/customer_link_inbox' in r.url) as resp:
    await page.goto('http://localhost:8080/dashboard',wait_until='domcontentloaded')
   r=await resp.value
   assert r.status==200, await r.text()
   await expect(page.get_by_role('button',name='Personalizza Home',exact=True)).to_be_visible()
   print('Real authenticated Dashboard and inbox read: OK; no writes')
   negative = await page.evaluate('''async () => {
     const { supabase } = await import('/src/integrations/supabase/client.ts');
     const checks = [];
     for (const args of [{_item_id:'00000000-0000-4000-8000-000000009999',_accept:true},{_item_id:'00000000-0000-4000-8000-000000009999',_accept:true,_as_admin:true}]) {
       const result = await supabase.rpc('decide_customer_link',args);
       checks.push(result.error?.message ?? 'UNEXPECTED_SUCCESS');
     }
     const seller = await supabase.rpc('customer_link_inbox',{_seller_company_id:'00000000-0000-4000-8000-000000009999'});
     checks.push(seller.error?.message ?? 'UNEXPECTED_SUCCESS');
     return checks;
   }''')
   assert negative == ['Richiesta non trovata','Richiesta non trovata','Accesso non consentito'],negative
   print('Real authenticated nonexistent decisions and unauthorized seller denied: OK; no writes')
   items=[{"id":"00000000-0000-4000-8000-000000000001","recordId":"00000000-0000-4000-8000-000000000011","name":"Azienda collaudo A","vat":"00000000001","state":"in_attesa","reason":None,"recipient":True,"canApprove":False,"buyerCompanyId":"00000000-0000-4000-8000-000000000101"},{"id":"00000000-0000-4000-8000-000000000002","recordId":"00000000-0000-4000-8000-000000000012","name":"Azienda collaudo B","vat":"00000000002","state":"in_attesa","reason":None,"recipient":True,"canApprove":False,"buyerCompanyId":"00000000-0000-4000-8000-000000000102"}]
   decisions=[]
   async def inbox(route):
    pending=any(i['state'] in ('in_attesa','in_attesa_amministratore','approvata') for i in items)
    await route.fulfill(json=[{"id":"00000000-0000-4000-8000-000000000099","supplierName":"Fornitore collaudo","ownerEmail":"collaudo@example.invalid","expiresAt":"2026-12-31T10:00:00Z","emailState":"inviata","items":items}] if pending else [])
   async def members(route):
    await route.fulfill(json=[{"id":"00000000-0000-4000-8000-000000000201","company_id":"00000000-0000-4000-8000-000000000100","status":"attivo","companies":{"legal_name":"Azienda iniziale collaudo","can_buy":True,"can_sell":False},"company_member_roles":[{"role":"amministratore"}]},{"id":"00000000-0000-4000-8000-000000000202","company_id":items[0]['buyerCompanyId'],"status":"attivo","companies":{"legal_name":items[0]['name'],"can_buy":True,"can_sell":False},"company_member_roles":[{"role":"amministratore"}]}])
   async def home_secondary(route):
    await route.fulfill(json={"blocks":[],"canSeeAmounts":False,"sells":False,"buys":True,"layout":None})
   async def decide(route):
    payload=route.request.post_data_json
    decisions.append(payload)
    item=next(i for i in items if i['id']==payload['_item_id'])
    item['state']='approvata' if payload['_as_admin'] else ('in_attesa_amministratore' if payload['_accept'] and item['state']=='in_attesa' else ('confermata' if payload['_accept'] else 'rifiutata'))
    item['reason']=payload.get('_reason')
    await route.fulfill(json=item['state'])
   await context.route('**/rest/v1/rpc/customer_link_inbox',inbox)
   await context.route('**/rest/v1/rpc/decide_customer_link',decide)
   await context.route('**/rest/v1/company_members*',members)
   await context.route('**/rest/v1/rpc/home_secondary',home_secondary)
   await page.reload(wait_until='domcontentloaded')
   home=page.locator("section[aria-labelledby='home-welcome']")
   await expect(home.get_by_text('Azienda iniziale collaudo',exact=True)).to_be_visible()
   section=page.get_by_role('region',name='Richieste di associazione aziende',exact=True)
   await expect(section).to_be_visible()
   a=section.locator('div.rounded-lg').filter(has=page.get_by_text('Azienda collaudo A',exact=True))
   b=section.locator('div.rounded-lg').filter(has=page.get_by_text('Azienda collaudo B',exact=True))
   await a.get_by_role('button',name='Conferma',exact=True).click()
   await expect(a.get_by_text('In attesa del titolare attuale',exact=True)).to_be_visible()
   await expect(a.get_by_role('button',name='Conferma',exact=True)).to_have_count(0)
   await expect(home.get_by_text('Azienda iniziale collaudo',exact=True)).to_be_visible()
   await b.get_by_role('button',name='Rifiuta',exact=True).click()
   await expect(b.get_by_role('button',name='Conferma rifiuto',exact=True)).to_be_disabled()
   await b.get_by_label('Motivo del rifiuto',exact=True).fill('Questa azienda non è mia')
   await b.get_by_role('button',name='Conferma rifiuto',exact=True).click()
   await expect(b.get_by_text('Rifiutata',exact=True)).to_be_visible()
   await expect(b.get_by_text('Motivo: Questa azienda non è mia',exact=True)).to_be_visible()
   await expect(b.get_by_role('textbox',name='Motivo del rifiuto',exact=True)).to_have_count(0)
   await page.screenshot(path=str(BASE/'desktop.png'))
   print('Mocked UI: per-company confirmation, owner gate and mandatory refusal: OK')
   items[0].update(recipient=False,canApprove=True)
   await section.get_by_role('button',name='Aggiorna richieste',exact=True).click()
   await expect(a.get_by_role('button',name='Approva accesso',exact=True)).to_be_visible()
   await a.get_by_role('button',name='Approva accesso',exact=True).click()
   await expect(a.get_by_text('Approvata · il cliente deve completare',exact=True)).to_be_visible()
   items[0].update(recipient=True,canApprove=False)
   await section.get_by_role('button',name='Aggiorna richieste',exact=True).click()
   await expect(a.get_by_role('button',name='Completa accesso',exact=True)).to_be_visible()
   await a.get_by_role('button',name='Completa accesso',exact=True).click()
   await expect(home.get_by_text('Azienda collaudo A',exact=True)).to_be_visible()
   await expect(section).to_have_count(0)
   selected=await page.evaluate('''() => {
     for (let index=0; index<localStorage.length; index++) {
       const key=localStorage.key(index);
       if (key?.startsWith('trevi-fruit-active-company:')) return localStorage.getItem(key);
     }
     return null;
   }''')
   assert selected==items[0]['buyerCompanyId'],selected
   print('Mocked UI: final confirmation opens the newly linked company; intermediate states do not switch: OK')
   await page.set_viewport_size({'width':390,'height':844})
   await expect(home).to_be_visible()
   await page.screenshot(path=str(BASE/'mobile.png'))
   assert await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
   assert len(decisions)==4
   assert decisions[1]['_reason']=='Questa azienda non è mia'
   assert decisions[2]['_as_admin'] is True
   assert not errors,errors
   print('Mocked UI: owner approval, recipient completion and mobile layout: OK; all writes intercepted')
  except Exception:
   print(await page.locator('body').aria_snapshot())
   await page.screenshot(path=str(BASE/'failure.png'))
   raise
  await browser.close()
asyncio.run(main())
