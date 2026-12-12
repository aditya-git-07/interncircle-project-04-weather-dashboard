
const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
const WEATHER_URL = "https://api.open-meteo.com/v1/forecast";
const AIR_URL = "https://air-quality-api.open-meteo.com/v1/air-quality";

const form = document.getElementById("form");
const cityInput = document.getElementById("city");
const searchButton = document.getElementById("search-btn");
const statusText = document.getElementById("status");
const weatherContent = document.getElementById("weather-content");
const forecastContainer = document.getElementById("forecast");

const themeToggle = document.getElementById("theme-toggle");
const themeIcon = document.getElementById("theme-icon");

const weatherCodes = {
  0: ["Clear sky", "☀️"],
  1: ["Mainly clear", "🌤️"],
  2: ["Partly cloudy", "⛅"],
  3: ["Overcast", "☁️"],
  45: ["Fog", "🌫️"],
  48: ["Depositing rime fog", "🌫️"],
  51: ["Light drizzle", "🌦️"],
  53: ["Moderate drizzle", "🌦️"],
  55: ["Dense drizzle", "🌧️"],
  56: ["Freezing drizzle", "🌧️"],
  57: ["Dense freezing drizzle", "🌧️"],
  61: ["Slight rain", "🌧️"],
  63: ["Moderate rain", "🌧️"],
  65: ["Heavy rain", "🌧️"],
  66: ["Freezing rain", "🌧️"],
  67: ["Heavy freezing rain", "🌧️"],
  71: ["Slight snowfall", "🌨️"],
  73: ["Moderate snowfall", "🌨️"],
  75: ["Heavy snowfall", "❄️"],
  77: ["Snow grains", "❄️"],
  80: ["Rain showers", "🌦️"],
  81: ["Moderate showers", "🌧️"],
  82: ["Heavy showers", "⛈️"],
  85: ["Snow showers", "🌨️"],
  86: ["Heavy snow showers", "❄️"],
  95: ["Thunderstorm", "⛈️"],
  96: ["Thunderstorm with hail", "⛈️"],
  99: ["Severe thunderstorm", "⛈️"]
};

function weatherInfo(code) {
  return weatherCodes[code] || ["Unknown conditions", "🌡️"];
}

function setText(id, value) {
  document.getElementById(id).textContent = value;
}

function formatTime(value) {
  if (!value) return "--:--";

  return new Date(value).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  });
}

function formatDate(value) {
  const date = new Date(`${value}T12:00:00`);

  return date.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short"
  });
}

async function fetchJSON(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Weather service error (${response.status}).`);
  }

  return response.json();
}


// Find a city using its name
async function findCity(name) {
  const url = `${GEO_URL}?name=${encodeURIComponent(name)}&count=1&language=en&format=json`;

  const data = await fetchJSON(url);

  if (!data.results || data.results.length === 0) {
    throw new Error("City not found. Please check the spelling.");
  }

  const place = data.results[0];

  return {
    name: place.name,
    country: place.country || "",
    latitude: place.latitude,
    longitude: place.longitude
  };
}


// Fetch current weather and five-day forecast
async function fetchWeather(city) {
  const params = new URLSearchParams({
    latitude: city.latitude,
    longitude: city.longitude,
    current: [
      "temperature_2m",
      "relative_humidity_2m",
      "apparent_temperature",
      "is_day",
      "precipitation",
      "weather_code",
      "cloud_cover",
      "wind_speed_10m"
    ].join(","),
    hourly: "visibility",
    daily: [
      "weather_code",
      "temperature_2m_max",
      "temperature_2m_min",
      "sunrise",
      "sunset",
      "uv_index_max",
      "precipitation_probability_max",
      "wind_speed_10m_max"
    ].join(","),
    forecast_days: "5",
    timezone: "auto",
    wind_speed_unit: "kmh"
  });

  return fetchJSON(`${WEATHER_URL}?${params}`);
}


// Fetch air quality separately
async function fetchAirQuality(city) {
  const params = new URLSearchParams({
    latitude: city.latitude,
    longitude: city.longitude,
    current: "us_aqi,pm2_5,pm10",
    timezone: "auto"
  });

  return fetchJSON(`${AIR_URL}?${params}`);
}


// Display current weather
function renderCurrent(city, data) {
  const current = data.current;
  const daily = data.daily;
  const info = weatherInfo(current.weather_code);

  document.getElementById("weather-content").classList.remove("hidden");

  setText("city-name", `${city.name}, ${city.country}`);
  setText("temperature", Math.round(current.temperature_2m));
  setText("condition", info[0]);
  setText("hero-icon", info[1]);

  setText(
    "local-date",
    new Date(current.time).toLocaleDateString("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "long"
    })
  );

  setText("local-time", formatTime(current.time));
  setText("feels-like", `Feels like ${Math.round(current.apparent_temperature)}°C`);

  setText("today-high", `${Math.round(daily.temperature_2m_max[0])}°`);
  setText("today-low", `${Math.round(daily.temperature_2m_min[0])}°`);

  setText("humidity", `${current.relative_humidity_2m}%`);
  setText("wind", `${Math.round(current.wind_speed_10m)} km/h`);
  setText("apparent", `${Math.round(current.apparent_temperature)}°C`);
  setText("cloud-cover", `${current.cloud_cover}%`);
  setText("uv", daily.uv_index_max[0].toFixed(1));
  setText("rain", `${daily.precipitation_probability_max[0] ?? 0}%`);

  setText("sunrise", formatTime(daily.sunrise[0]));
  setText("sunset", formatTime(daily.sunset[0]));

  // Find the closest hourly visibility reading
  const hourlyTimes = data.hourly.time;
  const currentHour = current.time.slice(0, 13);

  let visibilityIndex = hourlyTimes.findIndex(
    time => time.slice(0, 13) === currentHour
  );

  if (visibilityIndex < 0) visibilityIndex = 0;

  const visibilityKm =
    data.hourly.visibility[visibilityIndex] / 1000;

  setText("visibility", `${visibilityKm.toFixed(1)} km`);
}


// Render five-day forecast
function renderForecast(data) {
  forecastContainer.replaceChildren();

  const daily = data.daily;

  daily.time.forEach((date, index) => {
    const info = weatherInfo(daily.weather_code[index]);

    const card = document.createElement("article");
    card.className = "forecast-card";

    const day = document.createElement("h3");
    day.className = "forecast-day";
    day.textContent = index === 0 ? "Today" : formatDate(date);

    const icon = document.createElement("div");
    icon.className = "forecast-icon";
    icon.textContent = info[1];

    const description = document.createElement("p");
    description.className = "forecast-description";
    description.textContent = info[0];

    const temperatures = document.createElement("div");
    temperatures.className = "forecast-temps";

    const high = document.createElement("span");
    high.textContent = `${Math.round(daily.temperature_2m_max[index])}°`;

    const low = document.createElement("span");
    low.className = "forecast-low";
    low.textContent = `${Math.round(daily.temperature_2m_min[index])}°`;

    temperatures.append(high, low);
    card.append(day, icon, description, temperatures);
    forecastContainer.append(card);
  });
}


// Classify US AQI
function getAQIInfo(aqi) {
  if (aqi <= 50) {
    return { label: "Good", className: "aqi-good" };
  }

  if (aqi <= 100) {
    return { label: "Moderate", className: "aqi-moderate" };
  }

  if (aqi <= 150) {
    return { label: "Unhealthy for sensitive groups", className: "aqi-unhealthy" };
  }

  if (aqi <= 200) {
    return { label: "Unhealthy", className: "aqi-unhealthy" };
  }

  if (aqi <= 300) {
    return { label: "Very unhealthy", className: "aqi-very-unhealthy" };
  }

  return { label: "Hazardous", className: "aqi-hazardous" };
}


// Display air quality
function renderAirQuality(data) {
  const air = data.current;

  if (
    air.us_aqi == null ||
    air.pm2_5 == null ||
    air.pm10 == null
  ) {
    throw new Error("Air quality readings are unavailable for this location.");
  }

  const aqiInfo = getAQIInfo(air.us_aqi);

  setText("aqi", Math.round(air.us_aqi));
  setText("aqi-description", aqiInfo.label);
  setText("pm25", air.pm2_5.toFixed(1));
  setText("pm10", air.pm10.toFixed(1));

  const badge = document.getElementById("aqi-badge");
  badge.textContent = aqiInfo.label;
  badge.className = `aqi-badge ${aqiInfo.className}`;

  setText(
    "air-note",
    "AQI uses the US EPA scale. PM2.5 and PM10 are particulate matter concentrations in µg/m³. Data is model-based and may differ from local monitoring stations."
  );
}


// Search and load all information
async function searchWeather(cityName) {
  const city = await findCity(cityName);

  // Weather is essential; air quality is optional
  const weather = await fetchWeather(city);

  renderCurrent(city, weather);
  renderForecast(weather);

  try {
    const air = await fetchAirQuality(city);
    renderAirQuality(air);
  } catch (error) {
    setText("aqi", "--");
    setText("aqi-description", "Unavailable");
    setText("pm25", "--");
    setText("pm10", "--");

    const badge = document.getElementById("aqi-badge");
    badge.textContent = "Unavailable";
    badge.className = "aqi-badge";

    setText("air-note", "Air-quality data could not be loaded. Weather information is still available.");
  }

  localStorage.setItem("lastCity", city.name);
  return city;
}


// Form submission
form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const cityName = cityInput.value.trim();

  if (!cityName) {
    statusText.textContent = "Please enter a city name.";
    statusText.className = "status error";
    cityInput.focus();
    return;
  }

  searchButton.disabled = true;
  searchButton.textContent = "Loading...";
  statusText.textContent = "Fetching live weather data...";
  statusText.className = "status";

  try {
    const city = await searchWeather(cityName);

    statusText.textContent = `Weather successfully loaded for ${city.name}.`;
    statusText.className = "status success";
  } catch (error) {
    weatherContent.classList.add("hidden");
    statusText.textContent = error.message || "Something went wrong. Please try again.";
    statusText.className = "status error";
  } finally {
    searchButton.disabled = false;
    searchButton.textContent = "Search →";
  }
});


// Light / dark theme
function applyTheme(theme) {
  document.body.classList.toggle("dark", theme === "dark");
  themeIcon.textContent = theme === "dark" ? "☀" : "☾";

  themeToggle.setAttribute(
    "aria-label",
    theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
  );

  localStorage.setItem("weatherTheme", theme);
}

const savedTheme = localStorage.getItem("weatherTheme") || "light";
applyTheme(savedTheme);

themeToggle.addEventListener("click", () => {
  const nextTheme = document.body.classList.contains("dark")
    ? "light"
    : "dark";

  applyTheme(nextTheme);
});


// Restore previous city if available
const lastCity = localStorage.getItem("lastCity");

if (lastCity) {
  cityInput.value = lastCity;
  form.requestSubmit();
}
