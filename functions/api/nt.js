// ==========================================
// API: functions/api/nt.js (NextToppers Stealth Proxy)
// ==========================================

export async function onRequest(context) {
    const { request } = context;

    // 1. Handle CORS Preflight for browser compatibility
    if (request.method === "OPTIONS") {
        return new Response(null, {
            headers: {
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
                "Access-Control-Allow-Headers": "Content-Type, Authorization",
            }
        });
    }

    try {
        // 2. Extract target URL from query parameter
        const url = new URL(request.url);
        const targetUrl = url.searchParams.get('url');

        if (!targetUrl) {
            return Response.json(
                { success: false, message: "Missing 'url' query parameter." },
                { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
            );
        }

        // 3. Inject NextToppers headers
        const fetchHeaders = new Headers();
        fetchHeaders.set('accept', 'application/json, text/plain, */*');
        fetchHeaders.set('app_id', '1770981347');
        fetchHeaders.set('authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjoyNzg1NDU2LCJhcHBfaWQiOiIxNzcwOTgxMzQ3IiwiZGV2aWNlX2lkIjoiNGJhYjg0M2YtNGIzMi00MzRiLTkxNDAtN2M4MjY2ZTY1NzA0IiwicGxhdGZvcm0iOiIzIiwidXNlcl90eXBlIjoxLCJpYXQiOjE3ODQ4NzIwMDMsImV4cCI6MTc4NzQ2NDAwM30.dKIUUFsRxbORUGVZ-6VQEGTxxnoQvA7hAK8gs1w-6Ls');
        fetchHeaders.set('content-type', 'application/json');
        fetchHeaders.set('origin', 'https://nexttoppers.com');
        fetchHeaders.set('platform', '3');
        fetchHeaders.set('referer', 'https://nexttoppers.com/');
        fetchHeaders.set('user-agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)');
        fetchHeaders.set('user_id', '682065');
        fetchHeaders.set('version', '1');
        fetchHeaders.set('user_type', '2');

        // 4. Perform the server-side request
        const response = await fetch(targetUrl, {
            method: request.method === 'POST' ? 'POST' : 'GET',
            headers: fetchHeaders,
            body: request.method === 'POST' ? await request.text() : undefined
        });

        // 5. Read raw response text string
        const rawStringData = await response.text();

        // 6. Return response to caller with open CORS headers
        return new Response(rawStringData, {
            status: response.status,
            headers: {
                "Access-Control-Allow-Origin": "*",
                "Content-Type": response.headers.get("Content-Type") || "application/json",
                "Cache-Control": "no-cache, no-store, must-revalidate"
            }
        });

    } catch (err) {
        return Response.json(
            { success: false, error: err.message },
            { status: 500, headers: { "Access-Control-Allow-Origin": "*" } }
        );
    }
}
