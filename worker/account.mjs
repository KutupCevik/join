import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';

const sessionCookie = 'join_session';
const sessionDuration = 8 * 60 * 60;
const scryptOptions = { N: 16384, r: 8, p: 5, maxmem: 32 * 1024 * 1024 };
const dummySalt = Buffer.alloc(16);
const dummyHash = Buffer.alloc(32);

function hashPassword(password, salt) {
    return new Promise((resolve, reject) => {
        scrypt(password, salt, 32, scryptOptions, (error, hash) => {
            if (error) reject(error);
            else resolve(hash);
        });
    });
}

function hashToken(token) {
    return createHash('sha256').update(token).digest('hex');
}

function respond(body, status = 200, cookie) {
    const headers = { 'Cache-Control': 'no-store' };
    if (cookie) headers['Set-Cookie'] = cookie;
    return Response.json(body, { status, headers });
}

function makeCookie(request, token, lifetime, remember = true) {
    const attributes = [sessionCookie + '=' + token, 'Path=/', 'HttpOnly', 'SameSite=Lax'];
    if (new URL(request.url).protocol === 'https:') attributes.push('Secure');
    if (remember) attributes.push('Max-Age=' + lifetime);
    return attributes.join('; ');
}

function getSessionToken(request) {
    const cookies = request.headers.get('Cookie') || '';
    return cookies.match(/(?:^|;\s*)join_session=([a-f0-9]{64})(?=;|$)/)?.[1];
}

async function readForm(request) {
    if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') return null;
    const raw = await request.text();
    if (raw.length > 4096) return null;
    try { return JSON.parse(raw); } catch { return null; }
}

function getEmail(input) {
    if (typeof input?.email !== 'string') return '';
    const email = input.email.trim().toLowerCase();
    return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '';
}

async function allowAttempt(request, db, action, period, limit) {
    const now = Math.floor(Date.now() / 1000);
    const expires = (Math.floor(now / period) + 1) * period;
    const address = request.headers.get('CF-Connecting-IP') || 'local';
    const key = hashToken(action + ':' + expires + ':' + address);
    const [attempt] = await db.batch([
        db.prepare([
            'INSERT INTO join_auth_attempts (key, attempts, expires_at) VALUES (?, 1, ?)',
            'ON CONFLICT(key) DO UPDATE SET attempts = attempts + 1 WHERE attempts < ?',
            'RETURNING attempts',
        ].join(' ')).bind(key, expires, limit),
        db.prepare('DELETE FROM join_auth_attempts WHERE expires_at <= ?').bind(now),
    ]);
    return attempt.results.length === 1;
}

async function addUser(request, db) {
    const input = await readForm(request);
    const email = getEmail(input);
    const name = typeof input?.name === 'string' ? input.name.trim() : '';
    if (!name || name.length > 100 || !email || email === 'emily.davis@example.com'
        || typeof input.password !== 'string' || input.password.length < 15 || input.password.length > 128
        || input.acceptedPrivacy !== true) {
        return respond({ error: 'Enter a name, a valid email and a password of 15 to 128 characters. Accept the Privacy Policy.' }, 400);
    }
    if (!await allowAttempt(request, db, 'register', 3600, 5)) {
        return respond({ error: 'Too many registration attempts. Please try again later.' }, 429);
    }
    const salt = randomBytes(16);
    const hash = await hashPassword(input.password, salt);
    const id = crypto.randomUUID();
    const result = await db.prepare(
        'INSERT INTO join_users (id, name, email, salt, password_hash) VALUES (?, ?, ?, ?, ?) ON CONFLICT(email) DO NOTHING'
    ).bind(id, name, email, salt.toString('hex'), hash.toString('hex')).run();
    if (!result.meta.changes) return respond({ error: 'This email is already registered.' }, 409);
    return respond({ name, email }, 201);
}

async function logIn(request, db) {
    const input = await readForm(request);
    const email = getEmail(input);
    if (!email || typeof input.password !== 'string' || !input.password || input.password.length > 128) {
        return respond({ error: 'Incorrect email address or password.' }, 401);
    }
    if (!await allowAttempt(request, db, 'login', 600, 15)) {
        return respond({ error: 'Too many login attempts. Please try again later.' }, 429);
    }
    const user = await db.prepare('SELECT id, name, email, salt, password_hash FROM join_users WHERE email = ?')
        .bind(email).first();
    const actual = await hashPassword(input.password, user ? Buffer.from(user.salt, 'hex') : dummySalt);
    const expected = user ? Buffer.from(user.password_hash, 'hex') : dummyHash;
    if (!timingSafeEqual(actual, expected) || !user) return respond({ error: 'Incorrect email address or password.' }, 401);

    const now = Math.floor(Date.now() / 1000);
    const remember = input.remember === true;
    const lifetime = remember ? 7 * 24 * 60 * 60 : sessionDuration;
    const token = randomBytes(32).toString('hex');
    const previous = getSessionToken(request);
    const statements = [
        db.prepare('DELETE FROM join_sessions WHERE expires_at <= ?').bind(now),
        db.prepare('INSERT INTO join_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
            .bind(hashToken(token), user.id, now + lifetime),
    ];
    if (previous) statements.push(db.prepare('DELETE FROM join_sessions WHERE token_hash = ?').bind(hashToken(previous)));
    await db.batch(statements);
    return respond({ name: user.name, email: user.email }, 200, makeCookie(request, token, lifetime, remember));
}

async function getCurrentUser(request, db) {
    const token = getSessionToken(request);
    if (!token) return respond({ user: null });
    const user = await db.prepare([
        'SELECT u.name, u.email FROM join_sessions s JOIN join_users u ON u.id = s.user_id',
        'WHERE s.token_hash = ? AND s.expires_at > ?',
    ].join(' ')).bind(hashToken(token), Math.floor(Date.now() / 1000)).first();
    return respond({ user });
}

async function logOut(request, db) {
    const token = getSessionToken(request);
    if (token) await db.prepare('DELETE FROM join_sessions WHERE token_hash = ?').bind(hashToken(token)).run();
    return respond({ user: null }, 200, makeCookie(request, '', 0));
}

export async function handleAccount(request, db) {
    const url = new URL(request.url);
    if (url.protocol !== 'https:' && !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) {
        return respond({ error: 'Use HTTPS to access your account.' }, 403);
    }
    if (url.pathname === '/api/account/register' && request.method === 'POST') return addUser(request, db);
    if (url.pathname === '/api/account/login' && request.method === 'POST') return logIn(request, db);
    if (url.pathname === '/api/account/session' && request.method === 'GET') return getCurrentUser(request, db);
    if (url.pathname === '/api/account/logout' && request.method === 'POST') return logOut(request, db);
    return respond({ error: 'Endpoint not found' }, 404);
}
