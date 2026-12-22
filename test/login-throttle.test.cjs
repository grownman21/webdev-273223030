const test=require('node:test');
const assert=require('node:assert/strict');
const {createApp}=require('../src/server.cjs');

test('Repeated failed password attempts are throttled',async t=>{
  const store={login:async(email,password)=>password==='valid'?'test-session':null};
  const app=createApp(store,{secureCookies:false});
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>app.close(resolve)));
  const url='http://127.0.0.1:'+app.address().port+'/api/login';
  const signIn=(email,password)=>fetch(url,{method:'POST',
    headers:{'content-type':'application/json'},body:JSON.stringify({email,password})});
  for(let i=0;i<10;i++) assert.equal((await signIn('member@example.test','wrong')).status,401);
  const blocked=await signIn(' MEMBER@example.test ','wrong');
  assert.equal(blocked.status,429);
  assert.ok(Number(blocked.headers.get('retry-after'))>0);
  assert.equal((await signIn('other@example.test','valid')).status,200);
});
