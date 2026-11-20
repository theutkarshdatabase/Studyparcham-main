export async function onRequest(context) {
    const { request } = context;

    // 1. Instant CORS Preflight
    if (request.method === "OPTIONS") {
        return new Response(null, {
            status: 204,
            headers: {
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Methods": "POST, OPTIONS",
                "Access-Control-Allow-Headers": "Content-Type",
            }
        });
    }

    if (request.method !== "POST") {
        return new Response("Method not allowed. Use POST.", { status: 405 });
    }

    try {
        const input = await request.json();
        const targetUrl = input.target_url;
        const method = input.method || 'GET';

        if (!targetUrl) {
            return Response.json({ success: false, message: "Missing target URL" }, { headers: { "Access-Control-Allow-Origin": "*" } });
        }

        // 🚀 THE STEALTH HEADERS: Spoofing a real browser on StudyBeePro
        const beeHeaders = {
            'Accept': 'application/json, text/plain, */*',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Origin': 'https://pw.studybeepro.in',
            'Referer': 'https://pw.studybeepro.in/',
            'Cache-Control': 'no-cache'
        };

        // Fetch the encrypted video keys directly from their servers
        const res = await fetch(targetUrl, {
            method: method,
            headers: beeHeaders
        });

        const text = await res.text();
        
        try {
            // Parse and send the clean JSON straight back
            const cleanJson = JSON.parse(text);
            cleanJson.httpStatus = res.status;
            return Response.json(cleanJson, { headers: { "Access-Control-Allow-Origin": "*" } });
        } catch (parseError) {
            // If they block it, return the raw HTML so you can see why
            return Response.json({ 
                success: false, 
                message: "Bee Proxy failed to parse JSON.", 
                httpStatus: res.status, 
                rawResponse: text.substring(0, 300) 
            }, { headers: { "Access-Control-Allow-Origin": "*" } });
        }

    } catch (error) {
        return Response.json({ success: false, error: "Bee Proxy Crash: " + error.message }, { status: 500, headers: { "Access-Control-Allow-Origin": "*" } });
    }
}
