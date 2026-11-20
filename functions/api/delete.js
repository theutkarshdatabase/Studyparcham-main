export async function onRequestPost(context) {
  try {
    const authHeader = context.request.headers.get('x-admin-key');
    const requiredSecret = context.env.ADMIN_SECRET;

    // Admin validation if secret is configured
    if (requiredSecret && authHeader !== requiredSecret) {
      return new Response(JSON.stringify({ error: 'Unauthorized: Invalid Admin Secret' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const { id } = await context.request.json();
    if (!id) {
      return new Response(JSON.stringify({ error: 'Missing file ID' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 1. Delete from R2
    const r2Key = `${id}.pdf`;
    await context.env.MY_R2_BUCKET.delete(r2Key);

    // 2. Delete from D1
    await context.env.MY_D1_DB.prepare(`DELETE FROM pdfs WHERE id = ?`).bind(id).run();

    return new Response(JSON.stringify({ success: true, message: 'PDF deleted successfully' }), {
      headers: { 'Content-Type': 'application/json' },
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
