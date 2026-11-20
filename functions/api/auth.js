// ==========================================
// API: auth.js (Zero-KV Free Trial + Revocation Lock)
// Includes Dynamic 36h/24h Expiry based on Server Mode
// ==========================================

const TOKEN_SECRET = "UTKARSH_MASTER_SECRET_2026_baby_aayushbeta";

const EDGE_CACHE = new Map();
const CACHE_TTL = 60 * 1000; // 60 seconds

function getKV(env) {
    const kv = env.AUTH_KV || env.TOKEN_KV || env.KV;
    if (!kv) throw new Error("Cloudflare KV is not bound! Please bind AUTH_KV in Pages Settings -> Functions.");
    return kv;
}

async function kvGet(env, path, useEdgeCache = false) {
    if (useEdgeCache && EDGE_CACHE.has(path)) {
        const cached = EDGE_CACHE.get(path);
        if (Date.now() - cached.time < CACHE_TTL) return cached.data;
    }
    const kv = getKV(env);
    const raw = await kv.get(path);
    let parsed = null;
    if (raw) {
        try { parsed = JSON.parse(raw); } catch (e) { parsed = null; }
    }
    if (useEdgeCache) {
        EDGE_CACHE.set(path, { data: parsed, time: Date.now() });
    }
    return parsed;
}

async function kvSet(env, path, dataObj) {
    const kv = getKV(env);
    const existing = (await kvGet(env, path, false)) || {};
    const merged = { ...existing, ...dataObj };
    await kv.put(path, JSON.stringify(merged));
    EDGE_CACHE.set(path, { data: merged, time: Date.now() });
    return merged;
}

async function kvDelete(env, path) {
    const kv = getKV(env);
    await kv.delete(path);
    EDGE_CACHE.delete(path);
}

// --- STATELESS CRYPTO ENGINE ---
async function createStatelessToken(prefix, payloadObj) {
    const payload = btoa(JSON.stringify(payloadObj));
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', encoder.encode(TOKEN_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const signatureBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
    const signatureHex = Array.from(new Uint8Array(signatureBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
    return `${prefix}-${payload}.${signatureHex}`;
}

async function verifyStatelessToken(token, prefix) {
    try {
        if (!token.startsWith(`${prefix}-`)) return false;
        const coreToken = token.replace(`${prefix}-`, '');
        const [payload, signature] = coreToken.split('.');
        
        const encoder = new TextEncoder();
        const key = await crypto.subtle.importKey('raw', encoder.encode(TOKEN_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
        const expectedSigBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
        const expectedSigHex = Array.from(new Uint8Array(expectedSigBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
        
        if (signature !== expectedSigHex) return false; 
        return JSON.parse(atob(payload)); 
    } catch (e) {
        return false;
    }
}

export async function onRequest(context) {
    const { request, env } = context;
    
    if (request.method === "OPTIONS") {
        return new Response(null, { headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" } });
    }
    if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405 });

    try {
        const input = await request.json();
        const now = Date.now();
        const platform = (input.platform || 'pw').toLowerCase();

        // 1. Create Ad Session
        if (input.action === 'create_ad_session') {
            const currentKey = input.current_key;
            const serverMode = input.server_mode || 's1'; // Capture which server the user clicked
            
            if (currentKey && currentKey.startsWith('SP-TOKEN-')) {
                const tokenData = await verifyStatelessToken(currentKey, 'SP-TOKEN');
                if (tokenData && !tokenData.trl) {
                    const minutesSince = (now - tokenData.crt) / (60 * 1000);
                    if (minutesSince < 5 && now < tokenData.exp) {
                        return Response.json({ success: false, message: `Cooldown active. Please wait ${Math.ceil(5 - minutesSince)} minutes.` }, { headers: { "Access-Control-Allow-Origin": "*" } });
                    }
                }
            }

            // Embed 'srv' (Server Mode) securely inside the token payload
            const adToken = await createStatelessToken('SP-AD', { plt: platform, crt: now, exp: now + (15 * 60 * 1000), srv: serverMode });
            return Response.json({ success: true, token: adToken }, { headers: { "Access-Control-Allow-Origin": "*" } });
        }

        // 2. Verify Ad Return
        if (input.action === 'verify_ad_return') {
            const token = input.token;
            if (!token) return Response.json({ success: false, message: "Security Error: Missing token." }, { headers: { "Access-Control-Allow-Origin": "*" } });

            const tData = await verifyStatelessToken(token, 'SP-AD');
            if (!tData) return Response.json({ success: false, message: "Ad session invalid or corrupted." }, { headers: { "Access-Control-Allow-Origin": "*" } });
            
            if (now > tData.exp) return Response.json({ success: false, message: "Ad session expired. Please try again." }, { headers: { "Access-Control-Allow-Origin": "*" } });
            if (now - tData.crt < 15000) return Response.json({ success: false, message: "Task completed too quickly." }, { headers: { "Access-Control-Allow-Origin": "*" } });

            // 🔥 DYNAMIC EXPIRY: Check which server they used from the token payload
            const serverMode = tData.srv || 's1';
            const accessHours = (serverMode === 's2') ? 24 : 36;
            const expiresAt = now + (accessHours * 60 * 60 * 1000);
            
            const newKey = await createStatelessToken('SP-TOKEN', { plt: tData.plt, exp: expiresAt, crt: now });

            return Response.json({ success: true, key: newKey, expires: expiresAt, platform: tData.plt }, { headers: { "Access-Control-Allow-Origin": "*" } });
        }

        // 3. Verify Key
        if (input.action === 'verify_key') {
            const keyToVerify = (input.key || '').trim();
            const clientDeviceFp = (input.device_fp || '').trim();
            const claimTrial = input.claim_trial === true;
            
            // Check System OFF
            const sys = (await kvGet(env, `settings/system_${platform}`, true)) || (await kvGet(env, 'settings/system', true));
            if (sys && sys.status === 'OFF' && (!sys.expires || now < sys.expires)) {
                return Response.json({ 
                    success: true, 
                    system_off: true, 
                    expires: sys.expires || (now + 30 * 24 * 60 * 60 * 1000) 
                }, { headers: { "Access-Control-Allow-Origin": "*" } });
            }

            const deviceHistory = clientDeviceFp ? await kvGet(env, `used_device/${clientDeviceFp}`) : null;

            // FREE 24-HOUR TRIAL: Only allowed if device NEVER had a key or trial
            if ((!keyToVerify || keyToVerify === 'integrity_check') && claimTrial && clientDeviceFp) {
                if (deviceHistory) {
                    return Response.json({ success: false, message: "Free trial already used on this device." }, { headers: { "Access-Control-Allow-Origin": "*" } });
                }

                await kvSet(env, `used_device/${clientDeviceFp}`, { claimed_at: now });

                const trialExpires = now + (12 * 60 * 60 * 1000);
                const trialKey = await createStatelessToken('SP-TOKEN', {
                    plt: platform,
                    exp: trialExpires,
                    crt: now,
                    trl: 1,
                    fp: clientDeviceFp
                });

                return Response.json({
                    success: true,
                    is_trial: true,
                    key: trialKey,
                    expires: trialExpires,
                    message: "24-Hour Free Trial Activated."
                }, { headers: { "Access-Control-Allow-Origin": "*" } });
            }

            if (!keyToVerify || keyToVerify === 'integrity_check') {
                return Response.json({ success: false, message: "Invalid or missing access token." }, { headers: { "Access-Control-Allow-Origin": "*" } });
            }

            const kill = await kvGet(env, 'settings/kill_epoch', true);
            const killEpoch = kill ? kill.epoch : 0;

            // Route A: Stateless Student JWT Tokens
            if (keyToVerify.startsWith('SP-TOKEN-')) {
                const tokenData = await verifyStatelessToken(keyToVerify, 'SP-TOKEN');
                if (!tokenData) return Response.json({ success: false, message: "Invalid or corrupted access token." }, { headers: { "Access-Control-Allow-Origin": "*" } });
                
                if (tokenData.crt < killEpoch) return Response.json({ success: false, message: "Token revoked by Administrator." }, { headers: { "Access-Control-Allow-Origin": "*" } });
                if (now > tokenData.exp) return Response.json({ success: false, message: "Your access key has expired." }, { headers: { "Access-Control-Allow-Origin": "*" } });
                if (tokenData.plt !== platform) return Response.json({ success: false, message: `Token invalid for /${platform}.` }, { headers: { "Access-Control-Allow-Origin": "*" } });
                
                if (tokenData.trl && tokenData.fp && clientDeviceFp && tokenData.fp !== clientDeviceFp) {
                    return Response.json({ success: false, message: "Trial belongs to another device." }, { headers: { "Access-Control-Allow-Origin": "*" } });
                }

                return Response.json({ success: true, expires: tokenData.exp, key: keyToVerify }, { headers: { "Access-Control-Allow-Origin": "*" } });
            }

            // Route B: Physical / Institutional / VIP Keys in KV
            const keyPath = `keys_${platform}/${keyToVerify}`;
            const kData = await kvGet(env, keyPath, false);
            
            if (!kData || kData.disabled) {
                return Response.json({ success: false, message: "This key has been terminated or revoked." }, { headers: { "Access-Control-Allow-Origin": "*" } });
            }

            if (kData.single_device === true) {
                if (!clientDeviceFp) {
                    return Response.json({ success: false, message: "Security Error: Device fingerprint missing." }, { headers: { "Access-Control-Allow-Origin": "*" } });
                }

                const isUnbound = !kData.bound_device || kData.bound_device === 'UNBOUND';
                const neverClaimed = !kData.claimed_at || kData.claimed_at === 0;

                if (isUnbound && neverClaimed) {
                    const duration = kData.duration_ms || Math.max(0, kData.expires - kData.created);
                    const fixedExpiry = now + duration;

                    await kvSet(env, keyPath, { bound_device: clientDeviceFp, claimed_at: now, expires: fixedExpiry });
                    await kvSet(env, `used_device/${clientDeviceFp}`, { claimed_at: now });

                    return Response.json({ 
                        success: true, 
                        expires: fixedExpiry, 
                        key: keyToVerify,
                        single_device: true,
                        message: "Key activated and locked to this device." 
                    }, { headers: { "Access-Control-Allow-Origin": "*" } });
                }

                if (kData.bound_device !== clientDeviceFp) {
                    return Response.json({ success: false, message: "Access Denied: Key is locked to another device." }, { headers: { "Access-Control-Allow-Origin": "*" } });
                }
            }

            const extraPausedTime = Math.max(0, (sys?.total_paused_time || 0) - (kData.pause_sync || 0));
            const effectiveExpiry = kData.expires + extraPausedTime;

            if (kData.created < killEpoch || now > effectiveExpiry) {
                await kvDelete(env, keyPath);
                return Response.json({ success: false, message: "This key has expired." }, { headers: { "Access-Control-Allow-Origin": "*" } });
            }

            return Response.json({ success: true, expires: effectiveExpiry, key: keyToVerify }, { headers: { "Access-Control-Allow-Origin": "*" } });
        }

        return Response.json({ success: false, message: "Unknown action." }, { status: 400 });
    } catch (err) {
        return Response.json({ success: false, message: "Server Error: " + err.message }, { status: 500, headers: { "Access-Control-Allow-Origin": "*" } });
    }
}
