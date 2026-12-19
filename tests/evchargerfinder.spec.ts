import {expect, test, type Locator} from "@playwright/test";
import contract from "../public/default.json" with {type: "json"};

const endpoint = "**/evchargers/nearby?*";
const postcode = "SW1A 1AA";
const center = {lat: 51.501, lng: -0.142};
const market = {
    id: 1, name: "Market Square", address: "1 Market Street", distanceKm: 1.4,
    lat: 51.51, lng: -0.13, available: true,
    connectors: [{type: "CCS", powerKw: 50, quantity: 4}, {type: "Type 2", powerKw: 22, quantity: 2}],
};
const park = {
    id: 2, name: "Park Lane", address: "7 Park Lane", distanceKm: 2.2,
    lat: 51.49, lng: -0.17, available: false,
    connectors: [{type: "CCS", powerKw: 100, quantity: 3}],
};
const quay = {
    id: 3, name: "West Quay", address: "8 Dock Road", distanceKm: 3.1,
    lat: 51.48, lng: -0.115, available: true,
    connectors: [{type: "CCS", powerKw: 25, quantity: 2}],
};
const hall = {
    id: 4, name: "Town Hall", address: "2 High Street", distanceKm: 4.5,
    lat: 51.535, lng: -0.11, available: true,
    connectors: [{type: "CHAdeMO", powerKw: 75, quantity: 6}, {type: "Type 1", powerKw: null, quantity: null}],
};
const stations = [market, park, quay, hall];
type Station = typeof stations[number];

let widget: Locator;
let map: Locator;
let frame: Locator;
let list: Locator;
let cards: Locator;
let connector: Locator;
let speed: Locator;
let operational: Locator;
let submit: Locator;
let requests: URLSearchParams[];

test.beforeEach(async ({page}) => {
    requests = [];
    await page.route("**/reactedge-runtime.json", route => route.fulfill({
        json: {integrations: {evchargerfinderApi: {api: new URL(route.request().url()).origin}}},
    }));
    await page.route(endpoint, route => {
        const params = new URL(route.request().url()).searchParams;
        requests.push(params);
        const matches = stations.filter(station => station.distanceKm <= Number(params.get("radiusKm")));
        return route.fulfill({json: {center, stations: matches}});
    });
    // Keep the widget's real iframe, markers and navigation, without contacting the map provider.
    await page.context().route("https://www.openstreetmap.org/**", route => route.fulfill({
        contentType: "text/html", body: "<main>Map</main>",
    }));
    await page.goto("/?reactedge_debug=eager");
    widget = page.locator("evchargerfinder-widget");
    map = widget.getByRole("region", {name: "Interactive station map"});
    frame = map.locator("iframe");
    list = widget.getByRole("region", {name: "Charging station results"});
    cards = list.getByRole("article");
    connector = widget.getByRole("combobox", {name: "Connector type"});
    speed = widget.getByRole("combobox", {name: "Charging speed"});
    operational = widget.getByRole("checkbox", {name: "Show operational stations only"});
    submit = widget.getByRole("button", {name: "Search", exact: true});
    await expect(widget).toBeVisible();
    await expect(submit).toBeVisible();
});

async function search(value = postcode) {
    await widget.getByLabel("UK postcode").fill(value);
    await submit.click();
}

function pin(station: Station) {
    return map.getByRole("button", {name: "Show " + station.name + " details", exact: true});
}

function card(station: Station) {
    return cards.filter({hasText: station.name});
}

async function expectStations(expected: Station[]) {
    await expect(cards).toHaveCount(expected.length);
    for (const station of expected) await expect(card(station)).toBeVisible();
}

async function expectBothViews(expected: Station[]) {
    await expectStations(expected);
    await expect(map.getByRole("button")).toHaveCount(expected.length);
    for (const station of expected) await expect(pin(station)).toBeVisible();
}

async function expectSelection(station: Station) {
    await expect(map.getByRole("button", {pressed: true})).toHaveAccessibleName("Show " + station.name + " details");
    await expect(list.getByRole("button", {pressed: true})).toHaveText(station.name);
    await expect(pin(station)).toHaveClass(/is-selected/);
    await expect(card(station)).toHaveClass(/is-selected/);
}

test("Allow visitors to search for charging stations using a UK postcode.", async () => {
    await search();
    await expect(cards).toHaveCount(stations.length);
    expect(requests[0]?.get("postcode")).toBe(postcode);
});

test("Allow visitors to select a search radius of 5, 10, 25 or 50 kilometres.", async () => {
    const radius = widget.getByLabel("Search radius");
    const options = [5, 10, 25, 50];
    await expect(radius.getByRole("option")).toHaveText(options.map(km => km + " km"));
    for (const km of options) {
        await radius.selectOption(String(km));
        await search();
        await expect.poll(() => requests.at(-1)?.get("radiusKm")).toBe(String(km));
    }
});

test("Indicate when a charging station search is in progress.", async ({page}) => {
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route(endpoint, async route => {
        await pending;
        await route.fallback();
    });
    await search();
    const status = widget.getByRole("status");
    try {
        await expect(status).toContainText("Searching for nearby charging points");
        await expect(widget.getByRole("button", {name: "Searching…"})).toBeDisabled();
    } finally {
        release();
    }
    await expect(cards).toHaveCount(stations.length);
    await expect(status).toBeHidden();
});

test("Display matching charging stations on an interactive OpenStreetMap.", async () => {
    await search();
    await expect(frame).toBeVisible();
    await expect(frame).toHaveAttribute("src", /^https:\/\/www\.openstreetmap\.org\/export\/embed\.html\?/);
    await expect(map.getByRole("button")).toHaveCount(stations.length);
    for (const station of stations) await expect(pin(station)).toBeVisible();
    await pin(park).click();
    await expect(pin(park)).toHaveAttribute("aria-pressed", "true");
});

test("Centre the map on the geographical location returned by the search service.", async ({page}) => {
    // An asymmetric result set distinguishes the postcode from the midpoint of the stations.
    const north = {...hall, lat: center.lat + 0.075, lng: center.lng, distanceKm: 8.4};
    await page.route(endpoint, route => route.fulfill({json: {center, stations: [market, north]}}));
    await search();
    await expect(cards).toHaveCount(2);
    const url = new URL((await frame.getAttribute("src"))!);
    const [west, south, east, northEdge] = url.searchParams.get("bbox")!.split(",").map(Number);
    expect((west! + east!) / 2).toBeCloseTo(center.lng, 4);
    expect((south! + northEdge!) / 2).toBeCloseTo(center.lat, 4);
});

test("Display matching charging stations in a list alongside the map.", async ({page}) => {
    await page.setViewportSize({width: 1280, height: 900});
    await search();
    await expectStations(stations);
    await expect(frame).toBeVisible();
    const surface = (await frame.boundingBox())!;
    const results = (await list.boundingBox())!;
    expect(surface.x + surface.width).toBeLessThanOrEqual(results.x);
    expect(results.y).toBeLessThan(surface.y + surface.height);
});

test("Indicate the number of charging stations matching the current search and filters.", async () => {
    await search();
    const count = list.getByRole("heading");
    await expect(count).toHaveText("4 stations found");
    await operational.check();
    await expect(count).toHaveText("3 stations found");
    await speed.selectOption("rapid");
    await expect(count).toHaveText("2 stations found");
});

test("Allow visitors to filter charging stations by connector type.", async () => {
    await search();
    await connector.selectOption({label: "CCS"});
    await expectStations([market, park, quay]);
    await connector.selectOption({label: "Type 2"});
    await expectStations([market]);
    await connector.selectOption({label: "CHAdeMO"});
    await expectStations([hall]);
    await connector.selectOption({label: "Type 1"});
    await expectStations([hall]);
});

test("Allow visitors to filter charging stations by charging speed.", async () => {
    await search();
    await speed.selectOption("rapid");
    await expectStations([market, park, hall]);
    await speed.selectOption("standard");
    await expectStations([quay]);
});

test("Allow visitors to restrict results to stations reported as operational.", async () => {
    await search();
    await expect(card(park)).toBeVisible();
    await operational.check();
    await expectStations([market, quay, hall]);
    await operational.uncheck();
    await expectStations(stations);
});

test("Allow visitors to combine connector type, charging speed and operational status filters.", async () => {
    await search();
    await connector.selectOption("ccs");
    await speed.selectOption("rapid");
    await operational.check();
    await expectBothViews([market]);
});

test("Update the map markers and results list whenever visitors change their filters.", async () => {
    await search();
    await expectBothViews(stations);
    await connector.selectOption("ccs");
    await expectBothViews([market, park, quay]);
    await speed.selectOption("rapid");
    await expectBothViews([market, park]);
    await operational.check();
    await expectBothViews([market]);
    await connector.selectOption("all");
    await expectBothViews([market, hall]);
});

test("Allow visitors to select a charging station from either the map or the results list and highlight it in both views.", async () => {
    await search();
    await pin(park).click();
    await expectSelection(park);
    await card(market).getByRole("button").click();
    await expectSelection(market);
});

test("Display each station's name, address, distance and reported operational status.", async () => {
    await search();
    for (const station of stations) {
        const result = card(station);
        await expect(result.getByRole("button")).toHaveText(station.name);
        await expect(result).toContainText(station.address);
        await expect(result).toContainText(station.distanceKm + " km away");
        await expect(result).toContainText(station.available ? "Operational" : "Reported offline");
    }
});

test("Display the connector types, charging power and number of charging points when available.", async () => {
    await search();
    for (const station of stations) {
        const expected = station.connectors.map(item => item.powerKw === null
            ? item.type + " · Power unavailable"
            : item.type + " · " + item.powerKw + " kW · " + item.quantity + " points");
        await expect(card(station).getByRole("listitem")).toHaveText(expected);
    }
});

test("Allow visitors to open the search area in OpenStreetMap.", async ({page}) => {
    await search();
    await expect(cards).toHaveCount(stations.length);
    const opened = page.waitForEvent("popup");
    await map.getByRole("link", {name: "Open area in OpenStreetMap"}).click();
    const tab = await opened;
    await expect(tab).toHaveURL(url => url.origin === "https://www.openstreetmap.org" &&
        url.searchParams.get("mlat") === String(center.lat) && url.searchParams.get("mlon") === String(center.lng));
    await tab.close();
});

test("Inform visitors when their postcode is invalid.", async ({page}) => {
    await page.route(endpoint, route => route.fulfill({status: 422}));
    await search("invalid");
    await expect(widget.getByRole("alert")).toHaveText("Enter a valid UK postcode.");
    await expectBothViews([]);
});

test("Inform visitors when no charging stations match their search or selected filters.", async ({page}) => {
    await page.route(endpoint, route => route.fulfill({json: {center, stations: []}}), {times: 1});
    const message = widget.getByRole("status");
    await search();
    await expect(message).toContainText("No charging points match your search");
    await expectBothViews([]);
    await search();
    await expectBothViews(stations);
    await connector.selectOption("chademo");
    await speed.selectOption("standard");
    await expect(message).toContainText("No charging points match your search");
    await expectBothViews([]);
});

test("Inform visitors when the charging station service is unavailable and allow them to retry.", async ({page}) => {
    await page.route(endpoint, route => route.fulfill({status: 503}), {times: 1});
    await search();
    const error = widget.getByRole("alert");
    await expect(error).toContainText("Charging stations could not be loaded. Please try again.");
    await expect(widget.getByLabel("UK postcode")).toHaveValue(postcode);
    await submit.click();
    await expectBothViews(stations);
    await expect(error).toBeHidden();
});

test("Display translated interface labels when translations are provided in the contract.", async ({page}) => {
    const translations = {
        "Find a charger near you": "Trouver une borne",
        "UK postcode": "Code postal britannique",
        "Connector type": "Type de prise",
        "Search": "Rechercher",
        "%1 stations found": "%1 stations trouvées",
        "Operational": "En service",
    };
    await page.route("**/default.json", route => route.fulfill({json: {...contract, translations}}));
    await page.reload();
    await expect(widget.getByRole("heading", {name: "Trouver une borne"})).toBeVisible();
    await expect(widget.getByRole("combobox", {name: "Type de prise"})).toBeVisible();
    await widget.getByLabel("Code postal britannique").fill(postcode);
    await widget.getByRole("button", {name: "Rechercher"}).click();
    await expect(list.getByRole("heading")).toHaveText("4 stations trouvées");
    await expect(card(market)).toContainText("En service");
});
