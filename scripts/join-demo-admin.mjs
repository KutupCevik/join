import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const tasks = 'tasks';
const contacts = 'contactList';
const commands = {
  'replace-tasks': { keys: [tasks], seed: true },
  'replace-contacts': { keys: [contacts], seed: true },
  'reset-all': { keys: [tasks, contacts], seed: true },
  'clear-tasks': { keys: [tasks], seed: false },
  'clear-contacts': { keys: [contacts], seed: false },
  'clear-all': { keys: [tasks, contacts], seed: false },
};

function readExample(source, functionName, variableName) {
  // The existing browser helpers declare the seed records as JSON arrays.
  const declaration = new RegExp(
    'async function ' + functionName + '\\(\\) \\{[\\s\\S]*?\\b' + variableName +
    '\\s*=\\s*(?:' + variableName + '\\s*=\\s*)?(\\[[\\s\\S]*?\\r?\\n    \\]);'
  );
  const match = source.match(declaration);
  if (!match) {
    throw new Error('Example data not found in ' + functionName);
  }
  return JSON.parse(match[1]);
}

const commandName = process.argv[2];
if (!Object.hasOwn(commands, commandName)) {
  process.stderr.write('Choose one command: ' + Object.keys(commands).join(', ') + '\n');
  process.exitCode = 1;
} else {
  const command = commands[commandName];
  const records = {};
  if (command.seed) {
    const source = readFileSync(new URL('../assets/js/Add_task_second_script.js', import.meta.url), 'utf8');
    if (command.keys.includes(tasks)) {
      records[tasks] = readExample(source, 'addExampleTasks', tasks);
    }
    if (command.keys.includes(contacts)) {
      records[contacts] = readExample(source, 'addExampleContacts', contacts);
    }
  }

  const values = command.keys.map(key => {
    const json = JSON.stringify(records[key] ?? []).replaceAll("'", "''");
    return "  ('" + key + "', '" + json + "')";
  });
  const sql = [
    'CREATE TABLE IF NOT EXISTS demo_collections (',
    '  name TEXT PRIMARY KEY,',
    '  records TEXT NOT NULL CHECK (json_valid(records) AND json_type(records) = \'array\')',
    ');',
    '',
    'INSERT INTO demo_collections (name, records) VALUES',
    values.join(',\n'),
    'ON CONFLICT(name) DO UPDATE SET records = excluded.records;',
    '',
  ].join('\n');

  const directory = new URL('../.wrangler/', import.meta.url);
  mkdirSync(directory, { recursive: true });
  const fileName = 'join-' + commandName + '.sql';
  writeFileSync(new URL(fileName, directory), sql, 'utf8');
  process.stdout.write('.wrangler/' + fileName + '\n');
}
