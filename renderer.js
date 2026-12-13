const runBtn = document.getElementById("runBtn");
const searchInput = document.getElementById("searchInput");
const tableBody = document.getElementById("eventTableBody");

const PAGE_SIZE = 25;

let allEvents = [];
let currentPage = 1;
let selectedEvent = null;

function getCount(output, pattern) {
  const match = output.match(pattern);
  return match ? Number(match[1].replace(/,/g, "")) : null;
}

function animateNumber(element, target) {
  if (target === null || target === undefined) {
    element.textContent = "N/A";
    return;
  }

  const numericTarget = Number(target);
  if (!Number.isFinite(numericTarget) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    element.textContent = numericTarget.toLocaleString();
    return;
  }

  const start = Number(element.dataset.animatedValue || 0);
  if (element.dataset.animationFrame) {
    cancelAnimationFrame(Number(element.dataset.animationFrame));
  }
  const duration = 650;
  const startedAt = performance.now();

  function step(now) {
    const progress = Math.min((now - startedAt) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    element.textContent = Math.round(start + (numericTarget - start) * eased).toLocaleString();

    if (progress < 1) {
      element.dataset.animationFrame = String(requestAnimationFrame(step));
    } else {
      delete element.dataset.animationFrame;
      element.dataset.animatedValue = String(numericTarget);
      element.textContent = numericTarget.toLocaleString();
    }
  }

  element.dataset.animationFrame = String(requestAnimationFrame(step));
}

// Replace numeric presentation without changing the parsed values or API response handling.
show = function (id, value) {
  const element = document.getElementById(id);
  animateNumber(element, value);
};

function showText(id, value) {
  document.getElementById(id).textContent = value || "N/A";
}

function getTagValue(parent, tagName) {
  if (!parent) return "";

  const elements = parent.getElementsByTagName(tagName);

  return elements.length
    ? (elements[0].textContent || "").trim()
    : "";
}

function getNamedData(xmlDoc, names) {
  const elements = xmlDoc.getElementsByTagName("Data");

  for (const element of elements) {
    const name = element.getAttribute("Name");

    if (names.includes(name)) {
      const value = (element.textContent || "").trim();

      if (value && value !== "-") return value;
    }
  }

  return "";
}

function firstAvailable(values) {
  return values.find(value =>
    value && value.trim() && value.trim() !== "-"
  ) || "N/A";
}

// Parse XML only when needed.
function parseEvent(xml) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, "application/xml");

  if (doc.getElementsByTagName("parsererror").length) {
    return null;
  }

  const system = doc.getElementsByTagName("System")[0];

  const eventId = getTagValue(system, "EventID");
  const recordId = getTagValue(system, "EventRecordID");
  const computer = getTagValue(system, "Computer");

  const timeElement = doc.getElementsByTagName("TimeCreated")[0];

  const timestamp = timeElement
    ? timeElement.getAttribute("SystemTime") || ""
    : "";

  const username = firstAvailable([
    getNamedData(doc, [
      "TargetUserName",
      "SubjectUserName",
      "AccountName",
      "UserName"
    ])
  ]);

  const logonType = firstAvailable([
    getNamedData(doc, ["LogonType"])
  ]);

  const sourceIP = firstAvailable([
    getNamedData(doc, [
      "IpAddress",
      "ClientAddress",
      "SourceAddress"
    ])
  ]);

  const processName = firstAvailable([
    getNamedData(doc, [
      "NewProcessName",
      "ProcessName",
      "Application"
    ])
  ]);

  return {
    eventId: eventId || "N/A",
    recordId: recordId || "N/A",
    computer: computer || "N/A",
    timestamp,
    username,
    logonType,
    sourceIP,
    processName,
    xml
  };
}

function extractEvents(output) {
  const regex =
    /=== EVENT_XML_START ===\s*([\s\S]*?)\s*=== EVENT_XML_END ===/g;

  const events = [];
  let match;

  while ((match = regex.exec(output)) !== null) {
    const event = parseEvent(match[1]);

    if (event) events.push(event);
  }

  return events;
}

function formatDate(value) {
  if (!value) return "N/A";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString();
}

function getFilteredEvents() {
  const query = searchInput.value.trim().toLowerCase();

  if (!query) return allEvents;

  return allEvents.filter(event => {
    return [
      event.eventId,
      event.recordId,
      event.username,
      event.computer,
      event.logonType,
      event.sourceIP,
      event.processName,
      event.timestamp
    ].some(value =>
      String(value || "").toLowerCase().includes(query)
    );
  });
}

function renderEvents() {
  const filtered = getFilteredEvents();

  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / PAGE_SIZE)
  );

  currentPage = Math.min(currentPage, totalPages);

  const start = (currentPage - 1) * PAGE_SIZE;
  const pageEvents = filtered.slice(start, start + PAGE_SIZE);

  tableBody.replaceChildren();

  document.getElementById("eventCount").textContent =
    `${filtered.length.toLocaleString()} events found`;

  pageEvents.forEach(event => {
    const row = document.createElement("tr");

    const values = [
      event.eventId,
      formatDate(event.timestamp),
      event.username,
      event.computer,
      event.logonType,
      event.sourceIP
    ];

    values.forEach(value => {
      const cell = document.createElement("td");
      cell.textContent = value;
      row.appendChild(cell);
    });

    if (selectedEvent === event) {
      row.classList.add("selected");
    }

    row.addEventListener("click", () => {
      selectedEvent = event;
      renderEvents();
      showEventDetails(event);
    });

    tableBody.appendChild(row);
  });

  if (!pageEvents.length) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");

    cell.colSpan = 6;
    cell.className = "empty";
    cell.textContent = "No events found.";

    row.appendChild(cell);
    tableBody.appendChild(row);
  }

  document.getElementById("pageInfo").textContent =
    `Page ${currentPage} of ${totalPages}`;

  document.getElementById("prevPage").disabled =
    currentPage <= 1;

  document.getElementById("nextPage").disabled =
    currentPage >= totalPages;
}

function showEventDetails(event) {
  document.getElementById("selectedEventLabel").textContent =
    `Event ID ${event.eventId} | Record ${event.recordId}`;

  showText("detailEventId", event.eventId);
  showText("detailRecordId", event.recordId);
  showText("detailUsername", event.username);
  showText("detailComputer", event.computer);
  showText("detailLogonType", event.logonType);
  showText("detailIP", event.sourceIP);
  showText("detailProcess", event.processName);
  showText("detailTime", formatDate(event.timestamp));

  document.getElementById("xmlDetails").textContent = event.xml;
}

function addAlert(title, message) {
  const item = document.createElement("div");
  item.className = "alert-item";

  const heading = document.createElement("strong");
  heading.textContent = title;

  const description = document.createElement("p");
  description.textContent = message;

  item.append(heading, description);

  document.getElementById("alertList").appendChild(item);
}

function updateSummary(output) {
  const total = getCount(
    output,
    /Total recognized events\s*:\s*([\d,]+)/i
  );

  const success = getCount(
    output,
    /Successful logins\s*:\s*([\d,]+)/i
  );

  const failed = getCount(
    output,
    /Failed logins\s*:\s*([\d,]+)/i
  );

  const privilege = getCount(
    output,
    /Privilege events\s*:\s*([\d,]+)/i
  );

  const process = getCount(
    output,
    /Process creation events\s*:\s*([\d,]+)/i
  );

  show("totalEvents", total);
  show("successLogins", success);
  show("failedLogins", failed);
  show("privilegeEvents", privilege);

  show("successValue", success);
  show("failedValue", failed);
  show("privilegeValue", privilege);
  show("processEvents", process);

  const alerts = document.getElementById("alertList");
  alerts.replaceChildren();

  if (failed > 0) {
    addAlert(
      "Failed Login Events",
      `${failed} failed login events detected.`
    );
  }

  if (privilege > 0) {
    addAlert(
      "Special Privilege Events",
      `${privilege} special privilege events found. Review these events.`
    );
  }

  if (failed === 0 && privilege === 0) {
    const p = document.createElement("p");
    p.textContent = "No count-based alerts detected.";
    alerts.appendChild(p);
  }
}

// Pagination controls
document.getElementById("prevPage").addEventListener("click", () => {
  if (currentPage > 1) {
    currentPage--;
    renderEvents();
  }
});

document.getElementById("nextPage").addEventListener("click", () => {
  const totalPages = Math.ceil(
    getFilteredEvents().length / PAGE_SIZE
  );

  if (currentPage < totalPages) {
    currentPage++;
    renderEvents();
  }
});

searchInput.addEventListener("input", () => {
  currentPage = 1;
  renderEvents();
});

// Mobile navigation
const mobileMenuBtn = document.getElementById("mobileMenuBtn");
const sidebar = document.querySelector(".sidebar");

mobileMenuBtn.addEventListener("click", () => {
  sidebar.classList.toggle("open");
});

document.querySelectorAll(".sidebar nav a").forEach(link => {
  link.addEventListener("click", () => {
    document.querySelectorAll(".sidebar nav a").forEach(item => item.classList.remove("active"));
    link.classList.add("active");
    sidebar.classList.remove("open");
  });
});

document.querySelectorAll(".stat-card, .content .panel, .events-panel, .details-panel, .output-panel").forEach((element, index) => {
  element.style.animationDelay = `${index * 35}ms`;
  element.classList.add("reveal");
});

const originalRenderEvents = renderEvents;
renderEvents = function () {
  originalRenderEvents();
  tableBody.querySelectorAll("tr").forEach((row, index) => {
    row.classList.add("table-row-enter");
    row.style.animationDelay = `${Math.min(index * 18, 180)}ms`;
  });
};

// Analyze logs
runBtn.addEventListener("click", async () => {
  runBtn.disabled = true;
  runBtn.innerHTML = '<span class="button-icon">↻</span><span>Analyzing...</span>';

  try {
    const result = await window.securityAPI.runAnalysis();

    document.getElementById("rawOutput").textContent =
      result.output || result.error || "No output received.";

    if (!result.ok) {
      alert(result.error || "Backend execution failed.");
      return;
    }

    updateSummary(result.output);

    allEvents = extractEvents(result.output);
    currentPage = 1;
    selectedEvent = null;

    document.getElementById("xmlDetails").textContent =
      "Select an event to view complete XML.";

    document.getElementById("selectedEventLabel").textContent =
      "Select an event from the table.";

    renderEvents();

  } catch (error) {
    alert("Application error: " + error.message);
  } finally {
    runBtn.disabled = false;
    runBtn.innerHTML = '<span class="button-icon">↻</span><span>Analyze Logs</span>';
  }
});

// Advanced motion orchestration
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

requestAnimationFrame(() => {
  document.body.classList.add("app-ready");
});

const runProgress = document.createElement("div");
runProgress.className = "run-progress";
runProgress.setAttribute("aria-hidden", "true");
document.body.appendChild(runProgress);

const toastStack = document.createElement("div");
toastStack.className = "toast-stack";
document.body.appendChild(toastStack);

function showToast(message, type = "success") {
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  toastStack.appendChild(toast);

  window.setTimeout(() => {
    toast.classList.add("out");
    window.setTimeout(() => toast.remove(), 360);
  }, 2800);
}

if (!reduceMotion.matches) {
  window.addEventListener("pointermove", event => {
    document.body.style.setProperty("--spot-x", `${event.clientX}px`);
    document.body.style.setProperty("--spot-y", `${event.clientY}px`);

    const one = document.querySelector(".ambient-one");
    const two = document.querySelector(".ambient-two");
    const x = (event.clientX / window.innerWidth - 0.5) * 12;
    const y = (event.clientY / window.innerHeight - 0.5) * 12;
    if (one) one.style.marginLeft = `${x * .18}px`;
    if (two) two.style.marginLeft = `${-x * .12}px`;
  }, { passive: true });

  document.querySelectorAll(".stat-card, .panel").forEach(card => {
    card.addEventListener("pointermove", event => {
      const rect = card.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width;
      const py = (event.clientY - rect.top) / rect.height;
      card.style.setProperty("--card-x", `${px * 100}%`);
      card.style.setProperty("--card-y", `${py * 100}%`);

      if (card.classList.contains("stat-card") && window.innerWidth > 800) {
        const rotateX = (py - .5) * -5;
        const rotateY = (px - .5) * 7;
        card.style.transform = `perspective(700px) translateY(-4px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
      }
    });

    card.addEventListener("pointerleave", () => {
      card.style.removeProperty("--card-x");
      card.style.removeProperty("--card-y");
      card.style.transform = "";
    });
  });

  runBtn.addEventListener("pointermove", event => {
    const rect = runBtn.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    runBtn.style.setProperty("--button-x", `${x}px`);
    runBtn.style.setProperty("--button-y", `${y}px`);
    runBtn.style.transform = `translate(${(x / rect.width - .5) * 3}px, ${(y / rect.height - .5) * 3}px)`;
  });

  runBtn.addEventListener("pointerleave", () => {
    runBtn.style.transform = "";
  });
}

function showLoadingSkeleton() {
  document.body.classList.add("is-analyzing");
  runBtn.classList.add("loading");
  document.querySelector(".table-wrapper").classList.add("table-refreshing");

  const skeletonRowCount = 6;
  tableBody.replaceChildren();
  for (let i = 0; i < skeletonRowCount; i++) {
    const row = document.createElement("tr");
    row.className = "table-skeleton";
    for (let column = 0; column < 6; column++) {
      const cell = document.createElement("td");
      const skeleton = document.createElement("span");
      skeleton.className = "skeleton-cell";
      skeleton.style.width = `${55 + ((i + column) % 4) * 10}%`;
      cell.appendChild(skeleton);
      row.appendChild(cell);
    }
    tableBody.appendChild(row);
  }
}

runBtn.addEventListener("click", showLoadingSkeleton, true);

let wasAnalyzing = false;
const runStateObserver = new MutationObserver(() => {
  if (runBtn.disabled) {
    wasAnalyzing = true;
  } else if (wasAnalyzing) {
    wasAnalyzing = false;
    document.body.classList.remove("is-analyzing");
    runBtn.classList.remove("loading");
    document.querySelector(".table-wrapper").classList.remove("table-refreshing");

    if (document.getElementById("rawOutput").textContent !== "No output received." && allEvents.length) {
      showToast("Analysis completed — events are ready", "success");
    } else if (document.getElementById("rawOutput").textContent !== "Click Analyze Logs to start analysis.") {
      showToast("Analysis returned no event results", "error");
    }
  }
});
runStateObserver.observe(runBtn, { attributes: true, attributeFilter: ["disabled"] });

const originalUpdateSummaryForMotion = updateSummary;
updateSummary = function(output) {
  originalUpdateSummaryForMotion(output);

  const values = [
    ["successValue", "successLogins", "#66aef0"],
    ["failedValue", "failedLogins", "#dcb85d"],
    ["privilegeValue", "privilegeEvents", "#d98991"],
    ["processEvents", null, "#9a91d5"]
  ];

  const total = getCount(output, /Total recognized events\s*:\s*([\d,]+)/i) || 0;
  values.forEach(([rowId, statId, color]) => {
    const row = document.getElementById(rowId)?.closest(".event-row");
    if (!row) return;
    let value = statId ? getCount(output, statId === "successLogins"
      ? /Successful logins\s*:\s*([\d,]+)/i
      : statId === "failedLogins"
        ? /Failed logins\s*:\s*([\d,]+)/i
        : /Privilege events\s*:\s*([\d,]+)/i) : getCount(output, /Process creation events\s*:\s*([\d,]+)/i);
    value = value || 0;
    row.style.setProperty("--progress", `${total ? Math.max(3, Math.min(72, (value / total) * 100)) : 0}%`);
    row.style.setProperty("--progress-color", color);
  });

  document.querySelectorAll("pre").forEach(pre => {
    pre.classList.remove("code-updating");
    void pre.offsetWidth;
    pre.classList.add("code-updating");
  });
};

const originalRenderEventsForMotion = renderEvents;
renderEvents = function() {
  originalRenderEventsForMotion();
  const rows = tableBody.querySelectorAll("tr:not(.table-skeleton)");
  rows.forEach((row, index) => {
    row.style.animation = "none";
    void row.offsetWidth;
    row.style.animation = `rowReveal 520ms cubic-bezier(.16,1,.3,1) ${Math.min(index * 22, 220)}ms both`;
  });
};

document.querySelectorAll(".pagination button").forEach(button => {
  button.addEventListener("pointerdown", event => {
    const rect = button.getBoundingClientRect();
    button.style.setProperty("--ripple-x", `${event.clientX - rect.left - 9}px`);
    button.style.setProperty("--ripple-y", `${event.clientY - rect.top - 9}px`);
    button.classList.remove("press");
    void button.offsetWidth;
    button.classList.add("press");
  });
});

if ("IntersectionObserver" in window) {
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("scroll-visible");
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: .12, rootMargin: "0px 0px -5% 0px" });

  document.querySelectorAll(".content .panel, .events-panel, .details-panel, .output-panel").forEach(section => {
    revealObserver.observe(section);
  });
}

const navLinks = [...document.querySelectorAll(".sidebar nav a")];
navLinks.forEach(link => {
  link.addEventListener("click", () => {
    navLinks.forEach(item => item.classList.remove("active"));
    link.classList.add("active");
  });
});

if ("IntersectionObserver" in window) {
  const sectionObserver = new IntersectionObserver(entries => {
    const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (!visible) return;

    const targetId = visible.target.id;
    navLinks.forEach(link => {
      link.classList.toggle("active", link.getAttribute("href") === `#${targetId}`);
    });
  }, { threshold: [.25, .45, .65], rootMargin: "-15% 0px -55% 0px" });

  [document.getElementById("events"), document.getElementById("details")].forEach(section => {
    if (section) sectionObserver.observe(section);
  });
}
