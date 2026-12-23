// Runs against an isolated PostgreSQL schema. No external model or account is used.
const assert=require('node:assert/strict');
const {mkdirSync}=require('node:fs');
const {join}=require('node:path');
const {chromium}=require('playwright-core');
const {createTestStore}=require('../test/db.cjs');
const {createApp}=require('../src/server.cjs');

async function main() {
  const db=await createTestStore();
  let app,browser;
  try {
    const accounts=await db.store.seed();
    let releaseModel;
    const modelGate=new Promise(resolve=>{releaseModel=resolve;});
    app=createApp(db.store,{secureCookies:false,modelClient:async()=>{await modelGate;throw Error('offline');}});
    await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
    const base='http://127.0.0.1:'+app.address().port;
    browser=await chromium.launch({headless:true,...(process.env.CHROME_CHANNEL?{channel:process.env.CHROME_CHANNEL}:{})});
    const page=await browser.newPage({viewport:{width:1280,height:900}});
    const output=join('artifacts','browser');
    mkdirSync(output,{recursive:true});
    const shot=name=>page.screenshot({path:join(output,name+'.png'),fullPage:true});
    await page.goto(base+'/login');
    await page.getByLabel('Email',{exact:true}).fill(accounts[1].email);
    await page.getByLabel('Password',{exact:true}).fill(accounts[1].password);
    await Promise.all([page.waitForURL('**/events'),page.getByRole('button',{name:'Sign in'}).click()]);
    await page.locator('article').first().waitFor();
    await page.reload();
    await page.locator('article').first().waitFor();
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(()=>document.activeElement?.textContent?.trim()),'Skip to content');
    await page.evaluate(()=>document.activeElement?.blur());
    for(const width of [380,768,1280]) {
      await page.setViewportSize({width,height:900});
      const size=await page.evaluate(()=>({viewport:innerWidth,content:document.documentElement.scrollWidth}));
      assert.ok(size.content<=size.viewport,'Horizontal overflow at '+width);
      const small=await page.locator('a,button,input').evaluateAll(elements=>elements.filter(el=>{
        const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.x>=0&&r.height<44;
      }).map(el=>el.textContent||el.name));
      assert.deepEqual(small,[],'Small targets at '+width);
      await shot('events-'+width);
    }
    await page.getByLabel('What interests you?').fill('workshops');
    await page.getByRole('button',{name:'Suggest events'}).click();
    await page.getByText('Finding suggestions…',{exact:true}).waitFor();
    releaseModel();
    await page.getByText(/Model unavailable or response invalid/).waitFor();
    await shot('model-fallback');

    async function keyboardActivate(label) {
      for(let i=0;i<30;i++) {
        const active=await page.evaluate(()=>document.activeElement?.textContent?.trim());
        if(active===label) {await page.keyboard.press('Enter');return;}
        await page.keyboard.press('Tab');
      }
      throw Error('Keyboard could not reach '+label);
    }
    await keyboardActivate('Sign up');
    await page.getByText('You are registered.',{exact:true}).waitFor();
    assert.match(await page.evaluate(()=>document.activeElement.id),/^event-\d+$/);
    await keyboardActivate('Cancel my registration');
    await page.getByText('Registration cancelled.',{exact:true}).waitFor();

    let release,requested;
    const gate=new Promise(resolve=>{release=resolve;});
    const request=new Promise(resolve=>{requested=resolve;});
    await page.route('**/api/events',async route=>{requested();await gate;await route.continue();});
    await page.goto(base+'/events',{waitUntil:'domcontentloaded'});
    await request;
    await page.getByText('Loading…').waitFor();
    const headingBefore=await page.locator('h1').boundingBox();
    await shot('loading');
    release();
    await page.locator('article').first().waitFor();
    assert.deepEqual(await page.locator('h1').boundingBox(),headingBefore);
    await page.unroute('**/api/events');
    await page.route('**/api/events',route=>route.fulfill({json:[]}));
    await page.reload();
    await page.getByText(/No upcoming events yet/).waitFor();
    await shot('empty');
    await page.unroute('**/api/events');
    await page.route('**/api/events',route=>route.fulfill({status:500,json:{message:'Unable to load events.'}}));
    await page.reload();
    await page.getByText('Unable to load events.').waitFor();
    await page.getByRole('button',{name:'Try again'}).waitFor();
    await shot('error');
    const organizer=await browser.newPage({viewport:{width:1280,height:900}});
    await organizer.goto(base+'/login');
    await organizer.getByLabel('Email',{exact:true}).fill(accounts[0].email);
    await organizer.getByLabel('Password',{exact:true}).fill(accounts[0].password);
    await Promise.all([organizer.waitForURL('**/events'),organizer.getByRole('button',{name:'Sign in'}).click()]);
    await organizer.getByRole('link',{name:'Organize'}).click();
    const editor=organizer.locator('form').filter({has:organizer.getByRole('button',{name:'Create event'})});
    await editor.getByLabel('Title',{exact:true}).waitFor();
    assert.equal(await organizer.getByRole('button',{name:'Draft event details'}).count(),0);
    for(const field of ['Summary (optional)','Tags (optional, comma separated)']){
      assert.equal(await editor.getByLabel(field).getAttribute('required'),null);
      assert.equal(await editor.getByLabel(field).inputValue(),'');
    }
    await editor.getByLabel('Title',{exact:true}).fill('Event with optional fields blank');
    await editor.getByLabel('Venue',{exact:true}).fill('Room 101');
    const localDate=await organizer.evaluate(()=>{
      const future=new Date(Date.now()+7*86400000);
      return new Date(future.getTime()-future.getTimezoneOffset()*60000).toISOString().slice(0,16);
    });
    await editor.getByLabel('Starts at (local time)').fill(localDate);
    await editor.getByRole('button',{name:'Create event'}).click();
    await organizer.getByText('Event created.',{exact:true}).waitFor();
    const card=organizer.locator('article').filter({hasText:'Event with optional fields blank'});
    await card.getByRole('button',{name:'Edit'}).click();
    const editing=organizer.locator('form').filter({has:organizer.getByRole('button',{name:'Save changes'})});
    await editing.getByLabel('Title',{exact:true}).fill('Updated event with optional fields blank');
    await editing.getByRole('button',{name:'Save changes'}).click();
    await organizer.getByText('Changes saved.',{exact:true}).waitFor();
    await organizer.getByText('Updated event with optional fields blank',{exact:true}).waitFor();
    await organizer.getByRole('button',{name:'Edit'}).first().click();
    const ids=await organizer.locator('input').evaluateAll(inputs=>inputs.map(input=>input.id));
    assert.equal(new Set(ids).size,ids.length);
    await organizer.close();
    console.log('Chromium checks passed at 380, 768 and 1280 pixels. Keyboard, loading, empty, error, success and model fallback verified.');
  } finally {
    if(browser) await browser.close();
    if(app) await new Promise(resolve=>app.close(resolve));
    await db.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
