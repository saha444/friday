const BASE = 'http://localhost:4000/api';

function cookieToken(res) {
  const sc = res.headers.get('set-cookie') || '';
  const m = sc.match(/friday_token=([^;]+)/);
  return m ? m[1] : null;
}

async function main() {
  const login = await fetch(`${BASE}/auth/dev-login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'verify-reqs' }),
  });
  const token = cookieToken(login);
  if (!token) throw new Error('no token from dev-login');
  const H = { 'content-type': 'application/json', authorization: `Bearer ${token}` };

  let bands = await (await fetch(`${BASE}/bands/my`, { headers: H })).json();
  let createdSmokeBand = null;
  if (!Array.isArray(bands) || bands.length === 0) {
    const b = await (
      await fetch(`${BASE}/bands`, {
        method: 'POST',
        headers: H,
        body: JSON.stringify({ name: 'Smoke Cleanup Band' }),
      })
    ).json();
    createdSmokeBand = b;
    bands = [b];
    console.log('created smoke band', b.id);
  }
  const target = bands[0];

  // Create a requirement with legacy STRING criteria + one object criterion
  const created = await (
    await fetch(`${BASE}/bands/${target.id}/requirements`, {
      method: 'POST',
      headers: H,
      body: JSON.stringify({
        title: 'Smoke: criteria normalisation',
        description: 'verify acceptance criteria come back as checkable objects',
        priority: 'MEDIUM',
        acceptanceCriteria: ['Legacy string criterion', { text: 'Object criterion', done: true }],
      }),
    })
  ).json();
  console.log('created:', created.identifier, JSON.stringify(created.acceptanceCriteria));

  // Read back via list — must be normalized objects
  const list = await (await fetch(`${BASE}/bands/${target.id}/requirements?search=Smoke`, { headers: H })).json();
  const req = (list || []).find((r) => r.id === created.id);
  const okList =
    req &&
    Array.isArray(req.acceptanceCriteria) &&
    req.acceptanceCriteria.every((c) => c && typeof c.text === 'string' && typeof c.done === 'boolean');
  console.log('list shape ok:', okList, JSON.stringify(req?.acceptanceCriteria));

  // Toggle a criterion (fulfilment detail)
  const patched = await (
    await fetch(`${BASE}/bands/${target.id}/requirements/${created.id}`, {
      method: 'PATCH',
      headers: H,
      body: JSON.stringify({
        acceptanceCriteria: req.acceptanceCriteria.map((c, i) => (i === 0 ? { ...c, done: true } : c)),
        status: 'APPROVED',
      }),
    })
  ).json();
  console.log('patched status:', patched.status, 'done-count:', patched.acceptanceCriteria.filter((c) => c.done).length);

  // Cleanup: delete the smoke requirement, and the smoke band if we made it
  await fetch(`${BASE}/bands/${target.id}/requirements/${created.id}`, { method: 'DELETE', headers: H });
  if (createdSmokeBand) {
    await fetch(`${BASE}/bands/${createdSmokeBand.id}`, { method: 'DELETE', headers: H });
    console.log('deleted smoke band', createdSmokeBand.id);
  }
  console.log(okList && patched.status === 'APPROVED' ? 'SMOKE PASS' : 'SMOKE FAIL');
}

main().catch((e) => {
  console.error('SMOKE FAIL:', e.message);
  process.exit(1);
});
