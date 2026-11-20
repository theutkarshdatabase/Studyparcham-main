export async function onRequestGet(context) {
  try {
    const url = new URL(context.request.url);
    const category = url.searchParams.get('category'); // 'book', 'notes', or null for all public
    const search = url.searchParams.get('q') || '';
    const tag = url.searchParams.get('tag');
    const sort = url.searchParams.get('sort') || 'name_asc'; // 'name_asc', 'name_desc', 'newest', 'oldest'

    let query = `SELECT id, filename, clean_title, category, file_size, tags, created_at FROM pdfs WHERE 1=1`;
    const params = [];

    // Filter out unlisted items from general browse
    if (!category || category === 'all') {
      query += ` AND category != 'unlisted'`;
    } else {
      query += ` AND category = ?`;
      params.push(category);
    }

    // Search query filter (matches clean_title or tags)
    if (search.trim()) {
      query += ` AND (clean_title LIKE ? OR tags LIKE ?)`;
      params.push(`%${search.trim()}%`, `%${search.trim().toLowerCase()}%`);
    }

    // Tag filter
    if (tag) {
      query += ` AND tags LIKE ?`;
      params.push(`%"${tag.toLowerCase()}"%`);
    }

    // Sorting logic
    switch (sort) {
      case 'name_desc':
        query += ` ORDER BY clean_title DESC`;
        break;
      case 'newest':
        query += ` ORDER BY created_at DESC`;
        break;
      case 'oldest':
        query += ` ORDER BY created_at ASC`;
        break;
      case 'name_asc':
      default:
        query += ` ORDER BY clean_title ASC`;
        break;
    }

    const { results } = await context.env.MY_D1_DB.prepare(query).bind(...params).all();

    // Parse JSON tag strings back into arrays
    const formatted = results.map(row => ({
      ...row,
      tags: JSON.parse(row.tags || '[]'),
      download_url: `/api/download/${row.id}`
    }));

    return new Response(JSON.stringify({ files: formatted }), {
      headers: { 'Content-Type': 'application/json' },
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
