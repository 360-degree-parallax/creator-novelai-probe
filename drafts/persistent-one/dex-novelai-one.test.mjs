import test from 'node:test';
import assert from 'node:assert/strict';
import { createOne, validateJob, buildWire, d1Ledger, noTransport, AUDIENCE, ONE_PATH, ELIGIBILITY_PATH, MAX_STEPS } from './dex-novelai-one.mjs';

const config = { repositoryId: '1234', ownerActorId: '4321', workflowRef: 'example/probe/.github/workflows/novelai-one.yml@refs/heads/main' };
const claims = { iss: 'https://token.actions.githubusercontent.com', aud: AUDIENCE, repository_id: '1234', repository_visibility: 'private',
  actor_id: '4321', workflow_ref: config.workflowRef, workflow_sha: 'f'.repeat(40), ref: 'refs/heads/main', event_name: 'workflow_dispatch', run_attempt: '1', run_id: '77' };
const goodJob = () => ({ id: 'example-job-01', purpose: 'unit test', model: 'nai-diffusion-4-5-full', width: 832, height: 1216, steps: 28,
  scale: 5, sampler: 'k_euler_ancestral', noise_schedule: 'karras', seed: null, prompt: 'placeholder prompt', negative: 'placeholder negative' });
const fakeReply = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');

async function post(job, { headers = {}, rawBody } = {}) {
  const body = rawBody ?? JSON.stringify(job);
  return new Request('https://w.example' + ONE_PATH, { method: 'POST', body,
    headers: { 'content-type': 'application/json', 'x-payload-sha256': await sha(body), ...headers } });
}
function fixture(over = {}) {
  const rows = new Map(); const counts = { transport: 0, reserve: 0 };
  const ledger = {
    reserve: async (id, s, run) => { if (rows.has(id)) return false; counts.reserve++; rows.set(id, { s, run, state: 'claimed' }); return true; },
    finish: async (id, state) => { rows.get(id).state = state; },
  };
  const handler = createOne({ config, verifySigned: async () => claims, ledger, clock: () => 1,
    transport: async () => { counts.transport++; return fakeReply; }, ...over });
  return { handler, rows, counts };
}

test('auth: bad token, wrong claims, browser headers and query are rejected before any ledger or transport use', async () => {
  const f = fixture({ verifySigned: async () => { throw Error('x'); } });
  assert.equal((await f.handler(await post(goodJob()))).status, 401);
  const resp = fixture({ verifySigned: async () => new Response('no', { status: 401 }) });
  assert.equal((await resp.handler(await post(goodJob()))).status, 401);
  for (const patch of [{ actor_id: '9' }, { repository_id: '9' }, { repository_visibility: 'public' }, { run_attempt: '2' },
    { event_name: 'push' }, { ref: 'refs/heads/x' }, { aud: 'other' }, { workflow_ref: config.workflowRef.replace('one.yml', 'junhee.yml') },
    { workflow_ref: config.workflowRef.replace('refs/heads/main', 'refs/heads/dev') }, { run_id: 'abc' }]) {
    const g = fixture({ verifySigned: async () => ({ ...claims, ...patch }) });
    assert.equal((await g.handler(await post(goodJob()))).status, 403, JSON.stringify(patch));
    assert.equal(g.counts.reserve + g.counts.transport, 0);
  }
  const g = fixture();
  assert.equal((await g.handler(await post(goodJob(), { headers: { origin: 'https://evil.example' } }))).status, 403);
  assert.equal((await g.handler(new Request('https://w.example' + ONE_PATH + '?x=1', { method: 'POST' }))).status, 403);
  assert.equal((await g.handler(new Request('https://w.example/other'))).status, 404);
  assert.equal((await g.handler(new Request('https://w.example' + ONE_PATH))).status, 405);
  assert.equal(g.counts.reserve, 0);
});

test('workflow SHA is not pinned: a different workflow_sha is accepted', async () => {
  const f = fixture({ verifySigned: async () => ({ ...claims, workflow_sha: 'a'.repeat(40) }) });
  assert.equal((await f.handler(await post(goodJob()))).status, 201);
});

test('the verifier receives the fixed audience and a predicate matching the pins', async () => {
  let seen;
  const f = fixture({ verifySigned: async (req, aud, pred) => { seen = { aud, ok: pred(claims), bad: pred({ ...claims, actor_id: '1' }) }; return claims; } });
  await f.handler(await post(goodJob()));
  assert.deepEqual(seen, { aud: 'urn:parallax:creator-novelai:one', ok: true, bad: false });
});

test('unconfigured worker returns 503 without touching anything', async () => {
  const f = fixture({ config: { ...config, ownerActorId: undefined } });
  assert.equal((await f.handler(await post(goodJob()))).status, 503);
});

test('schema: every violation is a 400 with no ledger slot consumed', async () => {
  const cases = {
    unknown_key: j => ({ ...j, image: 'AAAA' }),
    unknown_ref: j => ({ ...j, reference_image: 'x' }),
    n_samples: j => ({ ...j, n_samples: 4 }),
    strength: j => ({ ...j, strength: 0.5 }),
    missing_key: j => { const { negative, ...r } = j; return r; },
    id: j => ({ ...j, id: 'Bad_ID' }),
    model: j => ({ ...j, model: 'nai-diffusion-4-5-future' }),
    size: j => ({ ...j, width: 1024, height: 1536 }),
    size_str: j => ({ ...j, width: '832' }),
    steps: j => ({ ...j, steps: MAX_STEPS + 1 }),
    steps0: j => ({ ...j, steps: 0 }),
    scale: j => ({ ...j, scale: 'high' }),
    sampler: j => ({ ...j, sampler: 'ddim_v3' }),
    noise: j => ({ ...j, noise_schedule: 'weird' }),
    seed: j => ({ ...j, seed: -1 }),
    text_long: j => ({ ...j, prompt: 'x'.repeat(2001) }),
    text_empty: j => ({ ...j, negative: '' }),
    text_type: j => ({ ...j, prompt: ['a'] }),
  };
  for (const [name, mut] of Object.entries(cases)) {
    const f = fixture();
    const r = await f.handler(await post(mut(goodJob())));
    assert.equal(r.status, 400, name);
    assert.equal(f.counts.reserve, 0, name);
    assert.equal(f.counts.transport, 0, name);
  }
  assert.equal(validateJob([]).ok, false);
  assert.equal(validateJob({ ...goodJob(), prompt: 'x'.repeat(2000), negative: 'y'.repeat(2000), seed: 123 }).ok, true);
  const f = fixture();
  assert.equal((await f.handler(await post(null, { rawBody: '{not json' }))).status, 400);
  assert.equal((await f.handler(await post(null, { rawBody: JSON.stringify({ ...goodJob(), prompt: 'x'.repeat(9000) }) }))).status, 400);
  assert.equal((await f.handler(await post(goodJob(), { headers: { 'x-payload-sha256': '0'.repeat(64) } }))).status, 400);
  assert.equal(f.counts.reserve, 0);
});

test('happy path: one transport call, wire is derived from the validated job, ledger records sha and run', async () => {
  let spec;
  const f = fixture({ transport: async s => { spec = s; return fakeReply; } });
  const body = JSON.stringify(goodJob());
  const r = await f.handler(await post(null, { rawBody: body }));
  assert.equal(r.status, 201);
  assert.deepEqual(new Uint8Array(await r.arrayBuffer()), fakeReply);
  assert.equal(r.headers.get('x-payload-sha256'), await sha(body));
  assert.equal(spec.wire.parameters.n_samples, 1);
  assert.equal(spec.wire.parameters.width, 832);
  assert.ok(!('seed' in spec.wire.parameters) && !('image' in spec.wire.parameters) && !('reference_image' in spec.wire.parameters));
  assert.equal(spec.wire.input, 'placeholder prompt');
  assert.deepEqual(f.rows.get('example-job-01'), { s: await sha(body), run: '77', state: 'complete' });
});

test('duplicate job id is 409 and makes no second upstream call', async () => {
  const f = fixture();
  assert.equal((await f.handler(await post(goodJob()))).status, 201);
  const second = await f.handler(await post(goodJob()));
  assert.equal(second.status, 409);
  assert.equal(f.counts.transport, 1);
  const noLedger = fixture({ ledger: undefined });
  assert.equal((await noLedger.handler(await post(goodJob()))).status, 503);
});

test('ambiguous upstream (throw, empty, non-bytes, oversize) => sanitized 502 and the slot stays consumed', async () => {
  for (const [name, transport, stage] of [
    ['throw', async () => { throw Error('timeout secret-detail'); }, 'upstream_fetch'],
    ['empty', async () => new Uint8Array(0), 'upstream_empty'],
    ['not bytes', async () => 'text', 'upstream_empty'],
  ]) {
    const f = fixture({ transport });
    const r = await f.handler(await post(goodJob()));
    assert.equal(r.status, 502, name);
    const body = await r.json();
    assert.equal(body.code, 'generation_unconfirmed_do_not_retry');
    assert.equal(body.stage, stage);
    assert.ok(!JSON.stringify(body).includes('secret'));
    assert.equal(f.rows.get('example-job-01').state, 'unconfirmed');
    assert.equal((await f.handler(await post(goodJob()))).status, 409);
  }
  const big = fixture({ transport: async () => new Uint8Array(11_193_005) });
  const r = await big.handler(await post(goodJob()));
  assert.equal(r.status, 502);
  assert.equal((await r.json()).stage, 'upstream_size');
});

test('default transport has none: request is 502 and consumes the slot (production wiring must inject a transport)', async () => {
  const f = fixture({ transport: noTransport });
  assert.equal((await f.handler(await post(goodJob()))).status, 502);
  assert.equal(f.rows.get('example-job-01').state, 'unconfirmed');
  const e = await f.handler(new Request('https://w.example' + ELIGIBILITY_PATH));
  assert.deepEqual(await e.json(), { ok: true, mode: 'read_only', ledgerReady: true, transportReady: false, strictZeroDebitReady: false, code: 'provider_guard_unverified' });
});

test('ledger failures never reach upstream; finish failure on a good reply is reported as unconfirmed', async () => {
  const f = fixture({ ledger: { reserve: async () => { throw Error('d1'); }, finish: async () => {} } });
  assert.equal((await f.handler(await post(goodJob()))).status, 503);
  assert.equal(f.counts.transport, 0);
  const g = fixture({ ledger: { reserve: async () => true, finish: async () => { throw Error('d1'); } } });
  const r = await g.handler(await post(goodJob()));
  assert.equal(r.status, 502);
  assert.equal((await r.json()).stage, 'ledger_finalize');
});

test('eligibility is read-only: no ledger write, no transport call', async () => {
  const f = fixture();
  const r = await f.handler(new Request('https://w.example' + ELIGIBILITY_PATH));
  assert.equal(r.status, 200);
  assert.equal(f.counts.reserve + f.counts.transport, 0);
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
  assert.equal(buildWire(goodJob()).parameters.n_samples, 1);
});
