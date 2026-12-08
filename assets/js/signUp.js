const signUpForm = document.getElementById('signUpDemo');
const signUpButton = document.getElementById('signUpBtn');
const fillSampleButton = document.getElementById('fillSignUpDemo');

function initSignUp() {
    signUpButton.disabled = false;
    fillSampleButton.disabled = false;
    fillSampleButton.addEventListener('click', fillExampleDetails);
    signUpForm.addEventListener('submit', validateSignUpButton);
}

function fillExampleDetails() {
    const exampleId = crypto.randomUUID().slice(0, 12);
    document.getElementById('names').value = demoAccount.name;
    document.getElementById('emails').value = 'join-demo-' + exampleId + '@example.com';
    document.getElementById('passwordField').value = '';
    document.getElementById('confirmPW').value = '';
    checkName();
    checkEmail();
    checkPasswordValidity();
    document.getElementById('passwordField').focus();
}

function checkName() {
    const name = document.getElementById('names');
    name.setCustomValidity(name.value && !name.value.trim() ? 'Please enter a name.' : '');
}

function checkEmail() {
    const email = document.getElementById('emails');
    const reserved = email.value.trim().toLowerCase() === demoAccount.email;
    email.setCustomValidity(reserved ? 'This email is reserved for the sample login.' : '');
}

function checkPasswordValidity() {
    const password = document.getElementById('passwordField');
    const confirmation = document.getElementById('confirmPW');
    confirmation.setCustomValidity(confirmation.value && confirmation.value !== password.value
        ? 'The passwords do not match.' : '');
}

function togglePwType() { togglePasswordField('passwordField'); }
function togglePwTypeConf() { togglePasswordField('confirmPW'); }

function togglePasswordField(id) {
    const input = document.getElementById(id);
    input.type = input.type === 'password' ? 'text' : 'password';
    const button = input.parentElement.querySelector('button');
    button.setAttribute('aria-pressed', String(input.type === 'text'));
}

async function validateSignUpButton(event) {
    event.preventDefault();
    checkName();
    checkEmail();
    checkPasswordValidity();
    if (!signUpForm.reportValidity()) return;
    signUpButton.disabled = true;
    fillSampleButton.disabled = true;
    const status = document.getElementById('signUpScreen');
    status.textContent = '';
    try {
        await addUser();
        displaySignUpSuccessMessage();
    } catch (error) {
        status.textContent = error.message;
        signUpButton.disabled = false;
        fillSampleButton.disabled = false;
    }
}

async function addUser() {
    const email = document.getElementById('emails').value.trim();
    const response = await fetch('/api/account/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            name: document.getElementById('names').value.trim(),
            email,
            password: document.getElementById('passwordField').value,
            acceptedPrivacy: document.getElementById('checkbox').checked,
        }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not create your account.');
    try { sessionStorage.setItem('joinSignUpEmail', result.email); } catch { /* Optional prefill. */ }
}

function displaySignUpSuccessMessage() {
    document.getElementById('passwordField').value = '';
    document.getElementById('confirmPW').value = '';
    document.getElementById('signUpScreen').textContent = 'Account created. You can now log in.';
    window.setTimeout(() => { window.location.href = './logIn.html'; }, 1200);
}

initSignUp();
