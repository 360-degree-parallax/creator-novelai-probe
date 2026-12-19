/* Christmas contest: independent four authored portrait slots; never a generic proxy. */
export const SUBSCRIPTION_URL='https://image.novelai.net/user/subscription';
export const GENERATE_URL='https://image.novelai.net/ai/generate-image';
export const CONFIRM='XMAS_ONE_ACCEPT_ANLAS:';
const REPOSITORY_ID='1501808761';
const OWNER_ACTOR_ID='158548908';
const WORKFLOW_REF='360-degree-parallax/creator-novelai-probe/.github/workflows/novelai-xmas-one.yml@refs/heads/main';
const MAX_PNG=8_388_608;
const MAX_REPLY=4*Math.ceil(MAX_PNG/3)+8192;
const AUTHORIZATION_TTL=12*60*60*1000;
export const PORTRAIT_IDS=Object.freeze(['kwon-jaeha','seo-yiheon','yoon-taeo','jang-taegeon']);
export const AUDIENCE="urn:parallax:creator-novelai:xmas-one";
export const MODEL='nai-diffusion-4-5-full';
export const PURPOSE='xmas-contest-four-portraits-v1';
export const BASE_ORIGIN='https://parallax-api.66everlast99.workers.dev';
export const XMAS_ELIGIBILITY_PATH='/_dex/novelai/xmas/eligibility';
export const XMAS_ONE_PATH='/_dex/novelai/xmas/generate-one';
export const LABELS=Object.freeze({'kwon-jaeha':'권재하','seo-yiheon':'서이헌','yoon-taeo':'윤태오','jang-taegeon':'장태건'});
const SEEDS=Object.freeze({'kwon-jaeha':429155418,'seo-yiheon':1450254725,'yoon-taeo':2083168437,'jang-taegeon':3775940141});
const COMPILED_PORTRAITS=/*@approved_manifest@*/{"kwon-jaeha":{"prompt":"1boy, solo, adult male, portrait, waist up, three-quarter view, looking at viewer, slight smile, closed mouth, mature face, defined jawline, fair skin, thick eyebrows, narrow eyes, 1.2::auburn hair, wavy hair, swept-back hair::, loose forelock, 1.15::amber eyes::, brown pinstripe suit, burgundy waistcoat, ivory collared shirt, brown necktie, holding trumpet, brass trumpet, jazz musician, 1935 Gyeongseong, 1930s menswear, plain ivory background, vintage Korean webtoon, hand-drawn ink illustration, cross-hatching, fine paper grain, muted colors, deep black shadows, matte finish, high contrast, noir illustration, detailed face, very aesthetic, 2::artist:bloodybeni::, 2::artist:mery (yangmalgage)::, 1::artist:soybean_(hisoybean),artist:wanke,artist:qianben_shan::, 1.2::artist:blackbox(blackbox9158),artist:sukja::, 0.8::artist:duckchuni,artist:dreaming_oor::, 0.5::artist:zeka_(skzk_cm),artist:suwabe::, 0.3::artist:zero_q_0q::, year 2024, year 2025, -5::artist collaboration::, -5::unfinished::, defined jawline, close mouth, 1.2::artist:panni xing::, artist:mgong520, 1.2::artist:96yottea::, artist:nyte tyde, artist:seok98","negative":"fang, fangs, vampire, visible teeth, open mouth, child, teenager, round baby face, black hair, blue eyes, glowing eyes, neon colors, saxophone, trombone, playing trumpet, duplicate instrument, extra fingers, bad anatomy, blurry, pixel art, 3d, photorealistic, glossy digital render, modern clothes, accessories not in reference, text, signature, watermark, logo"},"seo-yiheon":{"prompt":"1boy, solo, adult male, portrait, waist up, three-quarter view, looking to the side, closed mouth, composed expression, fair skin, slender angular face, long narrow upturned eyes, 1.2::silver beige hair, ash blond hair, swept-back wavy hair::, side part, loose side-swept forelock, 1.15::amber eyes, mole under eye::, navy double-breasted suit, brass buttons, vertically striped collared shirt, muted ochre necktie, dark brown gloves, gold wristwatch, hand in pocket, 1935 Gyeongseong, 1930s menswear, plain ivory background, vintage Korean webtoon, hand-drawn ink illustration, cross-hatching, fine paper grain, muted colors, deep black shadows, matte finish, high contrast, noir illustration, detailed face, very aesthetic, 2::artist:bloodybeni::, 2::artist:mery (yangmalgage)::, 1::artist:soybean_(hisoybean),artist:wanke,artist:qianben_shan::, 1.2::artist:blackbox(blackbox9158),artist:sukja::, 0.8::artist:duckchuni,artist:dreaming_oor::, 0.5::artist:zeka_(skzk_cm),artist:suwabe::, 0.3::artist:zero_q_0q::, year 2024, year 2025, -5::artist collaboration::, -5::unfinished::, defined jawline, close mouth, 1.2::artist:panni xing::, artist:mgong520, 1.2::artist:96yottea::, artist:nyte tyde, artist:seok98","negative":"jet black hair, red hair, bright golden yellow hair, blue eyes, round eyes, cat ears, multiple moles, grin, visible teeth, fedora, glasses, modern clothes, blurry, bad anatomy, extra fingers, pixel art, 3d, photorealistic, glossy digital render, neon colors, text, signature, watermark, logo"},"yoon-taeo":{"prompt":"1boy, solo, adult male, portrait, waist up, three-quarter view, looking at viewer, subtle closed-mouth smile, elegant mature face, straight angular jawline, fair skin, straight eyebrows, narrow eyes, 1.2::black hair with dark green sheen, swept-back wavy hair::, side part, long loose forelock, 1.15::muted green eyes::, dark forest green three-piece suit, matching overcoat draped on shoulders, white collared shirt, dark green necktie, adjusting necktie, silver pocket watch and chain, 1935 Gyeongseong, 1930s menswear, plain ivory background, vintage Korean webtoon, hand-drawn ink illustration, cross-hatching, fine paper grain, muted colors, deep black shadows, matte finish, high contrast, noir illustration, detailed face, very aesthetic, 2::artist:bloodybeni::, 2::artist:mery (yangmalgage)::, 1::artist:soybean_(hisoybean),artist:wanke,artist:qianben_shan::, 1.2::artist:blackbox(blackbox9158),artist:sukja::, 0.8::artist:duckchuni,artist:dreaming_oor::, 0.5::artist:zeka_(skzk_cm),artist:suwabe::, 0.3::artist:zero_q_0q::, year 2024, year 2025, -5::artist collaboration::, -5::unfinished::, defined jawline, close mouth, 1.2::artist:panni xing::, artist:mgong520, 1.2::artist:96yottea::, artist:nyte tyde, artist:seok98","negative":"vivid lime green hair, neon green eyes, brown eyes, completely slicked-back hair, icy scowl, broad grin, visible teeth, red tie, gold jewelry, glasses, cigarette, modern clothes, blurry, bad anatomy, extra fingers, pixel art, 3d, photorealistic, glossy digital render, neon colors, text, signature, watermark, logo"},"jang-taegeon":{"prompt":"1boy, solo, adult male, portrait, waist up, three-quarter view, looking at viewer, serious expression, closed mouth, clean-shaven, mature face, square jaw, thick brows, broad shoulders, 1.2::tan skin, grey hair, tousled layered short wolf cut::, dark short sides, messy forelock, 1.15::blue-grey eyes::, subtle thin diagonal scar across bridge of nose and upper cheek, brown shearling coat, large cream shearling collar, ivory open-collar shirt, wide dark leather belt, black leather gloves, winter coat, 1935 Gyeongseong, 1930s menswear, plain ivory background, vintage Korean webtoon, hand-drawn ink illustration, cross-hatching, fine paper grain, muted colors, deep black shadows, matte finish, high contrast, noir illustration, detailed face, very aesthetic, 2::artist:bloodybeni::, 2::artist:mery (yangmalgage)::, 1::artist:soybean_(hisoybean),artist:wanke,artist:qianben_shan::, 1.2::artist:blackbox(blackbox9158),artist:sukja::, 0.8::artist:duckchuni,artist:dreaming_oor::, 0.5::artist:zeka_(skzk_cm),artist:suwabe::, 0.3::artist:zero_q_0q::, year 2024, year 2025, -5::artist collaboration::, -5::unfinished::, defined jawline, close mouth, 1.2::artist:panni xing::, artist:mgong520, 1.2::artist:96yottea::, artist:nyte tyde, artist:seok98","negative":"beard, moustache, stubble, facial hair, long mullet, fully shaved head, ivory pale skin, black hair, brown eyes, bright cyan eyes, huge scar, fresh wound, eyepatch, gun, holster, hat, military uniform, modern clothes, blurry, bad anatomy, extra fingers, pixel art, 3d, photorealistic, glossy digital render, neon colors, text, signature, watermark, logo"}}/*@end_approved_manifest@*/;
export const SETTINGS=Object.freeze({n_samples:1,steps:28,width:832,height:1216,scale:5,sampler:'k_euler_ancestral',noise_schedule:'karras',image_format:'png',qualityToggle:false,
  params_version:3,legacy:false,legacy_v3_extend:false,legacy_uc:false,
  cfg_rescale:0,dynamic_thresholding:false,deliberate_euler_ancestral_bug:false,prefer_brownian:true});

function validEntry(e){
  return e && Object.keys(e).length===2 &&
    typeof e.prompt==='string' && e.prompt===e.prompt.trim() && e.prompt.length>=16 && e.prompt.length<=3072 &&
    typeof e.negative==='string' && e.negative===e.negative.trim() && e.negative.length>=6 && e.negative.length<=2048 &&
    !/[\u0000-\u001f\u007f]/.test(e.prompt+e.negative);
}
export function canonicalManifest(manifest){
  if(!manifest || Object.keys(manifest).length!==PORTRAIT_IDS.length ||
      !PORTRAIT_IDS.every(id=>Object.hasOwn(manifest,id)&&validEntry(manifest[id])))return null;
  return Object.fromEntries(PORTRAIT_IDS.map(id=>[id,{prompt:manifest[id].prompt,negative:manifest[id].negative}]));
}
export async function manifestDigest(manifest){
  const canonical=canonicalManifest(manifest);
  if(!canonical)return null;
  const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(canonical))));
  return Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
}
export function candidateWire(id,manifest){
  if(!PORTRAIT_IDS.includes(id) || !validEntry(manifest?.[id]))throw new Error('portrait_unavailable');
  const {prompt,negative}=manifest[id];
  return {input:prompt,model:MODEL,action:'generate',parameters:{...SETTINGS,seed:SEEDS[id],
    negative_prompt:negative,v4_prompt:{caption:{base_caption:prompt,char_captions:[]},use_coords:false,use_order:true},
    v4_negative_prompt:{caption:{base_caption:negative,char_captions:[]},legacy_uc:false}}};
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
  return async wire=>{
    let r;
    try{
      r=await fetcher(GENERATE_URL,{method:'POST',redirect:'manual',
        signal:AbortSignal.timeout(60_000),
        headers:{Accept:'application/zip, image/png;q=0.8, application/json;q=0.6',
          'Content-Type':'application/json','Cache-Control':'no-store',Authorization:'Bearer '+token},
        body:JSON.stringify(wire),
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
export function createXmasOne({config,verifySignedClaims,getSubscription,attemptProvider,ledger,manifest=COMPILED_PORTRAITS,clock=Date.now}){
  return async req=>{
    const url=new URL(req.url);
    if(url.origin!==BASE_ORIGIN)return bad(403,'unexpected_host');
    const eligibility=url.pathname===XMAS_ELIGIBILITY_PATH;
    if(!eligibility&&url.pathname!==XMAS_ONE_PATH)return bad(404,'not_found');
    if(req.method!==(eligibility?'GET':'POST'))return bad(405,'method');
    if(url.search||req.headers.has('origin')||req.headers.has('sec-fetch-site'))return bad(403,'browser_or_query');
    if(!pinned(config))return bad(503,'not_configured');
    let claims;
    try{claims=await verifySignedClaims(req,AUDIENCE);}catch{return bad(401,'auth');}
    if(!allowed(config,claims))return bad(403,'workflow_not_allowed');
    const now=clock();
    const armed=config.authorizedPurpose===PURPOSE && Number.isSafeInteger(config.authorizedUntil) &&
      now<config.authorizedUntil && config.authorizedUntil<=now+AUTHORIZATION_TTL && !!ledger && !!attemptProvider;
    let id;
    if(!eligibility){
      const body=await boundedJSON(req,512);
      if(!body||Object.keys(body).length!==3||body.purpose!==PURPOSE||
         !PORTRAIT_IDS.includes(body.portrait)||body.confirm!==CONFIRM+body.portrait)return bad(400,'invalid_job');
      id=body.portrait;
      if(!armed)return bad(412,'one_shot_not_armed');
    }
    const canonical=canonicalManifest(manifest);
    const digest=await manifestDigest(canonical);
    const approved=typeof config.approvedManifestSha==='string' && /^[a-f0-9]{64}$/.test(config.approvedManifestSha) &&
      digest===config.approvedManifestSha;
    if(!eligibility && !approved)return bad(412,'portrait_manifest_not_approved');
    let slots;
    if(ledger){
      try{slots=await ledger.states();}catch{}
    }
    if(!eligibility){
      if(!slots)return bad(503,'ledger_unavailable');
      if(slots.has(id))return bad(409,'already_claimed_do_not_retry');
    }
    let active=false;
    try{active=activeSubscription(await getSubscription(),clock());}catch{}
    if(eligibility)return json(200,{ok:true,mode:'read_only',purpose:PURPOSE,model:MODEL,
      activeSubscription:active,armed:armed&&approved&&!!slots,manifestApproved:approved,ledgerReady:!!slots,atomicZeroAnlas:false,
      portraits:PORTRAIT_IDS.map(id=>({id,state:slots?(slots.get(id)??'available'):'unverified'}))});
    if(!active)return bad(412,'active_subscription_unverified');
    const claimedAt=clock();
    if(config.authorizedUntil<=claimedAt)return bad(412,'one_shot_not_armed');
    let claimed;
    try{claimed=await ledger.reserve(id,claims.run_id,claimedAt);}catch{return bad(503,'ledger_unavailable_do_not_retry');}
    if(!claimed)return bad(409,'already_claimed_do_not_retry');
    try {
      const result=await attemptProvider(candidateWire(id,canonical));
      try{await ledger.finish(id,'complete');}
      catch{throw new GenerationFailure('ledger_finalize',result.status,result.type,result.magic,result.bytes.byteLength);}
      return new Response(result.bytes,{status:201,headers:{'Content-Type':result.contentType,
        'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
    } catch(error) {
      try{await ledger.finish(id,'unconfirmed');}catch{}
      return reportFailure(error);
    }
  };
}

export function routeDexXmas(request,env,verifySignedClaims,fetcher=fetch){
  const time=env.DEX_NAI_XMAS_AUTHORIZED_UNTIL_MS;
  const hasToken=typeof env.NOVELAI_TOKEN==='string'&&!!env.NOVELAI_TOKEN;
  return createXmasOne({
    config:{
      repositoryId:env.DEX_NAI_REPOSITORY_ID,
      ownerActorId:OWNER_ACTOR_ID,
      workflowRef:WORKFLOW_REF,
      workflowSha:env.DEX_NAI_XMAS_WORKFLOW_SHA,
      approvedManifestSha:env.DEX_NAI_XMAS_APPROVED_MANIFEST_SHA256,
      authorizedPurpose:env.DEX_NAI_XMAS_AUTHORIZED_PURPOSE,
      authorizedUntil:num(time)?Number(time):undefined,
    },
    verifySignedClaims,
    getSubscription:subscriptionClient(env.NOVELAI_TOKEN,fetcher),
    attemptProvider:hasToken?generationClient(env.NOVELAI_TOKEN,fetcher):undefined,
    ledger:env.DEX_NAI_XMAS_LEDGER?d1Ledger(env.DEX_NAI_XMAS_LEDGER):undefined,
  })(request);
}

export function d1Ledger(db) {
  return {
    async states(){
      const result=await db.prepare("SELECT portrait_id,state FROM creator_nai_xmas_portraits LIMIT 5").all();
      if(result?.success!==true || !Array.isArray(result.results) || result.results.length>4 ||
         result.results.some(row=>!PORTRAIT_IDS.includes(row.portrait_id)||!['claimed','complete','unconfirmed'].includes(row.state)))throw Error('ledger_invalid');
      return new Map(result.results.map(row=>[row.portrait_id,row.state]));
    },
    async reserve(id,runId,now){
      const result=await db.prepare("INSERT INTO creator_nai_xmas_portraits (portrait_id,run_id,claimed_ms,state) VALUES(?,?,?,'claimed') ON CONFLICT DO NOTHING").bind(id,runId,now).run();
      return result?.success===true && result?.meta?.changes===1;
    },
    async finish(id,state){
      if(state!=='complete'&&state!=='unconfirmed')throw Error('bad_state');
      const result=await db.prepare("UPDATE creator_nai_xmas_portraits SET state=? WHERE portrait_id=? AND state='claimed'").bind(state,id).run();
      if(result?.success!==true||result?.meta?.changes!==1)throw Error('ledger_update_failed');
    },
  };
}
