const alphabet = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'];
let contactList = [];
let selectedContact;
let editingContact;


/**
 * Initializes the contact list by calling other initialization functions and rendering the contact list.
 * 
 * @returns {Promise<void>} A Promise that resolves once the contact list is initialized and rendered.
 */
async function initContactList() {
    await init();
    try {
        contactList = JSON.parse(await getItem("contactList"));
        renderContactList();
    } catch {
        const list = document.getElementById("contact_list");
        list.setAttribute("role", "status");
        list.textContent = "Could not load demo contacts. Reload to try again.";
    }
}


/**
 * Renders contacts into their corresponding alphabetical rows within the contact list.
 * If no contacts start with a certain letter, hides the corresponding containers.
 * 
 * @param {Array} contactList - The array containing all contacts.
 * @param {Array} alphabet - The array containing all alphabets.
 * @param {HTMLElement[]} namesContainers - An array of HTML elements representing containers for displaying contact names.
 * @param {HTMLElement[]} alphabetContainers - An array of HTML elements representing containers for displaying alphabetical sorting.
 * @param {HTMLElement[]} divideContainers - An array of HTML elements representing containers for dividing sections.
 */
function renderContactsToList() {
    for (let i = 0; i < alphabet.length; i++) {
        const letter = alphabet[i];
        const contactsStartingWithLetter = contactList.filter(contact => contact.name.charAt(0).toUpperCase() === letter);
        const namesContainer = document.getElementById(`contact_list_names${i}`);
        const alphabetContainer = document.getElementById(`contactlist_alphabet_sorting_container${i}`);
        const divideContainer = document.getElementById(`divide_container_${i}`);
        if (contactsStartingWithLetter.length === 0) {
            namesContainer.style.display = 'none';
            alphabetContainer.style.display = 'none';
            divideContainer.style.display = 'none';
        } else {
            renderIntoAlphabetContainer(namesContainer, alphabetContainer, contactsStartingWithLetter, i);
        }
    }
}


/**
 * Opens the edit contact dialog.
 * This function is triggered when the user wants to edit a contact from the contact list.
 * It retrieves the contact details based on the provided indices, shows the add contact dialog,
 * and populates it with the details of the selected contact.
 * 
 * @param {number} alphabetIndex - Index of the corresponding alphabetical row.
 * @param {number} contactIndex - Index of the selected contact.
 */
function openEditContact(alphabetIndex, contactIndex) {
    const contact = contactList.filter(contact => contact.name.charAt(0).toUpperCase() === alphabet[alphabetIndex])[contactIndex];
    if (!contact) return;
    showAddContactDialog();
    editingContact = contact;
    changeAddContactoverlay(contact);
    getInitialsForOverlay();
}


async function saveContact(editing) {
    const contact = {
        name: document.getElementById("contactlist_name_input").value.trim(),
        mail: document.getElementById("contactlist_mail_input").value.trim(),
        phone: document.getElementById("contactlist_phone_input").value.trim(),
    };
    if (editing && !editingContact) throw new Error("No contact selected");
    const saved = await setItem("contactList", { contact, previous: editingContact }, editing ? "PATCH" : "POST");
    contactList = JSON.parse(await getItem("contactList"));
    resetAddContactForm();
    closeAddContactDialog();
    renderContactList();
    const current = contactList.find(item => item.name === saved.name && item.mail === saved.mail && item.phone === saved.phone);
    if (current) findAlphabetIndex(current);
}

function handleContactCancel() {
    if (editingContact) {
        deleteContact(editingContact);
    } else {
        resetAddContactForm();
        closeAddContactDialog();
    }
}

function resetAddContactForm() {
    document.getElementById('contactlist_name_input').value = '';
    document.getElementById('contactlist_mail_input').value = '';
    document.getElementById('contactlist_phone_input').value = '';
}


/**
 * Deletes a contact from the 'contactList' array.
 * Prompts the user for confirmation before deleting.
 * After deletion, updates the 'contactList' item in the storage and re-renders the contact list.
 * Displays a success button for deleting the contact.
 */
async function deleteContact(contact = selectedContact) {
    if (!contact || !window.confirm("Delete this contact from the shared demo?")) return;
    try {
        await setItem("contactList", { previous: contact }, "DELETE");
        contactList = JSON.parse(await getItem("contactList"));
        selectedContact = undefined;
        editingContact = undefined;
        closeAddContactOptionsLowRes();
        closeAddContactDialog();
        closeContact();
        renderContactList();
        showSuccessButtonDelete();
    } catch {
        window.alert("Could not delete the contact. Reload to see the current list.");
    }
}


/**
 * Asynchronously opens the edit contact dialog in low-resolution screens.
 * Retrieves the contact information from the contact overview, displays the add contact dialog,
 * populates it with the contact information, and retrieves the initials for the overlay.
 */
function openEditContactLowRes() {
    if (!selectedContact) return;
    closeAddContactOptionsLowRes();
    showAddContactDialog();
    editingContact = selectedContact;
    changeAddContactoverlay(editingContact);
    getInitialsForOverlay();
}