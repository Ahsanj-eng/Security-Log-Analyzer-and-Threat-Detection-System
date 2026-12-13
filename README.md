# Security Log Analyzer

**Windows Security Log Analysis & Threat Detection System**  
**Version:** 1.0.0

A Windows desktop security tool built with a 32-bit x86 MASM Assembly backend and an Electron frontend.

## 1. Project Overview

Security Log Analyzer reads and checks the Windows Security Event Log. Windows records security-related activities such as successful and failed logons, special privilege assignments, and process creation. Reviewing these records manually in Event Viewer can be time-consuming, especially when many events are present.

This project combines two components:

- **Backend — MASM Assembly:** `SECURITY.exe` uses Windows Event Log APIs to query selected Security events, count them, and output their full XML details.
- **Frontend — Electron desktop app:** A dashboard lets the user run a scan, view summary counts and alerts, search events, inspect individual event details, and view the backend execution output.

## 2. Project Objectives

- Read selected events from the local Windows Security Event Log.
- Count and categorize four important Windows Security event types.
- Present scan results in a desktop dashboard.
- Allow users to search and browse the returned events.
- Display event details and their raw XML.
- Demonstrate integration between a native MASM backend and an Electron application.

## 3. Main Features

- **One-click log scan:** Run a scan using the **Analyze Logs** button.
- **Summary dashboard:** Displays total recognized events, successful logins, failed logins, and special privilege events.
- **Event category breakdown:** Shows the tracked categories, including process creation.
- **Basic threat alerts:** Displays alerts when failed logins or special privilege events are found.
- **Search:** Search returned events by Event ID, username, computer name, IP address, logon type, process name, or date.
- **Pagination:** Displays 25 events per page.
- **Event details:** Select a table row to inspect the Record ID, username, computer, logon type, source IP, process name, date and time, and complete raw XML.
- **Backend execution log:** Displays the raw text output returned by the MASM backend.

## 4. Security Events Tracked

The application filters for these Windows Security Event IDs:

| Event ID | Event name | Meaning |
|---|---|---|
| `4624` | Successful Logon | A user or system account logged in successfully. |
| `4625` | Failed Logon | A logon attempt failed. |
| `4672` | Special Privileges Assigned | A logon was assigned special privileges. |
| `4688` | Process Creation | A new process was started. |

The application does not load every Windows event; it queries these four event IDs.

## 5. Tools and Technologies

| Technology | Purpose |
|---|---|
| MASM (32-bit x86 Assembly) | Implements the native Windows backend. |
| Windows Event Log API (`wevtapi.lib`) | Uses `EvtQuery`, `EvtNext`, `EvtRender`, and `EvtClose` to query and read Security events. |
| Windows API (`kernel32.lib`) | Supports console output, memory management, error handling, and text conversion. |
| Electron and Node.js | Provides the Windows desktop application and runs the backend executable. |
| HTML, CSS, JavaScript | Builds the dashboard and handles event parsing, searching, and pagination. |
| GSAP and ScrollTrigger | Provides dashboard and interface animations. |
| electron-builder | Packages the application as a Windows NSIS installer. |

## 6. Project Structure

Important project files and their roles:

| File or folder | Purpose |
|---|---|
| `security.asm` | MASM source code for the backend. |
| `backend/SECURITY.exe` | Compiled Windows backend executed by the Electron app. |
| `main.js` | Creates the Electron window and runs the backend executable. |
| `preload.js` | Provides a restricted bridge exposing `runAnalysis()` to the UI. |
| `index.html` | Defines the dashboard layout. |
| `renderer-gsap.js` | Active frontend script; parses backend output, manages search and pagination, updates details, and runs animations. |
| `gsap-theme.css` | Active stylesheet linked by `index.html`. |
| `renderer.js` and `styles.css` | Alternative non-GSAP frontend files. |
| `package.json` | Project metadata, npm scripts, dependencies, and installer settings. |

## 7. How the System Works

1. The user clicks **Analyze Logs** in the dashboard.
2. The frontend calls `window.securityAPI.runAnalysis()` through `preload.js`.
3. `main.js` checks that `backend/SECURITY.exe` exists and runs it in the background.
4. The MASM backend queries the Windows `Security` log for Event IDs `4624`, `4625`, `4672`, and `4688`.
5. It reads matching events in batches of 10 and renders each event's XML.
6. The backend converts the XML output from UTF-16 to UTF-8 and prints event data between `=== EVENT_XML_START ===` and `=== EVENT_XML_END ===` markers, followed by summary counts.
7. The frontend parses the output, builds the searchable event table, updates dashboard counts, and displays applicable alerts.

## 8. Threat Alert Logic

The current alert rules are count-based:

| Condition | Dashboard alert |
|---|---|
| Failed logins greater than 0 | Shows the number of failed login events. |
| Special privilege events greater than 0 | Shows the number of special privilege events and suggests reviewing them. |
| Both counts are 0 | No count-based alerts detected. |

**Important:** These alerts are starting points for review, not proof of a security breach. A failed login may result from a mistyped password, and special privilege events may be part of normal Windows or administrator activity.

## 9. Safety, Memory, and Error Handling

- The backend frees allocated memory with `HeapFree` and closes event handles with `EvtClose`.
- The backend checks errors when opening the Security log, reading events, rendering XML, or allocating memory, and reports Windows error codes.
- Electron uses `contextIsolation` and disables `nodeIntegration`.
- The UI includes a Content Security Policy (CSP).
- Before execution, `main.js` checks whether `backend/SECURITY.exe` exists and reports an error if it is missing.

## 10. System Requirements

- **Operating system:** Microsoft Windows 10 or Windows 11 (x86 or x64).
- **Memory:** At least 4 GB RAM.
- **Permissions:** Administrator rights are required to read the Windows Security Event Log.
- **Runtime:** Node.js and npm.
- **Optional backend build tools:** Microsoft Visual Studio Build Tools with MASM and the Windows SDK, if rebuilding `security.asm`.

## 11. Installation and Setup

### Step 1 — Get the source code

Clone this repository:

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

Or download the repository ZIP from GitHub and extract it.

### Step 2 — Open the project folder

Open the project root folder in a terminal or in Visual Studio Code.

### Step 3 — Install dependencies

Open the terminal **as Administrator** and run:

```bash
npm install
```

### Step 4 — Check the backend executable

Make sure the compiled backend exists at:

```text
backend/SECURITY.exe
```

The Electron application checks for this file before running the scan.

### Step 5 — Start the application

Run:

```bash
npm start
```

The desktop application should open. Use **Analyze Logs** to scan the local Windows Security Event Log.

### Optional — Build the Windows installer

To create the NSIS installer using electron-builder, run:

```bash
npm run dist
```

To rebuild the backend from `security.asm`, the documented requirements include Visual Studio Build Tools with MASM and the Windows SDK.

## 12. How to Use

1. Run the application with the required administrator permissions.
2. Click **Analyze Logs**.
3. Review the summary dashboard and event category counts.
4. Check any failed-login or special-privilege alerts.
5. Search the event table using the supported fields.
6. Navigate through the results using pagination (25 events per page).
7. Select an event to view its details and raw XML.
8. Review the backend execution log if you need to inspect the backend output.

## 13. Current Limitations

- **No live monitoring:** The app scans historical logs only when the user clicks the scan button.
- **Basic alert rules:** Alerts check whether event counts are greater than zero; they do not identify patterns such as brute-force attacks or malicious IP addresses.
- **Local computer only:** The app reads logs from the computer on which it runs; it does not collect logs across a network.
- **Large output size:** Printing full XML for every matching event may take time when many records are present.

## 14. Future Improvements

Potential future enhancements identified in the project documentation include:

- Date-range and Event ID filters before scanning.
- Detection of repeated failed logins from the same username or IP address within a short period.
- Exporting event tables and summaries to CSV or PDF.
- Real-time monitoring and alerts for new Windows Security events.

These are proposed improvements and are not described as current features.

## 15. Screenshots

Add screenshots of the actual application to a `screenshots/` folder in the repository. Suggested screenshots:

- Main dashboard
- Scan summary and event category breakdown
- Threat alerts panel
- Searchable event table
- Individual event details and raw XML
- Backend execution log

Only include screenshots captured from the working application.

## 16. Developer Information

- **Developer:** Ahsan Jahangir
- **Department:** Cyber Security
- **University:** Khawaja Fareed University of Engineering & IT (KFUEIT)
- **Class:** CSEC-7B
- **Project:** Security Log Analyzer
- **Version:** 1.0.0

## 17. Developer Declaration and Signature

I, **Ahsan Jahangir**, declare that this project has been developed as an academic semester project. It demonstrates the integration of a 32-bit x86 MASM Assembly backend with an Electron desktop application for Windows Security Event Log analysis and basic threat alerting.

**Developer Name:** Ahsan Jahangir  
**Signature:** Ahsan Jahangir  
**Date:** December 2026

---

*Security Log Analyzer — Windows Security Log Analysis & Threat Detection System.*
