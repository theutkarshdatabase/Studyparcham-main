// ==========================================================
// STUDYPARCHAM PREMIUM ENGINE (Smart Classes & Original Vercel PDF)
// ==========================================================

const SP_PROXY = 'https://ntproxy.studyparcham.in/api/v1/proxy'; 
const FALLBACK_IMG = "https://i.ibb.co/dJbZq97B/2671188-1-logo.jpg";

const API = {
    OVERVIEW: 'https://course.nexttoppers.com/course/course-details',
    CONTENT: 'https://course.nexttoppers.com/course/all-content',
    MEDIA: 'https://course.nexttoppers.com/course/content-details'
};

// 🚨 STRICT VIP HEADERS
const NT_HEADERS = {
    'accept': 'application/json, text/plain, */*',
    'app_id': '1770981347',
    'authorization': 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjoyNzg1NDU2LCJhcHBfaWQiOiIxNzcwOTgxMzQ3IiwiZGV2aWNlX2lkIjoiNGJhYjg0M2YtNGIzMi00MzRiLTkxNDAtN2M4MjY2ZTY1NzA0IiwicGxhdGZvcm0iOiIzIiwidXNlcl90eXBlIjoxLCJpYXQiOjE3ODQ4NzIwMDMsImV4cCI6MTc4NzQ2NDAwM30.dKIUUFsRxbORUGVZ-6VQEGTxxnoQvA7hAK8gs1w-6Ls',
    'content-type': 'application/json',
    'origin': 'https://nexttoppers.com',
    'platform': '3',
    'referer': 'https://nexttoppers.com/',
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    'user_id': '682065',
    'version': '1'
};

let currentCourseId = null;
let folderHistory = [];
window.masterBatches = [];
window.mediaRegistry = {}; 

// ==========================================
// 🛡️ CRYPTOGRAPHIC HEADERS (FOR CLOUDFLARE VAULT)
// ==========================================
async function getSPHeaders() {
    const time = Math.floor(Date.now() / 1000).toString();
    const secret = "SP_VAULT_MASTER_KEY_2026"; 
    const encoder = new TextEncoder();
    const data = encoder.encode(time + secret);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const signature = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    
    return {
        'Content-Type': 'application/json',
        'X-SP-Time': time,
        'X-SP-Signature': signature
    };
}

// ==========================================
// 🚀 PROXY FETCHER
// ==========================================
async function engineFetch(targetUrl, methodToTry, payload = null) {
    try {
        const reqBody = { target_url: targetUrl, method: methodToTry, headers: NT_HEADERS };
        if (payload && methodToTry === 'POST') reqBody.payload = payload;

        const response = await fetch(SP_PROXY, {
            method: 'POST', 
            headers: { 'Content-Type': 'application/json', 'app_id': NT_HEADERS.app_id, 'authorization': NT_HEADERS.authorization, 'user_id': NT_HEADERS.user_id, 'platform': NT_HEADERS.platform, 'version': NT_HEADERS.version },
            body: JSON.stringify(reqBody)
        });
        
        const text = await response.text();
        try {
            const jsonStart = text.indexOf('{');
            const jsonEnd = text.lastIndexOf('}');
            if (jsonStart !== -1 && jsonEnd !== -1) {
                return JSON.parse(text.substring(jsonStart, jsonEnd + 1));
            }
        } catch(e) {}
        return null;
    } catch (e) { return null; }
}

// ==========================================
// 🕒 UTILITIES & OLD DOWNLOAD LOGIC RESTORED
// ==========================================
function extractMediaUrl(mediaObj) {
    let mediaUrl = mediaObj.file_url || "";
    let downloadUrls = mediaObj.download_urls || "";
    
    if (!mediaUrl && downloadUrls && downloadUrls !== '""') {
        try {
            const videoSources = typeof downloadUrls === 'string' ? JSON.parse(downloadUrls) : downloadUrls;
            if (videoSources && videoSources.length > 0) {
                mediaUrl = videoSources[videoSources.length - 1].url;
            }
        } catch(e) { console.error("URL Parse Error:", e); }
    }
    return mediaUrl;
}

function formatIST(unixSeconds) {
    let sec = parseInt(unixSeconds);
    if (!sec || isNaN(sec) || sec <= 0) return "Time not set";
    const date = new Date(sec * 1000);
    return date.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
}

function getTimeDiffStr(unixSeconds) {
    let sec = parseInt(unixSeconds);
    if (!sec || isNaN(sec) || sec <= 0) return "Soon";
    
    const now = Date.now();
    const target = sec * 1000;
    const diff = target - now;
    
    if (diff <= 0) return "Waiting to start"; 
    
    const h = Math.floor(diff / (1000 * 60 * 60));
    const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function getEnrolledBatches() { return JSON.parse(localStorage.getItem('nt_enrolled') || '[]'); }

window.enrollBatch = function(id, event) {
    event.stopPropagation();
    let enrolled = getEnrolledBatches();
    if(!enrolled.includes(id)) {
        enrolled.push(id);
        localStorage.setItem('nt_enrolled', JSON.stringify(enrolled));
        window.handleSearch(); 
        if(document.getElementById('my-batches-section').style.display === 'block') window.renderMyBatches();
        alert("Success! You are now enrolled in this batch.");
    }
}

// ==========================================
// 1. BATCH LOADER & UI
// ==========================================
window.addEventListener('DOMContentLoaded', () => {
    const container = document.getElementById('new-batches');
    if (container) container.innerHTML = '<div class="text-center w-100 py-5" style="grid-column: 1/-1;"><i class="fas fa-circle-notch fa-spin fa-2x text-primary"></i><p class="mt-2 text-muted" style="font-weight: 600;">Loading Master Database...</p></div>'; 
    loadLocalBatches();
});

async function loadLocalBatches() {
    try {
        const response = await fetch('all_batches.json');
        const rawData = await response.json();
        
        window.masterBatches = rawData.map(batch => ({
            id: batch.course_id,
            title: batch.batch_name,
            thumb: batch.thumbnail && batch.thumbnail.trim() !== "" ? batch.thumbnail : FALLBACK_IMG,
            price: parseFloat(batch.price),
            mrp: parseFloat(batch.mrp)
        }));

        const loader = document.getElementById('loaderContainer'); 
        if(loader) loader.style.opacity = '0';

        window.handleSearch(); 
    } catch (error) {
        document.getElementById('new-batches').innerHTML = '<div class="text-center w-100 py-5" style="grid-column: 1/-1; color: #ef4444; font-weight: bold;">Failed to load batches. Ensure all_batches.json is uploaded.</div>';
    }
}

function getBatchCardHtml(batch) {
    const isEnrolled = getEnrolledBatches().includes(batch.id);
    const btnHtml = isEnrolled 
        ? `<button class="adv-btn adv-btn-primary" onclick="openCourse(${batch.id})"><i class="fas fa-layer-group"></i> Explore Batch</button>`
        : `<button class="adv-btn adv-btn-gold" onclick="enrollBatch(${batch.id}, event)"><i class="fas fa-lock-open"></i> Enroll Now - ₹${batch.price}</button>`;

    return `
        <div class="adv-card animate-slide-up">
            <div class="adv-thumb-wrapper"><img src="${batch.thumb}" onerror="this.src='${FALLBACK_IMG}'"></div>
            <div class="adv-card-content">
                <h3 class="adv-title" title="${batch.title}">${batch.title}</h3>
                <div style="margin-top: auto;">
                    ${isEnrolled ? '<div class="adv-price" style="font-size:14px; margin-bottom:15px; color:#10b981;"><i class="fas fa-check-circle me-1"></i> Enrolled</div>' : `<div class="adv-price">₹${batch.price}</div>`}
                    ${btnHtml}
                </div>
            </div>
        </div>`;
}

window.handleSearch = function() {
    const term = document.getElementById('search-input').value.toLowerCase();
    const container = document.getElementById('new-batches');
    let searchHtml = "";
    window.masterBatches.filter(b => b.title.toLowerCase().includes(term)).forEach(b => { searchHtml += getBatchCardHtml(b); });
    container.innerHTML = searchHtml || `<div class="text-center w-100 py-5" style="grid-column: 1/-1;"><p style="color: var(--text-muted); font-weight: 600;">No batches found matching "${term}".</p></div>`;
}

window.renderMyBatches = function() {
    const container = document.getElementById('my-batches-container');
    const enrolledIds = getEnrolledBatches();
    const enrolledBatches = window.masterBatches.filter(b => enrolledIds.includes(b.id));
    
    if(enrolledBatches.length === 0) {
        container.innerHTML = `<div class="text-center w-100 py-5" style="grid-column: 1/-1;"><i class="fas fa-folder-open fa-3x mb-3 text-muted"></i><p style="color: var(--text-muted); font-weight: 600;">You haven't enrolled in any batches yet.</p><button class="adv-btn adv-btn-primary mt-3" style="max-width: 250px; margin: 0 auto;" onclick="showSection('home-section')">Browse Premium Courses</button></div>`;
        return;
    }
    
    let html = "";
    enrolledBatches.forEach(b => { html += getBatchCardHtml(b); });
    container.innerHTML = html;
}

window.openCourse = async function(courseId) {
    currentCourseId = courseId;
    const courseData = window.masterBatches.find(b => b.id == courseId);
    
    document.getElementById('main-app').style.display = 'none';
    document.getElementById('detail-view').style.display = 'block';
    document.getElementById('course-title').innerText = courseData ? courseData.title : 'Course Details';
    
    const overviewContainer = document.getElementById('overview');
    overviewContainer.innerHTML = '<div class="text-center py-5"><i class="fas fa-circle-notch fa-spin fa-2x text-primary"></i><p class="mt-2" style="color: var(--text-muted);">Fetching Course Details...</p></div>';

    window.scrollTo(0, 0);
    
    // Switch to Overview Tab by default
    document.querySelectorAll('.tab-btn')[0].click();
    
    // 1. Fetch Smart Classes
    try { loadSmartClasses(courseId); } catch(e) {}
    
    // 2. Fetch VOD Folders
    folderHistory = [{ id: "0", name: "Root Folder" }];
    try { fetchFolderContent("0"); } catch(e) {}

    // 3. Fetch Overview
    try {
        const data = await engineFetch(API.OVERVIEW, 'POST', { course_id: String(courseId), parent_id: "0" });
        if (data && data.success && data.data && data.data.length > 0) {
            const overview = data.data.find(d => d.type === 'overview');
            if (overview && overview.data) {
                const details = overview.data.find(l => l.layout_type === 'details');
                if (details && details.layout_data && details.layout_data[0]) {
                    const realDesc = details.layout_data[0].description;
                    overviewContainer.innerHTML = `<div class="overview-content">${realDesc || 'No description provided.'}</div>`;
                    return; 
                }
            }
        }
        overviewContainer.innerHTML = '<p style="color: var(--text-muted); font-weight: 600;">No overview available for this batch.</p>';
    } catch(e) {
        overviewContainer.innerHTML = '<p class="text-danger">Failed to load overview.</p>';
    }
}

window.closeCourse = function() { 
    document.getElementById('detail-view').style.display = 'none'; 
    document.getElementById('main-app').style.display = 'block'; 
}

// ==========================================
// 2. SMART CLASSES ENGINE (Sections UI)
// ==========================================
window.loadSmartClasses = async function(courseId) {
    document.getElementById('section-live').style.display = 'none';
    document.getElementById('section-upcoming').style.display = 'none';
    document.getElementById('section-completed').style.display = 'block'; 
    
    document.getElementById('smart-live-container').innerHTML = '';
    document.getElementById('smart-upcoming-container').innerHTML = '';
    document.getElementById('smart-completed-container').innerHTML = `
        <div class="text-center py-5">
            <i class="fas fa-circle-notch fa-spin fa-2x text-primary"></i>
            <p class="mt-3 text-muted" style="font-weight: 700;">Syncing Classes...</p>
        </div>`;

    const categories = [
        { type: 1, container: 'smart-live-container', wrapper: 'section-live' },
        { type: 0, container: 'smart-upcoming-container', wrapper: 'section-upcoming' },
        { type: 2, container: 'smart-completed-container', wrapper: 'section-completed' }
    ];

    await Promise.all(categories.map(cat => fetchAndRenderCategory(courseId, cat)));
};

async function fetchAndRenderCategory(courseId, cat) {
    const container = document.getElementById(cat.container);
    const wrapper = document.getElementById(cat.wrapper);
    if(!container || !wrapper) return; 

    try {
        const headers = await getSPHeaders();
        const response = await fetch('https://classes.studyparcham.workers.dev/', {
            method: 'POST',
            headers: headers,
            body: JSON.stringify({ course_id: String(courseId), type: String(cat.type), page: "1", limit: "50" })
        });
        
        const json = await response.json();
        const dataList = json.data || [];

        if (dataList.length === 0) {
            wrapper.style.display = 'none';
            if (cat.type === 2) { 
                container.innerHTML = `<div class="text-center py-4"><p class="text-muted" style="font-weight:600;">No completed classes found.</p></div>`;
                wrapper.style.display = 'block';
            }
            return;
        }

        wrapper.style.display = 'block';
        let html = '';

        dataList.forEach((item, idx) => {
            // 🔴 FIX 1: Strictly use video_id as the primary contentId
            const contentId = item.video_id || item.id; 
            const safeTitle = encodeURIComponent(item.title || "Class");
            const thumb = item.thumbnail || FALLBACK_IMG;
            
            // 🔴 FIX 2: Capture the ready file_url directly from the API response
            const readyUrl = item.file_url || extractMediaUrl(item);
            
            window.mediaRegistry[contentId] = {
                url: readyUrl,
                vType: parseInt(item.video_type || 0),
                fileType: parseInt(item.file_type || 0),
                chatNode: item.chat_node || ""
            };

            let rawSeconds = parseInt(item.live_from || 0);
            let timeStr = getTimeDiffStr(rawSeconds);
            let dateString = formatIST(rawSeconds);

            let btnHtml = '';
            let tagHtml = '';
            
            if (cat.type === 1) { 
                tagHtml = '<span class="adv-tag tag-live-now"><i class="fas fa-circle" style="font-size: 8px; margin-right: 4px;"></i>LIVE NOW</span>';
                btnHtml = `<button class="adv-btn adv-btn-danger" onclick="executeMediaAction('${contentId}', '${safeTitle}', true, this, false)"><i class="fas fa-satellite-dish"></i> Join Live 🔴</button>`;
            } 
            else if (cat.type === 0) { 
                tagHtml = `<span class="adv-tag tag-scheduled">🕒 SCHEDULED</span>`;
                btnHtml = `<button class="adv-btn adv-btn-outline" style="color: #f59e0b; border-color: #f59e0b;" disabled><i class="fas fa-bell"></i> Starts in ${timeStr}</button>`;
            } 
            else if (cat.type === 2) { 
                tagHtml = '<span class="adv-tag tag-recorded" style="background: rgba(16, 185, 129, 0.1); color: var(--primary); border: 1px solid var(--primary);">✅ COMPLETED</span>';
                // Forces Completed Classes to route to the Player 
                btnHtml = `<button class="adv-btn adv-btn-primary" onclick="executeMediaAction('${contentId}', '${safeTitle}', false, this, true)"><i class="fas fa-play-circle"></i> Watch Recording</button>`;
            }

            html += `
            <div class="adv-folder-item animate-slide-up" style="animation-delay: ${idx * 0.05}s;">
                <img src="${thumb}" class="adv-item-thumb" onerror="this.src='${FALLBACK_IMG}'">
                <div class="adv-item-info">
                    <h5 class="adv-item-title" title="${item.title}">${item.title} ${tagHtml}</h5>
                    <small style="color: var(--primary); font-weight:600; font-size: 12px;"><i class="far fa-clock"></i> Scheduled For: ${dateString}</small>
                </div>
                <div class="adv-item-actions">${btnHtml}</div>
            </div>`;
        });

        container.innerHTML = html;

    } catch (e) {
        if (cat.type === 2) { 
            container.innerHTML = `<div class="text-center py-4 text-danger font-weight-bold"><i class="fas fa-exclamation-triangle me-2"></i> Failed to load classes. Please refresh.</div>`;
        } else {
            wrapper.style.display = 'none';
        }
    }
}

// ==========================================
// 3. VOD STUDY CONTENT FOLDERS (Original Restored)
// ==========================================
window.fetchFolderContent = async function(folderId) {
    const listDiv = document.getElementById('content-list');
    listDiv.innerHTML = "<div class='text-center py-5'><i class='fas fa-circle-notch fa-spin fa-2x text-primary'></i><p class='mt-3' style='color: var(--text-muted); font-weight: 600;'>Syncing Vault...</p></div>";
    
    const navDiv = document.getElementById('folder-nav');
    if (navDiv) {
        navDiv.innerHTML = folderHistory.length > 1 
            ? `<button style="background:transparent; border:none; color:var(--primary); font-weight:700; cursor:pointer; padding:0; display:flex; align-items:center; gap:8px; margin-bottom:15px; font-size: 14px; transition: 0.3s;" onmouseover="this.style.opacity=0.8" onmouseout="this.style.opacity=1" onclick="folderHistory.pop(); fetchFolderContent(folderHistory[folderHistory.length-1].id);"><i class="fas fa-arrow-left"></i> Go Back</button> <h5 style="color: var(--text-main); font-weight:800; display: flex; align-items: center; gap: 8px;"><i class="fas fa-folder-open" style="color: #f59e0b;"></i> ${folderHistory[folderHistory.length-1].name}</h5>` 
            : "";
    }

    const payload = { course_id: String(currentCourseId), folder_id: String(folderId), is_free: "", keyword: "", limit: "1000", page: "1", parent_course_id: "0" };
    const data = await engineFetch(API.CONTENT, 'POST', payload);
    listDiv.innerHTML = "";
    
    let items = [];
    if (data && data.data) {
        if (Array.isArray(data.data)) items = data.data;
        else if (Array.isArray(data.data.list)) items = data.data.list;
    }

    if(items.length === 0) { 
        listDiv.innerHTML = `<div class="text-center py-5"><i class="fas fa-folder-open fa-3x mb-3" style="color: var(--border-color);"></i><p style="color: var(--text-muted); font-size: 16px; font-weight: 600;">Folder is empty.</p></div>`; 
        return; 
    }

    let html = '';

    items.forEach((item, idx) => {
        const type = (item.type || "").toLowerCase();
        const d = item.data || {};
        const isFolder = type === 'folder' || type === 'subject' || type === 'chapter';
        const isTest = type === 'test' || type === 'quiz';
        
        const safeTitle = encodeURIComponent(item.title || "Untitled");
        const encodedTitleForFn = (item.title || "Untitled").replace(/'/g, "\\'");
        const thumb = item.thumbnail || d.thumbnail || FALLBACK_IMG;
        const contentId = d.id || item.entity_id || item.id;

        let vType = parseInt(item.video_type || d.video_type || 0);
        let fileType = parseInt(item.file_type || d.file_type || 0);
        let isVideo = type === 'video' || fileType === 2 || vType === 3;

        // Save to Instant Registry
        window.mediaRegistry[contentId] = {
            url: extractMediaUrl(d),
            vType: vType,
            fileType: fileType,
            chatNode: ""
        };

        let rawSeconds = parseInt(item.live_from || d.live_from || item.created_at || d.created_at || 0);
        let dateString = formatIST(rawSeconds);
        let timeStr = getTimeDiffStr(rawSeconds);
        
        let isCurrentlyLive = (parseInt(item.is_live) === 1 || parseInt(d.is_live) === 1 || parseInt(item.live_status) === 1 || parseInt(d.live_status) === 1 || parseInt(item.live_status) === 2);

        let liveTag = ''; let btnText = ''; let btnIcon = '';
        let routeToLiveHTML = false; let isBtnDisabled = false;

        if (vType === 3) {
            if (isCurrentlyLive) {
                liveTag = ' <span class="adv-tag tag-live-now"><i class="fas fa-circle" style="font-size: 8px; margin-right: 4px;"></i>LIVE NOW</span>';
                btnText = 'Join Live'; btnIcon = "fa-satellite-dish"; routeToLiveHTML = true; 
            } else {
                liveTag = ` <span class="adv-tag tag-scheduled">🕒 SCHEDULED</span>`;
                btnText = `Starts in ${timeStr}`; btnIcon = "fa-lock"; routeToLiveHTML = false; isBtnDisabled = true;
            }
        } else if (isVideo) {
            liveTag = ' <span class="adv-tag tag-recorded">RECORDED</span>';
            btnText = 'Watch Recording'; btnIcon = "fa-play-circle"; routeToLiveHTML = false; 
        } else {
            btnText = 'Open Content'; btnIcon = "fa-external-link-alt";
        }

        let badgeText = isFolder ? 'Folder' : (routeToLiveHTML ? 'Live Session' : (isVideo ? 'Video' : (isTest ? 'Test' : 'Document')));
        let dateHtml = rawSeconds > 0 ? `<div style="margin-top: 6px;"><small style="color: var(--primary); font-weight:600; font-size:12px;"><i class="far fa-clock"></i> Scheduled: ${dateString}</small></div>` : "";

        let actionHtml = '';
        if (isFolder) {
            actionHtml = `<button class="adv-btn adv-btn-primary" onclick="folderHistory.push({id:'${contentId}', name:'${encodedTitleForFn}'}); fetchFolderContent('${contentId}');"><i class="fas fa-folder-open"></i> Open Folder</button>`;
        } else if (isBtnDisabled) {
            actionHtml = `<button class="adv-btn adv-btn-outline" disabled><i class="fas ${btnIcon}"></i> ${btnText}</button>`;
        } else {
            let btnClassToUse = routeToLiveHTML ? "adv-btn-danger" : "adv-btn-primary";
            actionHtml = `<button class="adv-btn ${btnClassToUse}" onclick="executeMediaAction('${contentId}', '${safeTitle}', ${routeToLiveHTML}, this, false)"><i class="fas ${btnIcon}"></i> ${btnText}</button>`;
        }
        
        html += `
            <div class="adv-folder-item animate-slide-up" style="animation-delay: ${idx * 0.05}s;">
                <img src="${thumb}" class="adv-item-thumb" onerror="this.src='${FALLBACK_IMG}'">
                <div class="adv-item-info">
                    <h5 class="adv-item-title" title="${item.title}">${item.title}${liveTag}</h5>
                    <span style="background: var(--bg-color); border: 1px solid var(--border-color); color: var(--text-muted); font-size: 11px; padding: 4px 10px; border-radius: 6px; font-weight:700; display:inline-block; margin-top:4px;">${badgeText}</span>
                    ${dateHtml}
                </div>
                <div class="adv-item-actions">${actionHtml}</div>
            </div>`;
    });
    listDiv.innerHTML = html;
}

// ==========================================
// 4. HYBRID MEDIA ROUTER (Original Logic + ID/URL Dispatch)
// ==========================================
window.executeMediaAction = async function(contentId, title, forceLiveRoute, btnElement, forcePlayerRoute = false) {
    const safeTitle = encodeURIComponent(decodeURIComponent(title));
    const mediaData = window.mediaRegistry[contentId] || {};

    let fileType = parseInt(mediaData.fileType || 0);
    let videoType = parseInt(mediaData.vType || 0);
    let chatNode = mediaData.chatNode || "";
    let mediaUrl = mediaData.url || "";

    let isDocument = fileType === 3 || fileType === 1 || mediaUrl.toLowerCase().endsWith('.pdf');

    // --- 🛡️ LOGIC 1: PDF/DOCUMENT ROUTER (Uses Original Vercel Safe API) ---
    if (isDocument) {
        const orgHtml = btnElement ? btnElement.innerHTML : "";
        if(btnElement) {
            btnElement.innerHTML = '<i class="fas fa-circle-notch fa-spin"></i> Opening...';
            btnElement.disabled = true;
        }

        try {
            const CUSTOM_BACKEND_URL = `https://ntproxy.studyparcham.in/api/content-details`;
            const exactApiUrl = `${CUSTOM_BACKEND_URL}?content_id=${contentId}&course_id=${currentCourseId}`;
            
            const response = await fetch(exactApiUrl, {
                method: 'GET',
                headers: NT_HEADERS
            });
            
            const data = await response.json();
            
            if(btnElement) {
                btnElement.innerHTML = orgHtml;
                btnElement.disabled = false;
            }

            if (data && data.success && data.data && data.data.file_url) {
                window.open(data.data.file_url, '_blank');
                return;
            }
            
            if (mediaUrl) {
                window.open(mediaUrl, '_blank');
                return;
            }
            
            alert("No valid document URL found.");
        } catch(e) {
            if(btnElement) { btnElement.innerHTML = orgHtml; btnElement.disabled = false; }
            alert("Failed to fetch document link from backend.");
            console.error("PDF Fetch Error:", e);
        }
        return;
    }

    // --- 🚀 LOGIC 2: INSTANT VIDEO ROUTER ---
    // RESTORED OLD LOGIC: Validates media existence before continuing
    if (!mediaUrl && !forceLiveRoute && !forcePlayerRoute) { 
        alert("No playable media URL found in the folder data."); 
        return; 
    }

    // 🔴 FIX 3: Safely format the URL to send it to the player/live pages
    let urlParam = mediaUrl ? `&url=${encodeURIComponent(mediaUrl)}` : '';

    if (forceLiveRoute || (videoType === 3 && !forcePlayerRoute)) {
        window.open(`live.html?title=${safeTitle}&node=${chatNode}&videoId=${contentId}&courseId=${currentCourseId}${urlParam}`, '_blank');
        return;
    }

    // --- 🎬 LOGIC 3: RECORDED VIDEO ROUTER ---
    if (videoType === 1 || mediaUrl.includes('youtube.com') || mediaUrl.includes('youtu.be')) {
        let ytId = mediaUrl.includes('v=') ? mediaUrl.split('v=')[1].substring(0, 11) : mediaUrl.split('youtu.be/')[1].substring(0, 11);
        window.open(`https://www.youtube.com/watch?v=${ytId}`, '_blank');
    } else {
        window.open(`player.html?title=${safeTitle}&videoId=${contentId}&courseId=${currentCourseId}${urlParam}`, '_blank');
    }
}
