// Builds the Express app WITHOUT starting a server. Keeping app and server
// separate lets Supertest import the app and send requests in-memory.
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(helmet()); // sensible security headers
app.use(cors({ origin: env.clientOrigins })); // only our frontend may call the API from a browser
app.use(express.json({ limit: '100kb' })); // parse JSON bodies (with a size limit)
if (env.nodeEnv === 'development') app.use(morgan('dev')); // request logging
if (env.nodeEnv === 'production') app.use(morgan('tiny')); // short logs, visible in Render's Logs tab

app.use('/api', routes);

// ---------------------------------------------------------------------------
// Production: serve the built React app (client/dist) from this same server.
// One service = one URL, so no CORS setup and only ONE free Render service.
// In development Vite serves the frontend instead, so this is skipped.
// ---------------------------------------------------------------------------
const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
const serveClient = env.nodeEnv === 'production' || process.env.SERVE_CLIENT === 'true';
if (serveClient && fs.existsSync(path.join(clientDist, 'index.html'))) {
  // Vite puts a content hash in asset file names, so they can be cached "forever".
  app.use('/assets', express.static(path.join(clientDist, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
  app.use(express.static(clientDist, { index: false }));

  // "SPA fallback": React Router owns URLs like /shop or /orders/5. If the
  // browser loads one of them directly, send index.html and let React render it.
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Must be registered LAST: anything that reaches here matched no route / threw.
app.use(notFound);
app.use(errorHandler);

module.exports = app;
