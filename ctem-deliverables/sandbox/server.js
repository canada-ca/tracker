'use strict';
// Mock GraphQL sandbox for tracker-ctem-schema.graphql.
// Run with no install:  NODE_PATH=../../api/node_modules node server.js
// If NODE_PATH is unset, falls back to ../../api/node_modules in this repo.

const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');

const FALLBACK_MODULES = path.resolve(__dirname, '../../api/node_modules');
if (!process.env.NODE_PATH && fs.existsSync(FALLBACK_MODULES)) {
  process.env.NODE_PATH = FALLBACK_MODULES;
  Module._initPaths();
}

const express = require('express');
const cors = require('cors');
const { buildSchema } = require('graphql');
const { ApolloServer } = require('@apollo/server');
const { expressMiddleware } = require('@as-integrations/express5');
const { applyMocks } = require('./mocks');

const SCHEMA_PATH = path.resolve(__dirname, '../tracker-ctem-schema.graphql');
// gc_reviewer is a gc_viewer who also holds gc:review (TBS review queue, 1.3).
const ROLES = ['super_admin', 'gc_viewer', 'gc_reviewer', 'org_admin', 'org_user'];
const PORT = Number(process.env.PORT) || 4000;
const SEED = process.env.SEED || 'tracker';

function parseRole(header) {
  const role = header || 'super_admin';
  if (!ROLES.includes(role)) {
    const err = new Error(`Invalid x-mock-role "${role}". Use one of: ${ROLES.join(', ')}`);
    err.status = 400;
    throw err;
  }
  return role;
}

async function main() {
  const sdl = fs.readFileSync(SCHEMA_PATH, 'utf8');
  const schema = applyMocks(buildSchema(sdl), { seed: SEED });
  const server = new ApolloServer({ schema, introspection: true });
  await server.start();

  const app = express();
  app.use(cors());
  app.get('/schema', (_req, res) => res.type('text/plain').send(sdl));
  app.get('/schema.graphql', (_req, res) => res.type('text/plain').send(sdl));
  app.use('/graphql', express.json(), expressMiddleware(server, {
    context: async ({ req }) => ({
      role: parseRole(req.headers['x-mock-role']),
      mockError: String(req.headers['x-mock-error']).toLowerCase() === 'true',
      // Reader's language for guidance resolved at read time (Finding.guidance, 1.1).
      language: /^fr\b/i.test(String(req.headers['accept-language'] || '')) ? 'FRENCH' : 'ENGLISH',
      forbidden: false,
    }),
  }));
  app.use((err, _req, res, _next) => res.status(err.status || 500).json({ errors: [{ message: err.message }] }));

  app.listen(PORT, () => {
    console.log(`Tracker CTEM mock sandbox (seed "${SEED}")`);
    console.log(`  GraphQL + Apollo Sandbox: http://localhost:${PORT}/graphql`);
    console.log(`  Schema SDL:               http://localhost:${PORT}/schema`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
