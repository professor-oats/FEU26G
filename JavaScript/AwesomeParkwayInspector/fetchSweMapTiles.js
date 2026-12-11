/* Hey, we will be cheesing the assignment since the API provides the necessary
*  WebViewer needed for the SWEMAPTILES - Dataset is uploaded and linked to my free account there
*  and the use of the DEV_API_KEY fetches a zoomable WebViewer of the map to overlay Trafikverket's data on
*
*  I will make addons to the Viewer in JS
*
* */

// PREFLIGHT
const SWE_MAP_TILES_BASE_URL = "https://api.maptiler.com/tiles/01a22756-6e25-79ec-b2e1-f651252f913a/"
const DEV_API_KEY = "ASK_NICELY"
const TRAFIK_API_KEY = "ASK_NICELIER"
const TRAFIK_API_URL_JSON = "https://api.trafikinfo.trafikverket.se/v2/data.json"

/* Since using iframe, this function + the init is necessary to ensure we can change attributes
*  of the loaded iframe data
*  */
function waitForFrameLoad(myFrame) {
  return new Promise((resolve, reject) => {
    myFrame.addEventListener("load", () => resolve(myFrame), { once: true });
    myFrame.addEventListener("error", () => reject(new Error("iframe failed to load")), { once: true });
  });
}

/* NOTE
*  The trouble of abstracting a website and let it use sources from cross origin gives the console error:
*  Uncaught DOMException: The operation is insecure.
    olHashInit ol-hash.js:2
 */

async function loadWebViewer () {
  const myFrame = document.getElementById("webviewer-frame");
  if (!myFrame) {
    throw new Error("Missing #webviewer-frame element");
  }

  const response = await fetch(`${SWE_MAP_TILES_BASE_URL}?key=${DEV_API_KEY}`);
  if (!response.ok) {
    throw new Error(`Response status: ${response.status}`);
  }

  const rawHtml = await response.text();
  const html = patchSrcdocKeepHashScript(rawHtml);

  /* Ensure that the webviewer-frame is loaded before assigned html from API */

  const frameLoaded = waitForFrameLoad(myFrame);
  myFrame.srcdoc = html;

  return frameLoaded;
}

// init helps ReStyling of loaded elements and other changes
/* Since both Trafikverket and maptiler.com uses openLayer maps
*  init will be used to call different overlays we build utilizing openLayer,
*  without the use of the library ourselves - Essentially we proxy it over API
*  and adopting our own functions
*
*  Will test solution where a function creates different svg markers for the user requests
*  and map them onto the points in the response
*
*  Will make it as simple as possible, filter on the points
* */

async function init() {
  try {
    const myFrame = await loadWebViewer();
    const frameDoc = myFrame.contentDocument;
    const myMap = myFrame.contentWindow?.map;
    const myOl = myFrame.contentWindow?.ol;
    const layerList = frameDoc?.querySelector("#layerList");
    const mapdiv = frameDoc?.querySelector("#map");
    const popup = frameDoc?.querySelector(".ol-popup");

    /* Inject stylesheet into the iframe */
    const link = frameDoc.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL('popup.css', document.baseURI).href;
    frameDoc.head.appendChild(link);

    // Styling
    if (layerList) {
      const toggle = frameDoc.createElement('button');
      toggle.type = 'button';
      toggle.className = 'legend-toggle';
      toggle.textContent = 'Legend';
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-controls', 'layerList');
      frameDoc.body.appendChild(toggle);

      toggle.addEventListener('click', () => {
        const open = frameDoc.body.classList.toggle('legend-open');
        toggle.setAttribute('aria-expanded', String(open));
      });
    }

    if (mapdiv) {
      mapdiv.style.backgroundColor = "#ffffff";
    }

    if (popup) {
      popup.style.display = "none";
    }

    // Layers
    if (!myMap) {
      throw new Error("Map instance not exposed on iframe window");
    }
    // This console log exposes all possible methods of the new Map object of the ol.js proxy we have
    // under <prototype>: Object { … }
    // console.log(getAllMethods(myMap));

    createMarkerLayer(myFrame.contentWindow, "Situation");
    createPopupBox(myMap, myOl, frameDoc);


  } catch (error) {
    console.error("WebViewer initialization failed:", error);
  }
}

// HELPERS

/*
* URL hash / browser back-forward sync for map position:
* Because history state mutations are rejected by the srcdoc origin,
* reloading the page or pressing Back/Forward will not restore the last pan/zoom state from the URL.
* Panning and zooming live inside the map view still work normally.
 */

/*
* Why the error happened: An <iframe srcdoc="..."> without a matching origin creates a unique/opaque origin.
* Calling history.replaceState or history.pushState (or modifying restricted frame location state)
* throws an Uncaught DOMException:
* The operation is insecure because the frame cannot safely manipulate top-level/opaque session history URLs.
*
* What the wrapper does: When ol-hash.js tries to write map zoom/center/rotation state into URL history,
* the wrapper catches the exception and returns undefined instead of letting an uncaught error halt execution.
 */

/* This is why I hate iframes and this "solution" of non-lib usage */

/* EDIT - Got feedback from teacher that usage of libs such as Leaflet are accepted
*  for this assignment, and since solution already present I requested to continue with
*  current code state and ask permission to use the AI CHEAT code below
*  Thankfully this was approved
 */

/* AI cheat function to return undefined when the content of iframe srcdoc="" tries to affect the browser history */
/* This cheat will be used to handle console error in NOTE above,
*  since looked into alternatives of learning postMessage into iframes for proper
*  parent > iframe messaging, and < if needed, and realised that won't be me until 1 year more of only JavaScript Dev
*
 */

// AI CHEAT START

function patchSrcdocKeepHashScript(html) {
  const guardScript = `
<script>
  (function () {
    for (const method of ["replaceState", "pushState"]) {
      const original = history[method];
      if (typeof original === "function") {
        history[method] = function (...args) {
          try {
            return original.apply(history, args);
          } catch (_) {
            return undefined;
          }
        };
      }
    }

    function wrapMapOn() {
      if (!window.ol || !ol.Map || !ol.Map.prototype || ol.Map.prototype._noPointerMovePatched) {
        return;
      }
      const origOn = ol.Map.prototype.on;
      ol.Map.prototype.on = function (type, listener, context) {
        // Skip heavy pointermove hit-testing on low-end hardware
        if (type === "pointermove") {
          return null;
        }
        return origOn.call(this, type, listener, context);
      };
      ol.Map.prototype._noPointerMovePatched = true;
    }

    // Run after DOM/scripts parse so ol.Map is defined
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", wrapMapOn, { once: true });
    } else {
      wrapMapOn();
    }
  })();
<\/script>`;

  return /<head[^>]*>/i.test(html)
    ? html.replace(/<head([^>]*)>/i, `<head$1>${guardScript}`)
    : guardScript + html;
}

// AI CHEAT STOP

// Simple helper function to list all methods of an object
function getAllMethods(obj) {
  const methods = new Set();
  let current = obj;

  // Stop if not obj and if current === Object.prototype, which is the inherited prototype
  // for the generic built-in methods, and it's the ol map object methods we want
  while (current && current !== Object.prototype) {
    for (const key of Object.getOwnPropertyNames(current)) {
      if (typeof current[key] === "function") {
        methods.add(key);
      }
    }
    current = Object.getPrototypeOf(current);
  }

  return [...methods].sort();
}

// User Query Functions for Trafikverket

/* For shortest distance ol-ext has added the Djiktra algoritm for vectors with
*  LineString geometry features, so first must check if Trafikverket provides, or can be built
*  a vectorLayer in ol, also if there is time enough to go through
 */

function getShortestDistance() {

}

/* This should be quick and possible to abstract from the TrafficFlow request to Trafikverket
*
 */

function getLeastTraffic() {

}

function plotPath() {

}

/* Response structure for object type Situation from test curl
   it's nested under RESULT.[0]

  {
  "RESPONSE": {
    "RESULT": [
      {
        "Situation": [
          {
            "CountryCode": "SE",
            "Deleted": false,
            "Deviation": [
              {
                "AffectedDirection": "Båda riktningarna",
                "AffectedDirectionValue": "BothDirections",
                "CountyNo": [
                  3
                ],
                "Creator": "Trafikverket",
                "CreationTime": "2000-03-01T15:55:22.207+01:00",
                "Geometry": {
                  "SWEREF99TM": "POINT (690189 6694314)",
                  "WGS84": "POINT (18.4463019078204 60.3405755642325)",
                  "Point": {
                    "SWEREF99TM": "POINT (690189 6694314)",
                    "WGS84": "POINT (18.4463019078204 60.3405755642325)"
                  },
                  "Line": {
                    "SWEREF99TM": "LINESTRING (690178.06984015 6694294.463063738, 690195.9498401361 6694326.193063684, 690203.6398401292 6694332.043063683)",
                    "WGS84": "LINESTRING (18.44608578198353 60.340405562219594, 18.446439113579636 60.34068155794398, 18.446583701162098 60.340730381825466)"
                  }
                },
                "Header": "Gräsöleden",
                "IconId": "ferryDepartureOnSchedule",
                "Id": "SE_STA_TRISSID_1_1030734",
                "ManagedCause": true,
                "MessageCode": "Färja",
                "MessageCodeValue": "ferry",
                "MessageType": "Färjor",
                "MessageTypeValue": "TransitInformation",
                "RoadName": "Skatgränd",
                "RoadNumber": "Väg 1184",
                "RoadNumberNumeric": 1184,
                "StartTime": "2025-08-31T10:30:59.000+02:00",
                "LocationDescriptor": "Väg 1184 mellan Gräsöleden, Öregrund och Gräsöleden, Gräsö, i båda riktningar.",
                "ValidUntilFurtherNotice": true,
                "WebLink": "http://www.trafikverket.se/grasoleden",
                "VersionTime": "2025-08-31T10:31:00.360+02:00"
              }
            ],
            "Id": "GUID123804e2-dcdb-496d-811e-c5b04b61ce19",
            "PublicationTime": "2025-08-31T10:31:12.802+02:00",
            "VersionTime": "2025-08-31T10:31:00.360+02:00",
            "ModifiedTime": "2025-08-31T08:31:12.886Z"
          },
          {
            "CountryCode": "SE",
            "Deleted": false,
            "Deviation": [
              {
                "AffectedDirection": "Båda riktningarna",
                "AffectedDirectionValue": "BothDirections",
                "CountyNo": [
                  2,
                  1
                ],
          ...
 */

async function getAllActiveDeviationsFromNow() {
  // Replace with your real Trafikverket authentication key (Nyckel value)
  // Active comes from EndTime GreaterEqual than now and starttime Less than Equal now
  // omitting not yet started but planned
  const xmlRequest = `
<REQUEST>
    <LOGIN authenticationkey='${TRAFIK_API_KEY}' />
    <QUERY objecttype='Situation' namespace='Road.TrafficInfo' schemaversion='1.6'>
        <FILTER>
            <GTE name='Deviation.EndTime' value='$now'/>
            <LTE name="Deviation.StartTime" value="$now"/>
        </FILTER>
    </QUERY>
</REQUEST>
`.trim();

  try {
    const response = await fetch(TRAFIK_API_URL_JSON, {
      method: "POST",
      headers: {
        "Content-Type": "text/xml",
      },
      body: xmlRequest,
    });
    if (!response.ok) {
      throw new Error(`Trafikverket request failed: ${response.status} ${response.statusText}`);
    }
    const data = await response.json();

    // To get Situation, check the first nested object RESULT.[0]
    // Check if holds true for all and if null || undefined return []
    return data.RESPONSE?.RESULT?.[0]?.Situation ?? [];
  }
  catch (error) {
    console.error(error);
  }
}

// hijacking the project forbidden ol libs methods yoink - Next time can we build this app properly with libs?

// Thought process is to take the mapObject from contentwindow, pass it to the function, together with array
// of points for what the user want to display as well as type and set markers accordingly as an ol vectorLayer
// which should be supported in context. Following the Trafikverket api_test.html example and building our own
// solution from it - Then we need a nifty checkbox to toggle display of it without doing some API resend shenanigans

// Edit - We pass the frameWindow of the iframe to get all context

/* Got reminded now that to gain the correct SVG they will have to be set in createMarkerLayer function as well */

/* Tänkt upplägg att hålla ol operations i createMarkerLayer, för namnet och funktionalitet samspelar
*  med dess ändamål, ska testa att skicka in trafikfunctions som står utanför för easy code read
* */

/* Edit - Njaa ... vi får se med skickade funktioner ... insåg att API Docs exemplet plottade ut SVG on points
*  redan från Geometry element och formaten mellan maptiler.com och Trafikverket lika så behövde inte plocka points
*  och plotta själv.
 */

async function createMarkerLayer(frameWindow, type) {

  /* Again, good thing is that both maptiler.com and Trafikverket uses web mercator, which means
  *  the points on map will undergo the same proj4 conversion \m/
  *  */
  const ol = frameWindow?.ol;
  const map = frameWindow?.map;

  if (!ol || !map) {
    throw new Error("OpenLayers `ol` or `map` not found on frameWindow");
  }

  const features = [];
  const format = new ol.format.WKT();

  if (type === "Situation") {
    /* Derived from API Docs */

    const situations = await getAllActiveDeviationsFromNow();
    situations.forEach((item, index) => {
      if (item.Deleted === true) return;

      let iconId = null;
      let causeDeviation = null;
      let deviations = item.Deviation || [];

      deviations.forEach((deviation, index2) => {
        if (deviation.MessageCode === 'Vägen avstängd' && deviation.IconId) {
          iconId = deviation.IconId;
        }
        if (deviation.ManagedCause === true && !causeDeviation) {
          causeDeviation = deviation;
        }
      });

      if (!causeDeviation && deviations.length > 0) {
        causeDeviation = deviations[0];
      }

      let active = causeDeviation ? isActive(causeDeviation) : false;

      if (!active) active = deviations.some(isActive);

      const geomContainer = (causeDeviation && causeDeviation.Geometry)
        ? causeDeviation.Geometry
        : (deviations[0] && deviations[0].Geometry ? deviations[0].Geometry : null);

      if (geomContainer && geomContainer.WGS84) {
        const feature = new ol.Feature({
          geometry: format.readGeometry(geomContainer.WGS84).transform("EPSG:4326", "EPSG:3857"),
          data: item,
          iconId: iconId || (causeDeviation ? causeDeviation.IconId : null),
          active: active,
          causeDeviation: causeDeviation
        });
        features.push(feature);
      }
    })
  }

  const source = new ol.source.Vector({
    features: features
  });

  const styleFunction = function (feature, resolution) {
    return [new ol.style.Style({
      image: new ol.style.Icon({
        anchor: [0.5, 8],
        anchorXUnits: 'fraction',
        anchorYUnits: 'pixels',
        opacity: 0.85,
        src: getIcon(feature, resolution)
      })
    })];
  };

  const vectorLayer = new ol.layer.Vector({
    source: source,
    style: styleFunction
  });

  vectorLayer.set('name', 'situations');

  map.addLayer(vectorLayer);

}

function createPopupBox(map, ol, doc) {
  const element = doc.createElement('div');
  element.id = 'traffic-popup';

  // Pan the map so the whole popup (plus a 12px margin) is inside the map
  const panOptions = { animation: { duration: 250 }, margin: 12 };

  const popup = new ol.Overlay({
    element,
    positioning: 'bottom-center',
    stopEvent: true,          // clicks, scrolls and swipes in the popup don't reach the map
    offset: [0, -10],
    autoPan: panOptions,      // runs every time setPosition() is called
  });
  map.addOverlay(popup);

  // Draw the popup on top of the map controls (zoom buttons) and the legend button.
  // OpenLayers puts overlays *before* the controls and gives their shared container z-index 0,
  // while the legend button sits outside it with z-index 101.
  map.getOverlayContainerStopEvent().style.zIndex = '102';
  element.parentElement.style.zIndex = '1'; // OpenLayers' wrapper div around our element

  const hide = () => popup.setPosition(undefined);
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hide();
  });

  // Close button (event delegation, because the popup's HTML is replaced on every click)
  element.addEventListener('click', (e) => {
    if (e.target.closest('.popup-close')) hide();
  });

  // When an entry is opened or closed the popup changes size:
  // scroll the opened entry's heading to the top of the box, then pan the map so everything fits.
  // 'toggle' doesn't bubble, so it's caught in the capture phase (true).
  element.addEventListener('toggle', (e) => {
    const details = e.target;
    const box = element.querySelector('.popup-content');
    if (details.open && box) {
      const header = box.querySelector('.popup-header');
      const offset = details.getBoundingClientRect().top - box.getBoundingClientRect().top;
      box.scrollTop += offset - (header ? header.offsetHeight : 0);
    }
    popup.panIntoView(panOptions);
  }, true);

  map.on('click', (evt) => {
    const features = map.getFeaturesAtPixel(evt.pixel, {
      layerFilter: (layer) => layer.get('name') === 'situations',
      hitTolerance: 6,        // easier to hit with a finger
    }) || [];

    if (features.length === 0) {
      hide();
      return;
    }

    const title = features.length > 1 ? `Sökresultat (${features.length})` : 'Sökresultat';
    element.innerHTML = `
      <div class="popup-content">
        <div class="popup-header">
          <h3>${title}</h3>
          <button type="button" class="popup-close" aria-label="Stäng">&times;</button>
        </div>
        ${buildPopupHtml(features)}
      </div>`;

    // Upper half of the map: open below the icon, lower half: open above it
    const [, y] = evt.pixel;
    const [, mapHeight] = map.getSize();
    const below = y < mapHeight / 2;

    popup.setPositioning(below ? 'top-center' : 'bottom-center');
    popup.setOffset(below ? [0, 10] : [0, -10]);
    element.dataset.placement = below ? 'below' : 'above';

    popup.setPosition(evt.coordinate); // shows the popup and auto-pans it into view
  });
}

function buildPopupHtml(features) {
  if (features.length === 1) return renderFeature(features[0]);

  // Several situations on the same spot: a collapsed list, so every heading is visible
  return features
    .map((feature) => renderFeature(feature, { collapsible: true }))
    .join('');
}

function renderFeature(feature, { collapsible = false, open = false } = {}) {
  const cause = feature.get('causeDeviation') || {};
  const msgType = cause.MessageType || 'Trafikmeddelande';
  const where = cause.RoadNumber || cause.Header || '';
  const label = where ? `${msgType} · ${where}` : msgType;
  const locationDesc = cause.LocationDescriptor || '';
  const deviations = feature.get('data')?.Deviation || [];
  const body = `<i>${locationDesc}</i>${buildDeviationsHtml(deviations)}`;

  // Same name on every <details> = opening one closes the others
  return collapsible
    ? `<details class="panel" name="situations"${open ? ' open' : ''}>
         <summary class="panel-heading">${label}</summary>
         <div class="panel-body">${body}</div>
       </details>`
    : `<div class="panel">
         <div class="panel-heading"><h3 class="panel-title">${label}</h3></div>
         <div class="panel-body">${body}</div>
       </div>`;
}

function formatDateTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString('sv-SE', { dateStyle: 'short', timeStyle: 'short' });
}

function formatDeviationTableRow(header, value) {
  if (value === undefined || value === null) return '';
  return `<tr><td class="text-nowrap"><strong>${header}</strong></td><td>${formatDateTime(value)}</td></tr>`;
}

// Trafikverket's functions from API Documentation, but with some modding
// These are from the working example on how to process QUERY objecttype="Situation"

const TRAFIK_API_URL = "https://api.trafikinfo.trafikverket.se/v2/";
const FALLBACK_ICON_PATH = "icons/trafficMessage.png";

function resolveIconUrl(iconId, isActive, sizeParam = "?type=png16x16") {
  if (!iconId) {
    return FALLBACK_ICON_PATH;
  }
  return `${TRAFIK_API_URL}icons/${iconId}${(!isActive ? "Planned" : "")}${sizeParam}`;
}

const getIcon = function (feature, resolution) {
  const active = feature.get("active");
  const iconId = feature.get("iconId");
  const sizeParam = resolution > 40 ? "?type=png16x16" : "?type=png32x32";
  return resolveIconUrl(iconId, active, sizeParam);
};

function isActive(deviation) {
  if (!deviation || deviation.Suspended === true) return false;
  let active = false;
  const currentTime = new Date();

  if (typeof deviation.Schedule !== "undefined" && Array.isArray(deviation.Schedule)) {
    deviation.Schedule.forEach((schedule, scheduleIndex) => {
      const startOfPeriod = new Date(schedule.StartOfPeriod);
      const endOfPeriod = new Date(schedule.EndOfPeriod);
      if (startOfPeriod <= currentTime && currentTime <= endOfPeriod) {
        active = true;
      }
    });
  } else {
    active = true;
  }

  if (typeof deviation.StartTime !== "undefined") {
    const startTime = new Date(deviation.StartTime);
    const endTime = new Date(deviation.EndTime);
    if (startTime > currentTime && currentTime < endTime) {
      active = false;
    }
  }
  deviation.active = active;
  return active;
}

function formatDeviationText(deviation) {
  let text = "";
  switch (deviation.MessageCode) {
    case "Körfältsavstängningar":
      text += (deviation.NumberOfLanesRestricted != null)
        ? (deviation.NumberOfLanesRestricted + " körfält avstäng" + (deviation.NumberOfLanesRestricted === 1 ? "t" : "da"))
        : "";
      break;
    default:
      text += "<p>" + (((deviation.Message || "") + (deviation.TemporaryLimit || "")) || deviation.LocationDescriptor || "") + "</p>";
      text += "<div class='table-responsive'>";
      text += "<table class='table table-bordered table-striped'><tbody>";
      text += formatDeviationTableRow("Starttid", deviation.StartTime);
      text += formatDeviationTableRow("Sluttid", deviation.EndTime);
      text += "</tbody></table>";
      text += "</div>";
      break;
  }
  return text;
}



function buildDeviationsHtml(deviations = []) {
  return deviations.map((deviation) => {
    const iconPath = resolveIconUrl(deviation.IconId, isActive(deviation), '?type=png16x16');
    const headingText = (deviation.MessageCode || deviation.RoadNumber || '') +
      (deviation.Header ? ` - ${deviation.Header}` : '');
    // The icon is set inline here, so applyPopupIcons() is no longer needed
    return `<h4 class="deviation-icon" style="background-image:url('${iconPath}')">${headingText}</h4>` +
      formatDeviationText(deviation);
  }).join('');
}

init();
