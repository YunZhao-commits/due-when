/* 把一句截止时间说明读成一个明确时刻。没写时区就标明是按所选时区理解的，不假装原文写了。 */
(function (root) {
  const ZONES = {
    shanghai: { id: "Asia/Shanghai", label: "上海" },
    utc: { id: "UTC", label: "UTC" },
    tokyo: { id: "Asia/Tokyo", label: "东京" },
    newyork: { id: "America/New_York", label: "纽约" },
    london: { id: "Europe/London", label: "伦敦" },
    losangeles: { id: "America/Los_Angeles", label: "洛杉矶" },
  };

  const ZONE_WORDS = [
    [/北京时间|中国时间|上海时间|china standard time|beijing time/i, "Asia/Shanghai", "北京时间"],
    [/东京时间|japan(?:ese)? time|\bjst\b/i, "Asia/Tokyo", "东京时间"],
    [/纽约时间|美东|eastern time|\b(?:et|est|edt)\b/i, "America/New_York", "美东时间"],
    [/伦敦时间|英国时间|\b(?:gmt|utc|bst)\b/i, "UTC", "UTC"],
    [/洛杉矶时间|美西|pacific time|\b(?:pt|pst|pdt)\b/i, "America/Los_Angeles", "美西时间"],
  ];

  function pad(n) { return String(n).padStart(2, "0"); }

  function zoneOffsetMs(utcMs, timeZone) {
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    });
    const parts = Object.fromEntries(fmt.formatToParts(new Date(utcMs)).map((p) => [p.type, p.value]));
    const asUTC = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
    return asUTC - utcMs;
  }

  function zonedLocalToUtc(y, m, d, hh, mm, timeZone) {
    let utc = Date.UTC(y, m - 1, d, hh, mm, 0);
    for (let i = 0; i < 3; i++) utc = Date.UTC(y, m - 1, d, hh, mm, 0) - zoneOffsetMs(utc, timeZone);
    return utc;
  }

  function findZone(text, fallbackId) {
    for (const [re, id, label] of ZONE_WORDS) {
      if (re.test(text)) return { id, label, assumed: false };
    }
    const hit = Object.values(ZONES).find((z) => z.id === fallbackId) || ZONES.shanghai;
    return { id: hit.id, label: hit.label, assumed: true };
  }

  function parseClock(text) {
    let m = text.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?/i);
    if (m) {
      let hh = +m[1];
      const mm = +m[2];
      const ap = (m[4] || "").toLowerCase();
      if (ap === "pm" && hh < 12) hh += 12;
      if (ap === "am" && hh === 12) hh = 0;
      if (hh > 23 || mm > 59) return null;
      return { hh, mm, dateOnly: false };
    }
    m = text.match(/(\d{1,2})\s*[点时](?:\s*(\d{1,2})\s*分?)?/);
    if (m) {
      const hh = +m[1], mm = m[2] ? +m[2] : 0;
      if (hh > 23 || mm > 59) return null;
      return { hh, mm, dateOnly: false };
    }
    return { hh: 23, mm: 59, dateOnly: true };
  }

  function parseDate(text, now) {
    let m = text.match(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]?/);
    if (m) return { y: +m[1], m: +m[2], d: +m[3], yearAssumed: false };
    m = text.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return { y: +m[1], m: +m[2], d: +m[3], yearAssumed: false };
    m = text.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]?/);
    if (m) {
      const month = +m[1], day = +m[2];
      let y = now.getFullYear();
      const candidate = new Date(y, month - 1, day, 23, 59);
      if (candidate < new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)) y += 1;
      return { y, m: month, d: day, yearAssumed: true };
    }
    const months = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
    m = text.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?/i);
    if (m) {
      const month = months[m[1].slice(0, 3).toLowerCase()];
      const day = +m[2];
      let y = m[3] ? +m[3] : now.getFullYear();
      let yearAssumed = !m[3];
      if (yearAssumed) {
        const candidate = new Date(y, month - 1, day, 23, 59);
        if (candidate < new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)) y += 1;
      }
      return { y, m: month, d: day, yearAssumed };
    }
    m = text.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
    if (m) {
      let a = +m[1], b = +m[2];
      if (a > 12 && b <= 12) { const t = a; a = b; b = t; }
      return { y: +m[3], m: a, d: b, yearAssumed: false };
    }
    return null;
  }

  function validDate(y, m, d) {
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }

  function parseDue(text, options) {
    const raw = String(text || "").trim();
    const now = options && options.now ? options.now : new Date();
    const fallback = (options && options.timeZone) || "Asia/Shanghai";
    if (!raw) return { ok: false, reason: "先写一句截止时间。" };
    const date = parseDate(raw, now);
    if (!date || !validDate(date.y, date.m, date.d)) return { ok: false, reason: "没读出日期。可以写成 2026年12月31日、2026-12-31 或 December 31, 2026。" };
    const clock = parseClock(raw);
    if (!clock) return { ok: false, reason: "时刻超出范围。" };
    const zone = findZone(raw, fallback);
    const utcMs = zonedLocalToUtc(date.y, date.m, date.d, clock.hh, clock.mm, zone.id);
    const shanghai = formatInZone(utcMs, "Asia/Shanghai");
    return {
      ok: true,
      input: raw,
      dateOnly: clock.dateOnly,
      yearAssumed: date.yearAssumed,
      zoneAssumed: zone.assumed,
      zoneLabel: zone.label,
      utc: new Date(utcMs).toISOString().replace(/\.\d{3}Z$/, "Z"),
      shanghai,
      local: formatInZone(utcMs, zone.id),
      utcMs,
    };
  }

  function formatInZone(utcMs, timeZone) {
    const fmt = new Intl.DateTimeFormat("zh-CN", {
      timeZone, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit",
    });
    const p = Object.fromEntries(fmt.formatToParts(new Date(utcMs)).map((x) => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
  }

  function icsFor(result, title) {
    const stamp = result.utc.replace(/[-:]/g, "");
    const name = String(title || "截止").replace(/[\r\n,;]/g, " ");
    return [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//due-when//ZH", "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:${stamp}@due-when`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${stamp}`,
      `SUMMARY:${name}`,
      "END:VEVENT", "END:VCALENDAR", "",
    ].join("\r\n");
  }

  const api = { parseDue, icsFor, ZONES };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.DueWhen = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
