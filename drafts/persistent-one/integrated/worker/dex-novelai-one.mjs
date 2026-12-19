/* Persistent single-image path (design/persistent-one-image.md). REVIEW PATCH: not deployed.
 * Provider code is reused unchanged from dex-xmas-one.mjs (subscriptionClient, activeSubscription, generationClient, SETTINGS);
 * this module only adds the job validation, the dedicated D1 ledger and the two routes. */
import { SETTINGS, activeSubscription, generationClient, subscriptionClient } from './dex-xmas-one.mjs';

export const AUDIENCE = 'urn:parallax:creator-novelai:one';
export const ELIGIBILITY_PATH = '/_dex/novelai/one/eligibility';
export const ONE_PATH = '/_dex/novelai/one';
export const WORKFLOW_REF = '360-degree-parallax/creator-novelai-probe/.github/workflows/novelai-one.yml@refs/heads/main';
export const MAX_JOB_BYTES = 8192;

// Zero-Anlas conditions enforced server side (design section 3). v1: one model only. Edit only through a reviewed change.
export const MODELS = Object.freeze(['nai-diffusion-4-5-full']);
export const SIZES = Object.freeze(['832x1216', '1216x832', '1024x1024', '640x1408']); // 640x1408: CG 세로 규격(사용자 승인 2026-12-19). 901,120px로 1024x1024 이하
export const SAMPLERS = Object.freeze(['k_euler', 'k_euler_ancestral', 'k_dpmpp_2s_ancestral', 'k_dpmpp_2m', 'k_dpmpp_sde']);
export const NOISE_SCHEDULES = Object.freeze(['native', 'karras', 'exponential', 'polyexponential']);
export const MAX_STEPS = 28;
export const MAX_TEXT = 2000;
const REQUIRED = ['id', 'model', 'width', 'height', 'steps', 'scale', 'sampler', 'noise_schedule', 'seed', 'prompt', 'negative'];
const OPTIONAL = ['purpose'];

const json = (status, data) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const bad = (status, code) => json(status, { ok: false, code });
const num = x => typeof x === 'string' && /^[1-9][0-9]*$/.test(x);
const hex = async bytes => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');

export const configured = c => !!c && num(c.repositoryId) && num(c.ownerActorId) && c.workflowRef === WORKFLOW_REF;

// No workflow SHA pin and no time window on purpose: main branch protection + the per-image chat approval replace them.
export function allowed(c, p) {
  return p?.iss === 'https://token.actions.githubusercontent.com' && p.aud === AUDIENCE
    && p.repository_visibility === 'private' && p.repository_id === c.repositoryId
    && p.actor_id === c.ownerActorId && p.workflow_ref === c.workflowRef
    && p.ref === 'refs/heads/main' && p.event_name === 'workflow_dispatch' && p.run_attempt === '1' && num(p.run_id);
}

const textOk = s => typeof s === 'string' && s.length >= 1 && s.length <= MAX_TEXT && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(s);

/** Returns {ok:true, job} or {ok:false, reason}. Reasons are short codes, never echo user content. */
export function validateJob(job) {
  if (!job || typeof job !== 'object' || Array.isArray(job)) return { ok: false, reason: 'not_object' };
  const keys = Object.keys(job);
  if (keys.some(k => !REQUIRED.includes(k) && !OPTIONAL.includes(k))) return { ok: false, reason: 'unknown_key' };
  if (REQUIRED.some(k => !(k in job))) return { ok: false, reason: 'missing_key' };
  if (typeof job.id !== 'string' || !/^[a-z0-9][a-z0-9-]{2,63}$/.test(job.id)) return { ok: false, reason: 'id' };
  if ('purpose' in job && !(typeof job.purpose === 'string' && job.purpose.length <= 200)) return { ok: false, reason: 'purpose' };
  if (!MODELS.includes(job.model)) return { ok: false, reason: 'model' };
  if (!Number.isInteger(job.width) || !Number.isInteger(job.height) || !SIZES.includes(`${job.width}x${job.height}`)) return { ok: false, reason: 'size' };
  if (!Number.isInteger(job.steps) || job.steps < 1 || job.steps > MAX_STEPS) return { ok: false, reason: 'steps' };
  if (typeof job.scale !== 'number' || !Number.isFinite(job.scale) || job.scale < 0 || job.scale > 10) return { ok: false, reason: 'scale' };
  if (!SAMPLERS.includes(job.sampler)) return { ok: false, reason: 'sampler' };
  if (!NOISE_SCHEDULES.includes(job.noise_schedule)) return { ok: false, reason: 'noise_schedule' };
  if (job.seed !== null && !(Number.isInteger(job.seed) && job.seed >= 0 && job.seed <= 4_294_967_295)) return { ok: false, reason: 'seed' };
  if (!textOk(job.prompt) || !textOk(job.negative)) return { ok: false, reason: 'text' };
  return { ok: true, job };
}

const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];

/** Same wire shape as candidateWire in dex-xmas-one.mjs (SETTINGS + v4_prompt/v4_negative_prompt + qualityToggle:false + seed).
 *  n_samples is fixed to 1 by SETTINGS; no image/reference/mask fields exist. A null seed becomes a concrete random seed. */
export function buildWire(job, seed = job.seed ?? randomSeed()) {
  const { prompt, negative } = job;
  return { input: prompt, model: job.model, action: 'generate', parameters: { ...SETTINGS,
    steps: job.steps, width: job.width, height: job.height, scale: job.scale, sampler: job.sampler, noise_schedule: job.noise_schedule,
    seed, negative_prompt: negative,
    v4_prompt: { caption: { base_caption: prompt, char_captions: [] }, use_coords: false, use_order: true },
    v4_negative_prompt: { caption: { base_caption: negative, char_captions: [] }, legacy_uc: false } } };
}

async function boundedBytes(req, limit) {
  const declared = req.headers.get('content-length');
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > limit)) return null;
  if (!req.body || !/^application\/json(?:\s*;.*)?$/i.test(req.headers.get('content-type') ?? '')) return null;
  const reader = req.body.getReader(); const parts = []; let n = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      n += value.byteLength;
      if (n > limit) { await reader.cancel(); return null; }
      parts.push(value);
    }
  } catch { return null; } finally { reader.releaseLock(); }
  const out = new Uint8Array(n); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.byteLength; }
  return out;
}

// Fixed category fields only (same set generationClient's GenerationFailure carries); never raw errors, headers, prompts or payload.
const STAGES = ['upstream_fetch', 'upstream_status', 'upstream_empty', 'upstream_size', 'upstream_body', 'upstream_payload_type', 'worker_internal'];
function failureFields(e) {
  const stage = STAGES.includes(e?.stage) ? e.stage : 'worker_internal';
  return { stage, upstreamStatus: Number.isInteger(e?.status) ? e.status : null, contentTypeFamily: typeof e?.type === 'string' ? e.type : 'none',
    magicFamily: typeof e?.magic === 'string' ? e.magic : 'none', bytesObserved: Number.isInteger(e?.bytesObserved) ? e.bytesObserved : null };
}
const unconfirmed = e => { const f = failureFields(e); console.warn(JSON.stringify(f)); return json(502, { ok: false, code: 'generation_unconfirmed_do_not_retry', ...f }); };

/**
 * verifySigned(req, audience) -> claims object (must throw on any verification failure)
 * getSubscription() -> {active,tier,expiresAt,isGracePeriod} (subscriptionClient); attemptProvider(wire) -> {bytes,contentType,status,type,magic} (generationClient)
 * ledger: {reserve(jobId, sha, runId, now) -> boolean, finish(jobId, state)}
 */
export function createOne({ config, verifySigned, getSubscription, attemptProvider, ledger, clock = Date.now }) {
  return async req => {
    const url = new URL(req.url);
    const preflight = url.pathname === ELIGIBILITY_PATH;
    if (!preflight && url.pathname !== ONE_PATH) return bad(404, 'not_found');
    if (req.method !== (preflight ? 'GET' : 'POST')) return bad(405, 'method');
    if (url.search || req.headers.has('origin') || req.headers.has('sec-fetch-site')) return bad(403, 'browser_or_query');
    if (!configured(config)) return bad(503, 'not_configured');
    let claims;
    try { claims = await verifySigned(req, AUDIENCE); } catch { return bad(401, 'auth'); }
    if (!allowed(config, claims)) return bad(403, 'workflow_not_allowed');
    if (preflight) {
      let active = false;
      try { active = activeSubscription(await getSubscription(), clock()); } catch { /* unverified => false */ }
      return json(200, { ok: true, mode: 'read_only', ledgerReady: !!ledger, transportReady: !!attemptProvider,
        activeSubscription: active, strictZeroDebitReady: false });
    }
    const raw = await boundedBytes(req, MAX_JOB_BYTES);
    if (!raw) return bad(400, 'invalid_job');
    const sha = await hex(raw);
    if (req.headers.get('x-payload-sha256') !== sha) return bad(400, 'payload_sha_mismatch');
    let parsed;
    try { parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw)); } catch { return bad(400, 'invalid_job'); }
    const v = validateJob(parsed);
    if (!v.ok) return json(400, { ok: false, code: 'invalid_job', reason: v.reason });
    const job = v.job;
    if (!ledger || !attemptProvider) return bad(503, 'not_ready');
    // Subscription must be verified active BEFORE the slot is claimed or any generate call is made.
    let active = false;
    try { active = activeSubscription(await getSubscription(), clock()); } catch { /* unverified => false */ }
    if (!active) return bad(412, 'active_subscription_unverified');
    // The slot is claimed BEFORE any upstream call and is never released: timeout, restart or repeat dispatch cannot cause a second attempt.
    let claimed;
    try { claimed = await ledger.reserve(job.id, sha, claims.run_id, clock()); } catch { return bad(503, 'ledger_unavailable_do_not_retry'); }
    if (!claimed) return bad(409, 'already_claimed_do_not_retry');
    let result;
    try {
      result = await attemptProvider(buildWire(job));
      if (result?.magic !== 'png' && result?.magic !== 'zip') { const e = new Error('type'); e.stage = 'upstream_payload_type'; Object.assign(e, { status: result?.status, type: result?.type, magic: result?.magic, bytesObserved: result?.bytes?.byteLength }); throw e; }
    } catch (e) {
      try { await ledger.finish(job.id, 'unconfirmed'); } catch { /* slot stays 'claimed': still consumed */ }
      return unconfirmed(e);
    }
    // A valid, possibly paid image is never dropped. If the ledger cannot be finalized the row stays 'claimed' (still consumed) and the image is returned.
    let finalized = true;
    try { await ledger.finish(job.id, 'complete'); } catch { finalized = false; console.warn(JSON.stringify({ stage: 'ledger_finalize', ledgerState: 'claimed' })); }
    const headers = { 'Content-Type': result.contentType, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Payload-Sha256': sha };
    if (!finalized) headers['X-Ledger-State'] = 'claimed';
    return new Response(result.bytes, { status: 201, headers });
  };
}

// Env: DEX_NAI_ONE_REPOSITORY_ID, DEX_NAI_ONE_OWNER_ACTOR_ID, DEX_NAI_ONE_WORKFLOW_REF (plain vars), D1 binding DEX_NAI_ONE_LEDGER, secret NOVELAI_TOKEN (existing).
export function routeDexNovelaiOne(request, env, verifySigned, fetcher = fetch) {
  const hasToken = typeof env.NOVELAI_TOKEN === 'string' && !!env.NOVELAI_TOKEN;
  return createOne({
    config: { repositoryId: env.DEX_NAI_ONE_REPOSITORY_ID, ownerActorId: env.DEX_NAI_ONE_OWNER_ACTOR_ID, workflowRef: env.DEX_NAI_ONE_WORKFLOW_REF },
    verifySigned,
    getSubscription: subscriptionClient(env.NOVELAI_TOKEN, fetcher),
    attemptProvider: hasToken ? generationClient(env.NOVELAI_TOKEN, fetcher) : undefined,
    ledger: env.DEX_NAI_ONE_LEDGER ? d1Ledger(env.DEX_NAI_ONE_LEDGER) : undefined,
  })(request);
}

export function d1Ledger(db) {
  return {
    async reserve(jobId, sha, runId, now) {
      const r = await db.prepare("INSERT INTO creator_nai_one_job (job_id,payload_sha256,run_id,claimed_ms,state) VALUES(?,?,?,?,'claimed') ON CONFLICT DO NOTHING")
        .bind(jobId, sha, runId, now).run();
      return r?.success === true && r?.meta?.changes === 1;
    },
    async finish(jobId, state) {
      if (state !== 'complete' && state !== 'unconfirmed') throw Error('bad_state');
      const r = await db.prepare("UPDATE creator_nai_one_job SET state=? WHERE job_id=? AND state='claimed'").bind(state, jobId).run();
      if (r?.success !== true || r?.meta?.changes !== 1) throw Error('ledger_update_failed');
    },
  };
}
