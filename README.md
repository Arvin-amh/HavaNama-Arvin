# HavaNama-Arvin

A small weather site for my Internet Engineering course. Search for a city in Persian or English to see its current weather and seven-day forecast.

[Open HavaNama-Arvin](https://arvin-amh.github.io/HavaNama-Arvin/)

## Run locally

```sh
git clone https://github.com/Arvin-amh/HavaNama-Arvin.git
cd HavaNama-Arvin
python3 -m http.server 8000
```

Open [localhost:8000](http://localhost:8000) and try `Tabriz` or `تبریز`. The browser needs an internet connection to fetch weather data.

## How it works

- Search uses the Open-Meteo geocoding API. When several places match, the results include the province and country.
- After you pick a city, the app uses its coordinates to get the current conditions and forecast.
- Forecasts are cached for 30 minutes. If a new request fails, an older forecast can still be shown with a label.
- The temperature unit and up to five recent cities are saved in the browser.

The app runs in the browser with HTML, CSS, and JavaScript. The page structure is in `index.html`, the layout and icons are in `style.css`, and the API requests and cache are in `script.js`.

Weather data comes from [Open-Meteo](https://open-meteo.com/).
