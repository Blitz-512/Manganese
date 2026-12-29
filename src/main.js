'use strict';

const {
  app, BrowserWindow, WebContentsView, ipcMain, session, dialog, shell
} = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const APP_NAME = 'Manganese';
const PARTITION = 'persist:manganese';
const HOME = 'https://duckduckgo.com/';
const FILTERS_FILE = path.join(__dirname, 'filters', 'trackers.json');
const UI_FILE = path.join(__dirname, 'ui', 'index.html');
const ICON_FILE = path.join(__dirname, 'assets', 'manganese-icon.png');
const TOOLBAR_HEIGHT = 108;

let win;
let ui;
let activeTabId = null;
let nextTabId = 1;
let blockedRequests = 0;
const tabs = new Map();
let blockedHosts = [];

function loadFilters() {
  try {
    const parsed = JSON.parse(fs.readFileSync(FILTERS_FILE, 'utf8'));
    blockedHosts = Array.isArray(parsed.blockedHosts) ? parsed.blockedHosts : [];
  } catch (error) {
    console.error('[Manganese] Could not load tracker list:', error);
    blockedHosts = [];
  }
}

function isWebUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

function isBlockedRequest(rawUrl) {
  try {
    const hostname = new URL(rawUrl).hostname.toLowerCase();
    return blockedHosts.some((host) =>
      hostname === host || hostname.endsWith(`.${host}`)
    );
  } catch {
    return false;
  }
}

function send(channel, payload) {
  if (ui && !ui.isDestroyed()) ui.webContents.send(channel, payload);
}

function browserSession() {
  return session.fromPartition(PARTITION);
}

function activeTab() {
  return tabs.get(activeTabId);
}

function publishTabs() {
  const tabList = [...tabs.values()].map(({ id, view }) => ({
    id,
    title: view.webContents.getTitle() || 'New tab',
    url: view.webContents.getURL(),
    loading: view.webContents.isLoading()
  }));
  send('tabs:update', { tabs: tabList, active: activeTabId, blocked: blockedRequests });
}

function normalizeNavigation(input) {
  const value = String(input || '').trim();
  if (!value) return null;

  if (/^https?:\/\//i.test(value)) return value;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return null;

  const looksLikeHost = /^(localhost|[\w-]+(?:\.[\w-]+)+)(:\d+)?(?:\/.*)?$/i.test(value);
  return looksLikeHost
    ? `https://${value}`
    : `https://duckduckgo.com/?q=${encodeURIComponent(value)}`;
}

function navigate(tab, input) {
  const target = normalizeNavigation(input);
  if (!target || !isWebUrl(target)) {
    send('browser:error', 'Only HTTP and HTTPS addresses are supported.');
    return;
  }
  tab.view.webContents.loadURL(target).catch((error) => {
    console.error('[Manganese] Navigation failed:', error);
    send('browser:error', 'Could not load that address.');
  });
}

function layoutViews() {
  if (!win) return;
  const { width, height } = win.getContentBounds();
  for (const [id, tab] of tabs) {
    tab.view.setBounds({
      x: 0,
      y: TOOLBAR_HEIGHT,
      width,
      height: Math.max(0, height - TOOLBAR_HEIGHT)
    });
    tab.view.setVisible(id === activeTabId);
  }
}

function activateTab(id) {
  if (!tabs.has(id)) return;
  activeTabId = id;
  layoutViews();
  publishTabs();
}

function createTab(input = HOME, focus = true) {
  if (!win) return null;
  const id = nextTabId++;
  const view = new WebContentsView({
    webPreferences: {
      session: browserSession(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false
    }
  });

  tabs.set(id, { id, view });
  win.contentView.addChildView(view);

  view.webContents.setWindowOpenHandler(({ url }) => {
    if (isWebUrl(url)) createTab(url, true);
    else if (/^mailto:/i.test(url)) shell.openExternal(url).catch(() => {});
    return { action: 'deny' };
  });

  view.webContents.on('will-navigate', (event, url) => {
    if (!isWebUrl(url)) event.preventDefault();
  });

  for (const eventName of [
    'page-title-updated', 'did-navigate', 'did-navigate-in-page',
    'did-start-loading', 'did-stop-loading'
  ]) {
    view.webContents.on(eventName, publishTabs);
  }

  view.webContents.on('render-process-gone', () => {
    send('browser:error', 'A page process crashed. Reload the tab to try again.');
  });

  if (focus) activateTab(id);
  layoutViews();
  navigate(tabs.get(id), input);
  publishTabs();
  return id;
}

function closeTab(id) {
  const tab = tabs.get(id);
  if (!tab) return;

  win.contentView.removeChildView(tab.view);
  tab.view.webContents.close();
  tabs.delete(id);

  if (activeTabId === id) {
    const nextId = [...tabs.keys()].at(-1);
    if (nextId) activateTab(nextId);
    else createTab(HOME, true);
  }
  publishTabs();
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 800,
    minHeight: 560,
    backgroundColor: '#070d18',
    title: APP_NAME,
    icon: ICON_FILE,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  ui = win;
  win.loadFile(UI_FILE);
  win.on('resize', layoutViews);
  win.on('closed', () => {
    win = null;
    ui = null;
    tabs.clear();
    activeTabId = null;
  });
  win.webContents.on('did-finish-load', () => {
    if (tabs.size === 0) createTab(HOME, true);
    else layoutViews();
  });
}

ipcMain.handle('tab:new', (_event, url) => createTab(url || HOME, true));
ipcMain.handle('tab:activate', (_event, id) => activateTab(Number(id)));
ipcMain.handle('tab:close', (_event, id) => closeTab(Number(id)));
ipcMain.handle('nav:go', (_event, value) => {
  const tab = activeTab();
  if (tab) navigate(tab, value);
});
ipcMain.handle('nav:back', () => {
  const tab = activeTab();
  if (tab?.view.webContents.canGoBack()) tab.view.webContents.goBack();
});
ipcMain.handle('nav:forward', () => {
  const tab = activeTab();
  if (tab?.view.webContents.canGoForward()) tab.view.webContents.goForward();
});
ipcMain.handle('nav:reload', () => activeTab()?.view.webContents.reload());
ipcMain.handle('nav:home', () => {
  const tab = activeTab();
  if (tab) navigate(tab, HOME);
});
ipcMain.handle('browser:clear', async () => {
  await browserSession().clearStorageData();
  await browserSession().clearCache();
  blockedRequests = 0;
  publishTabs();
  return true;
});

app.whenReady().then(() => {
  loadFilters();

  const ses = browserSession();
  ses.webRequest.onBeforeRequest((details, callback) => {
    if (isBlockedRequest(details.url)) {
      blockedRequests += 1;
      send('privacy:count', blockedRequests);
      callback({ cancel: true });
    } else {
      callback({});
    }
  });

  // Manganese 1.0 starts with deny-by-default site permissions.
  ses.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false));
  ses.setPermissionCheckHandler(() => false);

  ses.on('will-download', async (_event, item) => {
    const result = await dialog.showSaveDialog(win, {
      defaultPath: path.join(app.getPath('downloads'), item.getFilename())
    });
    if (result.canceled || !result.filePath) item.cancel();
    else item.setSavePath(result.filePath);
  });

  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
