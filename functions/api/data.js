// Use 'onRequest' to handle both POST requests and CORS OPTIONS preflight
export async function onRequest(context) {
    const { request } = context;

    // 1. INSTANT CORS PREFLIGHT (Prevents browser Status 0 errors)
    if (request.method === "OPTIONS") {
        return new Response(null, {
            status: 204,
            headers: {
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
                "Access-Control-Allow-Headers": "Content-Type",
            },
        });
    }

    // Reject non-POST requests to prevent generic 405 routing glitches
    if (request.method !== "POST") {
        return Response.json({ success: false, message: `Method ${request.method} not allowed. Send a POST request.` }, { 
            status: 405, 
            headers: { "Access-Control-Allow-Origin": "*" } 
        });
    }

    try {
        const input = await request.json();
        const action = input.action;
        const params = input.params || {};
        // 🔥 FIX 1: Force Uppercase to prevent fatal GET body crashes
        const method = (input.method || 'GET').toUpperCase(); 
        const payload = input.payload || null;

        if (!action) {
            return Response.json({ success: false, message: "Invalid Vault Request: Missing action variable" }, { headers: { "Access-Control-Allow-Origin": "*" } });
        }

        const PW_API = "https://api.penpencil.co";
        const PW_GATE = "https://pw-api-gate.penpencil.co";
        
         
        let targetUrl = "";
        let isDirectFetch = false; 
        let isBeeProxy = false; 


        // --- THE SECRET DICTIONARY ---
        switch (action) {
             case 'pw_v2_list': 
                targetUrl = `${PW_API}/v2/batches/634bd315ed7a360018558283/subject/${params.subjectId}/contents?tag=${params.tagId}&contentType=videos&page=1`;
                isDirectFetch = false; 
                break;
                       // 🎯 STUDYBEEPRO SIGNATURE EXTRACTOR
                        // 🎯 STUDYBEEPRO EXTRACTORS
            case 'pw_sp_sig': 
                targetUrl = `https://pw.studybeepro.in/api/get-video-url?batchId=${params.batchId}&subjectId=${params.subjectSlug}&childId=${params.schId}&videoId=${params.videoId}`; 
                isBeeProxy = true; // Route to your new Cloudflare Bee file
                break;
                
            case 'pw_sp_otp': 
                targetUrl = `https://pw.studybeepro.in/api/get-otp?kid=${params.kid}`; 
                isBeeProxy = true; // Route to your new Cloudflare Bee file
                break;

            // 答 BATCH & SYSTEM MAPS
            case 'pw_btch_dtl': targetUrl = `${PW_API}/v3/batches/${params.batchId}/details`; 
                isDirectFetch = true;
                break;
            case 'pw_tchr_dtl': targetUrl = `${PW_API}/v1/batches/${params.batchId}/${params.teacherId}/teacher-details`; break;
            case 'pw_topics': targetUrl = `${PW_API}/batch-service/v1/batch-tags/${params.batchId}/topics?page=${params.page}&batchSubjectIds=${params.subjectIds}`; break;
            case 'pw_sub_topics': targetUrl = `${PW_API}/batch-service/v1/batch-tags/${params.batchId}/subject/${params.subjectId}/topics?page=${params.page}&batchTagType=${params.tagType || ''}&limit=${params.limit}`; break;
            case 'pw_res_topics': targetUrl = `${PW_API}/batch-service/v1/batch-tags/${params.batchId}/topics?page=1&batchSubjectIds=${params.subjectIds}`; break;

            // 套 SCHEDULES & DVR STREAMS
            case 'pw_tdy_sch': targetUrl = `${PW_API}/v2/batches/${params.batchId}/todays-schedule?batchId=${params.batchId}`; break;
            case 'pw_wkly_sch': targetUrl = `${PW_API}/v2/batches/${params.batchId}/weekly-schedules?batchId=${params.batchId}&startDate=${params.startDate}&endDate=${params.endDate}&page=${params.page}`; break;
            case 'pw_sch_cntnt': targetUrl = `${PW_API}/batch-service/v3/batch-subject-schedules/${params.batchId}/subject/${params.subjectId}/contents?skip=${params.skip}&limit=${params.limit}&contentType=${params.contentType}&contentFilter=ALL&tagId=${params.tagId}`; break;
            case 'pw_sch_dtl': targetUrl = `${PW_API}/v1/batches/${params.batchId}/subject/${params.subjectId}/schedule/${params.scheduleId}/schedule-details`; break;
            case 'pw_slides': targetUrl = `${PW_API}/v1/batches/${params.batchId}/subject/${params.subjectId}/schedule/${params.scheduleId}/slides`; break;
            case 'pw_notes': targetUrl = `${PW_API}/v1/batches/${params.batchId}/subject/${params.subjectId}/schedule/${params.scheduleId}/notes`; break;
            case 'get-video-url': targetUrl = `${PW_API}/v1/batches/634bd315ed7a360018558283/subject/${params.subjectId}/schedule/${params.scheduleId}/schedule-details`; break;
           
            // 統 EXAMS, TESTS, AND DPPS
            case 'pw_test_strt': targetUrl = `${PW_API}/v3/test-service/tests/${params.testId}/start-test?batchId=634bd315ed7a360018558283&exerciseId=${params.testId}&testSource=${params.testSource}&type=${params.type}&batchScheduleId=${params.scheduleId}&subjectId=${params.subjectId}`; break;
            case 'pw_dpp_lst': targetUrl = `${PW_API}/v3/test-service/tests/new-dpp-list?page=${params.page}&batchId=${params.batchId}&batchSubjectId=${params.subjectId}&chapterId=${params.chapterId}&dppType=ALL&limit=${params.limit}`; break;
            case 'pw_test_lst': targetUrl = `${PW_API}/v3/test-service/tests?testType=All&testStatus=All&attemptStatus=All&batchId=${params.batchId}&isSubjective=false&isPurchased=true&limit=${params.limit}`; break;
            case 'pw_test_map': targetUrl = `${PW_API}/v3/test-service/tests/user-test-student-mapping-list`; break;

            // 町 CHAT SYSTEM & POLLS
            case 'pw_vid_cmnts': targetUrl = `${PW_API}/v1/comments/${params.schId}?isPinned=true&limit=20&lastSeenId=${params.lastSeenId || ''}`; break;
            case 'pw_chat_get': targetUrl = `${PW_API}/v1/conversation/${params.conversationId}/chat?limit=${params.limit}&lastSeenId=${params.lastSeenId || ''}`; break;
            case 'pw_chat_post': targetUrl = `${PW_API}/v1/conversation/${params.conversationId}/chat`; break;
            case 'pw_poll_actv': targetUrl = `${PW_API}/v2/poll/entity/${params.scheduleId}/active-poll`; break;
            case 'pw_poll_vote': targetUrl = `${PW_API}/v2/poll/upvote-poll`; break;

            // 訣 COMMUNITY FEED FEEDS
            case 'pw_com_chnl': targetUrl = `${PW_GATE}/v3/community/channels/batch/${params.batchId}`; break;
            case 'pw_com_posts': targetUrl = `${PW_GATE}/v3/community/posts/v2?channelId=${params.channelId}&page=${params.page}&timestamp=${params.timestamp}`; break;
            case 'pw_com_create': targetUrl = `${PW_GATE}/v3/community/posts`; break;
            case 'pw_com_react': targetUrl = `${PW_GATE}/v3/community/posts/${params.postId}/reactions`; break;
            case 'pw_com_views': targetUrl = `${PW_GATE}/v3/community/posts/${params.postId}/views`; break;
            case 'pw_com_cmnts': targetUrl = `${PW_API}/v1/comments/${params.postId}?type=${params.type}&limit=${params.limit}&skip=${params.skip}`; break;
            case 'pw_com_cmnt_mk': targetUrl = `${PW_API}/v1/comments`; break;

            // 側 STUDENT PROFILE HOOKS
            case 'pw_usr_prof': targetUrl = `${PW_API}/student-engagement-core/private/v1/gamification/user/profile`; break;
            case 'pw_tch_prof': targetUrl = `${PW_GATE}/v3/community/users/profile?teacherId=${params.teacherId}`; break;
            case 'pw_notifs': targetUrl = `${PW_API}/v1/batches/${params.batchId}/announcement?page=${params.page}&limit=${params.limit}`; break;
            
            default: 
                return Response.json({ success: false, message: `Secure Endpoint Not Mapped for action: ${action}` }, { headers: { "Access-Control-Allow-Origin": "*" } });
        }

        let response;
        let httpStatus = 200;

        // 🔥 FIX 2: 9-Second Cloudflare Kill Switch
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 9000);

        try {
            if (isDirectFetch) {
                response = await fetch(targetUrl, {
                    method: method, 
                    headers: {
                        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                        "Accept": "application/json"
                    },
                    body: payload && method !== 'GET' ? (typeof payload === 'string' ? payload : JSON.stringify(payload)) : undefined,
                    signal: controller.signal
                });
                 } else if (isBeeProxy) {
            // 🚀 ROUTE INTERNALLY TO YOUR NEW CLOUDFLARE BEE PROXY
            const urlObj = new URL(request.url);
            const cloudflareBeeUrl = `${urlObj.origin}/api/bee`;
            
            response = await fetch(cloudflareBeeUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ target_url: targetUrl, method: method })
            });
                                    

            } else {
                // Attach target_url and method directly to the URL like the old system
                const proxyUrl = `https://pwproxy.studyparcham.in/?target_url=${encodeURIComponent(targetUrl)}&method=${method}`;
                
                const fetchOptions = {
                    method: 'POST',
                    headers: { 
                        'Content-Type': 'application/json',
                        // Spoof a real browser to prevent Cloudflare from blocking worker-to-worker requests
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
                    },
                    signal: controller.signal
                };

                // Only attach a body if there is a payload (prevents GET body crashes)
                if (payload) {
                    fetchOptions.body = typeof payload === 'string' ? payload : JSON.stringify(payload);
                }

                response = await fetch(proxyUrl, fetchOptions);
            }

            
            clearTimeout(timeoutId);

            httpStatus = response.status;
            let text = await response.text();
            let cleanJson;

            // --- BULLETPROOF JSON PARSER & ERROR REPORTER ---
            try {
                cleanJson = JSON.parse(text);
                
                if (cleanJson && cleanJson.data && typeof cleanJson.data === 'string' && cleanJson.data.startsWith('{')) {
                    try { cleanJson.data = JSON.parse(cleanJson.data); } catch(e){}
                }
                
                cleanJson.httpStatus = httpStatus;
                
                return Response.json(cleanJson, { headers: { "Access-Control-Allow-Origin": "*" } });

            } catch (parseError) {
                const start = text.indexOf('{');
                const end = text.lastIndexOf('}');
                
                if (start !== -1 && end !== -1) {
                    try {
                        cleanJson = JSON.parse(text.substring(start, end + 1));
                        cleanJson.httpStatus = httpStatus;
                        return Response.json(cleanJson, { headers: { "Access-Control-Allow-Origin": "*" } });
                    } catch (fallbackError) {
                        return Response.json({ 
                            success: false, 
                            message: "Failed to parse API response as JSON.", 
                            httpStatus: httpStatus,
                            rawResponse: text.substring(0, 300) 
                        }, { headers: { "Access-Control-Allow-Origin": "*" } });
                    }
                } else {
                    return Response.json({ 
                        success: false, 
                        message: "API returned non-JSON format (Likely HTML error page).", 
                        httpStatus: httpStatus, 
                        rawResponse: text.substring(0, 300) 
                    }, { headers: { "Access-Control-Allow-Origin": "*" } });
                }
            }

        } catch (fetchError) {
            // 🔥 Catch the 9-second timeout safely
            if (fetchError.name === 'AbortError') {
                 return Response.json({ 
                    success: false, 
                    message: "Cloudflare Worker Timeout: Target API took too long to respond.", 
                    httpStatus: 504 
                }, { headers: { "Access-Control-Allow-Origin": "*" } });
            }
            throw fetchError; // Send other crashes down to the main error handler
        }

    } catch (error) {
        // Core execution crash
        return Response.json({ 
            success: false, 
            message: "Vault Processing Error", 
            error: error.message 
        }, { status: 500, headers: { "Access-Control-Allow-Origin": "*" } });
    }
    // 🔥 FIX 3: Removed the extra curly brace here that was crashing everything!
}
