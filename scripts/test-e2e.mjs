#!/usr/bin/env node
// Runs the E2E suite against a live hub. Settings come from .env.e2e
// (template: .env.e2e.example); variables already set in the environment win.
// Fails instead of passing silently when the suite would be skipped.
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'

if (existsSync('.env.e2e')) process.loadEnvFile('.env.e2e')

const required = ['NEXUS_E2E_API_URL', 'NEXUS_E2E_TOKEN', 'NEXUS_E2E_PROJECT_ID']
const missing = required.filter((key) => !process.env[key])
if (process.env.NEXUS_E2E !== '1' || missing.length > 0) {
  console.error(
    'E2E suite not configured: set NEXUS_E2E=1 and ' +
      `${missing.length > 0 ? missing.join(', ') : required.join(', ')} ` +
      'in .env.e2e (see .env.e2e.example).',
  )
  process.exit(1)
}

// The staging hub sometimes needs around 10 s. The limit is above the 30 s client
// timeout, so a slow answer passes and a hanging request fails with its error.
const result = spawnSync(
  process.execPath,
  ['node_modules/vitest/vitest.mjs', 'run', 'src/__tests__/e2e-integration.test.ts', '--testTimeout=35000'],
  { stdio: 'inherit' },
)
process.exit(result.status ?? 1)
