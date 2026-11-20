export async function onRequestGet(context) {
  try {
    const fileId = context.params.id;
    if (!fileId) {
      return new Response('File ID missing', { status: 400 });
    }

    const r2Key = `${fileId}.pdf`;
    const object = await context.env.MY_R2_BUCKET.get(r2Key);

    if (!object) {
      return new Response('PDF not found', { status: 404 });
    }

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set('etag', object.httpEtag);
    headers.set('Content-Type', 'application/pdf');

    return new Response(object.body, { headers });

  } catch (err) {
    return new Response('Error retrieving file', { status: 500 });
  }
}
