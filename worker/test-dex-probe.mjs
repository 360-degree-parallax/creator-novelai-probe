import assert from 'node:assert/strict';
import {generateKeyPairSync, sign, webcrypto} from 'node:crypto';
import {test} from 'node:test';
import worker from './worker.js';
globalThis.crypto ??= webcrypto;
const now = Math.floor(Date.now()/1000);
const {privateKey, publicKey} = generateKeyPairSync('rsa', {modulusLength:2048});
const {privateKey: wrongPrivateKey} = generateKeyPairSync('rsa', {modulusLength:2048});
const jwk = {...publicKey.export({format:'jwk'}),kid:'fixture',alg:'RS256',use:'sig'};
const issuer = 'https://token.actions.githubusercontent.com';
const workflowRef = 'example/probe/.github/workflows/novelai-verify.yml@refs/heads/main';
const env = {DEX_NAI_REPOSITORY_ID:'123',DEX_NAI_WORKFLOW_REF:workflowRef,NOVELAI_TOKEN:'not-a-real-secret'};
const header = {alg:'RS256',kid:'fixture'};
const claims = {iss:issuer,aud:'urn:parallax:creator-novelai',iat:now,nbf:now,exp:now+240,repository_id:'123',repository_visibility:'private',workflow_ref:workflowRef,ref:'refs/heads/main',event_name:'workflow_dispatch'};
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
function jwt(h=header,p=claims,key=privateKey){
  const msg = b64(h)+'.'+b64(p);
  return msg+'.'+sign('sha256',Buffer.from(msg),key).toString('base64url');
}
let upstream = 0;
let upstreamFailure = 0;
globalThis.fetch = async (url, options) => {
  assert.equal(url, issuer+'/.well-known/jwks');
  assert.equal(options.redirect,'manual');
  assert.equal(options.headers.authorization,undefined);
  upstream++;
  if(upstreamFailure) return new Response(null,{status:upstreamFailure,headers:upstreamFailure===302?{Location:'https://untrusted.test/keys'}:{}});
  return Response.json({keys:[jwk]});
};
async function check({status,token=jwt(),cfg=env,h={},method='GET',calls=0}){
  const before = upstream;
  const response = await worker.fetch(new Request('https://example.test/_dex/novelai/verify',{
    method,headers:{...(token ? {authorization:'Bearer '+token} : {}),...h},
  }), cfg);
  assert.equal(response.status,status);
  assert.equal(response.headers.get('access-control-allow-origin'),null);
  assert.equal(response.headers.get('cache-control'),'no-store');
  assert.equal(upstream-before,calls);
  const body=await response.text();
  assert.ok(!body.includes(env.NOVELAI_TOKEN));
  if(status===200) assert.deepEqual(JSON.parse(body),{ok:true,mode:'auth_probe'});
}
test('exact private main workflow succeeds',()=>check({status:200,calls:1}));
test('off without config',()=>check({status:503,cfg:{}}));
test('browser and POST denied',async()=>{
  await check({status:403,h:{Origin:'https://example.test'}});
  await check({status:403,h:{'sec-fetch-site':'same-origin'}});
  await check({status:405,method:'POST'});
});
test('missing and malformed credentials denied',async()=>{
  await check({status:401,token:null});
  await check({status:401,token:'broken.token'});
});
test('wrong claims denied before fetching keys',async()=>{
  for(const p of [
    {aud:'other'},{iss:'https://other.test'},{exp:now-1},{iat:now+900},
    {nbf:now+900},{exp:now+10000},{repository_id:'999'},{repository_visibility:'public'},
    {workflow_ref:workflowRef.replace('verify','something')},{ref:'refs/heads/test'},{event_name:'push'},
  ]){
    await check({status:'repository_id repository_visibility workflow_ref ref event_name'.split(' ').includes(Object.keys(p)[0])?403:401,token:jwt(header,{...claims,...p})});
  }
});
test('signed by wrong key and unapproved JWT alg denied',async()=>{
  await check({status:401,token:jwt(header,claims,wrongPrivateKey),calls:1});
  await check({status:401,token:jwt({...header,alg:'HS256'})});
});
test('issuer error fails closed',async()=>{
  upstreamFailure=503;
  try {await check({status:503,calls:1});}
  finally {upstreamFailure=0;}
});

test('issuer redirects are rejected without following them',async()=>{
  upstreamFailure=302;
  try {await check({status:503,calls:1});}
  finally {upstreamFailure=0;}
});
