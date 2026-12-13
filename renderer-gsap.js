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

function getTagValue(parent, tagName) {
  if (!parent) return "";
  const elements = parent.getElementsByTagName(tagName);
  return elements.length ? (elements[0].textContent || "").trim() : "";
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
  return values.find(value => value && value.trim() && value.trim() !== "-") || "N/A";
}

function parseEvent(xml) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) return null;

  const system = doc.getElementsByTagName("System")[0];
  const eventId = getTagValue(system, "EventID");
  const recordId = getTagValue(system, "EventRecordID");
  const computer = getTagValue(system, "Computer");
  const timeElement = doc.getElementsByTagName("TimeCreated")[0];
  const timestamp = timeElement ? timeElement.getAttribute("SystemTime") || "" : "";

  return {
    eventId: eventId || "N/A",
    recordId: recordId || "N/A",
    computer: computer || "N/A",
    timestamp,
    username: firstAvailable([getNamedData(doc, ["TargetUserName", "SubjectUserName", "AccountName", "UserName"])]),
    logonType: firstAvailable([getNamedData(doc, ["LogonType"])]),
    sourceIP: firstAvailable([getNamedData(doc, ["IpAddress", "ClientAddress", "SourceAddress"])]),
    processName: firstAvailable([getNamedData(doc, ["NewProcessName", "ProcessName", "Application"])]),
    xml
  };
}

function extractEvents(output) {
  const regex = /=== EVENT_XML_START ===\s*([\s\S]*?)\s*=== EVENT_XML_END ===/g;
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
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function getFilteredEvents() {
  const query = searchInput.value.trim().toLowerCase();
  if (!query) return allEvents;
  return allEvents.filter(event => [event.eventId, event.recordId, event.username, event.computer, event.logonType, event.sourceIP, event.processName, event.timestamp].some(value => String(value || "").toLowerCase().includes(query)));
}

function renderEvents() {
  const filtered = getFilteredEvents();
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  currentPage = Math.min(currentPage, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const pageEvents = filtered.slice(start, start + PAGE_SIZE);

  tableBody.replaceChildren();
  document.getElementById("eventCount").textContent = `${filtered.length.toLocaleString()} events found`;

  pageEvents.forEach(event => {
    const row = document.createElement("tr");
    [event.eventId, formatDate(event.timestamp), event.username, event.computer, event.logonType, event.sourceIP].forEach(value => {
      const cell = document.createElement("td");
      cell.textContent = value;
      row.appendChild(cell);
    });
    if (selectedEvent === event) row.classList.add("selected");
    row.addEventListener("click", () => {
      selectedEvent = event;
      renderEvents();
      showEventDetails(event);
      animateDetails();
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

  document.getElementById("pageInfo").textContent = `Page ${currentPage} of ${totalPages}`;
  document.getElementById("prevPage").disabled = currentPage <= 1;
  document.getElementById("nextPage").disabled = currentPage >= totalPages;

  if (window.gsap) {
    window.gsap.killTweensOf(tableBody);
    window.gsap.fromTo(tableBody.querySelectorAll("tr:not(.table-skeleton)"),
      { opacity: 0, y: 7 },
      { opacity: 1, y: 0, duration: .38, stagger: .018, ease: "power3.out", overwrite: "auto" });
  }
}

function showText(id, value) {
  document.getElementById(id).textContent = value || "N/A";
}

function showEventDetails(event) {
  document.getElementById("selectedEventLabel").textContent = `Event ID ${event.eventId} | Record ${event.recordId}`;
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

function show(id, value) {
  const element = document.getElementById(id);
  if (value === null || value === undefined) {
    element.textContent = "N/A";
    return;
  }
  if (!window.gsap || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    element.textContent = Number(value).toLocaleString();
    return;
  }
  const state = { value: Number(element.dataset.animatedValue || 0) };
  window.gsap.killTweensOf(state);
  window.gsap.to(state, {
    value: Number(value),
    duration: .72,
    ease: "power2.out",
    onUpdate: () => {
      element.textContent = Math.round(state.value).toLocaleString();
    },
    onComplete: () => {
      element.dataset.animatedValue = String(value);
      element.textContent = Number(value).toLocaleString();
    }
  });
}

function updateSummary(output) {
  const total = getCount(output, /Total recognized events\s*:\s*([\d,]+)/i);
  const success = getCount(output, /Successful logins\s*:\s*([\d,]+)/i);
  const failed = getCount(output, /Failed logins\s*:\s*([\d,]+)/i);
  const privilege = getCount(output, /Privilege events\s*:\s*([\d,]+)/i);
  const process = getCount(output, /Process creation events\s*:\s*([\d,]+)/i);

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
  if (failed > 0) addAlert("Failed Login Events", `${failed} failed login events detected.`);
  if (privilege > 0) addAlert("Special Privilege Events", `${privilege} special privilege events found. Review these events.`);
  if (failed === 0 && privilege === 0) {
    const p = document.createElement("p");
    p.textContent = "No count-based alerts detected.";
    alerts.appendChild(p);
  }
}

document.getElementById("prevPage").addEventListener("click", () => {
  if (currentPage > 1) { currentPage--; renderEvents(); }
});

document.getElementById("nextPage").addEventListener("click", () => {
  const totalPages = Math.ceil(getFilteredEvents().length / PAGE_SIZE);
  if (currentPage < totalPages) { currentPage++; renderEvents(); }
});

searchInput.addEventListener("input", () => {
  currentPage = 1;
  renderEvents();
});

const mobileMenuBtn = document.getElementById("mobileMenuBtn");
const sidebar = document.querySelector(".sidebar");
mobileMenuBtn.addEventListener("click", () => {
  if (!window.gsap) { sidebar.classList.toggle("open"); return; }
  const open = sidebar.classList.toggle("open");
  window.gsap.to(sidebar, { x: open ? 0 : "-100%", duration: .42, ease: "power3.out", overwrite: true });
});

document.querySelectorAll(".sidebar nav a").forEach(link => {
  link.addEventListener("click", () => {
    document.querySelectorAll(".sidebar nav a").forEach(item => item.classList.remove("active"));
    link.classList.add("active");
    sidebar.classList.remove("open");
    if (window.gsap && window.innerWidth <= 800) window.gsap.to(sidebar, { x: "-100%", duration: .38, ease: "power3.out", overwrite: true });
  });
});

function showLoadingSkeleton() {
  tableBody.replaceChildren();
  for (let i = 0; i < 6; i++) {
    const row = document.createElement("tr");
    for (let column = 0; column < 6; column++) {
      const cell = document.createElement("td");
      const bar = document.createElement("span");
      bar.style.display = "block";
      bar.style.width = `${55 + ((i + column) % 4) * 10}%`;
      bar.style.height = "8px";
      bar.style.borderRadius = "999px";
      bar.style.background = "linear-gradient(90deg,rgba(192,132,252,.08),rgba(232,121,249,.16),rgba(192,132,252,.08))";
      cell.appendChild(bar);
      row.appendChild(cell);
    }
    tableBody.appendChild(row);
  }
}

const toastStack = document.createElement("div");
toastStack.className = "toast-stack";
document.body.appendChild(toastStack);

function showToast(message, type) {
  const toast = document.createElement("div");
  toast.className = `toast ${type || "success"}`;
  toast.textContent = message;
  toastStack.appendChild(toast);
  if (window.gsap) {
    window.gsap.fromTo(toast, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: .42, ease: "power3.out" });
  }
  window.setTimeout(() => {
    if (window.gsap) {
      window.gsap.to(toast, { y: 8, opacity: 0, duration: .28, ease: "power2.in", onComplete: () => toast.remove() });
    } else toast.remove();
  }, 2800);
}

runBtn.addEventListener("click", async () => {
  runBtn.disabled = true;
  runBtn.innerHTML = '<span class="button-icon">↻</span><span>Analyzing...</span>';
  showLoadingSkeleton();

  if (window.gsap) {
    window.gsap.to(".run-progress", { x: "100%", opacity: 1, duration: .8, repeat: -1, ease: "none" });
  }

  try {
    const result = await window.securityAPI.runAnalysis();
    document.getElementById("rawOutput").textContent = result.output || result.error || "No output received.";

    if (!result.ok) {
      showToast(result.error || "Backend execution failed.", "error");
      return;
    }

    updateSummary(result.output);
    allEvents = extractEvents(result.output);
    currentPage = 1;
    selectedEvent = null;
    document.getElementById("xmlDetails").textContent = "Select an event to view complete XML.";
    document.getElementById("selectedEventLabel").textContent = "Select an event from the table.";
    renderEvents();
    showToast(allEvents.length ? "Analysis completed — events are ready" : "Analysis completed", "success");
  } catch (error) {
    showToast("Application error: " + error.message, "error");
  } finally {
    runBtn.disabled = false;
    runBtn.innerHTML = '<span class="button-icon">↻</span><span>Analyze Logs</span>';
    if (window.gsap) {
      window.gsap.killTweensOf(".run-progress");
      window.gsap.set(".run-progress", { x: "-100%", opacity: 0 });
    }
  }
});

// GSAP motion system
gsap.registerPlugin(ScrollTrigger);

const motionContext = gsap.context(() => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) {
    gsap.set(".sidebar, header, .stat-card, .content .panel, .events-panel, .details-panel, .output-panel", { clearProps: "all", opacity: 1 });
    return;
  }

  const entrance = gsap.timeline({ defaults: { ease: "power3.out" } });
  entrance
    .from(".ambient-one", { opacity: 0, scale: .92, duration: 1.2 })
    .from(".ambient-two", { opacity: 0, scale: .92, duration: 1.1 }, "-=.9")
    .from(".sidebar", { x: -28, opacity: 0, duration: .72 }, "-=.75")
    .from(".sidebar nav a", { x: -10, opacity: 0, duration: .42, stagger: .055 }, "-=.38")
    .from(".title-block .eyebrow", { y: 8, opacity: 0, clipPath: "inset(0 0 100% 0)", duration: .45 }, "-=.35")
    .from(".title-block h1", { y: 16, opacity: 0, clipPath: "inset(0 100% 0 0)", duration: .68 }, "-=.28")
    .from(".title-block .subtitle", { y: 8, opacity: 0, duration: .45 }, "-=.42")
    .from("#runBtn", { y: 8, opacity: 0, scale: .96, duration: .52 }, "-=.38")
    .from(".stat-card", { y: 18, opacity: 0, scale: .985, duration: .62, stagger: .07 }, "-=.30")
    .from(".content .panel", { y: 14, opacity: 0, duration: .58, stagger: .08 }, "-=.32")
    .from(".events-panel", { y: 16, opacity: 0, duration: .64 }, "-=.24");

  gsap.from(".card-accent", { scaleX: .15, transformOrigin: "left", duration: 1.1, stagger: .08, ease: "power3.out", delay: .7 });

  gsap.to(".scroll-progress span", {
    scaleX: 1,
    ease: "none",
    scrollTrigger: { trigger: document.documentElement, start: "top top", end: "bottom bottom", scrub: true }
  });

  gsap.utils.toArray(".details-panel, .output-panel").forEach(section => {
    gsap.from(section, {
      y: 14,
      opacity: 0,
      duration: .58,
      ease: "power3.out",
      scrollTrigger: { trigger: section, start: "top 92%", once: true }
    });
  });

  const mm = gsap.matchMedia();
  mm.add("(hover: hover) and (min-width: 801px)", () => {
    const cards = gsap.utils.toArray(".stat-card");
    cards.forEach(card => {
      const rotateX = gsap.quickTo(card, "rotationX", { duration: .32, ease: "power2.out" });
      const rotateY = gsap.quickTo(card, "rotationY", { duration: .32, ease: "power2.out" });
      const y = gsap.quickTo(card, "y", { duration: .32, ease: "power2.out" });
      card.addEventListener("pointermove", event => {
        const rect = card.getBoundingClientRect();
        const px = (event.clientX - rect.left) / rect.width;
        const py = (event.clientY - rect.top) / rect.height;
        card.style.setProperty("--spot-x", `${px * 100}%`);
        card.style.setProperty("--spot-y", `${py * 100}%`);
        y(-4);
        rotateX((py - .5) * -5);
        rotateY((px - .5) * 7);
      });
      card.addEventListener("pointerleave", () => {
        y(0); rotateX(0); rotateY(0);
      });
    });

    const runX = gsap.quickTo(runBtn, "x", { duration: .28, ease: "power2.out" });
    const runY = gsap.quickTo(runBtn, "y", { duration: .28, ease: "power2.out" });
    runBtn.addEventListener("pointermove", event => {
      const rect = runBtn.getBoundingClientRect();
      runX((event.clientX - rect.left - rect.width / 2) * .055);
      runY((event.clientY - rect.top - rect.height / 2) * .055);
    });
    runBtn.addEventListener("pointerleave", () => { runX(0); runY(0); });
  });

  runBtn.addEventListener("pointerdown", () => gsap.to(runBtn, { scale: .97, duration: .12, ease: "power2.out" }));
  runBtn.addEventListener("pointerup", () => gsap.to(runBtn, { scale: 1, duration: .28, ease: "back.out(2)" }));

  document.querySelectorAll(".pagination button").forEach(button => {
    button.addEventListener("pointerdown", () => gsap.to(button, { scale: .94, duration: .12, ease: "power2.out" }));
    button.addEventListener("pointerup", () => gsap.to(button, { scale: 1, duration: .28, ease: "back.out(2)" }));
  });

  document.querySelectorAll(".sidebar nav a").forEach(link => {
    link.addEventListener("pointerenter", () => gsap.to(link, { x: 3, duration: .22, ease: "power2.out", overwrite: true }));
    link.addEventListener("pointerleave", () => gsap.to(link, { x: 0, duration: .22, ease: "power2.out", overwrite: true }));
  });
});

function animateDetails() {
  if (!window.gsap || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  gsap.fromTo(".detail-box", { y: 5, opacity: .4 }, { y: 0, opacity: 1, duration: .36, stagger: .035, ease: "power3.out", overwrite: "auto" });
  gsap.fromTo("#xmlDetails", { opacity: .35, y: 4 }, { opacity: 1, y: 0, duration: .42, ease: "power3.out", overwrite: true });
}

window.addEventListener("beforeunload", () => {
  motionContext.revert();
  ScrollTrigger.getAll().forEach(trigger => trigger.kill());
});
