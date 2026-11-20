export async function onRequestGet(context) {
  const { env } = context;
  const { results: users } = await env.DB.prepare('SELECT id, username, role FROM users').all();
  return new Response(JSON.stringify({ users }), { headers: { 'Content-Type': 'application/json' } });
}
