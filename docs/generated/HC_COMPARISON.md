# HolidayCheck: old vs new values

_Old = pasted AI values (2026-12-07, `holidaycheck_manual.previous.json`). New = scraped from the hotel pages (`holidaycheck_scraped.json`). Scale 1–6._

## Summary

| Measure | Value |
|---|---|
| Resorts in the list | 135 |
| Old and new both available (compared) | 92 |
| Only old (scraper found no page/rating) | 1 |
| Only new (not in the old data) | 34 |
| Neither | 8 |
| Rating identical (|Δ| < 0.05) | 90 (98 %) |
| |Δ| 0.05–0.1 / 0.1–0.3 / 0.3–0.5 / ≥ 0.5 | 0 / 2 / 0 / 0 |
| Mean |Δ| rating · median · 90th percentile · max | 0.00 · 0.00 · 0.00 · 0.10 |
| Mean signed Δ (new − old; negative = old was too high) | 0.00 |
| Review count identical | 27 of 92 |
| Review count: mean |relative change| · median · max | 0.1 % · 0.0 % · 1 % |
| Recommendation %: mean |Δ| (n=92) · max | 0.0 · 1 pts |

## Largest rating differences

| Resort | Old | New | Δ | Matched HolidayCheck page |
|---|---|---|--:|---|
| 014 SUNRISE Azalea Aqua Park Resort | 5.2 (1665) | 5.3 (1666) | +0.10 | SUNRISE Azalea Aqua Park Resort |
| 088 Siva Golden Bay Makadi | 5.1 (1893) | 5.0 (1895) | -0.10 | Siva Golden Bay Makadi |
| 001 Casa Cook El Gouna | 5.8 (400) | 5.8 (400) | 0.00 | Casa Cook El Gouna - Adults Only |
| 002 DoubleTree by Hilton Mangroovy El Gouna Resort | 5.3 (541) | 5.3 (542) | 0.00 | Doubletree By Hilton Mangroovy El Gouna Resort |
| 003 Three Corners Ocean View | 5.7 (1745) | 5.7 (1745) | 0.00 | Hotel Three Corners Ocean View prestige - Adults only |
| 004 Sheraton Miramar Resort El Gouna | 5.7 (5611) | 5.7 (5614) | 0.00 | Sheraton Miramar Resort El Gouna |
| 005 Mövenpick Resort & Spa | 5.2 (4397) | 5.2 (4399) | 0.00 | Mövenpick Resort & Spa El Gouna |
| 006 Labranda Club Paradisio | 5.8 (8437) | 5.8 (8442) | 0.00 | Club Paradisio El Gouna, Red Sea |
| 007 Three Corners Sunny Beach | 5.4 (2165) | 5.4 (2167) | 0.00 | Three Corners Sunny Beach Resort |
| 009 Rewaya Inn Resort | 5.4 (647) | 5.4 (648) | 0.00 | Rewaya Inn Resort |
| 010 Rewaya Majestic Resort | 5.6 (824) | 5.6 (826) | 0.00 | Rewaya Majestic Resort |
| 011 Golden Beach Resort | 5.2 (8936) | 5.2 (8936) | 0.00 | Golden Beach Resort |
| 012 Bellagio Beach Resort and Spa | 5.3 (906) | 5.3 (909) | 0.00 | Bellagio Beach Resort & Spa |
| 013 SUNRISE Alora Aqua Park Resort | 5 (1250) | 5.0 (1250) | 0.00 | SUNRISE Alora Aqua Park Resort |
| 015 Nefertiti Aqua Park Beach Resort | 3.4 (12) | 3.4 (12) | 0.00 | Bella Rose Aqua Park Beach Resort |

## Old value, but the scraper found nothing (1)

- 017 Shedwan Golden Beach Hotel: old 5.6 (3291). HolidayCheck's closest match "Hotel Shedwan Garden" only partly matches our name and has just 3 review(s), so it is probably a different hotel and is not used. **Old value dropped**: it is identical to another resort's page (a copy error in the pasted data).

## Not on HolidayCheck at all (8)

- 008 Selena Bay beach resort: HolidayCheck has "Selena Bay Beach Resort - Premium Suites" but no reviews or rating yet. Research: HolidayCheck has only single apartments and a 'Premium Suites' page for Selena Bay, none with reviews for the resort.
- 029 Old Vic Village Hotel: HolidayCheck's closest match "Old Vic Village" is 6285 m from our map point and the name does not match closely enough, so it is not used. Research: No HolidayCheck page: the only 'Old Vic' hotel is in Sharm El Sheikh.
- 103 Hawaii Le Jardin Aqua Park: HolidayCheck's closest match "Hawaii Caesar Dreams Resort & Aqua Park - Families and Couples only" only partly matches our name and has just 1 review(s), so it is probably a different hotel and is not used. Research: Not on HolidayCheck: the only 'Hawaii' pages are other hotels (Riviera Club, Caesar Dreams, Palm).
- 115 Florenza Khamsin Beach Resort: HolidayCheck has "Florenza Khamsin K203 Hurgada" but no reviews or rating yet. Research: HolidayCheck lists only 'Florenza Khamsin K203' (a single apartment) without reviews.
- 117 Aqua Fun: HolidayCheck has "Aqua Fun Resort" but no reviews or rating yet. Research: HolidayCheck lists 'Aqua Fun Resort' without reviews.
- 120 The View: HolidayCheck's closest match "Sky View Suites Hotel" only partly matches our name and has just 10 review(s), so it is probably a different hotel and is not used. Research: Only 'Sky View Suites Hotel' (10 reviews) exists, probably the Tripadvisor 'The Sky View Hotel' (6 reviews); too few reviews and only a partial name, so not used.
- 121 Sea Shell: HolidayCheck search returned no hotel in Egypt with a similar name. Research: Not on HolidayCheck under Sea Shell; searches return other hotels.
- 134 Azzurra: HolidayCheck has "OSKENA Azzurra Sahl Hasheesh Hurghada" but no reviews or rating yet. Research: HolidayCheck lists 'OSKENA Azzurra Sahl Hasheesh' without reviews.

## Every resort

| # | Resort | Old | New | Δ | Count Δ | New HolidayCheck name |
|--:|---|---|---|--:|--:|---|
| 001 | Casa Cook El Gouna | 5.8 (400) | 5.8 (400) | 0.00 | +0 % | Casa Cook El Gouna - Adults Only |
| 002 | DoubleTree by Hilton Mangroovy El Gouna Resort | 5.3 (541) | 5.3 (542) | 0.00 | +0 % | Doubletree By Hilton Mangroovy El Gouna Resort |
| 003 | Three Corners Ocean View | 5.7 (1745) | 5.7 (1745) | 0.00 | +0 % | Hotel Three Corners Ocean View prestige - Adults only |
| 004 | Sheraton Miramar Resort El Gouna | 5.7 (5611) | 5.7 (5614) | 0.00 | +0 % | Sheraton Miramar Resort El Gouna |
| 005 | Mövenpick Resort & Spa | 5.2 (4397) | 5.2 (4399) | 0.00 | +0 % | Mövenpick Resort & Spa El Gouna |
| 006 | Labranda Club Paradisio | 5.8 (8437) | 5.8 (8442) | 0.00 | +0 % | Club Paradisio El Gouna, Red Sea |
| 007 | Three Corners Sunny Beach | 5.4 (2165) | 5.4 (2167) | 0.00 | +0 % | Three Corners Sunny Beach Resort |
| 008 | Selena Bay beach resort | – | – |  |  |  |
| 009 | Rewaya Inn Resort | 5.4 (647) | 5.4 (648) | 0.00 | +0 % | Rewaya Inn Resort |
| 010 | Rewaya Majestic Resort | 5.6 (824) | 5.6 (826) | 0.00 | +0 % | Rewaya Majestic Resort |
| 011 | Golden Beach Resort | 5.2 (8936) | 5.2 (8936) | 0.00 | +0 % | Golden Beach Resort |
| 012 | Bellagio Beach Resort and Spa | 5.3 (906) | 5.3 (909) | 0.00 | +0 % | Bellagio Beach Resort & Spa |
| 013 | SUNRISE Alora Aqua Park Resort | 5 (1250) | 5.0 (1250) | 0.00 | +0 % | SUNRISE Alora Aqua Park Resort |
| 014 | SUNRISE Azalea Aqua Park Resort | 5.2 (1665) | 5.3 (1666) | +0.10 | +0 % | SUNRISE Azalea Aqua Park Resort |
| 015 | Nefertiti Aqua Park Beach Resort | 3.4 (12) | 3.4 (12) | 0.00 | +0 % | Bella Rose Aqua Park Beach Resort |
| 016 | Sea Star Beau Rivage Hotel | 4.9 (1444) | 4.9 (1444) | 0.00 | +0 % | Sea Star Beau Rivage |
| 017 | Shedwan Golden Beach Hotel | 5.6 (3291) | – |  |  |  |
| 018 | Hilton Hurghada Plaza | 5.2 (648) | 5.2 (647) | 0.00 | 0 % | Hilton Hurghada Plaza |
| 019 | Ananea Hurghada | 5.6 (790) | 5.6 (792) | 0.00 | +0 % | ananea Hurghada - Adults Only |
| 020 | Sunny Days El Palacio Resort & Spa | 5.2 (2361) | 5.2 (2361) | 0.00 | +0 % | Sunny Days El Palacio Resort & Spa |
| 022 | Zahbia Beach Resort | 4.8 (285) | 4.8 (285) | 0.00 | +0 % | NEW Eagles Downtown Zahabia Resort & Aqua Park |
| 023 | Arabia Azur | 5.4 (12074) | 5.4 (12081) | 0.00 | +0 % | Arabia Azur Resort |
| 024 | Arabella Azur | 5.5 (8019) | 5.5 (8020) | 0.00 | +0 % | Arabella Azur Resort |
| 025 | Moreno Horizon Spa & Resort | 3.8 (585) | 3.8 (585) | 0.00 | +0 % | Moreno Horizon Spa & Resort |
| 026 | Regina Resort | 4.9 (1492) | 4.9 (1492) | 0.00 | +0 % | Regina Resort and Aqua Park Hurghada |
| 027 | La Pacha Resort | 3.9 (914) | 3.9 (914) | 0.00 | +0 % | Hotel Le Pacha Beach Resort |
| 028 | Seagull Beach Resort | 5.4 (1306) | 5.4 (1308) | 0.00 | +0 % | Seagull Beach Resort |
| 029 | Old Vic Village Hotel | – | – |  |  |  |
| 030 | Serry Beach Resort | 5.6 (1072) | 5.6 (1081) | 0.00 | +1 % | Serry Beach Resort |
| 031 | Siva Grand Beach | 5.4 (15434) | 5.4 (15434) | 0.00 | +0 % | Siva Grand Beach |
| 032 | Giftun Azur Resort | 5.4 (8685) | 5.4 (8692) | 0.00 | +0 % | Giftun Azur Resort |
| 033 | Pickalbatros Blu Spa Resort | 5.8 (5004) | 5.8 (5009) | 0.00 | +0 % | Pickalbatros Blu Spa Resort |
| 034 | The Grand Hotel | 5.2 (5337) | 5.2 (5340) | 0.00 | +0 % | The Grand Hotel Hurghada |
| 035 | Steigenberger Al Dau Beach | 5.8 (10087) | 5.8 (10095) | 0.00 | +0 % | Steigenberger ALDAU Beach Hotel |
| 036 | Steigenberger Aqua Magic | 5.5 (12530) | 5.5 (12537) | 0.00 | +0 % | Steigenberger Aqua Magic |
| 037 | Swiss Inn Resort Hurghada | 5 (896) | 5.0 (896) | 0.00 | +0 % | Swiss Inn Resort Hurghada |
| 038 | JAZ Elite Casa Del Mar Beach | 5.8 (2255) | 5.8 (2256) | 0.00 | +0 % | JAZ Elite Casa del Mar Beach |
| 040 | Mercure | 5.3 (2988) | 5.3 (2988) | 0.00 | +0 % | Hotel Mercure Hurghada |
| 041 | Beach Albatros Resort | 5.7 (19806) | 5.7 (19811) | 0.00 | +0 % | Beach Albatros Resort |
| 042 | Pickalbatros Palace Resort | 5.5 (18166) | 5.5 (18167) | 0.00 | +0 % | Pickalbatros Palace Resort |
| 043 | SUNRISE Alma Bay Resort | 5.5 (2185) | 5.5 (2186) | 0.00 | +0 % | SUNRISE Alma Bay Resort |
| 044 | Titanic Royal | 5.6 (2835) | 5.6 (2838) | 0.00 | +0 % | Titanic Royal |
| 046 | Aladdin Beach Resort | 5.4 (3315) | 5.4 (3317) | 0.00 | +0 % | Aladdin Beach Resort |
| 047 | Ali Baba Palace | 5.3 (6019) | 5.3 (6021) | 0.00 | +0 % | Ali Baba Palace Resort - Families and Couples Only |
| 048 | Sunrise Crystal Bay Resort | 5.7 (6626) | 5.7 (6636) | 0.00 | +0 % | SUNRISE Crystal Bay Resort |
| 049 | Sentido Mamlouk Palace | 5.7 (10429) | 5.7 (10431) | 0.00 | +0 % | Sunrise Mamlouk Palace Resort\u002F Sentido Mamlouk Palace Resort |
| 050 | Sunrise Select Garden Beach Resort & Spa | 5.7 (10767) | 5.7 (10766) | 0.00 | 0 % | SUNRISE Garden Beach Resort |
| 051 | Dana Beach Resort | 5.6 (28638) | 5.6 (28646) | 0.00 | +0 % | Pickalbatros Dana Beach Resort - Hurghada |
| 052 | Desert Rose Resort | 5.6 (11922) | 5.6 (11928) | 0.00 | +0 % | Desert Rose |
| 053 | Golden 5 City | – | 5.2 (1134) |  |  | Calimera Blend Paradise |
| 054 | Mirage Bay Resort & Aqua Park | 2.4 (1961) | 2.4 (1961) | 0.00 | +0 % | Mirage Bay Resort & Aqua Park |
| 055 | Reemyvera Resort | – | 3.2 (224) |  |  | Hotel Reemyvera Resort |
| 056 | Jaz Aquamarine | 5.4 (7130) | 5.4 (7131) | 0.00 | +0 % | JAZ Aquamarine Resort |
| 057 | Titanic Palace | 5.1 (4485) | 5.1 (4487) | 0.00 | +0 % | Hotel Titanic Palace |
| 058 | Titanic Beach Hotel Spa and Aquapark | 5.1 (8747) | 5.1 (8748) | 0.00 | +0 % | Titanic Beach Spa & Aqua Park |
| 059 | Pharaoh Azur Beach Resort | 5.4 (5012) | 5.4 (5012) | 0.00 | +0 % | Pharaoh Azur Resort |
| 060 | Jasmine Palace Resort & Spa | 5 (3909) | 5.0 (3910) | 0.00 | +0 % | Jasmine Palace Resort & Spa |
| 061 | Hurghada Long Beach Resort | 5.2 (4954) | 5.2 (4956) | 0.00 | +0 % | Hurghada Long Beach Resort |
| 062 | Coral Beach Hotel Hurghada | 4.6 (2618) | 4.6 (2618) | 0.00 | +0 % | Coral Beach Hurghada |
| 063 | Pickalbatros Citadel Resort | 5.7 (7600) | 5.7 (7604) | 0.00 | +0 % | Pickalbatros Citadel Resort |
| 064 | KaiSol Romance Resort | 5.7 (1775) | 5.7 (1774) | 0.00 | 0 % | Kaisol Romance Resort |
| 065 | Serenity Sky Arc Sahl Hasheesh | 5.7 (624) | 5.7 (626) | 0.00 | +0 % | SRNTY Sahl Hasheesh |
| 066 | Old Palace Resort Sahl Hashesh | 5.1 (1955) | 5.1 (1956) | 0.00 | +0 % | Old Palace Resort Sahl Hasheesh |
| 067 | Pyramisa Beach Resort Sahl Hasheesh | 5.2 (1329) | 5.2 (1329) | 0.00 | +0 % | V Grand Sahl Hasheesh |
| 068 | Al Kasr | 5.5 (547) | 5.5 (549) | 0.00 | +0 % | Al Kasr Sahl Hasheesh - Ultra All-Inclusive |
| 069 | Baron Palace Sahl Hasheesh | 5.4 (2955) | 5.4 (2959) | 0.00 | +0 % | Baron Palace Sahl Hasheesh |
| 070 | Tropitel Sahl Hasheesh | 5.6 (5501) | 5.6 (5509) | 0.00 | +0 % | Tropitel Sahl Hasheesh |
| 071 | Gravity Sahl Hasheesh | 5.5 (4456) | 5.5 (4456) | 0.00 | +0 % | Gravity Hotel & Aquapark Sahl Hasheesh |
| 072 | JAZ Elite Asteria | 5.9 (1020) | 5.9 (1024) | 0.00 | +0 % | JAZ Elite Asteria |
| 073 | The Grand Makadi | 5.5 (7580) | 5.5 (7580) | 0.00 | +0 % | Grand Makadi |
| 074 | The Makadi Palace | 5.1 (9756) | 5.1 (9770) | 0.00 | +0 % | Makadi Palace |
| 075 | Makadi Palace Family Star | 3.6 (6) | 3.6 (6) | 0.00 | +0 % | Family Star Makadi |
| 076 | Prima Life Makadi Resort | 5.3 (1967) | 5.3 (1967) | 0.00 | +0 % | Prima Life Makadi Resort |
| 077 | Fort Arabesque | 5.5 (5530) | 5.5 (5530) | 0.00 | +0 % | Fort Arabesque Resort, Spa & Villas |
| 078 | Xanadu Club Makadi Bay | 5.7 (65) | 5.7 (65) | 0.00 | +0 % | Xanadu Club Makadi Bay |
| 079 | Iberotel Makadi Beach | 5.8 (10544) | 5.8 (10542) | 0.00 | 0 % | Iberotel Makadi Beach by JAZ |
| 080 | Jaz Makadi Saraya Resort | 5.7 (7145) | 5.7 (7146) | 0.00 | +0 % | Jaz Makadi Saraya Resort |
| 081 | Jaz Makadi Oasis | 5.8 (10021) | 5.8 (10020) | 0.00 | 0 % | Jaz Makadi Oasis Resort |
| 082 | Cleopatra Luxury Resort Makadi Bay | 5.6 (7092) | 5.6 (7095) | 0.00 | +0 % | Cleopatra Luxury Resort Makadi Bay |
| 083 | Stella Beach Resort & Spa | 5.3 (7734) | 5.3 (7745) | 0.00 | +0 % | Stella Beach Resort & Spa Makadi Bay |
| 084 | JAZ Palmariva Beach | 5 (4835) | 5.0 (4835) | 0.00 | +0 % | JAZ Palmariva Beach |
| 085 | Albatros Makadi Resort | 5.7 (2922) | 5.7 (2928) | 0.00 | +0 % | Albatros Makadi Resort |
| 086 | Serenity Alpha Beach | 5.6 (8397) | 5.6 (8401) | 0.00 | +0 % | SRNTY Sea Reef - X Serenity Alpha Beach |
| 087 | Serenity Alma Heights | 5.6 (2679) | 5.6 (2679) | 0.00 | +0 % | SRNTY Sun Ray - X Serenity Alma Heights |
| 088 | Siva Golden Bay Makadi | 5.1 (1893) | 5.0 (1895) | -0.10 | +0 % | Siva Golden Bay Makadi |
| 089 | Aldiana Club Naga Bay | 5.4 (1732) | 5.4 (1736) | 0.00 | +0 % | Aldiana Club Naga Bay |
| 090 | Robinson Club Soma Bay | 5.5 (4648) | 5.5 (4649) | 0.00 | +0 % | ROBINSON SOMA BAY |
| 091 | Palm Royale Resort Soma Bay | 5.5 (2162) | 5.5 (2165) | 0.00 | +0 % | Palm Royale Resort - Soma Bay |
| 092 | Jaz Soma Bay | 5.8 (4719) | 5.8 (4721) | 0.00 | +0 % | JAZ Soma Beach |
| 093 | Caribbean World Resort | 5.4 (6120) | 5.4 (6127) | 0.00 | +0 % | Sentido Caribbean World Soma Bay |
| 094 | Mövenpick Waterpark Resort & Spa Soma Bay | 4.9 (1514) | 4.9 (1515) | 0.00 | +0 % | Mövenpick Waterpark Resort & Spa Soma Bay |
| 095 | Amwaj Beach Club Abu Soma | 4.9 (3422) | 4.9 (3424) | 0.00 | +0 % | Amwaj Beach Club Abu Soma Resort |
| 096 | Shams Safaga Resort | 5.2 (3562) | 5.2 (3566) | 0.00 | +0 % | Shams Safaga Resort |
| 097 | Seven Seas Jolie Bay (ex. Aqua Mondo Abu Soma) Resort | 5.3 (830) | 5.3 (832) | 0.00 | +0 % | Seven Seas Jolie Bay Resort |
| 098 | Amarina Abu Soma Resort & Aquapark | 5.6 (6817) | 5.6 (6827) | 0.00 | +0 % | Amarina Abu Soma Resort & Aquapark |
| 099 | Eagle Paradise Abu Soma | 4.8 (3851) | 4.8 (3853) | 0.00 | +0 % | Eagles Paradise Abu Soma |
| 100 | Lotus Bay Hotel | 4.6 (1741) | 4.6 (1741) | 0.00 | +0 % | Lotus Bay Beach Resort |
| 102 | AMC Royal Hotel & Spa | – | 4.7 (1349) |  |  | AMC Royal Hotel & SPA |
| 103 | Hawaii Le Jardin Aqua Park | – | – |  |  |  |
| 105 | Royal Beach | – | 3.0 (1) |  |  | Royal Beach Hurghada |
| 106 | Casablanca Beach | – | 1.0 (1) |  |  | Casablanca Beach |
| 107 | Magic Beach | – | 4.8 (2758) |  |  | Magic Beach Hotel Hurghada |
| 108 | Empire Beach | – | 3.7 (449) |  |  | Royal Star Empire Beach Resort |
| 109 | Meraki Resort | – | 5.6 (3291) |  |  | Meraki Resort (Adults Only) |
| 110 | El Geisum Village | – | 4.0 (12) |  |  | Hotel Geisum Village |
| 112 | King Tut Hotel | – | 4.6 (331) |  |  | King Tut Resort |
| 113 | Beirut Hotel | – | 4.3 (254) |  |  | Hotel Beirut |
| 114 | Sunny Days Palma de Mirette Resort | – | 5.3 (1364) |  |  | Sunny Days Palma De Mirette Resort & Spa |
| 115 | Florenza Khamsin Beach Resort | – | – |  |  |  |
| 116 | Bel Air Azur | – | 5.3 (5329) |  |  | Bel Air Azur Resort - Adults only |
| 117 | Aqua Fun | – | – |  |  |  |
| 118 | Tabia Hotel | – | 2.2 (7) |  |  | Hotel El Tabia |
| 119 | Sunrise Holidаys Resort | – | 5.5 (5897) |  |  | SUNRISE Holidays Resort (Adults Only) |
| 120 | The View | – | – |  |  |  |
| 121 | Sea Shell | – | – |  |  |  |
| 122 | Hurghada Marriott Beach Resort | – | 5.3 (927) |  |  | Marriott Hurghada Beach Resort |
| 123 | Elysees Dream Beach | – | 5.0 (505) |  |  | Elysees Dream Beach Hotel by Amarina Hotels & Resorts |
| 124 | Marlin Inn | – | 5.0 (639) |  |  | Marlin Inn Azur Resort |
| 126 | The Grand Palace | – | 5.7 (4457) |  |  | The Grand Palace - Adults only |
| 127 | El Samaka Beach | – | 2.0 (95) |  |  | Hotel El Samaka Beach |
| 129 | SUNRISE Aqua Joy Resort | – | 5.5 (2273) |  |  | SUNRISE Aqua Joy Resort |
| 130 | Continental | – | 5.5 (2872) |  |  | Continental Hotel Hurghada |
| 131 | Gravity | – | 5.5 (4733) |  |  | Gravity Hotel & Aqua Park Hurghada |
| 133 | White Valley | – | 1.7 (3) |  |  | White Valley Palace |
| 134 | Azzurra | – | – |  |  |  |
| 135 | The V Luxury Resort Sahl Hasheesh | – | 5.4 (643) |  |  | The V Luxury Resort Sahl Hasheesh |
| 136 | Premier Le Reve Hotel & Spa | – | 5.8 (2537) |  |  | Premier Le Reve Hotel & Spa |
| 137 | The Makadi Spa | – | 5.5 (5996) |  |  | Makadi Spa - Adults only |
| 138 | Sunrise Royal Makadi Resort | – | 5.7 (9461) |  |  | SUNRISE Royal Makadi Resort |
| 139 | Jaz Makadina | – | 5.9 (10441) |  |  | Jaz Makadina |
| 140 | Tui Blue Makadi Gardens | – | 5.9 (3506) |  |  | Jaz Makadi Gardens - TUI BLUE Makadi Gardens - Adults Friendly 16 Years Plus |
| 141 | Sharm El Naga Resort Bungalows | – | 5.7 (14) |  |  | Sharm El Naga Resort and Diving Center |
| 142 | Sentido Naga Bay | – | 5.6 (928) |  |  | Sentido Naga Bay |
| 143 | Shams Prestige Abu Soma | – | 5.7 (3267) |  |  | Shams Prestige Abu Soma-Adults Only |
| 144 | Imperial Shams Abu Soma | – | 5.3 (3987) |  |  | Imperial Shams Abu Soma |
