// ==========================================
// API: proxy.js (Stealth Data Fetcher)
// ==========================================

export async function onRequest(context) {
    const { request } = context;

    // 1. Handle CORS Preflight for your frontend
    if (request.method === "OPTIONS") {
        return new Response(null, {
            headers: {
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
                "Access-Control-Allow-Headers": "Content-Type",
            }
        });
    }

    try {
        // 2. Extract the target URL from the query string
        const url = new URL(request.url);
        const targetUrl = url.searchParams.get('url');

        if (!targetUrl) {
            return Response.json({ success: false, message: "Missing target URL parameter." }, { status: 400, headers: { "Access-Control-Allow-Origin": "*" } });
        }

        // 3. Spoof the headers to mimic a legitimate browser request from pwthor.live
        const fetchHeaders = new Headers();
        fetchHeaders.set('Accept', 'application/json, text/plain, */*');
        fetchHeaders.set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        
        // This is the magic part: tricking their server into thinking this is their own site
        fetchHeaders.set('Origin', 'https://pwthor.live');
        fetchHeaders.set('Referer', 'https://pwthor.live/');

        // 4. Fetch the data stealthily
        const response = await fetch(targetUrl, {
            method: 'GET',
            headers: fetchHeaders
        });

        // 5. Read the response as raw text (String based, as requested)
        const rawStringData = await response.text();

        // 6. Return the stringified data to your frontend with CORS completely open
        return new Response(rawStringData, {
            status: response.status,
            headers: {
                "Access-Control-Allow-Origin": "*",
                "Content-Type": response.headers.get("Content-Type") || "application/json",
                "Cache-Control": "no-cache"
            }
        });

    } catch (err) {
        return Response.json({ success: false, error: err.message }, { status: 500, headers: { "Access-Control-Allow-Origin": "*" } });
    }
}
