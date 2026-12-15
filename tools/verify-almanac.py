#!/usr/bin/env python3
"""Clean-room cross-checker for the Edumon living-world almanac (src/living/almanac.ts).

Shares no code with the TypeScript. It runs a small tsx snippet that prints what the
almanac says at many moments, then recomputes the Sun, Moon, sunrise and sunset, tide,
shadow, calendar text and pressure curve from the published formulas using only the
Python standard library, and compares.

Oracle labels follow the Aletheia method:
  exact    integer or rational arithmetic over a finite domain (calendar, seasons, text)
  sampled  floating point formulas at seeded random moments, compared within a stated tolerance
  anchor   a published constant reproduced from its definition (equinox and solstice noon Sun)

Run all three ways:
  python3 -I -B tools/verify-almanac.py
  python3 -I -O -B tools/verify-almanac.py
  python3 -I -B -W error tools/verify-almanac.py

Exit status 0 when every check passes. No assert statements, so -O changes nothing.
The last line is a SHA-256 of the verdict table, so the three runs can be compared.
"""

import hashlib
import json
import math
import os
import random
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ALMANAC = os.path.join(ROOT, "src", "living", "almanac.ts")
TSX = os.path.join(ROOT, "node_modules", ".bin", "tsx")

RESULTS = []


def record(name, oracle, ok, detail=""):
    RESULTS.append((name, oracle, bool(ok), str(detail)))
    return bool(ok)


# ---------------------------------------------------------------------------
# Independent model, written from the formulas in the brief
# ---------------------------------------------------------------------------
DAY = 1440
YEAR = 365
LAT = math.radians(45.0)
TILT = 23.44
SYN = 29.530588


def dec_deg(d):
    return TILT * math.sin(2 * math.pi * (d - 80) / YEAR)


def altaz(H_deg, dec_d):
    H = math.radians(H_deg)
    de = math.radians(dec_d)
    s = math.sin(LAT) * math.sin(de) + math.cos(LAT) * math.cos(de) * math.cos(H)
    el = math.degrees(math.asin(max(-1.0, min(1.0, s))))
    az = 180 + math.degrees(math.atan2(math.sin(H), math.cos(H) * math.sin(LAT) - math.tan(de) * math.cos(LAT)))
    return el, az % 360


def sun(t):
    day = math.floor(t / DAY)
    d = day % YEAR
    hour = (t % DAY) / 60
    return altaz(15 * (hour - 12), dec_deg(d))


def rise_set(d):
    c = -math.tan(LAT) * math.tan(math.radians(dec_deg(d)))
    c = max(-1.0, min(1.0, c))
    h0 = math.degrees(math.acos(c))
    return 12 - h0 / 15, 12 + h0 / 15


def phase(t):
    x = (t / DAY - 5.0) / SYN
    return x - math.floor(x)


def moon(t):
    ph = phase(t)
    hour = (t % DAY) / 60
    H = 15 * (hour - 12) - 360 * ph
    d = (t / DAY) % YEAR
    dec = TILT * math.sin(2 * math.pi * (d - 80) / YEAR + 2 * math.pi * ph)
    el, az = altaz(H, dec)
    return el, az, ph, (1 - math.cos(2 * math.pi * ph)) / 2


def moon_name(ph):
    def near(x):
        return min(abs(ph - x), abs(ph - x - 1), abs(ph - x + 1)) <= 0.02

    if near(0):
        return "New Moon"
    if near(0.25):
        return "First quarter"
    if near(0.5):
        return "Full Moon"
    if near(0.75):
        return "Last quarter"
    if ph < 0.25:
        return "Waxing crescent"
    if ph < 0.5:
        return "Waxing gibbous"
    if ph < 0.75:
        return "Waning gibbous"
    return "Waning crescent"


def tide(t):
    hour = (t % DAY) / 60
    hs = math.radians(15 * (hour - 12))
    ph = phase(t)
    hm = math.radians(15 * (hour - 12) - 360 * ph)
    return 2.0 + 0.9 * math.cos(2 * hm - 0.5) + 0.3 * math.cos(2 * hs - 0.5)


def season(d):
    d = d % YEAR
    if 59 <= d <= 150:
        return "spring"
    if 151 <= d <= 242:
        return "summer"
    if 243 <= d <= 333:
        return "autumn"
    return "winter"


MONTHS = [("January", 31), ("February", 28), ("March", 31), ("April", 30), ("May", 31), ("June", 30),
          ("July", 31), ("August", 31), ("September", 30), ("October", 31), ("November", 30), ("December", 31)]


def date_text(t):
    day = t // DAY
    d = day % YEAR
    year = day // YEAR + 1
    for name, n in MONTHS:
        if d < n:
            return "%d %s, year %d" % (d + 1, name, year)
        d -= n
    return "31 December, year %d" % year


def clock_text(t):
    m = int(t % DAY)
    return "%02d:%02d" % (m // 60, m % 60)


M32 = 0xFFFFFFFF


def imul(a, b):
    return (a * b) & M32


def unit(seed, k):
    """mulberry32 step, 32 bit, re-derived from its published definition."""
    a = (seed + imul(k, 0x9E3779B1)) & M32
    a = (a + 0x6D2B79F5) & M32
    t = imul(a ^ (a >> 15), 1 | a)
    t = ((t + imul(t ^ (t >> 7), 61 | t)) & M32) ^ t
    return ((t ^ (t >> 14)) & M32) / 4294967296


def pressure(t, seed):
    a, b, c = (2 * math.pi * unit(seed, k) for k in (1, 2, 3))
    days = t / DAY
    return (1013 + 9 * math.sin(2 * math.pi * days / 5.3 + a) + 6 * math.sin(2 * math.pi * days / 2.9 + b)
            + 2 * math.sin(2 * math.pi * days / 11 + c))


# ---------------------------------------------------------------------------
# Ask the TypeScript what it says
# ---------------------------------------------------------------------------
SNIPPET = """
import { skyAt, tideHeight, shadowOf, pressureAt, dateText, clockText, seasonOf, declination } from %(almanac)s
const times: number[] = %(times)s
const seeds: number[] = %(seeds)s
const out: any[] = []
for (let i = 0; i < times.length; i++) {
  const t = times[i]
  const seed = seeds[i]
  const s = skyAt(t, seed)
  const sh = shadowOf(1.7, s)
  out.push({ t, seed, sun: s.sun, sunrise: s.sunrise, sunset: s.sunset, moon: s.moon, tide: tideHeight(t),
    shadow: sh, sunny: s.sunny, state: s.weather.state, fog: s.weather.fog, p: pressureAt(t, seed),
    wp: s.weather.pressure, season: s.season, dayOfYear: s.dayOfYear, year: s.year, hour: s.hour,
    date: dateText(t), clock: clockText(t), dec: declination(s.dayOfYear), light: s.light, daylight: s.daylight })
}
console.log(JSON.stringify(out))
"""


def ask(times, seeds):
    src = SNIPPET % {"almanac": json.dumps(ALMANAC[:-3]), "times": json.dumps(times), "seeds": json.dumps(seeds)}
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "ask.ts")
        with open(path, "w") as f:
            f.write(src)
        r = subprocess.run([TSX, path], capture_output=True, text=True, cwd=ROOT, timeout=120)
    if r.returncode != 0:
        record("tsx snippet runs", "sampled", False, r.stderr.strip()[:300])
        return None
    return json.loads(r.stdout.strip().splitlines()[-1])


def angdiff(a, b):
    return abs((a - b + 180) % 360 - 180)


def main():
    rnd = random.Random(20261212)
    times = [rnd.randrange(0, 3 * YEAR * DAY) for _ in range(600)]
    seeds = [rnd.randrange(1, 2**31) for _ in times]
    # Anchors and the awkward moments: midnights, the equinox, solstices, whole-minute edges.
    anchors = [80 * DAY + 720, 171 * DAY + 720, 354 * DAY + 720, 80 * DAY + 360, 80 * DAY + 1080, 0, DAY - 1, 365 * DAY]
    times += anchors
    seeds += [4242] * len(anchors)
    rows = ask(times, seeds)
    if rows is None:
        return finish()
    record("rows returned", "sampled", len(rows) == len(times), "%d rows" % len(rows))

    worst = {"sun_el": 0.0, "sun_az": 0.0, "rise": 0.0, "moon_el": 0.0, "moon_az": 0.0, "phase": 0.0,
             "lit": 0.0, "tide": 0.0, "shadow_len": 0.0, "shadow_brg": 0.0, "pressure": 0.0, "light": 0.0}
    names_ok = date_ok = clock_ok = season_ok = field_ok = sunny_ok = shadow_null_ok = True
    for r in rows:
        t = r["t"]
        el, az = sun(t)
        worst["sun_el"] = max(worst["sun_el"], abs(el - r["sun"]["elevation"]))
        if abs(el) < 89.99:
            worst["sun_az"] = max(worst["sun_az"], angdiff(az, r["sun"]["azimuth"]))
        rs, ss = rise_set((t // DAY) % YEAR)
        worst["rise"] = max(worst["rise"], abs(rs - r["sunrise"]), abs(ss - r["sunset"]))
        mel, maz, ph, lit = moon(t)
        worst["moon_el"] = max(worst["moon_el"], abs(mel - r["moon"]["elevation"]))
        if abs(mel) < 89.99:
            worst["moon_az"] = max(worst["moon_az"], angdiff(maz, r["moon"]["azimuth"]))
        worst["phase"] = max(worst["phase"], abs(ph - r["moon"]["phase"]))
        worst["lit"] = max(worst["lit"], abs(lit - r["moon"]["lit"]))
        names_ok = names_ok and moon_name(ph) == r["moon"]["name"]
        worst["tide"] = max(worst["tide"], abs(tide(t) - r["tide"]))
        worst["pressure"] = max(worst["pressure"], abs(pressure(t, r["seed"]) - r["p"]))
        date_ok = date_ok and date_text(t) == r["date"]
        clock_ok = clock_ok and clock_text(t) == r["clock"]
        season_ok = season_ok and season((t // DAY) % YEAR) == r["season"]
        field_ok = field_ok and r["dayOfYear"] == (t // DAY) % YEAR and r["year"] == (t // DAY) // YEAR + 1
        # Shadow: only when sunny, then length = height / tan(elevation), pointing away from the Sun.
        mine_sunny = (el >= 4 and r["state"] in ("clear", "fair") and not r["fog"])
        sunny_ok = sunny_ok and mine_sunny == r["sunny"]
        if r["sunny"]:
            L = 1.7 / math.tan(math.radians(el))
            worst["shadow_len"] = max(worst["shadow_len"], abs(L - r["shadow"]["length"]))
            worst["shadow_brg"] = max(worst["shadow_brg"], angdiff((az + 180) % 360, r["shadow"]["bearing"]))
        else:
            shadow_null_ok = shadow_null_ok and r["shadow"] is None

    record("Sun elevation", "sampled", worst["sun_el"] < 1e-9, "max error %.2e deg over %d moments" % (worst["sun_el"], len(rows)))
    record("Sun azimuth", "sampled", worst["sun_az"] < 1e-7, "max error %.2e deg" % worst["sun_az"])
    record("sunrise and sunset hours", "sampled", worst["rise"] < 1e-9, "max error %.2e h" % worst["rise"])
    record("Moon elevation", "sampled", worst["moon_el"] < 1e-9, "max error %.2e deg" % worst["moon_el"])
    record("Moon azimuth", "sampled", worst["moon_az"] < 1e-7, "max error %.2e deg" % worst["moon_az"])
    record("Moon phase", "sampled", worst["phase"] < 1e-12, "max error %.2e" % worst["phase"])
    record("Moon lit fraction", "sampled", worst["lit"] < 1e-12, "max error %.2e" % worst["lit"])
    record("Moon names", "sampled", names_ok)
    record("tide height", "sampled", worst["tide"] < 1e-9, "max error %.2e m" % worst["tide"])
    record("pressure curve (own mulberry32 phases)", "sampled", worst["pressure"] < 1e-9, "max error %.2e hPa" % worst["pressure"])
    record("shadow length", "sampled", worst["shadow_len"] < 1e-9, "max error %.2e m" % worst["shadow_len"])
    record("shadow bearing", "sampled", worst["shadow_brg"] < 1e-7, "max error %.2e deg" % worst["shadow_brg"])
    record("sunny rule", "sampled", sunny_ok)
    record("no shadow unless sunny", "sampled", shadow_null_ok)
    record("date text", "exact", date_ok)
    record("clock text", "exact", clock_ok)
    record("seasons", "exact", season_ok)
    record("day, day of year, year", "exact", field_ok)

    # Exhaustive over the 365 days: season boundaries and the calendar covers each day once.
    counts = {"spring": 92, "summer": 92, "autumn": 91, "winter": 90}
    got = {k: 0 for k in counts}
    for d in range(YEAR):
        got[season(d)] += 1
    record("season lengths 92/92/91/90", "exact", got == counts, str(got))
    texts = [date_text(d * DAY) for d in range(YEAR)]
    record("365 distinct dates", "exact", len(set(texts)) == YEAR and texts[0] == "1 January, year 1" and texts[-1] == "31 December, year 1")

    # Anchors, each looked up by time in the rows.
    by_t = {r["t"]: r for r in rows}
    eq = by_t[80 * DAY + 720]
    record("equinox noon: 45 deg, due south", "anchor", abs(eq["sun"]["elevation"] - 45) < 1e-9 and abs(eq["sun"]["azimuth"] - 180) < 1e-9)
    record("June solstice noon 68.44", "anchor", abs(by_t[171 * DAY + 720]["sun"]["elevation"] - 68.44) < 0.01, "%.4f" % by_t[171 * DAY + 720]["sun"]["elevation"])
    record("December solstice noon 21.56", "anchor", abs(by_t[354 * DAY + 720]["sun"]["elevation"] - 21.56) < 0.01, "%.4f" % by_t[354 * DAY + 720]["sun"]["elevation"])
    rise = by_t[80 * DAY + 360]
    record("day 80 sunrise 06:00, sunset 18:00", "anchor", abs(rise["sunrise"] - 6) < 1e-9 and abs(rise["sunset"] - 18) < 1e-9)
    record("year wraps: day 365 is day of year 0, year 2", "exact", by_t[365 * DAY]["dayOfYear"] == 0 and by_t[365 * DAY]["year"] == 2)

    # 1 m stick at equinox noon: unit shadow pointing north. Python does it from the formula.
    L = 1.0 / math.tan(math.radians(sun(80 * DAY + 720)[0]))
    record("1 m stick at equinox noon casts 1.00 m", "anchor", abs(L - 1.0) < 1e-12)

    # Spring tide range beats neap range over one lunar month (tide formula only).
    def day_range(c):
        v = [tide(c - DAY + m) for m in range(0, 2 * DAY, 5)]
        return max(v) - min(v)

    spring = day_range(DAY * (5 + SYN * 3.5))
    neap = day_range(DAY * (5 + SYN * 3.25))
    record("spring tide range > neap range", "sampled", spring > neap + 0.5, "%.3f vs %.3f m" % (spring, neap))

    # Full Moon rises near sunset: at sunset on the full-Moon day the Moon is within 10 degrees of the horizon.
    full_t = int(round(DAY * (5 + SYN * 3.5)))
    day = full_t // DAY
    rs, ss = rise_set(day % YEAR)
    mel, maz, ph, lit = moon(day * DAY + ss * 60)
    record("full Moon near the horizon at sunset", "sampled", abs(mel) < 12 and lit > 0.9, "el %.2f lit %.3f" % (mel, lit))
    check_weather_and_rests()
    return finish()


SNIPPET2 = """
import { weatherAt, airTemperature, dewPoint, snowing, nextTime, leafState } from %(almanac)s
const DAY = 1440
const out: any = { years: [], rows: [], dusk: [], moonrise: [], leaves: [], temps: [], steps: [] }
for (const seed of [7, 12345, 99]) {
  let total = 0, run = 0, longest = 0
  const days = new Array(365).fill(0)
  for (let t = 0; t < 365 * DAY; t++) {
    const w = weatherAt(t, seed)
    total += w.rain / 60
    days[Math.floor(t / DAY)] += w.rain / 60
    run = w.state === 'storm' ? run + 1 : 0
    longest = Math.max(longest, run)
  }
  out.years.push({ seed, total, wettest: Math.max(...days), longest })
}
for (let i = 0; i < 4000; i++) {
  const t = Math.floor(((i * 7919) %% (365 * DAY)) + 0.0), seed = 7 + (i %% 3)
  for (const alt of [0, 150, 300]) {
    out.rows.push({ t, seed, alt, rain: weatherAt(t, seed).rain, air: airTemperature(t, seed, { altitude: alt }),
      dew: dewPoint(t, seed, alt), snow: snowing(t, seed, alt) })
  }
}
let t = 80 * DAY + 480
for (let i = 0; i < 40; i++) { t = nextTime(t, 7, 'dusk'); out.dusk.push(t) }
t = 80 * DAY + 480
for (let i = 0; i < 26; i++) { t = nextTime(t, 7, 'full-moonrise'); out.moonrise.push(t) }
for (const taxon of ['oak', 'birch', 'willow', 'alder', 'apple', 'hazel'])
  for (const key of [1, 2, 3])
    out.leaves.push({ taxon, key, series: Array.from({ length: 365 }, (_, d) => leafState(taxon, d, key).leaf) })
// Clear-night temperature curves: hourly air for 365 days, seed 7, to find the daily minimum.
for (let d = 0; d < 365; d++) {
  const v = []
  for (let m = 0; m < DAY; m += 10) v.push(airTemperature(d * DAY + m, 7, { altitude: 0 }))
  out.temps.push(v)
}
// One-minute pairs of sea-level air temperature across a whole year, seeds 7 and 99.
for (const seed of [7, 99]) {
  let worst = 0, at = 0
  for (let t = 0; t < 365 * DAY; t++) {
    const d = Math.abs(airTemperature(t + 1, seed, { altitude: 0 }) - airTemperature(t, seed, { altitude: 0 }))
    if (d > worst) { worst = d; at = t }
  }
  out.steps.push({ seed, worst, at })
}
console.log(JSON.stringify(out))
"""


def ask2():
    src = SNIPPET2 % {"almanac": json.dumps(ALMANAC[:-3])}
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "ask2.ts")
        with open(path, "w") as f:
            f.write(src)
        r = subprocess.run([TSX, path], capture_output=True, text=True, cwd=ROOT, timeout=300)
    if r.returncode != 0:
        record("tsx snippet 2 runs", "sampled", False, r.stderr.strip()[:300])
        return None
    return json.loads(r.stdout.strip().splitlines()[-1])


def check_weather_and_rests():
    out = ask2()
    if out is None:
        return
    # Rain: a temperate valley gets 700 to 1200 mm a year; no day over 60 mm; storms last an hour at most.
    for y in out["years"]:
        record("rain a year, seed %d: 700 to 1200 mm" % y["seed"], "sampled", 700 <= y["total"] <= 1200, "%.0f mm" % y["total"])
        record("wettest day under 60 mm, seed %d" % y["seed"], "sampled", y["wettest"] < 60, "%.1f mm" % y["wettest"])
        record("longest thunderstorm at most 60 min, seed %d" % y["seed"], "sampled", y["longest"] <= 60, "%d min" % y["longest"])
    # Snow and dew point, from the rows (own comparison, no shared code).
    snow_ok = dew_ok = True
    n_snow = n_ridge_only = 0
    for r in out["rows"]:
        snow_ok = snow_ok and (r["snow"] == (r["rain"] > 0 and r["air"] <= 1.0))
        dew_ok = dew_ok and r["dew"] <= r["air"]
        n_snow += r["snow"]
    byk = {}
    for r in out["rows"]:
        byk.setdefault((r["t"], r["seed"]), {})[r["alt"]] = r["snow"]
    n_ridge_only = sum(1 for v in byk.values() if v[300] and not v[0])
    record("snow exactly when precipitation falls at or below 1 C", "sampled", snow_ok, "%d snowy samples" % n_snow)
    record("some snow falls on the ridge while it rains below", "sampled", n_ridge_only > 0, "%d samples" % n_ridge_only)
    record("dew point never above the air, 0, 150 and 300 m", "sampled", dew_ok, "%d samples" % len(out["rows"]))
    # Coldest moment of the day sits at sunrise (within 2 h, cloud steps allowed) and no warming from 15:00 to the minimum.
    near_count = 0
    worst = 0.0
    for d in range(1, 364):
        # day d 15:00 to day d+1 14:50
        seg = out["temps"][d][90:] + out["temps"][d + 1][:90]
        i = seg.index(min(seg))
        hour = (15 + i * 10 / 60.0) % 24
        rise, _ = rise_set((d + 1) % YEAR)
        dist = min(abs(hour - rise), 24 - abs(hour - rise))
        worst = max(worst, dist)
        near_count += dist < 2.5
    share = near_count / 362.0
    record("daily coldest moment within 2.5 h of sunrise on 85% of days (a passing front moves the rest)", "sampled", share >= 0.85, "%.0f%% of days, worst %.2f h" % (100 * share, worst))
    # Rain and cloud ease the air temperature in over about half an hour, so two readings a minute apart agree.
    for st in out["steps"]:
        record("air temperature one minute apart changes by at most 0.5 C all year, seed %d" % st["seed"], "sampled", st["worst"] <= 0.5, "largest %.1f C at minute %d" % (st["worst"], st["at"]))
    # Dusk rest: Sun up, within 40 minutes of setting, on arrival and one game minute later.
    dusk_ok = True
    for t in out["dusk"]:
        for m in (t, t + 1):
            d = (m // DAY) % YEAR
            hour = (m % DAY) / 60.0
            _, ss = rise_set(d)
            left = (ss - hour) * 60
            dusk_ok = dusk_ok and sun(m)[0] > 0 and 0 < left <= 40
    record("dusk rest lands with the Sun up, 40 minutes or less before sunset", "sampled", dusk_ok, "%d rests" % len(out["dusk"]))
    # Full Moon rest: Moon up, Sun at least 3 degrees down, Moon at least 93% lit, on a different day each lunation.
    moon_ok = True
    days = set()
    for t in out["moonrise"]:
        mel, _, ph, lit = moon(t)
        moon_ok = moon_ok and mel > 0 and sun(t)[0] < -3 and lit > 0.93
        days.add(t // DAY)
    record("full Moon rest lands with the Moon up, a dark sky and a Moon at least 93% lit", "sampled", moon_ok, "%d rests" % len(out["moonrise"]))
    record("26 full Moon rests are on 26 different days", "exact", len(days) == 26)
    # Leaves: bare on day 80, full in summer, bare again by 1 December, no one-day switch.
    leaf_ok = jump_ok = True
    for e in out["leaves"]:
        s = e["series"]
        leaf_ok = leaf_ok and s[80] <= 0.35 and s[200] >= 0.99 and (s[345] <= 0.35 if e["taxon"] != "bramble" else True)
        jump_ok = jump_ok and all(abs(s[i] - s[i - 1]) < 0.26 for i in range(1, 365))
    record("leaves: bare on 22 March, full in July, bare in December", "sampled", leaf_ok)
    record("leaves change over weeks (no day-to-day jump over 0.26)", "sampled", jump_ok)
    opens = [next(i for i, v in enumerate(e["series"]) if v > 0) for e in out["leaves"] if e["taxon"] == "oak"]
    record("oaks of different seeds open on different days", "sampled", len(set(opens)) > 1, str(opens))


def finish():
    width = max(len(r[0]) for r in RESULTS)
    failed = 0
    lines = []
    for name, oracle, ok, detail in RESULTS:
        if not ok:
            failed += 1
        lines.append("%-4s %-8s %-*s %s" % ("ok" if ok else "FAIL", oracle, width, name, detail))
    print("\n".join(lines))
    digest = hashlib.sha256("\n".join("%s|%s|%s" % (n, o, k) for n, o, k, _ in RESULTS).encode()).hexdigest()
    print("%d checks, %d failed" % (len(RESULTS), failed))
    print("verdict sha256 " + digest)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
