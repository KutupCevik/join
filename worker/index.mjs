import { handleAccount } from './account.mjs';

const categories = new Set(['todos', 'inprogress', 'await', 'done']);
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

async function moveTask(request, db) {
  if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: 'Invalid origin' }, 403);
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') return json({ error: 'Expected JSON' }, 415);
  const change = await request.json().catch(() => null);
  if (!Number.isSafeInteger(change?.id) || change.id < 0 || !categories.has(change.category)) {
    return json({ error: 'Invalid task or category' }, 400);
  }
  // Update a single array entry atomically without replacing other moves.
  const result = await db.prepare([
    'UPDATE demo_collections',
    "SET records = json_set(records, '$[' ||",
    "    (SELECT key FROM json_each(records) WHERE json_extract(value, '$.id') = ?1 LIMIT 1)",
    "    || '].category', ?2)",
    "WHERE name = 'tasks' AND EXISTS (",
    "    SELECT 1 FROM json_each(records) WHERE json_extract(value, '$.id') = ?1",
    ')',
  ].join('\n')).bind(change.id, change.category).run();
  if (!result.meta.changes) return json({ error: 'Task not found' }, 404);
  return json({ id: change.id, category: change.category });
}

const priorities = new Set(['low', 'medium', 'urgent']);

async function readTaskInput(request) {
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') return null;
  const raw = await request.text();
  if (raw.length > 24000) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

function taskFields(input) {
  const text = (value, limit) => typeof value === 'string' && value.length <= limit;
  if (!input || !text(input.title, 160) || !input.title.trim() || !text(input.description, 4000)
      || !text(input.label, 80) || !input.label.trim() || !priorities.has(input.priority)
      || !text(input.dueDate, 10) || !/^\d{4}-\d{2}-\d{2}$/.test(input.dueDate)
      || !Array.isArray(input.contacts) || input.contacts.length > 50
      || !input.contacts.every(name => text(name, 160))
      || !Array.isArray(input.subtasks) || input.subtasks.length > 50
      || !input.subtasks.every(item => text(item?.task, 300) && typeof item.done === 'boolean')) return null;
  const date = new Date(input.dueDate + 'T00:00:00Z');
  if (Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== input.dueDate) return null;
  return {
    title: input.title.trim(), description: input.description, label: input.label, priority: input.priority,
    dueDate: input.dueDate, contacts: input.contacts, subtasks: input.subtasks.map(({ task, done }) => ({ task, done })),
  };
}

const taskIndex = "(SELECT key FROM json_each(records) WHERE json_extract(value, '$.id') = ?1 LIMIT 1)";
const taskExists = "name = 'tasks' AND EXISTS (SELECT 1 FROM json_each(records) WHERE json_extract(value, '$.id') = ?1)";
const taskPath = "'$[' || " + taskIndex + " || ']'";

async function createTaskRecord(request, db) {
  const input = await readTaskInput(request);
  const fields = taskFields(input);
  if (!fields || !categories.has(input.category)) return json({ error: 'Invalid task fields' }, 400);
  const [high, low] = crypto.getRandomValues(new Uint32Array(2));
  const id = (high & 0x7ffff) * 0x100000000 + low;
  const task = { ...fields, id, category: input.category };
  const result = await db.prepare(
    "UPDATE demo_collections SET records = json_insert(records, '$[#]', json(?2)) " +
    "WHERE name = 'tasks' AND NOT EXISTS (SELECT 1 FROM json_each(records) WHERE json_extract(value, '$.id') = ?1)"
  ).bind(id, JSON.stringify(task)).run();
  return result.meta.changes ? json(task, 201) : json({ error: 'Could not create task' }, 409);
}

async function changeTaskRecord(request, db, id) {
  if (!Number.isSafeInteger(id)) return json({ error: 'Invalid task ID' }, 400);
  const remove = request.method === 'DELETE';
  const fields = remove ? null : taskFields(await readTaskInput(request));
  if (!remove && !fields) return json({ error: 'Invalid task fields' }, 400);
  const expression = remove
    ? 'json_remove(records, ' + taskPath + ')'
    : 'json_set(records, ' + taskPath + ', json_patch(json_extract(records, ' + taskPath + '), json(?2)))';
  const statement = db.prepare('UPDATE demo_collections SET records = ' + expression + ' WHERE ' + taskExists);
  const result = await (remove ? statement.bind(id) : statement.bind(id, JSON.stringify(fields))).run();
  return result.meta.changes ? json({ id }) : json({ error: 'Task not found' }, 404);
}

function contactFields(input) {
  if (typeof input?.name !== 'string' || typeof input.mail !== 'string' || typeof input.phone !== 'string') return null;
  const name = input.name.trim();
  const mail = input.mail.trim();
  const phone = input.phone.trim();
  if (!name || name.length > 160 || mail.length > 254 || !/^[^\s?&#@]+@[^\s?&#@]+\.[^\s?&#@]+$/.test(mail)
      || phone.length > 80 || !/^[+\d ().-]*$/.test(phone)) return null;
  return { name, mail, phone };
}

async function saveContactRecord(request, db) {
  const input = await readTaskInput(request);
  const method = request.method;
  const contact = method === 'DELETE' ? null : contactFields(input?.contact);
  if (method !== 'DELETE' && !contact) return json({ error: 'Invalid contact fields' }, 400);
  if (method === 'POST') {
    const result = await db.prepare(
      "UPDATE demo_collections SET records = json_insert(records, '$[#]', json(?)) WHERE name = 'contactList'"
    ).bind(JSON.stringify(contact)).run();
    return result.meta.changes ? json(contact, 201) : json({ error: 'Contacts are unavailable' }, 503);
  }

  const previous = contactFields(input?.previous);
  if (!previous) return json({ error: 'Missing original contact' }, 400);
  const match = "SELECT key FROM json_each(records) WHERE json_extract(value, '$.name') = ?1 " +
    "AND json_extract(value, '$.mail') = ?2 AND json_extract(value, '$.phone') = ?3 LIMIT 1";
  const path = "'$[' || (" + match + ") || ']'";
  const expression = method === 'DELETE' ? 'json_remove(records, ' + path + ')' : 'json_set(records, ' + path + ', json(?4))';
  const statement = db.prepare('UPDATE demo_collections SET records = ' + expression +
    " WHERE name = 'contactList' AND EXISTS (" + match + ')');
  const values = [previous.name, previous.mail, previous.phone];
  if (contact) values.push(JSON.stringify(contact));
  const result = await statement.bind(...values).run();
  return result.meta.changes ? json(contact ?? { deleted: true }) : json({ error: 'Contact already changed' }, 409);
}

export default {
  async fetch(request, env) {
    try {
      const path = new URL(request.url).pathname;
      if (request.method !== 'GET' && request.headers.get('Origin') !== new URL(request.url).origin) {
        return json({ error: 'Invalid origin' }, 403);
      }
      if (path.startsWith('/api/account/')) return await handleAccount(request, env.DB);
      if (request.method === 'GET' && ['/api/tasks', '/api/contacts'].includes(path)) {
        const key = path === '/api/tasks' ? 'tasks' : 'contactList';
        const row = await env.DB.prepare('SELECT records FROM demo_collections WHERE name = ?').bind(key).first();
        return json(row ? JSON.parse(row.records) : []);
      }
      if (path === '/api/contacts' && ['POST', 'PATCH', 'DELETE'].includes(request.method)) {
        return await saveContactRecord(request, env.DB);
      }
      if (path === '/api/tasks/move' && request.method === 'POST') return await moveTask(request, env.DB);
      if (path === '/api/tasks' && request.method === 'POST') return await createTaskRecord(request, env.DB);
      const task = path.match(/^\/api\/tasks\/(\d+)$/);
      if (task && ['PATCH', 'DELETE'].includes(request.method)) return await changeTaskRecord(request, env.DB, Number(task[1]));
      return json({ error: 'Endpoint not found' }, 404);
    } catch (error) {
      console.error('Join API failed', error.message);
      return json({ error: 'Demo data is unavailable' }, 503);
    }
  },
};
