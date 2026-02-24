// routes/images.js
const express = require('express');
const router = express.Router();
const { docker } = require('../docker-wrapper');

// GET /api/images
router.get('/', async (req, res) => {
  try {
    const images = await docker.listImages();
    return res.json(images);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/images/pull { "name": "nginx:latest" }
router.post('/pull', async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: 'Image name required' });

    docker.pull(name, (err, stream) => {
      if (err) return res.status(500).json({ error: err.message });

      res.setHeader('Content-Type', 'text/plain; charset=utf-8');

      // follow progress and stream progress lines to client
      docker.modem.followProgress(stream, onFinished, onProgress);

      function onProgress(event) {
        if (event && (event.status || event.progress)) {
          res.write(JSON.stringify(event) + '\n');
        }
      }

      function onFinished(err, output) {
        if (err) {
          res.end(JSON.stringify({ error: err.message }));
        } else {
          res.end(JSON.stringify({ success: true, output }));
        }
      }
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// DELETE /api/images/:id
router.delete('/:id', async (req, res) => {
  try {
    const image = docker.getImage(req.params.id);
    await image.remove({ force: true });
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
