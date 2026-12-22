const test=require('node:test');
const assert=require('node:assert/strict');
const {createLoginLimiter}=require('../src/auth/login-limiter.cjs');

test('Sign-in limits expire, reset after success and bound stored keys',()=>{
  let time=0;
  const limiter=createLoginLimiter({now:()=>time,maxAttempts:2,windowMs:5000,maxKeys:2});
  assert.equal(limiter.attempt('A@example.test'),0);
  assert.equal(limiter.attempt(' a@example.test '),0);
  assert.equal(limiter.attempt('a@example.test'),5);
  limiter.reset('a@example.test');
  assert.equal(limiter.attempt('a@example.test'),0);
  assert.equal(limiter.attempt('b@example.test'),0);
  assert.equal(limiter.attempt('c@example.test'),5);
  time=5000;
  assert.equal(limiter.attempt('c@example.test'),0);
  assert.equal(limiter.attempt('a@example.test'),0);
});
