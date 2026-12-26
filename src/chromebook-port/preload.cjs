const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('chromebookPort', {
  isAppImage: true,
  platform: process.platform,
  arch: process.arch,
});
