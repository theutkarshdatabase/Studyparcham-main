// ==========================================
// STUDYPARCHAM CONTENT DETAILS WORKER (D1)
// Strictly fetches: /course/content-details
// ==========================================

const API_SECRET = "SP_VAULT_MASTER_KEY_2026"; // Shared HMAC secret key
const ALLOWED_DOMAIN = "studyparcham.in";

// HMAC Verification Helper
async function verifySignature(timeString, providedSignature) {
    const encoder = new TextEncoder();
    const data = encoder.encode(timeString + API_SECRET);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const expectedSig = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    return expectedSig === providedSignature;
}

export default {
    async fetch(request, env) {
        // 🔥 UNIVERSAL CORS HEADERS
        const corsHeaders = {
            "Access-Control-Allow-Origin": "*", 
            "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
            "Access-Control-Allow-Headers": "*", 
            "Access-Control-Max-Age": "86400" 
        };

        // 🛡️ LAYER 1: INSTANT CORS PREFLIGHT APPROVAL
        if (request.method === "OPTIONS") {
            return new Response(null, { status: 204, headers: corsHeaders });
        }

        if (request.method !== "POST") {
            return new Response(JSON.stringify({ success: false, message: "Method Not Allowed" }), { 
                status: 405, headers: corsHeaders 
            });
        }

        try {
            // --- 1. ANTI-PROXY & TIME-LOCK CHECKS ---
            const reqTime = request.headers.get("X-SP-Time");
            const reqSig = request.headers.get("X-SP-Signature");
            const origin = request.headers.get("Origin") || "";

            // Origin lock
            if (origin && !origin.includes(ALLOWED_DOMAIN)) {
                return new Response(JSON.stringify({ success: false, message: "Unauthorized Origin" }), { 
                    status: 403, headers: corsHeaders 
                });
            }

            // Security headers check
            if (!reqTime || !reqSig) {
                return new Response(JSON.stringify({ success: false, message: "Missing Security Headers" }), { 
                    status: 403, headers: corsHeaders 
                });
            }

            // Replay attack check (45 seconds limit)
            const currentTime = Math.floor(Date.now() / 1000);
            if (Math.abs(currentTime - parseInt(reqTime)) > 45) {
                return new Response(JSON.stringify({ success: false, message: "Request Expired" }), { 
                    status: 403, headers: corsHeaders 
                });
            }

            // Signature verification
            const isValid = await verifySignature(reqTime, reqSig);
            if (!isValid) {
                return new Response(JSON.stringify({ success: false, message: "Signature Mismatch" }), { 
                    status: 403, headers: corsHeaders 
                });
            }

            // --- 2. EXTRACT INPUT ---
            const body = await request.json();
            const { course_id, content_id } = body;

            if (!course_id || !content_id) {
                return new Response(JSON.stringify({ success: false, message: "Missing course_id or content_id" }), { 
                    status: 400, headers: corsHeaders 
                });
            }

            // --- 3. D1 DATABASE TOKEN LOOKUP ---
            const tokenRecord = await env.DB.prepare(
                "SELECT primary_token, backup_token FROM course_tokens WHERE course_id = ?"
            ).bind(String(course_id)).first();

            if (!tokenRecord || !tokenRecord.primary_token) {
                return new Response(JSON.stringify({ success: false, message: `No tokens found in database for course ${course_id}` }), { 
                    status: 404, headers: corsHeaders 
                });
            }

            // --- 4. CONSTRUCT TARGET ENDPOINT ---
            const targetUrl = `https://course.nexttoppers.com/course/content-details?content_id=${content_id}&course_id=${course_id}`;

            const ntHeaders = {
                'accept': 'application/json, text/plain, */*',
                'app_id': '1770981347',
                'content-type': 'application/json',
                'origin': 'https://nexttoppers.com',
                'platform': '3',
                'referer': 'https://nexttoppers.com/',
                'user-agent': request.headers.get("user-agent") || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'version': '1'
            };

            // 🔥 UPDATED: Advanced Fetch Function (Captures Exact API Outputs)
            async function attemptFetch(token) {
                const headers = { ...ntHeaders, 'authorization': `Bearer ${token}` };
                try {
                    const res = await fetch(targetUrl, { method: 'GET', headers: headers });
                    const rawText = await res.text();
                    
                    let parsedData;
                    try {
                        parsedData = JSON.parse(rawText);
                    } catch (e) {
                        parsedData = rawText; // If not JSON, return the raw string
                    }

                    // Check if it's a valid, successful response
                    if (res.ok && parsedData && parsedData.success !== false) {
                        return { isSuccess: true, data: parsedData };
                    } else {
                        // Failed, but we captured the exact response
                        return { isSuccess: false, data: parsedData, status: res.status };
                    }
                } catch (err) {
                    return { isSuccess: false, data: err.message, status: 500 };
                }
            }

            // Attempt 1: Primary Token
            let primaryResult = await attemptFetch(tokenRecord.primary_token);
            if (primaryResult.isSuccess) {
                return new Response(JSON.stringify(primaryResult.data), { headers: corsHeaders });
            }

            // Attempt 2: Backup Token
            let backupResult = null;
            if (tokenRecord.backup_token) {
                backupResult = await attemptFetch(tokenRecord.backup_token);
                if (backupResult.isSuccess) {
                    return new Response(JSON.stringify(backupResult.data), { headers: corsHeaders });
                }
            }

            // 🔥 If both fail, return EXACT output from both attempts
            const failurePayload = {
                success: false,
                message: "Both Primary and Backup tokens failed.",
                api_responses: {
                    primary_token_output: primaryResult.data,
                    backup_token_output: backupResult ? backupResult.data : "No backup token provided in DB"
                }
            };

            return new Response(JSON.stringify(failurePayload), { 
                status: 502, headers: corsHeaders 
            });

        } catch (error) {
            return new Response(JSON.stringify({ success: false, message: "Worker Error", error: error.message }), { 
                status: 500, headers: corsHeaders 
            });
        }
    }
};
