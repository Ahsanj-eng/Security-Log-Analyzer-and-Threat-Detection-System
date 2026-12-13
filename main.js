
const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const fs = require("fs");
const { execFile } = require("child_process");

function createWindow() {
  const win = new BrowserWindow({
    width: 1450,
    height: 950,
    minWidth: 1050,
    minHeight: 700,
    backgroundColor: "#0b1220",
    title: "Security Log Analyzer",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  win.loadFile("index.html");
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

ipcMain.handle("run-analysis", async () => {
  const exePath = path.join(__dirname, "backend", "SECURITY.exe");

  if (!fs.existsSync(exePath)) {
    return {
      ok: false,
      error: "SECURITY.exe not found in backend folder.",
      output: ""
    };
  }

  return new Promise((resolve) => {
    execFile(
      exePath,
      {
        windowsHide: true,
        timeout: 120000,
        maxBuffer: 100 * 1024 * 1024,
        encoding: "utf8"
      },
      (error, stdout, stderr) => {
        const output = `${stdout || ""}\n${stderr || ""}`.trim();

        if (error) {
          resolve({
            ok: false,
            error: error.message,
            output
          });
          return;
        }

        resolve({
          ok: true,
          output
        });
      }
    );
  });
});
