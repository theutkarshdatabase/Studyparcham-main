export async function onRequestPost(context) {
  const { request, env } = context;
  const { username, password } = await request.json();

  const stmt = env.DB.prepare('SELECT * FROM users WHERE username = ? AND password_hash = ?').bind(username, password);
  const user = await stmt.first();

  if (user) {
    return new Response(JSON.stringify({ success: true, role: user.role }), {
      headers: { 'Content-Type': 'application/json' }
    });
  }
  return new Response(JSON.stringify({ error: 'Invalid credentials' }), { status: 401 });
}
