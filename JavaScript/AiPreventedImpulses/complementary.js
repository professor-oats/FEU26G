/* Here we go */
/* JexuBandicoot527 */
/* <![CDATA[ */
/*
var rev = "fwd";
function titlebar(val)
{
  var msg  = "Crash Bandicoot MIDI Files, your source for Crash Bandicoot midis";
  var res = " ";
  var speed = 100;
  var pos = val;

  msg = "   *** "+msg+" ***";
  var le = msg.length;
  if(rev == "fwd"){
    if(pos < le){
      pos = pos+1;
      scroll = msg.substr(0,pos);
      document.title = scroll;
      timer = window.setTimeout("titlebar("+pos+")",speed);
    }
    else{
      rev = "bwd";
      timer = window.setTimeout("titlebar("+pos+")",speed);
    }
  }
  else{
    if(pos > 0){
      pos = pos-1;
      var ale = le-pos;
      scrol = msg.substr(ale,le);
      document.title = scrol;
      timer = window.setTimeout("titlebar("+pos+")",speed);
    }
    else{
      rev = "fwd";
      timer = window.setTimeout("titlebar("+pos+")",speed);
    }
  }
}

titlebar(0);
/*]]>*/

/*
const animateTitle = (text, speed = 100) => {
  const msg = `   *** ${text} ***`; // leading spaces create the pauses
  const len = msg.length;
  const totalSteps = 2 * len + 2;
  let step = 1;

  const draw = () => {
    document.title = step <= len
      ? msg.slice(0, step)            // typing in
      : msg.slice(step - len - 1);    // scrolling out
    step = (step + 1) % totalSteps;
  };

  draw(); // show the first frame immediately, like the original
  return setInterval(draw, speed);
};

const titleTimer = animateTitle(
  "Crash Bandicoot MIDI Files, your source for Crash Bandicoot midis"
);

 */

/* Allow EMOJIS with better split */
/*
const animateTitle = (text, speed = 100) => {
  const msg = [...`   *** ${text} ***`]; // leading spaces create the pauses
  const len = msg.length;
  const totalSteps = 2 * len + 2;
  let step = 1;

  const draw = () => {
    document.title = step <= len
      ? msg.slice(0, step).join("")            // typing in
      : msg.slice(step - len - 1).join("");    // scrolling out
    step = (step + 1) % totalSteps;
  };

  draw(); // show the first frame immediately, like the original
  return setInterval(draw, speed);
};

const titleTimer = animateTitle(
  "🟠 Crash Bandicoot MIDI Files, your source for Crash Bandicoot midis 🎵"
);
*/

/*
const animateFavicon = (colors, speed = 500) => {
  const link = document.querySelector("link[rel~='icon']")
    ?? document.head.appendChild(Object.assign(document.createElement("link"), { rel: "icon" }));
  link.type = "image/svg+xml";
  let i = 0;

  const draw = () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="${colors[i]}"/></svg>`;
    link.href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    i = (i + 1) % colors.length;
  };

  draw();
  return setInterval(draw, speed);
};

animateFavicon(["orange", "red", "purple", "dodgerblue"]);

 */


const STREETS_API_URL = 'https://kodövningar.se/street-api/api.php'
const FAVORITE_LIST = [];
const FAVORITES_TO_PATCH = [];
const ERROR_MESSAGE = document.querySelector("#error-message");
ERROR_MESSAGE.style.color = "red";
ERROR_MESSAGE.style.fontSize = "2rem";
ERROR_MESSAGE.style.fontWeight = "bold";

/* STATES */
FAVORITE_LIST.isActive = false;

/* HELPERS */

/*
function getStreetById (streetId, streetsList) {
  for (const entry of streetsList) {
    if (!entry.hasOwnProperty("id")) {
      console.error("ERROR: Street Object has no id, for some reason");
      return null;
    }
    if (entry.id === streetId) {
      return entry;
    }
  }

  return null;
}

 */

/* Init user session */

import { getUser, endSession } from "./session.js";

const user = await getUser();

if (!user) {
  location.replace("signin.html");
  await new Promise(() => {}); // stop here while the browser redirects
}

const isAdmin = user.admin === true;

document.querySelector("#name").textContent = user.name;
document.querySelector("main").hidden = false;

document.querySelector("#signout").addEventListener("click", () => {
  endSession();
  location.replace("signin.html");
});

/* Frappe Charts */

import { Chart } from "./frappe-charts.esm.js";

const HALLOWEEN = ["#ebedf0", "#fdf436", "#ffc700", "#ff9100", "#CC2022"]; // former busiest #06001c
const STREETS_ADDED_KEY = "streetsAddedPerDate";
const storage = sessionStorage;

let heatmap = null;

// Returns for example { "2026-12-27": 3 }
function getStreetsAddedPerDate() {
  return JSON.parse(storage.getItem(STREETS_ADDED_KEY) ?? "{}");
}

function recordStreetAdded() {
  const today = new Date().toLocaleDateString("sv-SE"); // "2026-12-27"
  const counts = getStreetsAddedPerDate();
  counts[today] = (counts[today] ?? 0) + 1;
  storage.setItem(STREETS_ADDED_KEY, JSON.stringify(counts));
}

function renderHeatmap() {
  const end = new Date();
  const start = new Date(end.getFullYear(), end.getMonth() - 11, 1); // last 12 months

  const data = { dataPoints: getStreetsAddedPerDate(), start, end };

  if (heatmap) {
    heatmap.update(data);
    return;
  }

  heatmap = new Chart("#streets-heatmap", {
    type: "heatmap",
    title: "Tillagda gator per dag",
    data,
    colors: HALLOWEEN,
    countLabel: "gator",
    legendLabels: ["Färre", "Fler"],
    locale: "sv-SE",
    startSubDomain: "Monday",
    discreteDomains: 0,
    radius: 2
  });
}

function updateStreetByNameNumber (oldStreetObject, newStreetObject, streetsList) {

  const { street: oldStreet, number: oldNumber } = oldStreetObject;
  const { street, number } = newStreetObject;

  for (const entry of streetsList) {
    if (entry.street  === oldStreet && entry.number === oldNumber) {
      entry.street = street;
      entry.number = number;
      return;
    }
  }
}

function alreadyFavorite(streetObject) {
  for (const entry of FAVORITE_LIST) {
    if (entry.street === streetObject.street && entry.number === streetObject.number) {
      return true;
    }
  }
  return false;
}

const parseAddress = (textContent) => {
  const DEFAULT_STREET = "X";
  const DEFAULT_NUMBER = 999;
  const MAX_DIGITS = 3;

  const text = String(textContent ?? "").normalize("NFC");

  // Digits in the order they were typed, max three
  const digits = text.replace(/\D/g, "").slice(0, MAX_DIGITS);

  const street = text
    .replace(/[^\p{L}\p{M}\s'’-]/gu, "")         // keep only letters, spaces, ' ’ and -
    .replace(/\s+/g, " ")                        // tabs/newlines/double spaces to one space
    .replace(/^[ '’-]+|[ '’-]+$/g, "")           // tidy the ends
    .replace(/(\p{L})([\p{L}\p{M}]*)/gu, (_, first, rest) => first + rest.toLowerCase())
    .replace(/^\p{L}/u, (first) => first.toUpperCase());

  return {
    street: street || DEFAULT_STREET,
    number: digits ? Number(digits) : DEFAULT_NUMBER,
  };
};

const formatAddress = ({ street, number }) => `${street} ${number}`;

/* STYLES AND MISC */

const PEN_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" ' +
  'stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/>' +
  '<path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>';

const CHECK_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" ' +
  'stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';

const REMOVE_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" xml:space="preserve"  viewBox="0 0 512 512">
<path style="fill:#FF6643;" d="M256,0C114.84,0,0,114.842,0,256s114.84,256,256,256s256-114.842,256-256S397.16,0,256,0z   M256,49.548c48.011,0,92.246,16.473,127.351,44.065L93.613,383.351C66.022,348.246,49.548,304.011,49.548,256  C49.548,142.163,142.163,49.548,256,49.548z M256,462.452c-48.011,0-92.246-16.473-127.351-44.065l289.738-289.738  c27.592,35.105,44.065,79.34,44.065,127.351C462.452,369.837,369.837,462.452,256,462.452z"/>
<path style="fill:#FF4F19;" d="M256,0v49.548c48.011,0,92.246,16.473,127.351,44.065L256,220.964v70.071l162.387-162.387  c27.592,35.105,44.065,79.34,44.065,127.351c0,113.837-92.614,206.452-206.452,206.452V512c141.16,0,256-114.842,256-256  S397.16,0,256,0z"/>
</svg>`

const EMPTY_HEART_SVG =
  `<svg viewBox="0 0 1024 1024" class="icon" xmlns="http://www.w3.org/2000/svg" width="36" height="36" fill="none">
  <!-- Heart: adapted from SVG Repo, www.svgrepo.com -->
  <path d="M717.8 114.5c-83.5 0-158.4 65.4-211.2 122-52.7-56.6-127.7-122-211.2-122-159.5 0-273.9 129.3-273.9 288.9C21.5 562.9 429.3 913 506.6 913s485.1-350.1 485.1-509.7c0.1-159.5-114.4-288.8-273.9-288.8z" fill="#FAFCFB" stroke="#FAFCFB" stroke-width="26"/>
  <circle cx="353.9" cy="415.6" r="33.8" fill="#0F0F0F"/>
  <circle cx="659.3" cy="415.6" r="33.8" fill="#0F0F0F"/>
  <ellipse cx="288.1" cy="502.7" rx="32.1" ry="27.5" fill="#EFAFF9"/>
  <ellipse cx="735.4" cy="502.7" rx="32.1" ry="27.5" fill="#EFAFF9"/>
  <path d="M410 624C420 546 458 507 506.6 507S593.2 546 603.2 624C576 602 544 592 506.6 592S437.2 602 410 624z" fill="#5B5143" stroke="#5B5143" stroke-width="14" stroke-linejoin="round"/>
  <ellipse cx="506.6" cy="571" rx="44" ry="18" fill="#EA64F9"/>
</svg>`

const FULL_HEART_SVG =
  `<svg viewBox="0 0 1024 1024" width="36" height="36" class="icon" version="1.1" xmlns="http://www.w3.org/2000/svg" fill="#ffffff" stroke="#ffffff" color="rgb(255, 255, 255)">
<g id="SVGRepo_bgCarrier" stroke-width="0">
</g>
<g id="SVGRepo_tracerCarrier" stroke-linecap="round" stroke-linejoin="round"></g>
<g id="SVGRepo_iconCarrier">
<path d="M506.6 423.6m-29.8 0a29.8 29.8 0 1 0 59.6 0 29.8 29.8 0 1 0-59.6 0Z" fill="#0F0F0F"></path>
<path d="M717.8 114.5c-83.5 0-158.4 65.4-211.2 122-52.7-56.6-127.7-122-211.2-122-159.5 0-273.9 129.3-273.9 288.9C21.5 562.9 429.3 913 506.6 913s485.1-350.1 485.1-509.7c0.1-159.5-114.4-288.8-273.9-288.8z" fill="#ED89E0"></path>
<path d="M506.6 926c-22 0-61-20.1-116-59.6-51.5-37-109.9-86.4-164.6-139-65.4-63-217.5-220.6-217.5-324 0-81.4 28.6-157.1 80.6-213.1 53.2-57.2 126.4-88.8 206.3-88.8 40 0 81.8 14.1 124.2 41.9 28.1 18.4 56.6 42.8 86.9 74.2 30.3-31.5 58.9-55.8 86.9-74.2 42.5-27.8 84.3-41.9 124.2-41.9 79.9 0 153.2 31.5 206.3 88.8 52 56 80.6 131.7 80.6 213.1 0 103.4-152.1 261-217.5 324-54.6 52.6-113.1 102-164.6 139-54.8 39.5-93.8 59.6-115.8 59.6zM295.4 127.5c-72.6 0-139.1 28.6-187.3 80.4-47.5 51.2-73.7 120.6-73.7 195.4 0 64.8 78.3 178.9 209.6 305.3 53.8 51.8 111.2 100.3 161.7 136.6 56.1 40.4 88.9 54.8 100.9 54.8s44.7-14.4 100.9-54.8c50.5-36.3 108-84.9 161.7-136.6 131.2-126.4 209.6-240.5 209.6-305.3 0-74.9-26.2-144.2-73.7-195.4-48.2-51.9-114.7-80.4-187.3-80.4-61.8 0-127.8 38.5-201.7 117.9-2.5 2.6-5.9 4.1-9.5 4.1s-7.1-1.5-9.5-4.1C423.2 166 357.2 127.5 295.4 127.5z" fill="#ED89E0"></path>
<path d="M353.9 415.6m-33.8 0a33.8 33.8 0 1 0 67.6 0 33.8 33.8 0 1 0-67.6 0Z" fill="#0F0F0F"></path>
<path d="M659.3 415.6m-33.8 0a33.8 33.8 0 1 0 67.6 0 33.8 33.8 0 1 0-67.6 0Z" fill="#0F0F0F"></path>
<path d="M411.6 538.5c0 52.3 42.8 95 95 95 52.3 0 95-42.8 95-95v-31.7h-190v31.7z" fill="#5B5143"></path>
<path d="M506.6 646.5c-59.6 0-108-48.5-108-108v-31.7c0-7.2 5.8-13 13-13h190.1c7.2 0 13 5.8 13 13v31.7c0 59.5-48.5 108-108.1 108z m-82-126.7v18.7c0 45.2 36.8 82 82 82s82-36.8 82-82v-18.7h-164z" fill="#ED89E0"></path>
<path d="M450.4 578.9a54.7 27.5 0 1 0 109.4 0 54.7 27.5 0 1 0-109.4 0Z" fill="#EA64F9"></path>
<path d="M256 502.7a32.1 27.5 0 1 0 64.2 0 32.1 27.5 0 1 0-64.2 0Z" fill="#EFAFF9"></path>
<path d="M703.3 502.7a32.1 27.5 0 1 0 64.2 0 32.1 27.5 0 1 0-64.2 0Z" fill="#EFAFF9"></path>
</g>
</svg>`


/* STACKOVERFLOW - https://stackoverflow.com/questions/27983388/using-innerhtml-with-queryselectorall
[].forEach.call(errors, function(error) {
    error.innerHTML = '';
});
 */

/* Old logic changed all icons - Keep it only for potential future uses */
/*
function setStreetEditIcon(isEditing) {
  const streetEditButton = document.querySelectorAll(".edit-button");
  [].forEach.call(streetEditButton, function(entry) {
    entry.innerHTML = isEditing ? CHECK_SVG : PEN_SVG;
    entry.title = isEditing ? "Done editing text" : "Edit text";
    entry.setAttribute("aria-label", entry.title);
  });
}
 */

function setStreetEditIcon(button, isEditing) {
  button.innerHTML = isEditing ? CHECK_SVG : PEN_SVG;
  button.title = isEditing ? "Done editing text" : "Edit text";
  button.setAttribute("aria-label", button.title);
}

function setFavoriteIcon(isFavorite) {
  return isFavorite ? FULL_HEART_SVG : EMPTY_HEART_SVG;
}

const hearts = document.querySelector('.heart-animation');
const toggleHearts = document.querySelector('#toggle-hearts');
toggleHearts.addEventListener('click', () => {
  const isHidden = hearts.classList.toggle('is-hidden');
  toggleHearts.textContent = isHidden ? 'Toggla hjärtan' : 'Toggla hjärtan'; // XDD
});

let asciiInput = document.querySelector('#ascii-input');
let asciiArea = document.querySelector('#ascii-area');

/* PREFLIGHTS | PRESETS */

document.querySelector('#preset-select').addEventListener('change', (event) => {
  const pickedArt = event.target.value;
  const baseLocalArtUrl = "assets/ascii/";
  const formLocalArtUrl = `${baseLocalArtUrl}${pickedArt}.md`;

  fetchArtPreset(formLocalArtUrl);
});


async function fetchArtPreset (pickedArtUrl) {

    const fetchUrl = pickedArtUrl ? pickedArtUrl : "assets/ascii/vaporwave_bust.md";
    try {
      const response = await fetch(fetchUrl)
      if (!response.ok) {
        throw new Error(`Internal file fetch error: ${response.statusText}`);
      }
      const result = await response.text();
      const lines = result.split(/\r\n|\n/);
      asciiArea.textContent = lines.join('\n');
    }
    catch(error) {
     console.log(error);
    }
}

asciiInput.addEventListener('change', (event) => {
  let files = asciiInput.files;

  if (files.length == 0) {
    return;
  }
  const file = files[0];

  let reader = new FileReader();

  reader.onload = (e) => {
    const file = e.target.result;

    // This is a regular expression to identify carriage
    // Returns and line breaks
    const lines = file.split(/\r\n|\n/);
    asciiArea.textContent = lines.join('\n');

  };

  reader.onerror = (e) => alert(e.target.error.name);

  reader.readAsText(file);
});

/*

https://albertwalicki.com/learn/solutions/how-to-get-the-selected-radio-button-value

Listen to the whole group with one listener

The change event bubbles, so a single listener on the form or the fieldset covers every radio:

form.addEventListener('change', (event) => {
  if (event.target.name === 'size') {
    updatePrice(event.target.value);
  }
});

It fires only on the radio that became checked, not on the one that got unchecked, so event.target.value is always the new choice.

 */


document.querySelector("#color-field").addEventListener("change", (event) => {
  if (event.target.name === 'color') {
    asciiArea.style.color = event.target.value;
  }
});

/* POPUP start here */

const loadingpopup = document.querySelector('#popup1');
const load1 = document.querySelector('#loading-1');
const audio = new Audio('assets/1-01-NSanityBeach.mp3');

function stopAudio() {
  audio.pause();
  audio.currentTime = 0;
}

loadingpopup.addEventListener("toggle", (event) => {
  if (event.newState === "open") {
    loadingpopup.style.display = "block";
    audio.play().catch((err) => console.warn('Playback failed:', err));;
    loadingpopup.focus();
  }
  else
  {
    stopAudio();
    loadingpopup.style.display = "none";
  }
});

loadingpopup.addEventListener("click", (event) => {
  loadingpopup.hidePopover();
  loadingpopup.style.display = "none";
})


const VIDEO_ID = "gWVmPtr9O0g";
const videoPopup = document.querySelector("#popup2");
const player = document.querySelector("#player");

videoPopup.addEventListener("toggle", (event) => {
  if (event.newState === "open") {
    player.src = `https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1&rel=0`;
    player.requestFullscreen?.().catch((err) => console.warn("Fullscreen failed:", err));
    videoPopup.style.display = "block";
  }
  else {
    player.removeAttribute("src");
    videoPopup.style.display = "none";
    if (document.fullscreenElement) {
      document.exitFullscreen().catch((err) => console.warn("Exit fullscreen failed:", err));
    }
  }
});

videoPopup.addEventListener("click", () => {
  videoPopup.hidePopover();
  videoPopup.style.display = "none";
  if (document.fullscreenElement) {
    document.exitFullscreen().catch((err) => console.warn("Exit fullscreen failed:", err));
  }
});

/* Hade en idé att locka keyboard och mouse för en framtida popup och stänga när videon är färdig
*  men this will do for now
*  */

/* UTILITIES */

let activeEdit = null;

function startStreetEdit(button, editTarget) {
  endStreetEdit(); // close any other open edit first

  /* keep name for match in favorite list */
  const oldEntry = editTarget.textContent.split(" ");
  const oldObject = {};
  oldEntry.forEach(entry => {
    if( typeof (0 / entry) === "number" && !isNaN(0 / entry) ) {
      oldObject.number = Number(entry);
    }
    else {
      oldObject.street = entry;
    }
  });

  const controller = new AbortController();
  activeEdit = { button, editTarget, controller, oldObject };
  setStreetEditIcon(button, true);

  editTarget.contentEditable = "true";
  editTarget.spellcheck = false;
  editTarget.style.userSelect = "text";
  editTarget.style.cursor = "text";
  editTarget.style.outline = "none";
  editTarget.style.caretColor = "#f5f5f5";

  /* Focus on target and assert caret for end of the range */
  editTarget.focus();
  const range = document.createRange();
  range.selectNodeContents(editTarget);
  range.collapse(false);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);


  editTarget.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      if (event.ctrlKey || event.metaKey) endStreetEdit();
    }
  }, { signal: controller.signal });
}

/* endStreetEdit also updates the all streets with PUT
*  Option would be to let user have an extra button to request all changes
*  but decided on the UX of letting any change be registered and updated
*
*  Easy because the editTarget already holds the value in textContent
*
*  Good improvement would be to set a counter/timer on this to stop request bulking
*  */

function endStreetEdit() {
  if (!activeEdit) return;

  const { button, editTarget, controller, oldObject } = activeEdit;
  setStreetEditIcon(button, false);
  editTarget.removeAttribute("contenteditable");
  controller.abort();
  activeEdit = null;
  const correctedAddress = parseAddress(editTarget.textContent);
  correctedAddress.id = editTarget.id;
  editTarget.textContent = formatAddress(correctedAddress);
  updateStreet(correctedAddress);
  updateStreetByNameNumber(oldObject, correctedAddress, FAVORITE_LIST);

}

/*
function isChild (obj,parentObj){
  while (obj != undefined && obj != null && obj.tagName.toLowerCase() != 'body'){
    if (obj == parentObj){
      return true;
    }
    obj = obj.parentNode;
  }
  return false;
}

 */

/* CREATE */

/* Unless the functionality would be to automatically add to favorites as well
*  The addStreet() function would be better to take the list to operate on,
*  even better would to make a list class and turn it into a method.
*
*  Next project?
*
*  One thing to think of it is if there are multiple of same entity types to handle,
*  JavaScript classes can be useful
*  */

const addGateForm = document.querySelector('#add-gate-form')

async function addStreet() {
  const gateName = addGateForm.elements.street.value;
  const gateNumber = addGateForm.elements.streetnumber.value === "" ? 999 : Number(addGateForm.elements.streetnumber.value);

  const streetObject = {
    street: gateName,
    number: gateNumber
  };

  if(!alreadyFavorite(streetObject)) {
    try {
      const response = await fetch(STREETS_API_URL, {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer ASK_NICELY',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(streetObject)
      });
      if (!response.ok) {
        throw new Error(response.status + ': ' + response.statusText);
      }
      const result = await response.json();

      /* Add to charts */
      recordStreetAdded();
      renderHeatmap();

      /* Push to favorites with a time stamp of creation */
      const date = new Date();
      const timeStamp = date.getTime();

      streetObject.timestamp = timeStamp;
      streetObject.isFavorite = true;
      FAVORITE_LIST.push(streetObject);

      /* Re render */
      await getAllStreets();
      ERROR_MESSAGE.hidden = true;
    }
    catch (error) {
      console.error(error);
      ERROR_MESSAGE.hidden = false;
      ERROR_MESSAGE.textContent = "Kunde inte lägga till din favorit. Kontakta admin."
    }
    finally {
      addGateForm.reset();
    }
  }
  else {
    ERROR_MESSAGE.hidden = false;
    ERROR_MESSAGE.textContent = "Din favoritgata är redan inlagd, testa annat namn eller nummer";
  }
}

addGateForm.addEventListener('submit', async event => {
  event.preventDefault();
  await addStreet();
});

/* READ */
async function getAllStreets() {

  try {
    const response = await fetch(STREETS_API_URL, {
      method: 'GET',
      headers: {
        'Authorization': 'Bearer ASK_NICELY',
        'Content-Type': 'application/json',
      }
    });
    if (!response.ok) {
      throw new Error(response.status + ': ' + response.statusText);
    }
    const result = await response.json();

    renderStreets(result, FAVORITE_LIST.isActive);
  }
  catch (error) {
    console.error(error);
    ERROR_MESSAGE.hidden = false;
    ERROR_MESSAGE.textContent = "NÅGOT FEL. KONTAKTA ADMIN."
  }
}

/* UPDATE */
async function updateStreet(streetObject) {

  if (!isAdmin) return false;

  const { street, number, id } = streetObject;

  const streetBody = {
    street: street,
    number: number,
  }

  try {
    const response = await fetch(`${STREETS_API_URL}?id=${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: {
        'Authorization': 'Bearer ASK_NICELY',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(streetBody)
    });
    if (!response.ok) {
      throw new Error(response.status + ': ' + response.statusText);
    }
    const result = await response.json();

    ERROR_MESSAGE.hidden = true;
  }
  catch (error) {
    console.error(error);
    ERROR_MESSAGE.textContent = "Kunde inte ändra gatan, försök igen";
    ERROR_MESSAGE.hidden = false;
    return false;
  }
}

/* DELETE */
async function removeStreet(street, streetList) {

  if(streetList !== FAVORITE_LIST) {
    if (!isAdmin) {
      return false;
    }
    try {
      const response = await fetch(`${STREETS_API_URL}?id=${encodeURIComponent(street.id)}`, {
        method: 'DELETE',
        headers: {
          'Authorization': 'Bearer ASK_NICELY',
          'Content-Type': 'application/json',
        }
      });
      if (!response.ok) {
        throw new Error(response.status + ': ' + response.statusText);
      }
      const result = await response.json();

      ERROR_MESSAGE.hidden = true;
    }
    catch (error) {
      console.error(error);
      ERROR_MESSAGE.textContent = "Kunde inte ta bort gatan, försök igen";
      ERROR_MESSAGE.hidden = false;
      return false;
    }
  }

  /* Why use street and number instead of id is because the id can be changed when
  *  more users use the API, but street && number stays unique */

  const index = streetList.findIndex(entry =>
    entry.street === street.street && entry.number === street.number);
  if (index !== -1) {
    streetList.splice(index, 1);
  }

  return true;
}

/* renderStreets render both from API and the user's FAVORITE_LIST, takes flag renderFavorite
*  It refreshes all streets from API upon each user action affecting and also shows favorites
* */

let lastAllLength = 0;

let renderController = new AbortController();

function renderStreets(streetsList, renderFavorite) {

  const parent = document.querySelector("#all-gates-section");
  let streetsData = null;
  let holder = parent.firstElementChild;
  const allLength = streetsList?.data?.length ?? lastAllLength;
  lastAllLength = allLength;

  // Would be a wonderful GOTO if there was a such
  // Made logic work without, but next time I'll build a GOTO

  switch (renderFavorite) {
    case false:
      streetsData = streetsList.data;
      break;
    case true:
      streetsData = FAVORITE_LIST;
  }

  /* Start clean */
  /* The listeners should be garbage collected */
  /* Can try the abortcontroller to ensure them ending when not needed */
  /* Sending abort signal to the configured listeners should remove them
  *  Which gives more manual control to the infrastructure */
  /* I trust the process since hunting eventListeners will be out of scoped time frame for now */

  endStreetEdit();
  renderController.abort();
  renderController = new AbortController();
  const { signal } = renderController;
  holder.remove();

  const div = document.createElement('div');
  const h2 = document.createElement("h2");
  const pre1 = document.createElement("pre");
  const pre2 = document.createElement("pre");

  parent.appendChild(div);

  /* Re assign to new firstElementChild since cleaned */
  holder = parent.firstElementChild;

  h2.textContent = "Lista på alla gator som går att välja mellan";
  pre1.textContent = "| ALLA GATOR ";
  pre2.textContent = "| MINA FAVORITER |";

  pre1.addEventListener("click", () => {
    FAVORITE_LIST.isActive = false;
    getAllStreets();
  }, { signal });

  pre2.addEventListener("click", () => {
    FAVORITE_LIST.isActive = true;
    renderStreets(FAVORITE_LIST, FAVORITE_LIST.isActive);
  }, { signal });

  holder.appendChild(h2);
  holder.appendChild(pre1);
  holder.appendChild(pre2);

  /* We set both the attributes and eventListeners while on the stack since
  *  found mismatch on the loaded DOM if done afterwards */

  streetsData.forEach((street, index) => {
    const p = document.createElement("p");
    const br = document.createElement("br");
    const streetEditButton = document.createElement("button");
    const removeStreetButton = document.createElement("button");
    const favoriteStreetButton = document.createElement("button");

    // attributes

    // we will do a simpler linking the button against the street to remove than
    // what we did for streetEditButton

    // Another solution would be to use a MAP

    // It's kind of cool that the listeners added keep the reference to the
    // streetsData that were set on their creation.

    // The old logic kept track between street.id and button id with setAttribute
    // and then took the event.target.id (or unique button.id) to be able to match
    // against remove logic. Learning that the old reference of creation sticks to
    // the eventListener this tracking is redundant and street.id is used instead

    favoriteStreetButton.className = "favorite-button"
    favoriteStreetButton.setAttribute("id", `${street.id}-favorite-street`);
    favoriteStreetButton.addEventListener("click",  async event => {
      event.preventDefault();
      event.stopPropagation();

      if (!alreadyFavorite(street)) {
        FAVORITE_LIST.push(street);
        favoriteStreetButton.innerHTML = setFavoriteIcon(true);
        if (allLength > 0) {
          if (FAVORITE_LIST.length === allLength) {
            toggleHearts.hidden = false;
            hearts.classList.remove('is-hidden');
          }
        }
      }
      else {
        await removeStreet(street, FAVORITE_LIST);
        favoriteStreetButton.innerHTML = setFavoriteIcon(false);
        if (allLength > 0) {
          if (FAVORITE_LIST.length !== allLength) {
            toggleHearts.hidden = true;
            hearts.classList.add('is-hidden');
          }
        }
      }

    }, { signal });

    removeStreetButton.className = "remove-button";
    removeStreetButton.innerHTML = REMOVE_SVG;
    removeStreetButton.setAttribute("id", `${street.id}-remove-street`);
    removeStreetButton.setAttribute("type", "button");

    removeStreetButton.addEventListener("click", async event => {
      event.preventDefault();
      event.stopPropagation();

      if (await removeStreet(street, streetsData)) {
        removeStreet(street, FAVORITE_LIST);
        renderStreets(streetsList, FAVORITE_LIST.isActive);
        if (allLength > 0) {
          if (FAVORITE_LIST.length === allLength) {
            toggleHearts.hidden = false;
            hearts.classList.remove('is-hidden');
          }
        }
      }

    }, { signal });

    streetEditButton.className = "edit-button";
    setStreetEditIcon(streetEditButton, false);
    streetEditButton.hidden = false;
    streetEditButton.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      /* Wanted to try the previousElementSibling, for this approach it works well so long
      *  the svg css has pointer-events: none, however this is non-rigorous or unsturdy
      *  if these elements would not be grouped together in DOM */

      /* OLD that used event.target */
      /*
      const editTarget = event.target.previousElementSibling;

      if (isEditing) {
        endStreetEdit(editTarget);
      }
      else {
        startStreetEdit(editTarget);
      }
       */

      if (activeEdit?.button === streetEditButton) {
        endStreetEdit();
      }
      else {
        startStreetEdit(streetEditButton, streetEditButton.previousElementSibling);
      }
    }, { signal });
    p.setAttribute("id", street.id);
    p.textContent = `${street.street} ${street.number}`;
    p.style = "display: inline;";

    // append - This can be future handled to append every of an array
    // For this slim amount this is ok

    holder.appendChild(br);
    // holder.appendChild(p).insertAdjacentElement("afterend", streetEditButton);
    holder.appendChild(p);
    if (isAdmin) {
      holder.appendChild(streetEditButton);
    }
    if (isAdmin || renderFavorite) {
      holder.appendChild(removeStreetButton);
    }
    if(!renderFavorite) {
      if (alreadyFavorite(street)) {
        favoriteStreetButton.innerHTML = FULL_HEART_SVG;
      }
      else {
        favoriteStreetButton.innerHTML = EMPTY_HEART_SVG;
      }
      holder.appendChild(favoriteStreetButton);
    }
  });

  if (FAVORITE_LIST.length === allLength) {
    toggleHearts.hidden = false;
    hearts.classList.remove('is-hidden');
  }

  if (allLength === 0 || FAVORITE_LIST.length !== allLength) {
    toggleHearts.hidden = true;
    hearts.classList.add('is-hidden');
  }
}

// RUN

getAllStreets();
fetchArtPreset();
renderHeatmap();
