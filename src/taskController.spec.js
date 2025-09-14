import { vi, beforeEach } from 'vitest';
import * as controller from './taskController.js';
import pool from './db.js';
import redis from './redis.js';

vi.mock('./db', () => {
  return {
    default: {
      query: vi.fn().mockResolvedValue({ rows: [] }),
    },
  };
});

vi.mock('./redis', () => {
  const mockClient = {
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue('OK'),
    del: vi.fn().mockResolvedValue(1)
  };
  return { default: mockClient };
});

beforeEach(() => {
  vi.clearAllMocks();
});

it('creates a task and clears cache', async () => {
  pool.query.mockResolvedValueOnce({ rows: [{ id: 1, title: 'A' }] });
  const result = await controller.createTask('A');
  expect(result).toEqual({ id: 1, title: 'A' });
  expect(redis.del).toHaveBeenCalledWith('tasks');
  expect(pool.query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO tasks'), ['A']);
});

it('returns tasks from cache when present', async () => {
  const cached = [{ id: 1, title: 'cached' }];
  redis.get.mockResolvedValueOnce(JSON.stringify(cached));
  const res = await controller.getTasks();
  expect(res).toEqual(cached);
  expect(pool.query).not.toHaveBeenCalled(); // no DB hit
});

it('queries DB when cache miss and sets cache', async () => {
  redis.get.mockResolvedValueOnce(null);
  const rows = [{ id: 2, title: 'db' }];
  pool.query.mockResolvedValueOnce({ rows });
  const res = await controller.getTasks();
  expect(res).toEqual(rows);
  expect(redis.set).toHaveBeenCalledWith('tasks', JSON.stringify(rows), { EX: 30 });
});

it('patchTask constructs SQL for multiple fields', async () => {
  pool.query.mockResolvedValueOnce({ rows: [{ id: 1, title: 'patched', description: 'desc' }] });
  const fields = { title: 'patched', description: 'desc' };
  await controller.patchTask('1', fields);

  const sql = pool.query.mock.calls[0][0];
  const values = pool.query.mock.calls[0][1];
  expect(sql).toContain('title = $1');
  expect(sql).toContain('description = $2');
  expect(sql).toContain('WHERE id = $3');
  expect(values).toEqual(['patched', 'desc', '1']);
});

it('patchTask constructs SQL for multiple fields', async () => {
  pool.query.mockResolvedValueOnce({ rows: [{ id: 1, title: 'patched', description: 'desc' }] });
  const fields = { title: 'patched', description: 'desc' };
  await controller.patchTask('1', fields);

  const sql = pool.query.mock.calls[0][0];
  const values = pool.query.mock.calls[0][1];
  expect(sql).toContain('title = $1');
  expect(sql).toContain('description = $2');
  expect(sql).toContain('WHERE id = $3');
  expect(values).toEqual(['patched', 'desc', '1']);
});

it('patchTask constructs SQL and clears cache', async () => {
  pool.query.mockResolvedValueOnce({ rows: [{ id: 1, title: 'patched' }] });
  const fields = { title: 'patched' };
  const result = await controller.patchTask('1', fields);
  expect(result).toEqual({ id: 1, title: 'patched' });

  // Check SQL contains SET and correct param index for id
  const sql = pool.query.mock.calls[0][0];
  const values = pool.query.mock.calls[0][1];
  expect(sql).toContain('UPDATE tasks SET');
  expect(sql).toContain('WHERE id = $2'); // because 1 field -> id is $2
  expect(values).toEqual(['patched', '1']);
  expect(redis.del).toHaveBeenCalledWith('tasks');
});