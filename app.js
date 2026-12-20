(function () {
  const q = document.getElementById("q");
  const tz = document.getElementById("tz");
  const out = document.getElementById("out");
  const err = document.getElementById("err");
  let last = null;

  function show() {
    const r = DueWhen.parseDue(q.value, { timeZone: tz.value });
    if (!r.ok) {
      out.hidden = true;
      err.hidden = false;
      err.textContent = r.reason;
      last = null;
      return;
    }
    err.hidden = true;
    out.hidden = false;
    document.getElementById("sh").textContent = r.shanghai;
    document.getElementById("utc").textContent = r.utc;
    const notes = [];
    if (r.dateOnly) notes.push("原文只写了日期，按当天 23:59 算");
    if (r.yearAssumed) notes.push("原文没写年份，按最近的将来日期算");
    if (r.zoneAssumed) notes.push("原文没写时区，按" + r.zoneLabel + "理解");
    else notes.push("原文时区：" + r.zoneLabel);
    document.getElementById("note").textContent = notes.join("；");
    last = r;
  }

  document.getElementById("go").addEventListener("click", show);
  q.addEventListener("keydown", function (ev) { if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) show(); });
  document.querySelectorAll(".ex").forEach(function (btn) {
    btn.addEventListener("click", function () { q.value = btn.textContent; show(); });
  });
  document.getElementById("ics").addEventListener("click", function () {
    if (!last) return;
    const blob = new Blob([DueWhen.icsFor(last, q.value.trim() || "截止")], { type: "text/calendar" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "due.ics";
    a.click();
    URL.revokeObjectURL(a.href);
  });
})();
