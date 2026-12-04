// Telemetry is optional and must never break scanning: if scan-metrics.js is
// missing, blocked or fails to load, every call below is a no-op instead of a
// ReferenceError. begin() returns an object rather than null because the scan
// handler merges measured stages onto the handle.
//
// index.html loads scan-metrics.js first, so the real implementation is
// normally already on window when this runs. When it is not, say so once: a
// silent no-op is how timings go missing for weeks without anyone noticing.
function noTelemetry() {
  console.warn('[Scanner] scan-metrics.js did not load: capture and startup timings will not be recorded');
  return { begin: () => ({}), report: () => {} };
}

const scanMetrics = window.scanMetrics || noTelemetry();

// Inject SVG electric border filters IMMEDIATELY
(function() {
    if (document.getElementById('electric-filters-injected')) return;
    const svgContainer = document.createElement('div');
    svgContainer.id = 'electric-filters-injected';
    svgContainer.innerHTML = `<!-- SVG Electric Border Filters -->
<svg class="svg-filters" width="0" height="0">
    <defs>
        <filter id="turbulent-displace-gold" x="-50%" y="-50%" width="200%" height="200%">
            <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="3" seed="1" result="noise1">
                <animate attributeName="baseFrequency" values="0.02;0.04;0.02" dur="3s" repeatCount="indefinite"/>
            </feTurbulence>
            <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="2" result="noise2">
                <animate attributeName="baseFrequency" values="0.04;0.06;0.04" dur="2.5s" repeatCount="indefinite"/>
            </feTurbulence>
            <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="3" result="noise3">
                <animate attributeName="baseFrequency" values="0.06;0.08;0.06" dur="2s" repeatCount="indefinite"/>
            </feTurbulence>
            <feComposite in="noise1" in2="noise2" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="combined1"/>
            <feComposite in="combined1" in2="noise3" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="combinedNoise"/>
            <feDisplacementMap in="SourceGraphic" in2="combinedNoise" scale="15" xChannelSelector="R" yChannelSelector="G"/>
        </filter>
        <filter id="turbulent-displace-silver" x="-50%" y="-50%" width="200%" height="200%">
            <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="3" seed="4" result="noise1">
                <animate attributeName="baseFrequency" values="0.02;0.04;0.02" dur="3s" repeatCount="indefinite"/>
            </feTurbulence>
            <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="5" result="noise2">
                <animate attributeName="baseFrequency" values="0.04;0.06;0.04" dur="2.5s" repeatCount="indefinite"/>
            </feTurbulence>
            <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="6" result="noise3">
                <animate attributeName="baseFrequency" values="0.06;0.08;0.06" dur="2s" repeatCount="indefinite"/>
            </feTurbulence>
            <feComposite in="noise1" in2="noise2" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="combined1"/>
            <feComposite in="combined1" in2="noise3" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="combinedNoise"/>
            <feDisplacementMap in="SourceGraphic" in2="combinedNoise" scale="15" xChannelSelector="R" yChannelSelector="G"/>
        </filter>
        <filter id="turbulent-displace-bronze" x="-50%" y="-50%" width="200%" height="200%">
            <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="3" seed="7" result="noise1">
                <animate attributeName="baseFrequency" values="0.02;0.04;0.02" dur="3s" repeatCount="indefinite"/>
            </feTurbulence>
            <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="8" result="noise2">
                <animate attributeName="baseFrequency" values="0.04;0.06;0.04" dur="2.5s" repeatCount="indefinite"/>
            </feTurbulence>
            <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="9" result="noise3">
                <animate attributeName="baseFrequency" values="0.06;0.08;0.06" dur="2s" repeatCount="indefinite"/>
            </feTurbulence>
            <feComposite in="noise1" in2="noise2" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="combined1"/>
            <feComposite in="combined1" in2="noise3" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="combinedNoise"/>
            <feDisplacementMap in="SourceGraphic" in2="combinedNoise" scale="15" xChannelSelector="R" yChannelSelector="G"/>
        </filter>
    </defs>
</svg>`;
    document.documentElement.insertBefore(svgContainer.firstChild, document.documentElement.firstChild);
})();

document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
        // Remove active class from all tabs and content
        document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        
        // Add active class to clicked tab
        tab.classList.add('active');
        const tabId = tab.dataset.tab + '-tab';
        document.getElementById(tabId).classList.add('active');
    });
});

// Drop Zone
const dropZone = document.getElementById('drop-zone');
const imageInput = document.getElementById('image-input');
const preview = document.getElementById('preview');
const previewImg = document.querySelector('#preview img');
const clearBtn = document.getElementById('clear-btn');
const scanOptions = document.querySelector('.scan-options'); // class, not id
const identifyBtn = document.getElementById('identify-btn');

let currentImage = null;

// Click to browse
if (dropZone) {
    dropZone.addEventListener('click', () => imageInput.click());
}
if (imageInput) {
    imageInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleFile(e.target.files[0]);
        }
    });
}

// Drag and drop
if (dropZone) {
    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('dragover');
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('dragover');
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
        if (e.dataTransfer.files.length > 0) {
            handleFile(e.dataTransfer.files[0]);
        }
    });
}

function handleFile(file) {
    if (!file.type.startsWith('image/')) {
        alert(t('Please upload an image file'));
        return;
    }
    
    currentImage = file;
    const reader = new FileReader();
    reader.onload = (e) => {
        previewImg.src = e.target.result;
        preview.classList.remove('hidden');
        scanOptions.classList.remove('hidden');
        dropZone.classList.add('hidden');
    };
    reader.readAsDataURL(file);
}

clearBtn?.addEventListener('click', () => {
    currentImage = null;
    imageInput.value = '';
    preview?.classList.add('hidden');
    scanOptions?.classList.add('hidden');
    dropZone?.classList.remove('hidden');
    document.getElementById('scan-result').innerHTML = '';
});

// Identify card button
identifyBtn?.addEventListener('click', () => {
    if (currentImage) {
        scanBtn?.click();
    }
});

function getAuthToken() {
    return authToken || sessionStorage.getItem('access_token') || null;
}

// --- Session management (access token in memory + short-lived sessionStorage;
// --- durable login lives in the httpOnly refresh cookie the server sets) ---
let authToken = null;

// Who is signed in, and whether the Admin entry belongs in their menu. The
// server gates every /api/admin route on the flag; this only shapes the UI.
let currentUserId = null;
let currentUserIsAdmin = false;

function setAdminAvailability(isAdmin, userId) {
    currentUserIsAdmin = !!isAdmin;
    if (userId !== undefined) currentUserId = userId ?? null;
    for (const id of ['user-admin-section', 'user-admin-divider']) {
        const el = document.getElementById(id);
        if (el) el.style.display = currentUserIsAdmin ? '' : 'none';
    }
}

function setAuthToken(token) {
    authToken = token || null;
    if (authToken) {
        sessionStorage.setItem('access_token', authToken);
    } else {
        sessionStorage.removeItem('access_token');
    }
}

// One-time migration: drop tokens persisted by the old localStorage scheme
localStorage.removeItem('auth_token');

// Map of ptcg_id -> total quantity owned (per logged-in user). Cached after
// first load; invalidated on login/logout and after adding a card. Declared
// here because token refresh (below) can run before the rest of the file.
let ownedQtyMap = null;
// newest stored capture/cut per ptcg_id, filled from the same collection fetch
let ownedShotsMap = null;

// The frame the scan result on screen was produced from: the raw capture path
// (when the server stored one) and the card cut (a path, or the browser's inline
// crop). It travels to the add-collection form so the stored item remembers the
// user's own capture. Deliberately per-result: an add must never inherit the
// photo of whatever was scanned before it.
let lastScanFrame = null;

// What a scan result says about its own photos: the paths the server wrote when
// it stored the capture, otherwise the inline images this frame produced. Shots
// never fall back to another scan's files — that is how a row ended up showing
// the previous card.
function scanShots(data) {
    return {
        scan: data.scan_image_path || data.scan_data_url || null,
        crop: data.crop_image_path || data.crop_data_url || null,
    };
}

// The same pair for a review row, which keeps the small copies: it is stored in
// localStorage, where the add-sized images do not fit.
function queueRowShots(data) {
    return {
        scan: data.scan_image_path || data.scan_thumb_data_url || null,
        crop: data.crop_image_path || data.crop_thumb_data_url || null,
    };
}
// What the match gate proposed for the scan on screen, sent with the add so the
// server can write a label beside the stored frame (see _write_scan_label):
// accepted, corrected and picked-by-hand are three labels on one image, and the
// only ground truth real captures have. `second` is the nearest card that is not
// the same one, so a corrected label can say whether the floor or the lead lost
// the capture.
let lastScanProposal = null;

// The card the gate ranked next, and its score. Both go into the label: the
// score alone cannot prove whether a margin rejection cost the capture, the id
// can (it is the card the user actually filed, or it is not).
function runnerUp(candidates, topId) {
    const base = (id) => String(id || '').replace(/^de_/, '');  // EN/DE prints are one card
    let best = null;
    for (const candidate of candidates || []) {
        if (base(candidate.id) === base(topId)) continue;
        const score = candidate.similarity ?? candidate.score ?? 0;
        if (!best || score > best.score) best = { id: candidate.id, score };
    }
    return best ? { id: best.id, similarity: +(best.score * 100).toFixed(1) } : null;
}

// Frame and proposal for a review-queue row: the row records the scan it was cut
// from, so its label describes that frame rather than whatever the camera saw last.
window.queueScanFrame = (item) => {
    if (!item.scan) return null;
    const second = runnerUp(item.candidates, item.id);
    return { scan: item.scan, crop: item.crop,
        proposal: { id: item.id, similarity: +((item.score || 0) * 100).toFixed(1),
                    secondId: second?.id ?? null, second: second?.similarity ?? null } };
};

// Non-blocking toast — native alert() halts JS until dismissed, which stalls
// re-renders (e.g. the binder rebuild after adding a card).
function showToast(message, ms = 2500) {
    let toast = document.getElementById('app-toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'app-toast';
        toast.className = 'app-toast hidden';
        document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.remove('hidden');
    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(() => toast.classList.add('hidden'), ms);
}

let refreshInFlight = null;

async function refreshAccessToken() {
    // Deduplicate concurrent refreshes (several tabs' fetches can 401 at once)
    if (!refreshInFlight) {
        refreshInFlight = (async () => {
            try {
                const response = await fetch('/api/auth/refresh', { method: 'POST', credentials: 'same-origin' });
                if (!response.ok) return false;
                const data = await response.json();
                setAuthToken(data.access_token);
                ownedQtyMap = null; ownedShotsMap = null;  // fresh session -> refresh owned counts
                if (data.user?.username) {
                    localStorage.setItem('username', data.user.username);
                    updateUserInfo(data.user.username);
                }
                if (data.user) setAdminAvailability(data.user.is_admin, data.user.id);
                return true;
            } catch {
                return false;
            } finally {
                refreshInFlight = null;
            }
        })();
    }
    return refreshInFlight;
}

// Global fetch wrapper: attach the bearer token to API calls, pick up silently
// renewed tokens (X-Renew-Access-Token), and retry once via /refresh on 401.
const nativeFetch = window.fetch.bind(window);
window.fetch = async function (input, init = {}) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const isApi = url.includes('/api/');
    const requestInit = { credentials: 'same-origin', ...init };

    if (isApi && !url.includes('/api/auth/')) {
        const token = getAuthToken();
        if (token) {
            const headers = new Headers(requestInit.headers || {});
            if (!headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);
            requestInit.headers = headers;
        }
    }

    let response = await nativeFetch(input, requestInit);

    const renewed = response.headers.get('X-Renew-Access-Token');
    if (renewed) setAuthToken(renewed);

    if (isApi && !url.includes('/api/auth/') && response.status === 401) {
        if (await refreshAccessToken()) {
            const token = getAuthToken();
            const headers = new Headers(requestInit.headers || {});
            if (token) headers.set('Authorization', `Bearer ${token}`);
            requestInit.headers = headers;
            response = await nativeFetch(input, requestInit);
        } else {
            setAuthToken(null);
        }
    }
    return response;
};

function requireAuth() {
    const token = getAuthToken();
    if (!token) {
        loadLanguagePreference();
        const modal = document.getElementById('login-modal');
        if (modal) {
            modal.classList.remove('hidden');
        }
        return false;
    }
    return token;
}

async function verifyAuth(token) {
    if (!token) return false;
    try {
        const response = await nativeFetch('/api/auth/me', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        return response.ok;
    } catch (error) {
        return false;
    }
}

// Close modal handlers
document.querySelectorAll('[data-close="true"]').forEach(btn => {
    btn.addEventListener('click', (e) => {
        const modal = e.target.closest('.modal');
        if (modal) {
            modal.classList.add('hidden');
        }
    });
});

// Close on outside click
document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.classList.add('hidden');
        }
    });
});

// Auth tab switching
document.querySelectorAll('.auth-tab').forEach(tab => {
    tab.addEventListener('click', () => {
        const formType = tab.dataset.auth;
        document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
        tab.classList.add('active');
        document.getElementById(`${formType}-form`).classList.add('active');
    });
});

// Login form handler (Enter key and button click both submit the form)
async function handleLoginSubmit(e) {
    e.preventDefault();
    const username = document.getElementById('login-username')?.value?.trim();
    const password = document.getElementById('login-password')?.value;
    const errorEl = document.getElementById('login-error');
    const submitBtn = document.getElementById('login-btn');

    if (!username || !password) {
        if (errorEl) errorEl.textContent = 'Please fill in all fields';
        return;
    }

    if (submitBtn) submitBtn.disabled = true;
    try {
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        if (response.ok) {
            const data = await response.json();
            setAuthToken(data.access_token);
            ownedQtyMap = null; ownedShotsMap = null;  // fresh session -> refresh owned counts
            const uname = data.user?.username || data.username;
            if (uname) localStorage.setItem('username', uname);
            if (data.user?.preferred_language) setPreferredLanguage(data.user.preferred_language);
            setAdminAvailability(data.user?.is_admin, data.user?.id);
            updateUserInfo(uname);
            document.getElementById('login-modal')?.classList.add('hidden');
            document.getElementById('login-password').value = '';
            if (errorEl) errorEl.textContent = '';
            // Re-initialize app to load collection for logged-in user
            initializeApp();
        } else {
            const error = await response.json().catch(() => ({}));
            if (errorEl) errorEl.textContent = error.detail || 'Login failed';
        }
    } catch (error) {
        if (errorEl) errorEl.textContent = 'Network error';
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

document.getElementById('login-form')?.addEventListener('submit', handleLoginSubmit);

// Register form handler
async function handleRegisterSubmit(e) {
    e.preventDefault();
    const username = document.getElementById('register-username')?.value?.trim();
    const email = document.getElementById('register-email')?.value?.trim();
    const password = document.getElementById('register-password')?.value;
    const errorEl = document.getElementById('register-error');
    const submitBtn = document.getElementById('register-btn');

    if (!username || !email || !password) {
        if (errorEl) errorEl.textContent = 'Please fill in all fields';
        return;
    }

    if (submitBtn) submitBtn.disabled = true;
    try {
        const response = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, email, password })
        });

        if (response.ok) {
            const data = await response.json();
            setAuthToken(data.access_token);
            ownedQtyMap = null; ownedShotsMap = null;  // fresh session -> refresh owned counts
            const uname = data.user?.username || data.username;
            if (uname) localStorage.setItem('username', uname);
            if (data.user?.preferred_language) setPreferredLanguage(data.user.preferred_language);
            setAdminAvailability(data.user?.is_admin, data.user?.id);
            updateUserInfo(uname);
            document.getElementById('login-modal')?.classList.add('hidden');
            if (errorEl) errorEl.textContent = '';
            initializeApp();
        } else {
            const error = await response.json().catch(() => ({}));
            if (errorEl) errorEl.textContent = error.detail || 'Registration failed';
        }
    } catch (error) {
        if (errorEl) errorEl.textContent = 'Network error';
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

document.getElementById('register-form')?.addEventListener('submit', handleRegisterSubmit);

// A guest has no session, so the account actions a signed-in user gets are
// no-ops there: "Sign Out" and a password prompt for a password that does not
// exist. Guests get the way back into the login modal instead.
function setAccountMenuSignedIn(signedIn) {
    const show = (id, visible) => {
        const el = document.getElementById(id);
        if (el) el.style.display = visible ? '' : 'none';
    };
    show('user-signin', !signedIn);
    show('user-change-password', signedIn);
    show('user-signout-divider', signedIn);
    show('user-signout-section', signedIn);
}

function updateUserInfo(username) {
    const statusEl = document.getElementById('user-status');
    const dropdownUsername = document.querySelectorAll('.user-dropdown .username');
    if (statusEl && username) {
        statusEl.innerHTML = `<span class="status-dot"></span><span class="username">${username}</span>`;
    }
    dropdownUsername.forEach(el => { el.textContent = username || 'Guest'; });
    setAccountMenuSignedIn(!!getAuthToken());
}

// --- Preferred card language (user setting) -------------------------------
// Stored in localStorage so the add-to-collection form can pre-select it
// instantly; synced with the server on login and via the header picker.
function getPreferredLanguage() {
    return localStorage.getItem('preferred_language') || 'EN';
}

function setPreferredLanguage(lang) {
    localStorage.setItem('preferred_language', lang || 'EN');
    const picker = document.getElementById('lang-pref');
    if (picker && picker.value !== lang) picker.value = lang;
}

function bindLanguagePicker() {
    const picker = document.getElementById('lang-pref');
    if (!picker || picker.dataset.bound) return;
    picker.dataset.bound = '1';
    picker.addEventListener('change', async () => {
        const lang = picker.value;
        setPreferredLanguage(lang);
        try {
            const response = await nativeFetch('/api/auth/me/language', {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${getAuthToken()}`
                },
                body: JSON.stringify({ preferred_language: lang })
            });
            if (response.ok) {
                const user = await response.json();
                setPreferredLanguage(user.preferred_language);
                showToast(t('Card language set to {language}', { language: user.preferred_language }));
            } else {
                showToast(t('Could not save language setting'));
            }
        } catch {
            showToast(t('Could not save language setting'));
        }
    });
}

async function loadLanguagePreference() {
    // Fetch from /api/auth/me so returning users get their saved setting;
    // show the header picker only while signed in.
    const picker = document.getElementById('lang-pref');
    const token = getAuthToken();
    if (!picker) return;
    if (!token) {
        // no-op
        picker.style.display = 'none';
        return;
    }
    try {
        const response = await nativeFetch('/api/auth/me', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.ok) {
            const user = await response.json();
            setPreferredLanguage(user.preferred_language || 'EN');
            setAdminAvailability(user.is_admin, user.id);
        }
    } catch { /* keep localStorage value on network failure */ }
    picker.value = getPreferredLanguage();
    picker.style.display = '';
}



const scanBtn = document.getElementById('scan-btn');

// ── Browser-side scanner ──────────────────────────────────────────
// Corner-model detection (a port of quickdraw.cards' neural-scanner) and
// perceptual-hash matching run locally in this page.
//   identifyWithConsensus(video)  camera capture: samples a short burst and
//                                 accepts a card only when the frames agree on
//                                 the region and the identity is corroborated.
//   analyseFrame(source)          one frame (an uploaded image); asks the
//                                 server fingerprint before accepting a weak
//                                 match.
// Both return { detection, candidates, cropCanvas, nearMiss } or { noCard: true };
// the caller falls back to the cloud /api/scan when the local index has no match.

// A camera stream that has not produced a decoded frame yet paints black. At
// best that hashes to nonsense and at worst the server gate refuses the black
// crop at distance 0.294, which reads as "not a card" for a card that is right
// there. A 16x16 probe is enough to tell a blank frame from a dark photo.
function isBlankFrame(canvas) {
  try {
    const probe = document.createElement('canvas');
    probe.width = 16; probe.height = 16;
    const ctx = probe.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(canvas, 0, 0, 16, 16);
    const data = ctx.getImageData(0, 0, 16, 16).data;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] || data[i + 1] || data[i + 2]) return false;
    }
    return true;
  } catch (e) {
    return false;   // a probe must never break a scan
  }
}

window.__cardScanner = {
  detector: null,
  matcher: null,
  ready: false,
  loading: null,

  init() {
    if (this.loading) return this.loading;
    // Startup is timed from navigation start: performance.now() already counts
    // the document, the CSS and this script, so the row's boot_ms is the wait
    // before the browser got here and total_ms is time-to-scanner-ready.
    const startup = scanMetrics.begin();
    this.loading = (async () => {
      try {
        const tModules = performance.now();
        const [detMod, hashMod] = await Promise.all([
          import('/static/js/card-quickdraw.js'),
          import('/static/js/perceptual-hash.js'),
        ]);
        startup.modules_ms = performance.now() - tModules;
        this.detector = new detMod.PokemonCardDetector();
        this.matcher = new hashMod.PerceptualHashMatcher();
        // Transfer and parse are timed apart: over a LAN the download of the
        // index can be quick while JSON.parse of the two metadata bodies blocks
        // the main thread for hundreds of ms on a tablet; only one is worth fixing.
        const tFetch = performance.now();
        const [idsRes, metaRes, packedRes] = await Promise.all([
          fetch('/static/card-ids.json'),
          fetch('/static/cards_meta.json'),
          // The hash index as one binary blob, packed by scripts/
          // pack_hash_index.py. It stays optional: without it the scanner still
          // detects and crops, the capture falls through to the cloud, and the
          // JSON index is read instead.
          fetch('/static/card-hashes.bin').catch(() => null),
        ]);
        const [idsBody, metaBody] = await Promise.all([idsRes.text(), metaRes.text()]);
        const packedBody = packedRes && packedRes.ok ? await packedRes.arrayBuffer() : null;
        startup.index_fetch_ms = performance.now() - tFetch;
        // Per response, not one sum with an all-or-nothing fallback: the static
        // server sends Content-Length, and a single response without it used to
        // undercount the others instead of falling back just for itself.
        const sizeOf = (res, fallback) => Number(res && res.headers.get('content-length')) || fallback;
        startup.bytes = sizeOf(idsRes, idsBody.length)
          + sizeOf(metaRes, metaBody.length)
          + sizeOf(packedRes, packedBody ? packedBody.byteLength : 0);
        const tParse = performance.now();
        const ids = JSON.parse(idsBody);
        const meta = JSON.parse(metaBody);
        startup.json_parse_ms = performance.now() - tParse;
        // Hydrate by id, not by array position: card-ids.json and
        // cards_meta.json are the same length but not in the same order (and
        // disagree on set-code case, e.g. sv10 vs SV10), so zipping them by
        // index showed the wrong card name and thumbnail for tens of thousands
        // of entries — the hash still matched, but the answer was mislabelled.
        // English and German prints of one card share set+number, so keying by
        // that alone let the English row shadow every German one: `de_sv07-077`
        // resolved to "Meditite" with the English artwork, and the German name
        // ("Meditie") never appeared anywhere in the UI. Keep them apart by the
        // image path the row was built from.
        const tIndex = performance.now();
        const byKey = new Map();
        for (const m of meta) {
            const isGerman = /\/german_cards\//.test(m.image || '');
            const k = `${isGerman ? 'de_' : ''}${m.set}-${m.number}`.toLowerCase();
            if (!byKey.has(k)) byKey.set(k, m);
        }
        const lookup = (id) => {
            const k = id.toLowerCase();
            // German index ids are "de_<set>-<n>" while meta stores them
            // unprefixed, so a plain key miss does not mean the card is unknown.
            return byKey.get(id) || byKey.get(k) ||
                (k.startsWith("de_") ? byKey.get(k.slice(3)) : undefined);
        };
        let packedCards = 0;
        if (packedBody) {
          try { packedCards = this.matcher.loadPackedIndex(packedBody); }
          catch (e) { console.warn('[Scanner] packed hash index unusable, reading the JSON index:', e); }
        }
        // Only the fallback has to read and pack 40k hash strings; the blob
        // already carries the words and the ids in the same order.
        let hashes = null;
        if (!packedCards) {
          const res = await fetch('/static/card-hashes.json').catch(() => null);
          const body = res && res.ok ? await res.text().catch(() => '') : '';
          // The fallback's 4.9 MB belongs in the same total: summing before this
          // fetch made exactly the runs without a usable blob look 4.9 MB lighter.
          startup.bytes += sizeOf(res, body.length);
          try { hashes = body ? JSON.parse(body) : {}; }
          catch (e) { hashes = {}; }
        }
        this.matcher.loadIndex(ids.map((id) => {
          const m = lookup(id);
          return {
          id,
          name: m?.name || id,
          set: m?.set,
          number: m?.number,
          rarity: m?.rarity,
          image: m?.image,
          hash: hashes ? (hashes[id] || null) : null,
        };
        }));
        startup.index_ms = performance.now() - tIndex;
        const tModel = performance.now();
        await this.detector.loadModel();
        startup.model_ms = performance.now() - tModel;
        this.ready = true;
        console.log('[Scanner] Browser-side detector + hash index ready');
        scanMetrics.report(startup, { kind: 'startup', outcome: 'ready' });
      } catch (e) {
        console.warn('[Scanner] Browser-side init failed; cloud-only mode:', e);
        this.ready = false;
        // A device that never becomes ready is the most useful startup row
        // there is: it explains a scanner that silently fell back to the cloud.
        scanMetrics.report(startup, { kind: 'startup', outcome: 'failed' });
      }
    })();
    return this.loading;
  },

  // Detect a card in the source element (canvas/img). Returns the OBB
  // detection with the highest confidence, or null.
  async detect(source) {
    const detections = await this.detectAll(source);
    return detections[0] || null;
  },

  // Every quad the corner model proposed, best-scored first (card-quickdraw
  // returns up to three). The live view needs them all: the top-scored quad is
  // not always the card — a face closer to the lens outranks the card behind
  // it — and looking only at [0] is what left the viewfinder stuck on a face.
  async detectAll(source) {
    if (!this.ready) return [];
    const detections = await this.detector.detect(source);
    if (!detections) return [];
    return Array.isArray(detections) ? detections : [detections];
  },

  // Ask the server's fingerprint matcher whether the crop is a card at all.
  // Its distances separate what the hash cannot: on the same data/scans crops,
  // real cards measured 0.06-0.12 and face crops 0.30-0.33. One strict cutoff
  // and no slack: the band above it was a guess, made before any refused crop
  // had been measured, and it could only let unmeasured crops through.
  // Returns a verdict ({ok, distance, id, name, crop, cropDataUrl}) rather than
  // a bare boolean so a refusal can be explained on screen instead of vanishing.
  // `prefer` is the card this frame's hash put first; see the fetch below.
  async confirmWithServer(canvas, prefer) {
    const started = performance.now();
    const verdict = await this._serverGate(canvas, prefer);
    verdict.ms = performance.now() - started;   // the burst sums it as gate_ms
    return verdict;
  },

  // Fold one gate's parts into the burst totals. A capture can pay the gate twice
  // (a consensus attempt that was refused, then a single-hit retry), so these are
  // summed exactly like gate_ms and stay comparable with it.
  _addGateParts(metrics, verdict) {
    // A local accept never calls the gate: its verdict carries no parts, and
    // its row correctly has nothing to say about the gate's stages.
    if (!verdict || !verdict.parts) return;
    const parts = verdict.parts;
    for (const key of GATE_PARTS) metrics[key] += parts[key] || 0;
    // A gate that never answered has no split, and one such gate leaves the
    // whole burst's net/server unknown rather than partial: a fraction would
    // read as the total, and 0 read as a zero-ms gate and pulled the medians.
    for (const key of GATE_SPLIT_PARTS) {
      metrics[key] = metrics[key] == null || parts[key] == null
        ? null : metrics[key] + parts[key];
    }
  },

  async _serverGate(canvas, prefer) {
    // Never upload a blank crop: the server can only answer with a far distance,
    // and that refusal says nothing about whether a card was there.
    // Where the gate's time actually goes. One number cannot say whether a
    // multi-second gate was the tablet encoding a JPEG, the upload and server
    // compute, or reading the answer back, so record each apart.
    // Only an answered request has a split; these stay null until it does.
    const parts = { ...gateZeros(), gate_server_ms: null, gate_net_ms: null };
    if (isBlankFrame(canvas)) return { ok: false, reason: 'blank-crop', parts };
    try {
      const tEncode = performance.now();
      const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.92));
      parts.gate_encode_ms = performance.now() - tEncode;
      const body = new FormData();
      body.append('image', blob, 'crop.jpg');
      // `limit` tells the server which cutoff this gate applies, so it stores
      // and returns exactly the crops the browser will refuse.
      // `prefer` is this frame's top hash hit. Two cards can print the same
      // fingerprint distance, and taking the first of those named a different
      // printing than the hash had picked (0.015165 vs 0.015276, both 0.015).
      const query = `top_k=1&limit=${MAX_SERVER_DISTANCE}` +
                    (prefer ? `&prefer=${encodeURIComponent(prefer)}` : '');
      // fetch resolves on the response headers, so this covers the upload, the
      // server's matcher and the TTFB of its answer all at once; the server's
      // own share arrives in the body and is split out below.
      const tUpload = performance.now();
      const response = await fetch(
        `/api/quickdraw/match?${query}`,
        { method: 'POST', body });
      parts.gate_upload_ms = performance.now() - tUpload;
      if (!response.ok) return { ok: true, reason: 'server-unavailable', parts };
      const tParse = performance.now();
      const data = await response.json();
      parts.gate_parse_ms = performance.now() - tParse;
      // What the server said it spent on this request, and what is left of the
      // upload/TTFB bucket once that is out: the real network share. Measured
      // per request because taking it from per-stage medians would subtract two
      // different populations. A request that never answered keeps both null,
      // so it counts as a gate that paid without a split, not as a 0 ms stage.
      if (data.server_ms != null) {
        parts.gate_server_ms = Number(data.server_ms) || 0;
        parts.gate_net_ms = Math.max(0, parts.gate_upload_ms - parts.gate_server_ms);
      }
      const top = (data.candidates && data.candidates[0]) || null;
      if (!top) return { ok: false, reason: 'no-candidate', parts,
                         crop: data.refused_crop || null };
      const distance = Number(top.distance);
      const ok = distance <= MAX_SERVER_DISTANCE;
      const verdict = { ok, distance, id: top.id, name: top.name, parts,
                        crop: data.refused_crop || null };
      if (!ok) {
        // Show the exact crop that was judged: a distance alone cannot tell a
        // soft card from a face, but its shape and border can.
        try { verdict.cropDataUrl = canvas.toDataURL('image/jpeg', 0.8); } catch (e) {}
        console.warn('[Scanner] server gate refused card crop', verdict);
      }
      return verdict;
    } catch (e) {
      return { ok: true, reason: 'offline', parts };  // offline: do not block scanning
    }
  },

  _grabFrame(video) {
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    return canvas;
  },

  // quickdraw's sameCardRegion: two quads show the same card when their centres
  // and sizes agree to within a fraction of the card's own size. A moving card,
  // a hand sweeping past, or the model jumping to a face all fail this.
  _sameRegion(a, b) {
    if (!a || !b || a.length < 4 || b.length < 4) return false;
    const box = q => {
      const xs = q.map(p => Number(p[0]) || 0), ys = q.map(p => Number(p[1]) || 0);
      const x0 = Math.min(...xs), x1 = Math.max(...xs);
      const y0 = Math.min(...ys), y1 = Math.max(...ys);
      return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
    };
    const A = box(a), B = box(b);
    const ref = Math.min(Math.min(A.w, A.h), Math.min(B.w, B.h));
    if (ref <= 0) return false;
    return Math.hypot(A.cx - B.cx, A.cy - B.cy) <= ref * REGION_TOLERANCE &&
           Math.abs(A.w - B.w) <= Math.max(A.w, B.w) * REGION_TOLERANCE &&
           Math.abs(A.h - B.h) <= Math.max(A.h, B.h) * REGION_TOLERANCE;
  },

  // quickdraw's appearanceDistance: the fraction of hash bits that differ.
  _appearanceDistance(a, b) {
    if (!a || !b) return 1;
    let diff = 0;
    const n = Math.min(a.length, b.length);
    for (let i = 0; i < n; i++) if (a[i] !== b[i]) diff++;
    return diff / n;
  },

  // Sample the live video and accept a card only when the frames agree. Three
  // sources decide: the burst (same region and same appearance across frames),
  // the hash index, and the server fingerprint.
  async identifyWithConsensus(video) {
    if (!this.ready || !video || !video.videoWidth) return null;
    this._lastReject = null;   // no stale reason from the previous burst
    const frames = [];
    let anchor = null;
    // Take the frames first, and only then say so. The flash used to fire before
    // this burst had sampled anything, so a user who took it as "done" and
    // lowered the card left the burst looking at an empty table: nothing was
    // shown and nothing reached the queue. Grabbing all three up front also
    // frees the card immediately — the analysis below runs from the stills.
    // This burst's timings. The caller merges them into its capture handle and
    // reports one row for the whole capture, cloud leg included.
    const metrics = {
      grab_ms: 0, detect_ms: 0, crop_ms: 0, hash_ms: 0, gate_ms: 0,
      ...gateZeros(),
      video: `${video.videoWidth}x${video.videoHeight}`,
    };
    const seq = nextCapture();
    const shots = [];
    const grabStarted = performance.now();
    for (let i = 0; i < CONSENSUS_FRAMES; i++) {
      let shot = this._grabFrame(video);
      // The first frame after a stream starts, resumes, or comes back from a
      // throttled tab can be blank while the camera itself is fine. One retry
      // costs 60 ms and keeps a black still out of the hash and the gate.
      if (isBlankFrame(shot)) {
        await new Promise(r => setTimeout(r, 60));
        shot = this._grabFrame(video);
      }
      shots.push(shot);
      if (i < CONSENSUS_FRAMES - 1) await new Promise(r => setTimeout(r, CONSENSUS_GAP_MS));
    }
    metrics.grab_ms = performance.now() - grabStarted;
    metrics.frames = shots.length;
    showCaptureFeedback();
    // The capture is in hand; let the loop arm for the next card while this one
    // is read, instead of holding the shutter shut until the answer arrives.
    if (window.__autoScan && window.__autoScan.active) window.__autoScan.done();
    for (let i = 0; i < shots.length; i++) {
      let res = null;
      try {
        // The first frame locates the card; the rest reuse its quad, so a
        // capture costs one detector pass and three hashes instead of three of
        // each. A card that moves shows up in the appearance check below, not
        // in a second detection.
        res = await this.analyseFrame(shots[i],
                                      { server: false, quad: i > 0 ? anchor : null });
      } catch (e) { res = null; }
      if (i === 0 && res && res.detection && res.detection.points) anchor = res.detection.points;
      if (res && res.timings) {
        metrics.detect_ms += res.timings.detect_ms;
        metrics.crop_ms += res.timings.crop_ms;
        metrics.hash_ms += res.timings.hash_ms;
      }
      frames.push(res);
    }

    // A frame "saw something" when the detector fired; the identity gate is
    // applied once, to the consensus result, not per frame.
    const hits = frames.filter(r => r && !r.noCard && r.detection && r.detection.points);
    if (hits.length >= CONSENSUS_REQUIRED) {
      const base = hits[0];
      // Same card in the same place: the quad may not jump, and the crop may not
      // change much. Two different cards sliding past differ in the hash even
      // when the reused quad never moves.
      const agreeing = hits.filter(r =>
        this._sameRegion(base.detection.points, r.detection.points) &&
        this._appearanceDistance(base.queryHash, r.queryHash) <= APPEARANCE_MAX);
      // Every frame that saw anything must agree. Two-of-three would accept the
      // first card of a stack sliding past (A, A, B still gives two matches).
      if (agreeing.length >= CONSENSUS_REQUIRED && agreeing.length === hits.length) {
        // quickdraw's visionConsensus: with three frames of one card the top
        // guess repeats. Vote on it, then keep the sharpest frame of the winner.
        const votes = new Map();
        for (const r of agreeing) {
          const id = r.candidates && r.candidates[0] && r.candidates[0].id;
          if (id) votes.set(id, (votes.get(id) || 0) + 1);
        }
        const winner = [...votes.entries()].sort((a, b) => b[1] - a[1])[0];
        const pool = winner
          ? agreeing.filter(r => r.candidates[0] && r.candidates[0].id === winner[0])
          : agreeing;
        const best = pool.slice().sort((a, b) => b.bestSimilarity - a.bestSimilarity)[0];
        // Agreement is not proof on its own: a face held still agrees with
        // itself frame after frame (measured: 80.95 similarity, three in a row).
        // Consensus therefore gates presence, and the identity sources still
        // decide whether a card is there: a strong hash, or the server fingerprint.
        // A frame whose margin dropped every hit has no candidate to show, so
        // it cannot skip the gate that supplies one.
        const strong = best.candidates && best.candidates.length > 0 &&
                       best.bestSimilarity * 100 >= MIN_TRUSTED_SIM;
        // What that decision was made from. `gate_used` is the measurement:
        // a local accept without it skipped the server entirely.
        metrics.top_sim = best.topSimilarity ?? null;
        metrics.lead = best.lead ?? null;
        metrics.gate_used = strong ? 0 : 1;
        const verdict = strong
          ? { ok: true }
          : await this.confirmWithServer(best.cropCanvas, best.topId);
        metrics.gate_ms += verdict.ms || 0;
        this._addGateParts(metrics, verdict);
        if (verdict.ok) {
          this._lastReject = null;
          const accepted = this._gateCandidate(best, verdict);
          const shot = this._acceptCrop(accepted);
          return { ...accepted, ...shot, captureSeq: seq, agreement: agreeing.length,
                   frames: frames.length, metrics };
        }
        this._lastReject = verdict;
      }
    }

    // A single hit is not a card by itself — that is the case this layer exists
    // to catch. Ask the other source before giving up on a card that is merely
    // hard to see (angle, glare) rather than absent. But only when one frame saw
    // anything at all: frames that saw *different* cards are a card sliding
    // past, and no amount of server confirmation makes that one card.
    const single = hits.length === 1 ? hits[0] : null;
    if (single) {
      metrics.top_sim = single.topSimilarity ?? null;
      metrics.lead = single.lead ?? null;
      metrics.gate_used = 1;
      const verdict = await this.confirmWithServer(single.cropCanvas, single.topId);
      metrics.gate_ms += verdict.ms || 0;
      if (verdict.ok) {
        this._lastReject = null;
        const accepted = this._gateCandidate(single, verdict);
        const shot = this._acceptCrop(accepted);
        return { ...accepted, ...shot, captureSeq: seq, agreement: 1,
                 frames: frames.length, metrics };
      }
      this._lastReject = verdict;
    }
    this._lastCropDataUrl = null;
    this._lastCropThumb = null;
    return { noCard: true, captureSeq: seq, candidates: [], nearMiss: [],
             bestSimilarity: (hits[0]?.bestSimilarity || 0), frames: frames.length,
             metrics };
  },

  // Encode the winning still of a burst — the only one whose JPEGs are ever
  // read — and remember it for the add form and the review queue. Called once
  // per accepted capture instead of once per frame.
  _acceptCrop(frame) {
    const encoded = encodeCrop(frame.cropCanvas);
    const cropDataUrl = encoded.dataUrl || frame.cropDataUrl || null;
    const cropThumb = encoded.thumb || frame.cropThumb || null;
    if (cropDataUrl) this._lastCropDataUrl = cropDataUrl;
    if (cropThumb) this._lastCropThumb = cropThumb;
    return { cropDataUrl, cropThumb };
  },

  // The gate answers with an id, while the hash list can be empty for a card it
  // read correctly (the margin drops coin-flip leads). Without this the accept
  // path had no identity and the caller re-sent the crop to /api/scan. When the
  // gate accepted, its id is the answer and its distance the confidence.
  _gateCandidate(frame, verdict) {
    if (!verdict || !verdict.ok || !verdict.id) return frame;
    if (frame.candidates && frame.candidates.length) return frame;
    const row = this.matcher.cardHashes.get(verdict.id)
             || this.matcher.cardHashes.get(String(verdict.id).replace(/^de_/, ''))
             || {};
    const name = verdict.name || row.name || verdict.id;
    const image = row.image || '';
    const distance = Number(verdict.distance);
    return {
      ...frame,
      candidates: [{
        id: verdict.id,
        name,
        number: row.number,
        rarity: row.rarity,
        set: row.set,
        image_url: image,
        // The 0..1 scale the hash candidates use, read off the fingerprint
        // distance instead: 0.005 is near-exact, 0.20 is the accept limit.
        similarity: isFinite(distance) ? Math.max(0, 1 - distance) : 1,
        card: {
          id: verdict.id, name, number: row.number, rarity: row.rarity,
          set: { name: row.set }, images: { small: image, large: image },
        },
      }],
    };
  },

  // Detect + straighten-crop + hash-match in one shot. The consensus path calls
  // this once per frame; an uploaded image calls it once, with a server opinion.
  async analyseFrame(source, { server = true, quad = null } = {}) {
    if (!this.ready) return null;
    const tStart = performance.now();
    // A burst's later frames reuse the quad its first frame settled on, so only
    // the first has to choose one — and it picks the proposal the hash calls a
    // card rather than the top-scored one.
    let det;
    if (quad) det = { points: quad, confidence: 100 };
    else {
        const proposals = await this.detectAll(source);
        // Confirmed first, then a card found only by its border, then the
        // best-scored quad with the server gate left to decide. Without the
        // middle step a capture of a card the model misses would crop a face.
        det = await pickCardProposal(source, proposals, false);
        // The native pass missed the card the model sees at 1.5x (a card held
        // beside a face): ask again there before spending a border search and a
        // second model pass on corners it will not find.
        if (!det) det = await pickCardProposal(source, await zoomedProposals(source), false);
        if (!det) det = await refinedEdgeCandidate(source, true);
        if (!det) det = await pickCardProposal(source, proposals, true);
    }
    const tDetect = performance.now();
    // 45, not 30: the corner model's own presence threshold is the sigmoid of
    // DET_LOGIT (~0.27), so 30% let almost any quad through.
    if (!det || det.confidence < MIN_CARD_CONF) {
      return { noCard: true,
               timings: { detect_ms: tDetect - tStart, crop_ms: 0, hash_ms: 0 } };
    }
    const { cropCardStraight } = await import('/static/js/card-quickdraw.js');
    const crop = cropCardStraight(source, det);
    const tCrop = performance.now();
    // cropCardStraight() reports a crop it could not read as 1x1. Hashing that
    // would invent a match and sending it to the gate would spend a call on a
    // blank image, so treat it as no card here.
    if (!crop || crop.width < 32 || crop.height < 32) {
      return { noCard: true,
               timings: { detect_ms: tDetect - tStart, crop_ms: tCrop - tDetect, hash_ms: 0 } };
    }
    // Gate at 78 (not 85): real photos score well below reference-image
    // similarity (~92), so the old cutoff silently dropped near-matches.
    // check() still requires >= THRESHOLD for the auto-capture toast.
    // bestSimilarity is returned even below the gate so the UI can show
    // how close the near-miss was instead of failing silently.
    const all = await this.matcher.match(crop, 0, 8);
    const timings = {
      detect_ms: tDetect - tStart,
      crop_ms: tCrop - tDetect,
      hash_ms: performance.now() - tCrop,
    };
    // match() hashes the crop anyway and hands the hash back, so the burst can
    // compare frames without a second 24x24 DCT of the same canvas.
    const queryHash = all.queryHash || null;
    // EN and DE scans of the same card hash identically (0/105 bits), and match()
    // does not dedupe, so a *correct* hit is routinely its own runner-up with a
    // 0.0 lead. Collapse twins before measuring the lead or the gate would reject
    // every card that exists in both languages.
    const baseId = (id) => String(id).replace(/^de_/, '');
    const uniq = [];
    for (const m of all) {
        if (!uniq.some(u => baseId(u.id) === baseId(m.id))) uniq.push(m);
    }
    // The model answers "where are the four corners?", not "is this a card?":
    // a head gives it a plausible quad. The hash cannot separate one either -
    // measured face crops score 76.2-81.0, real captures 81.9-96.2 - so
    // similarity is not a presence floor; it only decides whether a match needs
    // a second opinion.
    // A flat 78 cutoff passes crowded matches, and a lead of 8 was measured
    // unreachable (a real card led by ~3). On 597 crop-geometry samples a tie
    // names the right card 34% of the time, a 0.95-point lead 55%, 1.9 points
    // 86% and 3.8+ points 93%. 1.5 drops only the coin-flip bands; the gate
    // names whatever it drops.
    const matches = uniq.filter(m =>
        m.similarity >= 78 &&
        (uniq.length < 2 || m.similarity - uniq[1].similarity >= MARGIN));
    // A hit the margin dropped has no candidate to show, so it cannot skip the
    // gate that would name the card.
    const strong = matches.length > 0 && matches[0].similarity >= MIN_TRUSTED_SIM;
    // A single frame must be corroborated here; a frame inside a burst must not,
    // or a card that is merely hard to read would be dropped before the burst
    // and the consensus layer could see it at all.
    if (server) {
      const verdict = strong
        ? { ok: true }
        : (uniq.length
            ? await this.confirmWithServer(crop, uniq[0]?.id)
            : { ok: false, reason: 'no-hash' });
      if (!verdict.ok) {
        this._lastReject = verdict;   // shown by the no-card UI
        this._lastCropDataUrl = null;
        this._lastCropThumb = null;
        return { noCard: true, bestSimilarity: (uniq[0]?.similarity || 0) / 100,
                 candidates: [], nearMiss: [], reject: verdict, timings };
      }
      this._lastReject = null;
    }
    // EN and DE prints of one card hash identically, so `uniq` keeps a single
    // entry and the other language silently disappears. Offer the twin of an
    // accepted hit as a second option — scanning a German card must be able to
    // file "Meditie", not just its English namesake.
    const twins = [];
    for (const m of matches) {
      const twin = all.find(o => o.id !== m.id && baseId(o.id) === baseId(m.id));
      if (twin && ![...matches, ...twins].some(x => x.id === twin.id)) twins.push(twin);
    }
    const bestSimilarity = all.length ? all[0].similarity / 100 : 0;
    // The gate's own inputs on the 0-100 scale it compares: the top unique hit
    // and its lead over the nearest different card. Recorded with the capture
    // so the threshold's real-world rate can be read back without another run.
    const topSimilarity = uniq.length ? +uniq[0].similarity.toFixed(1) : null;
    // The card the hash itself put first, whatever the margin did with it: it is
    // the vote the gate gets when its own distances cannot separate two cards.
    const topId = uniq.length ? uniq[0].id : null;
    const lead = uniq.length > 1
      ? +(uniq[0].similarity - uniq[1].similarity).toFixed(1) : null;
    // A single still (an uploaded image) is its own answer, so encode it here.
    // A burst frame does not: a 3-frame capture used to make six JPEGs — the
    // full crop and the queue thumb for every still — while only the accepted
    // frame's are ever read. Consensus encodes once, in _acceptCrop().
    let cropDataUrl = null, cropThumb = null;
    if (server) {
      const encoded = encodeCrop(crop);
      cropDataUrl = encoded.dataUrl;
      cropThumb = encoded.thumb;
      // Cache the latest straightened crop so the scan button can ship it to
      // /api/scan — the server stores it directly instead of re-detecting on
      // the raw frame (which produced garbage 140x175 crops of table edges).
      if (cropDataUrl) this._lastCropDataUrl = cropDataUrl;
      if (cropThumb) this._lastCropThumb = cropThumb;
    }
    return {
      detection: det,
      bestSimilarity,
      topSimilarity,
      topId,
      lead,
      cropDataUrl,
      cropThumb,
      cropCanvas: crop,
      queryHash,
      timings,
      // quickdraw never discards a near-miss: it stashes the best guesses so the
      // UI can offer them for one-tap confirmation. Ship the top guesses even
      // when the gate rejected all of them.
      nearMiss: uniq.slice(0, 3).map(m => ({
        id: m.id, name: m.name, number: m.number, rarity: m.rarity,
        similarity: (m.similarity || 0) / 100, image_url: m.image || '',
        set: { name: m.set },
      })),
      // Same card in two prints: a pHash cannot tell the languages apart, and
      // this index is German-first (17k of the 40k cards), so lead with the de_
      // print instead of filing every German card as its English namesake.
      candidates: [...matches, ...twins].sort((a, b) =>
        (a.id !== b.id && baseId(a.id) === baseId(b.id))
          ? (String(a.id).startsWith('de_') ? -1 : 1)
          : (b.similarity || 0) - (a.similarity || 0)
      ).map(m => ({
        id: m.id,
        name: m.name,
        number: m.number,
        rarity: m.rarity,
        similarity: (m.similarity || 0) / 100, // normalize to 0..1
        image_url: m.image || '',
        card: {
          id: m.id, name: m.name, number: m.number, rarity: m.rarity,
          set: { name: m.set }, images: { small: m.image, large: m.image },
        },
      })),
    };
  },
};
// Start loading as soon as the page is up; detection works ~2s after load.
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => window.__cardScanner.init());
} else {
  window.__cardScanner.init();
}

if (scanBtn) {
    scanBtn.addEventListener('click', async function() {
        const capture = scanMetrics.begin();
        const cameraOpen = !document.getElementById('camera-section').classList.contains('hidden');
        // The straightened crop of THIS scan, for the server fallback. Never a
        // cached one: that belongs to whichever card was matched last.
        let browserCrop = null;

        // Fast path (1vcian architecture): while the camera is open, detect +
        // hash-match the live frame right here in the browser — YOLO11 OBB
        // finds the card, the OBB angle straightens the crop, the pHash index
        // names it. No server round-trip; falls through to /api/scan when the
        // local index has no match or the detector isn't ready yet.
        if (cameraOpen && window.__cardScanner && window.__cardScanner.ready) {
            const video = document.getElementById('camera-preview');
            if (video && video.videoWidth) {
                const snap = document.createElement('canvas');
                snap.width = video.videoWidth;
                snap.height = video.videoHeight;
                snap.getContext('2d').drawImage(video, 0, 0);
                try {
                    // Multi-frame, like quickdraw: a card is accepted only
                    // when a short burst of frames agrees on the region and
                    // the identity. `snap` remains the fallback image for the
                    // cloud path when there is nothing to send a crop of.
                    const res = await window.__cardScanner.identifyWithConsensus(video);
                    if (res && res.metrics) Object.assign(capture, res.metrics);
                    if (res && res.noCard) {
                        // Nothing card-like in the frame. A face under the
                        // camera is the common case, and uploading its crop
                        // stored a face as an unidentified card; say so instead.
                        // A burst that finished after a newer capture started is
                        // silent: its refusal belongs to a card the user has
                        // already taken away, and its miss() would back off the
                        // loop the newer card needs.
                        if (!isCurrentCapture(res.captureSeq)) return;
                        const auto = !!(window.__autoScan && window.__autoScan.active);
                        const rej = window.__cardScanner && window.__cardScanner._lastReject;
                        if (!auto) {
                            const box = document.getElementById('scan-result');
                            if (box) box.innerHTML = rejectHtml(rej, false);
                            const ov = document.getElementById('scan-overlay-result');
                            if (ov) ov.innerHTML = rejectHtml(rej, true);
                        }
                        if (auto) {
                            // Auto mode has no result panel: the overlay is the
                            // only place the refusal can be seen.
                            const ov = document.getElementById('scan-overlay-result');
                            if (ov) ov.innerHTML = rejectHtml(rej, true);
                        }
                        if (auto) window.__autoScan.miss();
                        scanMetrics.report(capture, { kind: 'capture', outcome: 'no_card' });
                        return;
                    }
                    if (res && res.candidates.length) {
                        displayScanResult({
                            decision: 'match',
                            candidates: res.candidates,
                            scan_image_path: null,
                            crop_image_path: null,
                            // A browser match never uploads, so these are the
                            // only copy of the capture the stored card gets;
                            // /api/collection/add writes both to disk and keeps
                            // the paths. Sized here so neither field can outgrow
                            // the form (see canvasJpeg).
                            scan_data_url: canvasJpeg(snap, FRAME_WIDTH, FRAME_QUALITY),
                            crop_data_url: canvasJpeg(res.cropCanvas, CUT_WIDTH, CUT_QUALITY),
                            // The same two at review-row size.
                            scan_thumb_data_url: queueThumbnail(snap),
                            crop_thumb_data_url: res.cropThumb || null,
                            capture_seq: res.captureSeq,
                            meta: { source: 'browser_hash' },
                        }, document.getElementById('scan-result'));
                        scanMetrics.report(capture, { kind: 'capture', outcome: 'match' });
                        return;
                    }
                    // Nothing matched locally — send the browser-detected card
                    // CROP (straightened by the OBB angle) to the cloud, not the
                    // full frame. The server's numpy fallback finds shoulders,
                    // not cards; the browser YOLO already knows where the card
                    // is, so hand the server the clean crop it can actually match.
                    lastBrowserBest = res ? (res.bestSimilarity || 0) : 0;
                    lastNearMiss = (res && res.nearMiss) || [];
                    const uploadSrc = (res && res.cropCanvas) || snap;
                    // Hand the server the crop the browser just straightened. With
                    // it, /api/scan stores and matches that crop; without it, the
                    // server re-detects and keeps its axis-aligned bbox crop, with
                    // the background the browser already removed. A frame the
                    // browser could not cut (no detection) has no crop to send.
                    if (res && res.cropCanvas) {
                        browserCrop = await new Promise(r => res.cropCanvas.toBlob(r, 'image/jpeg', 0.92));
                    }
                    currentImage = await new Promise(r => uploadSrc.toBlob(r, 'image/jpeg', 0.9));
                } catch (e) {
                    console.warn('[Scanner] browser identify failed, using cloud:', e);
                }
            }
        }

        if (!currentImage) {
            scanMetrics.report(capture, { kind: 'capture', outcome: 'no_image' });
            return;
        }

        // Whatever this upload is about to show belongs to the capture current
        // right now; a newer capture starting before the answer lands makes this
        // one stale for the glass (it still reaches the queue).
        const myCapture = captureSeq;

        const resultDiv = document.getElementById('scan-result');
        resultDiv.innerHTML = '<div class="loading"><div class="spinner"></div><p>Identifying card...</p></div>';
        const soEl = document.getElementById('scan-overlay-result');
        if (soEl && !document.getElementById('camera-section').classList.contains('hidden')) {
            soEl.innerHTML = '<span class="so-empty">Identifying…</span>';
        }
        
        const formData = new FormData();
        formData.append('image', currentImage);
        // The server stores this crop directly instead of re-detecting on the
        // upload (which produced garbage 140x175 crops of table edges). Only a
        // crop cut from this scan's frame is ever attached; an uploaded file is
        // not run through the browser detector, so it has none.
        if (browserCrop) {
            formData.append('browser_crop', browserCrop, 'crop.jpg');
        }
        
        const setHint = document.getElementById('set-hint').value;
        const region = document.getElementById('region').value;
        
        if (setHint) formData.append('set_hint', setHint);
        if (region) formData.append('region', region);
        // Pass language from the browser hash match so the server's Quickdraw
        // matcher can restrict candidates to that language — English and German
        // cards share the same artwork and their fingerprints are nearly
        // identical, so without this an English card image falsely matches the
        // German variant.
        if (lastNearMiss && lastNearMiss.length > 0 && lastNearMiss[0].id) {
            const lang = lastNearMiss[0].id.startsWith('de_') ? 'de' :
                         lastNearMiss[0].id.startsWith('en_') ? 'en' : null;
            if (lang) formData.append('lang', lang);
        }
        
        try {
            const token = getAuthToken();
            const cloudStarted = performance.now();
            const response = await fetch('/api/scan', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`
                },
                body: formData,
                signal: AbortSignal.timeout(60000) // 60 second timeout
            });

            if (!response.ok) {
                throw new Error(`Server responded with status ${response.status}`);
            }

            const data = await response.json();
            // Unwrap the API response envelope
            const result = data.data || data;
            // displayScanResult() records the frame of this result (scan_image_path
            // / crop_image_path) for the add form; nothing is kept globally here.
            result.capture_seq = myCapture;
            capture.cloud_ms = performance.now() - cloudStarted;
            displayScanResult(result, resultDiv);
            scanMetrics.report(capture, {
                kind: 'capture',
                outcome: result.decision === 'match' ? 'match' : 'no_match',
            });
        } catch (error) {
            if (error.name === 'AbortError') {
                resultDiv.innerHTML = '<p class="error">Scan timed out after 60 seconds. Please try again.</p>';
            } else if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
                resultDiv.innerHTML = '<p class="error">Server connection failed. Please check if the server is running and try again.</p>';
            } else {
                resultDiv.innerHTML = '<p class="error">Error scanning card: ' + error.message + '</p>';
            }
            scanMetrics.report(capture, { kind: 'capture', outcome: 'error' });
            // Keep the auto-scan loop alive across transient scan failures.
            if (window.__autoScan && window.__autoScan.active) window.__autoScan.retry(3000);
        }
    });
}

// quickdraw's `noteNearMiss` contract: a card the matcher could not name is
// still a detected card, so it goes to the review queue as an `unknown:` entry
// the user can confirm or dismiss — it never just vanishes. The dedupe key is
// the nearest catalogue guess plus a coarse score band: deterministic for a
// given physical card, so the 2s auto-scan loop cannot flood the queue. A
// detection with no guess at all is only worth storing for an explicit capture.
// minimum similarity for near-miss queue (avoid false positives from hands, edges, etc.)
// 0.4 let a blurry shelf photo through as a "73%" near-miss; 0.75 filters that
// while keeping real unidentified cards (confirmed matches score 0.8+).
const MIN_NEAR_MISS_SIM = 0.75;

// Detector confidence (0-100) a capture must clear before it counts as a card
// candidate at all. The corner model fires at 0.61 on a face in front of the
// camera and at 0.75-1.0 on real cards at native resolution.
const MIN_CARD_CONF = 45;
// Hash similarity (0-100) that needs no second opinion; a trust threshold, not
// a card-presence floor (measured non-card ceiling 81.0). On 597 crop-geometry
// samples, correct tops score a median of 88.6 and 79.7% clear 85, which cuts
// gate calls from 65% (at 90) to 37%.
const MIN_TRUSTED_SIM = 85;
// The lead the top hit needs over the nearest *different* card; see analyseFrame.
const MARGIN = 1.5;
// Server fingerprint distance that still counts as a card: real cards measured
// 0.06-0.12, face crops 0.30-0.33, so 0.20 sits between them.
const MAX_SERVER_DISTANCE = 0.20;
// What the gate's own time is split into. `gate_ms` is the whole call; these
// are summed over a burst that paid twice, exactly like it. Net and server ride
// apart because only a request that answered has them: they are null, never 0,
// when a gate never got an answer.
const GATE_PARTS = ['gate_encode_ms', 'gate_upload_ms', 'gate_parse_ms'];
const GATE_SPLIT_PARTS = ['gate_server_ms', 'gate_net_ms'];
const gateZeros = () => Object.fromEntries(
  [...GATE_PARTS, ...GATE_SPLIT_PARTS].map((key) => [key, 0]));

// One line explaining why a detected card was refused, so the gate is visible
// instead of a bare "no card in frame" after a 95%-confidence detection.
function rejectReason(r) {
  if (!r) return null;
  if (r.reason === 'blank-crop') return 'the camera frame came back blank';
  if (r.distance == null || !isFinite(r.distance)) {
    return r.reason === 'no-hash' ? 'nothing local to confirm it against'
                                  : 'the server could not read the crop';
  }
  const best = r.name ? ` (closest ${r.name})` : '';
  return `server distance ${Number(r.distance).toFixed(3)} vs limit ${MAX_SERVER_DISTANCE.toFixed(2)}${best}`;
}
function noCardMessage(r) {
  r = r || (window.__cardScanner && window.__cardScanner._lastReject);
  const why = rejectReason(r);
  if (!why) return 'No card detected — hold a card in front of the camera, or use Upload.';
  const saved = r.crop ? ` (saved ${r.crop})` : '';
  return t('No card confirmed') + ' — ' + why + saved;
}
function noCardOverlay(r) {
  r = r || (window.__cardScanner && window.__cardScanner._lastReject);
  const why = rejectReason(r);
  return why ? 'Card seen, not confirmed — ' + why : 'No card in frame';
}
// The crop that was refused travels with the verdict: without it the distance
// alone cannot say whether the gate was wrong or the crop was.
function rejectCropSrc(r) {
  if (!r) return '';
  if (r.cropDataUrl) return r.cropDataUrl;
  return r.crop ? '/data/' + r.crop : '';
}
// Overlay and result panel both render the reason next to that crop.
function rejectHtml(r, overlay) {
  const why = overlay ? noCardOverlay(r) : noCardMessage(r);
  const src = rejectCropSrc(r);
  if (overlay) {
    return (src ? `<img src="${src}" alt="">` : '') +
           `<span class="so-empty">${why}</span>`;
  }
  return (src ? `<img class="reject-crop" src="${src}" alt="">` : '') +
         `<p class="error">${why}</p>`;
}

// Multi-frame capture, adapted from quickdraw.cards' FrameConsensus: they never
// accept a card from one frame, and one frame is exactly what let a face
// through here. A capture samples a short burst and requires agreement on both
// the region and the identity before anything is shown or filed.
const CONSENSUS_FRAMES = 3;      // frames sampled per capture
const CONSENSUS_GAP_MS = 140;    // ~7 fps; a held card barely moves in 140ms
const CONSENSUS_REQUIRED = 2;    // agreeing frames before a card is accepted
const REGION_TOLERANCE = 0.35;   // how far the quad may drift between frames
// quickdraw's appearanceDistance: how much of the 105-bit hash may differ
// between two frames and still be the same card. A different card sliding past
// replaces most of the artwork, so it lands far above this, while the same card
// held by hand moves a few percent of the bits.
const APPEARANCE_MAX = 0.25;

// The queue exists so the comparison dialog can show the photo you took, and
// that dialog draws it at a few hundred pixels. Keeping the full crop instead
// cost 150-260 KB per row, so a few dozen scans filled the 5 MB localStorage
// budget and RQ.save started dropping the oldest rows to make room. 360 px wide
// at quality 0.6 measures ~25 KB — still sharp at the size the dialog uses.
// Widths for the same shot at the sizes its two homes can afford: the add form
// sends its images as multipart fields (1 MB each), and a review row lives in
// localStorage, where the full crop cost 150-260 KB and a few dozen scans filled
// the 5 MB budget, so RQ.save began dropping the oldest rows to make room.
const QUEUE_THUMB_WIDTH = 360;      // review-row photo, ~25 KB
const QUEUE_THUMB_QUALITY = 0.6;
const FRAME_WIDTH = 1100;           // "original capture", ~250 KB
const FRAME_QUALITY = 0.7;
const CUT_WIDTH = 900;              // stored cut, ~150 KB
const CUT_QUALITY = 0.85;

// The only place a capture becomes a JPEG, so how large one can get is decided
// once instead of being re-checked by every field that carries it.
function canvasJpeg(canvas, maxWidth, quality) {
  try {
    if (!canvas || !canvas.width || !canvas.height) return null;
    const scale = Math.min(1, maxWidth / canvas.width);
    const out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(canvas.width * scale));
    out.height = Math.max(1, Math.round(canvas.height * scale));
    const ctx = out.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(canvas, 0, 0, out.width, out.height);
    return out.toDataURL('image/jpeg', quality);
  } catch (e) {
    return null;   // a capture is a convenience; never break a scan for it
  }
}

function queueThumbnail(canvas) {
  return canvasJpeg(canvas, QUEUE_THUMB_WIDTH, QUEUE_THUMB_QUALITY);
}

// The full crop JPEG and the review-queue thumb for one still. Split out so a
// burst pays for them once, for its winner (see _acceptCrop).
function encodeCrop(canvas) {
  let dataUrl = null;
  try { dataUrl = canvas.toDataURL('image/jpeg', 0.92); } catch (e) { /* stays null */ }
  return { dataUrl, thumb: queueThumbnail(canvas) };
}

// A candidate can arrive with no `card.images` and no `image_url` at all — the
// German/local index only fills `img` — and an empty src renders as a broken
// image, not as "no picture". Ask every field the matcher fills, in the order
// the rest of the UI prefers them, and land on the placeholder rather than ''.
function cardImageSrc(c, size = 'large') {
  if (!c) return '/static/images/placeholder.png';
  return c.card?.images?.[size] || c.card?.images?.small
    || c.image_url || c.img || c.image
    || '/static/images/placeholder.png';
}

function noteNearMiss(data) {
  const pool = (data && data.candidates && data.candidates.length)
    ? data.candidates
    : ((data && data.nearMiss) || lastNearMiss);
  const guess = pool && pool.length ? pool[0] : null;
  const best = (data && data.bestSimilarity) || lastBrowserBest
    || (guess ? guess.similarity : 0) || 0;
  
  // Guard: don't queue near-misses below confidence threshold (false positives)
  if (best < MIN_NEAR_MISS_SIM) return;

  // The hash similarity cannot tell a face from a card — face crops measured
  // 76-81 where real cards measure 82-96 — but the server fingerprint can:
  // cards land at 0.06-0.12 and faces at 0.30-0.33. A guess that far from every
  // card is not a card, so it never becomes a queue row and never spends an OCR
  // or LLM attempt on a face. Matchers that report no distance are unaffected.
  const guessDistance = guess ? Number(guess.distance) : NaN;
  if (isFinite(guessDistance) && guessDistance > MAX_SERVER_DISTANCE) return;
  
  const auto = !!(window.__autoScan && window.__autoScan.active);
  if (!guess && auto) return;              // nothing to key on; don't spam
  const id = guess ? `unknown:${guess.id}:${Math.round(best * 40)}`
                   : `unknown:frame:${Date.now()}`;
  // The frame this verdict judged comes first; the browser crop still in memory
  // only covers a payload that carried no image at all.
  const shots = queueRowShots(data || {});
  const crop = shots.crop
    || (window.__cardScanner && (window.__cardScanner._lastCropThumb
                               || window.__cardScanner._lastCropDataUrl))
    || null;
  if (!RQ.add({
    id,
    name: guess ? t('Unidentified — looks like {name}', { name: guess.name }) : t('Unidentified card'),
    meta: [guess && (guess.number || (guess.set && guess.set.name)),
           `best ${Math.round(best * 100)}%`].filter(Boolean).join(' · '),
    img: guess ? cardImageSrc(guess) : '',
    score: best,
    source: 'near_miss',
    ...shots,
    crop,
    candidates: queueCandidates(pool),
  })) return;
  if (window.refreshReviewQueues) window.refreshReviewQueues();
}

function displayScanResult(data, container) {
    // Normalize: API returns {data, meta} envelope on success, flat {error,...} on failure
    data = data.data || data;
    if (data.error) {
        let errorMsg = data.error;
        let actionButton = '';

        // Improve API key error messaging
        if (data.error.includes('No API key') || data.error.includes('401')) {
            errorMsg = 'API key is missing or invalid. Add a real Pokemon TCG API key to your .env file (get one free at https://pokemontcgapi.com/). The scanner will work in demo mode but cannot identify cards without a valid key.';
        } else if (data.error.includes('Invalid API key') || data.error.includes('403')) {
            errorMsg = 'Invalid API key. Get a valid key from https://pokemontcgapi.com/ and update your .env file.';
        } else if (data.error.includes('Email verification required')) {
            errorMsg = '📧 Email verification required!\n\nYour API key is valid but your account needs email verification to unlock 5 free trial card recognitions.\n\nPlease verify your email at: https://pokemontcgapi.com/account\n\nAfter verification, try scanning again!';
            actionButton = '<button class="btn btn-primary" onclick="window.open(\'https://pokemontcgapi.com/account\', \'_blank\')">Verify Email Now</button>';
        } else if (data.error.includes('Trial recognitions exhausted')) {
            errorMsg = '⚠️ Free trial exhausted\n\nYou have used all 5 free trial card recognitions. Card recognition continues from the Growth plan.\n\nUpgrade at: https://pokemontcgapi.com/pricing\n\nYour API key is valid and working - you just need to upgrade your plan.';
            actionButton = '<button class="btn btn-primary" onclick="window.open(\'https://pokemontcgapi.com/pricing\', \'_blank\')">View Pricing</button>';
        } else if (data.error.includes('VERIFY') || (data.solution === 'verify_email')) {
            errorMsg = 'Please verify your email at https://pokemontcgapi.com/account to unlock free card recognition.';
            actionButton = '<button class="btn btn-primary" onclick="window.open(\'https://pokemontcgapi.com/account\', \'_blank\')">Verify Email</button>';
        }
        container.innerHTML = `<div class="card-result"><h3>Error</h3><p>${errorMsg}</p>${actionButton}</div>`;
        // Persistent errors (API key, verification) — stop auto-scan loudly
        // instead of dying silently or retry-looping on a broken config.
        if (window.__autoScan && window.__autoScan.active) {
            window.__autoScan.toggle();
            showToast(t('Auto-scan stopped') + ': ' + errorMsg.split('\n')[0]);
        }
        return;
    }
    
    // Remember the frame this verdict judged. Every add from the result panel
    // (accepted/picked) files this capture; without it, cards matched in the
    // browser were added with no source at all.
    lastScanFrame = scanShots(data);

    if (data.decision === 'no_match') {
        container.innerHTML = '<div class="card-result"><h3>No Match Found</h3><p>No matching card found. Try a clearer image, or use the manual search below to find and add your card.</p></div>';
        // quickdraw contract: an unnamed detection is still a detection.
        noteNearMiss(data);
        const panel = document.getElementById('manual-search-panel');
        if (panel && !(window.__autoScan && window.__autoScan.active)) {
            const inp = document.getElementById('manual-search-input');
            if (inp) inp.focus();
            panel.scrollIntoView({behavior: 'smooth', block: 'center'});
        }
        // This frame was a capture. Wait for the card to move instead of
        // re-shooting the same still view.
        if (window.__autoScan && window.__autoScan.active) window.__autoScan.miss();
        return;
    }
    
    let html = '';
    
    // Main match
    if (data.decision === 'match' && data.candidates.length > 0) {
        const card = data.candidates[0];
        html += `
            <div class="card-result">
                <h3>Card Identified</h3>
                <div class="card-main">
                    <div class="card-image">
                        <img src="${cardImageSrc(card)}" alt="${card.name}" onerror="this.src='/static/images/placeholder.png'; this.onerror=null;">
                    </div>
                    <div class="card-details">
                        <div class="card-name">${card.name}</div>
                        <div class="card-meta">
                            <span>${card.number || 'N/A'}</span>
                            <span>${card.rarity || 'N/A'}</span>
                            <span>${(card.set && card.set.name) || (card.set && card.set !== 'N/A') || 'Unknown Set'}</span>
                        </div>
                        <div class="card-actions">
                            <button class="btn btn-primary" onclick="addToCollection('${card.id}', null, 'accepted')">Add to Collection</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }
    
    // Candidates
    if (data.candidates.length > 1) {
        html += '<div class="candidates"><h4>Other Matches</h4><div class="candidate-list">';
        data.candidates.forEach(candidate => {
            html += `
                <div class="candidate" onclick="showCandidateDetail('${candidate.id}', 'picked')">
                    <img src="${cardImageSrc(candidate, 'small')}" alt="${candidate.name}" onerror="this.src='/static/images/placeholder.png'; this.onerror=null;">
                    <div class="candidate-name">${candidate.name}</div>
                    <div class="candidate-number">${candidate.number || ''}</div>
                </div>
            `;
        });
        html += '</div></div>';
    }
    container.innerHTML = html;
    // Auto-enqueue the top cloud match into the shared review queue
    if (data.decision === 'match' && data.candidates.length > 0) {
      const c = data.candidates[0];
      // Always update the fullscreen glass with the latest identification,
      // regardless of whether the card was already in the queue (RQ.add
      // returns false on dedupe — that's not a reason to stop showing it). A
      // result from an older capture is the exception: it must not paint over
      // the glass a newer capture already owns.
      if (isCurrentCapture(data.capture_seq)) updateScanOverlay(c);
      if (c.id && RQ.add({
        id: c.id,
        name: c.name || c.id,
        meta: [c.number, c.rarity, c.set?.name].filter(Boolean).join(' · '),
        img: cardImageSrc(c),
        score: c.similarity || 0,
        source: 'cloud',
        ...queueRowShots(data),
        candidates: queueCandidates(data.candidates),
      })) {
        if (window.refreshReviewQueues) window.refreshReviewQueues();
      }
      // Auto-capture bookkeeping: the capture that produced this match is done.
      // Nothing is scheduled — the loop re-arms when the card moves.
      if (window.__autoScan && window.__autoScan.active) {
        window.__autoScan.check(c.similarity || 0, c.id);
      }
    } else {
      noteNearMiss(data);
      const el = document.getElementById('scan-overlay-result');
      // Show the best browser-hash score so a near-miss is visible, not silent.
      const bestPct = lastBrowserBest ? ` (best ${Math.round(lastBrowserBest * 100)}%)` : '';
      if (el && isCurrentCapture(data.capture_seq)) {
        el.innerHTML = `<span class="so-empty">No confident match${bestPct} — move the card closer</span>`;
      }
      if (window.__autoScan && window.__autoScan.active) window.__autoScan.miss();
    }
}

// ── Auto-scan loop (cloud) ────────────────────────────────────────
// Triggered by the toggle button. A capture is taken when the live detector has
// a stable card in view that has not been shot yet; after that the loop idles
// until the card moves, is swapped or leaves the frame, so a card left sitting
// under the camera is not re-captured (which strobed the shutter). Upload mode
// is single-shot.
window.__autoScan = {
  active: false,
  THRESHOLD: 0.88,
  lastId: null,
  lastTime: 0,
  // Consensus gate (Quickdraw FrameConsensus pattern): require 2 stable
  // detections before auto-capturing again. Single-frame noise — hands,
  // table edges, blank walls — won't trigger a false scan.
  _votes: 0,
  _lastQuad: null,
  _lastTime: 0,
  _ready: false,
  // One burst at a time. A capture is a 3-frame consensus that takes a second
  // or more; without this a countdown that was already running could start a
  // second burst and the two results would fight over the overlay. Time-boxed
  // rather than a plain flag so a dropped result path cannot wedge the loop.
  _busyUntil: 0,
  _timer: 0,
  // Empty-burst retry ladder. A burst that found nothing is retried after 1.5s,
  // then 4s, then 10s; after that the loop stays quiet until the card moves.
  _misses: 0,
  _missTimer: 0,
  _retryDelays: [1500, 4000, 10000],
  // Armed = the card in view is worth another frame. A real capture disarms the
  // loop. A burst that found nothing re-arms on a backoff (see miss()); a card
  // that moves, is swapped, or leaves the frame and comes back re-arms at once
  // and resets the backoff.
  _armed: true,

  noteDetection(quad) {
    const now = Date.now();
    if (now - this._lastTime > 1500) {
      // Nothing was detected for a full beat: the card left the frame, so the
      // next one to settle is a new shot even if it lands in the same place.
      this._votes = 0;
      this._ready = false;
      this._armed = true;
      this._resetMisses();   // a different card gets a fresh set of retries
    }
    this._lastTime = now;
    if (this._lastQuad && this._quadsSimilar(quad, this._lastQuad)) {
      this._votes++;
    } else {
      this._votes = 1;
      this._ready = false;  // card moved = new card; demand fresh consensus
      this._lastQuad = quad;
      this._armed = true;   // moved or swapped: worth another frame
      this._resetMisses();  // and a fresh set of empty-burst retries
    }
    if (this._votes >= 2) {
      this._ready = true;
      // Stable, and only captured if it is not the card we already shot.
      this._captureNow();
    }
  },

  // Shoot the card the live detector just settled on, unless it is the one
  // already captured or a burst is still in flight.
  _captureNow() {
    if (!this.active) return;
    if (!this._armed) return;                 // same card as the last capture
    if (Date.now() < this._busyUntil) return; // a burst is still being identified
    this.capture(true);
  },

  _quadsSimilar(a, b) {
    const ca = [(a[0][0] + a[2][0]) / 2, (a[0][1] + a[2][1]) / 2];
    const cb = [(b[0][0] + b[2][0]) / 2, (b[0][1] + b[2][1]) / 2];
    const da = Math.hypot(a[0][0] - a[2][0], a[0][1] - a[2][1]) || 1;
    return Math.abs(da - Math.hypot(b[0][0] - b[2][0], b[0][1] - b[2][1])) < da * 0.3
        && Math.hypot(ca[0] - cb[0], ca[1] - cb[1]) < da * 0.15;
  },
  toggle() {
    this.active = !this.active;
    const btn = document.getElementById('auto-scan-btn');
    if (btn) {
      btn.textContent = this.active ? '⏹ Auto-Scan: ON' : '▶ Auto-Scan: OFF';
      btn.classList.toggle('active', this.active);
    }
    clearTimeout(this._timer);
    this._timer = 0;
    this._resetMisses();
    this._busyUntil = 0;
    // Start the loop right away: the first capture must not wait for a
    // previous score, or the button looks like it does nothing.
    if (this.active) { this.lastId = null; this._votes = 0; this._ready = false; this._armed = true; this._misses = 0; this.capture(true); }
  },
  // Retry the same frame after a delay. Only a transient failure uses this: a
  // normal result leaves the loop idle until the live detector sees the card
  // move (noteDetection -> _captureNow), because re-shooting a card that is
  // still sitting there just strobes the shutter.
  retry(ms = 1200) {
    if (!this.active) return;
    this._busyUntil = 0;
    this._resetMisses();
    clearTimeout(this._timer);
    this._startCountdown(ms);
    this._timer = setTimeout(() => this.capture(true), ms);
  },
  // A burst that found nothing took no frame, so the loop must not stay
  // disarmed for good: arming on card movement alone left a card held still
  // un-captured forever after one empty burst (the one fired the instant
  // Auto-Scan was toggled). Re-arming immediately every beat strobed the
  // shutter on a card the matcher cannot read, so each empty burst buys a
  // longer wait — miss(), 1.5s, 4s, 10s — and then the loop stays quiet until
  // the card actually moves or is swapped (noteDetection -> _resetMisses).
  miss() {
    this._ready = false;
    this._armed = false;   // only the backoff timer or a card change re-arms
    clearTimeout(this._missTimer);
    this._missTimer = 0;
    const wait = this._retryDelays[this._misses];
    if (wait === undefined) {
      // Several empty bursts on an unmoving card: stop spending flash frames.
      this._busyUntil = 0;
      return;
    }
    this._misses++;
    this._busyUntil = Date.now() + wait;
    this._missTimer = setTimeout(() => {
      this._missTimer = 0;
      if (!this.active) return;
      this._armed = true;
      this._ready = false;
    }, wait);
  },
  // The card is new: forget the backoff ladder and any pending retry, including
  // the cooldown it pinned, so the new card is shot right away.
  _resetMisses() {
    this._misses = 0;
    clearTimeout(this._missTimer);
    this._missTimer = 0;
    this._busyUntil = 0;
  },
  done() {
    this._busyUntil = 0;
    this._ready = false;
  },
  // Live countdown on the scan overlay: "3… 2… 1… scanning next". Only the
  // transient-failure retry waits like this; a normal capture does not.
  _startCountdown(ms) {
    const overlay = document.getElementById('scan-overlay-result');
    if (!overlay) return;
    const end = Date.now() + ms;
    // The live detection loop writes this element too; tell it to stand down
    // until the countdown finishes or the two would fight and flicker.
    window.__countdownUntil = end;
    const tick = () => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      const message = left > 0
        ? t('Scanning next in {seconds}…', { seconds: left })
        : t('Scanning next…');
      overlay.innerHTML = `<span class="so-empty">${message}</span>`;
      if (left <= 0) return;
      setTimeout(tick, 250);
    };
    tick();
  },
  // Capture a fresh frame and identify it. The result handler releases the loop
  // (check/done); the next capture is triggered by the live detector seeing the
  // card change, not by this frame finishing.
  capture(force = false) {
    if (!this.active) return;
    // Retire the queued countdown first: from here on the burst (or its early
    // return) owns the loop, so a stale timer id must not block _captureNow().
    clearTimeout(this._timer);
    this._timer = 0;
    // Only auto-capture from the live camera; upload mode is one-shot.
    const cam = document.getElementById('camera-section');
    if (!cam || cam.classList.contains('hidden')) return;
    if (Date.now() < this._busyUntil) return;
    // The card in front of the camera has not changed since it was captured.
    if (!force && !this._armed) return;
    // Nothing in frame: a burst would spend a detector pass plus three hash
    // lookups on a table edge, and flash the shutter at nothing. The live
    // detector calls _captureNow() the moment a card settles, so idle instead
    // of polling. Skipped when the browser detector is unavailable (it is what
    // supplies lastCardSeenAt) and for the explicit first capture.
    const liveDetector = !!(window.__cardScanner && window.__cardScanner.ready);
    if (!force && liveDetector && Date.now() - lastCardSeenAt > 1500) return;
    // This shot consumes the change: no second frame of the same card.
    this._armed = false;
    // Long enough to cover a browser burst plus a server confirmation, short
    // enough that a lost result cannot hold the loop shut. Every result path
    // clears it, so this only bounds an identify that never comes back.
    this._busyUntil = Date.now() + 6000;
    (async () => {
      if (!cameraStream || !document.getElementById('camera-preview').videoWidth) {
        await startCamera(); // wait for the stream — capturing first yields a blank frame
        await new Promise(r => setTimeout(r, 500)); // let the first frame render
      }
      if (this.active) capturePhoto(true);
      else this._busyUntil = 0;
    })();
  },
  // A capture finished. Nothing is scheduled here: the loop waits for the live
  // detector to see the card move or leave before it shoots again.
  check(score, id) {
    this._misses = 0;   // an identified card ends the empty-burst runway
    this.done();
    // Below the confirm threshold the card is still shown and queued, it just
    // does not get the toast.
    if (score < this.THRESHOLD) return;
    // The same card is not announced again when it is put back down a moment
    // later.
    const now = Date.now();
    const repeat = id && id === this.lastId && now - this.lastTime < 4000;
    this.lastId = id || null;
    this.lastTime = now;
    if (repeat) return;
    const pct = (score * 100).toFixed(1);
    showToast(`✓ Auto-captured high-confidence match (${pct}%)`);
  },
};

async function performManualSearch() {
    const input = document.getElementById('manual-search-input');
    const resultsDiv = document.getElementById('manual-search-results');
    if (!input || !resultsDiv) return;

    const query = input.value.trim();
    if (!query) return;

    resultsDiv.innerHTML = '<div class="loading"><div class="spinner"></div><p>Searching...</p></div>';

    try {
        const response = await fetch(`/api/cards/search?query=${encodeURIComponent(query)}`);
        const data = await response.json();
        const results = data.results || [];

        if (results.length === 0) {
            resultsDiv.innerHTML = '<p>No cards found. Try a different search term.</p>';
            return;
        }

        let html = '<div class="candidate-list">';
        results.forEach(card => {
            const imgSrc = card.images?.large || card.images?.small || '';
            const setId = card.ptcg_id || `${card.set_name || ''}-${card.number || ''}`;
            html += `
                <div class="candidate" onclick="addToCollectionById('${setId}', '${card.name.replace(/'/g, "\\'")}')">
                    <img src="${imgSrc}" alt="${card.name}" onerror="this.src='/static/images/default-card.png'">
                    <div class="candidate-name">${card.name}</div>
                    <div class="candidate-number">${card.number || ''} • ${card.rarity || ''}</div>
                    <div class="candidate-set">${card.set_name || ''}</div>
                </div>
            `;
        });
        html += '</div>';
        resultsDiv.innerHTML = html;
    } catch (error) {
        resultsDiv.innerHTML = `<p>Error searching: ${error.message}</p>`;
    }
}

// Wire up the manual search input + button (permanent panel in the sidebar)
document.addEventListener('DOMContentLoaded', () => {
    const searchInput = document.getElementById('manual-search-input');
    const searchBtn = document.getElementById('manual-search-btn');
    if (searchInput) {
        searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') performManualSearch();
        });
    }
    if (searchBtn) {
        searchBtn.addEventListener('click', performManualSearch);
    }
});

async function addToCollectionById(ptcgId, name, queueRowId, matchSource, frame) {
    // Get or create card in local DB, then open add modal
    let cardId = ptcgId;
    try {
        const resp = await fetch(`/api/cards/${encodeURIComponent(ptcgId)}/create-or-get`, { method: 'POST' });
        const result = await resp.json();
        cardId = result.card_id || result.id || ptcgId;
    } catch (e) {
        console.error('Error creating card:', e);
    }
    // Now call the original addToCollection with the resolved card ID
    addToCollection(cardId, queueRowId, matchSource, frame);
}
window.addToCollectionById = addToCollectionById;

// A capture reaches the add form in one of two shapes: a relative path the
// server already wrote (an uploaded scan), or the browser's inline data URL (a
// camera-side match, which never uploads). They travel in different fields: the
// data URL is stored as a file by /api/collection/add, so the path column only
// ever holds a path.
function frameInput(kind, value) {
    if (!value) return '';
    const isDataUrl = typeof value === 'string' && value.startsWith('data:image/');
    const name = isDataUrl ? `${kind}_data_url` : `${kind}_image_path`;
    return `<input type="hidden" name="${name}" value="${String(value).replace(/"/g, '&quot;')}">`;
}

async function addToCollection(cardId, queueRowId, matchSource, frame) {
    // The frame an add belongs to travels with the add, never with a global: a
    // binder or manual add must not attach - or label - a capture it has nothing
    // to do with. Scan results own the scan on screen; queue rows own the frame
    // they were cut from (`frame` arrives from there). Anything else gets none.
    if (frame === undefined) {
        frame = (matchSource === 'accepted' || matchSource === 'picked') && !queueRowId
            ? lastScanFrame
            : null;
    }
    // The gate's proposal only belongs to the label when the frame does.
    const proposal = frame ? (frame.proposal || lastScanProposal) : null;
    // Open add modal
    const modal = document.getElementById('add-modal');
    const modalBody = document.getElementById('add-modal-body');
    
    // Fetch card details
    const token = getAuthToken();
    const response = await fetch('/api/cards/' + cardId, {
        headers: {
            'Authorization': `Bearer ${token}`
        }
    });
    const card = await response.json();
    
    modalBody.innerHTML = `
        <h2>Add ${card.name} to Collection</h2>

        <form id="add-form" onsubmit="submitAddCollection(event)">
            <div class="form-group">
                <label>Condition</label>
                <select name="condition">
                    <option value="Mint">Mint</option>
                    <option value="Near Mint" selected>Near Mint</option>
                    <option value="Light Play">Light Play</option>
                    <option value="Moderate Play">Moderate Play</option>
                    <option value="Heavy Play">Heavy Play</option>
                    <option value="Damaged">Damaged</option>
                </select>
            </div>
            <div class="form-group">
                <label>Language</label>
                <select name="language">
                    <option value="EN" selected>English</option>
                    <option value="DE">German</option>
                    <option value="FR">French</option>
                    <option value="IT">Italian</option>
                    <option value="ES">Spanish</option>
                    <option value="JA">Japanese</option>
                    <option value="ZH">Chinese</option>
                </select>
            </div>
            <div class="form-group">
                <label>Quantity</label>
                <input type="number" name="quantity" value="1" min="1" max="99">
            </div>
            <div class="form-group">
                <label>Notes</label>
                <textarea name="notes" rows="3" placeholder="Optional notes..."></textarea>
            </div>
            <div class="form-group">
                <label>
                    <input type="checkbox" name="is_reverse_holo"> Reverse Holo
                </label>
            </div>
            <div class="form-group">
                <label>
                    <input type="checkbox" name="is_first_edition"> First Edition
                </label>
            </div>
            <input type="hidden" name="card_id" value="${cardId}">
            <input type="hidden" name="match_source" value="${matchSource || 'manual'}">
            ${proposal ? `<input type="hidden" name="match_proposed_id" value="${proposal.id}"><input type="hidden" name="match_proposed_similarity" value="${proposal.similarity}">` : ''}
            ${proposal?.secondId ? `<input type="hidden" name="match_proposed_second_id" value="${proposal.secondId}">` : ''}
            ${proposal?.second != null ? `<input type="hidden" name="match_proposed_second_similarity" value="${proposal.second}">` : ''}
            ${queueRowId ? `<input type="hidden" name="rq_row" value="${String(queueRowId).replace(/"/g, '&quot;')}">` : ''}
            ${frameInput('scan', frame?.scan)}
            ${frameInput('crop', frame?.crop)}
            <button type="submit" class="btn btn-primary">Add to Collection</button>
        </form>
    `;

    // Pre-select user language
    const prefLang = getPreferredLanguage();
    const langSelect = document.querySelector('select[name="language"]');
    if (langSelect) {
        for (let i = 0; i < langSelect.options.length; i++) {
            langSelect.options[i].selected = (langSelect.options[i].value === prefLang);
        }
    }

    modal.classList.remove('hidden');
}

async function submitAddCollection(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    
    try {
        const token = getAuthToken();
        const response = await fetch('/api/collection/add', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
            },
            body: formData
        });
        
        if (response.ok) {
            showToast('✓ ' + t('Added to collection'));
            ownedQtyMap = null; ownedShotsMap = null;  // refresh owned-count cache
            lastScanFrame = null;  // this frame belongs to this add only
            document.getElementById('add-modal').classList.add('hidden');
            initBinder();
            // Remove the just-added card from the review queue if present
            try {
                const cardId = formData.get('card_id');
                if (window.RQ) {
                    if (cardId) window.RQ.remove(cardId);
                    // The queue row that opened this form, if any. It travels in
                    // the form so a cancelled or unrelated add cannot touch it,
                    // and a corrected match (different id) still clears.
                    const rowId = formData.get('rq_row');
                    if (rowId) window.RQ.remove(rowId);
                    if (window.refreshReviewQueues) window.refreshReviewQueues();
                }
            } catch (e) { /* non-fatal */ }
        } else {
            alert(t('Error adding card'));
        }
    } catch (error) {
        alert(t('Error') + ': ' + error.message);
    }
}

async function showCandidateDetail(cardId, source = 'manual') {
    // Reuse the enhanced detail modal — it includes prices, your scan photo,
    // ownership badge and set info (the plain view lacked prices).
    return showEnhancedCardDetail(cardId, source);
}

// Modal close handlers
document.querySelectorAll('[data-close="true"]').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
    });
});

// Close modal on outside click
document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.classList.add('hidden');
        }
    });
});

// Collection loading
async function loadCollection() {
    const container = document.getElementById('collection-grid');
    container.innerHTML = '<div class="loading"><div class="spinner"></div><p>Loading collection...</p></div>';

    try {
        const token = getAuthToken();
        console.log('[loadCollection] Token:', token ? 'present (' + token.length + ' chars)' : 'MISSING');

        if (!token) {
        loadLanguagePreference();
            throw new Error('No authentication token found. Please login first.');
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout

        const response = await fetch('/api/collection?limit=50', {
            headers: {
                'Authorization': `Bearer ${token}`
            },
            signal: controller.signal
        });
        clearTimeout(timeoutId);

        console.log('[loadCollection] Status:', response.status);

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`HTTP ${response.status}: ${errorText}`);
        }

        const data = await response.json();
        console.log('[loadCollection] Data:', data);

        if (!data.items) {
            throw new Error('Invalid response format: missing items array');
        }

        if (data.items.length === 0) {
            container.innerHTML = '<p>Your collection is empty. Scan some cards to get started!</p>';
            return;
        }

        container.innerHTML = data.items.map(item => `
            <div class="collection-item">
                <img src="${item.card?.images?.large || ''}" alt="${item.card?.name || 'Unknown'}">
                <div class="collection-item-info">
                    <div class="collection-item-name">${item.card?.name || 'Unknown'}</div>
                    <div class="collection-item-meta">
                        ${item.condition} • ${item.language} • Qty: ${item.quantity}
                    </div>
                    <div class="collection-item-actions">
                        <button class="btn btn-secondary btn-small" onclick="deleteItem(${item.id})">Delete</button>
                    </div>
                </div>
            </div>
        `).join('');
    } catch (error) {
        console.error('[loadCollection] Error:', error);
        if (error.name === 'AbortError') {
            container.innerHTML = '<p>Error: Request timed out. Please check your connection.</p>';
        } else {
            container.innerHTML = '<p>Error loading collection: ' + error.message + '</p>';
        }
    }
}

async function deleteItem(itemId) {
    if (!confirm(t('Remove this card from your collection?'))) return;
    
    try {
        const token = getAuthToken();
        await fetch('/api/collection/' + itemId, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        loadCollection();
    } catch (error) {
        alert(t('Error deleting item') + ': ' + error.message);
    }
}

// Stats loading
async function loadStats() {
    const container = document.getElementById('stats-grid');
    
    try {
        const token = getAuthToken();
        const response = await fetch('/api/stats', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        const stats = await response.json();
        
        const valueEur = stats.total_value_eur || 0;
        const valueUsd = stats.total_value_usd || 0;
        const topCards = stats.top_cards || [];
        
        let topCardsHtml = '';
        if (topCards.length > 0) {
            topCardsHtml = `
                <div class="stat-card" style="grid-column: 1 / -1;">
                    <div class="stat-label" style="margin-bottom: 15px;">Most Valuable Cards</div>
                    <div class="top-cards-list">
                        ${topCards.map(c => `
                            <div class="top-card-item">
                                <div class="top-card-name">${c.name} ${c.quantity > 1 ? `(×${c.quantity})` : ''}</div>
                                <div class="top-card-value">
                                    ${c.value_eur > 0 ? `€${c.value_eur.toFixed(2)}` : ''}
                                    ${c.value_usd > 0 ? ` / $${c.value_usd.toFixed(2)}` : ''}
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        }
        
        container.innerHTML = `
            <div class="stat-card value-card">
                <div class="stat-label">Collection Value (EUR)</div>
                <div class="stat-number value-eur">€${valueEur.toFixed(2)}</div>
            </div>
            <div class="stat-card value-card">
                <div class="stat-label">Collection Value (USD)</div>
                <div class="stat-number value-usd">$${valueUsd.toFixed(2)}</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">${stats.total_items}</div>
                <div class="stat-label">Total Cards</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">${stats.unique_cards}</div>
                <div class="stat-label">Unique Cards</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">${stats.total_cards}</div>
                <div class="stat-label">Total Items</div>
            </div>
            <div class="stat-card" style="grid-column: 1 / -1;">
                <div class="stat-label" style="margin-bottom: 15px;">Cards by Set</div>
                ${stats.by_set.map(s => `<div>${s.set}: ${s.count}</div>`).join('')}
            </div>
            ${topCardsHtml}
        `;
    } catch (error) {
        container.innerHTML = '<p>Error loading stats: ' + error.message + '</p>';
    }
}

// Shared review queue — appears under every scan result in the cloud app
const rqRoot = document.getElementById('review-queue-root');
const rqOverlay = document.getElementById('review-queue-overlay');
window.__reviewQueues = [];
if (typeof mountReviewQueue === 'function') {
  const opts = {
    add(item) {
      // route "Keep" through the existing add-to-collection flow, carrying the
      // queue row id so the row clears only if this form is actually submitted
      // "Keep" means the identification was accepted as shown.
      if (item.id) addToCollection(item.id, item.id, 'accepted', window.queueScanFrame(item));
    },
  };
  if (rqRoot) window.__reviewQueues.push(mountReviewQueue(rqRoot, opts));
  // (rqOverlay removed — it duplicated the sidebar queue)
}
window.__reviewQueue = window.__reviewQueues[0];
window.refreshReviewQueues = () => window.__reviewQueues.forEach(q => q.refresh());

// Compact candidate list stored on a queue row so "Not this" can offer the
// other matches without re-scanning. URLs only — a crop data URL is what eats
// the localStorage quota, not these.
function queueCandidates(list) {
  return (list || []).filter(c => c && c.id).slice(0, 8).map(c => ({
    id: c.id,
    name: c.name || c.id,
    number: c.number || '',
    set: (c.set && (c.set.name || c.set)) || c.set_name || '',
    img: cardImageSrc(c, 'small'),
    score: c.similarity || 0,
  }));
}

// Show the identification on the fullscreen camera glass
function updateScanOverlay(c) {
  const el = document.getElementById('scan-overlay-result');
  if (!el || !c) return;
  el.innerHTML = `
    ${cardImageSrc(c, 'small') ? `<img src="${cardImageSrc(c, 'small')}" alt="">` : ''}
    <div>
      <div class="so-name">${c.name || c.id}</div>
      <div class="so-meta">${[c.number, c.rarity, c.set?.name].filter(Boolean).join(' · ')}</div>
    </div>
    <div class="so-score">${Math.round((c.similarity || 0) * 100)}%</div>`;
  // Every match reaches the glass through here, including the enhanced renderer
  // that returns before the plain one, so this is the one place that can ask for
  // the next card once the identification is on screen.
  promptNextCard();
}

async function initializeApp() {
    // Try the stored access token first; if missing/expired, the httpOnly
    // refresh cookie silently re-authenticates (survives server restarts).
    let token = getAuthToken();

    if (token) {
        const isValid = await verifyAuth(token);
        if (!isValid) {
            setAuthToken(null);
            token = null;
        }
    }

    if (!token) {
        loadLanguagePreference();
        token = (await refreshAccessToken()) ? getAuthToken() : null;
    }

    // Setup user status click handler (logout) — once, since initializeApp
    // also runs after login and would otherwise stack handlers
    const userStatus = document.getElementById('user-status');
    const userDropdown = document.getElementById('user-dropdown');
    if (userStatus && !userStatus.dataset.handlerBound) {
        userStatus.dataset.handlerBound = '1';
        userStatus.style.cursor = 'pointer';
        userStatus.title = 'Account menu';
        userStatus.addEventListener('click', async (e) => {
            e.stopPropagation();
            userDropdown?.classList.toggle('open');
        });
        // Close dropdown on outside click (only when the click is NOT inside
        // the dropdown - otherwise the language <select> would close the menu
        // the moment you try to pick a language).
        document.addEventListener('click', (e) => {
            if (!userDropdown) return;
            if (userDropdown.contains(e.target)) return;
            userDropdown?.classList.remove('open');
        });
        // Admin panel (only shown for admin accounts)
        const adminBtn = document.getElementById('user-admin');
        if (adminBtn) {
            adminBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                userDropdown?.classList.remove('open');
                openAdminModal();
            });
        }
        // Change Password button in the dropdown
        const changePasswordBtn = document.getElementById('user-change-password');
        if (changePasswordBtn) {
            changePasswordBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                userDropdown?.classList.remove('open');
                openPasswordChangeModal('current');
            });
        }
        // Sign in, from the menu a guest dismissed the modal to reach
        const signinBtn = document.getElementById('user-signin');
        if (signinBtn) {
            signinBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                userDropdown?.classList.remove('open');
                document.getElementById('login-modal')?.classList.remove('hidden');
            });
        }
        // Sign out button
        const signoutBtn = document.getElementById('user-signout');
        if (signoutBtn) {
            signoutBtn.addEventListener('click', async () => {
                if (!confirm(t('Sign out of your account?'))) return;
                try {
                    await fetch('/api/auth/logout', { method: 'POST' });
                } catch { /* offline logout still clears local state */ }
                setAuthToken(null);
                ownedQtyMap = null; ownedShotsMap = null;
                setAdminAvailability(false, null);
                localStorage.removeItem('username');
                updateUserInfo('Guest');
                document.getElementById('login-modal')?.classList.remove('hidden');
                userDropdown?.classList.remove('open');
            });
        }
    }

    // If still no valid session, show login
    if (!token) {
        loadLanguagePreference();
        const modal = document.getElementById('login-modal');
        if (modal) {
            modal.classList.remove('hidden');
        }
        return;
    }

    // Show username in the header
    const savedName = localStorage.getItem('username');
    if (savedName) updateUserInfo(savedName);

    // Load language preference and bind picker for logged-in user
    await loadLanguagePreference();
    bindLanguagePicker();

    // Load collection on tab switch
    document.querySelectorAll('.tab').forEach(tab => {
        tab.addEventListener('click', async () => {
            // Verify token before loading collection
            const currentToken = getAuthToken();
            if (!currentToken) {
                const modal = document.getElementById('login-modal');
                if (modal) {
                    modal.classList.remove('hidden');
                }
                return;
            }

            if (tab.dataset.tab === 'collection') {
                await loadCollection();
            } else if (tab.dataset.tab === 'binder') {
                await initBinder();
            } else if (tab.dataset.tab === 'gallery') {
                await initGallery();
            } else if (tab.dataset.tab === 'stats') {
                await loadStats();
            } else if (tab.dataset.tab === 'sets') {
                initSets();
            }
        });
    });
}

// Camera functionality
let cameraStream = null;
let currentMode = 'upload'; // 'upload' or 'camera'

// Mode toggle buttons
document.getElementById('mode-upload').addEventListener('click', () => switchMode('upload'));
document.getElementById('mode-camera').addEventListener('click', () => switchMode('camera'));

// Bottom navigation (mobile): highlight active tab, navigate sections
document.querySelectorAll('#bottom-nav .nav-item').forEach(item => {
    item.addEventListener('click', () => {
        // On mobile this bar is the navigation, and switchTab owns the active
        // state for both bars — so it does the whole job.
        switchTab(item.dataset.tab);
    });
});

function switchMode(mode) {
    // Graceful no-op: clicking the already-active mode button does nothing.
    if (mode === currentMode) return;

    currentMode = mode;

    // Update button states — always reflect the current mode.
    document.getElementById('mode-upload').classList.toggle('active', mode === 'upload');
    document.getElementById('mode-camera').classList.toggle('active', mode === 'camera');

    // Toggle full-screen overlay class on <body>
    document.body.classList.toggle('camera-fs', mode === 'camera');

    // Show/hide appropriate sections
        const dropZone = document.getElementById('drop-zone');
    const cameraSection = document.getElementById('camera-section');
    const scanOverlay = document.getElementById('scan-overlay');

    if (mode === 'upload') {
        dropZone.classList.remove('hidden');
        cameraSection.classList.add('hidden');
        if (scanOverlay) scanOverlay.classList.add('hidden');
        stopCamera();
        document.querySelector('.scan-layout')?.classList.remove('camera-mode');
        const stage = document.querySelector('.camera-stage');
        if (stage) stage.classList.remove('live');
    } else {
        dropZone.classList.add('hidden');
        cameraSection.classList.remove('hidden');
        // Re-opening the camera supersedes an earlier capture's review view
        preview?.classList.add('hidden');
        if (scanOverlay) scanOverlay.classList.remove('hidden');
        startCamera();
        document.querySelector('.scan-layout')?.classList.add('camera-mode');
        const stage = document.querySelector('.camera-stage');
        if (stage) stage.classList.add('live');
    }
}

async function startCamera() {
    const cameraSection = document.getElementById('camera-section');
    const video = document.getElementById('camera-preview');

    // Pre-check: verify mediaDevices is available
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        document.body.classList.remove('camera-fs');
        document.getElementById('scan-overlay')?.classList.add('hidden');
        cameraSection.innerHTML = `
            <div class="camera-prompt">
                <p>📷 Camera API not available. Your browser does not support webcam access.</p>
                <button class="btn btn-secondary" onclick="switchMode('upload')">Use Upload Instead</button>
            </div>
        `;
        return;
    }

    try {
        // Request camera access
        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: 'environment', // Use back camera on mobile
                width: { ideal: 1280 },
                height: { ideal: 720 }
            },
            audio: false
        });
        
        video.srcObject = cameraStream;
        // Muted+playsInline so mobile browsers allow autoplay without a
        // gesture chain reaching play(); swallow autoplay rejections.
        video.muted = true;
        video.playsInline = true;
        video.play().catch(e => console.warn('camera autoplay blocked:', e));

        // Show capture button
        document.getElementById('capture-btn').classList.remove('hidden');

        // Live card-detection loop: draws the single green box while the
        // camera runs. Auto-capture is handled by the Auto-Scan button.
        setTimeout(() => startLiveDetection(), 1000);

    } catch (error) {
        console.error('Camera error:', error);
        let message = 'Could not access camera. ';

        // Check if mediaDevices is available first
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            message += 'Camera API not available. Your browser does not support getUserMedia. Use upload mode instead.';
        } else if (error.name === 'NotAllowed') {
            message += 'Please allow camera permission to scan cards.';
        } else if (error.name === 'NotFoundError') {
            message += 'No camera found on this device.';
        } else if (error.name === 'SecurityError' || error.message?.includes('SecureContext')) {
            message += 'Camera requires HTTPS or localhost. If accessing via IP address, use https:// or switch to upload mode.';
        } else {
            message += error.message || 'Please try uploading an image instead.';
        }
        
        document.body.classList.remove('camera-fs');
        // The live overlay belongs to a running camera; don't leave it on screen
        // when startup failed.
        document.getElementById('scan-overlay')?.classList.add('hidden');
        cameraSection.innerHTML = `
            <div class="camera-prompt">
                <p>${message}</p>
                <button class="btn btn-secondary" onclick="switchMode('upload')">Use Upload Instead</button>
            </div>
        `;
    }
}

function stopCamera() {
    stopLiveDetection();
    if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
        cameraStream = null;
    }
}

// Which capture owns the screen. A capture bumps this the moment it takes its
// frames, and anything that finishes later carries the number it started with,
// so a slow identification cannot paint over a newer capture's glass or replace
// its next-card prompt. Results with no number (uploads, manual adds) are taken
// as current.
let captureSeq = 0;
function nextCapture() { return ++captureSeq; }
function isCurrentCapture(seq) { return seq == null || seq === captureSeq; }

// After the flash and the identification, say what to do next. The result stays
// up for a moment first, then the glass asks for the next card and holds that
// text for a beat so the live readout cannot overwrite the ask.
function promptNextCard(delay = 1400, label = 'Show the next card') {
    clearTimeout(promptNextCard._timer);
    const seq = captureSeq;
    promptNextCard._timer = setTimeout(() => {
        if (!isCurrentCapture(seq)) return;   // a newer capture owns the glass now
        const cam = document.getElementById('camera-section');
        if (!cam || cam.classList.contains('hidden')) return;   // upload mode
        const el = document.getElementById('scan-overlay-result');
        if (!el) return;
        el.innerHTML = `<span class="so-empty">${label}</span>`;
        window.__captureFeedbackUntil = Date.now() + 1800;
    }, delay);
}

// Shutter feedback: a captured frame used to be invisible until the result
// arrived, so an auto-scan attempt looked like nothing was happening (or like
// the scanner was stuck). The flash marks the instant; the one message that
// goes with it is the floating scan glass, and the live readout stands off it
// while the identification runs.
function showCaptureFeedback(label = 'Captured — next card') {
    clearTimeout(promptNextCard._timer);   // a new frame supersedes the ask
    const flash = document.getElementById('shutter-flash');
    if (flash) {
        // Deliberately not a CSS animation: main.css collapses every animation
        // to 0.001ms for users who ask for reduced motion, which left those
        // captures with no visible answer at all. A one-off flash is a state
        // change, not movement, so it is driven here instead.
        clearTimeout(showCaptureFeedback._timer);
        flash.style.opacity = '0.7';
        showCaptureFeedback._timer = setTimeout(() => { flash.style.opacity = '0'; }, 120);
    }
    const soEl = document.getElementById('scan-overlay-result');
    if (soEl) soEl.innerHTML = `<span class="so-empty">${label}</span>`;
    window.__captureFeedbackUntil = Date.now() + 2500;
}

// Capture photo from camera. `keepCamera` keeps the section visible and the
// stream alive so the auto-scan loop can re-capture the next frame.
async function capturePhoto(keepCamera = false) {
    const video = document.getElementById('camera-preview');
    const canvas = document.getElementById('camera-canvas');
    if (!video || !canvas) return;

    const ctx = canvas.getContext('2d');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);

    const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.9));
    if (!blob) return;
    currentImage = blob;
    nextCapture();   // this photo is now the one the screen belongs to

    if (keepCamera) {
        // Auto-scan: re-identify from the live frame without leaving camera mode.
        // The burst flashes once it holds its frames, so the flash means the
        // photo is taken rather than that sampling is about to start.
        if (window.__autoScan && window.__autoScan.active) {
            window.__autoScan.pending = true;
        }
        scanBtn.click();
        return;
    }

    // Manual capture: the canvas above is the photo, so mark it now.
    showCaptureFeedback();

    // Normal capture: show preview and exit camera mode
    const reader = new FileReader();
    reader.onload = (e) => {
        const previewImg = document.querySelector('#preview img');
        const preview = document.getElementById('preview');
        if (previewImg) previewImg.src = e.target.result;
        if (preview) preview.classList.remove('hidden');
    };
    reader.readAsDataURL(blob);

    // Let the shutter flash finish before the camera closes — hiding the stage in
    // the same tick leaves the tap with no visible answer at all.
    await new Promise(r => setTimeout(r, 220));

    const cameraSection = document.getElementById('camera-section');
    if (cameraSection) cameraSection.classList.add('hidden');
    // This used to reference `scanOverlay` from switchMode's scope: the
    // ReferenceError aborted the rest of capturePhoto, so stopCamera() and
    // the switch back to upload mode never ran and the page stayed stuck in
    // camera mode (full-height panel, overlay floating over the page).
    document.getElementById('scan-overlay')?.classList.add('hidden');
    stopCamera();
    switchMode('upload');
}

document.getElementById('capture-btn')?.addEventListener('click', () => capturePhoto(false));

// Stop camera button
document.getElementById('stop-camera-btn').addEventListener('click', () => {
    stopCamera();
    switchMode('upload');
});

// Live card-detection loop (draw-only): polls /api/detect to draw/update the
// single green bounding box while the camera is open. Auto-capture is driven
// by the Auto-Scan button + CLIP confidence, not by this loop.
let liveDetectionInterval = null;
let lastBrowserBest = 0; // best browser-hash similarity of the last scan (near-miss display)
let lastNearMiss = [];  // top gated-out browser guesses, for the review queue
let lastCardSeenAt = 0; // last live YOLO detection — auto-scan bursts only run while a card is in frame

function startLiveDetection() {
    if (liveDetectionInterval) return;
    // A detect() that never settles used to pin the guard forever: every later
    // tick returned early and the green box stayed dead until reload, silently.
    // Honest passes cost 100-400ms, so 8s only ever catches a real stall; slow
    // is waited out, not abandoned.
    const LIVE_TICK_TIMEOUT = 8000;
    let runningSince = 0, token = 0, failureLogged = false;   // 0 = no pass in flight
    liveDetectionInterval = setInterval(async () => {
        const camVisible = !document.getElementById('camera-section').classList.contains('hidden');
        if (!camVisible) { stopLiveDetection(); return; }
        // Browser-side YOLO11 OBB: inference is ~100-400ms locally instead of
        // ~20s on the NAS CPU, so the green box tracks the card in near real-time.
        if (!window.__cardScanner || !window.__cardScanner.ready) return;
        if (runningSince) {
            const stalledFor = Date.now() - runningSince;
            if (stalledFor < LIVE_TICK_TIMEOUT) return;
            console.warn(`[Scanner] live detect stalled ${stalledFor}ms; starting a fresh pass`);
        }
        runningSince = Date.now();
        // Each pass frees only its own slot. Without this, a pass slow enough to
        // be abandoned but that returns later would free its replacement's slot,
        // and a device that trips the limit every time would stack overlapping
        // inferences instead of holding at one.
        const mine = ++token;
        // A rejecting pass used to escape this try/finally as an unhandled
        // rejection on every tick. Log the start of a failure run and carry on:
        // the next tick retries, and a pass that keeps failing does not fill the
        // console with one line every 700ms.
        try { await detectCardInFrame(); failureLogged = false; }
        catch (err) {
            if (!failureLogged) console.warn('[Scanner] live detection pass failed:', err);
            failureLogged = true;
        }
        finally { if (mine === token) runningSince = 0; }
    }, 700);
}

function stopLiveDetection() {
    if (liveDetectionInterval) {
        clearInterval(liveDetectionInterval);
        liveDetectionInterval = null;
    }
    const overlay = document.getElementById('detection-overlay');
    if (overlay) {
        overlay.setAttribute('hidden', '');
        const poly = document.getElementById('detectionPolygon');
        if (poly) poly.setAttribute('points', '');
    }
    if (boxState.raf) { cancelAnimationFrame(boxState.raf); boxState.raf = 0; }
    boxState.shown = null; boxState.from = null; boxState.to = null;
    const cf = document.getElementById('card-frame');
    if (cf) { cf.style.display = ''; cf.classList.remove('active', 'detected', 'misaligned'); }
    const statusElement = document.getElementById('detection-status');
    if (statusElement) {
        statusElement.textContent = 'Point camera at a card';
        statusElement.className = 'detection-status';
    }
}

// Search functionality (only if elements exist)
const searchBtn = document.getElementById('search-btn');
const searchInput = document.getElementById('search-input');
if (searchBtn) {
    searchBtn.addEventListener('click', performSearch);
}
if (searchInput) {
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') performSearch();
    });
}

async function performSearch() {
    const query = document.getElementById('search-input').value.trim();
    const resultsDiv = document.getElementById('search-results');
    
    if (!query) {
        resultsDiv.innerHTML = '<p>Please enter a search term</p>';
        return;
    }
    
    resultsDiv.innerHTML = '<div class="loading"><div class="spinner"></div><p>Searching...</p></div>';
    
    try {
        const response = await fetch(`/api/collection/search?query=${encodeURIComponent(query)}`);
        const data = await response.json();
        
        if (data.results.length === 0) {
            resultsDiv.innerHTML = '<p>No cards found matching your search.</p>';
            return;
        }
        
        resultsDiv.innerHTML = data.results.map(item => `
            <div class="collection-item">
                <img src="${item.card?.images?.large || ''}" alt="${item.card?.name || 'Unknown'}">
                <div class="collection-item-info">
                    <div class="collection-item-name">${item.card?.name || 'Unknown'}</div>
                    <div class="collection-item-meta">
                        ${item.card?.set_name || ''} • ${item.card?.number || ''} • ${item.condition}
                    </div>
                    <div class="collection-item-actions">
                        <span>Qty: ${item.quantity}</span>
                    </div>
                </div>
            </div>
        `).join('');
        
    } catch (error) {
        resultsDiv.innerHTML = '<p>Error searching: ' + error.message + '</p>';
    }
}

// Export functionality
const exportCsvBtn = document.getElementById('export-csv');
if (exportCsvBtn) {
    exportCsvBtn.addEventListener('click', exportCollection);
}

async function exportCollection() {
    try {
        const token = getAuthToken();
        const response = await fetch('/api/collection/export?format=csv', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'pokemon_collection.csv';
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
    } catch (error) {
        alert(t('Export failed') + ': ' + error.message);
    }
}

// Enhanced card detail display
// (owned-count helpers live near the top of the file, next to ownedQtyMap)
function normalizeCardId(id) {
    return (id || '').replace(/^de_/, '');
}

async function getOwnedQuantity(cardId) {
    if (!getAuthToken()) return 0;
    if (!ownedQtyMap) {
        ownedQtyMap = new Map();
        ownedShotsMap = new Map();
        try {
            const response = await fetch('/api/collection?limit=500', {
                headers: { 'Authorization': `Bearer ${getAuthToken()}` }
            });
            if (response.ok) {
                const data = await response.json();
                const items = data.items || data.data || data.collection || [];
                for (const raw of items) {
                    const key = ((raw.card && raw.card.ptcg_id) || raw.ptcg_id || '');
                    if (!key) continue;
                    ownedQtyMap.set(key, (ownedQtyMap.get(key) || 0) + (raw.quantity || 1));
                    // remember the most recent scan photo + detector cut. Only
                    // real paths: older rows can still hold an inline data URL,
                    // which builds a /data/... URL nothing can serve.
                    const asPath = (v) => (typeof v === 'string' && /^scans\//.test(v) ? v : null);
                    const scanPath = asPath(raw.scan_image_path);
                    const cropPath = asPath(raw.crop_image_path);
                    if (scanPath || cropPath) {
                        const prev = ownedShotsMap.get(key);
                        const stamp = raw.added_at || '';
                        if (!prev || stamp > prev.added) {
                            ownedShotsMap.set(key, {
                                scan: scanPath,
                                crop: cropPath,
                                added: stamp
                            });
                        }
                    }
                }
            }
        } catch (error) {
            console.error('Failed to load owned counts:', error);
            ownedQtyMap = null; ownedShotsMap = null;
            return 0;
        }
    }
    // Exact match first; German-index ids (de_*) may also be stored without
    // the prefix, so fall back to the normalized key.
    const exact = ownedQtyMap.get(cardId);
    return exact != null ? exact : (ownedQtyMap.get(normalizeCardId(cardId)) || 0);
}

// Look up the stored photos for a card, tolerant of the optional de_ prefix
// on German-index ids.
function findOwnedShots(cardId) {
    if (!ownedShotsMap || !ownedShotsMap.size) return null;
    if (ownedShotsMap.has(cardId)) return ownedShotsMap.get(cardId);
    const want = normalizeCardId(cardId);
    for (const [key, value] of ownedShotsMap) {
        if (normalizeCardId(key) === want) return value;
    }
    return null;
}

async function showEnhancedCardDetail(cardId, source = 'manual') {
    // `source` rides into the add buttons below, so a card chosen from the scan's
    // other candidates is labelled picked rather than as a manual search.
    const token = getAuthToken();
    
    // Show loading state immediately
    const modal = document.getElementById('card-modal');
    const modalBody = document.getElementById('modal-body');
    modal.classList.remove('hidden');
    modalBody.innerHTML = '<div class="loading-spinner" style="padding: 40px; text-align: center;"><div class="spinner"></div><p>Loading card details...</p></div>';
    
    // Parallel fetches: card details, crop image, and owned quantity
    const [card, cropData, ownedQty] = await Promise.all([
        (async () => {
            const response = await fetch('/api/cards/' + cardId + '/details', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            return await response.json();
        })(),
        (async () => {
            try {
                const cropResp = await fetch('/api/collection/crop/' + encodeURIComponent(cardId), {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (cropResp.ok) return await cropResp.json();
            } catch (e) {}
            return null;
        })(),
        getOwnedQuantity(cardId)
    ]);

    // Overview strip: the raw capture, the detector's cut, and the library art.
    // Any of the three that exist get a thumbnail; tapping one brings it up in
    // the large frame so the user can compare capture vs. cut vs. artwork.
    const libraryUrl = card.basic_info?.images?.large || card.basic_info?.images?.small || '';
    const ownedShots = findOwnedShots(cardId);
    const scanUrl = (ownedShots?.scan ? `/data/${ownedShots.scan}` : null)
        || (cropData?.kind === 'scan' ? cropData.url : null);
    const cutUrl = (ownedShots?.crop ? `/data/${ownedShots.crop}` : null)
        || (cropData?.kind === 'crop' ? cropData.url : null);

    const shots = [];
    if (scanUrl) shots.push({ label: 'Original capture', url: scanUrl });
    if (cutUrl) shots.push({ label: 'Cut card', url: cutUrl });
    if (libraryUrl) shots.push({ label: 'Library', url: libraryUrl });

    // Start on the library artwork when we have it (the "official" look),
    // otherwise on whatever the user actually shot.
    let mainShot = shots.findIndex(s => s.label === 'Library');
    if (mainShot < 0) mainShot = 0;

    const overviewHtml = shots.length > 1 ? `
        <div class="card-overview" data-count="${shots.length}">
            ${shots.map((shot, i) => `
                <button type="button" class="shot${i === mainShot ? ' active' : ''}"
                        data-shot-url="${shot.url}" title="${shot.label}">
                    <img src="${shot.url}" alt="${shot.label}" loading="lazy">
                    <span class="shot-label">${shot.label}</span>
                </button>`).join('')}
        </div>` : '';
    
    // Extract set info
    const setData = card.basic_info?.set || {};
    let setCode = setData.code || card.basic_info?.set?.code;
    // Guard: if setCode is null/undefined, try extracting from ptcg_id (e.g., de_sv03-213 -> sv03)
    // Note: ptcg_id lives inside basic_info, NOT at the top level of the response
    const cardPtcgId = card.ptcg_id || card.basic_info?.ptcg_id;
    if (!setCode && cardPtcgId) {
        setCode = cardPtcgId.replace(/^de_/, '').replace(/-.*$/, '');
    }
    // If still no setCode, use 'unknown'
    if (!setCode) {
        setCode = 'unknown';
    }
    // For German cards (de_sv03-213), strip the 'de_' prefix to get the set code
    if (setCode.startsWith('de_')) {
        setCode = setCode.replace('de_', '');
    }
    
    // Normalize: the API may hand back SQLite columns as JSON strings
    const parseJsonish = (v, fallback) => {
        if (v == null) return fallback;
        if (typeof v === 'string') {
            try { const p = JSON.parse(v); return p == null ? fallback : p; } catch { return fallback; }
        }
        return v;
    };

    // Format types
    const types = parseJsonish(card.basic_info?.types, []).map(t => 
        `<span class="type-badge">${t}</span>`
    ).join('');
    
    // Format legalities
    const legalities = parseJsonish(card.legalities, {});
    const legalBadges = Object.entries(legalities)
        .filter(([_, v]) => v === "Legal")
        .map(([k, _]) => `<span class="legal-badge">${k}</span>`)
        .join('');
    
    // Format prices if available
    let priceHtml = '';
    if (card.prices) {
        const prices = card.prices;
        priceHtml = `
            <div class="price-section">
                <h4>Market Prices</h4>
                <div class="price-table">
                    ${prices.tcgplayer?.prices?.normal?.market ? `
                        <div class="price-item">
                            <div class="price-label">TCGPlayer Market</div>
                            <div class="price-value">$${prices.tcgplayer.prices.normal.market}</div>
                        </div>
                    ` : ''}
                    ${prices.tcgplayer?.prices?.reverseHolofoil?.market ? `
                        <div class="price-item">
                            <div class="price-label">TCGPlayer Reverse Holo</div>
                            <div class="price-value">$${prices.tcgplayer.prices.reverseHolofoil.market}</div>
                        </div>
                    ` : ''}
                    ${prices.cardmarket?.prices?.avg30 ? `
                        <div class="price-item">
                            <div class="price-label">Cardmarket 30d Avg</div>
                            <div class="price-value">€${prices.cardmarket.prices.avg30}</div>
                        </div>
                    ` : ''}
                    ${prices.cardmarket?.prices?.trendPrice ? `
                        <div class="price-item">
                            <div class="price-label">Cardmarket Trend</div>
                            <div class="price-value">€${prices.cardmarket.prices.trendPrice}</div>
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    }
    
    modalBody.innerHTML = `
        <h2>${card.basic_info.name}</h2>
        <div class="enhanced-card-grid">
            <div class="card-image">
                ${overviewHtml}
                <img id="card-main-image" src="${shots[mainShot]?.url || libraryUrl}" alt="${card.basic_info.name}">
            </div>
            <div class="card-details">
                <div class="card-meta">
                    <a href="#" class="set-link" onclick="event.preventDefault(); showSetView('${setCode}')">Set: ${setData.name || 'Unknown'}</a>
                    <span>Number: ${card.basic_info.number || 'N/A'}</span>
                    <span>Rarity: ${card.basic_info.rarity || 'N/A'}</span>
                </div>
                <div class="card-types-badge">
                    ${types}
                </div>
                ${card.basic_info.hp ? `<div style="margin-top: 10px;">HP: ${card.basic_info.hp}</div>` : ''}
                ${card.basic_info.artist ? `<div style="color: var(--text-secondary); margin-top: 10px;">Artist: ${card.basic_info.artist}</div>` : ''}
                <div class="legal-badges">
                    <div style="color: var(--text-secondary); margin-bottom: 5px;">Legal in:</div>
                    ${legalBadges || '<span style="color: var(--text-secondary);">Not checked</span>'}
                </div>
                ${priceHtml}
                <div class="card-actions" style="margin-top: 20px;">
                    ${ownedQty > 0 ? `
                        <div class="owned-badge">✓ In Collection · ${ownedQty}×</div>
                        <button class="btn btn-secondary" onclick="addToCollection('${cardId}', null, '${source}')">+ Add Another</button>
                    ` : `
                        <button class="btn btn-primary" onclick="addToCollection('${cardId}', null, '${source}')">Add to Collection</button>
                    `}
                </div>
            </div>
        </div>
    `;

    // Click a thumbnail to show it in the large frame
    const mainImage = modalBody.querySelector('#card-main-image');
    modalBody.querySelectorAll('.shot').forEach(btn => {
        btn.addEventListener('click', () => {
            if (mainImage) mainImage.src = btn.dataset.shotUrl;
            modalBody.querySelectorAll('.shot').forEach(b => b.classList.toggle('active', b === btn));
        });
    });
    
    modal.classList.remove('hidden');
}

// Alias used by binder/gallery clicks
async function showCardDetail(cardId, _el) {
    await showEnhancedCardDetail(cardId);
}

// Update displayScanResult to use enhanced view for top match
const originalDisplayScanResult = displayScanResult;
displayScanResult = async function(data, container) {
    // Normalize: API returns {data, meta} envelope on success, flat {error,...} on failure
    data = data.data || data;
    // What the gate proposed for this frame, recorded with whatever is filed
    // (see the label fields in addToCollection). Set here because this override
    // is the live renderer; the original below is kept for reference only.
    const topId = data.candidates?.[0] ? (data.candidates[0].card?.id || data.candidates[0].id) : null;
    const second = topId ? runnerUp(data.candidates, topId) : null;
    lastScanProposal = data.decision === 'match' && topId
        ? { id: topId,
            similarity: +(((data.candidates[0].similarity || 0) * 100).toFixed(1)),
            secondId: second?.id ?? null,
            second: second?.similarity ?? null }
        : null;
    // The frame this verdict judged, for the add form. Recorded here because
    // this override is the live renderer: a browser-side match carries no server
    // paths, only the inline cut, and that used to mean the add had no source.
    lastScanFrame = scanShots(data);
    if (data.decision === 'match' && data.candidates.length > 0) {
        const card = data.candidates[0];
        const cardId = card.card?.id || card.id;
        // The candidate carries the browser index's name; the server stores the
        // English name on every de_* row.
        const localName = card.name;
        const ownedQty = await getOwnedQuantity(cardId);
        
        // Fetch enhanced details
        try {
            const token = getAuthToken();
            const response = await fetch('/api/cards/' + cardId + '/details', {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            const details = await response.json();
            // A guest scan, or a card the details endpoint does not hold, answers
            // without basic_info. Rendering that threw halfway through this block
            // and left the card frame blank, so fall back to the plain renderer.
            if (!details.basic_info) throw new Error('details unavailable');
            const detailImg = details.basic_info.images?.large
                || details.basic_info.images?.small
                || cardImageSrc(card);
            
            container.innerHTML = `
                <div class="card-result">
                    <h3>Card Identified: ${localName || details.basic_info.name}</h3>
                    <div class="enhanced-card-grid">
                        <div class="card-image">
                            <img src="${detailImg}" alt="${localName || details.basic_info.name}">
                        </div>
                        <div class="card-details">
                            <div class="card-meta">
                                <span>${details.basic_info.number || 'N/A'}</span>
                                <span>${details.basic_info.rarity || 'N/A'}</span>
                                <span>${details.basic_info.set?.name || details.basic_info.set || 'Unknown Set'}</span>
                            </div>
                            <div class="card-types-badge">
                                ${(Array.isArray(details.basic_info.types) ? details.basic_info.types : (details.basic_info.types ? [details.basic_info.types] : [])).map(t => `<span class="type-badge">${t}</span>`).join('')}
                            </div>
                            ${details.basic_info.hp ? `<div style="margin-top: 10px;">HP: ${details.basic_info.hp}</div>` : ''}
                            <div class="card-actions" style="margin-top: 20px;">
                                ${ownedQty > 0 ? `
                                    <div class="owned-badge">✓ In Collection · ${ownedQty}×</div>
                                    <button class="btn btn-secondary" onclick="addToCollection('${cardId}', null, 'accepted')">+ Add Another</button>
                                ` : `
                                    <button class="btn btn-primary" onclick="addToCollection('${cardId}', null, 'accepted')">Add to Collection</button>
                                `}
                                <button class="btn btn-secondary" onclick="showEnhancedCardDetail('${cardId}')">View Details</button>
                            </div>
                        </div>
                    </div>
                    ${details.prices ? `
                        <div class="price-section">
                            <h4>Market Prices</h4>
                            <div class="price-table">
                                ${details.prices.tcgplayer?.marketPrice ? `
                                    <div class="price-item">
                                        <div class="price-label">TCGPlayer</div>
                                        <div class="price-value">$${details.prices.tcgplayer.marketPrice}</div>
                                    </div>
                                ` : ''}
                                ${details.prices.cardmarket?.avg30 ? `
                                    <div class="price-item">
                                        <div class="price-label">Cardmarket (30d)</div>
                                        <div class="price-value">€${details.prices.cardmarket.avg30}</div>
                                    </div>
                                ` : ''}
                            </div>
                        </div>
                    ` : ''}
                </div>
            `;
            
            // Show other candidates — build the block as one string: appending
            // unclosed tags with `innerHTML +=` lets the parser close the list
            // immediately, which spat the rows out beside it as bare siblings.
            if (data.candidates.length > 1) {
                const rows = data.candidates.slice(1).map(candidate => `
                        <div class="candidate" onclick="showCandidateDetail('${candidate.id}')">
                            <img src="${cardImageSrc(candidate, 'small')}" alt="${candidate.name}" onerror="this.src='/static/images/placeholder.png'; this.onerror=null;">
                            <div class="candidate-name">${candidate.name}</div>
                            <div class="candidate-number">${candidate.number || ''}</div>
                        </div>
                    `).join('');
                container.innerHTML += `<div class="candidates"><h4>Other Matches</h4><div class="candidate-list">${rows}</div></div>`;
            }
            
            // Fullscreen glass + review queue + auto-scan: the override must
            // not skip the hooks the base implementation had, or the camera
            // overlay stays "Identifying…" while results land off-screen.
            const c = card;
            // This renderer returns before the plain one, so it carries the same
            // rule: only the newest capture may write the glass.
            if (isCurrentCapture(data.capture_seq)) {
                updateScanOverlay({ ...c, name: c.name || details.basic_info.name, similarity: c.similarity || 0 });
            }
            if (cardId && RQ.add({
                id: cardId,
                name: localName || details.basic_info.name || c.name || cardId,
                meta: [details.basic_info.number, details.basic_info.rarity, details.basic_info.set?.name].filter(Boolean).join(' · '),
                img: detailImg,
                score: c.similarity || 0,
                source: 'cloud',
                ...queueRowShots(data),
                candidates: queueCandidates(data.candidates),
            })) {
                if (window.refreshReviewQueues) window.refreshReviewQueues();
            }
            if (window.__autoScan && window.__autoScan.active) {
                window.__autoScan.check(c.similarity || 0, cardId || c.id);
            }
            
            return;
        } catch (error) {
            console.error('Error fetching enhanced details:', error);
        }
    }
    
    // Fall back to original display
    originalDisplayScanResult(data, container);
};


// Card detection functions
// Temporal tracking (Quickdraw pattern): once a card has been located, run
// the detector on a crop around the last quad instead of the full frame —
// effectively higher resolution on the card, faster inference, and a far more
// stable box while the user settles the card. Every 4th tick still probes the
// full frame so a new card can be picked up; a failed crop detection
// invalidates the track so the next tick falls back to full-frame.
const TRACK_MAX_GAP = 400;   // ms; a track older than this is dropped
const TRACK_PAD = 1.6;       // crop = card bbox expanded by this factor
const TRACK_FULL_EVERY = 4;  // keep probing full-frame at 1/N of ticks
const REFINE_ZOOM = 1.45;   // Quickdraw: re-detect at 1.45x on a full-frame probe
let _trackQuad = null, _trackTs = 0, _trackTick = 0;
const _trackCanvas = document.createElement('canvas');

// The corner model answers "where is something card-shaped", not "is this a
// card": a face fires it at ~0.6 confidence and gets a plausible quad, which
// is how a face ended up with a green box, a "Card detected" line and an
// auto-scan burst. Hashing the quad is what tells them apart — faces measured
// 76.2-81.0 similarity, real captures 81.9-96.2 — and the probe costs a few ms
// on a tick that already spends 100-400 ms detecting.
//
// This is a presence floor for the live view only. Identity is still decided by
// analyseFrame() and the server gate, and the manual shutter never comes
// through here, so a card too dim for this floor can still be scanned by hand.
const MIN_CARD_PRESENCE_SIM = 81;

// Ask the hash index whether the boxed quad is a card at all. Answers null when
// it cannot judge — no hashed index, or a crop it could not read — so a broken
// index can never freeze the live view.
async function cardPresence(source, det) {
    const scanner = window.__cardScanner;
    if (!scanner || !scanner.ready || !scanner.matcher) return null;
    try {
        const { cropCardStraight } = await import('/static/js/card-quickdraw.js');
        const crop = cropCardStraight(source, det);
        if (!crop || crop.width < 32 || crop.height < 32) return null;
        // Threshold 0 keeps the nearest row whatever it scores, so an empty
        // answer means the index has no rows rather than a poor card.
        const hits = await scanner.matcher.match(crop, 0, 1);
        if (!hits || !hits.length) return null;
        const best = Number(hits[0].similarity);
        if (!isFinite(best)) return null;
        return { ok: best >= MIN_CARD_PRESENCE_SIM, best };
    } catch (e) {
        return null;   // a probe must never break the live loop
    }
}

// The corner model reads a card held beside a face poorly at the resolution the
// live loop uses: on a real frame it proposed the head at 88% and never the
// card, while that same frame upscaled 1.5x proposed the card at 94% with a 0.71
// quad. One retry at that zoom — only when the native pass found no card — is
// what puts the viewfinder on the card instead of the face.
const ZOOM_RETRY = 1.5;
let _zoomCanvas = null;

async function zoomedProposals(source, zoom = ZOOM_RETRY) {
    const scanner = window.__cardScanner;
    if (!scanner || !scanner.ready) return [];
    const w = source.videoWidth || source.naturalWidth || source.width || 0;
    const h = source.videoHeight || source.naturalHeight || source.height || 0;
    if (!w || !h) return [];
    try {
        if (!_zoomCanvas) _zoomCanvas = document.createElement('canvas');
        _zoomCanvas.width = Math.round(w * zoom);
        _zoomCanvas.height = Math.round(h * zoom);
        const ctx = _zoomCanvas.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(source, 0, 0, _zoomCanvas.width, _zoomCanvas.height);
        const dets = await scanner.detectAll(_zoomCanvas);
        return dets.map(d => ({ ...d, points: d.points.map(p => [p[0] / zoom, p[1] / zoom]) }));
    } catch (e) {
        return [];   // a retry must never break the live loop
    }
}

// A printing the hash index does not hold measures ~74 against its nearest
// neighbour, the same band as a face, so the hash cannot tell them apart and the
// viewfinder said "not a card" about a card it was looking straight at. Shape
// can: a card quad is 0.72 portrait or 1.39 landscape, with room for a tilted
// card, and a head's quad is neither. This decides only what the viewfinder
// shows — identity still needs the gate, and only a hash-confirmed quad arms
// auto-capture.
function cardShaped(det) {
    if (!det || !det.points || det.points.length < 4) return false;
    if ((det.confidence || 0) < 70) return false;
    if (det.points.some(p => !isFinite(p[0]) || !isFinite(p[1]))) return false;
    const xs = det.points.map(p => p[0]), ys = det.points.map(p => p[1]);
    const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
    if (w < 60 || h < 60) return false;   // too small to read even if it is a card
    const aspect = w / h;
    return (aspect > 0.58 && aspect < 0.88) || (aspect > 1.12 && aspect < 1.75);
}

// The card among the detector's proposals: the first quad the hash calls a
// card, best-scored first. quickdraw.cards runs recognition over every
// proposal and keeps the best one; here the presence hash is enough to tell
// the card from the face that outranked it, at one hash per quad.
async function pickCardProposal(source, dets, allowUnconfirmed = false) {
    let first = null;
    for (const cand of dets) {
        // NaN fails every comparison, so a NaN confidence or coordinate has to
        // be rejected explicitly or it slips through and poisons the polygon.
        if (!cand || !cand.points || cand.points.length < 4) continue;
        if ((cand.confidence || 0) < MIN_CARD_CONF) continue;
        if (cand.points.some(p => !isFinite(p[0]) || !isFinite(p[1]))) continue;
        if (!first) first = cand;
        const presence = await cardPresence(source, cand);
        if (!presence) return cand;   // cannot judge: take it, as before
        if (presence.ok) return cand;
    }
    // Whether something is a card is the gate's call, not the hash's: a holo
    // card with glare can hash below the floor and still sit at 0.08 on the
    // server fingerprint. A capture therefore falls back to the best-scored
    // quad and lets the gate answer, exactly as it did before this check
    // existed. Only the live view insists the hash agree — there the cost of
    // being wrong is a burst fired at a face.
    return allowUnconfirmed ? first : null;
}

// A card the corner model will not propose on its own.
//
// Measured on a live frame with a card pasted into it: the model's proposals
// were the card at 97% plus two pieces of background, and on the real capture
// that motivated this they were both the face. Border evidence finds the card
// as a region even then, but its rectangle is loose — the same card hashed 78
// from it. Re-running the model inside that region at 1.45x puts its corners
// where they belong: the refined quad hashed 95. So the two detectors are used
// for what each is good at, and the hash still decides.
//
// One region refinement costs a model pass, so the live view tries it at most
// once a second: a card does not appear and disappear faster than that, and a
// face held in front of the camera must not pay for a search every 700 ms tick.
// A capture passes force: it is a single event and always worth the pass.
let _edgeFallbackAt = 0;
const EDGE_FALLBACK_MS = 1000;

async function refinedEdgeCandidate(source, force = false) {
    if (!force && Date.now() - _edgeFallbackAt < EDGE_FALLBACK_MS) return null;
    const scanner = window.__cardScanner;
    if (!scanner || !scanner.ready) return null;
    const w = source.videoWidth || source.naturalWidth || source.width || 0;
    const h = source.videoHeight || source.naturalHeight || source.height || 0;
    if (!w || !h) return null;
    try {
        const { detectCardQuads } = await import('/static/js/card-edges.js');
        const regions = detectCardQuads(source);
        for (const region of regions.slice(0, 2)) {
            const refined = await _refineQuad(source, region.points, w, h);
            if (!refined || !refined.points || (refined.confidence || 0) < MIN_CARD_CONF) continue;
            const presence = await cardPresence(source, refined);
            if (presence && !presence.ok) continue;
            return refined;
        }
    } catch (e) {
        /* a fallback must never break the scan */
    } finally {
        // Measured from when the work finished, not when it began: a slow
        // attempt must not hand the next tick a free pass.
        _edgeFallbackAt = Date.now();
    }
    return null;
}

function _updateTrack(det) {
    if (det && det.points && det.points.length >= 4 && (det.confidence || 0) > 50
        && det.points.every(p => isFinite(p[0]) && isFinite(p[1]))) {
        _trackQuad = det.points.map(p => [p[0], p[1]]);
        _trackTs = Date.now();
    } else {
        _trackQuad = null;
    }
}

async function _refineQuad(video, quad, vw, vh) {
    // Quickdraw's 1.45x re-detect: tighter crop = more pixels on the card,
    // which is what makes a small/tilted card readable. Only on full-frame
    // probes (every 4th tick), so inference stays bounded.
    const xs = quad.map(p => p[0]), ys = quad.map(p => p[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const hw = Math.max(64, (Math.max(...xs) - Math.min(...xs)) * REFINE_ZOOM / 2);
    const hh = Math.max(64, (Math.max(...ys) - Math.min(...ys)) * REFINE_ZOOM / 2);
    const x0 = Math.max(0, Math.round(cx - hw)), y0 = Math.max(0, Math.round(cy - hh));
    const x1 = Math.min(vw, Math.round(cx + hw)), y1 = Math.min(vh, Math.round(cy + hh));
    _trackCanvas.width = x1 - x0; _trackCanvas.height = y1 - y0;
    _trackCanvas.getContext('2d').drawImage(video, x0, y0, x1 - x0, y1 - y0, 0, 0, x1 - x0, y1 - y0);
    let det = null;
    try { det = await window.__cardScanner.detect(_trackCanvas); } catch (e) { det = null; }
    if (det && det.points) det.points = det.points.map(p => [p[0] + x0, p[1] + y0]);
    return det;
}

async function detectTracked(video) {
    const vw = video.videoWidth, vh = video.videoHeight;
    const fresh = _trackQuad && (Date.now() - _trackTs) < TRACK_MAX_GAP;
    if (fresh && (_trackTick++ % TRACK_FULL_EVERY) !== 0) {
        const xs = _trackQuad.map(p => p[0]), ys = _trackQuad.map(p => p[1]);
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
        const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
        const hw = Math.max(64, (Math.max(...xs) - Math.min(...xs)) * TRACK_PAD / 2);
        const hh = Math.max(64, (Math.max(...ys) - Math.min(...ys)) * TRACK_PAD / 2);
        const x0 = Math.max(0, Math.round(cx - hw)), y0 = Math.max(0, Math.round(cy - hh));
        const x1 = Math.min(vw, Math.round(cx + hw)), y1 = Math.min(vh, Math.round(cy + hh));
        _trackCanvas.width = x1 - x0; _trackCanvas.height = y1 - y0;
        _trackCanvas.getContext('2d').drawImage(video, x0, y0, x1 - x0, y1 - y0, 0, 0, x1 - x0, y1 - y0);
        let dets = [];
        try { dets = await window.__cardScanner.detectAll(_trackCanvas); } catch (e) { dets = []; }
        // Proposals come back in crop coordinates and the caller works in frame
        // coordinates, so every one of them is shifted, not just the first.
        dets = dets.map(d => ({ ...d, points: d.points.map(p => [p[0] + x0, p[1] + y0]) }));
        _updateTrack(dets[0] || null);
        return dets;   // empty means the track was lost; the next tick full-frames
    }
    let dets = await window.__cardScanner.detectAll(video);
    // A proposal most of the frame tall is a person, a table edge or other
    // large clutter: a card held under the camera is well under that.
    dets = dets.filter(d => {
        const ys = d.points.map(p => p[1]);
        return (Math.max(...ys) - Math.min(...ys)) < vh * 0.7;
    });
    _updateTrack(dets[0] || null);
    if (!dets.length) return [];
    // Full-frame probe: refine at 1.45x when the card is small in frame
    // (Quickdraw pattern — a big card needs no second pass, a small/tilted
    // one reads far better on a tight crop). Keep the sharper read only if
    // it didn't lose confidence.
    const first = dets[0];
    if ((first.confidence || 0) > 50) {
        const ys0 = first.points.map(p => p[1]);
        const cardH = Math.max(...ys0) - Math.min(...ys0);
        if (cardH < vh * 0.6) {
            const refined = await _refineQuad(video, first.points, vw, vh);
            if (refined && refined.points && (refined.confidence || 0) >= (first.confidence || 0)) {
                dets[0] = refined;
                _updateTrack(refined);
            }
        }
    }
    return dets;
}

async function detectCardInFrame() {
    const video = document.getElementById('camera-preview');
    const overlay = document.getElementById('detection-overlay');
    const scoreElement = document.getElementById('detection-score');
    const statusElement = document.getElementById('detection-status');
    if (!video || !video.videoWidth) return null;

    // Browser-side YOLO11 OBB — detection polygon is now drawn via SVG
    // (#detection-overlay) with glide easing, so no canvas drawing needed here.

    let dets = [];
    try {
        dets = await detectTracked(video);
    } catch (err) {
        console.error('Detection error:', err);
        return null;
    }

    // quickdraw.cards recognises every proposal and keeps the best; taking the
    // top-scored quad alone is what left this stuck on a face with the card
    // behind it. Ask the hash about each proposal in turn and keep the first
    // one it calls a card.
    let det = await pickCardProposal(video, dets);
    if (!det) {
        // The native pass missed a card the model sees at 1.5x. Retry there
        // before falling back to border evidence: the zoomed pass is the one
        // that proposes a card held beside a face at all.
        const zoomed = await zoomedProposals(video);
        det = await pickCardProposal(video, zoomed);
        if (!det) dets = dets.concat(zoomed);
    }
    if (!det) {
        // The model proposed only non-cards — usually a face. Ask the border
        // detector where a card could be and let the model place the corners;
        // without this the viewfinder stays on the face and the card in the
        // same frame is never seen.
        det = await refinedEdgeCandidate(video);
    }

    if (!det && dets.length) {
        // Proposals the hash would not name. A card-shaped quad is still worth
        // showing — an unindexed printing measures the same as a face, so the
        // hash cannot rule it out, and hiding it made the viewfinder look frozen
        // on a card it could see. Nothing is armed: lastCardSeenAt stays put, so
        // auto-scan still needs a hash-confirmed quad before it fires.
        const shaped = dets.find(cardShaped);
        if (shaped) {
            _updateTrack(null);
            if (scoreElement) scoreElement.textContent = `Detection Score: ${Math.round(shaped.confidence || 0)}%`;
            if (statusElement) {
                statusElement.textContent = 'Card in view — not named yet';
                statusElement.className = 'detection-status detecting';
            }
            const cf = document.getElementById('card-frame');
            if (cf) cf.style.display = 'none';
            updateOverlayDetection(shaped, false);
            return null;
        }
        // Proposals, and every one the hash could read was not a card: the
        // face-in-front-of-the-camera case. Saying so is why the viewfinder
        // no longer pretends it is holding a card, and leaving
        // lastCardSeenAt alone is what keeps auto-scan from firing at it.
        _updateTrack(null);
        if (scoreElement) scoreElement.textContent = '';
        if (statusElement) {
            statusElement.textContent = 'Not a card — hold a card up to the camera';
            statusElement.className = 'detection-status detecting';
        }
        const cf = document.getElementById('card-frame');
        if (cf) cf.style.display = '';
        updateOverlayDetection(null, false);
        return null;
    }

    if (det && det.points && isFinite(det.confidence)) {
        const confidence = (det.confidence || 0) / 100; // detector reports 0-100
        const pts = det.points;
        // The hash picked this quad out of the proposals, so the tracker
        // follows the card rather than whatever the model scored highest.
        _updateTrack(det);

        // Record last YOLO detection time and clear any stale "no card" state
        lastCardSeenAt = Date.now();

        const cardFrame = document.getElementById('card-frame');
        if (cardFrame) cardFrame.style.display = 'none';
        if (scoreElement) {
            scoreElement.textContent = `Detection Score: ${Math.round(confidence * 100)}%`;
            scoreElement.className = 'detection-score ' +
                (confidence > 0.7 ? 'high' : confidence > 0.5 ? 'medium' : 'low');
        }
        if (statusElement) {
            statusElement.textContent = `Card detected: ${Math.round(confidence * 100)}% confidence`;
            statusElement.className = 'detection-status found';
        }
        updateOverlayDetection(det, confidence > 0.7);
        if (window.__autoScan && window.__autoScan.active) {
            window.__autoScan.noteDetection(pts);
        }
        return det;
    }

    if (scoreElement) scoreElement.textContent = '';
    if (statusElement) {
        statusElement.textContent = 'Point camera at a card';
        statusElement.className = 'detection-status detecting';
    }
    const cf = document.getElementById('card-frame');
    if (cf) cf.style.display = '';
    updateOverlayDetection(null, false);
    return null;
}

// Push the live detection readout onto the floating overlay glass so the user
// gets feedback of what the camera is looking at while it runs, not only
// after a scan completes.
const GLIDE_MS = 70;
const boxState = { shown: null, from: null, to: null, start: 0, raf: 0, view: '' };

function drawBox(quad) {
    boxState.shown = quad;
    const points = quad.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    document.getElementById('detectionPolygon').setAttribute('points', points);
}

function glideTo(quad, width, height) {
    if (!quad || quad.length < 4 || quad.some(p => !isFinite(p.x) || !isFinite(p.y))) return;
    const overlay = document.getElementById('detection-overlay');
    const view = `0 0 ${width} ${height}`;
    if (view !== boxState.view) {
        overlay.setAttribute('viewBox', view);
        boxState.view = view;
        boxState.shown = null;
    }
    if (!isFinite(width) || !isFinite(height) || width <= 0 || height <= 0) return;
    overlay.removeAttribute('hidden');
    const from = boxState.shown;
    if (from) {
        let shift = 0, best = Infinity;
        for (let k = 0; k < 4; k++) {
            let d = 0;
            for (let i = 0; i < 4; i++) d += Math.hypot(quad[(i + k) % 4].x - from[i].x, quad[(i + k) % 4].y - from[i].y);
            if (d < best) { best = d; shift = k; }
        }
        if (shift) quad = quad.map((_, i) => quad[(i + shift) % 4]);
        const size = Math.hypot(from[0].x - from[2].x, from[0].y - from[2].y) || 1;
        if (best / 4 < size * 0.6) {
            boxState.from = from;
            boxState.to = quad;
            boxState.start = performance.now();
            if (!boxState.raf) boxState.raf = requestAnimationFrame(stepGlide);
            return;
        }
    }
    if (boxState.raf) { cancelAnimationFrame(boxState.raf); boxState.raf = 0; }
    drawBox(quad);
}

function stepGlide() {
    const t = Math.min(1, Math.max(0, (performance.now() - boxState.start) / GLIDE_MS));
    const k = 1 - (1 - t) * (1 - t); // ease-out
    const interp = boxState.from.map((p, i) => ({
        x: p.x + (boxState.to[i].x - p.x) * k,
        y: p.y + (boxState.to[i].y - p.y) * k
    }));
    drawBox(interp);
    boxState.raf = t < 1 && !document.getElementById('detection-overlay').hasAttribute('hidden')
        ? requestAnimationFrame(stepGlide) : 0;
}

function qualityHint(quality = {}, cardDetected = false, quad = null) {
    if (quality.brightness < 35) return 'A little more light will help';
    if (quality.glare > 0.24) return 'Tilt the card away from reflections';
    if (!cardDetected) return 'Show the artwork and title · edges can overlap';
    if (quad && Math.min(...quad.map((p, i) => Math.hypot(p.x - quad[(i + 1) % 4].x, p.y - quad[(i + 1) % 4].y))) < 70) return 'Move a little closer to the card';
    if (quality.sharpness < 5) return 'Hold still for a moment';
    return 'Reading your card…';
}

function updateOverlayDetection(det, accepted = false) {
    const soEl = document.getElementById('scan-overlay-result');
    const overlay = document.getElementById('detection-overlay');
    if (!soEl || !overlay) return;
    if (document.getElementById('camera-section').classList.contains('hidden')) return;
    if (Date.now() < (window.__countdownUntil || 0)) return;
    // While a burst is being identified the capture feedback owns the glass'
    // text: a live tick must not overwrite "Captured — identifying…" with
    // "Card in view". The outline keeps tracking, so the viewfinder stays live.
    const fbHeld = Date.now() < (window.__captureFeedbackUntil || 0);
    if (!det || !det.points) {
        if (!fbHeld) soEl.innerHTML = '<span class="so-empty">Point camera at a card</span>';
        overlay.setAttribute('hidden', '');
        return;
    }
    const confidence = Math.round(det.confidence || 0);
    const pts = (det.points || []).map(p => ({ x: p[0], y: p[1] }));
    if (pts.length < 4 || pts.some(p => !isFinite(p.x) || !isFinite(p.y))) {
        // Bad YOLO output (NaN coords) — clear the overlay instead of
        // feeding NaN into the SVG polygon.
        if (!fbHeld) soEl.innerHTML = '<span class="so-empty">Point camera at a card</span>';
        overlay.setAttribute('hidden', '');
        return;
    }
    const vw = document.getElementById('camera-preview').videoWidth || 1;
    const vh = document.getElementById('camera-preview').videoHeight || 1;
    const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
    const bx0 = Math.min(...xs), bx1 = Math.max(...xs);
    const by0 = Math.min(...ys), by1 = Math.max(...ys);
    const inside = bx0 > vw * 0.04 && by0 > vh * 0.04 && bx1 < vw * 0.96 && by1 < vh * 0.96;
    const centred = Math.abs((bx0 + bx1) / 2 - vw / 2) < vw * 0.18
        && Math.abs((by0 + by1) / 2 - vh / 2) < vh * 0.18;
    const sized = (bx1 - bx0) * (by1 - by0) > vw * vh * 0.04;
    const cls = confidence > 70 ? 'so-found' : 'so-maybe';
    const hint = !inside || !sized ? 'Hold the whole card in view'
        : !centred ? 'Move the card to the centre'
        : accepted ? 'Card confirmed' : 'Card in view';
    if (!fbHeld) {
        soEl.innerHTML =
            `<span class="${cls}">${t('{confidence}% confidence', { confidence })}</span>` +
            `<span class="so-hint">${hint}</span>`;
    }
    // Update SVG polygon with glide
    glideTo(pts, vw, vh);
    overlay.classList.toggle('confirmed', accepted);
}

// ============================================
// BINDER (PAGE FLIP) FUNCTIONALITY
// ============================================
let pageFlip = null;
let collectionData = [];
const CARDS_PER_PAGE = 4;

async function loadBinderData() {
    try {
        const token = getAuthToken();
        if (!token) return [];
        
        const response = await fetch('/api/collection?limit=200', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) return [];
        
        const data = await response.json();
        return data.items || data.data || data.collection || [];
    } catch (error) {
        console.error('Failed to load binder data:', error);
        return [];
    }
}

// Normalize a /api/collection item to flat fields for binder/gallery rendering
function normalizeCollectionItem(raw) {
    const c = raw.card || {};
    return {
        id: raw.id,
        card_id: raw.card_id,
        ptcg_id: c.ptcg_id || '',
        card_name: c.name || raw.card_name || 'Unknown',
        image_url: c.images?.large || c.images?.small || raw.crop_image_path || raw.scan_image_path || '',
        set_id: c.ptcg_id ? c.ptcg_id.split('-')[0] : '',
        set_info: c.set?.name || c.set_name || '',
        glow_tier: raw.glow_tier || '',
        rarity: c.rarity || raw.rarity || '',
        is_reverse_holo: !!raw.is_reverse_holo,
        types: c.types || [],
    };
}

// Map our (multilingual + symbol) DB rarity values to the poke-holo.simey.me
// data-rarity effect keys that holo-effects.css selects on.
function classifyHoloEffect(card) {
    const r = (card.rarity || '').trim().toLowerCase();
    if (card.is_reverse_holo) return 'reverse holo';
    if (r.includes('vmax')) return 'rare holo vmax';
    if (r.includes('vstar')) return 'rare holo vstar';
    
    // Full Art / Ultra Rare variants (includes Hidden Brilliance, Illustration Rare, etc.)
    if (r.includes('ultra') || r.includes('illustration') || r.includes('hidden brill') || 
        r.includes('full art') || r.includes('seltene illustration') || r.includes('besondere illustration') ||
        r === '☆' || r === '☆☆' || r.includes('selten, illustration')) return 'rare ultra';
    
    // Secret Rare / Crown Rare variants  
    if (r.includes('crown') || r.includes('secret') || r.includes('sauer') || r.includes('holo secret') ||
        r === '☆☆☆' || r === '♛♛' || r === '♛' || r.includes('selten, besondere')) return 'rare secret';
    
    // Rainbow Rare variants
    if (r.includes('rainbow')) return 'rare rainbow';
    
    // Radiant variants
    if (r.includes('radiant') || r.includes('strahlend')) return 'radiant rare';
    
    // Pokemon V variants (German and English)
    if (/ selten v$|rare holo v$|\bdoppelselten\b|◇◇◇◇/.test(r)) return 'rare holo v';
    
    // Regular Holo variants
    if (/holograf|rare holo|lv\.x/.test(r)) return 'rare holo';
    
    // Common/Uncommon/Promo (no holo effect)
    return 'common';
}

function buildBinderPages(cards) {
    const container = document.getElementById('flipbook');
    if (!container) return;  // Guard: element may have been removed during async load
    container.innerHTML = '';
    
    // Cover page
    const coverPage = document.createElement('div');
    coverPage.className = 'page';
    coverPage.setAttribute('data-density', 'hard');
    coverPage.innerHTML = `
        <div class="page-content cover">
            <div class="cover-inner">
                <h2>My Collection</h2>
                <p>${cards.length} card${cards.length !== 1 ? 's' : ''} in binder</p>
                <button id="start-scanning" class="btn btn-primary" onclick="switchTab('scan')">Start Scanning</button>
            </div>
        </div>
    `;
    container.appendChild(coverPage);
    
    // Data pages (4 cards per page)
    for (let i = 0; i < cards.length; i += CARDS_PER_PAGE) {
        const pageCards = cards.slice(i, i + CARDS_PER_PAGE);
        const page = document.createElement('div');
        page.className = 'page';
        page.setAttribute('data-density', 'soft');
        
        let cardsHTML = '<div class="page-content">';
        pageCards.forEach(raw => {
            const card = normalizeCollectionItem(raw);
            const cardName = card.card_name;
            const imgUrl = card.image_url;
            const detailId = card.ptcg_id || card.card_id || card.id;
            cardsHTML += `
                <div class="binder-card" data-glow-tier="${card.glow_tier}" onclick="showCardDetail('${detailId}', this)">
                    <img src="${imgUrl}" alt="${cardName}" loading="lazy">
                    <div class="binder-card-overlay">${cardName}</div>
                </div>
            `;
        });
        
        // Fill empty slots
        for (let j = pageCards.length; j < CARDS_PER_PAGE; j++) {
            cardsHTML += '<div class="empty-page">Empty Slot</div>';
        }
        
        cardsHTML += '</div>';
        page.innerHTML = cardsHTML;
        container.appendChild(page);
    }
    
    // Landscape spreads pair data pages after the hard cover. When the data
    // page count is odd, the last spread would show a lone left page with the
    // dark container showing through on the right — pad with a blank page.
    const dataPages = Math.ceil(cards.length / CARDS_PER_PAGE);
    if (dataPages % 2 === 1) {
        const blankPage = document.createElement('div');
        blankPage.className = 'page';
        blankPage.setAttribute('data-density', 'soft');
        blankPage.innerHTML = '<div class="page-content"><div class="empty-page"></div></div>';
        container.appendChild(blankPage);
    }
    
    return 1 + dataPages;
}

async function initBinder() {
    const container = document.getElementById('flipbook');
    if (!container) return;
    
    // Destroy existing instance
    if (pageFlip) {
        pageFlip.destroy();
        pageFlip = null;
    }
    
    // Clear pages
    container.innerHTML = '<div class="page"><div class="loading"><div class="spinner"></div><p>Loading binder...</p></div></div>';
    
    // Load cards
    collectionData = await loadBinderData();
    
    if (collectionData.length === 0) {
        container.innerHTML = `
            <div class="page" data-density="hard">
                <div class="page-content cover">
                    <div class="cover-inner">
                        <h2>My Binder</h2>
                        <p>Your collection is empty</p>
                        <button class="btn btn-primary" onclick="switchTab('scan')">Scan Your First Card</button>
                    </div>
                </div>
            </div>
        `;
    } else {
        buildBinderPages(collectionData);
    }
    
    // Initialize StPageFlip
    const bookEl = document.getElementById('flipbook');
    const pages = bookEl.querySelectorAll('.page');
    
    // Calculate page size based on container
    const isMobile = window.innerWidth <= 768;
    const bookContainer = document.getElementById('book-container');
    // A hidden binder tab measures 0px wide, and StPageFlip throws
    // "Invalid width or height" — after adding a card from another tab that
    // left the binder half-built. It is re-initialised when the tab opens.
    if (!bookContainer || bookContainer.offsetWidth < 200) {
        return;
    }
    const containerWidth = bookContainer.offsetWidth - (isMobile ? 20 : 60);
    const pageWidth = isMobile
        ? Math.min(containerWidth, 360)            // single page per view on phones
        : Math.min(containerWidth / 2, 380);       // two-page spread on desktop
    const pageHeight = Math.min(pageWidth * (3.5 / 2.5), 560); // Pokemon card ratio
    
    pageFlip = new St.PageFlip(bookEl, {
        width: pageWidth,
        height: pageHeight,
        size: 'fixed',
        minWidth: pageWidth,
        maxWidth: pageWidth,
        minHeight: pageHeight,
        maxHeight: pageHeight,
        drawShadow: true,
        flippingTime: 800,
        usePortrait: isMobile,   // one page per view on phones
        startZIndex: 50,
        maxShadowOpacity: 0.5,
        showCover: true,
        mobileScrollSupport: true
    });
    
    // page-flip@2.0.7 exposes loadFromHTML (capital HTML) — the old
    // loadFromHtml typo threw TypeError, so the book was never rendered:
    // only the raw source cover (with its "Start Scanning" button) remained
    // and navigation did nothing. The library adopts the passed live nodes.
    pageFlip.loadFromHTML([...pages]);
    
    // Update page info
    updatePageInfo();
    
    // Bind navigation (once — initBinder re-runs on every tab switch)
    const prevBtn = document.getElementById('prev-page');
    const nextBtn = document.getElementById('next-page');
    if (prevBtn && !prevBtn.dataset.bound) {
        prevBtn.dataset.bound = '1';
        prevBtn.addEventListener('click', () => pageFlip?.flipPrev());
    }
    if (nextBtn && !nextBtn.dataset.bound) {
        nextBtn.dataset.bound = '1';
        nextBtn.addEventListener('click', () => pageFlip?.flipNext());
    }
    
    // Listen for page turn events
    pageFlip?.on('flip', () => {
        updatePageInfo();
    });
}

function updatePageInfo() {
    const pageInfo = document.getElementById('page-info');
    if (pageFlip && pageInfo) {
        const current = pageFlip.getCurrentPageIndex() + 1;
        const total = pageFlip.getPageCount();
        pageInfo.textContent = t('Page {current} of {total}', { current, total });
        // Disable nav buttons at the edges
        const prev = document.getElementById('prev-page');
        const next = document.getElementById('next-page');
        if (prev) prev.disabled = current <= 1;
        if (next) next.disabled = current >= total;
    }
}

// ============================================
// GALLERY (INFINITE SCROLL) FUNCTIONALITY
// ============================================
let galleryPage = 1;
let galleryLoading = false;
let galleryHasMore = true;
let gallerySearchQuery = '';
let gallerySortOrder = 'newest';

// --- Card size (small / medium / big) --------------------------------------
// Layout only, so it is a per-browser preference rather than a server setting.
const GALLERY_SIZE_KEY = 'gallery_card_size';
const GALLERY_SIZES = ['small', 'medium', 'big'];
// One button cycles medium → big → small → medium.
const GALLERY_SIZE_CYCLE = ['medium', 'big', 'small'];

function getGalleryCardSize() {
    const saved = localStorage.getItem(GALLERY_SIZE_KEY);
    return GALLERY_SIZES.includes(saved) ? saved : 'medium';
}

function nextGallerySize(size) {
    const i = GALLERY_SIZE_CYCLE.indexOf(size);
    return GALLERY_SIZE_CYCLE[(i + 1) % GALLERY_SIZE_CYCLE.length];
}

function applyGallerySize(size) {
    if (!GALLERY_SIZES.includes(size)) return;
    const grid = document.getElementById('gallery-grid');
    if (grid) grid.dataset.size = size;
    const btn = document.getElementById('gallery-size');
    if (btn) {
        const next = nextGallerySize(size);
        btn.dataset.size = size;
        btn.title = `Card size: ${size} — click for ${next}`;
        btn.setAttribute('aria-label', `Card size: ${size} — click for ${next}`);
    }
}

function setGalleryCardSize(size) {
    if (!GALLERY_SIZES.includes(size)) return;
    try { localStorage.setItem(GALLERY_SIZE_KEY, size); } catch { /* quota */ }
}

async function loadGalleryPage() {
    if (galleryLoading || !galleryHasMore) return;
    
    galleryLoading = true;
    const grid = document.getElementById('gallery-grid');
    
    // Show loading indicator
    if (galleryPage === 1) {
        grid.innerHTML = '<div class="gallery-loading"><div class="spinner"></div><p>Loading cards...</p></div>';
    }
    
    try {
        const token = getAuthToken();
        if (!token) {
        loadLanguagePreference();
            grid.innerHTML = '<div class="gallery-loading"><p>Please login to view your gallery</p></div>';
            galleryLoading = false;
            return;
        }
        
        const limit = 20;
        const offset = (galleryPage - 1) * limit;
        
        // Filtering and ordering are the server's job: it holds the whole
        // collection, while the grid only has the pages loaded so far.
        const params = new URLSearchParams({ limit, offset, sort: gallerySortOrder });
        if (gallerySearchQuery) params.set('q', gallerySearchQuery);
        const response = await fetch(`/api/collection?${params}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) {
            throw new Error('Failed to load gallery');
        }
        
        const data = await response.json();
        const cards = (data.items || data.data || data.collection || []).map(normalizeCollectionItem);
        
        // First page: clear the loading placeholder before inserting cards
        if (galleryPage === 1) {
            grid.innerHTML = '';
        }
        
        if (cards.length === 0 && galleryPage === 1) {
            grid.innerHTML = gallerySearchQuery
                ? '<div class="gallery-end"><p>No cards match your search.</p></div>'
                : '<div class="gallery-end"><p>Your collection is empty. Start scanning cards!</p></div>';
            galleryHasMore = false;
        } else if (cards.length < limit) {
            galleryHasMore = false;
        }
        
        // Render cards
        cards.forEach(card => {
            const item = createGalleryItem(card);
            grid.appendChild(item);
        });

        // Attach electric glow canvases to newly added cards
        if (typeof scanForNewGlowElements === 'function') {
            scanForNewGlowElements();
        }

        galleryPage++;
        
    } catch (error) {
        console.error('Gallery load error:', error);
        if (galleryPage === 1) {
            grid.innerHTML = '<div class="gallery-loading"><p>Error loading gallery. Please try again.</p></div>';
        }
    } finally {
        galleryLoading = false;
    }
}

function createGalleryItem(card) {
    const item = document.createElement('div');
    item.className = 'gallery-item';
    if (card.glow_tier) item.setAttribute('data-glow-tier', card.glow_tier);

    const cardName = (card.card_name || card.name || 'Unknown').replace(/"/g, '&quot;');
    const imageUrl = card.image_url || card.scanned_image_url || '';
    const setId = card.set_id || '';
    const setInfo = card.set_info || '';
    const cardId = card.ptcg_id || card.card_id || card.id;
    const effect = classifyHoloEffect(card);
    const supertype = (card.supertype || 'Pokémon').toLowerCase().replace('é', 'e');
    const subtypes = (card.subtypes || []).join(' ').toLowerCase();
    // first element type -> color class used by the holo effects (darkness naming)
    const typeCls = (card.types && card.types[0] ? String(card.types[0]) : '')
        .toLowerCase().replace(/^dark$/, 'darkness').replace(/\s+/g, '');

    item.innerHTML = `
        <div class="holo-card ${typeCls}" data-rarity="${effect}" data-supertype="${supertype}" data-subtypes="${subtypes}">
            <div class="holo-card__translater">
                <div class="holo-card__rotator">
                    <img src="${imageUrl}" alt="${cardName}" loading="lazy">
                    <div class="holo-card__shine"></div>
                    <div class="holo-card__glare"></div>
                </div>
            </div>
        </div>
        <div class="gallery-item-info">
            <div class="gallery-item-name">${cardName}</div>
            <div class="gallery-item-meta">${setInfo || setId || 'Unknown Set'}</div>
        </div>
    `;

    // Pointer tracking, ported from the poke-holo.simey.me card JS:
    // all effects key off these custom properties.
    const holo = item.querySelector('.holo-card');
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    let resetFrame = null;
    let resetStarted = 0;
    let resetValues = null;
    const resetTargets = {
        'pointer-x': 50,
        'pointer-y': 50,
        'pointer-from-center': 0,
        'pointer-from-top': 0.5,
        'pointer-from-left': 0.5,
        'background-x': 50,
        'background-y': 50,
        'rotate-x': 0,
        'rotate-y': 0
    };
    const resetUnits = {
        'pointer-x': '%',
        'pointer-y': '%',
        'background-x': '%',
        'background-y': '%',
        'rotate-x': 'deg',
        'rotate-y': 'deg'
    };
    const readCustomProperty = (name) => {
        const value = getComputedStyle(holo).getPropertyValue(`--${name}`).trim();
        return parseFloat(value) || 0;
    };
    const cancelReset = () => {
        if (resetFrame !== null) cancelAnimationFrame(resetFrame);
        resetFrame = null;
    };
    const animateReset = (timestamp) => {
        if (resetStarted === 0) resetStarted = timestamp;
        const progress = clamp((timestamp - resetStarted) / 650, 0, 1);
        const eased = 1 - (1 - progress) ** 3;
        const style = holo.style;
        Object.entries(resetTargets).forEach(([name, target]) => {
            const value = resetValues[name] + (target - resetValues[name]) * eased;
            style.setProperty(`--${name}`, `${value.toFixed(3)}${resetUnits[name] || ''}`);
        });
        if (progress < 1) {
            resetFrame = requestAnimationFrame(animateReset);
        } else {
            resetFrame = null;
            resetStarted = 0;
        }
    };
    item.addEventListener('mousemove', (e) => {
        cancelReset();
        resetStarted = 0;
        const r = holo.getBoundingClientRect();
        const x = clamp(((e.clientX - r.left) / r.width) * 100, 0, 100);
        const y = clamp(((e.clientY - r.top) / r.height) * 100, 0, 100);
        const s = holo.style;
        s.setProperty('--pointer-x', `${x}%`);
        s.setProperty('--pointer-y', `${y}%`);
        s.setProperty('--pointer-from-center', clamp(Math.sqrt((y - 50) ** 2 + (x - 50) ** 2) / 50, 0, 1));
        s.setProperty('--pointer-from-top', (y / 100).toFixed(3));
        s.setProperty('--pointer-from-left', (x / 100).toFixed(3));
        s.setProperty('--background-x', `${x}%`);
        s.setProperty('--background-y', `${y}%`);
        // simey maps --rotate-x -> rotateY and --rotate-y -> rotateX (see base rules)
        s.setProperty('--rotate-x', `${((x - 50) / 50 * 15).toFixed(2)}deg`);
        s.setProperty('--rotate-y', `${((y - 50) / 50 * -15).toFixed(2)}deg`);
    });
    item.addEventListener('mouseleave', () => {
        cancelReset();
        resetValues = Object.fromEntries(Object.keys(resetTargets).map(name => [name, readCustomProperty(name)]));
        resetStarted = 0;
        resetFrame = requestAnimationFrame(animateReset);
    });

    // Click: spin the card, then open the detail modal (delegates to showEnhancedCardDetail)
    item.addEventListener('click', () => {
        if (!cardId) { showCardDetail(null, item); return; }
        const rotator = holo.querySelector('.holo-card__rotator');
        rotator.animate(
            [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(360deg)' }],
            { duration: 600, easing: 'cubic-bezier(0.4,0,0.2,1)' }
        ).onfinish = () => showEnhancedCardDetail(cardId);
    });

    return item;
}

function initGallery() {
    galleryPage = 1;
    galleryHasMore = true;
    galleryLoading = false;
    
    const grid = document.getElementById('gallery-grid');
    if (grid) {
        grid.innerHTML = '';
    }
    
    loadGalleryPage();
    
    // Setup infinite scroll
    window.removeEventListener('scroll', handleGalleryScroll);
    window.addEventListener('scroll', handleGalleryScroll);
    
    // Setup search (bound once — initGallery runs on every visit to the tab, and
    // a listener per visit would multiply the debounced reloads)
    const searchInput = document.getElementById('gallery-search');
    if (searchInput && !searchInput.dataset.bound) {
        searchInput.dataset.bound = '1';
        let debounceTimer;
        searchInput.addEventListener('input', (e) => {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                gallerySearchQuery = e.target.value.toLowerCase();
                resetGallery();
            }, 300);
        });
    }
    
    // Setup sort (bound once, for the same reason)
    const sortSelect = document.getElementById('gallery-sort');
    if (sortSelect && !sortSelect.dataset.bound) {
        sortSelect.dataset.bound = '1';
        sortSelect.addEventListener('change', (e) => {
            gallerySortOrder = e.target.value;
            resetGallery();
        });
    }

    // Restore and wire the card size button (bound once — initGallery runs
    // again every time the tab is opened)
    applyGallerySize(getGalleryCardSize());
    const sizeBtn = document.getElementById('gallery-size');
    if (sizeBtn && !sizeBtn.dataset.bound) {
        sizeBtn.dataset.bound = '1';
        sizeBtn.addEventListener('click', () => {
            const next = nextGallerySize(getGalleryCardSize());
            setGalleryCardSize(next);
            applyGallerySize(next);
        });
    }
}

function handleGalleryScroll() {
    if (galleryLoading || !galleryHasMore) return;
    
    const scrollBottom = window.innerHeight + window.scrollY;
    const docHeight = document.documentElement.scrollHeight;
    
    if (scrollBottom >= docHeight - 200) {
        loadGalleryPage();
    }
}

function resetGallery() {
    galleryPage = 1;
    galleryHasMore = true;
    const grid = document.getElementById('gallery-grid');
    if (grid) {
        grid.innerHTML = '';
    }
    loadGalleryPage();
}

// ============================================
// TAB NAVIGATION (Updated)
// ============================================
function switchTab(tabName) {
    // Hide all tabs
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });
    
    // Remove active from all buttons
    document.querySelectorAll('.tab').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // Show selected tab
    const tabContent = document.getElementById(`${tabName}-tab`);
    if (tabContent) {
        tabContent.classList.add('active');
    }
    
    // Activate button
    const tabBtn = document.querySelector(`.tab[data-tab="${tabName}"]`);
    if (tabBtn) {
        tabBtn.classList.add('active');
    }

    // Keep the mobile bottom bar in sync with the active section
    document.querySelectorAll('#bottom-nav .nav-item').forEach(n => {
        n.classList.toggle('active', n.dataset.tab === tabName);
    });
    
    // Handle tab-specific initialization
    if (tabName === 'binder') {
        initBinder();
    } else if (tabName === 'gallery') {
        initGallery();
    } else if (tabName === 'sets') {
        initSets();
    } else if (tabName === 'stats') {
        loadStats();
    } else if (tabName === 'collection') {
        // Keep old collection functionality if needed
        loadCollection();
    }
}
// Initialize app on page load
document.addEventListener('DOMContentLoaded', () => {
    console.log('[App] DOMContentLoaded fired');
    try {
        initializeApp();
        // Attach electric glow canvases to any pre-rendered cards
        if (typeof initElectricGlow === 'function') initElectricGlow();
        console.log('[App] initializeApp completed');
    } catch(e) {
        console.error('[App] initializeApp error:', e);
    }
});

// ============================================
// SETS VIEW
// ============================================
let setsData = [];
let setsSearchQuery = '';
let setsLanguage = 'all';
let setsEra = 'all';

const SET_LANGUAGE_LABELS = {
    en: 'English',
    de: 'German',
    fr: 'French',
    es: 'Spanish',
    it: 'Italian',
    pt: 'Portuguese',
    ja: 'Japanese'
};

// Set codes carry their language as a prefix (de_sv01); plain codes are English.
function setLanguage(set) {
    const code = String(set.code || set.id || '').toLowerCase();
    if (!code.includes('_')) return 'en';
    return code.split('_')[0] || 'en';
}

function setReleaseYear(set) {
    const match = /^(\d{4})/.exec(String(set.release_date || ''));
    return match ? Number(match[1]) : 0;
}

function setEra(set) {
    const year = setReleaseYear(set);
    return year ? `${Math.floor(year / 10) * 10}s` : 'undated';
}

async function loadSets() {
    const grid = document.getElementById('sets-grid');
    if (!grid) return;

    grid.innerHTML = '<div class="loading"><div class="spinner"></div><p>Loading sets...</p></div>';

    try {
        const response = await fetch('/api/sets');
        if (!response.ok) throw new Error('Failed to load sets');

        const data = await response.json();
        setsData = (data.sets || []).map(set => ({
            ...set,
            code: set.code || set.id
        })).sort((a, b) => {
            // Sort by release date descending
            const dateA = a.release_date ? new Date(a.release_date) : new Date(0);
            const dateB = b.release_date ? new Date(b.release_date) : new Date(0);
            return dateB - dateA;
        });

        buildSetFilters();
        renderSets();
    } catch (error) {
        console.error('Error loading sets:', error);
        grid.innerHTML = '<div class="error-state"><p>Failed to load sets. Please try again.</p></div>';
    }
}

// Fill the filter dropdowns from whatever the catalogue actually contains, so
// no option can come back empty and new languages/decades appear on their own.
function buildSetFilters() {
    const languageSelect = document.getElementById('sets-language');
    if (languageSelect) {
        const languages = [...new Set(setsData.map(setLanguage))].sort((a, b) =>
            (SET_LANGUAGE_LABELS[a] || a).localeCompare(SET_LANGUAGE_LABELS[b] || b)
        );
        languageSelect.innerHTML = '<option value="all">All languages</option>' +
            languages.map(code => `<option value="${code}">${SET_LANGUAGE_LABELS[code] || code.toUpperCase()}</option>`).join('');
        languageSelect.value = languages.includes(setsLanguage) ? setsLanguage : 'all';
        setsLanguage = languageSelect.value;
    }

    const eraSelect = document.getElementById('sets-era');
    if (eraSelect) {
        const eras = [...new Set(setsData.map(setEra))];
        const decades = eras.filter(era => era !== 'undated').sort().reverse();
        if (eras.includes('undated')) decades.push('undated');
        eraSelect.innerHTML = '<option value="all">All dates</option>' +
            decades.map(era => `<option value="${era}">${era === 'undated' ? 'No date' : era}</option>`).join('');
        eraSelect.value = decades.includes(setsEra) ? setsEra : 'all';
        setsEra = eraSelect.value;
    }
}

// A set owns several pack arts; pick one per page view so the wall of boxes
// looks varied without reshuffling whenever a filter re-renders the grid.
const SET_ART_PICKS = new Map();

function setArtUrl(set) {
    const boosters = (set.images && set.images.boosters) || [];
    if (!boosters.length) return '';
    const key = set.code || set.id;
    if (!SET_ART_PICKS.has(key)) {
        SET_ART_PICKS.set(key, boosters[Math.floor(Math.random() * boosters.length)]);
    }
    return SET_ART_PICKS.get(key);
}

function renderSets() {
    const grid = document.getElementById('sets-grid');
    if (!grid) return;

    const query = setsSearchQuery.trim().toLowerCase();
    const filtered = setsData.filter(set => {
        if (query) {
            const haystack = `${set.name || ''} ${set.code || ''} ${set.series || ''}`.toLowerCase();
            if (!haystack.includes(query)) return false;
        }
        if (setsLanguage !== 'all' && setLanguage(set) !== setsLanguage) return false;
        if (setsEra !== 'all' && setEra(set) !== setsEra) return false;
        return true;
    });

    const count = document.getElementById('sets-count');
    if (count) count.textContent = `${filtered.length} of ${setsData.length} sets`;

    if (filtered.length === 0) {
        grid.innerHTML = '<div class="no-sets"><p>No sets found</p></div>';
        return;
    }

    grid.innerHTML = filtered.map(set => {
        // Symbol and logo share one fixed-height slot so every box lines up,
        // whatever the artwork's proportions are.
        const setImages = set.images || {};
        const logoUrl = setImages.logo || '';
        const symbolUrl = setImages.symbol || '';
        const mark = symbolUrl
            ? `<img class="set-mark-symbol" src="${symbolUrl}" alt="" loading="lazy" decoding="async">`
            : (logoUrl ? `<img src="${logoUrl}" alt="" loading="lazy" decoding="async">` : '');
        const artUrl = setArtUrl(set);
        const released = set.release_date
            ? new Date(set.release_date).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
            : '';

        return `
        <div class="set-item" onclick="showSetView('${set.code}')">
            ${artUrl ? `<img class="set-item-art" src="${artUrl}" alt="" loading="lazy" decoding="async">` : ''}
            <div class="set-item-body">
                <span class="set-mark">${mark}</span>
                <div class="set-item-name">${set.name}</div>
                ${(set.series && set.series !== set.code) ? `<div class="set-item-series">${set.series}</div>` : ''}
                <div class="set-item-foot">
                    ${set.total ? `<span class="set-item-total">${set.total} cards</span>` : ''}
                    ${(set.total && released) ? '<span class="set-item-dot">·</span>' : ''}
                    ${released ? `<span class="set-item-date">${released}</span>` : ''}
                </div>
            </div>
        </div>
    `;
    }).join('');
}

async function showSetView(setCode) {
    // Use relative paths for API calls - works both locally and via QNAP cloud proxy
    const apiBase = '';
    
    const setsView = document.getElementById('sets-view');
    const detailView = document.getElementById('set-detail-view');
    const content = document.getElementById('set-detail-content');

    if (!setsView || !detailView || !content) return;

    // Hide sets list, show detail
    setsView.classList.add('hidden');
    detailView.classList.remove('hidden');

    content.innerHTML = '<div class="loading"><div class="spinner"></div><p>Loading set details...</p></div>';

    try {
        const response = await fetch(`${apiBase}/api/sets/${encodeURIComponent(setCode)}/cards`);
        if (!response.ok) throw new Error('Failed to load set');

        const data = await response.json();
        const set = data.set;
        const cards = data.cards || [];

        // Get total cards from sets API if available
        const setInfo = setsData.find(s => s.code === setCode || s.id === setCode);
        const totalCards = setInfo?.total || set.total_cards || cards.length;

        // Build card grid HTML
                let cardsHtml = '';
                cards.forEach(card => {
                    const cardName = card.name || 'Unknown';
                    const cardNumber = card.number || '';
                    const cardRarity = card.rarity || '';

                    // Build image URL: prefer stored images, fall back to constructed path
                    let ImgUrl = card.images?.large || card.images?.small || '';
                    if (!ImgUrl && card.ptcg_id) {
                        ImgUrl = `/static/card_images/tcgdex/en/${card.ptcg_id}.png`;
                    }

                    cardsHtml += `
                        <div class="set-card-item" onclick="event.stopPropagation(); showEnhancedCardDetail('${card.ptcg_id}')">
                            ${ImgUrl
                                ? `<img src="${ImgUrl}" alt="${cardName}" loading="lazy" onerror="this.style.display='none'; this.parentElement.querySelector('.no-image').style.display='flex'">`
                                : '<div class="no-image">No Image</div>'
                            }
                            <div class="set-card-info">
                                <div class="set-card-name">${cardName}</div>
                                <div class="set-card-meta">${cardNumber} · ${cardRarity}</div>
                            </div>
                        </div>
                    `;
                });

        if (cards.length === 0) {
            cardsHtml = '<div class="no-cards">No cards found in this set.</div>';
        }

        const setImages = set.images || {};
        const setMark = setImages.logo || setImages.symbol || '';

        content.innerHTML = `
            <div class="set-hero">
                ${setMark ? `<img class="set-hero-img" src="${setMark}" alt="${set.name || setCode} set logo" loading="lazy">` : ''}
                <div>
                    <h2>${set.name || setCode}</h2>
                    <div class="set-meta">
                        ${set.series ? `<span class="set-meta-item"><strong>Series:</strong> ${set.series}</span>` : ''}
                        ${set.release_date
                            ? `<span class="set-meta-item"><strong>Released:</strong> ${new Date(set.release_date).toLocaleDateString()}</span>`
                            : ''
                        }
                        <span class="set-meta-item"><strong>Total:</strong> ${totalCards} cards</span>
                        <span class="set-meta-item"><strong>In Database:</strong> ${cards.length} cards</span>
                    </div>
                </div>
            </div>
            <div class="set-cards-header">
                <h3>Card Collection (${cards.length})</h3>
            </div>
            <div class="set-cards-grid">
                ${cardsHtml}
            </div>
        `;
    } catch (error) {
        console.error('Error loading set:', error);
        content.innerHTML = '<div class="error-state"><p>Failed to load set details. Please try again.</p></div>';
    }
}

function hideSetView() {
    const setsView = document.getElementById('sets-view');
    const detailView = document.getElementById('set-detail-view');

    if (setsView) setsView.classList.remove('hidden');
    if (detailView) detailView.classList.add('hidden');
}

function initSets() {
    // Load sets
    loadSets();

    // Setup search
    const searchInput = document.getElementById('sets-search');
    if (searchInput) {
        let debounceTimer;
        searchInput.addEventListener('input', (e) => {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                setsSearchQuery = e.target.value;
                renderSets();
            }, 300);
        });
    }

    // Setup filters (bound once — the tab can be re-activated)
    const languageSelect = document.getElementById('sets-language');
    if (languageSelect && !languageSelect.dataset.bound) {
        languageSelect.dataset.bound = '1';
        languageSelect.addEventListener('change', (e) => {
            setsLanguage = e.target.value;
            renderSets();
        });
    }

    const eraSelect = document.getElementById('sets-era');
    if (eraSelect && !eraSelect.dataset.bound) {
        eraSelect.dataset.bound = '1';
        eraSelect.addEventListener('change', (e) => {
            setsEra = e.target.value;
            renderSets();
        });
    }
}

    // Password change modal toggle from user menu
    const passwordChangeModal = document.getElementById('password-change-modal');
    const changePasswordLinks = document.querySelectorAll('[data-change-password]');
    if (passwordChangeModal) {
        changePasswordLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const mode = link.dataset.changePassword;
                // Show the appropriate form mode
                document.querySelectorAll('.auth-tabs button').forEach(btn => {
                    btn.classList.toggle('active', btn.dataset.changePassword === mode);
                });
                // tab values are "current" / "reset" but the form ids are
                // change-password-form / reset-password-form — matching on
                // `${mode}-password-form` hid both forms.
                const targetFormId = mode === 'reset' ? 'reset-password-form' : 'change-password-form';
                document.querySelectorAll('.auth-form').forEach(form => {
                    form.style.display = form.id === targetFormId ? 'block' : 'none';
                });
                passwordChangeModal.classList.remove('hidden');
            });
        });
        // Close modal on outside click
        passwordChangeModal.addEventListener('click', (e) => {
            if (e.target === passwordChangeModal) {
                passwordChangeModal.classList.add('hidden');
            }
        });
    }

    // If still no valid session, show login

    // Password change button in user menu
    const changePasswordBtn = document.querySelector('.user-menu-button[data-change-password-mode]');
    if (changePasswordBtn && passwordChangeModal) {
        changePasswordBtn.addEventListener('click', (e) => {
            e.preventDefault();
            const mode = changePasswordBtn.dataset.changePasswordMode;
            // Show the Change Password tab (only mode for now)
            document.querySelectorAll('.auth-tabs button').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.changePassword === 'current');
            });
            document.querySelectorAll('.auth-form').forEach(form => {
                form.style.display = form.id === 'change-password-form' ? 'block' : 'none';
            });
            passwordChangeModal.classList.remove('hidden');
        });
    }

// Inject SVG electric border filters
function injectElectricFilters() {
    if (document.getElementById('electric-filters-injected')) return;
    const svgContainer = document.createElement('div');
    svgContainer.id = 'electric-filters-injected';
    svgContainer.innerHTML = `
<!-- SVG Electric Border Filters -->
<svg class="svg-filters" width="0" height="0">
    <defs>
        <!-- Gold Electric Filter -->
        <filter id="turbulent-displace-gold" x="-50%" y="-50%" width="200%" height="200%">
            <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="3" seed="1" result="noise1">
                <animate attributeName="baseFrequency" values="0.02;0.04;0.02" dur="3s" repeatCount="indefinite"/>
            </feTurbulence>
            <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="2" result="noise2">
                <animate attributeName="baseFrequency" values="0.04;0.06;0.04" dur="2.5s" repeatCount="indefinite"/>
            </feTurbulence>
            <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="3" result="noise3">
                <animate attributeName="baseFrequency" values="0.06;0.08;0.06" dur="2s" repeatCount="indefinite"/>
            </feTurbulence>
            <feComposite in="noise1" in2="noise2" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="combined1"/>
            <feComposite in="combined1" in2="noise3" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="combinedNoise"/>
            <feDisplacementMap in="SourceGraphic" in2="combinedNoise" scale="15" xChannelSelector="R" yChannelSelector="G"/>
        </filter>
        
        <!-- Silver Electric Filter -->
        <filter id="turbulent-displace-silver" x="-50%" y="-50%" width="200%" height="200%">
            <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="3" seed="4" result="noise1">
                <animate attributeName="baseFrequency" values="0.02;0.04;0.02" dur="3s" repeatCount="indefinite"/>
            </feTurbulence>
            <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="5" result="noise2">
                <animate attributeName="baseFrequency" values="0.04;0.06;0.04" dur="2.5s" repeatCount="indefinite"/>
            </feTurbulence>
            <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="6" result="noise3">
                <animate attributeName="baseFrequency" values="0.06;0.08;0.06" dur="2s" repeatCount="indefinite"/>
            </feTurbulence>
            <feComposite in="noise1" in2="noise2" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="combined1"/>
            <feComposite in="combined1" in2="noise3" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="combinedNoise"/>
            <feDisplacementMap in="SourceGraphic" in2="combinedNoise" scale="15" xChannelSelector="R" yChannelSelector="G"/>
        </filter>
        
        <!-- Bronze Electric Filter -->
        <filter id="turbulent-displace-bronze" x="-50%" y="-50%" width="200%" height="200%">
            <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="3" seed="7" result="noise1">
                <animate attributeName="baseFrequency" values="0.02;0.04;0.02" dur="3s" repeatCount="indefinite"/>
            </feTurbulence>
            <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="8" result="noise2">
                <animate attributeName="baseFrequency" values="0.04;0.06;0.04" dur="2.5s" repeatCount="indefinite"/>
            </feTurbulence>
            <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="9" result="noise3">
                <animate attributeName="baseFrequency" values="0.06;0.08;0.06" dur="2s" repeatCount="indefinite"/>
            </feTurbulence>
            <feComposite in="noise1" in2="noise2" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="combined1"/>
            <feComposite in="combined1" in2="noise3" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="combinedNoise"/>
            <feDisplacementMap in="SourceGraphic" in2="combinedNoise" scale="15" xChannelSelector="R" yChannelSelector="G"/>
        </filter>
    </defs>
</svg>
`;
    document.body.insertBefore(svgContainer.firstChild, document.body.firstChild);
}

injectElectricFilters();


// Open the Password Change modal in a given tab mode (current/reset)
function openPasswordChangeModal(mode) {
    const modal = document.getElementById('password-change-modal');
    if (!modal) return;
    mode = mode || 'current';
    document.querySelectorAll('.auth-tabs button').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.changePassword === mode);
    });
    document.querySelectorAll('.auth-form').forEach(form => {
        form.style.display = form.id === mode + '-password-form' ? 'block' : 'none';
    });
    modal.classList.remove('hidden');
}
// Forgot password link -> open the Reset Password tab of the Password Change modal
const forgotPasswordLink = document.getElementById("forgot-password-link");
if (forgotPasswordLink) {
    forgotPasswordLink.addEventListener("click", (e) => {
        e.preventDefault();
        const passwordChangeModal = document.getElementById("password-change-modal");
        if (!passwordChangeModal) return;
        // Switch to the Reset Password tab
        document.querySelectorAll(".auth-tabs button").forEach(btn => {
            btn.classList.toggle("active", btn.dataset.changePassword === "reset");
        });
        document.querySelectorAll(".auth-form").forEach(form => {
            form.style.display = form.id === "reset-password-form" ? "block" : "none";
        });
        passwordChangeModal.classList.remove("hidden");
    });
}

// Reset password form handler (public "Forgot Password" flow)
async function handleResetPasswordSubmit(e) {
    e.preventDefault();
    const email = document.getElementById("reset-email")?.value?.trim();
    const newPassword = document.getElementById("reset-new-password")?.value;
    const confirmPassword = document.getElementById("reset-confirm-password")?.value;
    const errorEl = document.getElementById("reset-password-error");
    const submitBtn = document.getElementById("reset-password-submit");

    if (!email || !newPassword || !confirmPassword) {
        if (errorEl) errorEl.textContent = "Please fill in all fields";
        return;
    }
    if (newPassword !== confirmPassword) {
        if (errorEl) errorEl.textContent = "Passwords do not match";
        return;
    }
    if (newPassword.length < 6) {
        if (errorEl) errorEl.textContent = "Password must be at least 6 characters";
        return;
    }

    if (submitBtn) submitBtn.disabled = true;
    try {
        const response = await fetch("/api/auth/reset-password", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({ email, new_password: newPassword })
        });
        const data = await response.json().catch(() => ({}));
        if (response.ok && data.success) {
            if (errorEl) { errorEl.textContent = ""; errorEl.style.color = ""; }
            // Clear form and switch back to the Login tab
            document.getElementById("reset-email").value = "";
            document.getElementById("reset-new-password").value = "";
            document.getElementById("reset-confirm-password").value = "";
            const loginModal = document.getElementById("login-modal");
            if (loginModal) {
                loginModal.classList.remove("hidden");
                document.querySelectorAll(".auth-tabs button").forEach(btn => {
                    btn.classList.toggle("active", btn.dataset.auth === "login");
                });
                document.querySelectorAll(".auth-form").forEach(form => {
                    form.classList.toggle("active", form.id === "login-form");
                });
            }
        } else {
            if (errorEl) errorEl.textContent = data.detail || "Reset failed";
        }
    } catch (error) {
        if (errorEl) errorEl.textContent = "Network error";
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

document.getElementById("reset-password-form")?.addEventListener("submit", handleResetPasswordSubmit);


// ── Admin panel ───────────────────────────────────────────────────
// Opened from User menu → Admin, only for accounts the server marks as admin.
// Everything here mirrors /api/admin, which re-checks the flag on every call.
let adminPasswordUserId = null;

function adminEscape(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[ch]));
}

async function openAdminModal() {
    if (!currentUserIsAdmin) {
        showToast(t('Admin access required'));
        return;
    }
    const modal = document.getElementById('admin-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    adminPollTries = 0;
    await refreshAdminPanel();
}

// The image scan runs in the background on the server; poll a few times while
// it is in flight so the counts appear without the admin reloading anything.
let adminPollTimer = null;
let adminPollTries = 0;

function scheduleAdminPoll(stats) {
    clearTimeout(adminPollTimer);
    const pending = !stats.images_scan_ready || stats.images_scanning;
    if (!pending || adminPollTries >= 40) return;
    const modal = document.getElementById('admin-modal');
    if (!modal || modal.classList.contains('hidden')) return;
    adminPollTries += 1;
    adminPollTimer = setTimeout(refreshAdminPanel, 4000);
}

async function refreshAdminPanel() {
    const usersEl = document.getElementById('admin-users');
    const errorEl = document.getElementById('admin-error');
    if (errorEl) errorEl.textContent = '';
    if (usersEl) usersEl.textContent = t('Loading…');
    try {
        const [usersResponse, statsResponse, dbResponse] = await Promise.all([
            fetch('/api/admin/users'),
            fetch('/api/admin/stats'),
            fetch('/api/admin/database'),
        ]);
        const failed = [usersResponse, statsResponse, dbResponse].find(r => !r.ok);
        if (failed) {
            const data = await failed.json().catch(() => ({}));
            throw new Error(data.detail || 'Could not load admin data');
        }
        const { users } = await usersResponse.json();
        renderAdminStats(await statsResponse.json());
        renderAdminDbStats(await dbResponse.json());
        renderAdminUsers(users || []);
    } catch (err) {
        if (usersEl) usersEl.textContent = '';
        if (errorEl) errorEl.textContent = err.message || 'Could not load admin data';
    }
}

function renderAdminFactGrid(el, facts) {
    if (!el) return;
    el.innerHTML = facts.map(([label, value, hint]) =>
        `<div class="admin-stat"${hint ? ` title="${adminEscape(hint)}"` : ''}>` +
        `<span class="admin-stat-value">${adminEscape(value)}</span>` +
        `<span class="admin-stat-label">${adminEscape(label)}</span></div>`
    ).join('');
}

function renderAdminStats(stats) {
    renderAdminFactGrid(document.getElementById('admin-stats'), [
        ['Users', stats.users],
        ['Admins', stats.admins],
        ['Active sessions', stats.active_sessions],
        ['Collection rows', stats.collection_items],
        ['Cards owned', stats.cards_owned],
        ['Sets', stats.sets],
    ]);
}

function renderAdminDbStats(stats) {
    const value = v => (v === null || v === undefined) ? '…' : v;
    const percent = (part, total) => {
        if (part === null || part === undefined || !total) return '';
        return `${Math.round((part / total) * 100)}%`;
    };
    const total = stats.cards_total || 0;
    renderAdminFactGrid(document.getElementById('admin-db-stats'), [
        ['Cards in database', value(stats.cards_total)],
        ['Cards with image', value(stats.cards_with_image), percent(stats.cards_with_image, total)],
        ['Cards without image', value(stats.cards_without_image), percent(stats.cards_without_image, total)],
        ['Cards with price', value(stats.cards_with_price), percent(stats.cards_with_price, total)],
        ['Cards without price', value(stats.cards_without_price), percent(stats.cards_without_price, total)],
        ['Price cache rows', value(stats.price_rows)],
        ['Corrections', value(stats.corrections_total)],
        ['Pending review', value(stats.corrections_pending)],
        ['Confirmed', value(stats.corrections_confirmed)],
        ['Rejected', value(stats.corrections_rejected)],
        ['Corrections with image', value(stats.corrections_with_image)],
        ['Database size', stats.database_mb == null ? '…' : `${stats.database_mb} MB`],
    ]);

    const missingEl = document.getElementById('admin-missing-images');
    if (missingEl) {
        const examples = stats.missing_image_examples || [];
        if (!stats.images_scan_ready && stats.images_scanning) {
            missingEl.innerHTML = '<p class="admin-missing-title">Scanning card images…</p>';
        } else if (!examples.length) {
            missingEl.innerHTML = '';
        } else {
            missingEl.innerHTML = `<p class="admin-missing-title">Cards without a usable image (first ${examples.length})</p>` +
                `<ul class="admin-missing-list">` + examples.map(card =>
                    `<li><code>${adminEscape(card.ptcg_id)}</code> ${adminEscape(card.name)}</li>`
                ).join('') + '</ul>';
        }
    }
    scheduleAdminPoll(stats);
}

function renderAdminUsers(users) {
    const el = document.getElementById('admin-users');
    if (!el) return;
    const countEl = document.getElementById('admin-user-count');
    if (countEl) countEl.textContent = `${users.length} ${users.length === 1 ? 'account' : 'accounts'}`;
    if (!users.length) {
        el.innerHTML = '<p class="admin-empty">No accounts yet.</p>';
        return;
    }
    const rows = users.map(user => {
        const isSelf = user.id === currentUserId;
        return `<tr data-user-id="${user.id}">
            <td>
                <span class="admin-username">${adminEscape(user.username)}</span>
                ${user.is_admin ? '<span class="admin-badge">admin</span>' : ''}
                ${isSelf ? '<span class="admin-badge self">you</span>' : ''}
            </td>
            <td class="admin-email">${adminEscape(user.email)}</td>
            <td class="admin-joined">${adminEscape((user.created_at || '').slice(0, 10))}</td>
            <td class="admin-collection">${Number(user.card_count) || 0} <span class="admin-dim">(${Number(user.item_count) || 0} rows)</span></td>
            <td class="admin-actions">
                <button type="button" class="admin-btn" data-action="password">Password</button>
                ${isSelf ? '' : `<button type="button" class="admin-btn" data-action="role">${user.is_admin ? 'Revoke admin' : 'Make admin'}</button>
                <button type="button" class="admin-btn danger" data-action="delete">Delete</button>`}
            </td>
        </tr>`;
    }).join('');
    el.innerHTML = `<table class="admin-table">
        <thead><tr><th>User</th><th>Email</th><th>Joined</th><th>Collection</th><th>Actions</th></tr></thead>
        <tbody>${rows}</tbody>
    </table>`;
}

async function adminRequest(url, options = {}) {
    const errorEl = document.getElementById('admin-error');
    if (errorEl) errorEl.textContent = '';
    try {
        const response = await fetch(url, {
            ...options,
            headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            if (errorEl) errorEl.textContent = data.detail || 'Request failed';
            return null;
        }
        await refreshAdminPanel();
        return data;
    } catch {
        if (errorEl) errorEl.textContent = 'Network error';
        return null;
    }
}

function openAdminPasswordForm(userId, row) {
    const form = document.getElementById('admin-password-form');
    if (!form) return;
    adminPasswordUserId = userId;
    const nameEl = document.getElementById('admin-password-user');
    if (nameEl) nameEl.textContent = row.querySelector('.admin-username')?.textContent?.trim() || `#${userId}`;
    form.classList.remove('hidden');
    document.getElementById('admin-password-input')?.focus();
}

function closeAdminPasswordForm() {
    adminPasswordUserId = null;
    document.getElementById('admin-password-form')?.classList.add('hidden');
    const input = document.getElementById('admin-password-input');
    if (input) input.value = '';
}

async function handleAdminUserAction(e) {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const row = btn.closest('tr[data-user-id]');
    if (!row) return;
    const userId = Number(row.dataset.userId);
    const action = btn.dataset.action;

    if (action === 'password') {
        openAdminPasswordForm(userId, row);
        return;
    }

    if (action === 'role') {
        const makeAdmin = btn.textContent.trim() === 'Make admin';
        if (!confirm(t(makeAdmin ? 'Give this account admin rights?' : 'Remove admin rights from this account?'))) return;
        await adminRequest(`/api/admin/users/${userId}`, {
            method: 'PATCH',
            body: JSON.stringify({ is_admin: makeAdmin }),
        });
        return;
    }

    if (action === 'delete') {
        const name = row.querySelector('.admin-username')?.textContent?.trim() || 'this user';
        if (!confirm(`${t('Delete')} ${name}? ${t('Their collection, binders and sessions are removed too.')}`)) return;
        await adminRequest(`/api/admin/users/${userId}`, { method: 'DELETE' });
    }
}

async function handleAdminPasswordSubmit(e) {
    e.preventDefault();
    const input = document.getElementById('admin-password-input');
    const errorEl = document.getElementById('admin-error');
    const password = input?.value || '';
    if (password.length < 8) {
        if (errorEl) errorEl.textContent = 'Password must be at least 8 characters';
        return;
    }
    if (!adminPasswordUserId) return;
    const data = await adminRequest(`/api/admin/users/${adminPasswordUserId}/password`, {
        method: 'POST',
        body: JSON.stringify({ new_password: password }),
    });
    if (data) {
        closeAdminPasswordForm();
        showToast(t('Password updated'));
    }
}

document.getElementById('admin-users')?.addEventListener('click', handleAdminUserAction);
document.getElementById('admin-password-form')?.addEventListener('submit', handleAdminPasswordSubmit);
document.getElementById('admin-password-cancel')?.addEventListener('click', closeAdminPasswordForm);


// ── Admin: card corrections ───────────────────────────────────────
// Users report a wrong identification from the review queue; here the admin
// checks each one against the crop, confirms or rejects it, and can point it at
// the right card when the user picked the wrong one.
let adminCorrStatus = 'all';

function adminShowTab(name) {
    document.querySelectorAll('.admin-tab').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.adminTab === name);
    });
    document.querySelectorAll('.admin-panel').forEach(panel => {
        panel.classList.toggle('active', panel.dataset.adminPanel === name);
    });
    if (name === 'corrections') loadCorrections();
}

async function loadCorrections() {
    const el = document.getElementById('admin-corrections');
    if (!el) return;
    el.textContent = t('Loading…');
    try {
        const response = await fetch(`/api/admin/corrections?status=${encodeURIComponent(adminCorrStatus)}&limit=50`);
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.detail || 'Could not load corrections');
        renderCorrections(data.corrections || [], data.counts || {});
    } catch (err) {
        el.innerHTML = `<p class="admin-empty">${adminEscape(err.message)}</p>`;
    }
}

function renderCorrections(corrections, counts) {
    const el = document.getElementById('admin-corrections');
    if (!el) return;
    document.querySelectorAll('#admin-corr-filters .admin-filter').forEach(btn => {
        const status = btn.dataset.corrStatus;
        const count = status === 'all' ? counts.total : counts[status];
        const base = btn.dataset.label || btn.textContent.trim().split(' (')[0];
        btn.dataset.label = base;
        btn.textContent = count === undefined ? base : `${base} (${count})`;
        btn.classList.toggle('active', status === adminCorrStatus);
    });
    if (!corrections.length) {
        el.innerHTML = '<p class="admin-empty">No corrections in this filter.</p>';
        return;
    }
    el.innerHTML = corrections.map(c => {
        const status = c.review_status || 'pending';
        const thumb = c.crop_image_path || c.scan_image_path;
        const score = c.score ? `${(Number(c.score) * 100).toFixed(1)}%` : '—';
        const who = c.username || 'guest';
        return `<div class="corr-row" data-correction-id="${c.id}">
            ${thumb ? `<img class="corr-thumb" src="/data/${adminEscape(thumb)}" alt="" loading="lazy">` : '<div class="corr-thumb empty"></div>'}
            <div class="corr-body">
                <div class="corr-line"><span class="corr-label">said</span>
                    <span class="corr-card">${adminEscape(c.wrong_name || '—')}</span>
                    <code>${adminEscape(c.wrong_id || '')}</code></div>
                <div class="corr-line"><span class="corr-label">user says</span>
                    <span class="corr-card correct">${adminEscape(c.correct_name || '—')}</span>
                    <code>${adminEscape(c.correct_id || '')}</code></div>
                <div class="corr-meta">
                    <span class="corr-status ${adminEscape(status)}">${adminEscape(status)}</span>
                    <span>${adminEscape(c.source || 'scan')}</span>
                    <span>score ${adminEscape(score)}</span>
                    <span>${adminEscape(who)}</span>
                    <span>${adminEscape((c.created_at || '').slice(0, 16))}</span>
                </div>
            </div>
            <div class="corr-actions">
                <button type="button" class="admin-btn" data-corr-action="confirm">Confirm</button>
                <button type="button" class="admin-btn" data-corr-action="reject">Reject</button>
                <button type="button" class="admin-btn" data-corr-action="pending">Reopen</button>
                <button type="button" class="admin-btn" data-corr-action="change">Change card</button>
                <button type="button" class="admin-btn danger" data-corr-action="delete">Delete</button>
            </div>
            <div class="corr-search hidden">
                <input type="text" class="corr-search-input" placeholder="Search card by name or id…" autocomplete="off">
                <div class="corr-results"></div>
            </div>
        </div>`;
    }).join('');
}

async function adminCorrectionRequest(url, options = {}) {
    const errorEl = document.getElementById('admin-error');
    if (errorEl) errorEl.textContent = '';
    try {
        const response = await fetch(url, {
            ...options,
            headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            if (errorEl) errorEl.textContent = data.detail || 'Request failed';
            return null;
        }
        await Promise.all([loadCorrections(), refreshAdminPanel()]);
        return data;
    } catch {
        if (errorEl) errorEl.textContent = 'Network error';
        return null;
    }
}

function setCorrectionStatus(row, correctionId, status) {
    const label = { confirmed: 'Confirm this correction?', rejected: 'Reject this correction?', pending: 'Reopen this correction?' }[status];
    if (label && !confirm(t(label))) return;
    adminCorrectionRequest(`/api/admin/corrections/${correctionId}`, {
        method: 'PATCH',
        body: JSON.stringify({ review_status: status }),
    });
}

async function handleCorrectionAction(e) {
    const cardButton = e.target.closest('button[data-card-id]');
    const row = e.target.closest('.corr-row');
    if (!row) return;
    const correctionId = Number(row.dataset.correctionId);

    if (cardButton) {
        const ok = await adminCorrectionRequest(`/api/admin/corrections/${correctionId}`, {
            method: 'PATCH',
            body: JSON.stringify({
                correct_id: cardButton.dataset.cardId,
                correct_name: cardButton.dataset.cardName || '',
            }),
        });
        if (ok) showToast(t('Correction re-pointed'));
        return;
    }

    const btn = e.target.closest('button[data-corr-action]');
    if (!btn) return;
    const action = btn.dataset.corrAction;

    if (action === 'confirm' || action === 'reject' || action === 'pending') {
        setCorrectionStatus(row, correctionId, { confirm: 'confirmed', reject: 'rejected', pending: 'pending' }[action]);
        return;
    }
    if (action === 'change') {
        const panel = row.querySelector('.corr-search');
        if (!panel) return;
        panel.classList.toggle('hidden');
        if (!panel.classList.contains('hidden')) panel.querySelector('.corr-search-input')?.focus();
        return;
    }
    if (action === 'delete') {
        if (!confirm(t('Delete this correction permanently?'))) return;
        await adminCorrectionRequest(`/api/admin/corrections/${correctionId}`, { method: 'DELETE' });
    }
}

let correctionSearchTimer = null;

function handleCorrectionSearch(e) {
    const input = e.target.closest('.corr-search-input');
    if (!input) return;
    const row = input.closest('.corr-row');
    const results = row?.querySelector('.corr-results');
    if (!results) return;
    const query = input.value.trim();
    clearTimeout(correctionSearchTimer);
    if (query.length < 2) {
        results.innerHTML = '';
        return;
    }
    correctionSearchTimer = setTimeout(async () => {
        try {
            const response = await fetch(`/api/admin/cards/search?q=${encodeURIComponent(query)}&limit=8`);
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                results.innerHTML = `<p class="admin-empty">${adminEscape(data.detail || 'Search failed')}</p>`;
                return;
            }
            const cards = data.results || [];
            results.innerHTML = cards.length ? cards.map(card => {
                const meta = [card.ptcg_id, card.set_name].filter(Boolean).join(' · ');
                return `<button type="button" class="corr-result" data-card-id="${adminEscape(card.ptcg_id)}" data-card-name="${adminEscape(card.name)}">
                    <span class="corr-result-name">${adminEscape(card.name)}</span>
                    <span class="corr-result-meta">${adminEscape(meta)}</span>
                </button>`;
            }).join('') : '<p class="admin-empty">No card matches.</p>';
        } catch {
            results.innerHTML = '<p class="admin-empty">Search failed</p>';
        }
    }, 250);
}

document.getElementById('admin-tabs')?.addEventListener('click', (e) => {
    const tab = e.target.closest('.admin-tab');
    if (tab) adminShowTab(tab.dataset.adminTab);
});
document.getElementById('admin-corr-filters')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.admin-filter');
    if (!btn) return;
    adminCorrStatus = btn.dataset.corrStatus || 'all';
    loadCorrections();
});
document.getElementById('admin-corrections')?.addEventListener('click', handleCorrectionAction);
document.getElementById('admin-corrections')?.addEventListener('input', handleCorrectionSearch);

