// ==========================================
// API: auth.js (100% Cloudflare KV + Single-Device Lock)
// ==========================================

const TOKEN_SECRET = "UTKARSH_MASTER_SECRET_2026_baby_aayushbeta"; // Keep this secure!

// --- CLOUDFLARE KV HELPERS (Replaces Firestore Completely) ---
function getKV(env) {
    const kv = env.AUTH_KV || env.TOKEN_KV || env.KV;
    if (!kv) throw new Error("Cloudflare KV is not bound! Please bind AUTH_KV in Pages Settings -> Functions.");
    return kv;
}

async function kvGet(env, path) {
    const kv = getKV(env);
    const raw = await kv.get(path);
    if (!raw) return null;
    try {
        return JSON.parse(raw);
    } catch (e) {
        return null;
    }
}

async function kvSet(env, path, dataObj) {
    const kv = getKV(env);
    const existing = (await kvGet(env, path)) || {};
    const merged = { ...existing, ...dataObj };
    await kv.put(path, JSON.stringify(merged));
    return merged;
}

async function kvDelete(env, path) {
    const kv = getKV(env);
    await kv.delete(path);
}

// --- STATELESS CRYPTO ENGINE (For Ad Users) ---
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

        // 1. Create Ad Session (100% STATELESS)
        if (input.action === 'create_ad_session') {
            const currentKey = input.current_key;
            
            if (currentKey && currentKey.startsWith('SP-TOKEN-')) {
                const tokenData = await verifyStatelessToken(currentKey, 'SP-TOKEN');
                if (tokenData) {
                    const minutesSince = (now - tokenData.crt) / (60 * 1000);
                    if (minutesSince < 5 && now < tokenData.exp) {
                        return Response.json({ success: false, message: `Cooldown active. Please wait ${Math.ceil(5 - minutesSince)} minutes.` }, { headers: { "Access-Control-Allow-Origin": "*" } });
                    }
                }
            }

            const adToken = await createStatelessToken('SP-AD', { plt: platform, crt: now, exp: now + (15 * 60 * 1000) });
            return Response.json({ success: true, token: adToken }, { headers: { "Access-Control-Allow-Origin": "*" } });
        }

        // 2. Verify Ad Return (100% STATELESS)
        if (input.action === 'verify_ad_return') {
            const token = input.token;
            if (!token) return Response.json({ success: false, message: "Security Error: Missing token." }, { headers: { "Access-Control-Allow-Origin": "*" } });

            const tData = await verifyStatelessToken(token, 'SP-AD');
            if (!tData) return Response.json({ success: false, message: "Ad session invalid or corrupted." }, { headers: { "Access-Control-Allow-Origin": "*" } });
            
            if (now > tData.exp) return Response.json({ success: false, message: "Ad session expired. Please try again." }, { headers: { "Access-Control-Allow-Origin": "*" } });
            if (now - tData.crt < 15000) return Response.json({ success: false, message: "Task completed too quickly." }, { headers: { "Access-Control-Allow-Origin": "*" } });

            const expiresAt = now + (36 * 60 * 60 * 1000);
            const newKey = await createStatelessToken('SP-TOKEN', { plt: tData.plt, exp: expiresAt, crt: now });

            return Response.json({ success: true, key: newKey, expires: expiresAt, platform: tData.plt }, { headers: { "Access-Control-Allow-Origin": "*" } });
        }

        // 3. Verify Key (100% CLOUDFLARE KV)
        if (input.action === 'verify_key') {
            const keyToVerify = (input.key || '').trim();
            const clientDeviceFp = (input.device_fp || '').trim();
            
            // 🛡️ Check if the whole platform gatekeeper is turned OFF
            const sys = (await kvGet(env, `settings/system_${platform}`)) || (await kvGet(env, 'settings/system'));
            if (sys && sys.status === 'OFF' && (!sys.expires || now < sys.expires)) {
                return Response.json({ 
                    success: true, 
                    system_off: true, 
                    expires: sys.expires || (now + 30 * 24 * 60 * 60 * 1000) 
                }, { headers: { "Access-Control-Allow-Origin": "*" } });
            }

            if (!keyToVerify || keyToVerify === 'integrity_check') {
                return Response.json({ success: false, message: "Invalid or missing access token." }, { headers: { "Access-Control-Allow-Origin": "*" } });
            }

            // 🔥 FIXED STATIC KEY ('utkarshyadav'): Saves fixed expiry in KV so it NEVER resets on refresh!
            if (keyToVerify === 'utkarshyadav') {
                const masterPath = `keys_${platform}/utkarshyadav`;
                let masterData = await kvGet(env, masterPath);
                if (!masterData || now > masterData.expires) {
                    masterData = await kvSet(env, masterPath, {
                        created: now,
                        expires: now + (48 * 60 * 60 * 1000),
                        platform: platform,
                        type: 'master'
                    });
                }
                return Response.json({ success: true, expires: masterData.expires, key: 'utkarshyadav' }, { headers: { "Access-Control-Allow-Origin": "*" } });
            }

            // 🛡️ Get Global Kill Epoch
            const kill = await kvGet(env, 'settings/kill_epoch');
            const killEpoch = kill ? kill.epoch : 0;

            // Route A: Normal Student Ad JWT
            if (keyToVerify.startsWith('SP-TOKEN-')) {
                const tokenData = await verifyStatelessToken(keyToVerify, 'SP-TOKEN');
                if (!tokenData) return Response.json({ success: false, message: "Invalid or corrupted access token." }, { headers: { "Access-Control-Allow-Origin": "*" } });
                
                if (tokenData.crt < killEpoch) return Response.json({ success: false, message: "Token revoked by Global Override." }, { headers: { "Access-Control-Allow-Origin": "*" } });
                if (now > tokenData.exp) return Response.json({ success: false, message: "Your 36-hour token has expired." }, { headers: { "Access-Control-Allow-Origin": "*" } });
                if (tokenData.plt !== platform) return Response.json({ success: false, message: `Token invalid for /${platform}.` }, { headers: { "Access-Control-Allow-Origin": "*" } });
                
                return Response.json({ success: true, expires: tokenData.exp }, { headers: { "Access-Control-Allow-Origin": "*" } });
            }

            // Route B: Institutional / Manual / Single-Device Keys in KV
            const keyPath = `keys_${platform}/${keyToVerify}`;
            const kData = await kvGet(env, keyPath);
            if (!kData) {
                return Response.json({ success: false, message: `Invalid or expired key for /${platform}.` }, { headers: { "Access-Control-Allow-Origin": "*" } });
            }
            
            if (kData.disabled) {
                return Response.json({ success: false, message: "This key has been disabled by the Administrator." }, { headers: { "Access-Control-Allow-Origin": "*" } });
            }

            // 🔒 SINGLE-DEVICE HARDWARE LOCK CHECK
            if (kData.single_device === true) {
                if (!clientDeviceFp) {
                    return Response.json({ success: false, message: "Security Error: Device fingerprint missing." }, { headers: { "Access-Control-Allow-Origin": "*" } });
                }

                const isUnbound = !kData.bound_device || kData.bound_device === 'UNBOUND';
                const neverClaimed = !kData.claimed_at || kData.claimed_at === 0;

                // First-time activation ONLY: Bind hardware fingerprint & lock fixed countdown timer
                if (isUnbound && neverClaimed) {
                    const duration = kData.duration_ms || Math.max(0, kData.expires - kData.created);
                    const fixedExpiry = now + duration;

                    await kvSet(env, keyPath, {
                        bound_device: clientDeviceFp,
                        claimed_at: now,
                        expires: fixedExpiry
                    });

                    return Response.json({ 
                        success: true, 
                        expires: fixedExpiry, 
                        key: keyToVerify,
                        single_device: true,
                        message: "Key activated and locked to this device." 
                    }, { headers: { "Access-Control-Allow-Origin": "*" } });
                }

                // Subsequent checks/refreshes: Verify same device, never reset timer
                if (kData.bound_device !== clientDeviceFp) {
                    return Response.json({ 
                        success: false, 
                        message: "Access Denied: This key is already used and locked to another device." 
                    }, { headers: { "Access-Control-Allow-Origin": "*" } });
                }
            }

            // Account for Time Freeze credits if admin paused timers
            const extraPausedTime = Math.max(0, (sys?.total_paused_time || 0) - (kData.pause_sync || 0));
            const effectiveExpiry = kData.expires + extraPausedTime;

            if (kData.created < killEpoch || now > effectiveExpiry) {
                await kvDelete(env, keyPath);
                return Response.json({ success: false, message: "Institutional key has expired." }, { headers: { "Access-Control-Allow-Origin": "*" } });
            }

            return Response.json({ success: true, expires: effectiveExpiry, key: keyToVerify }, { headers: { "Access-Control-Allow-Origin": "*" } });
        }

        return Response.json({ success: false, message: "Unknown action." }, { status: 400 });
    } catch (err) {
        return Response.json({ success: false, message: "Server Error: " + err.message, error: err.message }, { status: 500, headers: { "Access-Control-Allow-Origin": "*" } });
    }
}
