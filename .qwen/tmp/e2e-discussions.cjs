/* Live E2E: anchored-discussion realtime events + PRD→architecture pipeline. */
const { io } = require('/Users/poulamisaha/coding/friday/frontend/node_modules/socket.io-client');
const BASE = 'http://localhost:4000/api';
const stamp = Date.now().toString(36);

let failures = 0;
function check(name, cond, extra) {
  if (cond) console.log(`PASS  ${name}`);
  else {
    failures += 1;
    console.log(`FAIL  ${name}`, extra !== undefined ? JSON.stringify(extra)?.slice(0, 400) : '');
  }
}

function cookieToken(res) {
  const m = (res.headers.get('set-cookie') || '').match(/friday_token=([^;]+)/);
  return m ? m[1] : null;
}

async function api(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try {
    json = await res.json();
  } catch {}
  return { status: res.status, json };
}

function waitFor(socket, event, ms = 5000) {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(null), ms);
    socket.once(event, (data) => {
      clearTimeout(t);
      resolve(data);
    });
  });
}

async function main() {
  // ── Users + band ─────────────────────────────────────────────────────────
  const aliceLogin = await api('/auth/dev-login', {
    method: 'POST',
    body: { username: `e2e-alice-${stamp}` },
  });
  const bobLogin = await api('/auth/dev-login', {
    method: 'POST',
    body: { username: `e2e-bob-${stamp}` },
  });
  const aliceTok = cookieToken(await fetch(BASE + '/auth/dev-login', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: `e2e-alice-${stamp}` }),
  }));
  const bobTok = cookieToken(await fetch(BASE + '/auth/dev-login', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: `e2e-bob-${stamp}` }),
  }));
  const alice = aliceLogin.json.user;
  const bob = bobLogin.json.user;

  const bandRes = await api('/bands', {
    method: 'POST', token: aliceTok, body: { name: `E2E Discussions ${stamp}` },
  });
  const band = bandRes.json;
  check('band created', !!band?.id, bandRes);
  const joinRes = await api('/bands/join', {
    method: 'POST', token: bobTok, body: { joinCode: band.joinCode },
  });
  check('bob joined band', joinRes.status < 300, joinRes);

  // ── Sockets ──────────────────────────────────────────────────────────────
  const aliceSock = io('http://localhost:4000', { auth: { token: aliceTok }, transports: ['websocket'] });
  const bobSock = io('http://localhost:4000', { auth: { token: bobTok }, transports: ['websocket'] });
  await Promise.all([aliceSock, bobSock].map((s) => waitFor(s, 'connect')));
  aliceSock.emit('join:band', { bandId: band.id });
  const bobPresence = waitFor(bobSock, 'canvas:presence');
  bobSock.emit('join:band', { bandId: band.id });
  await bobPresence;

  // ── 1. Anchored discussion created → bob gets it in realtime ─────────────
  const createdEvt = waitFor(bobSock, 'discussion:created');
  const created = await api(`/bands/${band.id}/discussions`, {
    method: 'POST',
    token: aliceTok,
    body: {
      title: 'Auth token refresh strategy',
      description: 'Should we rotate refresh tokens on every use?',
      filePath: 'src/auth/session.ts',
      startLine: 42,
      endLine: 58,
      codeContext: 'function rotate(tokens) { … }',
      type: 'DISCUSSION',
      priority: 'HIGH',
    },
  });
  check('anchored discussion created', created.status === 201 || created.status === 200, created.json);
  const d1 = created.json;
  const bobSawCreated = await createdEvt;
  check('bob got discussion:created in realtime', bobSawCreated?.id === d1?.id, bobSawCreated);
  check('event carries anchor + author', bobSawCreated?.filePath === 'src/auth/session.ts' && !!bobSawCreated?.author?.displayName, bobSawCreated);

  // anchored=true filter includes it
  const anchoredList = await api(`/bands/${band.id}/discussions?anchored=true`, { token: bobTok });
  check('anchored filter returns the discussion', (anchoredList.json || []).some((d) => d.id === d1?.id), anchoredList.json);

  // ── 2. Reply → bob's open thread updates in realtime ─────────────────────
  const replyEvt = waitFor(bobSock, 'discussion:reply');
  const reply = await api(`/bands/${band.id}/discussions/${d1.id}/replies`, {
    method: 'POST', token: bobTok, body: { content: 'Yes — rotation is required for revocation.' },
  });
  check('reply posted', reply.status === 201 || reply.status === 200, reply.json);
  const bobSawReply = await replyEvt;
  check('bob got discussion:reply in realtime', bobSawReply?.discussionId === d1?.id && bobSawReply?.reply?.content?.includes('rotation'), bobSawReply);

  // ── 3. Status change → realtime ──────────────────────────────────────────
  const updatedEvt = waitFor(bobSock, 'discussion:updated');
  const statusRes = await api(`/bands/${band.id}/discussions/${d1.id}/status`, {
    method: 'PATCH', token: aliceTok, body: { status: 'RESOLVED' },
  });
  check('status updated', statusRes.status === 200, statusRes.json);
  const bobSawUpdated = await updatedEvt;
  check('bob got discussion:updated (RESOLVED)', bobSawUpdated?.id === d1?.id && bobSawUpdated?.status === 'RESOLVED', bobSawUpdated);

  // ── 4. Delete (creator/ADMIN) → realtime ─────────────────────────────────
  const deletedEvt = waitFor(bobSock, 'discussion:deleted');
  const delRes = await api(`/bands/${band.id}/discussions/${d1.id}`, { method: 'DELETE', token: aliceTok });
  check('discussion deleted by creator', delRes.status === 204, delRes);
  const bobSawDeleted = await deletedEvt;
  check('bob got discussion:deleted', bobSawDeleted?.id === d1?.id, bobSawDeleted);

  aliceSock.close();
  bobSock.close();

  // ── 5. PRD pipeline: markdown PRD → saved version + architecture ─────────
  const prdMarkdown = `# E2E Smoke Product

A tiny demo product.

## Product Problem
Teams need faster smoke tests.

## Functional Points
- Create smoke scenarios
- Run scenarios and collect results
- Export reports

## Non-Functional
- Sub-second scenario start
- Durable result storage
`;
  const prdRes = await api(`/bands/${band.id}/prd/versions`, {
    method: 'POST',
    token: aliceTok,
    body: { title: 'E2E Smoke Product', content: prdMarkdown },
  });
  check('PRD markdown saved as version', prdRes.status < 300 && prdRes.json?.versionNumber >= 1, prdRes.json);

  const archRes = await api(`/ai/bands/${band.id}/generate-architecture-from-prd`, {
    method: 'POST',
    token: aliceTok,
    body: { content: prdMarkdown },
  });
  check(
    'architecture regenerated + persisted from PRD',
    archRes.status < 300 && Array.isArray(archRes.json?.nodes) && archRes.json.nodes.length > 0,
    { status: archRes.status, nodeCount: archRes.json?.nodes?.length },
  );

  // ── Cleanup ──────────────────────────────────────────────────────────────
  await api(`/bands/${band.id}`, { method: 'DELETE', token: aliceTok });
  console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('E2E crashed:', err);
  process.exit(1);
});
