import pool from "./db.js";
import redis from './redis.js';

await pool.query(`
    CREATE TABLE IF NOT EXISTS tasks (
      id SERIAL PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      description VARCHAR(255)
    );
`);

export async function createTask(title) {
  const result = await pool.query(
    'INSERT INTO tasks (title) VALUES ($1) RETURNING *',
    [title]
  );
  await redis.del('tasks'); //clear cache
  return result.rows[0];
}

export async function getTasks() {
  const cache = await redis.get('tasks');
  if (cache) {
    console.log('Serving from redis cache');
    return JSON.parse(cache);
  }

  const result = await pool.query('SELECT * FROM tasks ORDER BY id DESC');
  await redis.set('tasks', JSON.stringify(result.rows), { EX: 30 }); // cache for 30 secs
  return result.rows;
}

export async function updateTask(id, title) {
  const result = await pool.query(
    "UPDATE tasks SET title = $1 WHERE id = $2 RETURNING *",
    [title, id]
  );
  await redis.del('tasks');
  return result.rows[0];
}

export async function patchTask(id, fields) {
  const keys = Object.keys(fields);
  if (keys.length === 0) return null;

  const setClause = keys.map((key, i) => `${key} = $${i + 1}`).join(", ");
  const values = keys.map((key) => fields[key]);
  values.push(id);

  const result = await pool.query(`UPDATE tasks SET ${setClause} WHERE id = $${keys.length + 1} RETURNING *`, values);
  await redis.del('tasks');
  return result.rows[0];
}

export async function deleteTask(id) {
  const result = await pool.query("DELETE from tasks WHERE id = $1 RETURNING *", [id]);
  await redis.del("tasks");
  return result.rows[0];
}
