let todoId;
let clean;
let todo = [];
let currentDraggedElement;
let subtaskCount;

/**
 * Initializes the board by performing necessary setup tasks.
 * 
 * @returns {Promise<void>} A Promise that resolves when the board is initialized.
 */
async function boardInit() {
    await init();
    try {
        await getTodosForBoard();
        updateBoard();
        noTaskInContainer();
        await initAddTask();
    } catch {
        showBoardStatus("Could not load demo tasks. Reload to try again.");
    }
}

/**
 * Retrieves the list of todos from storage for the board.
 * 
 * @returns {Promise<void>} A Promise that resolves when the todos are retrieved and logged.
 */
async function getTodosForBoard() {
    todo = JSON.parse(await getItem('tasks'));
}

/**
 * Updates the board with the current list of todos.
 */
function updateBoard() {
    let todos = todo.filter(t => t['category'] == 'todos');
    document.getElementById('task_content_open').innerHTML = '';
    for (let index = 0; index < todos.length; index++) {
        clean = todos[index];
        let { progressWidth, subTasksDone, subTasksTotal } = getSubtaskDoneCounter(clean);
        document.getElementById('task_content_open').innerHTML += generateTodo(clean, progressWidth, subTasksDone, subTasksTotal);
    }
    let inprogress = todo.filter(t => t['category'] == 'inprogress');
    document.getElementById('close_one').innerHTML = '';

    for (let index = 0; index < inprogress.length; index++) {
        clean = inprogress[index];
        let { progressWidth, subTasksDone, subTasksTotal } = getSubtaskDoneCounter(clean);
        document.getElementById('close_one').innerHTML += generateTodo(clean, progressWidth, subTasksDone, subTasksTotal);
    }
    let awaitList = todo.filter(t => t['category'] == 'await');

    document.getElementById('await_content').innerHTML = '';
    for (let index = 0; index < awaitList.length; index++) {
        clean = awaitList[index];
        let { progressWidth, subTasksDone, subTasksTotal } = getSubtaskDoneCounter(clean);
        document.getElementById('await_content').innerHTML += generateTodo(clean, progressWidth, subTasksDone, subTasksTotal);
    }
    let doneList = todo.filter(t => t['category'] == 'done');
    document.getElementById('done_content').innerHTML = '';
    for (let index = 0; index < doneList.length; index++) {
        clean = doneList[index];
        let { progressWidth, subTasksDone, subTasksTotal } = getSubtaskDoneCounter(clean);
        document.getElementById('done_content').innerHTML += generateTodo(clean, progressWidth, subTasksDone, subTasksTotal);
    }

}

/**
 * Sets the current dragged element when starting the drag operation.
 * @param {string} todoId - The ID of the todo being dragged.
 */
function startDragging(event, todoId) {
    currentDraggedElement = todoId;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", todoId);
    highlight(todoId);
}

/**
 * Calculates the number of subtasks done and the progress width for a given task.
 * @param {object} clean - The task object containing subtasks.
 * @returns {object} An object containing the progress width, number of subtasks done, and total number of subtasks.
 */
function getSubtaskDoneCounter(clean) {
    let subTasksTotal = clean.subtasks.length;
    let subTasksDone = 0;
    clean.subtasks.forEach(subtask => {
        if (subtask.done === true) {
            subTasksDone++;
        }
    });
    let progressWidth = (subTasksDone / subTasksTotal) * 100;
    return { progressWidth, subTasksDone, subTasksTotal }; // progressWidth zurückgeben
}

/**
 * Generates HTML markup for displaying a todo item.
 * @param {object} clean - The task object containing task details.
 * @param {number} progressWidth - The width of the progress bar.
 * @param {number} subTasksDone - The number of subtasks done.
 * @param {number} subTasksTotal - The total number of subtasks.
 * @returns {string} HTML markup representing the todo item.
 */
/**
 * Generates HTML markup for displaying a todo item.
 * @param {object} clean - The task object containing task details.
 * @param {number} progressWidth - The width of the progress bar.
 * @param {number} subTasksDone - The number of subtasks done.
 * @param {number} subTasksTotal - The total number of subtasks.
 * @returns {string} HTML markup representing the todo item.
 */
function generateTodo(clean, progressWidth, subTasksDone, subTasksTotal) {
    const todoId = `todo_${Number(clean.id)}`;
    let descriptionWords = clean['description'].split(' ');
    let truncatedDescription = descriptionWords.slice(0, 5).join(' ');
    if (descriptionWords.length > 5) {
        truncatedDescription += '...';
    }
    let memberHtml = '';
    for (let i = 0; i < clean.contacts.length; i++) {
        const member = clean.contacts[i];
        const { profileinitials, secondName } = getInitials(member);
        memberHtml += `
            <div class="circle letter-${escapeBoardText(secondName.toLowerCase())}">${escapeBoardText(profileinitials)}</div>
        `;
    }
    return `<div draggable="true" ondragstart="startDragging(event, '${todoId}')" ondragend="endDragging()" id="${todoId}" onclick="openDialog('${todoId}')">
    <div class="arrow_flex">
        <div class="card_label">${escapeBoardText(clean['label'])}</div>
        <div class="updown_buttons">
            <button type="button" aria-label="Move to previous column" id="updown_arrow" class="display_none_arrows" onclick="moveTodo('${todoId}', 'down', event)"><img src="./assets/img/updown.jpg" alt=""></button>
            <button type="button" aria-label="Move to next column" id="updown_arrow_two" class="display_none_arrows"  onclick="moveTodo('${todoId}', 'up', event)"><img src="./assets/img/updown.jpg" alt=""></button>
        </div>
    </div>
    <div class="card_title">${escapeBoardText(clean['title'])}</div>
    <div class="card_description">${escapeBoardText(truncatedDescription)}</div>
    <div id="myProgress${todoId}" style="${subTasksTotal === 0 ? 'display: none;' : ''}">
        <div class="myBarContainer">
            <div id="myBar" style="width: ${progressWidth}%;"></div>
        </div>
        <div><span>Subtask ${subTasksDone}/${subTasksTotal}</span></div>
    </div>
    <div class ="space-between w100p">
        <div class="member_flex" id="members_${todoId}">
            ${memberHtml}
        </div>
        <div class="prio_icon_containers">
            <svg width="22" height="20">
                <use href="assets/img/icons.svg#${escapeBoardText(clean.priority)}-prio-icon-for-board"></use>
            </svg>
        </div>
    </div>
</div>`;
}

/**
 * Prevents the default behavior for a drop event.
 * @param {Event} ev - The drop event.
 */
function allowDrop(event) {
    if (!currentDraggedElement) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    event.currentTarget.classList.add("board-drop-target");
}

function leaveBoardColumn(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) {
        event.currentTarget.classList.remove("board-drop-target");
    }
}

function endDragging() {
    if (currentDraggedElement) removeHighlight(currentDraggedElement);
    currentDraggedElement = undefined;
    document.querySelectorAll(".board-drop-target").forEach(column => column.classList.remove("board-drop-target"));
}

/**
 * Moves a todo item to the specified category and updates the board.
 * @param {string} category - The category to which the todo item will be moved.
 */
function moveTo(event, category) {
    if (!currentDraggedElement) return;
    event.preventDefault();
    const cardId = event.dataTransfer.getData("text/plain") || currentDraggedElement;
    endDragging();
    return moveBoardTask(cardId, category);
}

const movingTasks = new Set();

async function moveBoardTask(cardId, category) {
    const task = todo.find(record => "todo_" + record.id === cardId);
    if (!task || task.category === category || movingTasks.has(task.id)) return;
    movingTasks.add(task.id);
    showBoardStatus("");
    const previousCategory = task.category;
    task.category = category;
    refreshBoardAfterMove();
    try {
        await setItem("tasks/move", { id: task.id, category });
    } catch {
        task.category = previousCategory;
        refreshBoardAfterMove();
        showBoardStatus("Could not move the task. Please try again.");
    } finally {
        movingTasks.delete(task.id);
    }
}

function refreshBoardAfterMove() {
    const filter = Array.from(document.querySelectorAll("#filter_input")).find(input => input.getClientRects().length);
    if (filter?.value.trim()) filterTodosByTitle(filter.value);
    else updateBoard();
    noTaskInContainer();
}

function showBoardStatus(message) {
    const status = document.getElementById("board-status");
    status.hidden = !message;
    status.textContent = message;
}
function noTaskInContainer() {
    let noTodos = document.getElementById('task_content_open').innerHTML;
    if (noTodos === '') {
        document.getElementById('noTodo').classList.remove('d_nones');
    } else {
        document.getElementById('noTodo').classList.add('d_nones');
    }
    let noInProgress = document.getElementById('close_one').innerHTML;
    if (noInProgress === '') {
        document.getElementById('noInprogresss').classList.remove('d_nones');
    } else {
        document.getElementById('noInprogresss').classList.add('d_nones');
    }

    let noAwaitFeedback = document.getElementById('await_content').innerHTML;
    if (noAwaitFeedback === '') {
        document.getElementById('noFeedback').classList.remove('d_nones');
    } else {
        document.getElementById('noFeedback').classList.add('d_nones');
    }

    let noDone = document.getElementById('done_content').innerHTML;
    if (noDone === '') {
        document.getElementById('noDoneContent').classList.remove('d_nones');
    } else {
        document.getElementById('noDoneContent').classList.add('d_nones');
    }

}

/**
 * Adds a CSS class to highlight a todo item when it is being dragged over.
 * @param {string} todoId - The ID of the todo item.
 */
function highlight(todoId) {
    document.getElementById(todoId).classList.add('drag-area-highlight');
}

/**
 * Removes a CSS class to remove the highlight from a todo item after dragging.
 * @param {string} todoId - The ID of the todo item.
 */
function removeHighlight(todoId) {
    document.getElementById(todoId)?.classList.remove('drag-area-highlight');
}

/**
 * Renders a dialog box with details of the selected todo item.
 * @param {object} selectedTodo - The selected todo item object.
 * @param {number} selectedTodoID - The ID of the selected todo item.
 */
function renderDialog(selectedTodo) {
    document.getElementById("user_story_dialog").innerHTML = returnDialog(selectedTodo);
    const icons = new Map([["urgent", "Heightprio"], ["medium", "Mediumprio"], ["low", "Lowprio"]]);
    const icon = icons.get(selectedTodo.priority);
    if (icon) document.getElementById("Image").src = "./assets/img/icons/" + icon + ".png";
    renderMemberList(selectedTodo);
    const list = document.getElementById("subtaskContainer");
    for (const subtask of selectedTodo.subtasks) {
        const row = document.createElement("div");
        row.className = "subbtask_subspan";
        const marker = document.createElement("img");
        marker.src = subtask.done ? "./assets/img/checkedButtondialog.png" : "./assets/img/checkbox.png";
        marker.alt = "";
        const control = document.createElement("button");
        control.type = "button";
        control.setAttribute("aria-label", subtask.done ? "Reopen subtask" : "Complete subtask");
        control.append(marker);
        control.addEventListener("click", async () => {
            control.disabled = true;
            const subtasks = selectedTodo.subtasks.map(item => item === subtask ? { ...item, done: !item.done } : item);
            try {
                await setItem("tasks/" + selectedTodo.id, { ...selectedTodo, subtasks }, "PATCH");
                selectedTodo.subtasks = subtasks;
                updateBoard();
                renderDialog(selectedTodo);
            } catch {
                window.alert("Could not save the subtask. Please try again.");
                control.disabled = false;
            }
        });
        row.append(control, subtask.task);
        list.append(row);
    }
}

/**
 * Returns the HTML markup for the dialog displaying details of the selected todo.
 * @param {Object} selectedTodo - The selected todo object containing details.
 * @param {number} selectedTodoID - The ID of the selected todo.
 * @returns {string} The HTML markup for the dialog.
 */
function returnDialog(selectedTodo) {
    return `
    <div class="user_story_label_x_contrainer">
        <div class="user_story">${escapeBoardText(selectedTodo['label'])}<div></div>
        </div>
        <button onclick="closeDialog()">X</button>
    </div>
    <div id="dialog_title" class="user_story_headline">
        <div> ${escapeBoardText(selectedTodo['title'])} </div>
    </div>
    <div class="user_story_description">${escapeBoardText(selectedTodo['description'])}</div>
    <div class="user_story_date">
        <div class="story_date">Due date:</div>
        <div class="user_date">${escapeBoardText(selectedTodo['dueDate'])}</div>
    </div>
    <div class="user_story_priority">
        <div class="story_priority">Priority:</div>
        <div class="user_priority">${escapeBoardText(selectedTodo['priority'])} <img id="Image" src=""> </div>
    </div>
    <div class="assigned_to_members_container">
        <div class="assigned_to">Assigned To:</div>
        <div class="assinged_member">
            <div class="member_flex">
                <div id="board_member_content" class="circle_flex">

                </div>
            </div>
        </div>
        <div class="user_story_Subtasks">
            <div>Subtasks</div>
            <div class="subtask_center" id="subtaskContainer"></div>
        </div>
        <div class="user_story_delete_edit">
            <button type="button" class="edit-button" onclick="deleteTodo(event, ${Number(selectedTodo.id)})">Delete</button>
            <div class="stripe"></div>
            <button type="button" class="edit-button" onclick="editTodo(event, ${todo.indexOf(selectedTodo)})">Edit</button>
        </div>
    </div>
        `;
}

/**
 * Returns the HTML content for a dialog box displaying details of the selected todo item.
 * @param {object} selectedTodo - The selected todo item object.
 * @param {number} selectedTodoID - The ID of the selected todo item.
 * @returns {string} The HTML content for the dialog box.
 */
function renderMemberList(selectedTodo) {
    document.getElementById('board_member_content').innerHTML = '';
    for (let i = 0; i < selectedTodo.contacts.length; i++) {
        const member = selectedTodo.contacts[i];
        const { profileinitials, secondName } = getInitials(member);
        document.getElementById('board_member_content').innerHTML += `
   <div class="task_name_container"> <div class="circle letter-${escapeBoardText(secondName.toLowerCase())}">${escapeBoardText(profileinitials)}</div>
    <div>${escapeBoardText(member)}</div></div>
    `;
    }
}

/**
 * Extracts the initials from a contact's name.
 * @param {string} contact - The contact's name.
 * @returns {Object} An object containing the profile initials and the second name's initial.
 */
function getInitials(contact) {
    const words = contact.split(" ");
    const firstName = words[0][0];
    const secondName = words[1] ? words[1][0] : '';
    const profileinitials = firstName + secondName;
    return { profileinitials, secondName };
}

/**
 * Opens a dialog box for the selected todo item.
 * @param {string} todoId - The ID of the todo item.
 */
function openDialog(todoId) {
    let id = todoId.split('_')[1];
    let selectedTodo = todo.find(t => t.id == id);
    if (!selectedTodo) return;
    document.getElementById('dialog_bg').classList.remove('d-none');
    renderDialog(selectedTodo);
}

/**
 * Closes the dialog box.
 */
function closeDialog() {
    document.getElementById('dialog_bg').classList.add('d-none');
}

/**
 * Filters todos by their title.
 * Updates the board with filtered todos based on the input value.
 */
function filterTodosByTitle(value) {
    const searchText = value.trim().toLowerCase();
    let filteredTodos = todo.filter(t => t['title'].toLowerCase().startsWith(searchText));
    document.getElementById('task_content_open').innerHTML = '';
    document.getElementById('close_one').innerHTML = '';
    document.getElementById('await_content').innerHTML = '';
    document.getElementById('done_content').innerHTML = '';
    for (let index = 0; index < filteredTodos.length; index++) {
        let clean = filteredTodos[index];
        if (clean.category === 'todos') {
            let { progressWidth, subTasksDone, subTasksTotal } = getSubtaskDoneCounter(clean);
            document.getElementById('task_content_open').innerHTML += generateTodo(clean, progressWidth, subTasksDone, subTasksTotal);
        } else if (clean.category === 'inprogress') {
            let { progressWidth, subTasksDone, subTasksTotal } = getSubtaskDoneCounter(clean);
            document.getElementById('close_one').innerHTML += generateTodo(clean, progressWidth, subTasksDone, subTasksTotal);
        } else if (clean.category === 'await') {
            let { progressWidth, subTasksDone, subTasksTotal } = getSubtaskDoneCounter(clean);
            document.getElementById('await_content').innerHTML += generateTodo(clean, progressWidth, subTasksDone, subTasksTotal);
        } else if (clean.category === 'done') {
            let { progressWidth, subTasksDone, subTasksTotal } = getSubtaskDoneCounter(clean);
            document.getElementById('done_content').innerHTML += generateTodo(clean, progressWidth, subTasksDone, subTasksTotal);
        }
    }
}

/**
 * Moves a todo element in the specified direction within its parent category.
 * @param {string} todoId - The ID of the todo element to be moved.
 * @param {string} direction - The direction in which to move the todo element ('up' or 'down').
 * @param {Event} event - The event object.
 */
function moveTodo(todoId, direction, event) {
    event.stopPropagation();
    const todoElement = document.getElementById(todoId);
    if (!todoElement) return;
    const parentElement = todoElement.parentNode;
    const category = parentElement.id;
    let nextCategory;
    if (direction === 'up') {
        switch (category) {
            case 'task_content_open':
                nextCategory = 'inprogress';
                break;
            case 'close_one':
                nextCategory = 'await';
                break;
            case 'await_content':
                nextCategory = 'done';
                break;
            default:
                nextCategory = null;
        }
    } else if (direction === 'down') {
        switch (category) {
            case 'close_one':
                nextCategory = 'todos';
                break;
            case 'await_content':
                nextCategory = 'inprogress';
                break;
            case 'done_content':
                nextCategory = 'await';
                break;
            default:
                nextCategory = null;
        }
    }
    if (nextCategory) {
        return moveBoardTask(todoId, nextCategory);
    }
}
