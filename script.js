"use strict";

const searchEndpoint = "https://geocoding-api.open-meteo.com/v1/search";

const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("city-input");
const searchButton = document.getElementById("search-button");
const message = document.getElementById("search-message");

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

// Keep search disabled until the request finishes.
function setBusy(value) {
  busy = value;
  searchButton.disabled = value;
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

  setBusy(true);
  setMessage("در حال جست‌وجوی شهر…");

  try {
    const data = await getJSON(searchEndpoint, { name, count: "5", language: "fa" });
    const cities = Array.isArray(data.results) ? data.results.filter(isCity) : [];
    if (cities.length === 0) {
      setMessage("شهری با این نام پیدا نشد", "error");
    } else {
      const names = [];
      for (const city of cities) names.push(city.name);
      setMessage("نتیجهٔ جست‌وجو: " + names.join("، "));
    }
  } catch {
    setMessage("جست‌وجوی شهر ممکن نشد. دوباره تلاش کنید.", "error");
  } finally {
    setBusy(false);
  }
}

searchForm.addEventListener("submit", searchCity);
