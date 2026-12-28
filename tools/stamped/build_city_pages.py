#!/usr/bin/env python3
"""Build the Stamped! city guide pages from the app's own data.

    python3 tools/stamped/build_city_pages.py [--app ~/Documents/Stamped-A-City-Passport]

Reads the app's Resources/BuildingRegistry.json (landmarks) and Resources/CityDetails.json
(nickname, fun fact, airport, currency, language, transit) and writes one page per city to
stamped-cities/<slug>.html plus stamped-cities/index.html. Campuses in the registry are
skipped. Re-run after the app's data changes.

It also writes a page for every architect with MIN_WORKS or more buildings (grouped like the app's
ArchitectIndex.swift, see architect_index.py) plus stamped-cities/architects.html, links each
landmark's architect name to its page, refreshes the architect counts on stamped-app.html (re-run
build_translations.py afterwards) and rewrites the stamped-cities entries in sitemap.xml.
The restaurants and hotels near each landmark are looked up in the browser (nearby.js).
"""
import argparse
import html
import json
import re
import sys
import unicodedata
from datetime import date
from urllib.parse import quote
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from architect_bios import ALIASES, BIOS
from architect_index import ArchitectIndex, is_linkable, key as architect_key

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "stamped-cities"
COLLEGES = ROOT / "stamped-colleges"
LANDING = ROOT / "stamped-app.html"
SITEMAP = ROOT / "sitemap.xml"
SITE = "https://georgeclinkscalesdev.com"
# App Store link with an App Store Connect campaign (pt = our provider token, ct = campaign name),
# so App Analytics → Acquisition → Campaigns counts downloads that came from these pages.
APP_STORE = "https://apps.apple.com/us/app/stamped-a-city-passport/id6759680336?pt=128288066&ct=website-guides&mt=8"

# Places already in the app's data but not yet in the App Store version people can download.
# Their pages, cards and list entries say "Coming in the next update". Empty both sets once that
# version is live. Campus names are the registry's own spelling.
# Empty now: every place in the app's data is in the live App Store version (2.18).
COMING_SOON_CITIES = set()
COMING_SOON_CAMPUSES = set()
COMING_SOON = "Coming in the next update"


def coming_soon_note(place):
    """The note under a coming-soon place's title (empty for every other place)."""
    if place not in COMING_SOON_CITIES | COMING_SOON_CAMPUSES:
        return ""
    return (f'\n            <p class="coming-soon"><strong>{COMING_SOON}</strong> '
            f'{e(place)} isn\'t in the App Store version yet. Get the app now and it arrives with the update.</p>')


def coming_soon_tag(place):
    """A small "Coming soon" tag for a place's card or list entry (empty for every other place)."""
    if place not in COMING_SOON_CITIES | COMING_SOON_CAMPUSES:
        return ""
    return '<em class="soon-tag">Coming soon</em>'


# City -> (country, continent). Continents match the groups on stamped-app.html.
PLACES = {
    # North America
    **{c: ("United States", "North America") for c in [
        "Detroit", "Los Angeles", "New Orleans", "Las Vegas", "Orlando", "Seattle", "Portland",
        "Washington D.C.", "Miami", "Atlanta", "Honolulu", "Chicago", "Boston", "Denver", "Pittsburgh",
        "Philadelphia", "Cleveland", "Cupertino", "Buffalo", "Houston", "New York", "San Francisco",
        "Dallas", "Nashville", "Phoenix", "Austin", "St. Louis", "Minnesota", "Asheville",
        "Columbus, Indiana", "Oak Park", "Palm Springs", "Fort Worth", "Kansas City", "Savannah",
        "Charleston", "Baltimore", "San Diego", "Milwaukee", "Tulsa", "Anchorage", "Mackinac Island", "Traverse City",
        "San Antonio", "Santa Fe"]},
    **{c: ("Canada", "North America") for c in ["Vancouver", "Victoria", "Montreal", "Toronto", "Quebec City"]},
    "Mexico City": ("Mexico", "North America"), "Guadalajara": ("Mexico", "North America"),
    "Havana": ("Cuba", "North America"),
    # South America
    **{c: ("Brazil", "South America") for c in [
        "Campinas", "Curitiba", "Fortaleza", "Manaus", "Porto Alegre", "Recife", "Rio de Janeiro",
        "Brasília", "São Paulo"]},
    "Buenos Aires": ("Argentina", "South America"), "Santiago": ("Chile", "South America"),
    "Lima": ("Peru", "South America"), "Bogotá": ("Colombia", "South America"),
    "Medellín": ("Colombia", "South America"), "Cartagena": ("Colombia", "South America"),
    # Europe
    "Bath": ("United Kingdom", "Europe"), "London": ("United Kingdom", "Europe"),
    "Edinburgh": ("United Kingdom", "Europe"), "Glasgow": ("United Kingdom", "Europe"),
    "Liverpool": ("United Kingdom", "Europe"),
    **{c: ("Germany", "Europe") for c in ["Berlin", "Munich", "Hamburg"]},
    "Amsterdam": ("Netherlands", "Europe"), "Rotterdam": ("Netherlands", "Europe"),
    **{c: ("Italy", "Europe") for c in ["Milan", "Rome", "Naples", "Florence", "Venice"]},
    "Copenhagen": ("Denmark", "Europe"),
    **{c: ("Spain", "Europe") for c in ["Barcelona", "Madrid", "Seville", "Bilbao", "Valencia", "Granada"]},
    "Cork": ("Ireland", "Europe"), "Dublin": ("Ireland", "Europe"),
    "Paris": ("France", "Europe"), "Nice": ("France", "Europe"), "Marseille": ("France", "Europe"),
    "Istanbul": ("Türkiye", "Europe"), "Ankara": ("Türkiye", "Europe"), "Vienna": ("Austria", "Europe"), "Salzburg": ("Austria", "Europe"),
    "Lisbon": ("Portugal", "Europe"), "Porto": ("Portugal", "Europe"), "Prague": ("Czech Republic", "Europe"), "Athens": ("Greece", "Europe"),
    "Budapest": ("Hungary", "Europe"), "Zurich": ("Switzerland", "Europe"), "Stockholm": ("Sweden", "Europe"),
    "Oslo": ("Norway", "Europe"), "Helsinki": ("Finland", "Europe"), "Brussels": ("Belgium", "Europe"), "Antwerp": ("Belgium", "Europe"),
    "Warsaw": ("Poland", "Europe"), "Kraków": ("Poland", "Europe"), "Riga": ("Latvia", "Europe"), "Reykjavik": ("Iceland", "Europe"), "St. Petersburg": ("Russia", "Europe"),
    "Tbilisi": ("Georgia", "Europe"),
    # Asia
    "Dubai": ("United Arab Emirates", "Asia"), "Abu Dhabi": ("United Arab Emirates", "Asia"),
    "Singapore": ("Singapore", "Asia"),
    **{c: ("India", "Asia") for c in ["Bengaluru", "Mumbai", "New Delhi", "Jaipur", "Chandigarh", "Agra"]},
    "Hong Kong": ("China (Hong Kong SAR)", "Asia"),
    **{c: ("China", "Asia") for c in ["Beijing", "Shanghai", "Xi'an", "Chengdu"]},
    "Tel Aviv": ("Israel", "Asia"), "Bangkok": ("Thailand", "Asia"), "Chiang Mai": ("Thailand", "Asia"),
    "Dhaka": ("Bangladesh", "Asia"), "Riyadh": ("Saudi Arabia", "Asia"),
    **{c: ("Indonesia", "Asia") for c in ["Bali", "Batam", "Central Jakarta", "Surabaya", "Tangerang"]},
    "Pohang": ("South Korea", "Asia"), "Seoul": ("South Korea", "Asia"),
    **{c: ("Japan", "Asia") for c in ["Kyoto", "Tokyo", "Osaka", "Fukuoka", "Hiroshima"]},
    "Taipei": ("Taiwan", "Asia"), "Kuala Lumpur": ("Malaysia", "Asia"),
    "Ho Chi Minh City": ("Vietnam", "Asia"), "Hanoi": ("Vietnam", "Asia"), "Doha": ("Qatar", "Asia"), "Amman": ("Jordan", "Asia"),
    "Muscat": ("Oman", "Asia"), "Manila": ("Philippines", "Asia"), "Sana'a": ("Yemen", "Asia"),
    "Kathmandu": ("Nepal", "Asia"), "Colombo": ("Sri Lanka", "Asia"),
    # Africa
    "Cairo": ("Egypt", "Africa"), "Cape Town": ("South Africa", "Africa"),
    "Johannesburg": ("South Africa", "Africa"), "Nairobi": ("Kenya", "Africa"),
    "Marrakech": ("Morocco", "Africa"), "Casablanca": ("Morocco", "Africa"), "Lagos": ("Nigeria", "Africa"),
    "Accra": ("Ghana", "Africa"), "Addis Ababa": ("Ethiopia", "Africa"), "Dakar": ("Senegal", "Africa"),
    "Zanzibar": ("Tanzania", "Africa"),
    # Oceania
    "Sydney": ("Australia", "Oceania"), "Melbourne": ("Australia", "Oceania"),
    "Brisbane": ("Australia", "Oceania"), "Auckland": ("New Zealand", "Oceania"),
    "Queenstown": ("New Zealand", "Oceania"),
}
# Guided-tour clips recorded in the app (assets/videos/stamped/), shown on these city pages
TOUR_VIDEOS = {
    "Paris": ("stamped-tour-paris", 1070, "Palais Garnier, the Louvre, Sainte-Chapelle, the Centre Pompidou, the Panthéon and the Eiffel Tower"),
    "Chicago": ("stamped-tour-chicago", 1070, "the Carbide and Carbon Building, the Wrigley Building, Tribune Tower and the St. Regis"),
    "London": ("stamped-tour-london", 1070, "Tate Modern, St Paul's Cathedral, the Barbican, the Gherkin and the Lloyd's Building"),
    "Rome": ("stamped-tour-rome", 1070, "the Pantheon, Palazzo Doria Pamphilj, the Altare della Patria and San Carlo alle Quattro Fontane"),
    "New York": ("stamped-3d-map-screen", 1078, "the Empire State Building and down to street level on Fifth Avenue"),
}

PLACES_BY_ID = {}   # landmark id -> city, filled in by main()

CONTINENTS = ["Europe", "Asia", "North America", "South America", "Africa", "Oceania"]


# Shared files the pages link to. Each link gets ?v=<hash of the file>, so browsers fetch the new
# copy after every change instead of a stale one (GitHub Pages lets them cache files for a day).
ASSETS = ["cities.css", "map.js", "map-token.js", "nearby.js", "suggest.js"]


def versioned(page, folder=OUT, prefix=""):
    """`page` with every link to a shared file stamped with that file's content hash."""
    import hashlib
    import quiz_search   # the quiz section and site search (quiz_search.py)
    page = quiz_search.decorate(page, folder, prefix)
    for name in ASSETS + (["campus.css"] if folder != OUT else []):
        path = (folder if name == "campus.css" else OUT) / name
        if not path.exists():
            continue
        stamp = hashlib.sha1(path.read_bytes()).hexdigest()[:8]
        link = (prefix if name != "campus.css" else "") + name
        page = page.replace(f'"{link}"', f'"{link}?v={stamp}"')
    return page


def e(text):
    return html.escape(str(text), quote=True)


def slug(name):
    ascii_name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", ascii_name.lower().replace("'", "")).strip("-")


def year_label(year):
    if year == 0:   # the app's "year unknown" (natural sites, undated buildings)
        return ""
    if isinstance(year, int):
        return f"{-year} BC" if year < 0 else str(year)
    return str(year)


def year_sort(year):
    """A number for finding the oldest landmark; None when the year is text we can't read."""
    if year == 0:   # year unknown
        return None
    if isinstance(year, int):
        return year
    m = re.search(r"(\d{1,4})\s*(BCE|BC)?", str(year))
    if not m:
        return None
    if "century" in str(year).lower():
        return (int(m.group(1)) - 1) * 100
    n = int(m.group(1))
    return -n if m.group(2) else n


APP_SHARE_ALT = "Stamped! app icon beside three iPhone screens: a 3D map of New York, a building quiz and the achievements list"


def share_photo(head, photo, alt):
    """Swap the app's share image for a page's own photo, and its alt text with it."""
    head = head.replace(f'content="{SITE}/assets/images/stamped/app/og-image.png"',
                        f'content="{e(photo.get("remote", photo["src"]))}"')
    return head.replace(f'content="{APP_SHARE_ALT}"', f'content="{e(alt)}"')


def height_label(h):
    if isinstance(h, (int, float)) and h > 0:
        return f"{round(h):,} m ({round(h * 3.28084):,} ft)"
    return None


def known(value):
    return value and str(value).strip().upper() not in {"N/A", "NA", "NONE", "-", "UNKNOWN"}


HEAD = """<!DOCTYPE HTML>
<html lang="en">
<head>
    <title>{title}</title>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="description" content="{description}" />
    <link rel="canonical" href="{url}" />
    <link rel="icon" href="../assets/images/stamped/app/icon.webp" type="image/webp" />
    <link rel="apple-touch-icon" href="../assets/images/stamped/app/apple-touch-icon.png" sizes="180x180" />
    <meta name="apple-itunes-app" content="app-id=6759680336, app-argument={url}" />
    <meta property="og:title" content="{title}" />
    <meta property="og:description" content="{description}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="{url}" />
    <meta property="og:image" content="{site}/assets/images/stamped/app/og-image.png" />
    <meta property="og:image:alt" content="Stamped! app icon beside three iPhone screens: a 3D map of New York, a building quiz and the achievements list" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="stylesheet" href="cities.css" />
    <script type="application/ld+json">
{jsonld}
    </script>
    <script src="/assets/js/error-report.js?v=2"></script>
    <script src="../assets/js/consent.js?v=9" defer></script>
</head>
<body>
    <a class="skip-link" href="#main">Skip to content</a>
    <header class="site-header">
        <div class="container">
            <a class="brand" href="../stamped-app.html">
                <img src="../assets/images/stamped/app/icon.webp" alt="" width="32" height="32" />
                Stamped!
            </a>
            <nav class="header-nav" aria-label="Site">
                <a href="index.html">City guides</a>
                <a class="header-button" href="{app_store}">Get the app</a>
            </nav>
        </div>
    </header>
"""

FOOT = """
    <section class="cta" aria-labelledby="cta-title">
        <div class="container">
            <img class="cta-icon" src="../assets/images/stamped/app/icon.webp" alt="" width="72" height="72" loading="lazy" />
            <h2 id="cta-title">{cta_title}</h2>
            <p>{cta_text}</p>
            <a class="app-store-button" href="{app_store}">
                <svg viewBox="0 0 384 512" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/></svg>
                <span><small>Download on the</small><strong>App Store</strong></span>
            </a>
            <form class="signup" action="https://buttondown.com/api/emails/embed-subscribe/stamped" method="post" target="_blank">
                <label for="signup-email">Get an email when new cities and campuses arrive.</label>
                <div class="signup-row">
                    <input id="signup-email" type="email" name="email" required autocomplete="email" placeholder="you@example.com" />
                    <input type="hidden" name="embed" value="1" />
                    <input type="hidden" name="tag" value="website-guides" />
                    <button type="submit">Notify me</button>
                </div>
                <p class="signup-note">A few emails a year. Unsubscribe anytime.</p>
            </form>
            <p class="cta-tip">Enjoying the guides? <a href="{tip_jar}" rel="noopener">Leave a tip</a> to help keep new cities coming.</p>
        </div>
    </section>
    </main>

    <footer class="site-footer">
        <div class="container">
            <nav aria-label="App links">
                <a href="../stamped-app.html">Stamped!</a>
                <a href="index.html">All city guides</a>
                <a href="../contact.html">Support</a>
                <a href="../privacy.html">Privacy</a>
                <a href="{tip_jar}" rel="noopener">Tip jar</a>
            </nav>
            <p>Landmark details come from the Stamped! app. Photos are openly licensed, mostly from Wikimedia Commons; each is credited with its author, license and source. Apple, the Apple logo, iPhone, iPad, Mac and Apple Vision Pro are trademarks of Apple Inc. App Store and Mac App Store are service marks of Apple Inc.</p>
            <p>© 2026 George Clinkscales Jr.</p>
        </div>
    </footer>
{scripts}</body>
</html>
"""
# Tip jar: a Stripe Payment Link ("Customers choose what to pay", $1–$100). Filled in here rather
# than through .format() so every page builder that uses FOOT gets it without passing it along.
TIP_JAR = "https://buy.stripe.com/aFabIVa0y4D4dQ4f7248000"
FOOT = FOOT.replace("{tip_jar}", TIP_JAR)


def jsonld(items):
    return "\n".join("    " + line for line in json.dumps(items, ensure_ascii=False, indent=4).splitlines())


def place_center(landmarks):
    """The average position of a city's or campus's landmarks, or None if none has coordinates."""
    points = [(l["latitude"], l["longitude"]) for l in landmarks
              if isinstance(l.get("latitude"), (int, float)) and isinstance(l.get("longitude"), (int, float))]
    if not points:
        return None
    return (sum(p[0] for p in points) / len(points), sum(p[1] for p in points) / len(points))


def km_between(a, b):
    from math import asin, cos, radians, sin, sqrt
    dlat, dlon = radians(b[0] - a[0]), radians(b[1] - a[1])
    h = sin(dlat / 2) ** 2 + cos(radians(a[0])) * cos(radians(b[0])) * sin(dlon / 2) ** 2
    return 6371 * 2 * asin(sqrt(h))


# City and campus pages link to each other when they're this close (km), for visitors and search engines
NEARBY_KM = 80


def nearby_pages(center, candidates, folder, limit=8):
    """[(name, slug)] of `candidates` ({name: center}) within NEARBY_KM of `center` whose page exists in
    `folder`, nearest first."""
    if center is None:
        return []
    close = sorted((km_between(center, c), name) for name, c in candidates.items()
                   if c is not None and km_between(center, c) <= NEARBY_KM)
    return [(name, slug(name)) for d, name in close if d > 0.5 and (folder / f"{slug(name)}.html").exists()][:limit]


def state_of(place):
    """The state guide a city or campus belongs to (only Michigan has one so far), or None."""
    for state, info in STATES.items():
        if place in info["cities"] or place in [name for name, _ in info["campuses"]]:
            return state
    return None


def landmark_ld(l, extra=None):
    """A landmark as schema.org: a historic building that is also a tourist attraction, with its position."""
    item = {"@type": ["LandmarksOrHistoricalBuildings", "TouristAttraction"], "name": l["name"]}
    if known(l.get("address")):
        item["address"] = l["address"]
    if isinstance(l.get("latitude"), (int, float)) and isinstance(l.get("longitude"), (int, float)):
        item["geo"] = {"@type": "GeoCoordinates", "latitude": round(l["latitude"], 6), "longitude": round(l["longitude"], 6)}
    return {**item, **(extra or {})}


def local_photos(photos, prefix=""):
    """`photos` with each image pointed at its small local WebP copy (localize_photos.py writes them
    to stamped-cities/photos/), so pages don't hotlink Wikimedia. The credit fields stay exactly as
    they are; `remote` keeps the original address. A photo with no local copy keeps its old one."""
    manifest_file = OUT / "photos" / "manifest.json"
    manifest = json.loads(manifest_file.read_text(encoding="utf-8")) if manifest_file.exists() else {}
    result = {}
    for landmark_id, photo in photos.items():
        copy = manifest.get(photo["src"])
        if copy:
            photo = {**photo, "src": f'{prefix}photos/{copy["file"]}', "width": copy["width"],
                     "height": copy["height"], "remote": photo["src"]}
        result[landmark_id] = photo
    return result


def photo_figure(photo, name, eager=False):
    """A landmark photo with its required credit line (author, license, link to the file page)."""
    if not photo:
        return ""
    license_html = e(photo["license"])
    if photo.get("licenseUrl"):
        license_html = f'<a href="{e(photo["licenseUrl"])}" rel="license noopener">{license_html}</a>'
    loading = 'fetchpriority="high"' if eager else 'loading="lazy" decoding="async"'
    return (f'<figure class="landmark-photo"><img src="{e(photo["src"])}" width="{photo["width"]}" height="{photo["height"]}" '
            f'alt="{e(name)}" {loading} referrerpolicy="no-referrer" />'
            f'<figcaption>Photo: <a href="{e(photo["page"])}" rel="noopener">{e(photo["author"])}</a>, {license_html}, via {e(photo.get("site", "Wikimedia Commons"))}</figcaption></figure>')


def suggest_section(place, url, heading, intro, kinds):
    """A short form that opens the visitor's own email app with the suggestion filled in (suggest.js)."""
    options = "".join(
        f'\n                    <label><input type="radio" name="kind" value="{e(k)}"{" checked" if i == 0 else ""} /> '
        f'{"An" if k[0] in "AEIOU" else "A"} {e(k.lower())}</label>'
        for i, k in enumerate(kinds))
    return f"""
    <section class="suggest" aria-labelledby="suggest-title">
        <div class="container">
            <h2 id="suggest-title" class="section-title">{e(heading)}</h2>
            <p class="map-hint">{e(intro)}</p>
            <form class="suggest-form" data-place="{e(place)}" data-page="{url}">
                <fieldset>
                    <legend class="fact-label">I'm suggesting</legend>{options}
                </fieldset>
                <label>What is it, and where?<textarea name="details" rows="4" maxlength="2000" required></textarea></label>
                <label>A link we can check (optional)<input type="url" name="source" maxlength="300" placeholder="https://" /></label>
                <div class="photo-fields" hidden>
                    <label>Credit the photo to<input type="text" name="credit" maxlength="100" autocomplete="name" placeholder="Your name, as it should appear" /></label>
                    <label class="check"><input type="checkbox" name="own" /> <span>I took this photo myself.</span></label>
                    <label class="check"><input type="checkbox" name="license" /> <span>I share it under <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noopener">CC BY 4.0</a>: Stamped! may use it free, in the app and on this site, credited to the name above.</span></label>
                    <p class="suggest-note">Your email app opens next. Attach the photo there, full size if you can. Every photo is looked at before it's used.</p>
                </div>
                <button type="submit">Write the email</button>
                <p class="suggest-note">Opens your email app with this filled in, addressed to GeorgeClinkscalesDev@proton.me.</p>
                <p class="suggest-status" aria-live="polite"></p>
            </form>
        </div>
    </section>
"""


# Expedia Group Affiliate Program (Partnerize). The same camref as the app's Find Hotels
# button; pubref labels these clicks "website" in Expedia's reports.
EXPEDIA_CAMREF = "1110lStp6"


def stay_destination(city, country):
    """The search-box text for hotels in a Stamped city, e.g. "Chicago, United States"."""
    name = "Minneapolis" if city == "Minnesota" else city   # Stamped calls Minneapolis "Minnesota"
    return name if name in country else f"{name}, {country}"


def hotel_link(city, country, pins):
    """A tracked Expedia hotel search for the city, centred on its landmarks like the app's."""
    return expedia_link(stay_destination(city, country), pins)


def expedia_link(destination, pins):
    """A tracked Expedia hotel search for a place (a city or a campus name)."""
    query = [("destination", destination)]
    if pins:
        lat = sorted(l["latitude"] for l in pins)[len(pins) // 2]
        lng = sorted(l["longitude"] for l in pins)[len(pins) // 2]
        query.append(("latLong", f"{lat:.5f},{lng:.5f}"))
    search = "https://www.expedia.com/Hotel-Search?" + "&".join(f"{k}={quote(v, safe='')}" for k, v in query)
    return f"https://prf.hn/click/camref:{EXPEDIA_CAMREF}/pubref:website/destination:{quote(search, safe='')}"


# Hotels.com's own Partnerize campaign (program us-hcom), the same camref as the app's Compare on
# Hotels.com button. Checked 14 Dec 2026: lands on hotels.com's partner network with this camref.
HOTELS_COM_CAMREF = "1100l6yuAk"


def hotels_com_link(destination, pins):
    """A tracked Hotels.com hotel search for a place, centred on its landmarks."""
    query = [("destination", destination)]
    if pins:
        lat = sorted(l["latitude"] for l in pins)[len(pins) // 2]
        lng = sorted(l["longitude"] for l in pins)[len(pins) // 2]
        query.append(("latLong", f"{lat:.5f},{lng:.5f}"))
    search = "https://www.hotels.com/Hotel-Search?" + "&".join(f"{k}={quote(v, safe='')}" for k, v in query)
    return f"https://prf.hn/click/camref:{HOTELS_COM_CAMREF}/pubref:website/destination:{quote(search, safe='')}"


# Booking.com through CJ: our publisher ID and the Booking.com North America ad that allows deep
# links ("Accommodation Banners - V1"), the same as the app's Compare on Booking.com button.
# sid labels these clicks "website" in CJ's reports. Checked 2 Nov 2026: lands on the same search
# with Booking's CJ tracking (aid, utm_source=affnetcj).
BOOKING_CJ_PID = "101916313"
BOOKING_CJ_AD_ID = "17370148"


def booking_link(destination, pins):
    """A tracked Booking.com hotel search for a place, centred on its landmarks."""
    query = [("ss", destination)]
    if pins:
        lat = sorted(l["latitude"] for l in pins)[len(pins) // 2]
        lng = sorted(l["longitude"] for l in pins)[len(pins) // 2]
        query += [("latitude", f"{lat:.5f}"), ("longitude", f"{lng:.5f}")]
    search = "https://www.booking.com/searchresults.html?" + "&".join(f"{k}={quote(v, safe='')}" for k, v in query)
    return f"https://www.tkqlhce.com/click-{BOOKING_CJ_PID}-{BOOKING_CJ_AD_ID}?sid=website&url={quote(search, safe='')}"


# GetYourGuide partner ID. Search links (/s/?q=) with it are credited to Stamped!;
# cmp labels these clicks "website" in GetYourGuide's reports (the app uses "app").
GETYOURGUIDE_PARTNER_ID = "PBXFUP9"


def tours_link(city, country):
    """A GetYourGuide search for tours in the city, credited to Stamped!."""
    name = "Minneapolis" if city == "Minnesota" else city
    q = name if name in country else f"{name}, {country}"
    return f"https://www.getyourguide.com/s/?partner_id={GETYOURGUIDE_PARTNER_ID}&cmp=website&q={quote(q, safe='')}"


# Vrbo USA's Partnerize camref (Creator Hub → Search widgets → vrbo.com), the same as the app's
# Vacation Rentals on Vrbo button; pubref labels these clicks "website".
VRBO_CAMREF = "1100l6yuA7"


def rentals_link(city, country):
    """A tracked Vrbo search for vacation rentals in the city."""
    return vrbo_link(stay_destination(city, country))


def vrbo_link(destination):
    """A tracked Vrbo search for vacation rentals at a place (a city or a campus name)."""
    search = f"https://www.vrbo.com/search?destination={quote(destination, safe='')}"
    return f"https://prf.hn/click/camref:{VRBO_CAMREF}/pubref:website/destination:{quote(search, safe='')}"


# Viator partner ID and campaign number (Viator Partner Program); campaign labels these clicks
# "website" in Viator's reports (the app uses "app").
VIATOR_PARTNER_ID = "P00329078"
VIATOR_CAMPAIGN_NUMBER = "42383"


def viator_link(city, country):
    """A Viator search for tours in the city, credited to Stamped!."""
    name = "Minneapolis" if city == "Minnesota" else city
    q = name if name in country else f"{name}, {country}"
    return (f"https://www.viator.com/searchResults/all?text={quote(q, safe='')}"
            f"&pid={VIATOR_PARTNER_ID}&mcid={VIATOR_CAMPAIGN_NUMBER}&medium=link&campaign=website")


def fit_names(names, text, place="", limit=160):
    """`text(names)` with up to three names, as many as fit a search result's description (about 160 characters).
    Apple stores go last: they're rarely what someone searching for a city's landmarks wants to see first.
    The place's own name at the end of a landmark's ("Castle Hill, Nice") is left off: the text already says it."""
    if place:
        names = [re.sub(rf"(?:, {re.escape(place)}(?: City)?| \({re.escape(place)}\))$", "", name) for name in names]
    names = sorted(names, key=lambda name: name.startswith("Apple ") and name != "Apple Park")
    for k in (3, 2, 1):
        some = names[:k]
        out = text(some[0] if len(some) == 1 else ", ".join(some[:-1]) + " and " + some[-1])
        if len(out) <= limit:
            break
    return out


# Landmarks to name in a city's description when the first ones in the app's data aren't what people look for
LEAD_LANDMARKS = {"Detroit": ["Guardian Building", "Michigan Central", "Fisher Building"]}


def names_architect(value):
    """Whether the app's architect text names someone ("Unknown (medieval)" and "N/A (urban market)" don't)."""
    return bool(known(value)) and not re.match(r"(?i)(unknown|n/a|various|traditional|natural|medieval|local|early islamic|"
                                               r"royal gardens|ancient)\b", str(value).strip())


def city_promise(landmarks):
    """What the page tells you, for its description: only as much as the data has."""
    named = sum(names_architect(l.get("architect")) for l in landmarks)
    if named == len(landmarks) and all(year_label(l["yearBuilt"]) for l in landmarks):
        return "Who designed them, when they were built and their history."
    return "Architects where known, build dates and history." if named else "Build dates and history."


def city_page(city, landmarks, details, siblings, photos, links=None, campuses_near=()):
    country, continent = PLACES[city]
    s = slug(city)
    url = f"{SITE}/stamped-cities/{s}.html"
    n = len(landmarks)
    noun = "landmark" if n == 1 else "landmarks"
    # Leads with what people type: "<city> landmarks", then "<city> architecture" (Search Console, Dec 2026)
    title = f"{city} Landmarks and Architecture: {n} to See | Stamped!"
    if n == 1 or len(title) > 65:
        title = f"{city} Landmarks and Architecture | Stamped!"
    count = f"{n} {city} landmarks" if n > 1 else f"A {city} landmark"
    names = [l["name"] for l in landmarks]
    lead = [name for name in LEAD_LANDMARKS.get(city, []) if name in names]
    description = fit_names(lead + [name for name in names if name not in lead],
                            lambda some: f"{count} on one map, including {some}. {city_promise(landmarks)}"
                            if n > 1 else f"{some} in {city}, {country}: who designed it, when it was built and its history, with a map.", place=city)

    dated = [(year_sort(l["yearBuilt"]), l) for l in landmarks if year_sort(l["yearBuilt"]) is not None]
    oldest = min(dated, key=lambda x: x[0])[1] if dated else None
    tall = [l for l in landmarks if isinstance(l["height"], (int, float)) and l["height"] > 0]
    tallest = max(tall, key=lambda l: l["height"]) if tall else None
    # Notes in brackets go first: the slash in "N/A" or "Various (Norman/Angevin)" doesn't separate two architects
    architects = {a.strip() for l in landmarks
                  for a in re.split(r"\s*(?:/|;)\s*", re.sub(r"\s*\([^)]*\)", "", re.sub(r"(?i)^n/a\b", "", str(l["architect"]))))
                  if names_architect(a) and "unknown" not in a.lower()}

    ld = [
        {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Stamped!", "item": f"{SITE}/stamped-app.html"},
            {"@type": "ListItem", "position": 2, "name": "City guides", "item": f"{SITE}/stamped-cities/index.html"},
            {"@type": "ListItem", "position": 3, "name": city, "item": url}]},
        {"@context": "https://schema.org", "@type": "ItemList", "name": f"Architectural landmarks in {city}",
         "numberOfItems": n, "itemListElement": [
            {"@type": "ListItem", "position": i + 1, "item": landmark_ld(l)}
            for i, l in enumerate(landmarks)]},
        {"@context": "https://schema.org", "@type": "TouristDestination", "name": city, "url": url,
         "containedInPlace": {"@type": "Country", "name": country},
         "touristType": ["Architecture lovers", "History lovers"]},
    ]

    head = HEAD.format(title=e(title), description=e(description), url=url, site=SITE,
                       jsonld=jsonld(ld), app_store=APP_STORE)
    # Share previews show one of the city's own landmark photos, not the app logo. Like the school
    # pages, this keeps the original full-size JPEG: previews need an absolute address and not every app shows WebP.
    first = next((l for l in landmarks if l["id"] in photos), None)
    if first:
        head = share_photo(head, photos[first["id"]], f"{first['name']}, one of the landmarks in {city}")
    out = [head]
    out.append(f"""
    <main id="main">
    <section class="hero">
        <div class="container">
            <nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">City guides</a> <span aria-hidden="true">/</span> <a href="{slug(continent)}.html">{e(continent)}</a> <span aria-hidden="true">/</span> {e(country)}</nav>
            <p class="kicker">{e(details.get('nickname') or 'City guide')}</p>
            <h1>{e(city)} landmarks and architecture</h1>{coming_soon_note(city)}
            <p class="lead">{e(details.get('funFact', ''))}</p>
            <ul class="stats">
                <li><strong>{n}</strong><span>{noun.title()}</span></li>""")
    hero_photos = [l for l in landmarks if l["id"] in photos][:3]
    if oldest:
        out.append(f"""
                <li><strong>{e(year_label(oldest['yearBuilt']))}</strong><span>Oldest · {e(oldest['name'])}</span></li>""")
    if tallest:
        out.append(f"""
                <li><strong>{round(tallest['height']):,} m</strong><span>Tallest · {e(tallest['name'])}</span></li>""")
    if architects:
        out.append(f"""
                <li><strong>{len(architects)}</strong><span>Architect{'s' if len(architects) != 1 else ''}</span></li>""")
    out.append("""
            </ul>""")
    if hero_photos:
        tiles = "".join(
            f'<li><a href="#{e(l["id"])}"><img src="{e(photos[l["id"]]["src"])}" width="{photos[l["id"]]["width"]}" '
            f'height="{photos[l["id"]]["height"]}" alt="{e(l["name"])}" {"fetchpriority=\"high\"" if i == 0 else "loading=\"lazy\""} '
            f'referrerpolicy="no-referrer" /><span>{e(l["name"])}</span></a></li>'
            for i, l in enumerate(hero_photos))
        out.append(f"""
            <ul class="hero-photos count-{len(hero_photos)}">{tiles}</ul>""")
    out.append("""
        </div>
    </section>
""")

    # Live Apple Map with Look Around (filled in by map.js; stays hidden without a token or if MapKit fails)
    pins = [l for l in landmarks if isinstance(l.get("latitude"), (int, float)) and isinstance(l.get("longitude"), (int, float))]
    if pins:
        map_data = {"landmarks": [
            {"id": l["id"], "name": l["name"], "lat": l["latitude"], "lng": l["longitude"],
             "subtitle": " · ".join(x for x in [year_label(l["yearBuilt"]), str(l["architect"]) if known(l.get("architect")) else ""] if x)}
            for l in pins]}
        out.append(f"""
    <section class="city-map-section" data-city-map hidden aria-labelledby="map-title">
        <div class="container">
            <h2 id="map-title" class="section-title">Map and Look Around</h2>
            <p class="map-hint">Tap a numbered pin to see that landmark from the street with Apple Look Around.</p>
            <div class="map-layout">
                <div class="city-map" role="region" aria-label="Map of the landmarks in {e(city)}"></div>
                <div class="look-around-wrap">
                    <div class="look-around"></div>
                    <p class="look-around-status" aria-live="polite"></p>
                </div>
            </div>
            <div class="nearby" data-nearby hidden>
                <h3 class="nearby-title">Eat and stay near <span class="nearby-landmark"></span></h3>
                <div class="nearby-grid">
                    <div class="nearby-group"><h4 class="fact-label">Restaurants</h4><ul class="nearby-list" data-list="restaurants"></ul></div>
                    <div class="nearby-group"><h4 class="fact-label">Hotels</h4><ul class="nearby-list" data-list="hotels"></ul></div>
                </div>
                <p class="nearby-note">From Apple Maps. Walking times are estimates from straight-line distance.</p>
            </div>
        </div>
        <script type="application/json" id="map-data">{json.dumps(map_data, ensure_ascii=False).replace("</", "<\\/")}</script>
    </section>
""")

    # Arrival facts
    facts = []
    if known(details.get("airportName")):
        code = details.get("airportCode")
        code = f" ({e(code)})" if known(code) and code.strip() != details["airportName"].strip() else ""
        facts.append(("Fly into", e(details["airportName"]) + code, details.get("airportInfo")))
    if known(details.get("currencyInfo")):
        facts.append(("Currency", e(details["currencyInfo"]), None))
    if known(details.get("language")):
        facts.append(("Language", e(details["language"]), details.get("languageInfo")))
    if known(details.get("transportation")):
        facts.append(("Getting around", e(details["transportation"]), details.get("transportationFact")))
    hotels = hotel_link(city, country, pins)
    facts.append(("Where to stay",
                  f'<a class="hotel-link" href="{e(hotels)}" rel="sponsored noopener" target="_blank">Find hotels in {e(city)} on Expedia</a>'
                  f' <a class="hotel-link" href="{e(booking_link(stay_destination(city, country), pins))}" rel="sponsored noopener" target="_blank">Compare on Booking.com</a>'
                  f' <a class="hotel-link" href="{e(hotels_com_link(stay_destination(city, country), pins))}" rel="sponsored noopener" target="_blank">Compare on Hotels.com</a>'
                  f' <a class="hotel-link" href="{e(rentals_link(city, country))}" rel="sponsored noopener" target="_blank">Vacation rentals on Vrbo</a>',
                  "Stamped! may earn a commission when you book through these links."))
    facts.append(("Tours and tickets",
                  f'<a class="hotel-link" href="{e(tours_link(city, country))}" rel="sponsored noopener" target="_blank">Find tours in {e(city)} on GetYourGuide</a>'
                  f' <a class="hotel-link" href="{e(viator_link(city, country))}" rel="sponsored noopener" target="_blank">More tours on Viator</a>',
                  "Skip-the-line tickets and guided tours of the landmarks. Stamped! may earn a commission."))
    if facts:
        out.append("""
    <section class="facts" aria-labelledby="facts-title">
        <div class="container">
            <h2 id="facts-title" class="section-title">Before you go</h2>
            <ul class="fact-grid">""")
        for label, value, more in facts:
            more_html = f"<p>{e(more)}</p>" if known(more) else ""
            out.append(f"""
                <li><span class="fact-label">{label}</span><strong>{value}</strong>{more_html}</li>""")
        out.append("""
            </ul>
        </div>
    </section>
""")

    # Guided tour clip, when one was recorded for this city
    if city in TOUR_VIDEOS:
        name, height, stops = TOUR_VIDEOS[city]
        out.append(f"""
    <section class="tour" aria-labelledby="tour-title">
        <div class="container tour-layout">
            <div>
                <p class="kicker">Recorded in the app</p>
                <h2 id="tour-title" class="section-title">Fly the {e(city)} tour</h2>
                <p class="tour-text">Press play on the guided tour and Stamped! flies you over {e(city)} in photoreal 3D, past {e(stops)}, with a card and a Look Around preview at every stop.</p>
            </div>
            <div class="phone">
                <video src="../assets/videos/stamped/{name}.mp4" poster="../assets/videos/stamped/{name}-poster.webp" width="492" height="{height}"
                       controls muted playsinline preload="none" aria-label="Stamped! guided tour of {e(city)} on iPhone"></video>
            </div>
        </div>
    </section>
""")

    # Landmarks
    out.append(f"""
    <section class="landmarks" aria-labelledby="landmarks-title">
        <div class="container">
            <h2 id="landmarks-title" class="section-title">{n} {noun} in {e(city)}</h2>
            <ol class="landmark-list">""")
    for i, l in enumerate(landmarks, 1):
        meta = []
        if year_label(l["yearBuilt"]):
            meta.append(("Built", year_label(l["yearBuilt"])))
        if known(l.get("architect")):
            meta.append(("Architect", l["architect"]))
        if known(l.get("buildingStyle")):
            meta.append(("Style", l["buildingStyle"]))
        h = height_label(l.get("height"))
        if h:
            meta.append(("Height", h))
        elif known(l.get("height")) and not isinstance(l.get("height"), (int, float)):
            meta.append(("Height", l["height"]))
        if isinstance(l.get("numberOfStories"), int) and l["numberOfStories"] > 0:
            meta.append(("Stories", f"{l['numberOfStories']:,}"))
        use = l.get("newUse") if known(l.get("newUse")) else None
        if use:
            meta.append(("Today", use))
        meta_html = "".join(
            f"<div><dt>{e(k)}</dt><dd>{architect_html(l, links) if k == 'Architect' and links else e(v)}</dd></div>"
            for k, v in meta)
        address = f'<p class="address">{e(l["address"])}</p>' if known(l.get("address")) else ""
        out.append(f"""
                <li id="{e(l['id'])}"{' class="has-photo"' if l['id'] in photos else ''}>
                    {photo_figure(photos.get(l['id']), l['name'])}
                    <span class="landmark-number" aria-hidden="true">{i:02d}</span>
                    <h3>{e(l['name'])}</h3>
                    {address}
                    <p>{e(l['description'])}</p>
                    <dl>{meta_html}</dl>
                </li>""")
    out.append("""
            </ol>
        </div>
    </section>
""")

    out.append(suggest_section(
        city, url, f"Know {city} well?",
        "Locals know their city best. Suggest a landmark we're missing, a fix to one we have, "
        "or share your own photo of one. Every suggestion is checked before it goes into the app.",
        ["Landmark", "Correction", "Photo"]))

    # Campuses nearby and the state guide: links between city, state and college pages
    state = state_of(city)
    if campuses_near or state:
        chips = "".join(f'<li><a href="../stamped-colleges/{sl}.html">{e(name)}</a></li>' for name, sl in campuses_near)
        state_line = (f'<p>Part of the <a href="{slug(state)}.html">{e(state)} architecture guide</a>.</p>' if state else "")
        heading = f"College campuses near {city}" if campuses_near else f"More of {state}"
        out.append(f"""
    <section class="more-cities" aria-labelledby="near-title">
        <div class="container">
            <h2 id="near-title" class="section-title">{e(heading)}</h2>
            {state_line}{f'<ul class="city-chips">{chips}</ul>' if chips else ""}
        </div>
    </section>
""")

    # More cities on the same continent
    if siblings:
        links = "".join(f'<li><a href="{slug(c)}.html">{e(c)}</a></li>' for c in siblings)
        out.append(f"""
    <section class="more-cities" aria-labelledby="more-title">
        <div class="container">
            <h2 id="more-title" class="section-title">More cities in {e(continent)}</h2>
            <ul class="city-chips">{links}</ul>
        </div>
    </section>
""")

    out.append(FOOT.format(
        scripts=('    <script src="map-token.js"></script>\n    <script src="nearby.js"></script>\n    <script src="map.js"></script>\n' if pins else "")
                + '    <script src="suggest.js" defer></script>\n',
        app_store=APP_STORE,
        cta_title=f"Stamp all {n} in Stamped!" if n > 1 else "Stamp it in Stamped!",
        cta_text=f"Fly through {e(city)} in photoreal 3D, take its 10-question quiz, plan your days and earn a passport stamp at every landmark. Free on iPhone, iPad, Mac and Apple Vision Pro."))
    return "".join(out)


CONTINENT_INTROS = {
    "Europe": "From Roman temples to glass towers, Europe packs two thousand years of architecture into cities you can explore on foot.",
    "Asia": "Ancient temples, imperial palaces and some of the tallest towers on Earth, from the shrines of Kyoto to the skyline of Dubai.",
    "North America": "Art Deco skyscrapers, Prairie houses and bold new museums, from Havana to Honolulu.",
    "South America": "Modernist capitals, colonial churches and concrete landmarks, from Brasília to Cartagena.",
    "Africa": "The pyramids of Giza, Moroccan medinas and striking new museums, from Cairo to Cape Town.",
    "Oceania": "Harbor icons and modern landmarks, from the Sydney Opera House to the lakeside town of Queenstown.",
}


def continent_page(continent, cities, registry, details, photos):
    """One page per continent: every city in it, with a photo, nickname and landmark count."""
    s_cont = slug(continent)
    url = f"{SITE}/stamped-cities/{s_cont}.html"
    landmarks = [l for c in cities for l in registry[c]]
    countries = sorted({PLACES[c][0] for c in cities})
    dated = [(year_sort(l["yearBuilt"]), l) for l in landmarks if year_sort(l["yearBuilt"]) is not None]
    oldest = min(dated, key=lambda x: x[0])[1] if dated else None
    title = f"{continent} Architecture: {len(cities)} Cities, {len(landmarks):,} Landmarks | Stamped!"
    description = (f"Architecture guides to {len(cities)} cities in {continent}, from {cities[0]} to {cities[-1]}: "
                   f"{len(landmarks):,} landmarks with architects, build dates, styles and history, from the Stamped! app.")
    ld = [{"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "Stamped!", "item": f"{SITE}/stamped-app.html"},
        {"@type": "ListItem", "position": 2, "name": "City guides", "item": f"{SITE}/stamped-cities/index.html"},
        {"@type": "ListItem", "position": 3, "name": continent, "item": url}]}]

    def city_photo(city):
        for l in registry[city]:
            if l["id"] in photos:
                return l, photos[l["id"]]
        return None, None

    # Hero mosaic: the first photo from the three cities with the most landmarks
    hero = [city_photo(c) for c in sorted(cities, key=lambda c: -len(registry[c]))]
    hero = [(l, ph) for l, ph in hero if l][:3]

    out = [HEAD.format(title=e(title), description=e(description), url=url, site=SITE,
                       jsonld=jsonld(ld), app_store=APP_STORE)]
    out.append(f"""
    <main id="main">
    <section class="hero">
        <div class="container">
            <nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">City guides</a> <span aria-hidden="true">/</span> {e(continent)}</nav>
            <p class="kicker">Continent guide · Stamped!</p>
            <h1>{e(continent)}</h1>
            <p class="lead">{e(CONTINENT_INTROS.get(continent, ""))}</p>
            <ul class="stats">
                <li><strong>{len(cities)}</strong><span>Cities</span></li>
                <li><strong>{len(landmarks):,}</strong><span>Landmarks</span></li>
                <li><strong>{len(countries)}</strong><span>Countries</span></li>""")
    if oldest:
        out.append(f"""
                <li><strong>{e(year_label(oldest['yearBuilt']))}</strong><span>Oldest · {e(oldest['name'])}</span></li>""")
    out.append("""
            </ul>""")
    if hero:
        tiles = "".join(
            f'<li><a href="{slug(PLACES_BY_ID[l["id"]])}.html#{e(l["id"])}"><img src="{e(ph["src"])}" width="{ph["width"]}" height="{ph["height"]}" '
            f'alt="{e(l["name"])}" {"fetchpriority=\"high\"" if i == 0 else "loading=\"lazy\""} referrerpolicy="no-referrer" />'
            f'<span>{e(l["name"])} · {e(PLACES_BY_ID[l["id"]])}</span></a></li>'
            for i, (l, ph) in enumerate(hero))
        out.append(f"""
            <ul class="hero-photos count-{len(hero)}">{tiles}</ul>
            <p class="photo-note">{"; ".join(e(l["name"]) + ": " + e(credit_text(ph)) for l, ph in hero)}</p>""")
    out.append("""
        </div>
    </section>

    <section class="landmarks" aria-labelledby="cities-title">
        <div class="container">""")
    out.append(f"""
            <h2 id="cities-title" class="section-title">{len(cities)} cities in {e(continent)}</h2>
            <ul class="city-cards">""")
    for city in cities:
        l, ph = city_photo(city)
        img = (f'<img src="{e(ph["src"])}" width="{ph["width"]}" height="{ph["height"]}" alt="{e(l["name"])}, {e(city)}" '
               f'loading="lazy" decoding="async" referrerpolicy="no-referrer" />') if ph else '<span class="no-photo" aria-hidden="true"></span>'
        nick = details.get(city, {}).get("nickname")
        n = len(registry[city])
        out.append(f"""
                <li><a href="{slug(city)}.html">{img}<span class="city-card-text"><strong>{e(city)}</strong>{coming_soon_tag(city)}{f"<em>{e(nick)}</em>" if known(nick) else ""}<small>{e(PLACES[city][0])} · {n} landmark{"s" if n != 1 else ""}</small>{f'<span class="card-credit">{e(credit_text(ph))}</span>' if ph else ""}</span></a></li>""")
    out.append("""
            </ul>
        </div>
    </section>
""")
    others = "".join(f'<li><a href="{slug(k)}.html">{e(k)}</a></li>' for k in CONTINENTS if k != continent)
    out.append(f"""
    <section class="more-cities" aria-labelledby="more-title">
        <div class="container">
            <h2 id="more-title" class="section-title">Other continents</h2>
            <ul class="city-chips">{others}</ul>
        </div>
    </section>
""")
    out.append(FOOT.format(scripts="", app_store=APP_STORE, cta_title=f"Fly through {continent} in 3D.",
                           cta_text=f"All {len(cities)} cities, {len(landmarks):,} landmarks and a passport stamp for every one you visit. Free on iPhone, iPad, Mac and Apple Vision Pro."))
    return "".join(out)


# State guides: a continent-style page for one US state, plus its campuses
STATES = {
    "Michigan": {
        "cities": ["Detroit", "Mackinac Island", "Traverse City"],
        "campuses": [("Michigan State University", "michigan-state-university"),
                     ("University of Michigan", "university-of-michigan"),
                     ("Wayne State University", "wayne-state-university"),
                     ("Cranbrook Academy of Art", "cranbrook-academy-of-art"),
                     ("Central Michigan University", "central-michigan-university"),
                     ("Eastern Michigan University", "eastern-michigan-university"),
                     ("Western Michigan University", "western-michigan-university"),
                     ("Michigan Technological University", "michigan-technological-university")],
        "intro": "Detroit's Art Deco skyscrapers, the Mackinac Bridge, Victorian Mackinac Island and Traverse City's lighthouses, plus eight college campuses.",
    },
}


def state_page(state, info, registry, details, photos):
    """A continent page reshaped for one state: its cities, then links to its campus guides."""
    cities = [c for c in info["cities"] if c in registry]
    CONTINENT_INTROS[state] = info["intro"]
    page = continent_page(state, cities, registry, details, photos)
    campuses = info["campuses"]
    landmarks = sum(len(registry[c]) for c in cities)
    swaps = [
        (f"{state} Architecture: {len(cities)} Cities, {landmarks:,} Landmarks | Stamped!",
         f"{state} Landmarks: {len(cities)} Cities and {len(campuses)} Campuses | Stamped!"),
        (f"{state} Architecture: {len(cities)} Cities", f"{state} Architecture and Landmarks: {len(cities)} Cities, {len(campuses)} Campuses"),
        ("<p class=\"kicker\">Continent guide · Stamped!</p>", "<p class=\"kicker\">State guide · Stamped!</p>"),
        ("<span>Countries</span>", "<span>Campuses</span>"),
    ]
    for a, b in swaps:
        page = page.replace(a, b)
    page = page.replace("<li><strong>1</strong><span>Campuses</span></li>", f"<li><strong>{len(campuses)}</strong><span>Campuses</span></li>")
    chips = "".join(f'<li><a href="../stamped-colleges/{sl}.html">{e(name)}</a></li>' for name, sl in campuses)
    start = page.index('<section class="more-cities"')
    end = page.index("</section>", start) + len("</section>")
    page = page[:start] + f"""<section class="more-cities" aria-labelledby="more-title">
        <div class="container">
            <h2 id="more-title" class="section-title">{len(campuses)} campuses in {e(state)}</h2>
            <ul class="city-chips">{chips}</ul>
        </div>
    </section>""" + page[end:]
    return page


# Architects featured on stamped-app.html: name -> (match substrings, ASCII-folded and lowercased; one-line intro)
ARCHITECTS = {
    "Frank Lloyd Wright": (["frank lloyd wright"], "American architect (1867–1959) who pioneered the Prairie style and \"organic architecture\". He designed Fallingwater and the Guggenheim Museum in New York."),
    "Oscar Niemeyer": (["niemeyer"], "Brazilian modernist (1907–2012) known for sweeping concrete curves. He designed the major civic buildings of Brasília."),
    "Frank Gehry": (["gehry"], "Canadian-American architect (1929–2025) known for sculptural forms like the Guggenheim Bilbao and Walt Disney Concert Hall."),
    "I. M. Pei": (["i. m. pei", "i.m. pei", "im pei", "pei cobb", "pei partnership"], "Chinese-American modernist (1917–2019) behind the Louvre Pyramid and Hong Kong's Bank of China Tower."),
    "Zaha Hadid": (["zaha hadid"], "Iraqi-British architect (1950–2016) known for fluid, futuristic forms. In 2004 she became the first woman to win the Pritzker Prize."),
    "Herzog & de Meuron": (["herzog"], "Swiss firm founded in Basel by Jacques Herzog and Pierre de Meuron, known for Tate Modern in London and the National Stadium in Beijing."),
    "Mies van der Rohe": (["mies van der rohe"], "German-American modernist (1886–1969) and a master of steel and glass, remembered for the motto \"less is more\"."),
    "Renzo Piano": (["renzo piano"], "Italian architect, born in 1937, who co-designed the Centre Pompidou in Paris and designed the Shard in London."),
    "Jean Nouvel": (["jean nouvel"], "French architect, born in 1945, known for light-filtering designs like the Louvre Abu Dhabi. He won the Pritzker Prize in 2008."),
    "Santiago Calatrava": (["calatrava"], "Spanish architect and engineer, born in 1951, known for skeletal, bird-like structures like the Oculus in New York."),
    "Le Corbusier": (["le corbusier"], "Swiss-French pioneer of modern architecture (1887–1965). Seventeen of his works are listed together as a UNESCO World Heritage Site."),
    "Antoni Gaudí": (["gaudi"], "Catalan architect (1852–1926) and the master of Modernisme behind the Sagrada Família in Barcelona."),
    "Adrian Smith": (["adrian smith"], "American architect, born in 1944, who designed the Burj Khalifa while at Skidmore, Owings & Merrill. In 2006 he co-founded Adrian Smith + Gordon Gill Architecture in Chicago."),
}


def credit_text(photo):
    """Plain-text credit for photos inside links (a link can't hold another link)."""
    return f"Photo: {photo['author']}, {photo['license']}, {photo.get('site', 'Wikimedia Commons')}"


def fold(text):
    return unicodedata.normalize("NFKD", str(text)).encode("ascii", "ignore").decode().lower()


def architect_slug(name):
    return "architect-" + slug(name.replace("&", "and"))


MIN_WORKS = 3   # an architect needs this many buildings in the app to get a page


def curated_architect(name):
    """The featured architect (ARCHITECTS) a name belongs to, when exactly one matches it."""
    matches = [a for a, (patterns, _) in ARCHITECTS.items() if any(p in fold(name) for p in patterns)]
    return matches[0] if len(matches) == 1 else None


def oldest_first(works):
    """The app's order: oldest first, undated last, then by name."""
    return sorted(works, key=lambda work: (year_sort(work[1]["yearBuilt"]) is None,
                                           year_sort(work[1]["yearBuilt"]) or 0, work[1]["name"]))


def without_repeats(works):
    """`works` with each building once. The app lists some campus buildings under the city and the
    campus; they share a name and sit within 300 m of each other. The city's copy wins."""
    kept = []
    for place, l in works:
        twin = next((i for i, (_, other) in enumerate(kept) if fold(other["name"]) == fold(l["name"])
                     and km_between((other["latitude"], other["longitude"]), (l["latitude"], l["longitude"])) < 0.3), None)
        if twin is None:
            kept.append((place, l))
        elif place in PLACES and kept[twin][0] not in PLACES:
            kept[twin] = (place, l)
    return kept


class ArchitectLinks:
    """Which architects get a page, and the page each landmark's architect name links to.

    The featured ARCHITECTS keep their hand-written intros and match by substring, as before.
    Every other architect or firm with MIN_WORKS buildings, grouped the way the app's
    ArchitectIndex.swift does (architect_index.py), gets a page too. Joint credits the app keeps
    whole ("A / B" where B has no other building) get no page of their own."""

    def __init__(self, registry):
        self.index = ArchitectIndex(registry)
        self.pages = {}    # display name -> (intro or None, [(place, landmark)])
        for name, (patterns, intro) in ARCHITECTS.items():
            works = [(place, l) for place, items in registry.items() for l in items
                     if any(pattern in fold(l["architect"]) for pattern in patterns)]
            self.pages[name] = (intro, oldest_first(without_repeats(works)))
        featured_slugs = {architect_slug(name) for name in ARCHITECTS}
        for name_key, works in self.index.landmarks.items():
            name = self.index.display_names[name_key]
            covered = any(p in fold(name) for patterns, _ in ARCHITECTS.values() for p in patterns)
            if (len(works) < MIN_WORKS or not is_linkable(name) or covered or " / " in name or ";" in name
                    or architect_slug(name) in featured_slugs):
                continue
            for alias in ALIASES.get(name, []):
                works = works + self.index.landmarks.get(architect_key(alias), [])
            self.pages[name] = (None, oldest_first(without_repeats(works)))
        # Architect key -> page slug, for linking names on city and campus pages
        self.slugs = {}
        for name_key in self.index.landmarks:
            name = self.index.display_names[name_key]
            page = (curated_architect(name) or (name if name in self.pages else None)
                    or next((a for a, others in ALIASES.items() if name in others and a in self.pages), None))
            if page:
                self.slugs[name_key] = architect_slug(page)

    def slug_for(self, name):
        return self.slugs.get(architect_key(name))


def architect_html(landmark, links, prefix=""):
    """The landmark's architect text, escaped, with each name that has a page linked to it."""
    text = str(landmark["architect"]).strip()
    out, position = [], 0
    for name in links.index.names_of(landmark):
        page = links.slug_for(name)
        at = text.find(name, position)
        if not page or at < 0:
            continue
        out.append(e(text[position:at]) + f'<a href="{prefix}{page}.html">{e(name)}</a>')
        position = at + len(name)
    out.append(e(text[position:]))
    return "".join(out)


def generated_intro(name, works):
    """A one-line intro from the app's data, for architects without a hand-written one."""
    places = list(dict.fromkeys(place for place, _ in works))
    if len(places) > 3:
        places = places[:3] + [f"{len(places) - 3} more"]
    where = places[0] if len(places) == 1 else ", ".join(places[:-1]) + " and " + places[-1]
    intro = f"Stamped! has {len(works)} buildings by {name}, in {where}."
    dated = [(year_sort(l["yearBuilt"]), l) for _, l in works if year_sort(l["yearBuilt"]) is not None]
    if dated:
        first, last = min(dated, key=lambda d: d[0]), max(dated, key=lambda d: d[0])
        if first[0] != last[0]:
            intro += (f" They date from {year_label(first[1]['yearBuilt'])} ({first[1]['name']})"
                      f" to {year_label(last[1]['yearBuilt'])} ({last[1]['name']}).")
    return intro


def work_link(place, landmark):
    """Where a work's card links: its city guide, or its school page when it's on a campus."""
    if place in PLACES:
        return f'{slug(place)}.html#{e(landmark["id"])}'
    if (COLLEGES / f"{slug(place)}.html").exists():
        return f'../stamped-colleges/{slug(place)}.html#{e(landmark["id"])}'
    return None


def first_sentence(text, limit=190):
    """The first sentence of a landmark's description, for its card; "" when it's too long to fit."""
    m = re.match(r"(.{40,}?[a-z0-9)'’\"”](?<!\bSt)(?<!\bDr)(?<!\bMt)(?<!\bMr)(?<!\bJr)(?<!\bNo)[.!?])(?=\s+[A-Z'‘\"“]|$)", str(text or "").strip())
    sentence = m.group(1) if m else str(text or "").strip()
    return sentence if len(sentence) <= limit else ""


def join_names(names):
    return names[0] if len(names) == 1 else ", ".join(names[:-1]) + " and " + names[-1]


def related_architects(name, pages, limit=8):
    """Architects with the most places in common with `name`, then the featured ones."""
    mine = {place for place, _ in pages[name][1]}
    shared = sorted(((len(mine & {place for place, _ in works}), other) for other, (_, works) in pages.items()
                     if other != name), key=lambda pair: (-pair[0], sort_name(pair[1])))
    names = [other for count, other in shared if count][:limit]
    return names + [a for a in ARCHITECTS if a != name and a not in names][:max(0, limit - len(names))]


def architect_page(name, intro, works, photos, pages):
    """An architect's introduction and every building of theirs in the app, linking to its guide."""
    url = f"{SITE}/stamped-cities/{architect_slug(name)}.html"
    kind, years, wiki, bio = BIOS.get(name, ("Organization" if name.startswith("Apple") else "Person", None, None, None))
    summary = generated_intro(name, works)
    lead = bio or intro or summary
    count = len(works)
    by_place = {}
    for place, _ in works:
        by_place[place] = by_place.get(place, 0) + 1
    places = sorted(by_place, key=lambda p: (-by_place[p], slug(p)))
    noun = "Building" if count == 1 else "Buildings"
    title = f"{name} Buildings: {count} to Visit | Stamped!"
    where = join_names(places) if len(places) <= 3 else ", ".join(places[:3]) + " and more"
    highlights = [l["name"] for _, l in works if l["id"] in photos][:3]
    description = f"See {count} {name} {noun.lower()} in {where}" + (f", including {highlights[0]}" if highlights else "") + ". Photos, dates, styles and maps."
    person = {"@context": "https://schema.org", "@type": kind, "name": name, "description": lead, "url": url}
    if kind == "Person":
        person["jobTitle"] = "Engineer" if name == "Gustave Eiffel" else "Architect"
    if wiki:
        person["sameAs"] = f"https://en.wikipedia.org/wiki/{wiki}"
    items = []
    for i, (place, l) in enumerate(works, 1):
        href = work_link(place, l)
        page_url = {"url": href.replace("../", f"{SITE}/") if href.startswith("../") else f"{SITE}/stamped-cities/{href}"} if href else None
        items.append({"@type": "ListItem", "position": i, "item": landmark_ld(l, page_url)})
    ld = [person,
          {"@context": "https://schema.org", "@type": "ItemList", "name": f"{name} buildings", "numberOfItems": count, "itemListElement": items},
          {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
              {"@type": "ListItem", "position": 1, "name": "Stamped!", "item": f"{SITE}/stamped-app.html"},
              {"@type": "ListItem", "position": 2, "name": "Architects", "item": f"{SITE}/stamped-cities/architects.html"},
              {"@type": "ListItem", "position": 3, "name": name, "item": url}]}]
    head = HEAD.format(title=e(title), description=e(description), url=url, site=SITE, jsonld=jsonld(ld), app_store=APP_STORE)
    # Share previews show one of the buildings, as on the city pages
    first = next((l for _, l in works if l["id"] in photos), None)
    if first and str(photos[first["id"]].get("remote", photos[first["id"]]["src"])).startswith("http"):
        head = share_photo(head, photos[first["id"]], f"{first['name']}, a building by {name}")
    out = [head]
    years_line = f" · {e(years)}" if years else ""
    out.append(f"""
    <main id="main">
    <section class="hero">
        <div class="container">
            <nav class="crumbs" aria-label="Breadcrumb"><a href="../stamped-app.html">Stamped!</a> <span aria-hidden="true">/</span> <a href="architects.html">Architects</a></nav>
            <p class="kicker">Architect · {count} {noun.lower()} in Stamped!{years_line}</p>
            <h1>{e(name)}</h1>
            <p class="lead">{e(lead)}</p>
        </div>
    </section>

    <section class="landmarks" aria-labelledby="works-title">
        <div class="container">
            <h2 id="works-title" class="section-title">{e(name)} buildings to visit</h2>{f"""
            <p class="works-intro">{e(summary)}</p>""" if lead != summary else ""}
            <ul class="city-cards">""")
    for place, l in works:
        ph = photos.get(l["id"])
        alt = f'{l["name"]} in {place}, by {name}'
        img = (f'<img src="{e(ph["src"])}" width="{ph["width"]}" height="{ph["height"]}" alt="{e(alt)}" '
               f'loading="lazy" decoding="async" referrerpolicy="no-referrer" />') if ph else '<span class="no-photo" aria-hidden="true"></span>'
        meta = " · ".join(x for x in [e(place), e(year_label(l["yearBuilt"])), e(l["buildingStyle"]) if known(l.get("buildingStyle")) else ""] if x)
        about = first_sentence(l.get("description"))
        about = f'<span class="card-about">{e(about)}</span>' if about else ""
        credit = f'<span class="card-credit">{e(credit_text(ph))}</span>' if ph else ""
        inner = f'{img}<span class="city-card-text"><strong>{e(l["name"])}</strong><small>{meta}</small>{about}{credit}</span>'
        href = work_link(place, l)
        out.append(f"""
                <li>{f'<a href="{href}">{inner}</a>' if href else f'<div class="card-static">{inner}</div>'}</li>""")
    guides = []
    for place in places:
        href = work_link(place, next(l for p, l in works if p == place))
        if href:
            guides.append(f'<li><a href="{href.split("#")[0]}">{e(place)} ({by_place[place]})</a></li>')
    guides_html = f"""

    <section class="more-cities" aria-labelledby="places-title">
        <div class="container">
            <h2 id="places-title" class="section-title">Where to see {e(name)}'s work</h2>
            <ul class="city-chips">{"".join(guides)}</ul>
        </div>
    </section>""" if guides else ""
    others = "".join(f'<li><a href="{architect_slug(a)}.html">{e(a)}</a></li>' for a in related_architects(name, pages))
    out.append(f"""
            </ul>
        </div>
    </section>{guides_html}

    <section class="more-cities" aria-labelledby="more-title">
        <div class="container">
            <h2 id="more-title" class="section-title">More architects</h2>
            <ul class="city-chips">{others}<li><a href="architects.html">All architects</a></li></ul>
        </div>
    </section>
""")
    out.append(FOOT.format(scripts="", app_store=APP_STORE, cta_title=f"Collect every {name} building.",
                           cta_text="Stamped! keeps track of whose buildings you've seen and shows your favorite architect. Free on iPhone, iPad, Mac and Apple Vision Pro."))
    return "".join(out)


def sort_name(name):
    """Alphabetical, ignoring accents and case."""
    return fold(name)


def architects_index_page(pages):
    """Every architect with a page, A to Z, with how many of their buildings are in the app."""
    url = f"{SITE}/stamped-cities/architects.html"
    title = f"{len(pages)} Architects and Their Buildings | Stamped!"
    description = (f"{len(pages)} architects and firms with the most buildings in the Stamped! app, from "
                   "Frank Lloyd Wright to Zaha Hadid, with each building's city, build date and style.")
    ld = [{"@context": "https://schema.org", "@type": "CollectionPage", "name": "Architects in Stamped!",
           "url": url, "description": description}]
    out = [HEAD.format(title=e(title), description=e(description), url=url, site=SITE, jsonld=jsonld(ld), app_store=APP_STORE)]
    out.append(f"""
    <main id="main">
    <section class="hero">
        <div class="container">
            <nav class="crumbs" aria-label="Breadcrumb"><a href="../stamped-app.html">Stamped!</a> <span aria-hidden="true">/</span> Architects</nav>
            <p class="kicker">Architects · The people behind the buildings</p>
            <h1>{len(pages)} architects</h1>
            <p class="lead">The architects and firms with the most buildings in Stamped!, with each building's city, build date and style.</p>
        </div>
    </section>

    <section class="continent" aria-labelledby="architects-title">
        <div class="container">
            <h2 id="architects-title" class="section-title">A to Z</h2>
            <ul class="city-grid">""")
    for name in sorted(pages, key=sort_name):
        works = pages[name][1]
        places = list(dict.fromkeys(place for place, _ in works))
        where = ", ".join(places[:2]) + (" and more" if len(places) > 2 else "")
        out.append(f"""
                <li><a href="{architect_slug(name)}.html"><strong>{e(name)}</strong><span>{len(works)} buildings · {e(where)}</span></a></li>""")
    out.append("""
            </ul>
        </div>
    </section>
""")
    out.append(FOOT.format(scripts="", app_store=APP_STORE, cta_title="Meet the architects.",
                           cta_text="Stamped! keeps track of whose buildings you've seen and shows your favorite architect. Free on iPhone, iPad, Mac and Apple Vision Pro."))
    return "".join(out)


def update_landing_architects(pages):
    """Refresh the building counts in the architect list on stamped-app.html."""
    page = LANDING.read_text(encoding="utf-8")
    for name in ARCHITECTS:
        page = re.sub(rf'(<li><a href="stamped-cities/{architect_slug(name)}\.html">[^<]*<strong>)\d+(</strong>)',
                      rf"\g<1>{len(pages[name][1])}\g<2>", page)
    LANDING.write_text(page, encoding="utf-8")


def update_sitemap(city_slugs, other_slugs):
    """Rewrite the stamped-cities entries in sitemap.xml: the index, continents and architects, then cities."""
    xml = SITEMAP.read_text(encoding="utf-8")
    entry = re.compile(r"  <url>\n    <loc>[^<]*/stamped-cities/[^<]*</loc>\n(?:    <[^\n]*\n)*?  </url>\n")
    first = entry.search(xml)
    if first is None:
        raise SystemExit("sitemap.xml has no stamped-cities entries to replace")
    position = first.start()
    xml = entry.sub("", xml)
    today = date.today().isoformat()

    def url(page, priority):
        return f"""  <url>
    <loc>{SITE}/stamped-cities/{page}.html</loc>
    <lastmod>{today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>{priority}</priority>
  </url>
"""
    entries = (url("index", "0.7") + "".join(url(s, "0.6") for s in sorted(other_slugs))
               + "".join(url(s, "0.5") for s in sorted(city_slugs)))
    SITEMAP.write_text(xml[:position] + entries + xml[position:], encoding="utf-8")


# Proves to impact.com (the affiliate network SeatGeek and Ticketmaster use) that this site
# is ours. It's checked on the city guides homepage, which is the property registered there.
IMPACT_VERIFICATION = "    <meta name='impact-site-verification' value='50bace8a-3bde-46aa-9461-4bbeba216ce6'>"


def index_page(by_continent, counts):
    total = sum(counts.values())
    cities = len(counts)
    soon = len([c for c in counts if c in COMING_SOON_CITIES])
    soon_text = f" {soon} of them, marked Coming soon, arrive in the next app update." if soon else ""
    title = f"City Guides: {cities} Cities of Great Architecture | Stamped!"
    description = (f"Architecture guides to {cities} cities on six continents, with {total:,} landmarks: "
                   "architects, build dates, styles and history, from the Stamped! app.")
    ld = [{"@context": "https://schema.org", "@type": "CollectionPage", "name": "Stamped! city guides",
           "url": f"{SITE}/stamped-cities/index.html", "description": description}]
    head = HEAD.format(title=e(title), description=e(description), url=f"{SITE}/stamped-cities/index.html",
                       site=SITE, jsonld=jsonld(ld), app_store=APP_STORE)
    out = [head.replace("</head>", IMPACT_VERIFICATION + "\n</head>", 1)]
    out.append(f"""
    <main id="main">
    <section class="hero">
        <div class="container">
            <nav class="crumbs" aria-label="Breadcrumb"><a href="../stamped-app.html">Stamped!</a> <span aria-hidden="true">/</span> City guides</nav>
            <p class="kicker">City guides · Six continents</p>
            <h1>{cities} cities of great architecture</h1>
            <p class="lead">Every city in the Stamped! app, with its landmarks, architects, build dates and the story behind each building. {total:,} landmarks in all.{soon_text}</p>
        </div>
    </section>
""")
    for continent in CONTINENTS:
        cities = by_continent[continent]
        items = "".join(
            f'<li><a href="{slug(c)}.html"><strong>{e(c)}</strong>{coming_soon_tag(c)}<span>{e(PLACES[c][0])} · {counts[c]} landmark{"s" if counts[c] != 1 else ""}</span></a></li>'
            for c in cities)
        out.append(f"""
    <section class="continent" aria-labelledby="{slug(continent)}">
        <div class="container">
            <h2 id="{slug(continent)}" class="section-title"><a href="{slug(continent)}.html">{e(continent)}</a> <span>{len(cities)} cities</span></h2>
            <ul class="city-grid">{items}</ul>
        </div>
    </section>
""")
    out.append(FOOT.format(scripts="", app_store=APP_STORE, cta_title="Your passport is waiting.",
                           cta_text=f"Fly through all {cities} cities in photoreal 3D and earn a stamp at every landmark you visit. Free on iPhone, iPad, Mac and Apple Vision Pro."))
    return "".join(out)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--app", default=str(Path.home() / "Documents/Stamped-A-City-Passport"))
    args = parser.parse_args()
    resources = Path(args.app).expanduser() / "Stamped! A City Passport" / "Resources"
    registry = json.loads((resources / "BuildingRegistry.json").read_text(encoding="utf-8"))
    details = json.loads((resources / "CityDetails.json").read_text(encoding="utf-8"))
    photos_file = OUT / "photos.json"   # written by fetch_photos.py
    photos = json.loads(photos_file.read_text(encoding="utf-8")) if photos_file.exists() else {}
    photos = local_photos(photos)

    cities = [c for c in registry if c in PLACES]
    skipped = [c for c in registry if c not in PLACES
               and not re.search(r"Universit|College|Institute|Academy|Leuven|Sorbonne|Virginia Tech", c)]
    if skipped:
        raise SystemExit(f"Add these cities to PLACES: {skipped}")

    PLACES_BY_ID.update({l["id"]: c for c in cities for l in registry[c]})
    by_continent = {k: sorted((c for c in cities if PLACES[c][1] == k), key=slug) for k in CONTINENTS}
    counts = {c: len(registry[c]) for c in cities}

    OUT.mkdir(exist_ok=True)
    links = ArchitectLinks(registry)
    campus_centers = {name: place_center(ls) for name, ls in registry.items() if name not in PLACES}
    for city in cities:
        siblings = [c for c in by_continent[PLACES[city][1]] if c != city]
        near = nearby_pages(place_center(registry[city]), campus_centers, COLLEGES)
        page = city_page(city, registry[city], details.get(city, {}), siblings, photos, links, near)
        (OUT / f"{slug(city)}.html").write_text(versioned(page), encoding="utf-8")
    (OUT / "index.html").write_text(versioned(index_page(by_continent, counts)), encoding="utf-8")

    # Architect pages show campus buildings too, with the school pages' photos
    campus_photos_file = COLLEGES / "photos.json"
    campus_photos = json.loads(campus_photos_file.read_text(encoding="utf-8")) if campus_photos_file.exists() else {}
    all_photos = {**local_photos(campus_photos), **photos}
    for name, (intro, works) in links.pages.items():
        page = architect_page(name, intro, works, all_photos, links.pages)
        (OUT / f"{architect_slug(name)}.html").write_text(versioned(page), encoding="utf-8")
    (OUT / "architects.html").write_text(versioned(architects_index_page(links.pages)), encoding="utf-8")
    stale = {p.stem for p in OUT.glob("architect-*.html")} - {architect_slug(n) for n in links.pages}
    for old in stale:   # an architect who dropped below MIN_WORKS
        (OUT / f"{old}.html").unlink()

    for continent in CONTINENTS:
        page = continent_page(continent, by_continent[continent], registry, details, photos)
        (OUT / f"{slug(continent)}.html").write_text(versioned(page), encoding="utf-8")
    for state, info in STATES.items():
        (OUT / f"{slug(state)}.html").write_text(versioned(state_page(state, info, registry, details, photos)), encoding="utf-8")
    update_landing_architects(links.pages)
    update_sitemap([slug(c) for c in cities],
                   [slug(k) for k in CONTINENTS] + [slug(k) for k in STATES] + [architect_slug(n) for n in links.pages] + ["architects"])
    print(f"wrote {len(cities)} city pages and index.html to {OUT.relative_to(ROOT)}/ "
          f"({sum(counts.values()):,} landmarks), {len(links.pages)} architect pages, "
          f"and updated {LANDING.name} and {SITEMAP.name}")
    for k in CONTINENTS:
        print(f"  {k}: {len(by_continent[k])}")


if __name__ == "__main__":
    main()
