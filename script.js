"use strict";

const searchEndpoint = "https://geocoding-api.open-meteo.com/v1/search";
const forecastEndpoint = "https://api.open-meteo.com/v1/forecast";
const currentFields = "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day";
const dailyFields = "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max";
const minute = 60 * 1000;
const cacheLifetime = 30 * minute;
const requestTimeout = 10_000;
const storagePrefix = "my-city-weather:";
const recentKey = storagePrefix + "recent";
const unitKey = storagePrefix + "unit";

const weatherGroups = [
  [[0], "صاف", "clear"],
  [[1, 2], "کمی ابری", "partly"],
  [[3], "ابری", "cloudy"],
  [[45, 48], "مه", "fog"],
  [[51, 53, 55, 56, 57], "نم‌نم باران", "drizzle"],
  [[61, 63, 65, 66, 67], "باران", "rain"],
  [[71, 73, 75, 77], "برف", "snow"],
  [[80, 81, 82], "رگبار باران", "showers"],
  [[85, 86], "رگبار برف", "snow-showers"],
  [[95, 96, 99], "رعد و برق", "thunder"],
];

const number = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1, useGrouping: false });
const percent = new Intl.NumberFormat("fa-IR", { style: "percent", maximumFractionDigits: 0 });
const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("city-input");
const searchButton = document.getElementById("search-button");
const message = document.getElementById("search-message");
const matches = document.getElementById("matches");
const matchesList = document.getElementById("matches-list");
const recent = document.getElementById("recent");
const recentList = document.getElementById("recent-list");
const unitButton = document.getElementById("unit-toggle");
const panel = document.getElementById("weather-panel");
const emptyView = document.getElementById("empty-view");
const currentView = document.getElementById("current-view");
const forecastView = document.getElementById("forecast");
const forecastList = document.getElementById("forecast-list");
const dayTemplate = document.getElementById("day-template");

let busy = false;
let displayed = null;
let fahrenheit = readStorage(unitKey) === "F";
const savedCities = readStorage(recentKey);
let recentCities = Array.isArray(savedCities) ? savedCities.filter(isCity).slice(0, 5) : [];

// Read the saved JSON, or return null if it can't be read.
function readStorage(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

// Save data only when browser storage is available.
function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The page can still use the current response if storage is full or blocked.
  }
}

// Keep results with a name and usable coordinates.
function isCity(city) {
  return city && typeof city.name === "string" &&
    Number.isFinite(city.latitude) && Number.isFinite(city.longitude);
}

// Use coordinates as the cache key so the spelling doesn't matter.
function coordinates(city) {
  return city.latitude + "," + city.longitude;
}

// Use the same weather labels and icons in both views.
function weatherCondition(code) {
  for (const [codes, label, icon] of weatherGroups) {
    if (codes.includes(code)) return { label, icon };
  }
  return { label: "نامشخص", icon: "unknown" };
}

// Encode the query parameters and check the HTTP status.
async function getJSON(endpoint, params) {
  const url = endpoint + "?" + new URLSearchParams(params);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), requestTimeout);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error("HTTP " + response.status);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

// Check the current weather and all seven days before saving or displaying them.
function hasForecast(data) {
  const current = data?.current;
  const daily = data?.daily;
  if (!current || !daily || !Array.isArray(daily.time) || daily.time.length < 7) return false;

  // The API can return null for an unavailable measurement.
  const isMeasurement = (value) => value === null || Number.isFinite(value);
  if (!currentFields.split(",").every((field) => isMeasurement(current[field]))) return false;

  let previousDay = null;
  for (const date of daily.time.slice(0, 7)) {
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const timestamp = Date.parse(date + "T00:00:00Z");
    if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== date) return false;
    if (previousDay !== null && timestamp - previousDay !== 24 * 60 * minute) return false;
    previousDay = timestamp;
  }

  return dailyFields.split(",").every((field) => {
    const values = daily[field];
    return Array.isArray(values) && values.length >= 7 &&
      Array.from(values.slice(0, 7)).every(isMeasurement);
  });
}

// Show a message on the page.
function setMessage(text, tone = "info") {
  message.dataset.tone = tone;
  message.textContent = text;
}

// Disable search and city buttons while a request is running.
function setBusy(value) {
  busy = value;
  searchButton.disabled = value;
  for (const button of document.querySelectorAll("#matches button, #recent button")) {
    button.disabled = value;
  }
}

// Reset the weather card when starting a new search.
function clearReport() {
  displayed = null;
  delete document.body.dataset.weather;
  document.body.classList.remove("weather-night");
  panel.hidden = false;
  panel.classList.remove("is-night");
  panel.classList.add("is-empty");
  panel.setAttribute("aria-labelledby", "empty-heading");
  document.getElementById("current-icon").className = "weather-icon scene-icon is-clear";
  emptyView.hidden = false;
  currentView.hidden = true;
  forecastView.hidden = true;
}

// Show the province and country to tell cities with the same name apart.
function placeDetails(city) {
  return (city.admin1 || "استان نامشخص") + "، " + (city.country || "کشور نامشخص");
}

// Build keyboard-accessible result buttons and set the city names as text.
function showMatches(cities) {
  matchesList.replaceChildren();
  matches.hidden = cities.length === 0;
  panel.hidden = cities.length > 0;

  for (const city of cities) {
    const row = document.createElement("li");
    const button = document.createElement("button");
    const name = document.createElement("strong");
    const detail = document.createElement("span");
    button.type = "button";
    button.className = "match-button";
    name.dir = "auto";
    name.textContent = city.name;
    detail.className = "match-detail";
    detail.textContent = placeDetails(city);

    // Fetch weather using the selected city's coordinates.
    button.addEventListener("click", () => openCity(city));
    button.append(name, detail);
    row.append(button);
    matchesList.append(row);
  }
}

// Show the last five cities, most recent first.
function showRecent() {
  recent.hidden = recentCities.length === 0;
  recentList.replaceChildren();
  for (const city of recentCities) {
    const row = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = city.name;
    button.title = placeDetails(city);
    button.disabled = busy;
    // Use the saved coordinates to skip another city search.
    button.addEventListener("click", () => openCity(city));
    row.append(button);
    recentList.append(row);
  }
}

// Put this city first and remove older entries with the same coordinates.
function rememberCity(city) {
  const next = [city];
  for (const previous of recentCities) {
    if (coordinates(previous) !== coordinates(city) && next.length < 5) next.push(previous);
  }
  recentCities = next;
  writeStorage(recentKey, recentCities);
  showRecent();
}

// The service sends Celsius. Convert it here if Fahrenheit is selected.
function showTemperature(element, celsius) {
  element.textContent = "—";
  if (!Number.isFinite(celsius)) return;
  const value = fahrenheit ? celsius * 9 / 5 + 32 : celsius;
  const degree = document.createElement("span");
  degree.className = "degree";
  degree.textContent = fahrenheit ? "°F" : "°C";
  element.textContent = number.format(value);
  element.append(" ", degree);
}

// Format humidity and rain chance as Persian percentages.
function showPercent(value) {
  return Number.isFinite(value) ? percent.format(value / 100) : "—";
}

// Read the weekday from the forecast date without shifting time zones.
function weekday(date) {
  return new Date(date + "T00:00:00Z").toLocaleDateString("fa-IR", {
    weekday: "long",
    timeZone: "UTC",
  });
}

// Use the same index in each daily array to fill a card.
function showForecast(daily) {
  forecastList.replaceChildren();

  for (let i = 0; i < 7; i += 1) {
    const card = dayTemplate.content.cloneNode(true);
    const condition = weatherCondition(daily.weather_code[i]);
    const icon = card.querySelector(".day-icon");
    card.querySelector(".day-name").textContent = i === 0 ? "امروز" : weekday(daily.time[i]);
    icon.classList.add("is-" + condition.icon);
    icon.setAttribute("aria-label", condition.label);
    icon.title = condition.label;
    if (condition.icon === "unknown") icon.textContent = condition.label;
    showTemperature(card.querySelector(".daily-high bdi"), daily.temperature_2m_max[i]);
    showTemperature(card.querySelector(".daily-low bdi"), daily.temperature_2m_min[i]);
    card.querySelector(".rain-chance bdi").textContent = showPercent(daily.precipitation_probability_max[i]);
    forecastList.append(card);
  }
}

// Show current weather, the forecast, and how fresh the data is.
function showReport() {
  const { city, entry, source } = displayed;
  const { current, daily } = entry.data;
  const condition = weatherCondition(current.weather_code);
  const isNight = current.is_day === 0;

  document.body.dataset.weather = condition.icon;
  document.body.classList.toggle("weather-night", isNight);
  document.getElementById("city-name").textContent = city.name;
  document.getElementById("country-name").textContent = city.country || "کشور نامشخص";
  document.getElementById("current-icon").className = "weather-icon scene-icon is-" + condition.icon;
  document.getElementById("current-condition").textContent = condition.label;
  showTemperature(document.getElementById("current-temp"), current.temperature_2m);
  showTemperature(document.getElementById("feels-like"), current.apparent_temperature);
  document.getElementById("humidity").textContent = showPercent(current.relative_humidity_2m);
  document.getElementById("wind").textContent = Number.isFinite(current.wind_speed_10m)
    ? number.format(current.wind_speed_10m) + " کیلومتر بر ساعت"
    : "—";

  const age = Math.max(0, Math.floor((Date.now() - entry.receivedAt) / minute));
  const note = document.getElementById("source-note");
  if (source === "live") {
    note.textContent = "";
  } else {
    const label = source === "stale" ? "دادهٔ قدیمی" : "از حافظهٔ موقت";
    note.textContent = label + " · دریافت در " + number.format(age) + " دقیقه پیش";
  }

  panel.classList.remove("is-empty");
  panel.classList.toggle("is-night", isNight);
  panel.setAttribute("aria-labelledby", "weather-heading");
  emptyView.hidden = true;
  currentView.hidden = false;
  forecastView.hidden = false;
  showForecast(daily);
}

// Reuse fresh cached data and fall back to an older copy if the request fails.
async function loadWeather(city) {
  const key = storagePrefix + "forecast:" + coordinates(city);
  const stored = readStorage(key);
  const cached = stored && Number.isFinite(stored.receivedAt) && hasForecast(stored.data) ? stored : null;
  const age = cached ? Date.now() - cached.receivedAt : Infinity;
  let entry = cached;
  let source = "cache";

  if (age < 0 || age >= cacheLifetime) {
    try {
      const data = await getJSON(forecastEndpoint, {
        latitude: city.latitude,
        longitude: city.longitude,
        current: currentFields,
        daily: dailyFields,
        timezone: "auto",
        forecast_days: "7",
      });
      if (!hasForecast(data)) throw new Error("Incomplete forecast");
      entry = { receivedAt: Date.now(), data };
      writeStorage(key, entry);
      source = "live";
    } catch {
      setMessage("دریافت وضعیت هوا ممکن نشد. دوباره تلاش کنید.", "error");
      if (!cached) return;
      source = "stale";
    }
  }

  displayed = { city, entry, source };
  if (source !== "stale") setMessage("");
  showReport();
  rememberCity(city);
  document.getElementById("weather-heading").focus({ preventScroll: true });
}

// Check the input before looking up the city.
async function searchCity(event) {
  event.preventDefault();
  if (busy) return;

  const name = searchInput.value.trim();
  if (!name) {
    setMessage("نام شهر را وارد کنید.", "error");
    searchInput.focus();
    return;
  }

  showMatches([]);
  clearReport();
  setBusy(true);
  setMessage("در حال جست‌وجوی شهر…");

  try {
    const data = await getJSON(searchEndpoint, { name, count: "5", language: "fa" });
    const cities = Array.isArray(data.results) ? data.results.filter(isCity) : [];
    if (cities.length === 0) {
      setMessage("شهری با این نام پیدا نشد", "error");
    } else if (cities.length === 1) {
      setMessage("در حال دریافت وضعیت هوا…");
      await loadWeather(cities[0]);
    } else {
      setMessage("");
      showMatches(cities);
      matchesList.querySelector("button").focus();
    }
  } catch {
    setMessage("جست‌وجوی شهر ممکن نشد. دوباره تلاش کنید.", "error");
  } finally {
    setBusy(false);
  }
}

// Open a result or recent city without another city search.
async function openCity(city) {
  if (busy) return;
  showMatches([]);
  clearReport();
  setBusy(true);
  setMessage("در حال دریافت وضعیت هوا…");
  try {
    await loadWeather(city);
  } finally {
    setBusy(false);
  }
}

// Update the unit button to match the current setting.
function showUnit() {
  unitButton.classList.toggle("is-fahrenheit", fahrenheit);
  unitButton.setAttribute("aria-pressed", String(fahrenheit));
}

// Reuse the data on screen when the unit changes.
function changeUnit() {
  fahrenheit = !fahrenheit;
  writeStorage(unitKey, fahrenheit ? "F" : "C");
  showUnit();
  if (displayed) showReport();
}

searchForm.addEventListener("submit", searchCity);
unitButton.addEventListener("click", changeUnit);
showRecent();
showUnit();
