(function () {
  const VISITED_KEY = "itinera:visited";

  function loadVisitedSet(storage = localStorage) {
    return new Set(JSON.parse(storage.getItem(VISITED_KEY) || "[]"));
  }

  function visitedKey(dayId, stopIndex) {
    return `${dayId}-stop-${stopIndex}`;
  }

  function persistVisited(visitedSet, storage = localStorage) {
    storage.setItem(VISITED_KEY, JSON.stringify([...visitedSet]));
  }

  function googleSearchUrl(query) {
    const url = new URL("https://www.google.com/maps/search/");
    url.searchParams.set("api", "1");
    url.searchParams.set("query", query);
    return url.toString();
  }

  function googleEmbedUrl(query) {
    const url = new URL("https://maps.google.com/maps");
    url.searchParams.set("q", query);
    url.searchParams.set("output", "embed");
    return url.toString();
  }

  function googleRouteUrl(hotel, stops, travelMode = "walking") {
    const routeStops = stops.filter((stop) => stop.query);

    if (routeStops.length === 0) {
      return googleSearchUrl(hotel.query);
    }

    if (routeStops.length === 1) {
      return googleSearchUrl(routeStops[0].query);
    }

    const url = new URL("https://www.google.com/maps/dir/");
    url.searchParams.set("api", "1");
    url.searchParams.set("origin", routeStops[0].query);
    url.searchParams.set("destination", routeStops[routeStops.length - 1].query);
    url.searchParams.set("travelmode", travelMode);

    const waypoints = routeStops
      .slice(1, -1)
      .map((stop) => stop.query)
      .join("|");
    if (waypoints) {
      url.searchParams.set("waypoints", waypoints);
    }

    return url.toString();
  }

  function tagClass(tag, stop) {
    const value = String(tag ?? "");
    if (stop.booked || value.includes("예약")) return "tag is-booked";
    if (stop.free || value.includes("무료") || value.includes("자유")) {
      return "tag is-free";
    }
    return "tag";
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(
      /[&<>"']/g,
      (match) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[match],
    );
  }

  function cssImageUrl(value) {
    const escaped = String(value ?? "").replace(/["\\\n\r\f]/g, "\\$&");
    return `url("${escaped}")`;
  }

  window.ItineraHelpers = {
    VISITED_KEY,
    cssImageUrl,
    escapeHtml,
    googleEmbedUrl,
    googleRouteUrl,
    googleSearchUrl,
    loadVisitedSet,
    persistVisited,
    tagClass,
    visitedKey,
  };
})();
