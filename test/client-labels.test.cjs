const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');

test('Labels target their own fields when multiple event forms are open',()=>{
  const client=readFileSync('src/public/client.js','utf8');
  const helpers=client.slice(0,client.indexOf('function formWith'));
  const elementsA=[],elementsB=[];
  const document={querySelector:()=>({}),createElement:tag=>({tag})};
  const formA={append:el=>elementsA.push(el)},formB={append:el=>elementsB.push(el)};
  runInNewContext(helpers+"\nlabelled(formA,'Title','title','text');labelled(formB,'Title','title','text');",
    {document,location:{pathname:'/organize'},formA,formB});
  assert.equal(elementsA[0].htmlFor,elementsA[1].id);
  assert.equal(elementsB[0].htmlFor,elementsB[1].id);
  assert.notEqual(elementsA[1].id,elementsB[1].id);
  assert.equal(elementsA[1].name,elementsB[1].name);
});
