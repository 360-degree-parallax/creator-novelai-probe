import test from 'node:test';
import assert from 'node:assert/strict';
import {AUDIENCE,MODEL,PURPOSE,SETTINGS,SUBSCRIPTION_URL,createDraft,policy,subscriptionClient} from './gate.mjs';
const now=Date.now(), exampleTier=42;
const config={repositoryId:'1234',ownerActorId:'4321',workflowRef:'example/probe/.github/workflows/novelai-one.yml@refs/heads/main',
 workflowSha:'a'.repeat(40),verifiedOpusTier:exampleTier};
const claims={iss:'https://token.actions.githubusercontent.com',aud:AUDIENCE,repository_id:'1234',repository_visibility:'private',
 actor_id:'4321',workflow_ref:config.workflowRef,workflow_sha:config.workflowSha,ref:'refs/heads/main',event_name:'workflow_dispatch',run_attempt:'1',run_id:'1'};
const active={active:true,tier:exampleTier,expiresAt:now+86_400_000,isGracePeriod:false};
const mockGrant=({payloadSha256,runId})=>({maxAnlas:0,purpose:PURPOSE,model:MODEL,payloadSha256,runId,enforcement:'provider-atomic',expiresAt:now+15_000});
const fakeImage=new Uint8Array(32);fakeImage.set([137,80,78,71,13,10,26,10]);
const request=(path='generate-one',fields={purpose:PURPOSE,confirm:'one-image-only'},headers={})=>
 new Request('https://worker.example/_dex/novelai/'+path,path.startsWith('eligibility')?{headers}:{
 method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(fields),
 });
function fixture(overrides={}){
 const counts={subscription:0,provider:0,reserve:0};
 const rows=new Map();
 const handler=createDraft({
   config,clock:()=>now,verifySignedClaims:async()=>claims,
   getSubscription:async()=>{counts.subscription++;return active;},
   attemptProvider:async()=>{counts.provider++;return fakeImage;},
   ledger:{reserve:async(id)=>{if(rows.has(id))return false;counts.reserve++;rows.set(id,'claimed');return true;},
     finish:async(id,state)=>{rows.set(id,state);}},...overrides,
 });
 return {handler,counts,rows};
}
test('first-party subscription uses one fixed read-only endpoint, redirection denied, sensitive fields removed',async()=>{
 const get=subscriptionClient('UNIT_FIXTURE_ONLY',async(url,o)=>{
   assert.equal(url,SUBSCRIPTION_URL);assert.equal(o.method,'GET');assert.equal(o.redirect,'manual');
   assert.equal(o.headers.Authorization,'Bearer UNIT_FIXTURE_ONLY');
   return Response.json({...active,paymentProcessorData:{sensitive:'discard'},usage:98});
 });
 assert.deepEqual(await get(),active);
 const redirect=subscriptionClient('UNIT_FIXTURE_ONLY',async()=>new Response(null,{status:302,headers:{Location:'https://do-not-follow.example'}}));
 await assert.rejects(redirect,/subscription_unverified/);
});
test('missing, inactive, close-to-expiry, grace or unknown tier fails eligibility',()=>{
 assert.equal(policy(undefined,exampleTier,now),'subscription_unverified');
 assert.equal(policy({...active,active:false},exampleTier,now),'active_plan_unverified');
 assert.equal(policy({...active,isGracePeriod:true},exampleTier,now),'active_plan_unverified');
 assert.equal(policy({...active,expiresAt:now+2000},exampleTier,now),'active_plan_unverified');
 assert.equal(policy(active,undefined,now),'opus_mapping_unverified');
 assert.equal(policy({...active,tier:1},exampleTier,now),'not_verified_opus');
});
test('preflight gives only normalized eligibility, never claims an enforced free request or attempts generation',async()=>{
 const f=fixture();const r=await f.handler(request('eligibility'));assert.equal(r.status,200);
 const p=await r.json();assert.equal(p.plan,'published_opus_conditions_match');
 assert.equal(p.strictZeroDebitReady,false);assert.equal(p.code,'provider_guard_unverified');
 assert.deepEqual(f.counts,{subscription:1,provider:0,reserve:0});
});
test('browser, host options, bad signatures, wrong owner, workflow pin, repeated runner and scheduled claims are denied',async()=>{
 const f=fixture();assert.equal((await f.handler(request('eligibility',{}, {Origin:'https://public.example'}))).status,403);
 assert.equal((await f.handler(request('eligibility?x=1'))).status,403);
 for(const patch of [{actor_id:'9'},{repository_id:'9'},{repository_visibility:'internal'},{repository_visibility:undefined},{workflow_sha:'b'.repeat(40)},
  {workflow_ref:config.workflowRef.replace('one','verify')},{run_attempt:'2'},{event_name:'schedule'},{aud:'other'}]){
   const f=fixture({verifySignedClaims:async()=>({...claims,...patch})});
   assert.equal((await f.handler(request())).status,403);assert.equal(f.counts.subscription,0);
 }
 assert.equal((await fixture({verifySignedClaims:async()=>{throw Error();}}).handler(request())).status,401);
});
test('draft has no production debit path; estimate and an injected expensive action are rejected',async()=>{
 const off=fixture();assert.equal((await off.handler(request())).status,412);
 assert.equal(off.counts.provider,0);assert.equal(off.counts.reserve,0);
 const est=fixture({authorizeZeroDebit:async spec=>({...mockGrant(spec),enforcement:'estimated'})});
 assert.equal((await est.handler(request())).status,412);assert.equal(est.counts.provider,0);
 const wrong=fixture({authorizeZeroDebit:async spec=>({...mockGrant(spec),payloadSha256:'bad'})});
 assert.equal((await wrong.handler(request())).status,412);assert.equal(wrong.counts.provider,0);
 const changed=fixture();
 assert.equal((await changed.handler(request('generate-one',{purpose:PURPOSE,confirm:'one-image-only',url:'https://other.test'}))).status,400);
 assert.equal(changed.counts.subscription,0);
});
test('future mock guard enforces one upstream attempt even on concurrent dispatches',async()=>{
 let calls=0;
 const f=fixture({authorizeZeroDebit:async spec=>mockGrant(spec),attemptProvider:async spec=>{
   calls++;assert.equal(spec.model,'nai-diffusion-4-5-full');assert.equal(spec.settings,SETTINGS);assert.equal(spec.settings.n_samples,1);assert.equal(spec.settings.steps,28);
   assert.ok(!('reference_image' in spec.settings));return fakeImage;
 }});
 const res=await Promise.all([f.handler(request()),f.handler(request())]);
 assert.deepEqual(res.map(r=>r.status).sort(),[201,409]);assert.equal(calls,1);assert.equal(f.rows.get(PURPOSE),'complete');
});
test('future simulated timeout permanently consumes the one-shot slot; output is not retried',async()=>{
 let calls=0;
 const f=fixture({authorizeZeroDebit:async spec=>mockGrant(spec),attemptProvider:async()=>{calls++;throw Error('mock timeout');}});
 assert.equal((await f.handler(request())).status,502);
 assert.equal((await f.handler(request())).status,409);assert.equal(calls,1);assert.equal(f.rows.get(PURPOSE),'unconfirmed');
});
