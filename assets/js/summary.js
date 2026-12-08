async function initSummary() {
  await init();
  updateGreeting();
  try {
    await getTodosForBoard();
    await renderNumbersOfTasks();
  } catch {
    const status = document.getElementById("summary-status");
    status.textContent = "Could not load demo tasks. Reload to try again.";
    status.hidden = false;
  }
}

let todo = [];

/**
 * Retrieves the todos associated with the current board from the storage.
 * @returns {Promise} - A Promise that resolves with the retrieved todos.
 */
async function getTodosForBoard() {
    todo = JSON.parse(await getItem('tasks'));
}

/**
 * Updates the greeting message based on the current time.
 */
function updateGreeting() {
  let greetingTime = document.getElementById("greet");
  let currentDate = new Date();
  let currentHour = currentDate.getHours();

  if (currentHour >= 5 && currentHour < 12) {
    greetingTime.textContent = "Good Morning,";
  } else if (currentHour >= 12 && currentHour < 18) {
    greetingTime.textContent = "Good Afternoon,";
  } else {
    greetingTime.textContent = "Good Evening,";
  }
}

/**
 * Renders the number of tasks in different categories and with different priorities.
 */
async function renderNumbersOfTasks() {
  let numberOfToDo = document.getElementById('task-counter-todo');
  let numberOfDone = document.getElementById('task-counter-done');
  let numberOfUrgent = document.getElementById('urgent-counter');
  let numberOfAll = document.getElementById('task-counter-all');
  let numberInProgress = document.getElementById('task-counter-Inprogress');
  let numberOfAwait = document.getElementById('task-counter-awaiting');
  let countToDo = 0;
  let countDone = 0;
  let countUrgent = 0;
  let countAll = todo.length;
  let countInProgress = 0;
  let countAwait = 0;
  for (let i = 0; i < todo.length; i++) {
      if (todo[i].category === 'todos') {
          countToDo++;
      } else if (todo[i].category === 'done') {
          countDone++;
      } else if (todo[i].category === 'inprogress') {
          countInProgress++;
      } else if (todo[i].category === 'await') {
          countAwait++;
      }
      if (todo[i].priority === 'urgent') {
          countUrgent++;
      }
  }
  numberOfToDo.innerText = countToDo;
  numberOfDone.innerText = countDone;
  numberOfUrgent.innerText = countUrgent;
  numberOfAll.innerText = countAll;
  numberInProgress.innerText = countInProgress;
  numberOfAwait.innerText = countAwait;
  renderNearestDueDate();
}

/**
 * Renders the nearest due date among the tasks.
 */
function renderNearestDueDate() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let nearestDueDate;
  for (const task of todo) {
    const dueDate = new Date(task.dueDate + "T00:00:00");
    if (dueDate >= today && (!nearestDueDate || dueDate < nearestDueDate)) {
      nearestDueDate = dueDate;
    }
  }
  document.getElementById("deadline-date").textContent = nearestDueDate
    ? nearestDueDate.toLocaleDateString()
    : "No upcoming deadline";
}
