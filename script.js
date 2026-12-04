"use strict";

const searchEndpoint = "https://geocoding-api.open-meteo.com/v1/search";

const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("city-input");
const searchButton = document.getElementById("search-button");
const message = document.getElementById("search-message");
const matches = document.getElementById("matches");
const matchesList = document.getElementById("matches-list");
const panel = document.getElementById("weather-panel");

let busy = false;

// Keep results with a name and usable coordinates.
function isCity(city) {
  return city && typeof city.name === "string" &&
    Number.isFinite(city.latitude) && Number.isFinite(city.longitude);
}

// Encode the query parameters and check the HTTP status.
async function getJSON(endpoint, params) {
  const url = endpoint + "?" + new URLSearchParams(params);
  const response = await fetch(url);
  if (!response.ok) throw new Error("HTTP " + response.status);
  return await response.json();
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
  for (const button of document.querySelectorAll("#matches button")) {
    button.disabled = value;
  }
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

    // Each button selects its own city.
    button.addEventListener("click", () => openCity(city));
    button.append(name, detail);
    row.append(button);
    matchesList.append(row);
  }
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
  setBusy(true);
  setMessage("در حال جست‌وجوی شهر…");

  try {
    const data = await getJSON(searchEndpoint, { name, count: "5", language: "fa" });
    const cities = Array.isArray(data.results) ? data.results.filter(isCity) : [];
    if (cities.length === 0) {
      setMessage("شهری با این نام پیدا نشد", "error");
    } else if (cities.length === 1) {
      openCity(cities[0]);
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

// Close the list and show which city was selected.
function openCity(city) {
  showMatches([]);
  setMessage("شهر انتخاب‌شده: " + city.name);
}

searchForm.addEventListener("submit", searchCity);
