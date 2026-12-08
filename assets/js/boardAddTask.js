/**
 * Opens the overlay for adding a new task.
 * If the window width is greater than 1000 pixels, it displays the form in the overlay;
 * otherwise, it redirects to the add_task.html page with the specified category.
 * @param {string} category - The category of the task to be added.
 */
function openAddTaskOverlay(category) {
    if (window.innerWidth > 1000) {
        document.getElementById('add-task-form').setAttribute('onsubmit', `startCreateTaskFromBoard("${category}"); return false`);
        document.getElementById('add-task-container').classList.remove('d-none');
    } else {
        var url = 'add_task.html?category=' + category;
        window.location.href = url;
    }
}

/**
 * Starts the process of creating a new task from the board overlay.
 * Hides the add task container, creates a new task in the specified category,
 * clears the task input fields, updates the board, and removes the 'onsubmit' attribute from the form.
 * @param {string} category - The category of the task to be created.
 */
async function startCreateTaskFromBoard(category) {
    try {
        await createTask(category);
        closeAddTaskOverlay();
        document.getElementById("add-task-form").reset();
        clearTask();
        await boardInit();
    } catch {
        window.alert("Could not create the task. Please check the fields and try again.");
    }
}

/**
 * Closes the add task overlay by adding the 'd-none' class to the add task container
 * and removing the 'onsubmit' attribute from the add task form.
 */
function closeAddTaskOverlay() {
    document.getElementById('add-task-container').classList.add('d-none');
    document.getElementById('add-task-form').removeAttribute('onsubmit');
}

/**
 * Deletes a todo item from the list.
 * @param {Event} event - The event object.
 * @param {number} ID - The ID of the todo item to be deleted.
 */
async function deleteTodo(event, id) {
    event.stopPropagation();
    if (!window.confirm("Delete this task from the shared demo?")) return;
    try {
        await setItem("tasks/" + id, undefined, "DELETE");
        todo = todo.filter(task => task.id !== id);
        closeDialog();
        updateBoard();
        noTaskInContainer();
    } catch {
        window.alert("Could not delete the task. Please try again.");
    }
}

function closeFunctionEdit() {
    closeDropdownMenu('add-task-contact-div-edit', 'assignet-arrow');
    closeDropdownMenu('add-task-category-list-div-edit', 'category-arrow')
    closeSubtask();
}