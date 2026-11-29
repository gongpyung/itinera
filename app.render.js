(function () {
  const {
    cssImageUrl,
    escapeHtml,
    googleEmbedUrl,
    googleRouteUrl,
    googleSearchUrl,
    tagClass,
    visitedKey,
  } = window.ItineraHelpers;

  function applyTripChrome(state) {
    const { tripConfig, hotel, days, dom } = state;
    const root = document.documentElement;
    root.lang = tripConfig.htmlLang;
    root.dataset.theme = tripConfig.theme;
    root.style.setProperty("--hero-image", cssImageUrl(tripConfig.heroImage));
    document.title = tripConfig.documentTitle;

    const textBindings = {
      tripEyebrow: tripConfig.eyebrow,
      tripTitle: tripConfig.title,
      tripHotel: `${tripConfig.hotelLabelPrefix}: ${hotel.displayName}`,
      itineraryEyebrow: tripConfig.itineraryEyebrow,
      itineraryHeading: tripConfig.itineraryHeading,
      mapEyebrow: tripConfig.mapEyebrow,
      allDaysButton: tripConfig.allDaysLabel,
    };
    for (const [id, text] of Object.entries(textBindings)) {
      document.getElementById(id).textContent = text;
    }

    const totalStops = days.reduce((sum, day) => sum + day.stops.length, 0);
    const resolveChip = (template) =>
      template.replace("{days}", days.length).replace("{stops}", totalStops);
    document.querySelector("#tripSummary").innerHTML = tripConfig.summaryChips
      .map(
        (chip) =>
          `<span class="trip-summary__chip">${escapeHtml(resolveChip(chip))}</span>`,
      )
      .join("");

    document
      .querySelector("#itinerarySection")
      .setAttribute("aria-label", tripConfig.itineraryAriaLabel);
    dom.mapTitle.textContent = hotel.displayName;
    dom.mapFrame.title = `${hotel.displayName} Google Maps`;
    dom.mapOpenLink.textContent = tripConfig.openInGoogleMapsLabel;
    dom.mapOpenLink.href = googleSearchUrl(hotel.query);
    dom.openHotelMap.textContent = tripConfig.hotelMapLinkLabel;
  }

  function mapDetailsMarkup(state, day, stop) {
    const { tripConfig, hotel } = state;
    const todayRoute = googleRouteUrl(hotel, day.stops, day.travelMode);
    return `
      <h3 class="map-details__title">${escapeHtml(day.date)} · ${escapeHtml(stop.category)}</h3>
      <p class="map-details__text">${escapeHtml(stop.note)}</p>
      <div class="tag-row">
        ${stop.tags.map((tag) => `<span class="${tagClass(tag, stop)}">${escapeHtml(tag)}</span>`).join("")}
      </div>
      <div class="map-actions">
        <a class="place-link" href="${escapeHtml(googleSearchUrl(stop.query))}" target="_blank" rel="noreferrer">${escapeHtml(tripConfig.openPlaceLabel)}</a>
        <a class="place-link" href="${escapeHtml(googleRouteUrl(hotel, [hotel, stop]))}" target="_blank" rel="noreferrer">${escapeHtml(tripConfig.routeFromHotelLabel)}</a>
        <a class="place-link" href="${escapeHtml(todayRoute)}" target="_blank" rel="noreferrer">${escapeHtml(tripConfig.todayRouteCardLabel)}</a>
      </div>
    `;
  }

  function renderNav(state) {
    const { tripConfig, days, dom } = state;
    const buttons = days
      .map(
        (day) =>
          `<button class="day-nav__button" data-day="${escapeHtml(day.id)}" aria-pressed="false" type="button">${escapeHtml(day.number)}${escapeHtml(tripConfig.dayButtonSuffix)}</button>`,
      )
      .join("");
    dom.dayNav.insertAdjacentHTML("beforeend", buttons);
  }

  function renderItinerary(state) {
    const { tripConfig, hotel, days, visitedSet, dom } = state;
    dom.dayList.innerHTML = days
      .map((day) => dayCardMarkup(state, day, hotel, tripConfig, visitedSet))
      .join("");
  }

  function dayCardMarkup(state, day, hotel, tripConfig, visitedSet) {
    const stops = day.stops
      .map((stop, index) => stopRowMarkup(day, stop, index, visitedSet))
      .join("");
    const routeUrl = googleRouteUrl(hotel, day.stops, day.travelMode);
    return `
      <article class="day-card" data-day-card="${escapeHtml(day.id)}">
        <header class="day-card__header">
          <span class="day-number">${escapeHtml(day.number)}</span>
          <div>
            <h3>${escapeHtml(day.date)} ${escapeHtml(day.title)}</h3>
            <p class="day-meta">${escapeHtml(day.summary)}</p>
          </div>
          <a class="route-link" href="${escapeHtml(routeUrl)}" target="_blank" rel="noreferrer">${escapeHtml(tripConfig.todayRouteLinkLabel)}</a>
        </header>
        <div class="stop-list">${stops}</div>
      </article>
    `;
  }

  function stopRowMarkup(day, stop, index, visitedSet) {
    const isVisited = visitedSet.has(visitedKey(day.id, index));
    return `
      <div class="stop-row${isVisited ? " is-visited" : ""}" data-day="${escapeHtml(day.id)}" data-stop="${index}">
        <button class="stop-card" type="button" data-day="${escapeHtml(day.id)}" data-stop="${index}" aria-label="${escapeHtml(`${stop.time} ${stop.name}`)}">
          <span class="stop-time">${escapeHtml(stop.time)}</span>
          <span class="stop-body">
            <span class="stop-title-row">
              <strong class="stop-name">${escapeHtml(stop.name)}</strong>
              <span class="stop-category">${escapeHtml(stop.category)}</span>
            </span>
            <span class="stop-note">${escapeHtml(stop.note)}</span>
            <span class="tag-row">
              ${stop.tags.map((tag) => `<span class="${tagClass(tag, stop)}">${escapeHtml(tag)}</span>`).join("")}
            </span>
          </span>
        </button>
        <button class="stop-check" type="button" data-day="${escapeHtml(day.id)}" data-stop="${index}" aria-label="${escapeHtml(`${stop.name} 방문 체크`)}" aria-pressed="${isVisited}">
          <span aria-hidden="true">✓</span>
        </button>
      </div>
    `;
  }

  function renderInlineMap(state, stopCard, day, stop, stopIndex) {
    const { tripConfig } = state;
    const inlineMap = document.createElement("div");
    inlineMap.className = "inline-map";
    inlineMap.dataset.day = day.id;
    inlineMap.dataset.stop = String(stopIndex);
    inlineMap.innerHTML = `
      <div class="inline-map__toolbar">
        <div>
          <p class="eyebrow">${escapeHtml(tripConfig.mapEyebrow)}</p>
          <h4>${escapeHtml(stop.name)}</h4>
        </div>
        <button class="inline-map__close" type="button" aria-label="${escapeHtml(`${stop.name} 인라인 지도 닫기`)}">${escapeHtml(tripConfig.inlineMapCloseLabel)}</button>
      </div>
      <div class="inline-map__frame">
        <iframe title="${escapeHtml(`${stop.name} Google Maps`)}" src="${escapeHtml(googleEmbedUrl(stop.query))}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>
      </div>
      <div class="inline-map__details">
        ${mapDetailsMarkup(state, day, stop)}
      </div>
    `;
    const stopRow = stopCard.closest(".stop-row") ?? stopCard;
    stopRow.insertAdjacentElement("afterend", inlineMap);
    return { dayId: day.id, stopIndex };
  }

  function uniqueCategories(days) {
    const seen = new Set();
    const list = [];
    for (const day of days) {
      for (const stop of day.stops) {
        if (stop.category && !seen.has(stop.category)) {
          seen.add(stop.category);
          list.push(stop.category);
        }
      }
    }
    return list;
  }

  function renderCategoryFilter(state) {
    state.dom.categoryFilter.innerHTML = uniqueCategories(state.days)
      .map(
        (cat) =>
          `<button class="category-filter__chip" type="button" data-category="${escapeHtml(cat)}" aria-pressed="false">${escapeHtml(cat)}</button>`,
      )
      .join("");
  }

  window.ItineraRender = {
    applyTripChrome,
    mapDetailsMarkup,
    renderCategoryFilter,
    renderInlineMap,
    renderItinerary,
    renderNav,
  };
})();
