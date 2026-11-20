export async function onRequestGet(context) {
  const { env } = context;
  const { results } = await env.DB.prepare('SELECT * FROM homework ORDER BY due_date ASC').all();
  return new Response(JSON.stringify(results), { headers: { 'Content-Type': 'application/json' } });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const { title, description, due_date } = await request.json();
  await env.DB.prepare('INSERT INTO homework (title, description, due_date) VALUES (?, ?, ?)')
    .bind(title, description, due_date).run();
  return new Response(JSON.stringify({ success: true }), { status: 201 });
}
