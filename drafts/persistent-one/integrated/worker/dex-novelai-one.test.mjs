import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.js';
import { createOne, validateJob, buildWire, d1Ledger, routeDexNovelaiOne, AUDIENCE, ONE_PATH, ELIGIBILITY_PATH, MAX_STEPS, WORKFLOW_REF } from './dex-novelai-one.mjs';
import { candidateWire, PORTRAIT_IDS, generationClient, SETTINGS, GENERATE_URL, SUBSCRIPTION_URL, routeDexXmas, XMAS_ONE_PATH, XMAS_ELIGIBILITY_PATH } from './dex-xmas-one.mjs';
import { routeDexJunhee, ONE_PATH as JUNHEE_ONE_PATH, ELIGIBILITY_PATH as JUNHEE_ELIGIBILITY_PATH } from './dex-junhee-one.mjs';

const config = { repositoryId: '1234', ownerActorId: '4321', workflowRef: WORKFLOW_REF };
const claims = { iss: 'https://token.actions.githubusercontent.com', aud: AUDIENCE, repository_id: '1234', repository_visibility: 'private',
  actor_id: '4321', workflow_ref: WORKFLOW_REF, workflow_sha: 'f'.repeat(40), ref: 'refs/heads/main', event_name: 'workflow_dispatch', run_attempt: '1', run_id: '77' };
const goodJob = () => ({ id: 'example-job-01', purpose: 'unit test', model: 'nai-diffusion-4-5-full', width: 832, height: 1216, steps: 28,
  scale: 5, sampler: 'k_euler_ancestral', noise_schedule: 'karras', seed: null, prompt: 'placeholder prompt', negative: 'placeholder negative' });
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
const okProvider = { bytes: PNG, contentType: 'image/png', status: 200, type: 'zip', magic: 'png' };
const ZIP = new Uint8Array([80, 75, 3, 4, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
const activeSub = () => ({ active: true, isGracePeriod: false, tier: 3, expiresAt: Date.now() + 30 * 86400_000 });
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');

async function post(job, { headers = {}, rawBody } = {}) {
  const body = rawBody ?? JSON.stringify(job);
  return new Request('https://w.example' + ONE_PATH, { method: 'POST', body,
    headers: { 'content-type': 'application/json', 'x-payload-sha256': await sha(body), ...headers } });
}
function fixture(over = {}) {
  const rows = new Map(); const counts = { provider: 0, reserve: 0, sub: 0 }; const wires = [];
  const ledger = {
    reserve: async (id, s, run) => { if (rows.has(id)) return false; counts.reserve++; rows.set(id, { s, run, state: 'claimed' }); return true; },
    finish: async (id, state) => { rows.get(id).state = state; },
  };
  const handler = createOne({ config, verifySigned: async () => claims, ledger, clock: () => Date.now(),
    getSubscription: async () => { counts.sub++; return activeSub(); },
    attemptProvider: async w => { counts.provider++; wires.push(w); return okProvider; }, ...over });
  return { handler, rows, counts, wires };
}

test('auth: bad token, wrong claims, browser headers and query are rejected before any ledger or provider use', async () => {
  const f = fixture({ verifySigned: async () => { throw Error('x'); } });
  assert.equal((await f.handler(await post(goodJob()))).status, 401);
  for (const patch of [{ actor_id: '9' }, { repository_id: '9' }, { repository_visibility: 'public' }, { run_attempt: '2' },
    { event_name: 'push' }, { ref: 'refs/heads/x' }, { aud: 'other' }, { workflow_ref: WORKFLOW_REF.replace('one.yml', 'junhee.yml') },
    { workflow_ref: WORKFLOW_REF.replace('refs/heads/main', 'refs/heads/dev') }, { run_id: 'abc' }]) {
    const g = fixture({ verifySigned: async () => ({ ...claims, ...patch }) });
    assert.equal((await g.handler(await post(goodJob()))).status, 403, JSON.stringify(patch));
    assert.equal(g.counts.reserve + g.counts.provider + g.counts.sub, 0);
  }
  const g = fixture();
  assert.equal((await g.handler(await post(goodJob(), { headers: { origin: 'https://evil.example' } }))).status, 403);
  assert.equal((await g.handler(new Request('https://w.example' + ONE_PATH + '?x=1', { method: 'POST' }))).status, 403);
  assert.equal((await g.handler(new Request('https://w.example/other'))).status, 404);
  assert.equal((await g.handler(new Request('https://w.example' + ONE_PATH))).status, 405);
  assert.equal(g.counts.reserve, 0);
});

test('workflow SHA is not pinned, no time window: any workflow_sha is accepted', async () => {
  const f = fixture({ verifySigned: async () => ({ ...claims, workflow_sha: 'a'.repeat(40) }) });
  assert.equal((await f.handler(await post(goodJob()))).status, 201);
});

test('the verifier receives the fixed audience', async () => {
  let seen;
  const f = fixture({ verifySigned: async (req, aud) => { seen = aud; return claims; } });
  await f.handler(await post(goodJob()));
  assert.equal(seen, 'urn:parallax:creator-novelai:one');
});

test('unconfigured (missing var or wrong workflow ref) returns 503 without touching anything', async () => {
  for (const c of [{ ...config, ownerActorId: undefined }, { ...config, workflowRef: WORKFLOW_REF.replace('probe', 'other') }]) {
    const f = fixture({ config: c });
    assert.equal((await f.handler(await post(goodJob()))).status, 503);
    assert.equal(f.counts.sub + f.counts.provider, 0);
  }
});

test('schema: every violation is a 400 with no ledger slot, subscription call or provider call', async () => {
  const cases = {
    unknown_key: j => ({ ...j, image: 'AAAA' }), unknown_ref: j => ({ ...j, reference_image: 'x' }), n_samples: j => ({ ...j, n_samples: 4 }),
    strength: j => ({ ...j, strength: 0.5 }), missing_key: j => { const { negative, ...r } = j; return r; }, id: j => ({ ...j, id: 'Bad_ID' }),
    model_other: j => ({ ...j, model: 'nai-diffusion-4-5-curated' }), model_v3: j => ({ ...j, model: 'nai-diffusion-3' }),
    size: j => ({ ...j, width: 1024, height: 1536 }), size_flip: j => ({ ...j, width: 1408, height: 640 }), size_str: j => ({ ...j, width: '832' }),
    steps: j => ({ ...j, steps: MAX_STEPS + 1 }), steps0: j => ({ ...j, steps: 0 }),
    scale_hi: j => ({ ...j, scale: 10.5 }), scale_neg: j => ({ ...j, scale: -1 }), scale: j => ({ ...j, scale: 'high' }),
    sampler: j => ({ ...j, sampler: 'ddim_v3' }), noise: j => ({ ...j, noise_schedule: 'weird' }), seed: j => ({ ...j, seed: -1 }),
    text_long: j => ({ ...j, prompt: 'x'.repeat(2001) }), text_empty: j => ({ ...j, negative: '' }), text_type: j => ({ ...j, prompt: ['a'] }),
  };
  for (const [name, mut] of Object.entries(cases)) {
    const f = fixture();
    const r = await f.handler(await post(mut(goodJob())));
    assert.equal(r.status, 400, name);
    assert.equal(f.counts.reserve + f.counts.provider + f.counts.sub, 0, name);
  }
  for (const [w, h] of [[832, 1216], [1216, 832], [1024, 1024], [640, 1408]]) assert.equal(validateJob({ ...goodJob(), width: w, height: h, scale: 0 }).ok, true);
  assert.equal(validateJob({ ...goodJob(), scale: 10 }).ok, true);
  assert.equal(validateJob([]).ok, false);
  const f = fixture();
  assert.equal((await f.handler(await post(null, { rawBody: '{not json' }))).status, 400);
  assert.equal((await f.handler(await post(null, { rawBody: JSON.stringify({ ...goodJob(), prompt: 'x'.repeat(9000) }) }))).status, 400);
  assert.equal((await f.handler(await post(goodJob(), { headers: { 'x-payload-sha256': '0'.repeat(64) } }))).status, 400);
  assert.equal(f.counts.reserve + f.counts.provider, 0);
});

test('happy path: subscription checked, one provider call, ledger records sha and run, image returned with sha header', async () => {
  const f = fixture();
  const body = JSON.stringify(goodJob());
  const r = await f.handler(await post(null, { rawBody: body }));
  assert.equal(r.status, 201);
  assert.equal(r.headers.get('content-type'), 'image/png');
  assert.deepEqual(new Uint8Array(await r.arrayBuffer()), PNG);
  assert.equal(r.headers.get('x-payload-sha256'), await sha(body));
  assert.equal(r.headers.get('x-ledger-state'), null);
  assert.deepEqual([f.counts.sub, f.counts.reserve, f.counts.provider], [1, 1, 1]);
  assert.deepEqual(f.rows.get('example-job-01'), { s: await sha(body), run: '77', state: 'complete' });
  const p = f.wires[0].parameters;
  assert.equal(p.n_samples, 1);
  assert.equal(p.qualityToggle, false);
  assert.ok(Number.isInteger(p.seed) && p.seed >= 0 && p.seed <= 4294967295, 'null seed becomes a concrete seed');
  assert.ok(!('image' in p) && !('reference_image' in p) && !('mask' in p));
});

test('wire format equals the baseline candidateWire shape for the same inputs', () => {
  const manifest = Object.fromEntries(PORTRAIT_IDS.map(id => [id, { prompt: 'p'.repeat(40), negative: 'n'.repeat(20) }]));
  const seed = 429155418; // baseline seed for kwon-jaeha
  const mine = buildWire({ ...goodJob(), prompt: 'p'.repeat(40), negative: 'n'.repeat(20), seed });
  assert.deepEqual(mine, candidateWire('kwon-jaeha', manifest));
  assert.deepEqual(Object.keys(mine.parameters).sort(), Object.keys(candidateWire('kwon-jaeha', manifest).parameters).sort());
  assert.equal(mine.parameters.v4_prompt.caption.base_caption, 'p'.repeat(40));
  assert.equal(mine.parameters.v4_negative_prompt.legacy_uc, false);
  for (const k of ['params_version', 'cfg_rescale', 'prefer_brownian']) assert.equal(mine.parameters[k], SETTINGS[k]);
});

test('subscription inactive or unverifiable => 412, no ledger claim and NO generate POST', async () => {
  for (const sub of [async () => ({ ...activeSub(), active: false }), async () => ({ ...activeSub(), isGracePeriod: true }),
    async () => ({ ...activeSub(), tier: 0 }), async () => ({ ...activeSub(), expiresAt: Date.now() + 1000 }), async () => { throw Error('net'); }]) {
    const f = fixture({ getSubscription: sub });
    const r = await f.handler(await post(goodJob()));
    assert.equal(r.status, 412);
    assert.equal((await r.json()).code, 'active_subscription_unverified');
    assert.equal(f.counts.reserve + f.counts.provider, 0);
  }
});

test('duplicate job id is 409 and makes no second provider call; missing ledger or token is 503', async () => {
  const f = fixture();
  assert.equal((await f.handler(await post(goodJob()))).status, 201);
  assert.equal((await f.handler(await post(goodJob()))).status, 409);
  assert.equal(f.counts.provider, 1);
  assert.equal((await fixture({ ledger: undefined }).handler(await post(goodJob()))).status, 503);
  const noTok = fixture({ attemptProvider: undefined });
  assert.equal((await noTok.handler(await post(goodJob()))).status, 503);
  assert.equal(noTok.counts.reserve, 0);
});

test('ambiguous provider result => sanitized 502 and the slot stays consumed', async () => {
  const fail = (stage, extra = {}) => async () => { throw Object.assign(new Error('secret-detail'), { stage, status: 500, type: 'html', magic: 'markup', bytesObserved: 5, ...extra }); };
  for (const [name, attemptProvider, stage] of [
    ['stage', fail('upstream_status'), 'upstream_status'],
    ['plain throw', async () => { throw Error('timeout secret-detail'); }, 'worker_internal'],
    ['json 200', async () => ({ ...okProvider, magic: 'json', contentType: 'application/json' }), 'upstream_payload_type'],
  ]) {
    const f = fixture({ attemptProvider });
    const r = await f.handler(await post(goodJob()));
    assert.equal(r.status, 502, name);
    const body = await r.json();
    assert.equal(body.code, 'generation_unconfirmed_do_not_retry');
    assert.equal(body.stage, stage);
    assert.ok(!JSON.stringify(body).includes('secret'));
    assert.equal(f.rows.get('example-job-01').state, 'unconfirmed');
    assert.equal((await f.handler(await post(goodJob()))).status, 409);
  }
});

test('ledger: reserve failure never reaches the provider; finalize failure still RETURNS the image and leaves the row claimed', async () => {
  const f = fixture({ ledger: { reserve: async () => { throw Error('d1'); }, finish: async () => {} } });
  assert.equal((await f.handler(await post(goodJob()))).status, 503);
  assert.equal(f.counts.provider, 0);
  const rows = new Map(); let provider = 0;
  const g = fixture({ attemptProvider: async () => { provider++; return okProvider; },
    ledger: { reserve: async id => { rows.set(id, 'claimed'); return true; }, finish: async () => { throw Error('d1'); } } });
  const r = await g.handler(await post(goodJob()));
  assert.equal(r.status, 201);
  assert.equal(r.headers.get('x-ledger-state'), 'claimed');
  assert.deepEqual(new Uint8Array(await r.arrayBuffer()), PNG);
  assert.equal(rows.get('example-job-01'), 'claimed');
  assert.equal(provider, 1);
});

test('eligibility: read-only, sanitized booleans only, no ledger write and no generate call', async () => {
  const f = fixture();
  const r = await f.handler(new Request('https://w.example' + ELIGIBILITY_PATH));
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true, mode: 'read_only', ledgerReady: true, transportReady: true, activeSubscription: true, strictZeroDebitReady: false });
  assert.equal(f.counts.reserve + f.counts.provider, 0);
  const off = fixture({ getSubscription: async () => { throw Error('x'); }, ledger: undefined, attemptProvider: undefined });
  assert.deepEqual(await (await off.handler(new Request('https://w.example' + ELIGIBILITY_PATH))).json(),
    { ok: true, mode: 'read_only', ledgerReady: false, transportReady: false, activeSubscription: false, strictZeroDebitReady: false });
  const bad = fixture({ verifySigned: async () => ({ ...claims, actor_id: '1' }) });
  assert.equal((await bad.handler(new Request('https://w.example' + ELIGIBILITY_PATH))).status, 403);
});

test('d1Ledger: insert-or-nothing reserve and single-shot finish', async () => {
  const calls = [];
  const db = { prepare: sql => ({ bind: (...a) => ({ run: async () => { calls.push([sql, a]); return { success: true, meta: { changes: calls.length === 2 ? 0 : 1 } }; } }) }) };
  const l = d1Ledger(db);
  assert.equal(await l.reserve('job-aaa', 'h', '1', 5), true);
  assert.equal(await l.reserve('job-aaa', 'h', '1', 5), false);
  assert.match(calls[0][0], /ON CONFLICT DO NOTHING/);
  await assert.rejects(l.finish('job-aaa', 'claimed'), /bad_state/);
});

/* ---- real provider code (generationClient / subscriptionClient from dex-xmas-one.mjs) with a mock fetch, no network ---- */
function mockFetcher({ sub = activeSub(), gen = () => new Response(ZIP, { status: 200, headers: { 'content-type': 'application/zip' } }) } = {}) {
  const calls = [];
  const fetcher = async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url) === SUBSCRIPTION_URL) return Response.json(sub, { status: 200 });
    if (String(url) === GENERATE_URL) return gen();
    throw Error('unexpected url ' + url);
  };
  return { fetcher, calls };
}
const env = (over = {}) => ({ DEX_NAI_ONE_REPOSITORY_ID: '1234', DEX_NAI_ONE_OWNER_ACTOR_ID: '4321', DEX_NAI_ONE_WORKFLOW_REF: WORKFLOW_REF,
  NOVELAI_TOKEN: 'test-token-not-real', DEX_NAI_ONE_LEDGER: fakeD1().db, ...over });
function fakeD1() {
  const rows = new Map();
  const db = { prepare: sql => ({ bind: (...a) => ({ run: async () => {
    if (/^INSERT/.test(sql)) { if (rows.has(a[0])) return { success: true, meta: { changes: 0 } }; rows.set(a[0], { state: 'claimed', sha: a[1], run: a[2] }); return { success: true, meta: { changes: 1 } }; }
    const r = rows.get(a[1]); if (r?.state !== 'claimed') return { success: true, meta: { changes: 0 } }; r.state = a[0]; return { success: true, meta: { changes: 1 } };
  } }) }) };
  return { db, rows };
}

test('real clients with mock fetch: one subscription GET then exactly one generate POST with the baseline wire; token only in Authorization', async () => {
  const m = mockFetcher();
  const e = env();
  const r = await routeDexNovelaiOne(await post(goodJob()), e, async () => claims, m.fetcher);
  assert.equal(r.status, 201);
  assert.equal(r.headers.get('content-type'), 'application/zip');
  assert.deepEqual(m.calls.map(c => [c.init.method, c.url]), [['GET', SUBSCRIPTION_URL], ['POST', GENERATE_URL]]);
  const post1 = m.calls[1].init;
  assert.equal(post1.headers.Authorization, 'Bearer test-token-not-real');
  assert.equal(post1.redirect, 'manual');
  const wire = JSON.parse(post1.body);
  assert.deepEqual(Object.keys(wire).sort(), ['action', 'input', 'model', 'parameters']);
  assert.equal(wire.action, 'generate'); assert.equal(wire.model, 'nai-diffusion-4-5-full');
  assert.ok(!post1.body.includes('test-token-not-real'));
  assert.deepEqual(wire.parameters, buildWire(goodJob(), wire.parameters.seed).parameters);
});

test('real clients: inactive subscription => 412 and the generate URL is never fetched', async () => {
  const m = mockFetcher({ sub: { ...activeSub(), active: false } });
  const r = await routeDexNovelaiOne(await post(goodJob()), env(), async () => claims, m.fetcher);
  assert.equal(r.status, 412);
  assert.deepEqual(m.calls.map(c => c.url), [SUBSCRIPTION_URL]);
});

test('real clients: provider 500 / html body => 502 sanitized, one POST only, slot consumed', async () => {
  const d1 = fakeD1(); const e = env({ DEX_NAI_ONE_LEDGER: d1.db });
  for (const gen of [() => new Response('boom', { status: 500 }), () => new Response('<html>', { status: 200, headers: { 'content-type': 'text/html' } })]) {
    d1.rows.clear();
    const m = mockFetcher({ gen });
    const r = await routeDexNovelaiOne(await post(goodJob()), e, async () => claims, m.fetcher);
    assert.equal(r.status, 502);
    assert.equal(m.calls.filter(c => c.url === GENERATE_URL).length, 1);
    assert.equal(d1.rows.get('example-job-01').state, 'unconfirmed');
  }
});

test('real clients: missing NOVELAI_TOKEN => readiness reports transportReady false, POST is 503 with no fetch', async () => {
  const m = mockFetcher();
  const e = env({ NOVELAI_TOKEN: undefined });
  const el = await routeDexNovelaiOne(new Request('https://w.example' + ELIGIBILITY_PATH), e, async () => claims, m.fetcher);
  assert.equal((await el.json()).transportReady, false);
  assert.equal((await routeDexNovelaiOne(await post(goodJob()), e, async () => claims, m.fetcher)).status, 503);
  assert.equal(m.calls.filter(c => c.url === GENERATE_URL).length, 0);
});

/* ---- full worker.js dispatch: real dexVerifySigned with a locally generated RSA key and a mocked global fetch ---- */
const b64u = b => Buffer.from(b).toString('base64url');
async function signedJwt(payload) {
  const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const jwk = { ...(await crypto.subtle.exportKey('jwk', kp.publicKey)), kid: 'k1', use: 'sig', alg: 'RS256' };
  const head = b64u(JSON.stringify({ alg: 'RS256', kid: 'k1', typ: 'JWT' })), body = b64u(JSON.stringify(payload));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, new TextEncoder().encode(head + '.' + body));
  return { token: `${head}.${body}.${b64u(sig)}`, jwk };
}
async function withGlobalFetch(handler, fn) {
  const real = globalThis.fetch; const calls = [];
  globalThis.fetch = async (url, init) => { calls.push(String(url)); return handler(String(url), init); };
  try { return await fn(calls); } finally { globalThis.fetch = real; }
}

test('worker.js: /_dex/novelai/one is dispatched to the new handler end to end (real signature check, mock provider)', async () => {
  const now = Math.floor(Date.now() / 1000);
  const { token, jwk } = await signedJwt({ ...claims, iat: now, nbf: now, exp: now + 300 });
  const d1 = fakeD1();
  const e = env({ DEX_NAI_ONE_LEDGER: d1.db });
  await withGlobalFetch(async url => {
    if (url.endsWith('/.well-known/jwks')) return Response.json({ keys: [jwk] });
    if (url === SUBSCRIPTION_URL) return Response.json(activeSub());
    if (url === GENERATE_URL) return new Response(ZIP, { status: 200, headers: { 'content-type': 'application/zip' } });
    throw Error('unexpected ' + url);
  }, async calls => {
    const el = await worker.fetch(new Request('https://w.example' + ELIGIBILITY_PATH, { headers: { authorization: 'Bearer ' + token } }), e);
    assert.equal(el.status, 200);
    assert.equal((await el.json()).activeSubscription, true);
    const body = JSON.stringify(goodJob());
    const r = await worker.fetch(new Request('https://w.example' + ONE_PATH, { method: 'POST', body,
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json', 'x-payload-sha256': await sha(body) } }), e);
    assert.equal(r.status, 201);
    assert.deepEqual(new Uint8Array(await r.arrayBuffer()), ZIP);
    assert.equal(d1.rows.get('example-job-01').state, 'complete');
    assert.equal(calls.filter(c => c === GENERATE_URL).length, 1);
    // wrong audience token (e.g. xmas) is rejected by the new route
    const other = await signedJwt({ ...claims, aud: 'urn:parallax:creator-novelai:xmas-one', iat: now, nbf: now, exp: now + 300 });
    const rej = await worker.fetch(new Request('https://w.example' + ELIGIBILITY_PATH, { headers: { authorization: 'Bearer ' + other.token } }), e);
    assert.equal(rej.status, 401);
  });
});

test('worker.js: existing routes dispatch to their own handlers exactly as before (/verify, xmas, junhee, web proxy)', async () => {
  const e = { DEX_NAI_ONE_REPOSITORY_ID: '1234' };
  const same = async (path, direct, method = 'GET') => {
    const mk = () => new Request('https://parallax-api.66everlast99.workers.dev' + path, { method });
    const viaWorker = await worker.fetch(mk(), e);
    const viaDirect = await direct(mk(), e, async () => { throw Error('signature_unverified'); });
    assert.equal(viaWorker.status, viaDirect.status, path);
    assert.deepEqual(await viaWorker.json(), await viaDirect.json(), path);
    return viaWorker;
  };
  await same(XMAS_ELIGIBILITY_PATH, routeDexXmas);
  await same(XMAS_ONE_PATH, routeDexXmas, 'POST');
  await same(JUNHEE_ELIGIBILITY_PATH, routeDexJunhee);
  await same(JUNHEE_ONE_PATH, routeDexJunhee, 'POST');
  const verify = await worker.fetch(new Request('https://w.example/_dex/novelai/verify'), e);
  assert.equal(verify.status, 503);
  assert.equal((await verify.json()).error?.code ?? 'not_configured', 'not_configured');
  const web = await worker.fetch(new Request('https://w.example/session', { headers: { origin: 'https://evil.example' } }), e);
  assert.equal(web.status, 403);
  // old audiences/paths are not served by the new module and vice versa
  assert.notEqual(XMAS_ONE_PATH, ONE_PATH); assert.notEqual(JUNHEE_ONE_PATH, ONE_PATH);
});
