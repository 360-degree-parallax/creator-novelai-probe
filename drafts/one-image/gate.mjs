/* Review draft. Default runtime has a read-only client and deliberately no NovelAI generation transport. */
export const SUBSCRIPTION_URL='https://image.novelai.net/user/subscription';
export const AUDIENCE='urn:parallax:creator-novelai:one-image';
export const MODEL='nai-diffusion-4-5-full';
export const PURPOSE='debut-practice-smoke-01';
export const PROMPT='no humans, scenery, indoors, dance studio, wall mirror, ballet barre, parquet wooden floor, fluorescent lights, dusk window light, pixel art, sharp pixel clusters, clean webtoon composition, dusty lavender shadows, warm amber highlights, calm empty center, wide view, mirror and floor both visible in central horizontal crop';
export const NEGATIVE='people, human reflection, text, logo, watermark, blurry, film grain, fake pixel filter, smooth airbrush, 3d render, photorealistic, visual noise';
export const SETTINGS=Object.freeze({n_samples:1,steps:28,width:1024,height:1024,scale:5,sampler:'k_euler_ancestral',noise_schedule:'karras',image_format:'png'});
const json=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const bad=(status,code)=>json(status,{ok:false,code});
const num=x=>typeof x==='string' && /^[1-9][0-9]*$/.test(x);
const configured=c=>num(c.repositoryId)&&num(c.ownerActorId)&&/^[a-f0-9]{40}$/.test(c.workflowSha??'')&&
  /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/\.github\/workflows\/novelai-one\.yml@refs\/heads\/main$/.test(c.workflowRef??'');
function allowed(c,p){
  return p?.iss==='https://token.actions.githubusercontent.com' && p.aud===AUDIENCE
    && (p.repository_visibility==='private'||p.repository_visibility==='public') && p.repository_id===c.repositoryId
    && p.actor_id===c.ownerActorId && p.workflow_ref===c.workflowRef && p.workflow_sha===c.workflowSha
    && p.ref==='refs/heads/main' && p.event_name==='workflow_dispatch' && p.run_attempt==='1' && num(p.run_id);
}
export function policy(subscription, verifiedOpusTier, now) {
  const s=subscription;
  if(!s || typeof s.active!=='boolean' || !Number.isSafeInteger(s.tier) || !Number.isSafeInteger(s.expiresAt))
    return 'subscription_unverified';
  const expiry=s.expiresAt>10_000_000_000?s.expiresAt:s.expiresAt*1000;
  if(!s.active || s.isGracePeriod!==false || expiry<=now+600_000) return 'active_plan_unverified';
  // This number is not documented by the provider OpenAPI; do not guess or take it from the caller.
  if(!Number.isSafeInteger(verifiedOpusTier)||verifiedOpusTier<=0) return 'opus_mapping_unverified';
  return s.tier===verifiedOpusTier?'published_opus_conditions_match':'not_verified_opus';
}
async function boundedJSON(message,limit){
  if(!message.body || !/^application\/json(?:\s*;.*)?$/i.test(message.headers.get('content-type')??''))return null;
  const reader=message.body.getReader(); let n=0,str='';
  const decoder=new TextDecoder('utf-8',{fatal:true});
  try{
    for(;;){const {done,value}=await reader.read();if(done)break;
      n+=value.byteLength;if(n>limit){await reader.cancel();return null;}
      str+=decoder.decode(value,{stream:true});}
    str+=decoder.decode();
    return JSON.parse(str);
  }catch{return null;}finally{reader.releaseLock();}
}
export function subscriptionClient(token,fetcher=fetch){
  // pass existing Worker binding only; the caller never sees the token or raw response.
  return async ()=>{
    if(typeof token!=='string'||!token)throw Error('not_configured');
    const res=await fetcher(SUBSCRIPTION_URL,{method:'GET',redirect:'manual',
      headers:{Accept:'application/json',Authorization:'Bearer '+token},signal:AbortSignal.timeout(7000)});
    if(res.status!==200)throw Error('subscription_unverified');
    const s=await boundedJSON(res,32_768);
    if(!s)throw Error('subscription_unverified');
    return {active:s.active,tier:s.tier,expiresAt:s.expiresAt,isGracePeriod:s.isGracePeriod};
  };
}
async function requestDigest(){
  const wire=JSON.stringify({purpose:PURPOSE,model:MODEL,action:'generate',settings:SETTINGS,prompt:PROMPT,negative:NEGATIVE});
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(wire)));
  return [...hash].map(byte=>byte.toString(16).padStart(2,'0')).join('');
}
function validGrant(grant,now,digest,runId){
  // Future documented provider adapter only; an owner checkbox, account precheck, or estimate is not this.
  return grant?.maxAnlas===0 && grant.purpose===PURPOSE && grant.model===MODEL && grant.payloadSha256===digest && grant.runId===runId &&
    grant.enforcement==='provider-atomic' && Number.isSafeInteger(grant.expiresAt)&&grant.expiresAt>now &&
    grant.expiresAt<=now+60_000;
}
export function createDraft({
  config,verifySignedClaims,getSubscription,authorizeZeroDebit=async()=>null,
  attemptProvider=async()=>{throw Error('no_production_transport');},ledger,clock=Date.now,
}){
  return async req=>{
    const url=new URL(req.url);
    const preflight=url.pathname==='/_dex/novelai/eligibility';
    if(!preflight&&url.pathname!=='/_dex/novelai/generate-one')return bad(404,'not_found');
    if(req.method!==(preflight?'GET':'POST'))return bad(405,'method');
    if(url.search||req.headers.has('origin')||req.headers.has('sec-fetch-site'))return bad(403,'browser_or_query');
    if(!configured(config))return bad(503,'not_configured');
    let claims;try{claims=await verifySignedClaims(req,AUDIENCE);}catch{return bad(401,'auth');}
    if(!allowed(config,claims))return bad(403,'workflow_not_allowed');
    if(!preflight){
      const body=await boundedJSON(req,512);
      if(!body||Object.keys(body).length!==2||body.purpose!==PURPOSE||body.confirm!=='one-image-only')return bad(400,'invalid_job');
    }
    let plan='subscription_unverified';
    try{plan=policy(await getSubscription(),config.verifiedOpusTier,clock());}catch{}
    if(preflight)return json(200,{ok:true,mode:'read_only',plan,purpose:PURPOSE,
      strictZeroDebitReady:false,code:'provider_guard_unverified'});
    if(plan!=='published_opus_conditions_match')return bad(412,plan);
    const payloadSha256=await requestDigest();
    let grant;
    try{grant=await authorizeZeroDebit({purpose:PURPOSE,model:MODEL,settings:SETTINGS,payloadSha256,runId:claims.run_id});}catch{}
    if(!validGrant(grant,clock(),payloadSha256,claims.run_id))return bad(412,'provider_guard_unverified');
    if(!ledger)return bad(503,'ledger_unavailable');
    // A global purpose slot survives timeout, restart, repeat dispatch or runner retry. Claim before any generation request.
    let claimed;
    try{claimed=await ledger.reserve(PURPOSE,claims.run_id,clock());}catch{return bad(503,'ledger_unavailable');}
    if(!claimed)return bad(409,'already_claimed');
    try{
      const image=await attemptProvider({grant,model:MODEL,settings:SETTINGS,prompt:PROMPT,negative:NEGATIVE});
      if(!(image instanceof Uint8Array)||image.length<30||image.length>8_388_608 ||
         ![137,80,78,71,13,10,26,10].every((x,i)=>image[i]===x))throw Error('bad_image');
      // The future adapter must fully decode PNG, verify IHDR dimensions/one returned image, and strip ancillary metadata.
      await ledger.finish(PURPOSE,'complete');
      return new Response(image,{status:201,headers:{'Content-Type':'image/png','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
    }catch{
      try{await ledger.finish(PURPOSE,'unconfirmed');}catch{}
      return bad(502,'generation_unconfirmed_do_not_retry');
    }
  };
}
