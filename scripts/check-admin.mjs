// Who does the admin server let in? Reads only, changes nothing.
// node --env-file=.env.local scripts/check-admin.mjs
const { POST, PUT } = await import('../api/admin.js'), { GET } = await import('../api/world.js')
const hit = async (fn, key, body, q = '') => { const r = await fn(new Request('http://x/api/admin' + q, { method: fn === PUT ? 'PUT' : 'POST', headers: key == null ? {} : { 'x-admin-key': key }, body })); return [r.status, await r.json()] }
const ok = (got, want, what) => { if (got !== want) process.exitCode = 1; console.log(got === want ? 'ok  ' : 'FAIL', what, got) }
const good = 'local-test-' + crypto.randomUUID()
delete process.env.ADMIN_PASSWORD
ok((await hit(POST, '', '{"do":"overview"}'))[0], 503, 'unset, empty key')
process.env.ADMIN_PASSWORD = 'short'
ok((await hit(POST, 'short', '{"do":"overview"}'))[0], 503, 'too short password')
process.env.ADMIN_PASSWORD = good
ok((await hit(POST, null, '{"do":"overview"}'))[0], 401, 'no key')
ok((await hit(POST, good + 'x', '{"do":"cards"}'))[0], 401, 'wrong key')
ok((await hit(PUT, 'nope', 'x', '?kind=day&id=1'))[0], 401, 'wrong key, upload')
ok((await hit(POST, good, '{"do":"overview"}'))[0], 200, 'right, overview')
ok((await hit(POST, good, '{"do":"cards"}'))[0], 200, 'right, cards')
ok((await hit(POST, good, '{"do":"catalog"}'))[1].stamps?.length, 36, 'right, catalog')
ok((await hit(POST, good, '{"do":"constructor"}'))[0], 400, 'odd action')
ok((await hit(PUT, good, 'hello', '?kind=day&id=1'))[0], 400, 'upload, not a jpeg')
ok((await hit(PUT, good, 'hello', '?kind=stamp&id=../x'))[0], 400, 'upload, bad id')
ok((await (await GET()).json()).days.length, 12, 'world is public')
