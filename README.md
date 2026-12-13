# HavaNama-Arvin

A Persian weather dashboard built with HTML, CSS, and vanilla JavaScript. Search for a city in Persian or English to see its current weather and a seven-day forecast, with local weather times and no account or API key.

[Open HavaNama-Arvin](https://arvin-amh.github.io/HavaNama-Arvin/)

## What it does

- **Current weather** with temperature, feels-like temperature, humidity, wind speed, and a weather icon. The card switches between day and night based on the selected city's local conditions.
- **Seven-day forecast** with the daily high, low, and chance of precipitation. The cards sit in a row on larger screens and stack below 600 px.
- **Weather visuals** adapt to day or night and animate conditions such as cloud cover, rain, snow, and thunderstorms.
- **Temperature units and recent cities** in the browser. The Celsius/Fahrenheit switch updates the temperatures on screen. Up to five recent cities appear below the search form and can be reopened directly.

## Run locally

Use Python 3 to serve the files.

```sh
git clone https://github.com/Arvin-amh/HavaNama-Arvin.git
cd HavaNama-Arvin
python3 -m http.server 8000
```

Open `http://localhost:8000` and try `Tabriz` or `تبریز`. The browser needs an internet connection to reach Open-Meteo. The project is served as static files on GitHub Pages.

## From search to forecast

```mermaid
flowchart TD
    Search["City name"] --> Geocode["Open-Meteo geocoding"]
    Geocode --> City["Selected city coordinates"]
    Recent["Recent city"] --> City
    City --> Cache{"Forecast under 30 minutes old?"}
    Cache -->|Yes| Weather["Current weather and seven-day forecast"]
    Cache -->|No| Forecast["Open-Meteo forecast"]
    Forecast -->|Success| Weather
    Forecast -->|Error| Saved{"Older forecast available?"}
    Saved -->|Yes, labeled as old| Weather
    Saved -->|No| ErrorMessage["Error shown on the page"]
```

| Request | What it does |
| --- | --- |
| `GET /v1/search` | Sends the city name with `count=5` and `language=fa`. A single match opens automatically. When there are several matches, the list includes each city's province and country. |
| `GET /v1/forecast` | Sends the selected coordinates with `timezone=auto` and `forecast_days=7`. One response supplies both the current weather and daily forecast. |

Both requests use `fetch` with `async/await`. The page shows messages for blank searches, missing results, and request errors. The search button is disabled while a request is in progress.

See the Open-Meteo docs for the request parameters and response fields. [Geocoding API](https://open-meteo.com/en/docs/geocoding-api) · [Forecast API](https://open-meteo.com/en/docs)

## Browser storage

The app stores weather responses and the time they were fetched in `localStorage`. The cache key uses latitude and longitude, so searching for `Tabriz` and `تبریز` shares a cached forecast when both searches resolve to the same place. A fresh cache hit shows how many minutes ago the data was fetched. Once the entry is 30 minutes old, the next lookup tries to refresh it. If that request fails, an older response for the same city is labeled as old data.

The preferred temperature unit and the recent-city list survive a reload. Switching units converts the temperatures already on screen.

## Project files

| File | What's in it |
| --- | --- |
| [index.html](index.html) | The right-to-left page, search form, current weather card, and template for the daily cards. |
| [style.css](style.css) | The page layout, CSS weather icons, responsive forecast grid, and day/night card colors. |
| [script.js](script.js) | API requests, weather-code labels, temperature conversion, and browser storage. |

Weather data is provided by [Open-Meteo](https://open-meteo.com/).
