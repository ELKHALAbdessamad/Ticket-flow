// Capture only the one-time code from the registered Angular redirect.
const { spawn } = require('node:child_process');
const { existsSync, mkdtempSync, readFileSync, rmSync } = require('node:fs');
const path = require('node:path');
const WebSocket = require('../ticketflow-frontend/node_modules/ws');

const authorize = new URL(process.argv[2]);
const callback = new URL(authorize.searchParams.get('redirect_uri'));
if (authorize.origin !== 'http://127.0.0.1:8180' ||
    authorize.pathname !== '/realms/ticketflow/protocol/openid-connect/auth' ||
    callback.href !== 'http://127.0.0.1:4200/compte') {
  throw new Error('Unexpected local OIDC endpoints.');
}
const browser = [
  path.join(process.env.ProgramFiles || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
  path.join(process.env['ProgramFiles(x86)'] || '', 'Microsoft', 'Edge', 'Application', 'msedge.exe')
].find(existsSync);
if (!browser) {
  console.error('Chrome or Edge is required for local Keycloak sign-in.');
  process.exit(1);
}
const root = path.resolve(__dirname, '../ticketflow-frontend/node_modules');
const profile = mkdtempSync(path.join(root, '.ticketflow-signin-'));
const child = spawn(browser, [
  '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1',
  '--user-data-dir=' + profile, '--incognito', '--no-first-run', 'about:blank'
], { stdio: 'ignore', windowsHide: false });
const stopped = new Promise(resolve => { child.once('exit', resolve); child.once('error', resolve); });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let socket;
let timer;
let finished = false;

async function signIn() {
  let port;
  for (let i = 0; i < 50 && !port; i++) {
    try {
      port = Number(readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split(/\r?\n/)[0]);
    } catch { await sleep(200); }
  }
  if (!port) throw new Error('Could not start the browser sign-in window.');
  const targets = await fetch('http://127.0.0.1:' + port + '/json/list').then(response => response.json());
  const page = targets.find(target => target.type === 'page');
  if (!page) throw new Error('Could not open the browser sign-in page.');
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.once('open', resolve);
    socket.once('error', reject);
  });
  const pending = new Map();
  let id = 0;
  const send = (method, params) => new Promise((resolve, reject) => {
    pending.set(++id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const result = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error('Keycloak sign-in timed out.')), 180000);
    socket.once('close', () => {
      for (const item of pending.values()) item.reject(new Error('Browser sign-in window closed.'));
      reject(new Error('Browser sign-in window closed.'));
    });
    socket.on('error', reject);
    socket.on('message', async raw => {
      const message = JSON.parse(raw);
      const request = pending.get(message.id);
      if (request) {
        pending.delete(message.id);
        if (message.error) request.reject(new Error('Browser command failed.'));
        else request.resolve(message.result);
      }
      if (message.method !== 'Fetch.requestPaused') return;
      const { requestId, request: paused } = message.params;
      try {
        const url = new URL(paused.url);
        if (url.origin !== callback.origin || url.pathname !== callback.pathname) {
          await send('Fetch.continueRequest', { requestId });
          return;
        }
        // Never send the code to Angular or display it in the page.
        await send('Fetch.fulfillRequest', { requestId, responseCode: 200,
          responseHeaders: [{ name: 'Content-Type', value: 'text/plain' }],
          body: Buffer.from('TicketFlow sign-in returned to PowerShell.').toString('base64') });
        resolve(Object.fromEntries(url.searchParams));
      } catch { reject(new Error('Could not capture the Keycloak callback.')); }
    });
  });
  result.catch(() => {});
  await send('Fetch.enable', { patterns: [{ urlPattern: callback.href + '*', resourceType: 'Document' }] });
  await send('Page.navigate', { url: authorize.href });
  return result;
}

Promise.race([signIn(), stopped.then(() => {
  if (!finished) throw new Error('Browser sign-in window closed.');
})]).then(response => {
  process.stdout.write(JSON.stringify(response));
}).catch(error => {
  console.error(error.message.startsWith('Browser') || error.message.startsWith('Keycloak sign-in')
    ? error.message : 'The local browser could not complete Keycloak sign-in.');
  process.exitCode = 1;
}).finally(async () => {
  finished = true;
  clearTimeout(timer);
  if (socket) socket.terminate();
  child.kill();
  await Promise.race([stopped, sleep(3000)]);
  if (path.dirname(profile) === root && path.basename(profile).startsWith('.ticketflow-signin-')) {
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 300 }); }
    catch { console.error('The temporary sign-in browser profile could not be removed.'); }
  }
});
