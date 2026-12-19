/* DEBUT T20: new third slot only; both previous slots remain immutable. */
export const SUBSCRIPTION_URL='https://image.novelai.net/user/subscription';
export const GENERATE_URL='https://image.novelai.net/ai/generate-image';
export const CONFIRM='T20_JUNHEE_FINAL_ONE_ACCEPT_ANLAS';
const REPOSITORY_ID='1501808761';
const OWNER_ACTOR_ID='158548908';
const WORKFLOW_REF='360-degree-parallax/creator-novelai-probe/.github/workflows/novelai-junhee.yml@refs/heads/main';
const MAX_PNG=8_388_608;
const MAX_REPLY=4*Math.ceil(MAX_PNG/3)+8192;
const AUTHORIZATION_TTL=12*60*60*1000;
const FIRST_PURPOSE='debut-t20-junhee-profile-01';
export const AUDIENCE="urn:parallax:creator-novelai:junhee-one";
export const MODEL='nai-diffusion-4-5-full';
const SECOND_PURPOSE="debut-t20-junhee-profile-02";
export const PURPOSE="debut-t20-junhee-profile-03";
export const PROMPT="1boy, solo, portrait, close-up, face focus, three-quarter view, eye level, looking at viewer, asymmetrical smile, narrow eyes, fair skin, swept-back hair, voluminous wavy hair, asymmetrical bangs, long sidelock, burgundy hair, reddish brown eyes, brown eyes, black track jacket, high collar, zipper, white stripes, simple background, lavender background, no text, 1.45::pixel art::, clean lines, lineart, flat color, cell shading, korean webtoon, muted colors, soft lighting, detailed face, detailed eyes, location, very aesthetic, masterpiece, 2::artist:bloodybeni::,2::artist:mery (yangmalgage)::,1::artist:soybean_(hisoybean),artist:wanke,artist:qianben_shan::,1.2::artist:blackbox(blackbox9158),artist:sukja::,0.8::artist:duckchuni,artist:dreaming_oor::,0.5::artist:zeka_(skzk_cm),artist:suwabe::,0.3::artist:zero_q_0q::, year 2024, year 2025,-5::artist collaboration::,-5::unfinished::,defined jawline,close mouth, 1.2::artist:panni xing::, artist:mgong520, 1.2::artist:96yottea::, artist:nyte tyde, artist:seok98";
export const NEGATIVE="lowres, artistic error, scan artifacts, worst quality, bad quality, jpeg artifacts, very displeasing, too many watermarks, blank page, blurry, photorealistic, 3d render, chibi, multiple boys, multiple views, oversized eyes, open mouth, red eyes, text, signature, watermark";
export const BASE_ORIGIN='https://parallax-api.66everlast99.workers.dev';
export const ELIGIBILITY_PATH='/_dex/novelai/eligibility';
export const ONE_PATH='/_dex/novelai/generate-one';
export const SETTINGS=Object.freeze({n_samples:1,steps:28,width:1024,height:1024,scale:5,sampler:'k_euler_ancestral',noise_schedule:'karras',image_format:'png',qualityToggle:false,
  params_version:3,seed:2765981137,legacy:false,legacy_v3_extend:false,legacy_uc:false,
  cfg_rescale:0,dynamic_thresholding:false,deliberate_euler_ancestral_bug:false,prefer_brownian:true});
export function candidateWire(){
  const prompt=(base_caption)=>({caption:{base_caption,char_captions:[]},use_coords:false,use_order:true});
  return {input:PROMPT,model:MODEL,action:'generate',parameters:{...SETTINGS,
    negative_prompt:NEGATIVE,v4_prompt:prompt(PROMPT),v4_negative_prompt:{caption:{base_caption:NEGATIVE,char_captions:[]},legacy_uc:false}}};
}
const json=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const bad=(status,code)=>json(status,{ok:false,code});
const num=x=>typeof x==='string' && /^[1-9][0-9]*$/.test(x);
const pinned=c=>c && c.repositoryId===REPOSITORY_ID && c.ownerActorId===OWNER_ACTOR_ID &&
  c.workflowRef===WORKFLOW_REF && /^[a-f0-9]{40}$/.test(c.workflowSha??'');
function allowed(c,p){
  return p?.iss==='https://token.actions.githubusercontent.com' && p.aud===AUDIENCE &&
    p.repository_visibility==='private' && p.repository_id===c.repositoryId && p.actor_id===c.ownerActorId &&
    p.workflow_ref===c.workflowRef && p.workflow_sha===c.workflowSha && p.ref==='refs/heads/main' &&
    p.event_name==='workflow_dispatch' && p.run_attempt==='1' && num(p.run_id);
}
export function activeSubscription(s,now) {
  if(!s || typeof s.active!=='boolean' || !Number.isSafeInteger(s.tier) || !Number.isSafeInteger(s.expiresAt))return false;
  const expires=s.expiresAt>10_000_000_000?s.expiresAt:s.expiresAt*1000;
  return s.active && s.isGracePeriod===false && s.tier>0 && expires>now+600_000;
}
async function boundedJSON(message,limit){
  const declared=message.headers.get('content-length');
  if(declared!==null && (!/^\d+$/.test(declared) || Number(declared)>limit))return null;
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
const families=Object.freeze({
  zip:'application/zip',json:'application/json',png:'image/png',
});
function family(type){
  const value=(type??'').split(';',1)[0].trim().toLowerCase();
  if(value==='application/zip'||value==='application/x-zip-compressed'||value==='application/x-zip')return 'zip';
  if(value==='application/json'||/^application\/[a-z0-9!#$&^_.+-]{1,60}\+json$/.test(value))return 'json';
  if(value==='image/png'||value==='image/x-png')return 'png';
  if(value==='application/octet-stream'||value==='binary/octet-stream')return 'octet';
  if(value==='text/html'||value==='application/xhtml+xml')return 'html';
  if(value==='text/plain')return 'text';
  if(value.startsWith('multipart/'))return 'multipart';
  if(value==='text/event-stream')return 'event_stream';
  return value?'other':'none';
}
function sniff(bytes){
  if(bytes.length>=8 && [137,80,78,71,13,10,26,10].every((v,i)=>v===bytes[i]))return 'png';
  if(bytes.length>=4 && [80,75,3,4].every((v,i)=>v===bytes[i]))return 'zip';
  let i=bytes.length>=3&&bytes[0]===239&&bytes[1]===187&&bytes[2]===191?3:0;
  for(;i<Math.min(bytes.length,4096);i++){
    if([9,10,13,32].includes(bytes[i]))continue;
    if(bytes[i]===123||bytes[i]===91)return 'json';
    if(bytes[i]===60)return 'markup';
    if(bytes[i]===45&&bytes[i+1]===45)return 'boundary';
    return 'other';
  }
  return 'other';
}
class GenerationFailure extends Error {
  constructor(stage,status=null,type='none',magic='none',bytesObserved=null){
    super(stage);this.stage=stage;this.status=status;this.type=type;
    this.magic=magic;this.bytesObserved=bytesObserved;
  }
}
export function generationClient(token,fetcher=fetch){
  return async ()=>{
    let r;
    try{
      r=await fetcher(GENERATE_URL,{method:'POST',redirect:'manual',
        signal:AbortSignal.timeout(60_000),
        headers:{Accept:'application/zip, image/png;q=0.8, application/json;q=0.6',
          'Content-Type':'application/json','Cache-Control':'no-store',Authorization:'Bearer '+token},
        body:JSON.stringify(candidateWire()),
      });
    }catch{throw new GenerationFailure('upstream_fetch');}
    const type=family(r.headers.get('content-type'));
    const fail=(stage,magic='none',bytesObserved=null)=>new GenerationFailure(stage,r.status,type,magic,bytesObserved);
    if(r.status!==201 && r.status!==200){try{await r.body?.cancel();}catch{} throw fail('upstream_status');}
    if(!r.body)throw fail('upstream_empty','none',0);
    // Content-Type is diagnostic evidence only, never trusted for a generated payload.
    // Enforce a universal streamed ceiling first, then tighten using recognized magic.
    const declared=r.headers.get('content-length');
    if(declared!==null && /^\d+$/.test(declared)&&Number(declared)>MAX_REPLY){
      try{await r.body.cancel();}catch{} throw fail('upstream_size');
    }
    const reader=r.body.getReader(),pieces=[];
    let size=0;
    try{
      for(;;){
        const {done,value}=await reader.read();
        if(done)break;
        size+=value.byteLength;
        if(size>MAX_REPLY){try{await reader.cancel();}catch{}throw fail('upstream_size','none',MAX_REPLY+1);}
        pieces.push(value);
      }
    }catch(e){throw e instanceof GenerationFailure?e:fail('upstream_body','none',size);}
    finally{reader.releaseLock();}
    if(!size)throw fail('upstream_empty','none',0);
    const bytes=new Uint8Array(size);
    let pos=0;for(const piece of pieces){bytes.set(piece,pos);pos+=piece.byteLength;}
    const actual=sniff(bytes);
    if(!families[actual])throw fail('upstream_payload_type',actual,size);
    if(size<16)throw fail('upstream_empty',actual,size);
    if((actual==='png'&&size>MAX_PNG)||(actual==='zip'&&size>MAX_PNG+65536))throw fail('upstream_size',actual,size);
    return {bytes,contentType:families[actual],status:r.status,type,magic:actual}; 

  };
}
function reportFailure(error){
  // Only fixed category codes and HTTP numbers; never include raw exceptions, headers, URLs, prompts, IDs or payload.
  const fields=error instanceof GenerationFailure?{stage:error.stage,upstreamStatus:error.status,contentTypeFamily:error.type,magicFamily:error.magic,bytesObserved:error.bytesObserved}:
    {stage:'worker_internal',upstreamStatus:null,contentTypeFamily:'none',magicFamily:'none',bytesObserved:null};
  console.warn(JSON.stringify(fields));
  return json(502,{ok:false,code:'generation_unconfirmed_do_not_retry',...fields});
}
export function createOne({config,verifySignedClaims,getSubscription,attemptProvider,ledger,clock=Date.now}){
  return async req=>{
    const url=new URL(req.url);
    if(url.origin!==BASE_ORIGIN)return bad(403,'unexpected_host');
    const eligibility=url.pathname===ELIGIBILITY_PATH;
    if(!eligibility&&url.pathname!==ONE_PATH)return bad(404,'not_found');
    if(req.method!==(eligibility?'GET':'POST'))return bad(405,'method');
    if(url.search||req.headers.has('origin')||req.headers.has('sec-fetch-site'))return bad(403,'browser_or_query');
    if(!pinned(config))return bad(503,'not_configured');
    let claims;
    try{claims=await verifySignedClaims(req,AUDIENCE);}catch{return bad(401,'auth');}
    if(!allowed(config,claims))return bad(403,'workflow_not_allowed');
    const now=clock();
    const armed=config.authorizedPurpose===PURPOSE && Number.isSafeInteger(config.authorizedUntil) &&
      now<config.authorizedUntil && config.authorizedUntil<=now+AUTHORIZATION_TTL && !!ledger && !!attemptProvider;
    let predecessor=false;
    if(ledger){
      try{predecessor=await ledger.previousUnconfirmed();}catch{}
    }
    if(!eligibility){
      const body=await boundedJSON(req,512);
      if(!body||Object.keys(body).length!==2||body.purpose!==PURPOSE||body.confirm!==CONFIRM)return bad(400,'invalid_job');
      if(!armed)return bad(412,'one_shot_not_armed');
      if(!predecessor)return bad(412,'previous_attempt_not_verified');
      // Fast path for an already consumed slot; reserve remains the atomic concurrency guard.
      let used;
      try{used=await ledger.used(PURPOSE);}catch{return bad(503,'ledger_unavailable');}
      if(used)return bad(409,'already_claimed_do_not_retry');
    }
    let active=false;
    try{active=activeSubscription(await getSubscription(),clock());}catch{}
    if(eligibility)return json(200,{ok:true,mode:'read_only',purpose:PURPOSE,model:MODEL,
      activeSubscription:active,armed:armed&&predecessor,previousUnconfirmed:predecessor,atomicZeroAnlas:false});
    if(!active)return bad(412,'active_subscription_unverified');
    // Once this write succeeds it remains permanent, including timeout, disconnect or unexpected response.
    const claimedAt=clock();
    if(config.authorizedUntil<=claimedAt)return bad(412,'one_shot_not_armed');
    let claimed;
    try{claimed=await ledger.reserve(PURPOSE,claims.run_id,claimedAt);}catch{return bad(503,'ledger_unavailable_do_not_retry');}
    if(!claimed)return bad(409,'already_claimed_do_not_retry');
    try {
      const result=await attemptProvider();
      try{await ledger.finish(PURPOSE,'complete');}
      catch{throw new GenerationFailure('ledger_finalize',result.status,result.type,result.magic,result.bytes.byteLength);}
      return new Response(result.bytes,{status:201,headers:{'Content-Type':result.contentType,
        'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
    } catch(error) {
      try{await ledger.finish(PURPOSE,'unconfirmed');}catch{}
      return reportFailure(error);
    }
  };
}

export function routeDexJunhee(request,env,verifySignedClaims,fetcher=fetch){
  const time=env.DEX_NAI_JUNHEE_AUTHORIZED_UNTIL_MS;
  const hasToken=typeof env.NOVELAI_TOKEN==='string'&&!!env.NOVELAI_TOKEN;
  return createOne({
    config:{
      repositoryId:env.DEX_NAI_REPOSITORY_ID,
      ownerActorId:OWNER_ACTOR_ID,
      workflowRef:WORKFLOW_REF,
      workflowSha:env.DEX_NAI_JUNHEE_WORKFLOW_SHA,
      authorizedPurpose:env.DEX_NAI_JUNHEE_AUTHORIZED_PURPOSE,
      authorizedUntil:num(time)?Number(time):undefined,
    },
    verifySignedClaims,
    getSubscription:subscriptionClient(env.NOVELAI_TOKEN,fetcher),
    attemptProvider:hasToken?generationClient(env.NOVELAI_TOKEN,fetcher):undefined,
    ledger:env.DEX_NAI_JUNHEE_LEDGER?d1Ledger(env.DEX_NAI_JUNHEE_LEDGER):undefined,
  })(request);
}

export function d1Ledger(db) {
  return {
    async previousUnconfirmed(){
      const row=await db.prepare("SELECT state FROM creator_nai_one_shot WHERE purpose=?").bind(FIRST_PURPOSE).first();
      const second=await db.prepare("SELECT state FROM creator_nai_one_shot_v2 WHERE purpose=?").bind(SECOND_PURPOSE).first();
      return row?.state==='unconfirmed'&&second?.state==='unconfirmed';
    },
    async used(purpose){
      const row=await db.prepare("SELECT purpose FROM creator_nai_one_shot_v3 WHERE purpose=?").bind(purpose).first();
      return row!==null;
    },
    async reserve(purpose,runId,now){
      const result=await db.prepare("INSERT INTO creator_nai_one_shot_v3 (purpose,run_id,claimed_ms,state) VALUES(?,?,?,'claimed') ON CONFLICT DO NOTHING").bind(purpose,runId,now).run();
      return result?.success===true && result?.meta?.changes===1;
    },
    async finish(purpose,state){
      if(state!=='complete'&&state!=='unconfirmed')throw Error('bad_state');
      const result=await db.prepare("UPDATE creator_nai_one_shot_v3 SET state=? WHERE purpose=? AND state='claimed'").bind(state,purpose).run();
      if(result?.success!==true||result?.meta?.changes!==1)throw Error('ledger_update_failed');
    },
  };
}
