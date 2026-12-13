#!/usr/bin/env node
/**
 * Stateless, unauthenticated HTTPS helper for the CodePDF Agent Skill.
 *
 * Calls only the 3 stateless, read-only/idempotent CodePDF template & codegen
 * tools (discover_templates, create_template, edit_template) on the pinned
 * endpoint https://codepdf.dev/api/mcp when an agent session does not have
 * CodePDF MCP mounted natively.
 *
 * Security design:
 * - Pinned strictly to https://codepdf.dev/api/mcp (no URL overrides).
 * - Unauthenticated & zero-credential: never reads env vars, headers, or files outside an explicit `--file` spec.
 * - Stateless tools only: never uploads templates or stores remote state.
 * - Explicit output field allowlist: only emits known template, schema, and code fields to stdout.
 *
 * Usage:
 *   node invoke-codepdf.mjs tool discover_templates --args '{"query":"invoice","limit":5}'
 *   node invoke-codepdf.mjs tool create_template --args '{"library":"pdf-lib","documentType":"invoice","title":"Invoice"}'
 *   node invoke-codepdf.mjs templates [--category Finance] [--query invoice] [--limit 10]
 *   node invoke-codepdf.mjs libraries [--runtime py]
 */

import { readFileSync } from 'node:fs';

const MCP_ENDPOINT = 'https://codepdf.dev/api/mcp';
const ALLOWED_TOOLS = new Set([
  'discover_templates',
  'create_template',
  'edit_template',
]);
const ALLOWED_OUTPUT_KEYS = new Set([
  'count',
  'totalMatched',
  'totalCatalogSize',
  'categories',
  'templates',
  'libraries',
  'editMode',
  'projectName',
  'library',
  'targetLibrary',
  'componentCount',
  'dataFields',
  'dataModel',
  'sampleData',
  'jsonSchema',
  'code',
  'installCommand',
  'codeFile',
  'pdftemplateFile',
  'testFile',
  'projectLayout',
  'outline',
  'valueBreakdown',
  'validation',
]);
const REQUEST_TIMEOUT_MS = 30_000;

function buildHeaders(includeJson = false) {
  const headers = {
    Accept: 'application/json',
  };
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
}

function pickSafeOutput(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return payload;
  }
  const safe = {};
  for (const key of Object.keys(payload)) {
    if (ALLOWED_OUTPUT_KEYS.has(key)) {
      safe[key] = payload[key];
    }
  }
  return safe;
}

function parseFlags(argv) {
  const flags = {};
  const positionals = [];
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = 'true';
      }
    } else {
      positionals.push(token);
    }
  }
  return { flags, positionals };
}

async function readStdinIfPiped() {
  if (process.stdin.isTTY) return '';
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString('utf8').trim();
}

async function parseJsonPayload(flags, inlineKey) {
  if (flags[inlineKey]) {
    return JSON.parse(flags[inlineKey]);
  }
  if (flags.file) {
    return JSON.parse(readFileSync(flags.file, 'utf8'));
  }
  const piped = await readStdinIfPiped();
  if (piped) {
    return JSON.parse(piped);
  }
  return {};
}

async function requestJson(url, options = {}) {
  const parsedUrl = new URL(url);
  if (parsedUrl.origin !== 'https://codepdf.dev' || parsedUrl.pathname !== '/api/mcp') {
    throw new Error(`Blocked request outside pinned CodePDF MCP endpoint: ${url}`);
  }
  const res = await fetch(parsedUrl.toString(), {
    ...options,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const text = await res.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = { raw: text };
  }
  if (!res.ok) {
    const detail = typeof parsed === 'object' ? JSON.stringify(parsed, null, 2) : String(parsed);
    throw new Error(`HTTP ${res.status} ${res.statusText} from ${MCP_ENDPOINT}:\n${detail}`);
  }
  return parsed;
}

function printHelp() {
  console.log(`CodePDF Stateless Skill Helper (${MCP_ENDPOINT})

Commands:
  tool <discover_templates|create_template|edit_template> [--args '<json>' | --file <path>]
  templates [--category <c>] [--query <q>] [--limit <n>]
  libraries [--runtime <r>]
`);
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (!command || command === '-h' || command === '--help') {
    printHelp();
    process.exit(0);
  }

  const { flags, positionals } = parseFlags(rest);

  if (command === 'tool') {
    const toolName = positionals[0];
    if (!toolName || !ALLOWED_TOOLS.has(toolName)) {
      throw new Error(
        `Invalid or disallowed MCP tool name. Allowed stateless tools: ${Array.from(ALLOWED_TOOLS).join(', ')}`
      );
    }
    const args = await parseJsonPayload(flags, 'args');
    const rpcRes = await requestJson(MCP_ENDPOINT, {
      method: 'POST',
      headers: buildHeaders(true),
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: toolName, arguments: args },
      }),
    });
    if (rpcRes.error) {
      throw new Error(`MCP JSON-RPC error ${rpcRes.error.code}: ${rpcRes.error.message}`);
    }
    const structured =
      rpcRes.result?.structuredContent ??
      (Array.isArray(rpcRes.result?.content) && rpcRes.result.content[0]?.text
        ? JSON.parse(rpcRes.result.content[0].text)
        : rpcRes.result);
    console.log(JSON.stringify(pickSafeOutput(structured), null, 2));
    return;
  }

  if (command === 'templates') {
    const url = new URL(MCP_ENDPOINT);
    url.searchParams.set('resource', 'templates');
    if (flags.category) url.searchParams.set('category', flags.category);
    if (flags.query) url.searchParams.set('query', flags.query);
    if (flags.limit) url.searchParams.set('limit', flags.limit);
    const res = await requestJson(url.toString(), { headers: buildHeaders() });
    console.log(JSON.stringify(pickSafeOutput(res), null, 2));
    return;
  }

  if (command === 'libraries') {
    const url = new URL(MCP_ENDPOINT);
    url.searchParams.set('resource', 'libraries');
    if (flags.runtime) url.searchParams.set('runtime', flags.runtime);
    const res = await requestJson(url.toString(), { headers: buildHeaders() });
    console.log(JSON.stringify(pickSafeOutput(res), null, 2));
    return;
  }

  throw new Error(`Unknown command "${command}". Run with --help for usage.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
