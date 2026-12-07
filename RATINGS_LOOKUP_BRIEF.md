# Hurghada resorts: rating lookup brief

> **Generated:** 2026-12-07 from `src/data/resorts_master.json` (100 resorts, the full dashboard list).
> **Purpose:** collect **HolidayCheck** ratings (main goal) and **Tripadvisor** ratings (secondary) for every resort, each matched to the exact property below.

---

## 1. Context

A mobile dashboard ranks 100 beach resorts on the Egyptian Red Sea coast, from El Gouna in the north to Safaga in the south. Each resort comes from an **OpenStreetMap (OSM) object** and has a fixed ID (`hrg-001` … `hrg-100`). The dashboard combines guest ratings from Google, HolidayCheck and Tripadvisor into one score.

- HolidayCheck uses a **1–6 scale** (6 = best) and also shows a recommendation rate (%).
- Tripadvisor uses a **1–5 scale**.
- Right now **0 of 100** resorts have a HolidayCheck or Tripadvisor rating.
- **Wrong-hotel matches are the biggest risk.** Many resorts here share brand names (Albatros, Jaz, Steigenberger, Sunrise, Three Corners, Golden 5, Rixos …), have sister properties next door, or were renamed. **A missing value is better than a wrong one.**

### How to identify a resort

Each resort is defined by **its coordinates, not its name.** A listing counts as a match only if:
1. its location/map pin is **within about 300 m** of the coordinates given, **and**
2. its name is the same property: identical, a known alias (column *Aliases*), or a clear rebrand of it, **and**
3. it is **not** one of the neighbouring resorts listed under *Nearby resorts in this list* (those are separate entries).

If several listings fit, or the only fit is a sister property (for example "… Beach" vs "… Palace", "… Resort" vs "… Village"), record the resort as **unmatched**.

---

## 2. Prompt (copy everything between the lines)

---

**Task.** For every resort in the table in section 3, find its **HolidayCheck** hotel page (holidaycheck.de, .at or .ch) and its **Tripadvisor** hotel page, and record the rating shown on each page.

**Rules**
1. **Identify by location.** Accept a listing only if its address/map pin is within ~300 m of the given lat/lng **and** the name is the same property or a listed alias. Use the Google Maps and OSM links to see where the resort is.
2. **Do not mix up neighbours or sister hotels.** The column *Nearby resorts in this list* names other resorts that are separate entries; never give one of them the same listing.
3. **Only use numbers you actually saw** on the platform's own hotel page, or in a search result snippet that clearly comes from that page. **Never estimate, round, convert scales or fill gaps from memory.** If you cannot see a number, leave it `null`.
4. **Record the source**: the exact hotel page URL and the name the platform shows for the hotel.
5. **Record how you saw it** in `seen_via`: `"page"` (you opened the hotel page) or `"snippet"` (search result only).
6. **Confidence**: `"high"` = name and location both confirmed; `"medium"` = name matches but the location is not shown on the listing; `"low"` = anything weaker. Do not report low-confidence matches as values: put them under `unmatched` with a reason.
7. **Scales**: HolidayCheck rating is x.x out of 6; also record the number of reviews and the recommendation rate (%) if shown. Tripadvisor rating is x.x out of 5, with the number of reviews.
8. **Do not skip resorts.** Every ID from hrg-001 to hrg-100 must appear exactly once, either under `results` or under `unmatched`.
9. Work in batches of 10–20 if needed, but keep the same output format, and finish with the full list.

**Output.** Return **one JSON code block** in exactly this shape, and nothing else:

```json
{
  "checked_at": "YYYY-MM-DD",
  "results": {
    "hrg-001": {
      "osm_ref": "way/752990050",
      "holidaycheck": {
        "rating": 5.4,
        "count": 312,
        "recommend_pct": 92,
        "url": "https://www.holidaycheck.de/hi/...",
        "listed_name": "Casa Cook El Gouna",
        "seen_via": "page",
        "confidence": "high"
      },
      "tripadvisor": {
        "rating": 4.5,
        "count": 1204,
        "url": "https://www.tripadvisor.com/Hotel_Review-d...",
        "listed_name": "Casa Cook El Gouna",
        "seen_via": "snippet",
        "confidence": "medium"
      }
    }
  },
  "unmatched": {
    "hrg-053": { "platform": "holidaycheck", "reason": "Only Golden 5 Diamond / Emerald found; no City listing at this location" }
  }
}
```

(The figures above are placeholders that show the format, not real data.)

If you find only one platform for a resort, put that platform under `results` with the other as `null`, and add an `unmatched` note for the missing one. When a resort has entries in both, use the key `"hrg-0xx:holidaycheck"` or `"hrg-0xx:tripadvisor"` in `unmatched`.

---

## 3. Resort list (100)

Columns: **ID** · **Name** (OSM) · **Zone** · **★** (OSM stars, may be missing) · **Coordinates** · **Map links** · **Aliases** (name variants seen at booking sites) · **Known Tripadvisor page** (found earlier; still check it) · **Nearby resorts in this list** (≤ 400 m, separate entries, do not confuse).

| ID | Name | Zone | ★ | Lat, Lng | Maps | Aliases | Known Tripadvisor page | Nearby resorts in this list |
|---|---|---|---|---|---|---|---|---|
| hrg-001 | **Casa Cook El Gouna** | El Gouna | 5 | 27.42499, 33.66729 | [Google](https://www.google.com/maps/search/?api=1&query=27.42499,33.66729) · [OSM](https://www.openstreetmap.org/way/752990050) |  | [link](https://www.tripadvisor.com/Hotel_Review-d18976671.html) |  |
| hrg-002 | **DoubleTree by Hilton Mangroovy El Gouna Resort** | El Gouna | 5 | 27.41561, 33.67217 | [Google](https://www.google.com/maps/search/?api=1&query=27.41561,33.67217) · [OSM](https://www.openstreetmap.org/node/13260209996) |  |  |  |
| hrg-003 | **Three Corners Ocean View** | El Gouna | 4 | 27.40738, 33.67761 | [Google](https://www.google.com/maps/search/?api=1&query=27.40738,33.67761) · [OSM](https://www.openstreetmap.org/way/258689867) |  | [link](https://www.tripadvisor.com/Hotel_Review-d580711.html) | hrg-004 Sheraton Miramar Resort El Gouna (292 m) |
| hrg-004 | **Sheraton Miramar Resort El Gouna** | El Gouna | 5 | 27.40478, 33.67802 | [Google](https://www.google.com/maps/search/?api=1&query=27.40478,33.67802) · [OSM](https://www.openstreetmap.org/node/493161457) |  |  | hrg-003 Three Corners Ocean View (292 m) |
| hrg-005 | **Mövenpick Resort & Spa** | El Gouna | – | 27.39433, 33.68475 | [Google](https://www.google.com/maps/search/?api=1&query=27.39433,33.68475) · [OSM](https://www.openstreetmap.org/way/1381240491) |  | [link](https://www.tripadvisor.com/Hotel_Review-d607471) |  |
| hrg-006 | **Labranda Club Paradisio** | El Gouna | 4 | 27.38605, 33.68289 | [Google](https://www.google.com/maps/search/?api=1&query=27.38605,33.68289) · [OSM](https://www.openstreetmap.org/node/493160294) |  | [link](https://www.tripadvisor.com/Hotel_Review-d668305.html) |  |
| hrg-007 | **Three Corners Sunny Beach** | Hurghada North | 4 | 27.31844, 33.70883 | [Google](https://www.google.com/maps/search/?api=1&query=27.31844,33.70883) · [OSM](https://www.openstreetmap.org/way/171504386) |  |  | hrg-008 Selena Bay beach resort (210 m) |
| hrg-008 | **Selena Bay beach resort** | Hurghada North | – | 27.31734, 33.71055 | [Google](https://www.google.com/maps/search/?api=1&query=27.31734,33.71055) · [OSM](https://www.openstreetmap.org/way/761701735) |  |  | hrg-007 Three Corners Sunny Beach (210 m) |
| hrg-009 | **Rewaya Inn Resort** | Hurghada North | 5 | 27.31415, 33.71371 | [Google](https://www.google.com/maps/search/?api=1&query=27.31415,33.71371) · [OSM](https://www.openstreetmap.org/way/99905044) |  |  | hrg-010 Rewaya Majestic Resort (211 m) |
| hrg-010 | **Rewaya Majestic Resort** | Hurghada North | 5 | 27.31282, 33.71523 | [Google](https://www.google.com/maps/search/?api=1&query=27.31282,33.71523) · [OSM](https://www.openstreetmap.org/way/99905048) |  | [link](https://www.tripadvisor.com/Hotel_Review-d33306408.html) | hrg-009 Rewaya Inn Resort (211 m); hrg-011 Golden Beach Resort (308 m) |
| hrg-011 | **Golden Beach Resort** | Hurghada North | – | 27.31184, 33.71813 | [Google](https://www.google.com/maps/search/?api=1&query=27.31184,33.71813) · [OSM](https://www.openstreetmap.org/way/99905056) | ex Movie Gate | [link](https://www.tripadvisor.com/Hotel_Review-d594626.html) | hrg-010 Rewaya Majestic Resort (308 m) |
| hrg-012 | **Bellagio Beach Resort and Spa** | Hurghada North | – | 27.30964, 33.72217 | [Google](https://www.google.com/maps/search/?api=1&query=27.30964,33.72217) · [OSM](https://www.openstreetmap.org/way/171504392) |  | [link](https://www.tripadvisor.com/Hotel_Review-d1065229.html) | hrg-013 SUNRISE Alora Aqua Park Resort (359 m) |
| hrg-013 | **SUNRISE Alora Aqua Park Resort** | Hurghada North | 5 | 27.30731, 33.72467 | [Google](https://www.google.com/maps/search/?api=1&query=27.30731,33.72467) · [OSM](https://www.openstreetmap.org/way/666242436) |  | [link](https://www.tripadvisor.com/Hotel_Review-d32881585.html) | hrg-012 Bellagio Beach Resort and Spa (359 m); hrg-014 SUNRISE Azalea Aqua Park Resort (309 m) |
| hrg-014 | **SUNRISE Azalea Aqua Park Resort** | Hurghada North | – | 27.30646, 33.72764 | [Google](https://www.google.com/maps/search/?api=1&query=27.30646,33.72764) · [OSM](https://www.openstreetmap.org/way/171504380) |  | [link](https://www.tripadvisor.com/Hotel_Review-d33122704.html) | hrg-013 SUNRISE Alora Aqua Park Resort (309 m) |
| hrg-015 | **Nefertiti Aqua Park Beach Resort** | Hurghada North | 3 | 27.27168, 33.78858 | [Google](https://www.google.com/maps/search/?api=1&query=27.27168,33.78858) · [OSM](https://www.openstreetmap.org/way/99870845) |  |  |  |
| hrg-016 | **Sea Star Beau Rivage Hotel** | Hurghada North | 4 | 27.26623, 33.80568 | [Google](https://www.google.com/maps/search/?api=1&query=27.26623,33.80568) · [OSM](https://www.openstreetmap.org/way/99870856) |  | [link](https://www.tripadvisor.com/Hotel_Review-d316684) |  |
| hrg-017 | **Shedwan Golden Beach Hotel** | Hurghada North | – | 27.26115, 33.81654 | [Google](https://www.google.com/maps/search/?api=1&query=27.26115,33.81654) · [OSM](https://www.openstreetmap.org/way/99870842) |  |  |  |
| hrg-018 | **Hilton Hurghada Plaza** | Hurghada North | 5 | 27.25808, 33.83057 | [Google](https://www.google.com/maps/search/?api=1&query=27.25808,33.83057) · [OSM](https://www.openstreetmap.org/way/99870854) |  | [link](https://www.tripadvisor.com/Hotel_Review-d308117.html) | hrg-019 Ananea Hurghada (183 m) |
| hrg-019 | **Ananea Hurghada** | Hurghada North | 5 | 27.25771, 33.83237 | [Google](https://www.google.com/maps/search/?api=1&query=27.25771,33.83237) · [OSM](https://www.openstreetmap.org/way/99870848) |  |  | hrg-018 Hilton Hurghada Plaza (183 m) |
| hrg-020 | **Sunny Days El Palacio Resort & Spa** | Hurghada North | – | 27.24674, 33.84645 | [Google](https://www.google.com/maps/search/?api=1&query=27.24674,33.84645) · [OSM](https://www.openstreetmap.org/way/146215119) |  |  |  |
| hrg-021 | **Sunny Days Mirette Resort** | Hurghada North | – | 27.24449, 33.8403 | [Google](https://www.google.com/maps/search/?api=1&query=27.24449,33.8403) · [OSM](https://www.openstreetmap.org/way/99870838) | Sunny Days Mirette Family Resort |  | hrg-022 Zahbia Beach Resort (126 m) |
| hrg-022 | **Zahbia Beach Resort** | Hurghada North | – | 27.24338, 33.84056 | [Google](https://www.google.com/maps/search/?api=1&query=27.24338,33.84056) · [OSM](https://www.openstreetmap.org/way/99870835) |  |  | hrg-021 Sunny Days Mirette Resort (126 m) |
| hrg-023 | **Arabia Azur** | Hurghada North | 4 | 27.24213, 33.84611 | [Google](https://www.google.com/maps/search/?api=1&query=27.24213,33.84611) · [OSM](https://www.openstreetmap.org/way/30685556) |  | [link](https://www.tripadvisor.com/Hotel_Review-d651119) | hrg-024 Arabella Azur (225 m) |
| hrg-024 | **Arabella Azur** | Hurghada North | 4 | 27.24027, 33.847 | [Google](https://www.google.com/maps/search/?api=1&query=27.24027,33.847) · [OSM](https://www.openstreetmap.org/way/30685555) |  | [link](https://www.tripadvisor.com/Hotel_Review-d652945) | hrg-023 Arabia Azur (225 m) |
| hrg-025 | **Moreno Horizon Spa & Resort** | Hurghada North | 4 | 27.23646, 33.84789 | [Google](https://www.google.com/maps/search/?api=1&query=27.23646,33.84789) · [OSM](https://www.openstreetmap.org/way/99872508) |  | [link](https://www.tripadvisor.com/Hotel_Review-d27425616) |  |
| hrg-026 | **Regina Resort** | Hurghada Downtown | 4 | 27.21981, 33.83963 | [Google](https://www.google.com/maps/search/?api=1&query=27.21981,33.83963) · [OSM](https://www.openstreetmap.org/way/99799883) |  | [link](https://www.tripadvisor.com/Hotel_Review-d316682) | hrg-027 La Pacha Resort (129 m) |
| hrg-027 | **La Pacha Resort** | Hurghada Downtown | 4 | 27.21872, 33.84008 | [Google](https://www.google.com/maps/search/?api=1&query=27.21872,33.84008) · [OSM](https://www.openstreetmap.org/way/99799888) | Le Pacha Resort | [link](https://www.tripadvisor.com/Hotel_Review-d737017) | hrg-026 Regina Resort (129 m); hrg-028 Seagull Beach Resort (340 m) |
| hrg-028 | **Seagull Beach Resort** | Hurghada Downtown | – | 27.2158, 33.84109 | [Google](https://www.google.com/maps/search/?api=1&query=27.2158,33.84109) · [OSM](https://www.openstreetmap.org/way/99799889) |  |  | hrg-027 La Pacha Resort (340 m) |
| hrg-029 | **Old Vic Village Hotel** | Hurghada Downtown | – | 27.19448, 33.83966 | [Google](https://www.google.com/maps/search/?api=1&query=27.19448,33.83966) · [OSM](https://www.openstreetmap.org/way/171375107) |  |  |  |
| hrg-030 | **Serry Beach Resort** | Hurghada Downtown | 5 | 27.18688, 33.8324 | [Google](https://www.google.com/maps/search/?api=1&query=27.18688,33.8324) · [OSM](https://www.openstreetmap.org/way/99771290) |  | [link](https://www.tripadvisor.com/Hotel_Review-d25578083) | hrg-031 Siva Grand Beach (189 m) |
| hrg-031 | **Siva Grand Beach** | Hurghada Downtown | 4 | 27.18577, 33.83096 | [Google](https://www.google.com/maps/search/?api=1&query=27.18577,33.83096) · [OSM](https://www.openstreetmap.org/way/99771315) |  | [link](https://www.tripadvisor.com/Hotel_Review-d316685) | hrg-030 Serry Beach Resort (189 m); hrg-032 Giftun Azur Resort (331 m) |
| hrg-032 | **Giftun Azur Resort** | Hurghada Downtown | 3 | 27.18402, 33.82826 | [Google](https://www.google.com/maps/search/?api=1&query=27.18402,33.82826) · [OSM](https://www.openstreetmap.org/way/99771311) |  |  | hrg-031 Siva Grand Beach (331 m); hrg-033 Pickalbatros Blu Spa Resort (322 m) |
| hrg-033 | **Pickalbatros Blu Spa Resort** | Hurghada Downtown | – | 27.18189, 33.82607 | [Google](https://www.google.com/maps/search/?api=1&query=27.18189,33.82607) · [OSM](https://www.openstreetmap.org/way/99771306) |  |  | hrg-032 Giftun Azur Resort (322 m) |
| hrg-034 | **The Grand Hotel** | Hurghada Downtown | – | 27.17397, 33.82603 | [Google](https://www.google.com/maps/search/?api=1&query=27.17397,33.82603) · [OSM](https://www.openstreetmap.org/way/99756104) |  |  |  |
| hrg-035 | **Steigenberger Al Dau Beach** | Hurghada South | 5 | 27.16405, 33.8258 | [Google](https://www.google.com/maps/search/?api=1&query=27.16405,33.8258) · [OSM](https://www.openstreetmap.org/way/99756110) |  | [link](https://www.tripadvisor.com/Hotel_Review-d647102) | hrg-036 Steigenberger Aqua Magic (299 m) |
| hrg-036 | **Steigenberger Aqua Magic** | Hurghada South | 5 | 27.16283, 33.82311 | [Google](https://www.google.com/maps/search/?api=1&query=27.16283,33.82311) · [OSM](https://www.openstreetmap.org/way/99756099) |  | [link](https://www.tripadvisor.com/Hotel_Review-d1049226) | hrg-035 Steigenberger Al Dau Beach (299 m) |
| hrg-037 | **Swiss Inn Resort Hurghada** | Hurghada South | 5 | 27.1596, 33.82831 | [Google](https://www.google.com/maps/search/?api=1&query=27.1596,33.82831) · [OSM](https://www.openstreetmap.org/way/99756107) |  | [link](https://www.tripadvisor.com/Hotel_Review-d23033787) | hrg-038 JAZ Elite Casa Del Mar Beach (149 m); hrg-039 Gravity Hotel & Aqua Park Hurghada (253 m) |
| hrg-038 | **JAZ Elite Casa Del Mar Beach** | Hurghada South | 4 | 27.1584, 33.82765 | [Google](https://www.google.com/maps/search/?api=1&query=27.1584,33.82765) · [OSM](https://www.openstreetmap.org/way/99756101) |  | [link](https://www.tripadvisor.com/Hotel_Review-d23263857.html) | hrg-037 Swiss Inn Resort Hurghada (149 m); hrg-039 Gravity Hotel & Aqua Park Hurghada (178 m) |
| hrg-039 | **Gravity Hotel & Aqua Park Hurghada** | Hurghada South | – | 27.15744, 33.82909 | [Google](https://www.google.com/maps/search/?api=1&query=27.15744,33.82909) · [OSM](https://www.openstreetmap.org/way/99756105) | Gravity Hotel & Aqua Park (formerly Samra Bay) | [link](https://www.tripadvisor.com/Hotel_Review-d11915757) | hrg-037 Swiss Inn Resort Hurghada (253 m); hrg-038 JAZ Elite Casa Del Mar Beach (178 m) |
| hrg-040 | **Mercure** | Hurghada South | 4 | 27.13096, 33.82758 | [Google](https://www.google.com/maps/search/?api=1&query=27.13096,33.82758) · [OSM](https://www.openstreetmap.org/way/99750730) |  | [link](https://www.tripadvisor.com/Hotel_Review-d299638) |  |
| hrg-041 | **Beach Albatros Resort** | Hurghada South | 5 | 27.12228, 33.82796 | [Google](https://www.google.com/maps/search/?api=1&query=27.12228,33.82796) · [OSM](https://www.openstreetmap.org/way/95099260) |  | [link](https://www.tripadvisor.com/Hotel_Review-d557263) | hrg-042 Pickalbatros Palace Resort (231 m) |
| hrg-042 | **Pickalbatros Palace Resort** | Hurghada South | 5 | 27.12041, 33.82694 | [Google](https://www.google.com/maps/search/?api=1&query=27.12041,33.82694) · [OSM](https://www.openstreetmap.org/way/171496460) |  | [link](https://www.tripadvisor.com/Hotel_Review-d1157092) | hrg-041 Beach Albatros Resort (231 m) |
| hrg-043 | **SUNRISE Alma Bay Resort** | Hurghada South | 4 | 27.11643, 33.82614 | [Google](https://www.google.com/maps/search/?api=1&query=27.11643,33.82614) · [OSM](https://www.openstreetmap.org/way/99750710) |  |  |  |
| hrg-044 | **Titanic Royal** | Hurghada South | 5 | 27.11008, 33.82698 | [Google](https://www.google.com/maps/search/?api=1&query=27.11008,33.82698) · [OSM](https://www.openstreetmap.org/way/171496463) |  |  | hrg-045 Jasmin Village Hotel (327 m) |
| hrg-045 | **Jasmin Village Hotel** | Hurghada South | – | 27.10788, 33.82916 | [Google](https://www.google.com/maps/search/?api=1&query=27.10788,33.82916) · [OSM](https://www.openstreetmap.org/way/151935797) | Jasmine Village |  | hrg-044 Titanic Royal (327 m); hrg-046 Aladdin Beach Resort (181 m); hrg-047 Ali Baba Palace (351 m) |
| hrg-046 | **Aladdin Beach Resort** | Hurghada South | 4 | 27.10626, 33.82927 | [Google](https://www.google.com/maps/search/?api=1&query=27.10626,33.82927) · [OSM](https://www.openstreetmap.org/way/99750708) |  | [link](https://www.tripadvisor.com/Hotel_Review-d316672) | hrg-045 Jasmin Village Hotel (181 m); hrg-047 Ali Baba Palace (171 m) |
| hrg-047 | **Ali Baba Palace** | Hurghada South | 4 | 27.10473, 33.82919 | [Google](https://www.google.com/maps/search/?api=1&query=27.10473,33.82919) · [OSM](https://www.openstreetmap.org/way/99750726) |  | [link](https://www.tripadvisor.com/Hotel_Review-d316673) | hrg-045 Jasmin Village Hotel (351 m); hrg-046 Aladdin Beach Resort (171 m); hrg-048 Sunrise Crystal Bay Resort (274 m) |
| hrg-048 | **Sunrise Crystal Bay Resort** | Hurghada South | 5 | 27.10227, 33.82914 | [Google](https://www.google.com/maps/search/?api=1&query=27.10227,33.82914) · [OSM](https://www.openstreetmap.org/way/99750702) |  |  | hrg-047 Ali Baba Palace (274 m); hrg-049 Sentido Mamlouk Palace (133 m); hrg-050 Sunrise Select Garden Beach Resort & Spa (313 m) |
| hrg-049 | **Sentido Mamlouk Palace** | Hurghada South | 5 | 27.10112, 33.82951 | [Google](https://www.google.com/maps/search/?api=1&query=27.10112,33.82951) · [OSM](https://www.openstreetmap.org/way/99750727) |  | [link](https://www.tripadvisor.com/Hotel_Review-d739159) | hrg-048 Sunrise Crystal Bay Resort (133 m); hrg-050 Sunrise Select Garden Beach Resort & Spa (186 m) |
| hrg-050 | **Sunrise Select Garden Beach Resort & Spa** | Hurghada South | 5 | 27.09983, 33.8307 | [Google](https://www.google.com/maps/search/?api=1&query=27.09983,33.8307) · [OSM](https://www.openstreetmap.org/way/99750717) |  | [link](https://www.tripadvisor.com/Hotel_Review-d531863) | hrg-048 Sunrise Crystal Bay Resort (313 m); hrg-049 Sentido Mamlouk Palace (186 m); hrg-051 Dana Beach Resort (282 m) |
| hrg-051 | **Dana Beach Resort** | Hurghada South | 5 | 27.09882, 33.83331 | [Google](https://www.google.com/maps/search/?api=1&query=27.09882,33.83331) · [OSM](https://www.openstreetmap.org/relation/19134244) |  | [link](https://www.tripadvisor.com/Hotel_Review-d573841) | hrg-050 Sunrise Select Garden Beach Resort & Spa (282 m); hrg-052 Desert Rose Resort (375 m) |
| hrg-052 | **Desert Rose Resort** | Hurghada South | – | 27.09872, 33.83709 | [Google](https://www.google.com/maps/search/?api=1&query=27.09872,33.83709) · [OSM](https://www.openstreetmap.org/way/754598079) |  | [link](https://www.tripadvisor.com/Hotel_Review-d582755) | hrg-051 Dana Beach Resort (375 m) |
| hrg-053 | **Golden 5 City** | Hurghada South | – | 27.0976, 33.84152 | [Google](https://www.google.com/maps/search/?api=1&query=27.0976,33.84152) · [OSM](https://www.openstreetmap.org/way/99750732) |  |  | hrg-054 Mirage Bay Resort & Aqua Park (348 m) |
| hrg-054 | **Mirage Bay Resort & Aqua Park** | Hurghada South | 3 | 27.09497, 33.84341 | [Google](https://www.google.com/maps/search/?api=1&query=27.09497,33.84341) · [OSM](https://www.openstreetmap.org/way/99750723) |  | [link](https://www.tripadvisor.com/Hotel_Review-d638104) | hrg-053 Golden 5 City (348 m); hrg-055 Reemyvera Resort (185 m); hrg-056 Jaz Aquamarine (383 m) |
| hrg-055 | **Reemyvera Resort** | Hurghada South | – | 27.09337, 33.8439 | [Google](https://www.google.com/maps/search/?api=1&query=27.09337,33.8439) · [OSM](https://www.openstreetmap.org/way/99750703) |  |  | hrg-054 Mirage Bay Resort & Aqua Park (185 m); hrg-056 Jaz Aquamarine (234 m) |
| hrg-056 | **Jaz Aquamarine** | Hurghada South | 5 | 27.09242, 33.846 | [Google](https://www.google.com/maps/search/?api=1&query=27.09242,33.846) · [OSM](https://www.openstreetmap.org/way/171247656) |  | [link](https://www.tripadvisor.com/Hotel_Review-d1557730) | hrg-054 Mirage Bay Resort & Aqua Park (383 m); hrg-055 Reemyvera Resort (234 m); hrg-057 Titanic Palace (363 m) |
| hrg-057 | **Titanic Palace** | Hurghada South | 5 | 27.09125, 33.84942 | [Google](https://www.google.com/maps/search/?api=1&query=27.09125,33.84942) · [OSM](https://www.openstreetmap.org/way/171497285) |  | [link](https://www.tripadvisor.com/Hotel_Review-d2206878) | hrg-056 Jaz Aquamarine (363 m); hrg-058 Titanic Beach Hotel Spa and Aquapark (142 m); hrg-059 Pharaoh Azur Beach Resort (352 m) |
| hrg-058 | **Titanic Beach Hotel Spa and Aquapark** | Hurghada South | 5 | 27.09014, 33.85013 | [Google](https://www.google.com/maps/search/?api=1&query=27.09014,33.85013) · [OSM](https://www.openstreetmap.org/way/99750705) |  | [link](https://www.tripadvisor.com/Hotel_Review-d583951.html) | hrg-057 Titanic Palace (142 m); hrg-059 Pharaoh Azur Beach Resort (212 m) |
| hrg-059 | **Pharaoh Azur Beach Resort** | Hurghada South | 5 | 27.08833, 33.85079 | [Google](https://www.google.com/maps/search/?api=1&query=27.08833,33.85079) · [OSM](https://www.openstreetmap.org/way/99750697) |  |  | hrg-057 Titanic Palace (352 m); hrg-058 Titanic Beach Hotel Spa and Aquapark (212 m); hrg-060 Jasmine Palace Resort & Spa (354 m) |
| hrg-060 | **Jasmine Palace Resort & Spa** | Hurghada South | 5 | 27.08533, 33.85196 | [Google](https://www.google.com/maps/search/?api=1&query=27.08533,33.85196) · [OSM](https://www.openstreetmap.org/way/171497288) |  | [link](https://www.tripadvisor.com/Hotel_Review-d6495343) | hrg-059 Pharaoh Azur Beach Resort (354 m) |
| hrg-061 | **Hurghada Long Beach Resort** | Hurghada South | 4 | 27.08338, 33.86049 | [Google](https://www.google.com/maps/search/?api=1&query=27.08338,33.86049) · [OSM](https://www.openstreetmap.org/relation/19894180) |  |  |  |
| hrg-062 | **Coral Beach Hotel Hurghada** | Hurghada South | 4 | 27.08208, 33.86783 | [Google](https://www.google.com/maps/search/?api=1&query=27.08208,33.86783) · [OSM](https://www.openstreetmap.org/way/99750704) |  | [link](https://www.tripadvisor.com/Hotel_Review-d608033.html) |  |
| hrg-063 | **Pickalbatros Citadel Resort** | Sahl Hasheesh | 5 | 27.07139, 33.88981 | [Google](https://www.google.com/maps/search/?api=1&query=27.07139,33.88981) · [OSM](https://www.openstreetmap.org/relation/12758433) |  |  |  |
| hrg-064 | **KaiSol Romance Resort** | Sahl Hasheesh | 5 | 27.04831, 33.89365 | [Google](https://www.google.com/maps/search/?api=1&query=27.04831,33.89365) · [OSM](https://www.openstreetmap.org/way/99750728) |  |  |  |
| hrg-065 | **Serenity Sky Arc Sahl Hasheesh** | Sahl Hasheesh | – | 27.04778, 33.89863 | [Google](https://www.google.com/maps/search/?api=1&query=27.04778,33.89863) · [OSM](https://www.openstreetmap.org/way/902067823) | SRNTY Sahl Hasheesh (renamed) |  | hrg-067 Pyramisa Beach Resort Sahl Hasheesh (152 m) |
| hrg-066 | **Old Palace Resort Sahl Hashesh** | Sahl Hasheesh | 5 | 27.04709, 33.88804 | [Google](https://www.google.com/maps/search/?api=1&query=27.04709,33.88804) · [OSM](https://www.openstreetmap.org/relation/12767287) |  | [link](https://www.tripadvisor.com/Hotel_Review-d1439266) |  |
| hrg-067 | **Pyramisa Beach Resort Sahl Hasheesh** | Sahl Hasheesh | 5 | 27.04708, 33.89994 | [Google](https://www.google.com/maps/search/?api=1&query=27.04708,33.89994) · [OSM](https://www.openstreetmap.org/way/1412981715) |  |  | hrg-065 Serenity Sky Arc Sahl Hasheesh (152 m) |
| hrg-068 | **Al Kasr** | Sahl Hasheesh | – | 27.04439, 33.88454 | [Google](https://www.google.com/maps/search/?api=1&query=27.04439,33.88454) · [OSM](https://www.openstreetmap.org/way/99750731) |  |  |  |
| hrg-069 | **Baron Palace Sahl Hasheesh** | Sahl Hasheesh | 5 | 27.02929, 33.88433 | [Google](https://www.google.com/maps/search/?api=1&query=27.02929,33.88433) · [OSM](https://www.openstreetmap.org/way/99756095) |  | [link](https://www.tripadvisor.com/Hotel_Review-d6510502) |  |
| hrg-070 | **Tropitel Sahl Hasheesh** | Sahl Hasheesh | 5 | 27.02036, 33.89109 | [Google](https://www.google.com/maps/search/?api=1&query=27.02036,33.89109) · [OSM](https://www.openstreetmap.org/way/99751367) |  |  | hrg-071 Gravity Sahl Hasheesh (196 m) |
| hrg-071 | **Gravity Sahl Hasheesh** | Sahl Hasheesh | 5 | 27.01903, 33.89239 | [Google](https://www.google.com/maps/search/?api=1&query=27.01903,33.89239) · [OSM](https://www.openstreetmap.org/way/99751363) | Gravity Sahl Hasheesh (some listings: Gravity Hotel & Aqua Park, Sahl Hasheesh) |  | hrg-070 Tropitel Sahl Hasheesh (196 m) |
| hrg-072 | **JAZ Elite Asteria** | Sahl Hasheesh | 5 | 27.01571, 33.89587 | [Google](https://www.google.com/maps/search/?api=1&query=27.01571,33.89587) · [OSM](https://www.openstreetmap.org/way/673422372) |  | [link](https://www.tripadvisor.com/Hotel_Review-d27183814.html) |  |
| hrg-073 | **The Grand Makadi** | Makadi Bay | 5 | 27.00285, 33.9101 | [Google](https://www.google.com/maps/search/?api=1&query=27.00285,33.9101) · [OSM](https://www.openstreetmap.org/way/327114918) |  | [link](https://www.tripadvisor.com/Hotel_Review-d602139) | hrg-074 The Makadi Palace (149 m) |
| hrg-074 | **The Makadi Palace** | Makadi Bay | 4 | 27.00196, 33.90898 | [Google](https://www.google.com/maps/search/?api=1&query=27.00196,33.90898) · [OSM](https://www.openstreetmap.org/way/327114916) |  |  | hrg-073 The Grand Makadi (149 m); hrg-075 Makadi Palace Family Star (277 m) |
| hrg-075 | **Makadi Palace Family Star** | Makadi Bay | – | 27.00043, 33.90678 | [Google](https://www.google.com/maps/search/?api=1&query=27.00043,33.90678) · [OSM](https://www.openstreetmap.org/way/327116904) |  |  | hrg-074 The Makadi Palace (277 m); hrg-076 Prima Life Makadi Resort (215 m) |
| hrg-076 | **Prima Life Makadi Resort** | Makadi Bay | 5 | 27.00019, 33.90463 | [Google](https://www.google.com/maps/search/?api=1&query=27.00019,33.90463) · [OSM](https://www.openstreetmap.org/way/99751364) |  | [link](https://www.tripadvisor.com/Hotel_Review-d657800) | hrg-075 Makadi Palace Family Star (215 m); hrg-077 Fort Arabesque (304 m) |
| hrg-077 | **Fort Arabesque** | Makadi Bay | 4 | 26.99867, 33.90208 | [Google](https://www.google.com/maps/search/?api=1&query=26.99867,33.90208) · [OSM](https://www.openstreetmap.org/relation/5311593) |  | [link](https://www.tripadvisor.com/Hotel_Review-d602621) | hrg-076 Prima Life Makadi Resort (304 m) |
| hrg-078 | **Xanadu Club Makadi Bay** | Makadi Bay | – | 26.99244, 33.89676 | [Google](https://www.google.com/maps/search/?api=1&query=26.99244,33.89676) · [OSM](https://www.openstreetmap.org/way/164688608) |  | [link](https://www.tripadvisor.com/Hotel_Review-d23940505.html) |  |
| hrg-079 | **Iberotel Makadi Beach** | Makadi Bay | 5 | 26.98914, 33.90123 | [Google](https://www.google.com/maps/search/?api=1&query=26.98914,33.90123) · [OSM](https://www.openstreetmap.org/relation/5312134) |  | [link](https://www.tripadvisor.com/Hotel_Review-d302125) | hrg-081 Jaz Makadi Oasis (312 m) |
| hrg-080 | **Jaz Makadi Saraya Resort** | Makadi Bay | – | 26.98799, 33.89693 | [Google](https://www.google.com/maps/search/?api=1&query=26.98799,33.89693) · [OSM](https://www.openstreetmap.org/relation/5313832) |  | [link](https://www.tripadvisor.com/Hotel_Review-d302131.html) | hrg-081 Jaz Makadi Oasis (209 m) |
| hrg-081 | **Jaz Makadi Oasis** | Makadi Bay | 4 | 26.98728, 33.89888 | [Google](https://www.google.com/maps/search/?api=1&query=26.98728,33.89888) · [OSM](https://www.openstreetmap.org/relation/5312140) |  | [link](https://www.tripadvisor.com/Hotel_Review-d302126.html) | hrg-079 Iberotel Makadi Beach (312 m); hrg-080 Jaz Makadi Saraya Resort (209 m) |
| hrg-082 | **Cleopatra Luxury Resort Makadi Bay** | Makadi Bay | 5 | 26.98601, 33.90373 | [Google](https://www.google.com/maps/search/?api=1&query=26.98601,33.90373) · [OSM](https://www.openstreetmap.org/way/99751800) |  | [link](https://www.tripadvisor.com/Hotel_Review-d1591790.html) |  |
| hrg-083 | **Stella Beach Resort & Spa** | Makadi Bay | – | 26.9841, 33.9084 | [Google](https://www.google.com/maps/search/?api=1&query=26.9841,33.9084) · [OSM](https://www.openstreetmap.org/way/216979489) |  |  | hrg-084 JAZ Palmariva Beach (338 m) |
| hrg-084 | **JAZ Palmariva Beach** | Makadi Bay | 4 | 26.98281, 33.91149 | [Google](https://www.google.com/maps/search/?api=1&query=26.98281,33.91149) · [OSM](https://www.openstreetmap.org/way/99751798) |  | [link](https://www.tripadvisor.com/Hotel_Review-d651120) | hrg-083 Stella Beach Resort & Spa (338 m) |
| hrg-085 | **Albatros Makadi Resort** | Makadi Bay | 5 | 26.9797, 33.91446 | [Google](https://www.google.com/maps/search/?api=1&query=26.9797,33.91446) · [OSM](https://www.openstreetmap.org/way/99751804) |  |  |  |
| hrg-086 | **Serenity Alpha Beach** | Makadi Bay | 5 | 26.9723, 33.91984 | [Google](https://www.google.com/maps/search/?api=1&query=26.9723,33.91984) · [OSM](https://www.openstreetmap.org/way/99751805) |  | [link](https://www.tripadvisor.com/Hotel_Review-d940461.html) | hrg-088 Siva Golden Bay Makadi (391 m) |
| hrg-087 | **Serenity Alma Heights** | Makadi Bay | 5 | 26.96986, 33.9139 | [Google](https://www.google.com/maps/search/?api=1&query=26.96986,33.9139) · [OSM](https://www.openstreetmap.org/way/216979474) | SRNTY Sun Ray (renamed from 2026-11-01) |  |  |
| hrg-088 | **Siva Golden Bay Makadi** | Makadi Bay | 4 | 26.96886, 33.92066 | [Google](https://www.google.com/maps/search/?api=1&query=26.96886,33.92066) · [OSM](https://www.openstreetmap.org/way/777125436) |  |  | hrg-086 Serenity Alpha Beach (391 m) |
| hrg-089 | **Aldiana Club Naga Bay** | Soma Bay | – | 26.89742, 33.96041 | [Google](https://www.google.com/maps/search/?api=1&query=26.89742,33.96041) · [OSM](https://www.openstreetmap.org/way/1446669589) |  |  |  |
| hrg-090 | **Robinson Club Soma Bay** | Soma Bay | – | 26.84743, 33.99048 | [Google](https://www.google.com/maps/search/?api=1&query=26.84743,33.99048) · [OSM](https://www.openstreetmap.org/way/99861829) |  | [link](https://www.tripadvisor.com/Hotel_Review-d807261) |  |
| hrg-091 | **Palm Royale Resort Soma Bay** | Soma Bay | – | 26.83683, 33.94929 | [Google](https://www.google.com/maps/search/?api=1&query=26.83683,33.94929) · [OSM](https://www.openstreetmap.org/way/99861808) |  | [link](https://www.tripadvisor.com/Hotel_Review-d543461) |  |
| hrg-092 | **Jaz Soma Bay** | Soma Bay | – | 26.83328, 33.94369 | [Google](https://www.google.com/maps/search/?api=1&query=26.83328,33.94369) · [OSM](https://www.openstreetmap.org/way/633514933) | JAZ Soma Beach (formerly Solymar Soma Beach) |  | hrg-093 Caribbean World Resort (203 m) |
| hrg-093 | **Caribbean World Resort** | Soma Bay | – | 26.83205, 33.94218 | [Google](https://www.google.com/maps/search/?api=1&query=26.83205,33.94218) · [OSM](https://www.openstreetmap.org/way/99861820) |  | [link](https://www.tripadvisor.com/Hotel_Review-d941424) | hrg-092 Jaz Soma Bay (203 m) |
| hrg-094 | **Mövenpick Waterpark Resort & Spa Soma Bay** | Soma Bay | – | 26.82734, 33.93992 | [Google](https://www.google.com/maps/search/?api=1&query=26.82734,33.93992) · [OSM](https://www.openstreetmap.org/way/633514934) |  | [link](https://www.tripadvisor.com/Hotel_Review-d4409221) |  |
| hrg-095 | **Amwaj Beach Club Abu Soma** | Safaga | – | 26.8135, 33.94568 | [Google](https://www.google.com/maps/search/?api=1&query=26.8135,33.94568) · [OSM](https://www.openstreetmap.org/way/633514935) |  | [link](https://www.tripadvisor.com/Hotel_Review-d1861701.html) |  |
| hrg-096 | **Shams Safaga Resort** | Safaga | 4 | 26.80072, 33.94364 | [Google](https://www.google.com/maps/search/?api=1&query=26.80072,33.94364) · [OSM](https://www.openstreetmap.org/way/99861776) |  | [link](https://www.tripadvisor.com/Hotel_Review-d464237) | hrg-097 Seven Seas Jolie Bay (ex. Aqua Mondo Abu Soma) Resort (228 m) |
| hrg-097 | **Seven Seas Jolie Bay (ex. Aqua Mondo Abu Soma) Resort** | Safaga | 5 | 26.79892, 33.94255 | [Google](https://www.google.com/maps/search/?api=1&query=26.79892,33.94255) · [OSM](https://www.openstreetmap.org/way/99861827) |  |  | hrg-096 Shams Safaga Resort (228 m); hrg-098 Amarina Abu Soma Resort & Aquapark (217 m); hrg-099 Eagle Paradise Abu Soma (393 m) |
| hrg-098 | **Amarina Abu Soma Resort & Aquapark** | Safaga | 5 | 26.79733, 33.94128 | [Google](https://www.google.com/maps/search/?api=1&query=26.79733,33.94128) · [OSM](https://www.openstreetmap.org/way/99861803) |  | [link](https://www.tripadvisor.com/Hotel_Review-d16880788) | hrg-097 Seven Seas Jolie Bay (ex. Aqua Mondo Abu Soma) Resort (217 m); hrg-099 Eagle Paradise Abu Soma (179 m) |
| hrg-099 | **Eagle Paradise Abu Soma** | Safaga | – | 26.79629, 33.9399 | [Google](https://www.google.com/maps/search/?api=1&query=26.79629,33.9399) · [OSM](https://www.openstreetmap.org/way/99861813) |  | [link](https://www.tripadvisor.com/Hotel_Review-d302297) | hrg-097 Seven Seas Jolie Bay (ex. Aqua Mondo Abu Soma) Resort (393 m); hrg-098 Amarina Abu Soma Resort & Aquapark (179 m) |
| hrg-100 | **Lotus Bay Hotel** | Safaga | – | 26.79268, 33.93543 | [Google](https://www.google.com/maps/search/?api=1&query=26.79268,33.93543) · [OSM](https://www.openstreetmap.org/way/99861785) |  |  |  |

### Resorts with known identification problems

| ID | Name | Problem |
|---|---|---|
| hrg-008 | Selena Bay beach resort | Earlier searches mixed it with differently named neighbours |
| hrg-015 | Nefertiti Aqua Park Beach Resort | "Bella Rose Nefertiti" listings were found, but the link between the names was never proven. Accept only if the location matches |
| hrg-017 | Shedwan Golden Beach Hotel | Mixed with sister and neighbouring properties |
| hrg-022 | Zahbia Beach Resort | Mixed with neighbouring properties |
| hrg-029 | Old Vic Village Hotel | No listing found so far |
| hrg-034 | The Grand Hotel | The name is very generic; confirm by location |
| hrg-053 | Golden 5 City | Searches return other Golden 5 / Calimera properties |
| hrg-078 | Xanadu Club Makadi Bay | "Xanadu Makadi Bay" is a **different** sister hotel |
| hrg-039 / hrg-071 | Gravity Hotel & Aqua Park Hurghada / Gravity Sahl Hasheesh | **Two different Gravity hotels**, about 17 km apart. Tell them apart by location |
| hrg-011 | Golden Beach Resort | Also listed as "ex Movie Gate"; other "Golden Beach" hotels exist in the region |
| hrg-065 / hrg-087 | Serenity Sky Arc Sahl Hasheesh / Serenity Alma Heights | Serenity hotels are being renamed **SRNTY …** in 2026, so platforms may show the old or the new name. Several Serenity hotels exist: match by location |

---

## 4. Field reference (for whoever imports the result)

- `osm_ref` is the stable key the dashboard uses (`workflows/holidaycheck_manual.json` is keyed by it).
- The dashboard counts a rating in its score only if it was confirmed on the platform's page (`seen_via: "page"`, `confidence: "high"`). Everything else is shown as an estimate at most.
