// Builds the Express app WITHOUT starting a server. Keeping app and server
// separate lets Supertest import the app and send requests in-memory.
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

app.use('/api', routes);

// Must be registered LAST: anything that reaches here matched no route / threw.
app.use(notFound);
app.use(errorHandler);

module.exports = app;
