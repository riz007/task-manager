import http from 'http';
import { createTask, deleteTask, getTasks, patchTask, updateTask } from './taskController.js';

const server = http.createServer(async (req, res) => {
  const parseBody = (req) => new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk.toString()));
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {})
      } catch (err) {
        reject(err);
      }
    });
  });

  if (req.method === 'POST' && req.url === '/tasks') {
    const body = await parseBody(req);
    const task = await createTask(body.title);
    res.writeHead(201, { 'content-type': 'application/json' });
    res.end(JSON.stringify(task));
  } else if (req.method === 'GET' && req.url === '/tasks') {
    const tasks = await getTasks();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(tasks));
  } else if (req.method === 'PUT' && req.url.startsWith('/tasks/')) {
    const id = req.url.split('/')[2];
    const body = await parseBody(req);
    const task = await updateTask(id, body.title);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(task));
  } else if (req.method === 'PATCH' && req.url.startsWith('/tasks/')) {
    const id = req.url.split('/')[2];
    const body = await parseBody(req);
    const task = await patchTask(id, body);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(task));
  } else if (req.method === 'DELETE' && req.url.startsWith('/tasks/')) {
    const id = req.url.split('/')[2];
    const task = await deleteTask(id);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(task));
  } else {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
  }
});

server.listen(3000, () => {
  console.log('Server running on http://localhost:3000');
});