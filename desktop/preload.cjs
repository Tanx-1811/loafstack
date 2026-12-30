const { contextBridge } = require('electron');

// Only tells the page that it runs as an app; it gets no access to the computer.
const version = process.argv.find((a) => a.startsWith('--loafstack-version='))?.split('=')[1] ?? '';
contextBridge.exposeInMainWorld('loafstackApp', { platform: process.platform, version });
