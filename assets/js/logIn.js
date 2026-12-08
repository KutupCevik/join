const demoEmailPreference = 'joinRememberDemoEmail';

async function init() {
    const remember = document.getElementById('rememberMe');
    try {
        for (const key of ['currentUser', 'currentUserName', 'currentUserEmail', 'email', 'password']) {
            localStorage.removeItem(key);
        }
        const registeredEmail = sessionStorage.getItem('joinSignUpEmail');
        if (registeredEmail) {
            document.getElementById('email').value = registeredEmail;
            sessionStorage.removeItem('joinSignUpEmail');
        }
        remember.checked = localStorage.getItem(demoEmailPreference) === 'true';
        if (remember.checked && !registeredEmail) document.getElementById('email').value = demoAccount.email;
    } catch {
        // The demo can be opened even when browser storage is disabled.
    }
    if (new URLSearchParams(location.search).has('logout')) {
        try { await logOut(); } catch { showLoginError('Could not log out. Reload to try again.'); }
    }
    remember.addEventListener('change', () => {
        if (!remember.checked) saveDemoEmailPreference(false);
    });
}

function clearDemoProfile() {
    sessionStorage.removeItem('joinDemoName');
    sessionStorage.removeItem('joinDemoEmail');
}

function saveDemoEmailPreference(remember) {
    try {
        if (remember) localStorage.setItem(demoEmailPreference, 'true');
        else localStorage.removeItem(demoEmailPreference);
    } catch {
        // The preference is optional.
    }
}

async function btnGuestLog() {
    try {
        await logOut();
        window.location.href = './summary.html';
    } catch {
        showLoginError('Could not switch to guest mode. Please try again.');
    }
}

async function logOut() {
    try { clearDemoProfile(); } catch { /* No local demo profile to clear. */ }
    await accountRequest('logout');
}

async function accountRequest(action, data) {
    const response = await fetch('/api/account/' + action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: data === undefined ? undefined : JSON.stringify(data),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Please try again.');
    return result;
}

function fillDemoLogin() {
    document.getElementById('email').value = demoAccount.email;
    document.getElementById('passwordInput').value = demoAccount.password;
    checkEmailValidity();
    updatePasswordIcon();
}

async function logIn(event) {
    event.preventDefault();
    const button = event.submitter || document.querySelector('.btnLogIn');
    if (button.disabled) return;
    const email = document.getElementById('email').value.trim().toLowerCase();
    const password = document.getElementById('passwordInput');
    const remember = document.getElementById('rememberMe').checked;
    button.disabled = true;
    try {
        if (email === demoAccount.email && password.value === demoAccount.password) {
            await logOut();
            storeUserData(demoAccount);
            saveDemoEmailPreference(remember);
        } else {
            await accountRequest('login', { email, password: password.value, remember });
            try { clearDemoProfile(); } catch { /* The account uses the server session. */ }
            saveDemoEmailPreference(false);
        }
        password.value = '';
        window.location.href = './summary.html';
    } catch (error) {
        showLoginError(error.message);
        button.disabled = false;
    }
}

function storeUserData(user) {
    try {
        sessionStorage.setItem('joinDemoName', user.name);
        sessionStorage.setItem('joinDemoEmail', user.email);
    } catch { /* The sample profile is optional. */ }
}

function showLoginError(message) {
    const error = document.querySelector('.passwordInvalidDiv');
    error.textContent = message;
    error.classList.remove('hidden');
    document.getElementById('passwordInput').classList.add('alert');
}

function checkEmailValidity() {
    const email = document.getElementById('email');
    const error = document.querySelector('.emailInvalid');
    const invalid = email.value !== '' && !email.validity.valid;
    email.classList.toggle('alert', invalid);
    error.textContent = invalid ? 'Please enter a valid email address.' : '';
    error.classList.toggle('hidden', !invalid);
}

function updatePasswordIcon() {
    const password = document.getElementById('passwordInput');
    const icon = document.querySelector('.passwordIcon');
    document.querySelector('.passwordInvalidDiv').classList.add('hidden');
    password.classList.remove('alert');
    icon.src = !password.value ? './assets/img/password_input.svg'
        : password.type === 'password' ? './assets/img/visibility_off.png' : './assets/img/visibility.png';
}

function togglePasswordInputType() {
    const password = document.getElementById('passwordInput');
    password.type = password.type === 'password' ? 'text' : 'password';
    updatePasswordIcon();
}

document.addEventListener('DOMContentLoaded', () => {
    const landing = document.getElementById('landing_page');
    window.setTimeout(() => {
        landing.classList.add('fade-out');
        window.setTimeout(() => { landing.style.display = 'none'; }, 500);
    }, 1000);
});
