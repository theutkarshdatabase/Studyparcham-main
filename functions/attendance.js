export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const studentId = url.searchParams.get('student_id');

  let query = 'SELECT * FROM attendance';
  let stmt = env.DB.prepare(query);
  if (studentId) stmt = env.DB.prepare(query + ' WHERE student_id = ?').bind(studentId);

  const { results } = await stmt.all();
  return new Response(JSON.stringify(results), { headers: { 'Content-Type': 'application/json' } });
}
