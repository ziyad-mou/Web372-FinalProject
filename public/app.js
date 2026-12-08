import { loadWeather } from "./weather.js";
const $ = (selector) => document.querySelector(selector);
const state = {
  user: null,
  trips: [],
  filter: "all",
  register: false,
  selected: null,
  editing: null,
  deleting: null,
};
const escapeHTML = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
let toastTimer;
function toast(message) {
  $("#toast").textContent = message;
  $("#toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").hidden = true), 4000);
}
async function request(path, { method = "GET", body } = {}) {
  const response = await fetch(`/api${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = response.status === 204 ? null : await response.json();
  if (!response.ok) {
    if (response.status === 401 && state.user) {
      showUser(null);
      document.querySelectorAll("dialog[open]").forEach((d) => d.close());
      toast("Your session expired. Please log in again.");
    }
    throw Object.assign(Error(data?.error || "Unable to complete this request."), {
      code: data?.code,
    });
  }
  return data;
}
function showUser(user) {
  state.user = user;
  $("#auth-view").hidden = !!user;
  $("#dashboard").hidden = !user;
  $("#logout").hidden = !user;
  $("#user-name").textContent = user
    ? `Hello, ${user.name}`
    : "Your next chapter starts here";
  if (!user) {
    state.trips = [];
    $("#trip-list").replaceChildren();
  }
}
function formatDate(date) {
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
function renderTrips() {
  $("#total-count").textContent = state.trips.length;
  $("#planned-count").textContent = state.trips.filter(
    (t) => t.status === "planned",
  ).length;
  $("#visited-count").textContent = state.trips.filter(
    (t) => t.status === "visited",
  ).length;
  const q = $("#list-search").value.toLowerCase();
  const visible = state.trips.filter(
    (t) =>
      (state.filter === "all" || t.status === state.filter) &&
      `${t.city} ${t.country} ${t.notes}`.toLowerCase().includes(q),
  );
  $("#trip-list").innerHTML = visible
    .map(
      (t) =>
        `<article class="trip-card"><div class="card-art" aria-hidden="true"><span class="country-code">${escapeHTML(t.country)}</span></div><div class="card-body"><div class="card-title"><h2>${escapeHTML(t.city)}</h2><span class="badge ${t.status}">${{ wishlist: "Wishlist", planned: "Planned", visited: "Visited" }[t.status]}</span></div><p class="trip-dates">${t.start_date ? escapeHTML(formatDate(t.start_date)) + (t.end_date ? ` – ${escapeHTML(formatDate(t.end_date))}` : "") : "Someday looks good on you"}</p><p class="trip-notes">${escapeHTML(t.notes || "A new place. A new story waiting to happen.")}</p><div class="card-actions"><button class="secondary" data-action="weather" data-id="${t.id}" aria-label="Weather in ${escapeHTML(t.city)}">☀ Weather</button><button class="secondary" data-action="edit" data-id="${t.id}" aria-label="Edit trip to ${escapeHTML(t.city)}">Edit</button><button class="delete-button" data-action="delete" data-id="${t.id}" aria-label="Delete trip to ${escapeHTML(t.city)}">Delete</button></div></div></article>`,
    )
    .join("");
  $("#empty-state").hidden = visible.length > 0;
  $("#empty-state h2").textContent = state.trips.length
    ? "No places found."
    : "Your next chapter is unwritten.";
  $("#empty-state p").textContent = state.trips.length
    ? "Try a different filter or search."
    : "Start with a city you've always wanted to see.";
  $("#empty-add").hidden = state.trips.length > 0;
}
async function loadTrips() {
  $("#list-error").textContent = "";
  try {
    const data = await request("/trips");
    state.trips = data.trips;
    renderTrips();
  } catch (e) {
    $("#list-error").textContent = e.message;
  }
}
$("#auth-toggle").onclick = () => {
  state.register = !state.register;
  $("#name-field").hidden = !state.register;
  $("#name-field input").required = state.register;
  $("#auth-title").textContent = state.register
    ? "Start your next chapter."
    : "Welcome back.";
  $("#auth-description").textContent = state.register
    ? "Make a little space for your next adventure."
    : "Your next adventure is right where you left it.";
  $("#auth-submit").textContent = state.register ? "Create account" : "Log in";
  $("#switch-copy").textContent = state.register
    ? "Already have an account?"
    : "New around here?";
  $("#auth-toggle").textContent = state.register
    ? "Log in"
    : "Create an account";
  $("#auth-form [name=password]").autocomplete = state.register
    ? "new-password"
    : "current-password";
  $("#auth-error").textContent = "";
};
$("#auth-form").onsubmit = async (event) => {
  event.preventDefault();
  const button = $("#auth-submit");
  button.disabled = true;
  $("#auth-error").textContent = "";
  try {
    const data = await request(
      `/auth/${state.register ? "register" : "login"}`,
      { method: "POST", body: Object.fromEntries(new FormData(event.target)) },
    );
    showUser(data.user);
    event.target.reset();
    await loadTrips();
  } catch (e) {
    $("#auth-error").textContent = e.message;
  } finally {
    button.disabled = false;
  }
};
$("#logout").onclick = async () => {
  try {
    await request("/auth/logout", { method: "POST", body: {} });
    showUser(null);
    toast("You’re logged out. See you on your next adventure.");
  } catch (e) {
    toast(e.message);
  }
};
function openTrip(trip = null) {
  state.editing = trip;
  state.selected = trip
    ? {
        city: trip.city,
        country: trip.country,
        latitude: trip.latitude,
        longitude: trip.longitude,
      }
    : null;
  $("#trip-form").reset();
  $("#trip-error").textContent = "";
  $("#city-query").value = "";
  $("#city-results").replaceChildren();
  $("#trip-title").textContent = trip ? "Edit your trip" : "Add a destination";
  $("#save-trip").textContent = trip ? "Save changes" : "Save destination";
  $("#city-search-section").hidden = !!trip;
  $("#selected-city").hidden = !trip;
  if (trip) {
    $("#selected-city").textContent = `${trip.city}, ${trip.country}`;
    for (const key of ["start_date", "end_date", "status", "notes"])
      $("#trip-form").elements[key].value = trip[key] || "";
  }
  $("#trip-dialog").showModal();
}
$("#add-trip").onclick = () => openTrip();
$("#empty-add").onclick = () => openTrip();
for (const button of document.querySelectorAll("[data-close]"))
  button.onclick = () => document.getElementById(button.dataset.close).close();
let searchVersion = 0;
$("#city-search").onclick = async () => {
  const query = $("#city-query").value.trim();
  const version = ++searchVersion;
  const button = $("#city-search");
  button.disabled = true;
  $("#city-results").textContent = "Searching cities…";
  try {
    const data = await request(`/locations?q=${encodeURIComponent(query)}`);
    if (version !== searchVersion) return;
    $("#city-results").replaceChildren();
    if (!data.locations.length) {
      $("#city-results").textContent =
        "No cities found. Try another city or a different spelling.";
    }
    for (const city of data.locations) {
      const choice = document.createElement("button");
      choice.type = "button";
      choice.textContent = `${city.city}, ${[city.region, city.country].filter(Boolean).join(", ")}`;
      choice.onclick = () => {
        state.selected = city;
        $("#selected-city").textContent = `${city.city}, ${city.country}`;
        $("#selected-city").hidden = false;
        $("#city-results").replaceChildren();
        $("#trip-error").textContent = "";
      };
      $("#city-results").append(choice);
    }
  } catch (e) {
    $("#city-results").textContent = e.message;
  } finally {
    button.disabled = false;
  }
};
$("#city-query").onkeydown = (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    $("#city-search").click();
  }
};
$("#trip-form").onsubmit = async (event) => {
  event.preventDefault();
  $("#trip-error").textContent = "";
  if (!state.selected) {
    $("#trip-error").textContent =
      "Search for a city and choose a result first.";
    return;
  }
  const button = $("#save-trip");
  button.disabled = true;
  try {
    const body = {
      ...state.selected,
      ...Object.fromEntries(new FormData(event.target)),
    };
    const data = await request(
      state.editing ? `/trips/${state.editing.id}` : "/trips",
      { method: state.editing ? "PUT" : "POST", body },
    );
    if (state.editing)
      state.trips = state.trips.map((t) =>
        t.id === data.trip.id ? data.trip : t,
      );
    else state.trips.unshift(data.trip);
    renderTrips();
    $("#trip-dialog").close();
    toast(
      state.editing ? "Trip updated." : "A new adventure added to your list.",
    );
  } catch (e) {
    $("#trip-error").textContent = e.message;
  } finally {
    button.disabled = false;
  }
};
for (const button of document.querySelectorAll("[data-filter]"))
  button.onclick = () => {
    state.filter = button.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach((b) => {
      b.classList.toggle("selected", b === button);
      b.setAttribute("aria-pressed", String(b === button));
    });
    renderTrips();
  };
$("#list-search").oninput = renderTrips;
function condition(code) {
  if (code === 0) return "Clear skies";
  if (code <= 3) return "Partly cloudy";
  if (code <= 48) return "Foggy";
  if (code <= 57) return "Drizzle";
  if (code <= 67) return "Rain";
  if (code <= 77) return "Snow";
  if (code <= 82) return "Rain showers";
  if (code <= 86) return "Snow showers";
  return "Thunderstorms";
}
let weatherVersion = 0;
async function openWeather(trip) {
  const version = ++weatherVersion;
  $("#weather-title").textContent = `Weather in ${trip.city}`;
  $("#weather-content").textContent = "Checking the skies…";
  $("#weather-dialog").showModal();
  try {
    const data = await loadWeather(trip, request);
    if (version !== weatherVersion) return;
    const current = data.current,
      daily = data.daily;
    $("#weather-content").innerHTML =
      `<div class="current-weather"><span class="weather-temp">${Math.round(current.temperature_2m)}°F</span><div><strong>${escapeHTML(condition(current.weather_code))}</strong><br><span class="muted">Current conditions</span></div></div><p class="helper">Next 7 days · ${escapeHTML(data.timezone)}<br>This forecast is for the coming week, regardless of your saved trip dates.</p>${daily.time.map((day, i) => `<div class="forecast-row"><strong>${escapeHTML(new Date(day + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }))}</strong><span>${escapeHTML(condition(daily.weather_code[i]))}</span><strong>${Math.round(daily.temperature_2m_max[i])}° / ${Math.round(daily.temperature_2m_min[i])}°</strong></div>`).join("")}<p class="helper">Weather data: Open-Meteo. Forecasts may change.</p>`;
  } catch (e) {
    $("#weather-content").textContent = e.message;
  }
}
$("#trip-list").onclick = (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const trip = state.trips.find((t) => t.id === Number(button.dataset.id));
  if (!trip) return;
  if (button.dataset.action === "edit") openTrip(trip);
  if (button.dataset.action === "weather") openWeather(trip);
  if (button.dataset.action === "delete") {
    state.deleting = trip;
    $("#delete-description").textContent =
      `Remove your trip to ${trip.city}, ${trip.country}?`;
    $("#delete-error").textContent = "";
    $("#delete-dialog").showModal();
  }
};
$("#confirm-delete").onclick = async () => {
  const button = $("#confirm-delete");
  button.disabled = true;
  try {
    await request(`/trips/${state.deleting.id}`, { method: "DELETE" });
    state.trips = state.trips.filter((t) => t.id !== state.deleting.id);
    renderTrips();
    $("#delete-dialog").close();
    toast("Trip removed from your list.");
  } catch (e) {
    $("#delete-error").textContent = e.message;
  } finally {
    button.disabled = false;
  }
};
(async () => {
  try {
    const data = await request("/auth/me");
    showUser(data.user);
    await loadTrips();
  } catch {
    showUser(null);
  }
})();
