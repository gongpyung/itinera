const tripConfig = window.TRIP_CONFIG;
const { hotel, days } = window.TRIP_DATA;
const helpers = window.ItineraHelpers;
const render = window.ItineraRender;

const dom = {
  categoryFilter: document.querySelector("#categoryFilter"),
  dayList: document.querySelector("#dayList"),
  dayNav: document.querySelector(".day-nav"),
  mapDetails: document.querySelector("#mapDetails"),
  mapFrame: document.querySelector("#mapFrame"),
  mapOpenLink: document.querySelector("#mapOpenLink"),
  mapTitle: document.querySelector("#mapTitle"),
  openHotelMap: document.querySelector("#openHotelMap"),
};

const activeCategories = new Set();
const visitedSet = helpers.loadVisitedSet();
const mobileInlineMap = window.matchMedia("(max-width: 720px)");
let activeInlineMap = null;

const state = {
  activeCategories,
  days,
  dom,
  hotel,
  tripConfig,
  visitedSet,
};

function toggleVisited(dayId, stopIndex) {
  const key = helpers.visitedKey(dayId, stopIndex);
  const row = document.querySelector(
    `.stop-row[data-day="${dayId}"][data-stop="${stopIndex}"]`,
  );
  if (visitedSet.has(key)) {
    visitedSet.delete(key);
    row?.classList.remove("is-visited");
  } else {
    visitedSet.add(key);
    row?.classList.add("is-visited");
  }
  helpers.persistVisited(visitedSet);
}

function selectStop(dayId, stopIndex) {
  const day = days.find((item) => item.id === dayId);
  const stop = day?.stops[stopIndex];

  if (!day || !stop) return;

  document.querySelectorAll(".stop-card").forEach((card) => {
    const isActive =
      card.dataset.day === dayId && Number(card.dataset.stop) === stopIndex;
    card.classList.toggle("is-active", isActive);
  });

  dom.mapTitle.textContent = stop.name;
  dom.mapFrame.title = `${stop.name} Google Maps`;
  dom.mapFrame.src = helpers.googleEmbedUrl(stop.query);
  dom.mapOpenLink.href = helpers.googleSearchUrl(stop.query);
  dom.mapDetails.innerHTML = render.mapDetailsMarkup(state, day, stop);

  const desiredHash = `#${dayId}-stop-${stopIndex}`;
  if (location.hash !== desiredHash) {
    history.replaceState(null, "", desiredHash);
  }

  return { day, stop };
}

function parseStopHash() {
  const match = location.hash.match(/^#(day-\d+)-stop-(\d+)$/);
  if (!match) return null;
  const dayId = match[1];
  const stopIndex = Number(match[2]);
  const day = days.find((d) => d.id === dayId);
  if (!day || stopIndex < 0 || stopIndex >= day.stops.length) return null;
  return { dayId, stopIndex };
}

function clearInlineMap(clearActive = false) {
  document.querySelector(".inline-map")?.remove();
  activeInlineMap = null;

  if (clearActive) {
    document.querySelectorAll(".stop-card").forEach((card) => {
      card.classList.remove("is-active");
    });
  }
}

function applyCategoryFilter() {
  const filtering = activeCategories.size > 0;

  document.querySelectorAll(".stop-card").forEach((card) => {
    const day = days.find((d) => d.id === card.dataset.day);
    const stop = day?.stops[Number(card.dataset.stop)];
    const visible = !filtering || activeCategories.has(stop?.category);
    card.classList.toggle("is-hidden-by-filter", !visible);
    card.closest(".stop-row")?.classList.toggle("is-hidden-by-filter", !visible);
  });

  document.querySelectorAll(".day-card").forEach((dayCard) => {
    if (!filtering) {
      dayCard.classList.remove("is-hidden-by-category");
      return;
    }
    const visibleStops = dayCard.querySelectorAll(
      ".stop-card:not(.is-hidden-by-filter)",
    );
    dayCard.classList.toggle("is-hidden-by-category", visibleStops.length === 0);
  });
}

function filterDay(dayId) {
  clearInlineMap();

  document.querySelectorAll(".day-nav__button").forEach((button) => {
    const isActive = button.dataset.day === dayId;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });

  document.querySelectorAll(".day-card").forEach((card) => {
    card.classList.toggle("is-hidden", dayId !== "all" && card.dataset.dayCard !== dayId);
  });

  const showAllDays = dayId === "all";
  dom.categoryFilter.classList.toggle("is-hidden-by-day", !showAllDays);

  if (showAllDays) {
    applyCategoryFilter();
  } else {
    document
      .querySelectorAll(".stop-card.is-hidden-by-filter")
      .forEach((card) => card.classList.remove("is-hidden-by-filter"));
    document
      .querySelectorAll(".stop-row.is-hidden-by-filter")
      .forEach((row) => row.classList.remove("is-hidden-by-filter"));
    document
      .querySelectorAll(".day-card.is-hidden-by-category")
      .forEach((card) => card.classList.remove("is-hidden-by-category"));
  }

  const targetDay = showAllDays ? days[0] : days.find((day) => day.id === dayId);
  if (targetDay) {
    selectStop(targetDay.id, 0);
  }
}

render.applyTripChrome(state);
render.renderNav(state);
render.renderCategoryFilter(state);
render.renderItinerary(state);
dom.openHotelMap.href = helpers.googleSearchUrl(hotel.query);

const initialStop = parseStopHash() ?? { dayId: days[0].id, stopIndex: 0 };
selectStop(initialStop.dayId, initialStop.stopIndex);

if (parseStopHash()) {
  const card = document.querySelector(
    `.stop-card[data-day="${initialStop.dayId}"][data-stop="${initialStop.stopIndex}"]`,
  );
  card?.scrollIntoView({ block: "center" });
}

window.addEventListener("hashchange", () => {
  const parsed = parseStopHash();
  if (parsed) selectStop(parsed.dayId, parsed.stopIndex);
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}

dom.categoryFilter.addEventListener("click", (event) => {
  const chip = event.target.closest(".category-filter__chip");
  if (!chip) return;
  const category = chip.dataset.category;
  if (activeCategories.has(category)) {
    activeCategories.delete(category);
    chip.classList.remove("is-active");
    chip.setAttribute("aria-pressed", "false");
  } else {
    activeCategories.add(category);
    chip.classList.add("is-active");
    chip.setAttribute("aria-pressed", "true");
  }
  clearInlineMap();
  applyCategoryFilter();
});

dom.dayList.addEventListener("click", (event) => {
  const checkButton = event.target.closest(".stop-check");
  if (checkButton) {
    event.stopPropagation();
    const checked = !visitedSet.has(
      helpers.visitedKey(checkButton.dataset.day, Number(checkButton.dataset.stop)),
    );
    toggleVisited(checkButton.dataset.day, Number(checkButton.dataset.stop));
    checkButton.setAttribute("aria-pressed", String(checked));
    return;
  }

  const closeButton = event.target.closest(".inline-map__close");
  if (closeButton) {
    clearInlineMap(true);
    return;
  }

  const stopCard = event.target.closest(".stop-card");
  if (!stopCard) return;

  const stopIndex = Number(stopCard.dataset.stop);
  if (
    mobileInlineMap.matches &&
    activeInlineMap?.dayId === stopCard.dataset.day &&
    activeInlineMap?.stopIndex === stopIndex
  ) {
    clearInlineMap(true);
    return;
  }

  const selection = selectStop(stopCard.dataset.day, stopIndex);
  if (mobileInlineMap.matches && selection) {
    clearInlineMap();
    activeInlineMap = render.renderInlineMap(
      state,
      stopCard,
      selection.day,
      selection.stop,
      stopIndex,
    );
  }
});

dom.dayNav.addEventListener("click", (event) => {
  const button = event.target.closest(".day-nav__button");
  if (button) filterDay(button.dataset.day);
});

mobileInlineMap.addEventListener("change", () => {
  clearInlineMap();
});
