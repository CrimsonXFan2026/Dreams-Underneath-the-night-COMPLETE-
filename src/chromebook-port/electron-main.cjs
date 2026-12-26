/* eslint-disable */
const { app, BrowserWindow, shell } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

// Chromebook / Linux GPU compatibility flags for smooth Three.js WebGL
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-webgl');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('no-sandbox');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.mp4': 'video/mp4',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
};

const APP_DIR = path.resolve(__dirname, 'app');

function startLocalStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
        const decodedPath = decodeURIComponent(reqUrl.pathname);
        const relPath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
        let targetPath = path.resolve(APP_DIR, relPath);

        // Keep reads strictly inside the bundled app folder
        if (targetPath !== APP_DIR && !targetPath.startsWith(APP_DIR + path.sep)) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }

        if (!fs.existsSync(targetPath) || fs.statSync(targetPath).isDirectory()) {
          targetPath = path.join(APP_DIR, 'index.html');
        }

        const ext = path.extname(targetPath).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'Cache-Control': 'no-cache',
        });
        fs.createReadStream(targetPath).pipe(res);
      } catch {
        res.writeHead(500);
        res.end('Server error');
      }
    });

    server.on('error', reject);
    // Bind strictly to loopback 127.0.0.1 on an ephemeral port
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

let activeServer = null;
let mainWindow = null;

function isAllowedAuthPopup(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    return (
      parsed.hostname.endsWith('.firebaseapp.com') ||
      parsed.hostname === 'accounts.google.com' ||
      parsed.hostname.endsWith('.google.com')
    );
  } catch {
    return false;
  }
}

async function createWindow() {
  const indexHtml = path.join(APP_DIR, 'index.html');
  if (!fs.existsSync(indexHtml)) {
    throw new Error(
      'Missing bundled app files in ./app/. Run "bash build-appimage.sh" first to copy the built game into this folder.'
    );
  }

  const started = await startLocalStaticServer();
  activeServer = started.server;

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 800,
    minHeight: 450,
    title: 'Dreams: Underneath the night |COMPLETE|',
    backgroundColor: '#030304',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedAuthPopup(url)) {
      return { action: 'allow' };
    }
    if (url.startsWith('https://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  await mainWindow.loadURL(started.url);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow).catch((err) => {
  console.error('[Chromebook Port]', err);
  app.quit();
});

app.on('window-all-closed', () => {
  if (activeServer) {
    activeServer.close();
    activeServer = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
