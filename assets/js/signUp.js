const signUpForm = document.getElementById('signUpDemo');
const fillSampleButton = document.getElementById('fillSignUpDemo');
const signUpButton = document.getElementById('signUpBtn');
const signUpStatus = document.getElementById('signUpScreen');

// Emily Davis is one of the sample contacts in Add_task_second_script.js.
const demoPassword = 'JoinDemoOnly';

fillSampleButton.addEventListener('click', () => {
  document.getElementById('names').value = 'Emily Davis';
  document.getElementById('emails').value = 'emily.davis@example.com';
  document.getElementById('passwordField').value = demoPassword;
  document.getElementById('confirmPW').value = demoPassword;
  signUpStatus.textContent = '';
  signUpButton.disabled = false;
});

signUpForm.addEventListener('input', () => {
  signUpStatus.textContent = '';
});

signUpForm.addEventListener('submit', event => {
  event.preventDefault();
  signUpStatus.textContent = 'Demo registration successful. No account was created.';
});

fillSampleButton.disabled = false;
