/* DRAFT Worker module for the persistent single-image path (design/persistent-one-image.md).
 * NOT deployed. Contains NO NovelAI call code and no credentials: the upstream transport is injected and the
 * default throws. Environment variable NAMES only (see routeDexOne). */
export const AUDIENCE = 'urn:parallax:creator-novelai:one';
export const ELIGIBILITY_PATH = '/_dex/novelai/one/eligibility';
export const ONE_PATH = '/_dex/novelai/one';
export const MAX_JOB_BYTES = 8192;
export const MAX_REPLY_BYTES = 11_193_004;

// Zero-Anlas conditions enforced server side (design section 3). Edit only through a reviewed change.
export const MODELS = Object.freeze(['nai-diffusion-4-5-full', 'nai-diffusion-4-5-curated', 'nai-diffusion-4-full',
  'nai-diffusion-4-curated-preview', 'nai-diffusion-3', 'nai-diffusion-furry-3']);
export const SIZES = Object.freeze(['832x1216', '1216x832', '1024x1024']);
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

export const configured = c => !!c && num(c.repositoryId) && num(c.ownerActorId) &&
  /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/\.github\/workflows\/novelai-one\.yml@refs\/heads\/main$/.test(c.workflowRef ?? '');

// No workflow SHA pin on purpose: main branch protection replaces it (design section 2).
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

/** Data only (no network): the provider request body a real transport would send. n_samples is fixed to 1; no image fields exist. */
export function buildWire(job) {
  const caption = base_caption => ({ caption: { base_caption, char_captions: [] }, use_coords: false, use_order: true });
  const parameters = {
    n_samples: 1, steps: job.steps, width: job.width, height: job.height, scale: job.scale,
    sampler: job.sampler, noise_schedule: job.noise_schedule, image_format: 'png', qualityToggle: false,
    negative_prompt: job.negative, v4_prompt: caption(job.prompt), v4_negative_prompt: caption(job.negative),
  };
  if (job.seed !== null) parameters.seed = job.seed;
  return { input: job.prompt, model: job.model, action: 'generate', parameters };
}

async function boundedBytes(req, limit) {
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

export const noTransport = async () => { throw Error('no_production_transport'); };
const unconfirmed = (stage, extra = {}) => json(502, { ok: false, code: 'generation_unconfirmed_do_not_retry', stage, ...extra });

/**
 * verifySigned(req, audience, allowedFn) -> claims object | Response   (same shape as dexVerifySigned in the junhee patch)
 * transport({job, wire, jobId}) -> Uint8Array reply bytes; must throw on any failure. Default: none.
 * ledger: {reserve(jobId, sha, runId, now) -> boolean, finish(jobId, state)}
 */
export function createOne({ config, verifySigned, ledger, transport = noTransport, clock = Date.now }) {
  return async req => {
    const url = new URL(req.url);
    const preflight = url.pathname === ELIGIBILITY_PATH;
    if (!preflight && url.pathname !== ONE_PATH) return bad(404, 'not_found');
    if (req.method !== (preflight ? 'GET' : 'POST')) return bad(405, 'method');
    if (url.search || req.headers.has('origin') || req.headers.has('sec-fetch-site')) return bad(403, 'browser_or_query');
    if (!configured(config)) return bad(503, 'not_configured');
    let claims;
    try { claims = await verifySigned(req, AUDIENCE, p => allowed(config, p)); } catch { return bad(401, 'auth'); }
    if (claims instanceof Response) return claims;
    if (!allowed(config, claims)) return bad(403, 'workflow_not_allowed'); // defence in depth if the verifier ignored the predicate
    if (preflight) {
      return json(200, { ok: true, mode: 'read_only', ledgerReady: !!ledger, transportReady: transport !== noTransport,
        strictZeroDebitReady: false, code: 'provider_guard_unverified' });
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
    if (!ledger) return bad(503, 'ledger_unavailable');
    // The slot is claimed BEFORE any upstream call and is never released: timeout, restart or repeat dispatch cannot cause a second attempt.
    let claimed;
    try { claimed = await ledger.reserve(job.id, sha, claims.run_id, clock()); } catch { return bad(503, 'ledger_unavailable'); }
    if (!claimed) return bad(409, 'already_claimed');
    let reply;
    try {
      reply = await transport({ job, wire: buildWire(job), jobId: job.id });
    } catch {
      try { await ledger.finish(job.id, 'unconfirmed'); } catch { /* slot stays 'claimed': still consumed */ }
      return unconfirmed('upstream_fetch');
    }
    if (!(reply instanceof Uint8Array) || reply.length === 0) {
      try { await ledger.finish(job.id, 'unconfirmed'); } catch {}
      return unconfirmed('upstream_empty');
    }
    if (reply.length > MAX_REPLY_BYTES) {
      try { await ledger.finish(job.id, 'unconfirmed'); } catch {}
      return unconfirmed('upstream_size', { bytesObserved: reply.length });
    }
    try { await ledger.finish(job.id, 'complete'); } catch { return unconfirmed('ledger_finalize'); }
    return new Response(reply, { status: 201, headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff', 'X-Payload-Sha256': sha } });
  };
}

// Env var NAMES the owner must add at deploy time (values are not in this repository):
//   DEX_NAI_REPOSITORY_ID, DEX_NAI_OWNER_ACTOR_ID, DEX_NAI_ONE_WORKFLOW_REF, plus a D1 binding named DEX_NAI_LEDGER.
export function routeDexOne(request, env, verifySigned, transport) {
  return createOne({
    config: { repositoryId: env.DEX_NAI_REPOSITORY_ID, ownerActorId: env.DEX_NAI_OWNER_ACTOR_ID, workflowRef: env.DEX_NAI_ONE_WORKFLOW_REF },
    verifySigned, ledger: env.DEX_NAI_LEDGER ? d1Ledger(env.DEX_NAI_LEDGER) : undefined, transport,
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
