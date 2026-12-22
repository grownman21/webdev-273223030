const test=require('node:test');
const assert=require('node:assert/strict');
const {createGitHubAuth}=require('../src/auth/github.cjs');

test('OAuth state storage is bounded and frees expired entries',()=>{
  let now=0;
  const auth=createGitHubAuth({clientId:'id',clientSecret:'secret',origin:'http://localhost',
    clock:()=>now,maxPending:2});
  const first=auth.start();
  assert.ok(first.state);
  auth.start();
  assert.throws(()=>auth.start(),error=>error.code==='OAUTH_BUSY');
  now=600001;
  assert.ok(auth.start().state);
});
