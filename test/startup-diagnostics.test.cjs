const test=require('node:test');
const assert=require('node:assert/strict');
const {startupFailure}=require('../src/config/startup-diagnostics.cjs');

test('Startup diagnostics identify failures without exposing credentials',()=>{
  const secret='postgresql://user:private-password@host/db';
  assert.match(startupFailure('demo configuration',new Error(secret)),/DEMO_ORGANIZER_PASSWORD/);
  const auth=startupFailure('database migrations',{code:'28P01',message:secret});
  assert.match(auth,/Database authentication failed/);
  assert.ok(!auth.includes(secret));
  const timeout=startupFailure('database migrations',new Error('timeout exceeded when trying to connect '+secret));
  assert.match(timeout,/timed out/);
  assert.ok(!timeout.includes(secret));
  const unknown=startupFailure('demo seeding',{code:secret,message:secret});
  assert.match(unknown,/demo seeding/);
  assert.ok(!unknown.includes(secret));
});
