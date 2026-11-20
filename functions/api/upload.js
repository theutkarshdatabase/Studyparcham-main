export async function onRequestPost(context) {
  try {
    const formData = await context.request.formData();
    const file = formData.get('file');
    const category = formData.get('category') || 'book'; // 'book', 'notes', or 'unlisted'

    if (!file || typeof file === 'string') {
      return new Response(JSON.stringify({ error: 'No PDF file uploaded' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Ensure it's a PDF
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      return new Response(JSON.stringify({ error: 'Only PDF files are allowed' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 1. Clean Title Generation
    const rawName = file.name.replace(/\.[pP][dD][fF]$/, '');
    const cleanTitle = rawName
      .replace(/[-_.]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    // 2. Automatic Tag Extraction Logic
    const ignoredWords = new Set([
      'the', 'and', 'for', 'with', 'from', 'into', 'pdf', 'book', 'notes', 
      'part', 'unit', 'chapter', 'new', 'final', 'complete', 'version'
    ]);

    const extractedTags = cleanTitle
      .toLowerCase()
      .split(/[^a-zA-Z0-9]+/)
      .filter(word => word.length > 2 && !ignoredWords.has(word));

    // Unique tags
    const uniqueTags = Array.from(new Set(extractedTags));

    // 3. Upload to Cloudflare R2
    const fileId = crypto.randomUUID();
    const r2Key = `${fileId}.pdf`;

    await context.env.MY_R2_BUCKET.put(r2Key, file.stream(), {
      httpMetadata: {
        contentType: 'application/pdf',
        contentDisposition: `inline; filename="${encodeURIComponent(file.name)}"`
      }
    });

    // 4. Save Record to Cloudflare D1
    await context.env.MY_D1_DB.prepare(
      `INSERT INTO pdfs (id, filename, clean_title, category, file_size, tags) 
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(
      fileId,
      file.name,
      cleanTitle,
      category,
      file.size,
      JSON.stringify(uniqueTags)
    ).run();

    return new Response(JSON.stringify({
      success: true,
      file: {
        id: fileId,
        title: cleanTitle,
        category,
        tags: uniqueTags,
        size: file.size
      }
    }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
