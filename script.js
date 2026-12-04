// ===== JAVASCRIPT (Units IV, V, VI) =====
const $ = s => document.querySelector(s);          // arrow function + DOM selection
const ADMIN = { name: "Administrator", email: "admin@portal.edu", password: "Admin@123", role: "admin" };

// Course -> Faculty mapping (array of objects). Loaded with Fetch API if courses.json exists
let courses = [
  { id: "CSE326", name: "Internet Programming", faculty: "Dr. A. Sharma" },
  { id: "CSE101", name: "Programming in C", faculty: "Prof. R. Verma" },
  { id: "MTH174", name: "Engineering Mathematics", faculty: "Dr. S. Kaur" },
  { id: "PHY110", name: "Engineering Physics", faculty: "Dr. M. Gill" },
  { id: "ECE249", name: "Basic Electronics", faculty: "Prof. N. Singh" }
];

// Storage helper with error handling (try/catch)
const store = {
  get(key, fallback) { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; } },
  set(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { console.error(e); } }
};
const session = {
  get() { try { return JSON.parse(sessionStorage.getItem("user")); } catch (e) { return null; } },
  set(u) { try { u ? sessionStorage.setItem("user", JSON.stringify(u)) : sessionStorage.removeItem("user"); } catch (e) {} }
};

// Closure: toast keeps its own timer variable
const toast = (() => {
  let timer;
  return (msg, bad = false) => {
    const t = $("#toast"); t.textContent = msg; t.className = "toast show" + (bad ? " bad" : "");
    clearTimeout(timer); timer = setTimeout(() => t.classList.remove("show"), 2800);
  };
})();

// Regular expressions for validation
const RX = {
  name: /^[A-Za-z][A-Za-z .]{2,39}$/,
  reg: /^\d{8}$/,
  email: /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/,
  pass: /^(?=.*[A-Z])(?=.*\d).{8,}$/,
  unsafe: /[<>]/
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const setErr = (id, msg) => { $("#" + id).textContent = msg; return !msg; };

// Seed demo data once (so the dashboard is not empty)
function seed() {
  if (store.get("users", null)) return;
  store.set("users", [ADMIN]);
  const demo = [];
  const comments = ["Very clear explanations.", "Needs more practical examples.", "Great pace and helpful notes.", "Please share slides earlier."];
  courses.forEach((c, i) => {
    for (let k = 0; k < 4; k++) demo.push({ id: Date.now() + i * 10 + k, courseId: c.id, faculty: c.faculty,
      overall: 3 + ((i + k) % 3), clarity: 6 + ((i * k) % 5), pace: 2, recommend: k % 4 ? "Yes" : "No",
      comment: comments[(i + k) % 4], by: null, date: new Date().toISOString() });
  });
  store.set("feedback", demo);
  store.set("submitted", []);
}

// Fetch API + JSON processing (works when courses.json sits beside this file, e.g. on GitHub Pages)
async function loadCourses() {
  try {
    const res = await fetch("courses.json");
    if (res.ok) courses = await res.json();
  } catch (err) { console.log("courses.json not found, using built-in data"); }
  fillCourses();
}
function fillCourses() {
  const opts = courses.map(c => `<option value="${c.id}">${esc(c.id)} - ${esc(c.name)}</option>`).join("");
  $("#course").innerHTML = '<option value="">-- Select a course --</option>' + opts;
  $("#filter").innerHTML = '<option value="all">All courses</option>' + opts;
}

// ---------- Views & navigation ----------
function showView(name) {
  // Access guard: each view is only available to the right kind of user
  const u = session.get();
  if (!u) name = "auth";
  else if (name === "admin" && u.role !== "admin") name = "feedback";
  else if (name === "feedback" && u.role !== "student") name = "admin";
  else if (name === "auth") name = u.role === "admin" ? "admin" : "feedback";

  ["auth", "feedback", "admin"].forEach(v => { $("#" + v).hidden = v !== name; });
  if (name === "feedback") renderMine();
  if (name === "admin") renderDashboard();
}
function refreshNav() {
  const u = session.get();
  $("#navAuth").hidden = !!u;
  $("#navOut").hidden = !u;
  $("#navFeedback").hidden = !(u && u.role === "student");
  $("#navAdmin").hidden = !(u && u.role === "admin");
  if (u) $("#welcome").textContent = `Logged in as ${u.name}. Each course can be reviewed only once.`;
}
function route() {
  const u = session.get();
  refreshNav();
  showView(!u ? "auth" : u.role === "admin" ? "admin" : "feedback");
}
document.querySelectorAll("nav [data-view]").forEach(b => b.addEventListener("click", () => showView(b.dataset.view)));
$("#navOut").addEventListener("click", () => { session.set(null); toast("Logged out"); route(); });

// ---------- Auth ----------
$("#tabLogin").addEventListener("click", () => { $("#loginForm").hidden = false; $("#regForm").hidden = true; });
$("#tabReg").addEventListener("click", () => { $("#loginForm").hidden = true; $("#regForm").hidden = false; });

$("#regForm").addEventListener("submit", e => {
  e.preventDefault();
  const name = $("#rName").value.trim(), reg = $("#rReg").value.trim(), email = $("#rEmail").value.trim().toLowerCase(), pass = $("#rPass").value;
  const ok = [
    setErr("rNameE", RX.name.test(name) ? "" : "Enter 3-40 letters only."),
    setErr("rRegE", RX.reg.test(reg) ? "" : "Registration number must be 8 digits."),
    setErr("rEmailE", RX.email.test(email) ? "" : "Enter a valid email."),
    setErr("rPassE", RX.pass.test(pass) ? "" : "Min 8 chars with 1 capital letter and 1 digit.")
  ].every(Boolean);
  if (!ok) return;
  const users = store.get("users", []);
  // Show the duplicate message under the exact field that clashed
  const dupEmail = users.some(u => u.email === email);
  const dupReg = users.some(u => u.reg === reg);
  if (dupEmail || dupReg) {
    setErr("rEmailE", dupEmail ? "This email is already registered." : "");
    setErr("rRegE", dupReg ? "This registration number is already registered." : "");
    return;
  }
  users.push({ name, reg, email, password: pass, role: "student" });
  store.set("users", users);
  toast("Account created. Please log in.");
  e.target.reset(); $("#tabLogin").click();
});

$("#loginForm").addEventListener("submit", e => {
  e.preventDefault();
  const email = $("#lEmail").value.trim().toLowerCase(), pass = $("#lPass").value;
  const okE = setErr("lEmailE", RX.email.test(email) ? "" : "Enter a valid email.");
  const okP = setErr("lPassE", pass ? "" : "Enter your password.");
  if (!okE || !okP) return;
  const user = store.get("users", []).find(u => u.email === email && u.password === pass);
  if (!user) return toast("Invalid email or password", true);
  session.set(user); e.target.reset(); toast("Welcome, " + user.name); route();
});

// ---------- Feedback form ----------
let rating = 0;
const starBox = $("#stars");
for (let i = 1; i <= 5; i++) {
  const b = document.createElement("button");
  b.type = "button"; b.className = "star"; b.textContent = "★"; b.setAttribute("aria-label", i + " star" + (i > 1 ? "s" : ""));
  b.addEventListener("click", () => { rating = i; paintStars(); setErr("starE", ""); });
  starBox.appendChild(b);
}
const paintStars = () => starBox.querySelectorAll(".star").forEach((s, i) => s.classList.toggle("on", i < rating));

$("#course").addEventListener("change", e => {
  const c = courses.find(x => x.id === e.target.value);
  $("#faculty").value = c ? c.faculty : "";
});
$("#clarity").addEventListener("input", e => { $("#clarityOut").textContent = e.target.value; });
$("#comment").addEventListener("input", e => { $("#count").textContent = e.target.value.length; });
document.addEventListener("keydown", e => {            // keyboard event: Esc clears the form
  if (e.key === "Escape" && !$("#feedback").hidden) { $("#fbForm").reset(); rating = 0; paintStars(); }
});

$("#fbForm").addEventListener("submit", e => {
  e.preventDefault();
  const user = session.get();
  const courseId = $("#course").value, comment = $("#comment").value.trim(), anon = $("#anon").checked;
  const ok = [
    setErr("courseE", courseId ? "" : "Please select a course."),
    setErr("starE", rating ? "" : "Please give a star rating."),
    setErr("commentE", RX.unsafe.test(comment) ? "Characters < and > are not allowed." : "")
  ].every(Boolean);
  if (!ok) return;
  const submitted = store.get("submitted", []);
  const key = user.email + "|" + courseId;            // duplicate check works even for anonymous posts
  if (submitted.includes(key)) return setErr("courseE", "You have already reviewed this course.");
  const course = courses.find(c => c.id === courseId);
  const fb = store.get("feedback", []);
  fb.push({ id: Date.now(), courseId, faculty: course.faculty, overall: rating, clarity: +$("#clarity").value,
    pace: +$("#pace").value, recommend: document.querySelector('input[name="rec"]:checked').value,
    comment, by: anon ? null : user.name, date: new Date().toISOString() });
  submitted.push(key);
  store.set("feedback", fb); store.set("submitted", submitted);
  e.target.reset(); rating = 0; paintStars(); $("#count").textContent = 0; $("#faculty").value = "";
  toast("Thank you! Feedback submitted."); renderMine();
});

function renderMine() {
  const u = session.get(); if (!u) return;
  const mine = store.get("submitted", []).filter(k => k.startsWith(u.email + "|")).map(k => k.split("|")[1]);
  $("#mine").innerHTML = mine.length ? mine.map(id => { const c = courses.find(x => x.id === id); return `<li>${esc(id)} - ${esc(c ? c.name : "")}</li>`; }).join("") : "<li class='muted'>No feedback submitted yet.</li>";
}

// ---------- Admin dashboard (higher-order functions: filter, map, reduce) ----------
const avg = (arr, key) => arr.length ? (arr.reduce((s, x) => s + x[key], 0) / arr.length) : 0;
function renderDashboard() {
  const all = store.get("feedback", []);
  const sel = $("#filter").value;
  const data = sel === "all" ? all : all.filter(f => f.courseId === sel);
  const rec = data.filter(f => f.recommend === "Yes").length;
  $("#stats").innerHTML = [
    ["Total responses", data.length],
    ["Average rating", avg(data, "overall").toFixed(2) + " / 5"],
    ["Avg clarity", avg(data, "clarity").toFixed(1) + " / 10"],
    ["Recommend", data.length ? Math.round(rec / data.length * 100) + "%" : "0%"]
  ].map(([k, v]) => `<div class="stat"><strong>${v}</strong>${k}</div>`).join("");

  const list = sel === "all" ? courses : courses.filter(c => c.id === sel);
  $("#rows").innerHTML = list.map(c => {
    const f = all.filter(x => x.courseId === c.id), a = avg(f, "overall");
    return `<tr><td>${esc(c.id)} - ${esc(c.name)}</td><td>${esc(c.faculty)}</td><td>${f.length}</td><td>${a.toFixed(2)}</td><td>${avg(f, "clarity").toFixed(1)}</td><td><div class="bar"><span style="width:${a / 5 * 100}%"></span></div></td></tr>`;
  }).join("");

  const recent = [...data].sort((a, b) => new Date(b.date) - new Date(a.date)).filter(f => f.comment).slice(0, 6);
  $("#comments").innerHTML = recent.length ? recent.map(f =>
    `<article><b>${esc(f.courseId)}</b> &middot; ${"★".repeat(f.overall)}<br>${esc(f.comment)}<br><small class="muted">${esc(f.by || "Anonymous")} &middot; ${new Date(f.date).toLocaleDateString()}</small></article>`).join("") : "<p class='muted'>No comments yet.</p>";
}
$("#filter").addEventListener("change", renderDashboard);
$("#reset").addEventListener("click", () => {
  if (confirm("Delete all feedback and student accounts?")) {
    // Remove only this portal's keys instead of clearing all of localStorage
    try { ["users", "feedback", "submitted"].forEach(k => localStorage.removeItem(k)); } catch (e) {}
    seed(); toast("Data reset"); renderDashboard();
  }
});

// ---------- Start ----------
seed(); fillCourses(); loadCourses(); route();