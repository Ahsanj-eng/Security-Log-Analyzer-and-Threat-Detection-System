
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("securityAPI", {
  runAnalysis: () => ipcRenderer.invoke("run-analysis")
});
