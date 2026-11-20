export async function onRequestGet(context) {
  try {
    const { results } = await context.env.MY_D1_DB.prepare(
      `SELECT tags FROM pdfs WHERE category != 'unlisted'`
    ).all();

    const tagCounts = {};
    for (const row of results) {
      const parsedTags = JSON.parse(row.tags || '[]');
      for (const t of parsedTags) {
        tagCounts[t] = (tagCounts[t] || 0) + 1;
      }
    }

    // Sort tags by frequency
    const sortedTags = Object.entries(tagCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([tag, count]) => ({ tag, count }));

    return new Response(JSON.stringify({ tags: sortedTags }), {
      headers: { 'Content-Type': 'application/json' },
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
