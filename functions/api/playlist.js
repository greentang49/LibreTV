// 自选歌单跨设备同步：GET 读，POST 写（需口令头 x-pin）
export async function onRequest(context) {
  const { request, env } = context;
  const kv = env.PLAYLIST_KV;
  if (!kv) return json({ error: 'no kv binding' }, 500);
  if (request.method === 'GET') {
    const raw = await kv.get('fav');
    const data = raw ? JSON.parse(raw) : { list: [], updated: 0 };
    return json(data);
  }
  if (request.method === 'POST') {
    if (!env.PLAYLIST_PIN || request.headers.get('x-pin') !== env.PLAYLIST_PIN) {
      return json({ error: 'bad pin' }, 401);
    }
    let body;
    try { body = await request.json(); } catch (e) { return json({ error: 'bad json' }, 400); }
    if (!body || !Array.isArray(body.list) || body.list.length > 500) {
      return json({ error: 'bad list' }, 400);
    }
    const data = { list: body.list, updated: Date.now() };
    await kv.put('fav', JSON.stringify(data));
    return json({ ok: true, updated: data.updated });
  }
  return json({ error: 'method not allowed' }, 405);
}
function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}
