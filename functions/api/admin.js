// ==========================================
// API: admin.js (Executive Control Center - 100% Cloudflare KV)
// ==========================================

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

function generateSecureString(length = 6) {
    return crypto.randomUUID().replace(/-/g, '').substring(0, length).toUpperCase();
}

export async function onRequest(context) {
    const { request, env } = context;

    if (request.method === "OPTIONS") {
        return new Response(null, { headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" } });
    }
    if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405 });

    try {
        const input = await request.json();
        const ADMIN_PASS = "spsfuthu";

        if (input.secret !== ADMIN_PASS) {
            return Response.json({ success: false, message: "Unauthorized Request." }, { status: 403, headers: { "Access-Control-Allow-Origin": "*" } });
        }

        const now = Date.now();
        const validPlatforms = ['pw', 'nt', 'mj'];
        const platform = validPlatforms.includes((input.platform || '').toLowerCase()) ? input.platform.toLowerCase() : 'pw';
        const targetPlatform = validPlatforms.includes((input.targetPlatform || '').toLowerCase()) ? input.targetPlatform.toLowerCase() : platform;

        if (input.action === 'verify_admin') {
            return Response.json({ success: true, message: "Access Granted." }, { headers: { "Access-Control-Allow-Origin": "*" } });
        }

        // --- 1. PLATFORM TOGGLE LOGIC ---
        if (input.action === 'toggle_system') {
            const hours = parseFloat(input.hours) || 0;
            const expiresAt = hours > 0 ? now + Math.round(hours * 60 * 60 * 1000) : 4102444800000; 

            const sys = (await kvGet(env, `settings/system_${targetPlatform}`)) || {};
            sys.status = input.state;
            sys.expires = expiresAt;

            await kvSet(env, `settings/system_${targetPlatform}`, sys);
            const timeMsg = input.state === 'OFF' ? (hours > 0 ? ` for ${hours} hours.` : ` permanently.`) : '';
            return Response.json({ success: true, message: `Gatekeeper for /${targetPlatform} is now ${input.state}${timeMsg}` }, { headers: { "Access-Control-Allow-Origin": "*" } });
        }

        // --- 2. TIME FREEZE LOGIC ---
        if (input.action === 'freeze_time') {
            const sys = (await kvGet(env, `settings/system_${targetPlatform}`)) || {};
            
            if (input.state === 'PAUSE') {
                if (sys.is_paused) return Response.json({ success: false, message: "Timers are already frozen for this platform." }, { headers: { "Access-Control-Allow-Origin": "*" } });
                sys.is_paused = true;
                sys.pause_start = now;
                await kvSet(env, `settings/system_${targetPlatform}`, sys);
                return Response.json({ success: true, message: `Timers successfully FROZEN for /${targetPlatform}. Student keys will not expire.` }, { headers: { "Access-Control-Allow-Origin": "*" } });
            } 
            
            if (input.state === 'RESUME') {
                if (!sys.is_paused) return Response.json({ success: false, message: "Timers are not currently frozen." }, { headers: { "Access-Control-Allow-Origin": "*" } });
                const duration = now - (sys.pause_start || now);
                sys.total_paused_time = (sys.total_paused_time || 0) + duration;
                sys.is_paused = false;
                sys.pause_start = 0;
                await kvSet(env, `settings/system_${targetPlatform}`, sys);
                return Response.json({ success: true, message: `Timers RESUMED for /${targetPlatform}. Paused time automatically credited to all keys.` }, { headers: { "Access-Control-Allow-Origin": "*" } });
            }
        }

        // --- 3. MINT INSTITUTIONAL / SINGLE-DEVICE KEY ---
        if (input.action === 'generate_manual') {
            const prefix = targetPlatform.toUpperCase();
            const isSingleDevice = input.lockType !== 'multi'; // Defaults to Single-Device Lock
            const tag = isSingleDevice ? '1DEV' : 'VIP';
            const newKey = (input.customKey || '').trim() || (`${prefix}-${tag}-${generateSecureString(6)}`);
            
            const hours = parseFloat(input.hours) || 24;
            const durationMs = Math.round(hours * 60 * 60 * 1000);
            const sys = (await kvGet(env, `settings/system_${targetPlatform}`)) || {};

            await kvSet(env, `keys_${targetPlatform}/${newKey}`, { 
                created: now, 
                expires: now + durationMs, 
                duration_ms: durationMs,
                platform: targetPlatform, 
                type: 'manual',
                single_device: isSingleDevice,
                bound_device: 'UNBOUND',
                claimed_at: 0,
                disabled: false,
                pause_sync: (sys.total_paused_time || 0) 
            });

            const modeText = isSingleDevice ? 'Single-Device (1 User)' : 'Multi-Device';
            return Response.json({ 
                success: true, 
                message: `${modeText} Key minted for /${targetPlatform} (${hours}h)`, 
                key: newKey, 
                hours: hours 
            }, { headers: { "Access-Control-Allow-Origin": "*" } });
        }

        // --- 4. REVOKE KEY ACROSS ALL PLATFORMS ---
        if (input.action === 'delete_key') {
            const targetKey = (input.targetKey || '').trim();
            if (!targetKey) return Response.json({ success: false, message: "Missing Target Key." }, { headers: { "Access-Control-Allow-Origin": "*" } });
            
            if (input.killType === 'soft') {
                let found = false;
                for (const plt of validPlatforms) {
                    const kData = await kvGet(env, `keys_${plt}/${targetKey}`);
                    if (kData) {
                        kData.disabled = true;
                        await kvSet(env, `keys_${plt}/${targetKey}`, kData);
                        found = true;
                    }
                }
                return Response.json({ 
                    success: found, 
                    message: found ? `Key disabled across portals.` : `Key not found.` 
                }, { headers: { "Access-Control-Allow-Origin": "*" } });
            } else {
                for (const plt of validPlatforms) {
                    await kvDelete(env, `keys_${plt}/${targetKey}`);
                }
                return Response.json({ success: true, message: `License '${targetKey}' permanently terminated.` }, { headers: { "Access-Control-Allow-Origin": "*" } });
            }
        }

        // --- 5. GLOBAL KILL SWITCH ---
        if (input.action === 'kill_all') {
            await kvSet(env, 'settings/kill_epoch', { epoch: now });
            return Response.json({ success: true, message: "OVERRIDE ACCEPTED. All active sessions wiped." }, { headers: { "Access-Control-Allow-Origin": "*" } });
        }

        return Response.json({ success: false, message: "Unknown command issued." }, { headers: { "Access-Control-Allow-Origin": "*" } });
    } catch (err) {
        return Response.json({ success: false, message: "Backend System Failure: " + err.message, error: err.message }, { status: 500, headers: { "Access-Control-Allow-Origin": "*" } });
    }
}
