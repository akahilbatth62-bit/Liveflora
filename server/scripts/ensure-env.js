// Creates server/.env from .env.example on first setup, so beginners can't
// forget this step. An existing .env is never overwritten.
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..');
const target = path.join(dir, '.env');
if (fs.existsSync(target)) {
  console.log('server/.env already exists - leaving it unchanged.');
} else {
  fs.copyFileSync(path.join(dir, '.env.example'), target);
  console.log('Created server/.env from .env.example');
}
