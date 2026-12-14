(function () {
  function ensureTables() {
    if (!document.getElementById("emrReqStyle")) {
      var style = document.createElement("style");
      style.id = "emrReqStyle";
      style.textContent = ".req-wrap{margin:0 0 14px}.req-wrap table{min-width:0;width:min(720px,100%)}.req-wrap h3{margin:0 0 4px}#personReq[hidden]{display:none}.req-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px}";
      document.head.appendChild(style);
    }
    if (!document.getElementById("levelReqWrap")) {
      var stats = document.getElementById("stats");
      if (stats && stats.parentNode) {
        var section = document.createElement("section");
        section.className = "req-wrap";
        section.id = "levelReqWrap";
        section.innerHTML = "<h3>Kentucky recertification requirements by level</h3><p class='muted' id='emrReqNote'></p><div class='req-grid'><div><h3>EMR</h3><div class='wrap'><table><thead><tr><th class='left'>Category</th><th>Required hours</th></tr></thead><tbody id='emrReqBody'></tbody></table></div></div><div><h3>AEMT</h3><div class='wrap'><table><thead><tr><th class='left'>Category</th><th>Required hours</th></tr></thead><tbody id='aemtReqBody'></tbody></table></div></div><div><h3>Paramedic</h3><div class='wrap'><table><thead><tr><th class='left'>Category</th><th>Required hours</th></tr></thead><tbody id='paramedicReqBody'></tbody></table></div></div></div>";
        stats.parentNode.insertBefore(section, stats.nextSibling);
      }
    }
    if (!document.getElementById("personReq")) {
      var sum = document.getElementById("sumStatus");
      if (sum && sum.parentNode) {
        var person = document.createElement("section");
        person.className = "req-wrap";
        person.id = "personReq";
        person.hidden = true;
        person.innerHTML = "<h3 id='personReqTitle'>Kentucky recertification requirements</h3><p class='muted' id='personReqNote'></p><div class='wrap'><table><thead><tr><th class='left'>Category</th><th>Required hours</th></tr></thead><tbody id='emrReqBodyPerson'></tbody></table></div>";
        sum.parentNode.insertBefore(person, sum.nextSibling);
      }
    }
    if (!document.getElementById("newPeds")) {
      var hours = document.getElementById("newHours");
      if (hours && hours.parentNode) {
        var wrap = document.createElement("div");
        wrap.innerHTML = "<label><input id='newPeds' type='checkbox' /> Pediatric content</label>";
        hours.parentNode.parentNode.appendChild(wrap);
      }
    }
  }
  ensureTables();

  var CERT_LEVELS = ["EMR", "EMT", "AEMT", "Paramedic"];
  var EXCLUDE_NAMES = {
    "alexander, mike": true,
    "atkins, ronnie": true,
    "ballance, john": true,
    "chambers, brian": true,
    "cornwell, michael": true,
    "fulton, bryan": true,
    "harlan, brian": true,
    "highbaugh, daniel": true,
    "pardue, shannon": true,
    "sanborn, bob": true,
    "webster, michael": true
  };
  function isExcluded(name) {
    return EXCLUDE_NAMES[String(name || "").trim().toLowerCase()] === true;
  }

  var CATS = [
    { key: "Airway", need: 4 },
    { key: "Cardiovascular", need: 5 },
    { key: "Trauma", need: 3 },
    { key: "Medical", need: 6 },
    { key: "Operations", need: 2 },
    { key: "PAHT", need: 1 },
    { key: "SVAT", need: 1 }
  ];
  var LEVEL_REQS = {
    EMR: [
      { key: "PAHT", label: "Pediatric abusive head trauma", need: 1 },
      { key: "SVAT", label: "Sexual violence awareness training", need: 1 },
      { key: "Airway", label: "Airway", need: 1.5 },
      { key: "Cardiovascular", label: "Cardiology", need: 2 },
      { key: "Trauma", label: "Trauma", need: 1 },
      { key: "Medical", label: "Medical", need: 2.5 },
      { key: "Operations", label: "Operations", need: 1 }
    ],
    AEMT: [
      { key: "PAHT", label: "Pediatric abusive head trauma", need: 1 },
      { key: "SVAT", label: "Sexual violence awareness training", need: 1 },
      { key: "Airway", label: "Airway", need: 5 },
      { key: "Cardiovascular", label: "Cardiology", need: 6 },
      { key: "Trauma", label: "Trauma", need: 4 },
      { key: "Medical", label: "Medical", need: 7 },
      { key: "Operations", label: "Operations", need: 3 }
    ],
    Paramedic: [
      { key: "PAHT", label: "Pediatric abusive head trauma", need: 1 },
      { key: "SVAT", label: "Sexual violence awareness training", need: 1 },
      { key: "Airway", label: "Airway", need: 6 },
      { key: "Cardiovascular", label: "Cardiology", need: 7 },
      { key: "Trauma", label: "Trauma", need: 5 },
      { key: "Medical", label: "Medical", need: 8 },
      { key: "Operations", label: "Operations", need: 4 }
    ]
  };
  var PEDS_NEED = { AEMT: 2.5, Paramedic: 3 };
  function reqList(level) { return LEVEL_REQS[level] || null; }
  function catsFor(person) {
    var reqs = reqList(certLevel(person));
    if (!reqs) return CATS.map(function (c) { return { key: c.key, need: c.need, label: c.key }; });
    return CATS.map(function (c) {
      var match = reqs.filter(function (row) { return row.key === c.key; })[0];
      return { key: c.key, need: match ? match.need : c.need, label: match ? match.label : c.key };
    });
  }
  function needFor(person, key) {
    var match = catsFor(person).filter(function (c) { return c.key === key; })[0];
    return match ? match.need : 0;
  }
  function isPediatric(record) {
    if (!record) return false;
    if (record.pediatric) return true;
    if (record.category === "PAHT") return true;
    return /pediatr|peds|\bchild\b|infant/i.test(String(record.standard || ""));
  }

  // Canonical key for deduplication.
  // Separate trainings completed on the same day (different course or topic) are kept and counted.
  // Exact course/standard swaps of the same training are still treated as one record.
  function canonKey(r) {
    var name = String(r.name || "").trim().toLowerCase();
    var date = String(r.date || "");
    var cat = String(r.category || "").trim().toLowerCase();
    var hrs = String(Math.round((Number(r.hours) || 0) * 100) / 100);
    var standard = String(r.standard || "").trim().toLowerCase();
    var sig = standard;
    return name + "|" + date + "|" + cat + "|" + hrs + "|" + sig;
  }
  function isDuplicate(rec, list) {
    var k = canonKey(rec);
    return (list || db.records).some(function (x) { return canonKey(x) === k; });
  }
  function pediatricHours(name, win) {
    var total = 0;
    db.records.forEach(function (r) {
      if (r.name !== name || !isPediatric(r)) return;
      if (win && (r.date < win.start || r.date > win.end)) return;
      total += Number(r.hours) || 0;
    });
    return Math.round(total * 100) / 100;
  }
  function reqRows(level) {
    var rows = reqList(level) || [];
    var total = rows.reduce(function (sum, row) { return sum + row.need; }, 0);
    var html = rows.map(function (row) {
      return "<tr><td class='left'>" + row.label + "</td><td>" + row.need + "</td></tr>";
    }).join("");
    if (PEDS_NEED[level]) html += "<tr><td class='left'>Pediatric content, within the total</td><td>" + PEDS_NEED[level] + "</td></tr>";
    return html + "<tr><td class='left'><b>Total</b></td><td><b>" + total + "</b></td></tr>";
  }
  function fillReqTable() {
    var emr = document.getElementById("emrReqBody");
    var aemt = document.getElementById("aemtReqBody");
    var medic = document.getElementById("paramedicReqBody");
    var personBody = document.getElementById("emrReqBodyPerson");
    if (emr) emr.innerHTML = reqRows("EMR");
    if (aemt) aemt.innerHTML = reqRows("AEMT");
    if (medic) medic.innerHTML = reqRows("Paramedic");
    if (personBody && selected) personBody.innerHTML = reqRows(certLevel(selected));
    var note = document.getElementById("emrReqNote");
    if (note) note.textContent = "EMR, AEMT, and Paramedic hours apply when that certification level is selected. EMT keeps the existing category hours. Roster cells show earned / required. AEMT needs 2.5 pediatric hours and Paramedic needs 3 pediatric hours inside the total. PAHT and classes marked pediatric, or marked pediatric, count.";
    var title = document.getElementById("personReqTitle");
    var personNote = document.getElementById("personReqNote");
    if (title && selected) title.textContent = "Kentucky " + certLevel(selected) + " recertification requirements";
    if (personNote && selected) { var peds = PEDS_NEED[certLevel(selected)]; personNote.textContent = peds ? ("Category hours plus " + peds + " hours of pediatric content within the total. Mark new classes as pediatric content when they qualify.") : ("These hours apply because this person is certified as an " + certLevel(selected) + "."); }
  }

  var KEY = "bgfd-ems-recert-excel-v1";
  var db = { people: [], records: [] };
  function iso(value) {
    if (!value) return "";
    if (value instanceof Date && !isNaN(value)) {
      var m = String(value.getMonth() + 1).padStart(2, "0");
      var d = String(value.getDate()).padStart(2, "0");
      return value.getFullYear() + "-" + m + "-" + d;
    }
    var text = String(value);
    return text.length >= 10 ? text.slice(0, 10) : text;
  }
  function fromWorkbook(buf) {
    var book = XLSX.read(buf, { type: "array", cellDates: true });
    var status = XLSX.utils.sheet_to_json(book.Sheets["Recert Status"], { header: 1, raw: true });
    var detail = XLSX.utils.sheet_to_json(book.Sheets["Training Detail"], { header: 1, raw: true });
    var people = [];
    status.slice(7).forEach(function (row) {
      if (!row || !row[0]) return;
      people.push({ name: String(row[0]), kemsisId: row[1] == null ? "" : String(row[1]).replace(/\.0$/, ""), expDate: iso(row[2]) });
    });
    var map = {
      "KBEMS | Airway | Airway/Respiration/Ventilation": "Airway",
      "KBEMS | Cardiovascular | Cardiovascular": "Cardiovascular",
      "KBEMS | Trauma | Trauma": "Trauma",
      "KBEMS | Medical | Medical": "Medical",
      "KBEMS | Operations | Operations": "Operations",
      "KBEMS | PAHT | PAHT": "PAHT",
      "KBEMS | SVAT | SVAT": "SVAT",
      "KBEMS | CPR/AED | CPR/AED": "Cardiovascular"
    };
    var records = [];
    var seen = {};
    detail.slice(4).forEach(function (row) {
      if (!row || !row[0] || !map[row[12]]) return;
      // Only record: attendee, date, category, topic name (standard), completed hours.
      // Completed hours = Training Completed Hours (column O / index 14). Fall back only if missing.
      var credit = row[14];
      if (credit === "" || credit == null) credit = row[11];
      if (credit === "" || credit == null) return;
      var name = String(row[0]).trim();
      var date = iso(row[6]);
      var category = map[row[12]];
      var hours = Math.round(Number(credit) * 100) / 100;
      if (!name || !date || !category || isNaN(hours)) return;
      // Topic Names column (K / index 10) is the specific topic/standard.
      // Course Names column (N / index 13) is the course title.
      var standard = row[10] ? String(row[10]).trim() : "";
      if (!standard) standard = category;
      // Deduplicate exact matches only; keep separate trainings on the same day.
      var rec = { name: name, date: date, category: category, standard: standard, hours: hours };
      var key = canonKey(rec);
      if (seen[key]) return;
      seen[key] = true;
      records.push(rec);
    });
    return { people: people, records: records };
  }
  function loadSaved() {
    var raw = localStorage.getItem(KEY);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (e) { return null; }
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(db)); }
  function certLevel(person) {
    return person && CERT_LEVELS.indexOf(person.certificationLevel) >= 0 ? person.certificationLevel : "EMT";
  }
  function certSelect(name, level) {
    return "<select class='cert' data-name=\"" + esc(name) + "\">" + CERT_LEVELS.map(function (opt) {
      return "<option" + (opt === level ? " selected" : "") + ">" + opt + "</option>";
    }).join("") + "</select>";
  }
  function setCertLevel(name, level) {
    var person = db.people.filter(function (p) { return p.name === name; })[0];
    if (!person || CERT_LEVELS.indexOf(level) === -1) return;
    person.certificationLevel = level;
    save();
    var editCert = document.getElementById("editCert");
    var sumCert = document.getElementById("sumCert");
    if (selected && selected.name === name) {
      if (editCert) editCert.value = level;
      if (sumCert) sumCert.value = level;
    }
  }
  function bindCertSelects(root) {
    Array.prototype.forEach.call((root || document).querySelectorAll("select.cert"), function (sel) {
      sel.onclick = function (ev) { ev.stopPropagation(); };
      sel.onchange = function (ev) {
        ev.stopPropagation();
        setCertLevel(sel.getAttribute("data-name"), sel.value);
      };
    });
  }
  function ensureCertLevels() {
    var changed = false;
    (db.people || []).forEach(function (person) {
      if (CERT_LEVELS.indexOf(person.certificationLevel) === -1) {
        person.certificationLevel = "EMT";
        changed = true;
      }
    });
    if (changed) save();
  }

  function todayIso() {
    var now = new Date();
    return now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
  }
  function addYears(iso, years) {
    var parts = String(iso).split("-");
    var year = Number(parts[0]) + years;
    var month = Number(parts[1]);
    var day = Number(parts[2]);
    var dim = new Date(year, month, 0).getDate();
    if (day > dim) day = dim;
    return year + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
  }
  function rollExpiration(person) {
    var exp = person.expDate || "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(exp)) return false;
    var today = todayIso();
    var changed = false;
    var guard = 0;
    while (exp <= today && guard < 20) {
      exp = addYears(exp, 2);
      changed = true;
      guard += 1;
    }
    if (changed) person.expDate = exp;
    return changed;
  }
  function rollExpirations() {
    var changed = false;
    db.people.forEach(function (person) {
      if (rollExpiration(person)) changed = true;
    });
    if (changed) save();
    return changed;
  }
  function cycle(exp) {
    if (!exp) return null;
    var parts = String(exp).split("-");
    if (parts.length < 3) return null;
    var y = Number(parts[0]), m = Number(parts[1]), d = Number(parts[2]);
    if (!y) return null;
    var end = y + "-" + String(m).padStart(2,"0") + "-" + String(d).padStart(2,"0");
    var startDate = new Date(y - 2, m - 1, d + 1);
    var start = startDate.getFullYear() + "-" + String(startDate.getMonth()+1).padStart(2,"0") + "-" + String(startDate.getDate()).padStart(2,"0");
    return { start: start, end: end };
  }
  function hoursFor(name, cat, win) {
    var total = 0;
    db.records.forEach(function (r) {
      if (r.name !== name) return;
      var recordCat = r.category;
      // CPR/AED is no longer a separate category; its hours count toward Cardiology/Cardiovascular
      if (recordCat === "CPR/AED" && cat === "Cardiovascular") recordCat = "Cardiovascular";
      if (recordCat !== cat) return;
      if (win && (r.date < win.start || r.date > win.end)) return;
      total += Number(r.hours) || 0;
    });
    return Math.round(total * 100) / 100;
  }
  function migrateCprToCardiology() {
    var changed = false;
    (db.records || []).forEach(function (r) {
      if (r.category === "CPR/AED") {
        r.category = "Cardiovascular";
        if (r.standard && r.standard.indexOf("CPR/AED") !== -1) {
          r.standard = "KBEMS | Cardiovascular | Cardiovascular";
        }
        changed = true;
      }
    });
    if (changed) save();
    return changed;
  }

  function statusOf(person) {
    var win = cycle(person.expDate);
    if (!win) return { status: "Set exp date", hours: {}, needs: [], win: null };
    var hours = {};
    var needs = [];
    catsFor(person).forEach(function (c) {
      hours[c.key] = hoursFor(person.name, c.key, win);
      if (hours[c.key] < c.need) needs.push(c.key + " " + (Math.round((c.need - hours[c.key]) * 100) / 100));
    });
    var pedsNeed = PEDS_NEED[certLevel(person)] || 0;
    if (pedsNeed) {
      var peds = pediatricHours(person.name, win);
      hours.Pediatric = peds;
      if (peds < pedsNeed) needs.push("Pediatric " + (Math.round((pedsNeed - peds) * 100) / 100));
    }
    return { status: needs.length ? "Short" : "Met", hours: hours, needs: needs, win: win };
  }
  var selected = null;
  function render() {
    var q = (document.getElementById("q").value || "").toLowerCase();
    var filter = document.getElementById("statusFilter").value;
    var rows = db.people.map(function (p) { return { p: p, s: statusOf(p) }; }).filter(function (row) {
      var blob = (row.p.name + " " + (row.p.kemsisId || "")).toLowerCase();
      if (q && blob.indexOf(q) === -1) return false;
      if (filter && row.s.status !== filter) return false;
      return true;
    });
    var counts = { Met: 0, Short: 0, "Set exp date": 0 };
    db.people.forEach(function (p) { counts[statusOf(p).status] += 1; });
    document.getElementById("stats").innerHTML =
      '<div class="stat ok"><b>' + counts.Met + '</b>Met</div>' +
      '<div class="stat bad"><b>' + counts.Short + '</b>Short</div>' +
      '<div class="stat warn"><b>' + counts["Set exp date"] + '</b>Needs exp date</div>' +
      '<div class="stat"><b>' + db.people.length + '</b>People</div>';
    document.getElementById("head").innerHTML = "<tr><th class='name'>Attendee</th><th>KEMSIS ID</th><th>Certification Level</th><th>Exp date</th><th>Cycle</th>" +
      CATS.map(function (c) { return "<th>" + c.key + " (" + c.need + ")</th>"; }).join("") +
      "<th>Status</th><th>Still needed</th><th class='actions'></th></tr>";
    document.getElementById("body").innerHTML = rows.map(function (row) {
      var win = row.s.win ? row.s.win.start.slice(0, 4) + "–" + row.s.win.end.slice(0, 4) : "";
      var cells = CATS.map(function (c) {
        var val = row.s.win ? row.s.hours[c.key] : "";
        var cls = row.s.win ? (val >= c.need ? "hrs met" : "hrs short") : "";
        return "<td class='" + cls + "'>" + val + "</td>";
      }).join("");
      return "<tr data-name=\"" + esc(row.p.name) + "\"><td class='name'>" + esc(row.p.name) + "</td><td>" + esc(row.p.kemsisId || "") + "</td><td>" + certSelect(row.p.name, certLevel(row.p)) + "</td><td>" + esc(row.p.expDate || "") + "</td><td>" + win + "</td>" + cells + "<td>" + row.s.status + "</td><td class='need'>" + esc(row.s.needs.join("; ")) + "</td><td class='actions'><button class='tiny pdf' type='button'>PDF</button><button class='tiny edit' type='button'>Edit</button><button class='tiny del' type='button'>Delete</button></td></tr>";
    }).join("");
    Array.prototype.forEach.call(document.querySelectorAll("#body tr"), function (tr) {
      var name = tr.getAttribute("data-name");
      tr.onclick = function () { openPerson(name); };
      tr.querySelector(".pdf").onclick = function (ev) { ev.stopPropagation(); if (window.exportEmsPersonPdf) window.exportEmsPersonPdf(name); };
      tr.querySelector(".edit").onclick = function (ev) { ev.stopPropagation(); openPerson(name); document.getElementById("editName").focus(); };
      tr.querySelector(".del").onclick = function (ev) { ev.stopPropagation(); removePerson(name); };
    });
    bindCertSelects(document.getElementById("body"));
  }
  function openPerson(name) {
    selected = db.people.filter(function (p) { return p.name === name; })[0];
    if (!selected) return;
    var s = statusOf(selected);
    document.getElementById("drawer").hidden = false;
    document.getElementById("drawerTitle").textContent = selected.name;
    document.getElementById("editName").value = selected.name;
    document.getElementById("editId").value = selected.kemsisId || "";
    document.getElementById("editCert").value = certLevel(selected);
    document.getElementById("editExp").value = selected.expDate || "";
    document.getElementById("editCycle").value = s.win ? s.win.start + " to " + s.win.end : "Set an expiration date";
    document.getElementById("editNeeds").textContent = s.needs.length ? "Still needed: " + s.needs.join("; ") : (s.win ? "All required categories are met for this cycle." : "");
    var cat = document.getElementById("newCat");
    cat.innerHTML = CATS.map(function (c) { return "<option>" + c.key + "</option>"; }).join("");
    var mine = db.records.filter(function (r) { return r.name === selected.name; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    document.getElementById("classBody").innerHTML = mine.map(function (r, i) {
      var inCycle = s.win && r.date >= s.win.start && r.date <= s.win.end ? "" : " class='muted'";
      return "<tr" + inCycle + "><td>" + esc(r.date) + "</td><td>" + esc(r.category) + "</td><td>" + esc(r.standard || r.category) + "</td><td>" + r.hours + "</td><td><button class='tiny edit-class' data-i='" + i + "' type='button'>Edit</button> <button class='tiny del' data-i='" + i + "' type='button'>Remove</button></td></tr>";
    }).join("");
    Array.prototype.forEach.call(document.querySelectorAll("#classBody button.del"), function (btn) {
      btn.onclick = function (ev) {
        ev.stopPropagation();
        var idx = Number(btn.getAttribute("data-i"));
        var target = mine[idx];
        db.records = db.records.filter(function (r) { return r !== target; });
        save(); render(); openPerson(selected.name);
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll("#classBody button.edit-class"), function (btn) {
      btn.onclick = function (ev) {
        ev.stopPropagation();
        var idx = Number(btn.getAttribute("data-i"));
        var target = mine[idx];
        var newDate = prompt("Date (YYYY-MM-DD)", target.date);
        if (newDate === null) return;
        var newHours = prompt("Hours", target.hours);
        if (newHours === null) return;

        var cats = catsFor(selected).map(function(c){return c.key;}).join(", ");
        var newCat = prompt("Category (" + cats + ")", target.category);
        if (newCat === null) return;
        target.date = newDate;
        target.hours = Number(newHours) || 0;

        target.category = newCat;
        target.standard = "KBEMS | " + newCat + " | " + newCat;
        save();
        render();
        openPerson(selected.name);
      };
    });
  }
  document.getElementById("q").oninput = render;
  document.getElementById("statusFilter").onchange = render;
  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function removePerson(name) {
    var person = db.people.filter(function (p) { return p.name === name; })[0];
    if (!person) return;
    var classes = db.records.filter(function (r) { return r.name === name; }).length;
    var msg = "Delete " + name + "?";
    if (classes) msg += " This also removes " + classes + " class record" + (classes === 1 ? "" : "s") + ".";
    if (!confirm(msg)) return;
    db.people = db.people.filter(function (p) { return p.name !== name; });
    db.records = db.records.filter(function (r) { return r.name !== name; });
    if (selected && selected.name === name) {
      selected = null;
      document.getElementById("drawer").hidden = true;
    }
    save();
    render();
  }
  document.getElementById("savePerson").onclick = function () {
    if (!selected) return;
    var nextName = document.getElementById("editName").value.trim();
    if (!nextName) { alert("Name is required."); return; }
    var taken = db.people.some(function (p) { return p !== selected && p.name === nextName; });
    if (taken) { alert("That name is already on the roster."); return; }
    var previous = selected.name;
    selected.name = nextName;
    selected.kemsisId = document.getElementById("editId").value.trim();
    selected.certificationLevel = document.getElementById("editCert").value || "EMT";
    selected.expDate = document.getElementById("editExp").value;
    rollExpiration(selected);
    document.getElementById("editExp").value = selected.expDate || "";
    if (previous !== nextName) {
      db.records.forEach(function (r) { if (r.name === previous) r.name = nextName; });
      db.people.sort(function (a, b) { return a.name.localeCompare(b.name); });
    }
    save(); render(); openPerson(selected.name);
  };
  document.getElementById("deletePerson").onclick = function () {
    if (!selected) return;
    removePerson(selected.name);
  };
  document.getElementById("addClass").onclick = function () {
    if (!selected) return;
    var date = document.getElementById("newDate").value;
    var hours = Number(document.getElementById("newHours").value);
    if (!date || !hours) { alert("Date and hours are required."); return; }
    var cat = document.getElementById("newCat").value; var pedsBox = document.getElementById("newPeds");
    var newRec = { name: selected.name, date: date, category: cat, standard: "KBEMS | " + cat + " | " + cat, hours: hours, pediatric: !!(pedsBox && pedsBox.checked) };
    if (isDuplicate(newRec)) { alert("An identical class (same category and hours) is already on file for this person on that date."); return; }
    db.records.push(newRec); if (pedsBox) pedsBox.checked = false;
    save(); render(); openPerson(selected.name);
  };
  document.getElementById("addPerson").onclick = function () {
    var name = prompt("Attendee name, Last, First");
    if (!name) return;
    db.people.push({ name: name.trim(), kemsisId: "", expDate: "", certificationLevel: "EMT" });
    db.people.sort(function (a, b) { return a.name.localeCompare(b.name); });
    save(); render(); openPerson(name.trim());
  };
  document.getElementById("exportBtn").onclick = function () {
    var blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ems-recertification-tracker.json";
    a.click();
  };
  var quickExport = document.getElementById("quickExportBtn");
  if (quickExport) quickExport.onclick = function () {
    var lines = ["Last Name,First Name,Certification Level,Expiration Date"];
    (db.people || []).forEach(function (p) {
      var raw = String(p.name || "").trim();
      var last = "", first = "";
      if (raw.indexOf(",") !== -1) {
        var parts = raw.split(",");
        last = parts[0].trim();
        first = parts.slice(1).join(",").trim();
      } else {
        last = raw;
      }
      var level = (p.certificationLevel || "EMT");
      var exp = (p.expDate || "");
      // Escape quotes for CSV
      function csv(v) { return '"' + String(v).replace(/"/g, '""') + '"'; }
      lines.push([csv(last), csv(first), csv(level), csv(exp)].join(","));
    });
    var blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ems-personnel-quick-export.csv";
    a.click();
  };
  document.getElementById("importBtn").onclick = function () { document.getElementById("importFile").click(); };
  document.getElementById("importFile").onchange = function (ev) {
    var file = ev.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    var isCsv = file.name.toLowerCase().endsWith(".csv");
    reader.onload = function () {
      if (isCsv) {
        var text = reader.result;
        var lines = text.split(/\r?\n/).filter(function(l){return l.trim();});
        if (lines.length < 2) { alert("CSV empty"); return; }
        var headers = lines[0].split(",").map(function(h){return h.trim().replace(/^"|"$/g,"");});
        var dateIdx = headers.indexOf("Actual Start Date");
        var nameIdx = headers.indexOf("Attendee Name");
        var hoursIdx = headers.indexOf("Training Completed Hours");
        var catIdx = headers.indexOf("Training Category");
        if (dateIdx < 0 || nameIdx < 0 || hoursIdx < 0 || catIdx < 0) { alert("CSV missing required columns"); return; }
        var catMap = {
          "p0008 - airway": "Airway",
          "p0023 - cardiovascular": "Cardiovascular",
          "p0014  - operations": "Operations",
          "p0014 - operations": "Operations",
          "p0010 - medical emergencies": "Medical",
          "p0020-pediatric abusive head trauma": "PAHT",
          "p0011 - trauma emergencies": "Trauma",
          "p0001-cpr/aed health care provider/professional": "Cardiovascular",
          "p0019 - sexual assault training": "SVAT"
        };
        var newRecords = [];
        var newPeople = {};
        for (var i = 1; i < lines.length; i++) {
          var cols = lines[i].split(",").map(function(c){return c.trim().replace(/^"|"$/g,"");});
          if (cols.length < 4) continue;
          var name = cols[nameIdx];
          if (!name) continue;
          var last = name.split(",")[0].trim().toLowerCase();
          if (["carlson","thomas","tutor","watt"].indexOf(last) >= 0) continue;
          if (isExcluded(name)) continue;
          if (name.toLowerCase() === "parsley, william") name = "Parsley, Dane";
          var date = cols[dateIdx].slice(0,10);
          var hoursStr = cols[hoursIdx];
          if (!hoursStr) continue;
          var hours = Math.round(parseFloat(hoursStr) * 100) / 100;
          if (isNaN(hours) || hours <= 0) continue;
          var catRaw = cols[catIdx].toLowerCase();
          var category = catMap[catRaw];
          if (!category) continue;
          var rec = { name: name, date: date, category: category, standard: category, hours: hours };
          newRecords.push(rec);
          if (!newPeople[name]) newPeople[name] = { name: name, kemsisId: "", expDate: "", certificationLevel: "EMT" };
        }
        // Merge people
        Object.keys(newPeople).forEach(function(n) {
          if (!db.people.some(function(p){return p.name === n;})) db.people.push(newPeople[n]);
        });
        // Overwrite records
        db.records = newRecords;
        save();
        render();
        alert("Imported " + newRecords.length + " records from CSV");
      } else {
        // Fallback for old JSON or Excel (simplified)
        try {
          db = JSON.parse(reader.result);
          save(); render();
        } catch (e) {
          alert("Unsupported file or parse error. Please use the simplified CSV.");
        }
      }
    };
    if (isCsv) reader.readAsText(file); else reader.readAsArrayBuffer(file); // but for now text for simplicity
  };
  document.getElementById("resetBtn").onclick = function () {
    if (!confirm("Reload personnel and classes from KBEMS_EMT_Recert_Tracker.xlsx?")) return;
    localStorage.removeItem(KEY);
    location.reload();
  };
  function fillLanding() {
    var q = (document.getElementById("landSearch").value || "").toLowerCase();
    var select = document.getElementById("landSelect");
    var people = db.people.filter(function (p) {
      var n = String(p.name || "").trim();
      if (!n || n.charAt(0) === "=" || n.toLowerCase().indexOf("countifs") === 0 || n.toLowerCase().indexOf("requirements") === 0) return false;
      return (n + " " + (p.kemsisId || "")).toLowerCase().indexOf(q) !== -1;
    });
    select.innerHTML = people.map(function (p) {
      var label = p.name + " — " + certLevel(p) + (p.kemsisId ? " — " + p.kemsisId : "");
      return "<option value=\"" + esc(p.name) + "\">" + esc(label) + "</option>";
    }).join("");
    if (people.length) select.selectedIndex = 0;
  }

  function showSummary(name) {
  selected = db.people.filter(function (p) { return p.name === name; })[0];
  if (!selected) return;
  var s = statusOf(selected);
  // Show person on the right panel, keep left search visible
  var left = document.getElementById("leftPanel");
  var right = document.getElementById("rightPanel");
  if (left) left.hidden = false;
  if (right) right.hidden = false;
  document.getElementById("personView").hidden = false;
  document.getElementById("app").hidden = true;
  document.getElementById("deptView").hidden = true;
  document.getElementById("focusView").hidden = true;
  var bracket = document.getElementById("bracketView");
  if (bracket) bracket.hidden = true;
     document.getElementById("personView").hidden = false;
    document.getElementById("sumName").textContent = selected.name;
    var cycle = s.win ? s.win.start + " through " + s.win.end : "Set an expiration date to start the cycle";
    document.getElementById("sumMeta").textContent = "KEMSIS " + (selected.kemsisId || "—") + " · " + certLevel(selected) + " · Exp " + (selected.expDate || "not set") + " · " + cycle;
    var sumCert = document.getElementById("sumCert");
    if (sumCert) sumCert.value = certLevel(selected);
    document.getElementById("sumStatus").textContent = s.status === "Met" ? "Met for this cycle." : (s.needs.length ? "Still needed: " + s.needs.join("; ") : s.status);
    function tone(earned, need) {
      if (earned > need) return "over";
      if (earned === need) return "met";
      return "short";
    }
    document.getElementById("sumCats").innerHTML = CATS.map(function (c) {
      var earned = s.win ? s.hours[c.key] : 0;
      var cls = s.win ? tone(earned, c.need) : "";
      return "<div class='" + cls + "'><span>" + c.key + "</span><b>" + earned + "</b><span>of " + c.need + "</span></div>";
    }).join("");
    var classes = [];
    if (s.win) {
      classes = db.records.filter(function (r) {
        return r.name === selected.name && r.date >= s.win.start && r.date <= s.win.end;
      }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    }
    document.getElementById("sumClasses").innerHTML = classes.length ? classes.map(function (r) {
      var req = CATS.filter(function (c) { return c.key === r.category; })[0];
      var earned = req && s.hours ? s.hours[req.key] : 0;
      var cls = req ? tone(earned, req.need) : "";
      return "<tr class='" + cls + "' data-idx='" + db.records.indexOf(r) + "'><td>" + esc(r.date) + "</td><td class='cat'>" + esc(r.category) + "</td><td>" + esc(r.standard || r.category) + "</td><td>" + r.hours + "</td><td class='actions'><button class='tiny edit-class' type='button'>Edit</button><button class='tiny del del-class' type='button'>Delete</button></td></tr>";
    }).join("") : "<tr><td colspan='5'>No classes in this cycle.</td></tr>";
  }
  function openFromLanding() {
    var name = document.getElementById("landSelect").value;
    if (!name) { alert("Select a person."); return; }
    showSummary(name);
  }
  document.getElementById("landSearch").oninput = fillLanding;
  document.getElementById("landSelect").ondblclick = openFromLanding;
  var landOpen = document.getElementById("landOpen"); if (landOpen) landOpen.onclick = openFromLanding;
  var landRoster = document.getElementById("landRoster"); if (landRoster) landRoster.onclick = function () {
    var main = document.getElementById("mainLayout");
    if (main) main.hidden = true;
    document.getElementById("personView").hidden = true;
    document.getElementById("deptView").hidden = true;
    document.getElementById("focusView").hidden = true;
    var bracket = document.getElementById("bracketView");
    if (bracket) bracket.hidden = true;
    var vector = document.getElementById("vectorView");
    if (vector) vector.hidden = true;
    document.getElementById("app").hidden = false;
    if (typeof render === "function") render();
  };
  var sumCert = document.getElementById("sumCert");
  if (sumCert) sumCert.onchange = function () {
    if (!selected) return;
    setCertLevel(selected.name, sumCert.value);
    document.getElementById("sumMeta").textContent = document.getElementById("sumMeta").textContent.replace(/ · (EMR|EMT|AEMT|Paramedic) · /, " · " + sumCert.value + " · ");
  };
  document.getElementById("sumPdf").onclick = function () {
    if (selected && window.exportEmsPersonPdf) window.exportEmsPersonPdf(selected.name);
  };
  var drawerPdf = document.getElementById("drawerPdf");
  if (drawerPdf) drawerPdf.onclick = function () {
    if (selected && window.exportEmsPersonPdf) window.exportEmsPersonPdf(selected.name);
  };
  document.getElementById("sumEdit").onclick = function () {
    if (!selected) return;
    document.getElementById("personView").hidden = true;
    document.getElementById("deptView").hidden = true;
    document.getElementById("focusView").hidden = true;
    document.getElementById("app").hidden = false;
    render();
    openPerson(selected.name);
    document.getElementById("drawer").scrollIntoView({ behavior: "smooth", block: "start" });
  };
  var _sumRoster = document.getElementById("sumRoster");
  if (_sumRoster) _sumRoster.onclick = function () {
    document.getElementById("personView").hidden = true;
    document.getElementById("deptView").hidden = true;
    document.getElementById("focusView").hidden = true;
    var bracket = document.getElementById("bracketView");
    if (bracket) bracket.hidden = true;
    document.getElementById("app").hidden = false;
    if (typeof render === "function") render();
  };

  function expYear(person) {
    var year = Number(String(person.expDate || "").slice(0, 4));
    return year >= 2000 && year <= 2100 ? year : 0;
  }
  function dueInYear(year) {
    return db.people.filter(function (p) { return expYear(p) === Number(year); });
  }
  function cycleYears() {
    var set = {};
    db.people.forEach(function (p) {
      var year = expYear(p);
      if (year) set[year] = true;
    });
    return Object.keys(set).map(Number).sort();
  }
  function pct(part, whole) {
    if (!whole) return 0;
    return Math.round((1000 * part) / whole) / 10;
  }
  function showDept() {
    var main = document.getElementById("mainLayout");
    if (main) main.hidden = true;
    document.getElementById("app").hidden = true;
    document.getElementById("personView").hidden = true;
    document.getElementById("focusView").hidden = true;
    var bracket = document.getElementById("bracketView");
    if (bracket) bracket.hidden = true;
    var vector = document.getElementById("vectorView");
    if (vector) vector.hidden = true;
    document.getElementById("deptView").hidden = false;
    var select = document.getElementById("deptYear");
    var years = cycleYears();
    var current = new Date().getFullYear();
    var keep = Number(select.value) || (years.indexOf(current) >= 0 ? current : (years[0] || current));
    select.innerHTML = years.length ? years.map(function (year) {
      return "<option value=\"" + year + "\">" + year + "</option>";
    }).join("") : "<option value=\"" + current + "\">" + current + "</option>";
    if (years.indexOf(keep) >= 0) select.value = String(keep);
    renderDept();
  }
  function renderDept() {
    var year = Number(document.getElementById("deptYear").value);
    var people = dueInYear(year);
    var win = year ? { start: (year - 1) + "-01-01", end: year + "-12-31" } : null;
    document.getElementById("deptWindow").textContent = win
      ? "Only personnel expiring in " + year + " are included. Hours count from " + win.start + " through " + win.end + ". A category counts as met when earned hours reach the required hours."
      : "No expiration years are on the roster.";
    var rows = people.map(function (p) {
      var s = statusOf(p);
      var met = CATS.filter(function (c) { return s.hours[c.key] >= c.need; }).length;
      return { p: p, s: s, met: met, pct: pct(met, CATS.length) };
    }).sort(function (a, b) {
      if (a.pct !== b.pct) return a.pct - b.pct;
      return a.p.name.localeCompare(b.p.name);
    });
    var avg = rows.length ? Math.round(rows.reduce(function (sum, row) { return sum + row.pct; }, 0) / rows.length * 10) / 10 : 0;
    var fully = rows.filter(function (row) { return row.met === CATS.length; }).length;
    document.getElementById("deptStats").innerHTML =
      "<div class=\"stat\"><b>" + people.length + "</b>Due in " + year + "</div>" +
      "<div class=\"stat " + (avg >= 100 ? "ok" : "warn") + "\"><b>" + avg + "%</b>Avg % of categories met</div>" +
      "<div class=\"stat ok\"><b>" + fully + "</b>All categories met</div>" +
      "<div class=\"stat bad\"><b>" + (people.length - fully) + "</b>Still short</div>";
    document.getElementById("deptCats").innerHTML = CATS.map(function (c) {
      var metCount = rows.filter(function (row) { return row.s.hours[c.key] >= c.need; }).length;
      var hourPct = rows.length ? rows.reduce(function (sum, row) {
        return sum + Math.min(row.s.hours[c.key] / c.need, 1);
      }, 0) / rows.length * 100 : 0;
      hourPct = Math.round(hourPct * 10) / 10;
      var metPct = pct(metCount, rows.length);
      var tone = metPct >= 100 ? "met" : "short";
      return "<tr><td class='left'>" + esc(c.key) + "</td><td>" + c.need + "</td><td>" + metCount + " / " + rows.length +
        "</td><td>" + metPct + "%</td><td>" + hourPct + "%</td><td><span class='meter " + tone + "'><span style='width:" +
        Math.max(0, Math.min(100, metPct)) + "%'></span></span></td></tr>";
    }).join("");
    document.getElementById("deptPeople").innerHTML = rows.length ? rows.map(function (row) {
      var tone = row.pct >= 100 ? "met" : "short";
      return "<tr class='clickable " + tone + "' data-name=\"" + esc(row.p.name) + "\"><td class='left name'>" + esc(row.p.name) +
        "</td><td>" + esc(row.p.kemsisId || "") + "</td><td>" + certSelect(row.p.name, certLevel(row.p)) + "</td><td>" + esc(row.p.expDate || "") + "</td><td>" + row.met + " / " + CATS.length +
        "</td><td>" + row.pct + "%</td><td class='need'>" + esc(row.s.needs.join("; ")) + "</td></tr>";
    }).join("") : "<tr><td colspan='7'>No personnel need to recertify in " + year + ".</td></tr>";
    Array.prototype.forEach.call(document.querySelectorAll("#deptPeople tr[data-name]"), function (tr) {
      tr.onclick = function () { showSummary(tr.getAttribute("data-name")); };
    });
    bindCertSelects(document.getElementById("deptPeople"));
  }

  var STANDARDS = {
    Airway: "KBEMS | Airway | Airway/Respiration/Ventilation",
    Cardiovascular: "KBEMS | Cardiovascular | Cardiovascular",
    Trauma: "KBEMS | Trauma | Trauma",
    Medical: "KBEMS | Medical | Medical",
    Operations: "KBEMS | Operations | Operations",
    PAHT: "KBEMS | PAHT | PAHT",
    SVAT: "KBEMS | SVAT | SVAT",
    "CPR/AED": "KBEMS | Cardiovascular | Cardiovascular"
  };
  function parseIso(value) {
    var parts = String(value || "").split("-");
    if (parts.length < 3 || !parts[0]) return null;
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }
  function todayDate() {
    var now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  function paceOf(earned, need, exp) {
    var year = Number(String(exp).slice(0, 4));
    var start = parseIso((year - 1) + "-01-01");
    var end = parseIso(exp);
    var today = todayDate();
    var total = Math.max(1, Math.round((end - start) / 86400000));
    var elapsed = Math.max(0, Math.min(total, Math.round((today - start) / 86400000)));
    var fraction = elapsed / total;
    var expected = Math.round(need * fraction * 100) / 100;
    var tolerance = Math.max(0.25, need * 0.1);
    var bucket = "short";
    if (earned + 0.001 >= need) bucket = "ahead";
    else if (earned + tolerance >= expected) bucket = "ontrack";
    var daysLeft = Math.max(0, Math.round((end - today) / 86400000));
    return { bucket: bucket, fraction: fraction, expected: expected, daysLeft: daysLeft, elapsed: elapsed, total: total };
  }
  function showFocus() {
    var main = document.getElementById("mainLayout");
    if (main) main.hidden = true;
    document.getElementById("app").hidden = true;
    document.getElementById("personView").hidden = true;
    document.getElementById("deptView").hidden = true;
    var bracket = document.getElementById("bracketView");
    if (bracket) bracket.hidden = true;
    var vector = document.getElementById("vectorView");
    if (vector) vector.hidden = true;
    document.getElementById("focusView").hidden = false;
    var select = document.getElementById("focusYear");
    var years = cycleYears();
    var current = new Date().getFullYear();
    var keep = Number(select.value) || (years.indexOf(current) >= 0 ? current : (years[0] || current));
    select.innerHTML = years.length ? years.map(function (year) {
      return "<option value=\"" + year + "\">" + year + "</option>";
    }).join("") : "<option value=\"" + current + "\">" + current + "</option>";
    if (years.indexOf(keep) >= 0) select.value = String(keep);
    renderFocus();
  }
  function renderFocus() {
    var year = Number(document.getElementById("focusYear").value) || new Date().getFullYear();
    var people = dueInYear(year);
    var today = todayDate();
    var elapsedPct = 0;
    var daysLeft = 0;
    if (people.length) {
      var sample = paceOf(0, 1, people[0].expDate);
      elapsedPct = Math.round(sample.fraction * 1000) / 10;
      daysLeft = sample.daysLeft;
    }
    document.getElementById("focusWindow").textContent = people.length
      ? "Cycle " + (year - 1) + "-01-01 through each " + year + " expiration. As of " + todayIso() + ", " + elapsedPct + "% of the cycle is elapsed and " + daysLeft + " days remain for a " + year + "-12-31 expiration."
      : "No personnel have a " + year + " expiration.";
    var rows = CATS.map(function (c) {
      var counts = { short: 0, ontrack: 0, ahead: 0 };
      var gap = 0;
      var behind = [];
      people.forEach(function (p) {
        var earned = hoursFor(p.name, c.key, cycle(p.expDate));
        var pace = paceOf(earned, c.need, p.expDate);
        counts[pace.bucket] += 1;
        if (pace.bucket === "short") {
          gap += Math.max(0, c.need - earned);
          behind.push({ p: p, earned: earned, pace: pace, need: c.need });
        }
      });
      behind.sort(function (a, b) { return (a.earned - b.earned) || a.p.name.localeCompare(b.p.name); });
      return { c: c, counts: counts, gap: Math.round(gap * 10) / 10, behind: behind };
    }).sort(function (a, b) { return b.counts.short - a.counts.short || b.gap - a.gap; });
    var shortPeople = people.filter(function (p) {
      return CATS.some(function (c) {
        var earned = hoursFor(p.name, c.key, cycle(p.expDate));
        return paceOf(earned, c.need, p.expDate).bucket === "short";
      });
    }).length;
    var metPeople = people.filter(function (p) {
      return CATS.every(function (c) {
        return hoursFor(p.name, c.key, cycle(p.expDate)) + 0.001 >= c.need;
      });
    }).length;
    document.getElementById("focusStats").innerHTML =
      '<div class="stat"><b>' + people.length + '</b>In this cycle</div>' +
      '<div class="stat bad"><b>' + shortPeople + '</b>Short in a category</div>' +
      '<div class="stat ok"><b>' + metPeople + '</b>All categories met</div>' +
      '<div class="stat warn"><b>' + daysLeft + '</b>Days left</div>';
    var top = rows.filter(function (row) { return row.counts.short; }).slice(0, 3);
    document.getElementById("focusCallout").innerHTML = top.length
      ? "<strong>Focus these standards first.</strong> " + top.map(function (row) {
          return row.c.key + " (" + row.counts.short + " of " + people.length + " behind, " + row.gap + " hours still needed)";
        }).join("; ") + ". Trauma and other categories with few people behind can stay on the regular schedule."
      : "Nobody in this cycle is behind the prorated pace.";
    document.getElementById("focusCards").innerHTML = rows.map(function (row) {
      var tone = row.counts.short >= people.length / 2 ? "short" : (row.counts.ahead >= row.counts.short ? "ahead" : "ontrack");
      return '<article class="focus-card ' + tone + '"><h3>' + esc(row.c.key) + '</h3><div class="std">' + esc(STANDARDS[row.c.key] || row.c.key) + '</div><div class="pace"><span class="short"><b>' + row.counts.short + '</b>Falling short</span><span class="ontrack"><b>' + row.counts.ontrack + '</b>On track</span><span class="ahead"><b>' + row.counts.ahead + '</b>Ahead / met</span></div><p class="muted" style="margin:8px 0 0">Required ' + row.c.need + ' · ' + row.gap + ' hours still short of the requirement</p></article>';
    }).join("");
    var catSelect = document.getElementById("focusCat");
    var keepCat = catSelect.value || (rows[0] ? rows[0].c.key : "");
    catSelect.innerHTML = rows.map(function (row) {
      return '<option value="' + esc(row.c.key) + '">' + esc(row.c.key) + ' — ' + row.counts.short + ' behind</option>';
    }).join("");
    if (keepCat) catSelect.value = keepCat;
    var chosen = rows.filter(function (row) { return row.c.key === catSelect.value; })[0] || rows[0];
    document.getElementById("focusPeople").innerHTML = chosen && chosen.behind.length ? chosen.behind.map(function (row) {
      var still = Math.round((row.need - row.earned) * 100) / 100;
      return '<tr class="clickable short" data-name="' + esc(row.p.name) + '"><td class="left name">' + esc(row.p.name) + '</td><td>' + esc(row.p.expDate || "") + '</td><td>' + row.earned + '</td><td>' + row.pace.expected + '</td><td>' + row.need + '</td><td>' + still + '</td><td>' + row.pace.daysLeft + '</td></tr>';
    }).join("") : '<tr><td colspan="7">No one is behind pace in this category.</td></tr>';
    Array.prototype.forEach.call(document.querySelectorAll("#focusPeople tr[data-name]"), function (tr) {
      tr.onclick = function () { showSummary(tr.getAttribute("data-name")); };
    });
  }
  document.getElementById("focusYear").onchange = renderFocus;
  document.getElementById("focusCat").onchange = renderFocus;
  var landFocus = document.getElementById("landFocus"); if (landFocus) landFocus.onclick = showFocus;
  var _sumFocus = document.getElementById("sumFocus"); if (_sumFocus) _sumFocus.onclick = showFocus;
  var rosterFocus = document.getElementById("rosterFocus"); if (rosterFocus) rosterFocus.onclick = showFocus;

  document.getElementById("deptYear").onchange = renderDept;
  var landDept = document.getElementById("landDept"); if (landDept) landDept.onclick = showDept;
  var rosterDept = document.getElementById("rosterDept"); if (rosterDept) rosterDept.onclick = showDept;
  var _sumDept = document.getElementById("sumDept"); if (_sumDept) _sumDept.onclick = showDept;

  var backLanding = document.getElementById("backLanding"); if (backLanding) backLanding.onclick = function (ev) {
    ev.preventDefault();
    document.getElementById("app").hidden = true;
    document.getElementById("personView").hidden = true;
    document.getElementById("deptView").hidden = true;
    document.getElementById("focusView").hidden = true;
    document.getElementById("landing").hidden = false;
    document.getElementById("landSearch").value = "";
    fillLanding();
    document.getElementById("landSearch").focus();
  };

  // --- Sync buttons ---
  var TOKEN_KEY = "bgfd-ems-github-token";
  var REPO = "nickatkinsbgky/bgfd-training-app";
  var DATA_FILE = "ems-recert-data.json";
  var DATA_JS = "ems-recert-data.js";
  var RAW_URL = "https://raw.githubusercontent.com/" + REPO + "/main/" + DATA_FILE;

  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || "";
  }
  function setStatus(msg) {
    var el = document.getElementById("landSource");
    if (el) el.textContent = msg;
  }

  document.getElementById("btn-save-all").onclick = function () {
    save();
    setStatus("Saved to this browser.");
  };

  document.getElementById("btn-save-token").onclick = function () {
    var t = (document.getElementById("sync-token").value || "").trim();
    if (!t) { alert("Enter a GitHub token first."); return; }
    localStorage.setItem(TOKEN_KEY, t);
    document.getElementById("sync-token").value = "";
    setStatus("Token saved.");
  };

  document.getElementById("btn-pull").onclick = function () {
    setStatus("Loading site data…");
    fetch(RAW_URL + "?t=" + Date.now())
      .then(function (res) { if (!res.ok) throw new Error(res.status); return res.json(); })
      .then(function (data) {
        if (!data || !data.people) throw new Error("Bad data");
        db = data;
        save();
        ensureCertLevels();
        migrateCprToCardiology();
        fillReqTable();
        render();
        setStatus("Loaded site data (" + db.people.length + " people, " + db.records.length + " records).");
      })
      .catch(function (e) { setStatus("Load failed: " + e.message); });
  };

  document.getElementById("btn-push").onclick = function () {
    var token = getToken();
    if (!token) { alert("Save a GitHub token first."); return; }
    setStatus("Uploading…");
    var json = JSON.stringify(db);
    var jsBody = "window.EMS_RECERT_SEED = " + json + ";\n";
    function putFile(path, content, msg) {
      return fetch("https://api.github.com/repos/" + REPO + "/contents/" + path, {
        headers: { Authorization: "token " + token, Accept: "application/vnd.github+json" }
      }).then(function (r) { return r.json(); }).then(function (info) {
        var body = { message: msg, content: btoa(unescape(encodeURIComponent(content))) };
        if (info.sha) body.sha = info.sha;
        return fetch("https://api.github.com/repos/" + REPO + "/contents/" + path, {
          method: "PUT",
          headers: { Authorization: "token " + token, Accept: "application/vnd.github+json", "Content-Type": "application/json" },
          body: JSON.stringify(body)
        });
      });
    }
    putFile(DATA_FILE, json, "Update EMS data from tracker")
      .then(function () { return putFile(DATA_JS, jsBody, "Update EMS data JS from tracker"); })
      .then(function (r) { if (!r.ok) throw new Error("push failed"); setStatus("Uploaded to site. Share link will show this data."); })
      .catch(function (e) { setStatus("Upload failed: " + e.message); });
  };

  // Restore token field hint
  if (getToken()) document.getElementById("sync-token").placeholder = "Token saved";

  var source = document.getElementById("landSource");
  var saved = loadSaved();
  var seed = window.EMS_RECERT_SEED || { people: [], records: [] };
  if (seed.people) {
    seed.people = seed.people.filter(function (p) {
      return p && p.name && String(p.name).charAt(0) !== "=" && !isExcluded(p.name);
    });
  }
  if (seed.records) {
    seed.records = seed.records.filter(function (r) { return r && !isExcluded(r.name); });
  }
  if (saved && saved.people && saved.people.length) {
    saved.people = (saved.people || []).filter(function (p) { return p && !isExcluded(p.name); });
    saved.records = (saved.records || []).filter(function (r) { return r && !isExcluded(r.name); });
    db = saved;
    if (source) source.textContent = "Showing saved edits from this browser. Reload seed uses the uploaded workbook.";
  } else {
    db = seed;
    if (source) source.textContent = "Loaded " + db.people.length + " people and " + db.records.length + " classes from KBEMS_EMT_Recert_Tracker.xlsx";
  }
  ensureCertLevels();
    migrateCprToCardiology();
  fillReqTable();

  window.emsPersonReport = function (name) {
    var person = db.people.filter(function (p) { return p.name === name; })[0];
    if (!person) return null;
    var s = statusOf(person);
    var classes = db.records.filter(function (r) { return r.name === person.name; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var categories = catsFor(person).map(function (c) {
      var earned = s.win ? (s.hours[c.key] || 0) : 0;
      var still = Math.round((c.need - earned) * 100) / 100;
      var tone = !s.win ? "" : (earned > c.need ? "Ahead" : (earned >= c.need ? "Met" : "Short"));
      return { key: c.key, label: c.label || c.key, need: c.need, earned: earned, still: still > 0 ? still : 0, tone: tone, standard: "KBEMS | " + c.key + " | " + c.key };
    });
    var pedsNeed = PEDS_NEED[certLevel(person)] || 0;
    if (pedsNeed) {
      var peds = s.hours.Pediatric || 0;
      var stillP = Math.round((pedsNeed - peds) * 100) / 100;
      categories.push({
        key: "Pediatric",
        label: "Pediatric content",
        need: pedsNeed,
        earned: peds,
        still: stillP > 0 ? stillP : 0,
        tone: !s.win ? "" : (peds > pedsNeed ? "Ahead" : (peds >= pedsNeed ? "Met" : "Short")),
        standard: "Pediatric content within the total"
      });
    }
    var needHours = 0, creditHours = 0;
    categories.forEach(function (c) {
      needHours += Number(c.need) || 0;
      creditHours += Math.min(Number(c.earned) || 0, Number(c.need) || 0);
    });
    return {
      person: person,
      status: s.status,
      needs: s.needs,
      win: s.win,
      hours: s.hours,
      categories: categories,
      progress: needHours ? Math.round(1000 * creditHours / needHours) / 10 : 0,
      classes: classes
    };
  };

  window.getEmsDb = function () { return db; };
  window.saveEms = function () { save(); return db; };
  window.setEmsDb = function (next) {
    db = next && next.people ? next : { people: [], records: [] };
    if (!db.records) db.records = [];
    ensureCertLevels();
    migrateCprToCardiology();
    save();
    rollExpirations();
    fillLanding();
    render();
    if (selected) selected = db.people.filter(function (p) { return p.name === selected.name; })[0] || null;
    var personView = document.getElementById("personView");
    var deptView = document.getElementById("deptView");
    if (personView && !personView.hidden && selected) showSummary(selected.name);
    if (deptView && !deptView.hidden) renderDept();
    var focusView = document.getElementById("focusView");
    if (focusView && !focusView.hidden) renderFocus();
  };

  rollExpirations();

  // Back buttons for the separate views
  function goHome(ev) {
    if (ev) ev.preventDefault();
    document.getElementById("app").hidden = true;
    document.getElementById("personView").hidden = true;
    document.getElementById("deptView").hidden = true;
    document.getElementById("focusView").hidden = true;
    var bracket = document.getElementById("bracketView");
    if (bracket) bracket.hidden = true;
    var vector = document.getElementById("vectorView");
    if (vector) vector.hidden = true;
    var main = document.getElementById("mainLayout");
    if (main) main.hidden = false;
    var right = document.getElementById("rightPanel");
    if (right) right.hidden = true;
    var vector = document.getElementById("vectorView");
    if (vector) vector.hidden = true;
    document.getElementById("landing").hidden = false;
    var search = document.getElementById("landSearch");
    if (search) { search.value = ""; search.focus(); }
    fillLanding();
  }
  var rosterBack = document.getElementById("rosterBack");
  if (rosterBack) rosterBack.onclick = goHome;
  var deptBack = document.getElementById("deptBack");
  if (deptBack) deptBack.onclick = goHome;
  var focusBack = document.getElementById("focusBack");
  if (focusBack) focusBack.onclick = goHome;
  var personBack = document.getElementById("personBack");
  if (personBack) personBack.onclick = goHome;
  // Header "Find personnel" also returns to main
  var headerBack = document.getElementById("backLanding");
  if (headerBack) headerBack.onclick = goHome;

  
  function addCourse() {
    if (!selected) return;
    var date = prompt("Date (YYYY-MM-DD):", new Date().toISOString().slice(0,10));
    if (!date) return;
    var cat = prompt("Category (Airway, Cardiovascular, Trauma, Medical, Operations, PAHT, SVAT):", "Medical");
    if (!cat) return;
    var hours = prompt("Hours:", "1");
    if (!hours) return;
    var newRec = { name: selected.name, date: date, category: cat, hours: Number(hours)||0 };
    if (isDuplicate(newRec)) { alert("An identical class (same category and hours) is already on file for this person on that date."); return; }
    db.records.push(newRec);
    save();
    showSummary(selected.name);
  }
  function editCourse(idx) {
    var r = db.records[idx];
    if (!r) return;
    var date = prompt("Date (YYYY-MM-DD):", r.date);
    if (date === null) return;
    var cat = prompt("Category:", r.category);
    if (cat === null) return;
    var hours = prompt("Hours:", r.hours);
    if (hours === null) return;
    
    r.date = date; r.category = cat; r.hours = Number(hours)||0; 
    save();
    showSummary(selected.name);
  }
  function deleteCourse(idx) {
    if (!confirm("Delete this course?")) return;
    db.records.splice(idx, 1);
    save();
    showSummary(selected.name);
  }
  function bindCourseButtons() {
    var box = document.getElementById("sumClasses");
    if (!box) return;
    Array.prototype.forEach.call(box.querySelectorAll("button.edit-class"), function (btn) {
      btn.onclick = function () {
        var tr = btn.closest("tr");
        var idx = Number(tr.getAttribute("data-idx"));
        editCourse(idx);
      };
    });
    Array.prototype.forEach.call(box.querySelectorAll("button.del-class"), function (btn) {
      btn.onclick = function () {
        var tr = btn.closest("tr");
        var idx = Number(tr.getAttribute("data-idx"));
        deleteCourse(idx);
      };
    });
  }
  // Hook into showSummary to bind buttons after render
  var origShow = showSummary;
  showSummary = function (name) {
    origShow(name);
    setTimeout(bindCourseButtons, 50);
  };

  
  var addBtn = document.getElementById(addCourseBtn);
  if (addBtn) addBtn.onclick = addCourse;

  fillLanding();
  render();
})();


// If opened with ?roster=1, show the full roster immediately
if (new URLSearchParams(location.search).has("roster")) {
  var landing = document.getElementById("landing");
  var app = document.getElementById("app");
  if (landing) landing.hidden = true;
  if (app) app.hidden = false;
  if (typeof render === "function") render();
}


