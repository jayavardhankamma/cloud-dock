// routes/containers.js
const express = require('express');
const router = express.Router();
const { docker } = require('../docker-wrapper');

// GET /api/containers - list containers (all)
router.get('/', async (req, res) => {
  try {
    const list = await docker.listContainers({ all: true });
    return res.json(list);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/containers/:id/start
router.post('/:id/start', async (req, res) => {
  try {
    const container = docker.getContainer(req.params.id);
    await container.start();
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/containers/:id/stop
router.post('/:id/stop', async (req, res) => {
  try {
    const container = docker.getContainer(req.params.id);
    await container.stop();
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/containers/:id/restart
router.post('/:id/restart', async (req, res) => {
  try {
    const container = docker.getContainer(req.params.id);
    await container.restart();
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// DELETE /api/containers/:id - remove container
router.delete('/:id', async (req, res) => {
  try {
    const container = docker.getContainer(req.params.id);
    await container.remove({ force: true });
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/containers/:id/logs?follow=true&tail=100
router.get('/:id/logs', async (req, res) => {
  try {
    const container = docker.getContainer(req.params.id);
    const opts = {
      stdout: true,
      stderr: true,
      follow: req.query.follow === 'true',
      tail: req.query.tail || 200
    };
    const stream = await container.logs(opts);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');

    if (opts.follow) {
      // For follow, pipe stream directly to response (keeps connection open)
      stream.pipe(res);
      req.on('close', () => {
        try { stream.destroy(); } catch (e) {}
      });
    } else {
      // If not following, collect and send once
      let result = '';
      stream.on('data', (chunk) => { result += chunk.toString(); });
      stream.on('end', () => res.send(result));
      stream.on('error', (err) => res.status(500).json({ error: err.message }));
    }
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/containers/:id/stats (SSE streaming)
router.get('/:id/stats', async (req, res) => {
  try {
    const container = docker.getContainer(req.params.id);
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const stream = await container.stats({ stream: true });

    stream.on('data', (chunk) => {
      const text = chunk.toString('utf8').trim();
      if (!text) return;
      // Docker stats can come as multiple JSONs joined; parse safely
      try {
        const obj = JSON.parse(text);
        const memUsage = obj.memory_stats ? obj.memory_stats.usage : null;
        const memLimit = obj.memory_stats ? obj.memory_stats.limit : null;
        const cpu = obj.cpu_stats ? obj.cpu_stats.cpu_usage : null;
        res.write(`data: ${JSON.stringify({ memUsage, memLimit, cpu })}\n\n`);
      } catch (e) {
        // ignore parse errors
      }
    });

    req.on('close', () => {
      try { stream.destroy(); } catch (e) {}
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
