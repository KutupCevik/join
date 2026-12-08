async function requestStorage(path, method, data) {
    const options = { method };
    if (data !== undefined) {
        options.headers = { 'Content-Type': 'application/json' };
        options.body = JSON.stringify(data);
    }
    const response = await fetch('/api/' + path, options);
    if (!response.ok) throw new Error('Storage request failed');
    return response.json();
}

async function getItem(key) {
    switch (key) {
        case 'tasks':
            return JSON.stringify(await requestStorage('tasks', 'GET'));
        case 'contactList':
            return JSON.stringify(await requestStorage('contacts', 'GET'));
        default:
            throw new Error('Unknown storage key: ' + key);
    }
}

async function setItem(key, value, method = 'POST') {
    const data = typeof value === 'string' ? JSON.parse(value) : value;
    if (Array.isArray(data)) {
        throw new Error('Use scripts/join-demo-admin.mjs to replace demo lists.');
    }
    const path = key === 'contactList' ? 'contacts' : key;
    return requestStorage(path, method, data);
}
