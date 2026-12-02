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
      var course = document.getElementById("newCourse");
      if (course && course.parentNode) {
        var wrap = document.createElement("div");
        wrap.innerHTML = "<label><input id='newPeds' type='checkbox' /> Pediatric content</label>";
        course.parentNode.parentNode.appendChild(wrap);
      }
    }
  }
  ensureTables();

  var CERT_LEVELS = ["EMR", "EMT", "AEMT", "Paramedic"];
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
    return /pediatr|peds|\bchild\b|infant/i.test(String(record.course || "") + " " + String(record.standard || ""));
  }

  // Canonical key for deduplication.
  // Separate trainings completed on the same day (different course or topic) are kept and counted.
  // Exact course/standard swaps of the same training are still treated as one record.
  function canonKey(r) {
    var name = String(r.name || "").trim().toLowerCase();
    var date = String(r.date || "");
    var cat = String(r.category || "").trim().toLowerCase();
    var hrs = String(Math.round((Number(r.hours) || 0) * 100) / 100);
    var course = String(r.course || "").trim().toLowerCase();
    var standard = String(r.standard || "").trim().toLowerCase();
    // Prefer course name as the distinguisher so multiple different classes on the same day count.
    // Fall back to sorted course+standard only when course is empty (preserves swap handling).
    var sig;
    if (course) {
      sig = course + "|" + standard;
    } else {
      sig = [course, standard].filter(Boolean).sort().join("~");
    }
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
    if (note) note.textContent = "EMR, AEMT, and Paramedic hours apply when that certification level is selected. EMT keeps the existing category hours. Roster cells show earned / required. AEMT needs 2.5 pediatric hours and Paramedic needs 3 pediatric hours inside the total. PAHT and classes marked pediatric, or with pediatric in the course name, count.";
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
      var course = row[13] ? String(row[13]).trim() : "";
      // Deduplicate exact matches only; keep separate trainings on the same day.
      var rec = { name: name, date: date, category: category, standard: standard, hours: hours, course: course };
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
    document.getElementById("roster").innerHTML = rows.map(function (row) {
      var p = row.p, s = row.s;
      var cls = s.status === "Met" ? "ok" : s.status === "Short" ? "bad" : "warn";
      return "<tr class='" + cls + "' data-name=\"" + esc(p.name) + "\">" +
        "<td class='left'>" + esc(p.name) + "</td>" +
        "<td>" + (p.kemsisId || "") + "</td>" +
        "<td>" + (p.expDate || "") + "</td>" +
        "<td>" + certSelect(p.name, certLevel(p)) + "</td>" +
        "<td class='" + cls + "'>" + s.status + "</td>" +
        "</tr>";
    }).join("");
    bindCertSelects();
    document.getElementById("roster").onclick = function (ev) {
      var tr = ev.target.closest("tr");
      if (!tr) return;
      openPerson(tr.getAttribute("data-name"));
    };
    fillReqTable();
  }
  function openPerson(name) {
    selected = db.people.filter(function (p) { return p.name === name; })[0];
    if (!selected) return;
    document.getElementById("detail").hidden = false;
    document.getElementById("sumName").textContent = selected.name;
    document.getElementById("sumCert").value = certLevel(selected);
    document.getElementById("editCert").value = certLevel(selected);
    showSummary(selected.name);
    fillReqTable();
  }
  function showSummary(name) {
    var person = db.people.filter(function (p) { return p.name === name; })[0];
    if (!person) return;
    var s = statusOf(person);
    document.getElementById("sumStatus").textContent = s.status;
    document.getElementById("sumStatus").className = s.status === "Met" ? "ok" : s.status === "Short" ? "bad" : "warn";
    document.getElementById("sumExp").textContent = person.expDate || "Not set";
    var html = "<table><thead><tr><th class='left'>Category</th><th>Earned</th><th>Required</th><th>Status</th></tr></thead><tbody>";
    catsFor(person).forEach(function (c) {
      var earned = s.hours[c.key] || 0;
      var ok = earned >= c.need;
      html += "<tr><td class='left'>" + c.key + "</td><td>" + earned + "</td><td>" + c.need + "</td><td class='" + (ok ? "ok" : "bad") + "'>" + (ok ? "Met" : "Short") + "</td></tr>";
    });
    if (PEDS_NEED[certLevel(person)]) {
      var peds = s.hours.Pediatric || 0;
      var pedsNeed = PEDS_NEED[certLevel(person)];
      html += "<tr><td class='left'>Pediatric</td><td>" + peds + "</td><td>" + pedsNeed + "</td><td class='" + (peds >= pedsNeed ? "ok" : "bad") + "'>" + (peds >= pedsNeed ? "Met" : "Short") + "</td></tr>";
    }
    html += "</tbody></table>";
    document.getElementById("sumTable").innerHTML = html;
    var recs = db.records.filter(function (r) { return r.name === name; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    document.getElementById("recList").innerHTML = recs.map(function (r, i) {
      return "<div class='rec'>" +
        "<span>" + r.date + "</span> " +
        "<b>" + r.category + "</b> " +
        (r.course ? esc(r.course) + " " : "") +
        "<i>" + r.hours + " hrs</i> " +
        "<button onclick='editCourse(" + db.records.indexOf(r) + ")'>Edit</button> " +
        "<button onclick='deleteCourse(" + db.records.indexOf(r) + ")'>Delete</button>" +
        "</div>";
    }).join("") || "<p class='muted'>No training recorded yet.</p>";
  }
  function esc(s) { return String(s).replace(/&/g, "&").replace(/</g, "<").replace(/"/g, """); }
  document.getElementById("q").oninput = render;
  document.getElementById("statusFilter").onchange = render;
  document.getElementById("addClass").onclick = function () {
    if (!selected) return;
    var date = document.getElementById("newDate").value;
    var cat = document.getElementById("newCat").value;
    var hours = Number(document.getElementById("newHours").value);
    if (!date || !cat || !hours) { alert("Date, category, and hours are required."); return; }
    var pedsBox = document.getElementById("newPeds");
    var newRec = { name: selected.name, date: date, category: cat, standard: "KBEMS | " + cat + " | " + cat, hours: hours, course: document.getElementById("newCourse").value.trim(), pediatric: !!(pedsBox && pedsBox.checked) };
    if (isDuplicate(newRec)) { alert("An identical class (same course/topic and hours) is already on file for this person on that date."); return; }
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
  document.getElementById("importBtn").onclick = function () { document.getElementById("importFile").click(); };
  document.getElementById("importFile").onchange = function (ev) {
    var file = ev.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var imported = JSON.parse(reader.result);
        if (imported.people && imported.records) {
          db = imported;
          ensureCertLevels();
          rollExpirations();
          migrateCprToCardiology();
          save();
          render();
          alert("Imported.");
        } else alert("Invalid file.");
      } catch (e) { alert("Could not read file."); }
    };
    reader.readAsText(file);
  };
  document.getElementById("excelBtn").onclick = function () { document.getElementById("excelFile").click(); };
  document.getElementById("excelFile").onchange = function (ev) {
    var file = ev.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var imported = fromWorkbook(new Uint8Array(reader.result));
        db = imported;
        ensureCertLevels();
        rollExpirations();
        migrateCprToCardiology();
        save();
        render();
        alert("Excel imported. " + db.records.length + " training records loaded.");
      } catch (e) { alert("Could not read Excel: " + e.message); }
    };
    reader.readAsArrayBuffer(file);
  };
  document.getElementById("sumCert").onchange = function () {
    if (!selected) return;
    setCertLevel(selected.name, this.value);
    showSummary(selected.name);
    fillReqTable();
  };
  document.getElementById("editCert").onchange = function () {
    if (!selected) return;
    setCertLevel(selected.name, this.value);
    showSummary(selected.name);
    fillReqTable();
  };
  document.getElementById("editExp").onclick = function () {
    if (!selected) return;
    var date = prompt("Expiration date (YYYY-MM-DD):", selected.expDate || "");
    if (date === null) return;
    selected.expDate = date;
    save();
    showSummary(selected.name);
    render();
  };
  function editCourse(idx) {
    var r = db.records[idx];
    if (!r) return;
    var date = prompt("Date (YYYY-MM-DD):", r.date);
    if (date === null) return;
    var cat = prompt("Category:", r.category);
    if (cat === null) return;
    var hours = prompt("Hours:", r.hours);
    if (hours === null) return;
    var course = prompt("Course name:", r.course||"");
    if (course === null) return;
    r.date = date; r.category = cat; r.hours = Number(hours)||0; r.course = course;
    save();
    showSummary(selected.name);
  }
  function deleteCourse(idx) {
    if (!confirm("Delete this training record?")) return;
    db.records.splice(idx, 1);
    save();
    showSummary(selected.name);
    render();
  }
  window.editCourse = editCourse;
  window.deleteCourse = deleteCourse;

  // Load initial data
  var saved = loadSaved();
  if (saved) {
    db = saved;
    ensureCertLevels();
    rollExpirations();
    migrateCprToCardiology();
  }
  render();
})();