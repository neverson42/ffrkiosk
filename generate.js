
"use strict";

// ============================================================
// FISHY'S FRIENDS RESCUE — KIOSK GENERATOR
// ============================================================

const fs = require("fs");
const path = require("path");
const axios = require("axios");
const https = require("https");

const CONFIG = {
    shelterId: "672d68c821fd26b8a1017fa3",
    outputDir: path.resolve(__dirname, "../kiosk"),

    logoUrl:
        "https://lirp.cdn-website.com/5e4917b7/dms3rep/multi/opt/Daniel+Dog+Trainer+-+5+%283%29-1920w.PNG",

    websiteUrl: "https://www.fishysfriendsrescue.com",
    adoptionBaseUrl: "https://adopt.animalsfirst.com/animal",

    promoEvery: 5,
    requestTimeout: 30000,

    colors: {
        sky: "#7fdcff",
        black: "#030607",
        brown: "#946f54",
        white: "#ffffff",
        slate: "#2c3a3c",
        sand: "#d4c5a4",
        female: "#ff8da1"
    }
};

const OUTPUT = CONFIG.outputDir;
const DOGS_DIR = path.join(OUTPUT, "dogs");
const ASSETS_DIR = path.join(OUTPUT, "assets");

// ============================================================
// UTILITIES
// ============================================================

function log(message) {
    console.log(`[FFR] ${message}`);
}

async function checkInternet() {
    log("Checking internet connection...");

    return new Promise((resolve, reject) => {
        const req = https.get(
            "https://adopt.animalsfirst.com",
            response => {
                response.resume();
                log("Internet connection available.");
                resolve();
            }
        );

        req.setTimeout(10000, () => {
            req.destroy(new Error("Connection timed out."));
        });

        req.on("error", error => {
            reject(
                new Error(
                    `No connection to AnimalsFirst: ${error.message}`
                )
            );
        });
    });
}

function resetOutput() {
    fs.rmSync(OUTPUT, {
        recursive: true,
        force: true,
        maxRetries: 5,
        retryDelay: 250
    });

    fs.mkdirSync(DOGS_DIR, { recursive: true });
    fs.mkdirSync(ASSETS_DIR, { recursive: true });
}

async function download(url, destination) {
    const response = await axios.get(url, {
        responseType: "arraybuffer",
        timeout: CONFIG.requestTimeout,
        maxRedirects: 5
    });

    fs.mkdirSync(path.dirname(destination), {
        recursive: true
    });

    fs.writeFileSync(destination, response.data);
}

function safeJson(value) {
    return JSON.stringify(value)
        .replace(/</g, "\\u003c")
        .replace(/>/g, "\\u003e")
        .replace(/&/g, "\\u0026");
}

function escapeHtml(value = "") {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function genderClass(gender) {
    const value = String(gender || "").toLowerCase();

    if (value.includes("female")) return "female";
    if (value.includes("male")) return "male";

    return "unknown";
}

// ============================================================
// ANIMAL DATA
// ============================================================

function normalizeDog(listAnimal, detail) {
    const record = detail?.animal || detail || {};

    const id = String(
        record._id?.$oid ||
        record._id ||
        listAnimal._id?.$oid ||
        listAnimal._id ||
        ""
    );

    const photos =
        Array.isArray(record.photos) && record.photos.length
            ? record.photos
            : (
                Array.isArray(record.images)
                    ? record.images
                        .map(image => image.photo)
                        .filter(Boolean)
                    : []
            );

    return {
        id,

        name:
            record.animal_name ||
            listAnimal.animal_name ||
            "Available Dog",

        status:
            detail?.animal_status ||
            record.animal_status ||
            listAnimal.animal_status ||
            "",

        gender:
            record.gender ||
            listAnimal.gender ||
            "",

        age:
            record.age ||
            listAnimal.age ||
            "",

        breed:
            record.breed ||
            listAnimal.breed ||
            "",

        needs:
            record.fields?.needs ||
            record.needs ||
            listAnimal.needs ||
            "",

        description: record.description || "",

        weights: Array.isArray(record.weights)
            ? record.weights
            : (record.weight ? [record.weight] : []),

        adoptionUrl:
            `${CONFIG.adoptionBaseUrl}/${CONFIG.shelterId}/${id}`,

        photos
    };
}

async function buildDog(dog, onPhotoProgress = null) {
    const folder = path.join(DOGS_DIR, dog.id);
    const imageFolder = path.join(folder, "images");

    fs.mkdirSync(imageFolder, { recursive: true });

    const localPhotos = [];

    const totalPhotos = dog.photos.length;
    let completedPhotos = 0;

    for (let index = 0; index < totalPhotos; index++) {
        const photo = dog.photos[index];

        const url =
            typeof photo === "string"
                ? photo
                : photo?.photo;

        if (!url) {
            completedPhotos++;

            if (onPhotoProgress) {
                onPhotoProgress(completedPhotos, totalPhotos);
            }

            continue;
        }

        const filename = `${localPhotos.length + 1}.jpg`;

        try {
            await download(
                url,
                path.join(imageFolder, filename)
            );

            localPhotos.push(
                `dogs/${dog.id}/images/${filename}`
            );
        } catch (error) {
            log(
                `\nPhoto download failed for ${dog.name} ` +
                `(${index + 1}): ${error.message}`
            );
        }

        completedPhotos++;

        if (onPhotoProgress) {
            onPhotoProgress(completedPhotos, totalPhotos);
        }
    }

    const payload = {
        ...dog,
        genderClass: genderClass(dog.gender),
        photos: localPhotos,
        primaryPhoto: localPhotos[0] || ""
    };

    fs.writeFileSync(
        path.join(folder, "dog.json"),
        JSON.stringify(payload, null, 2)
    );

    return payload;
}

function writeData(dogs) {
    fs.writeFileSync(
        path.join(OUTPUT, "dogs.json"),
        JSON.stringify(dogs, null, 2)
    );
}

// ============================================================
// HTML
// ============================================================

function buildHtml(dogs) {
    const data = safeJson(dogs);

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport"
content="width=device-width, initial-scale=1.0,
maximum-scale=1.0, user-scalable=no">

<title>Fishy's Friends Rescue</title>

<link rel="stylesheet" href="style.css">
</head>

<body>

<div id="app">

    <header id="header">
        <img id="logo" src="assets/logo.png" alt="Fishy's Friends Rescue">
        <h1 id="header-title">ADOPTABLE DOGS</h1>
        <div id="homeqr"></div>
    </header>

    <main id="main">

        <section id="carousel-view">
            <div id="carousel-track"></div>
        </section>

        <button id="grid-toggle" aria-label="Show all dogs">
            <span></span>
            <span></span>
            <span></span>
        </button>

    </main>

    <!-- Drawer backdrop: tapping outside the drawer closes it. -->
    <div id="grid-backdrop" aria-hidden="true"></div>

    <section id="grid-panel" aria-hidden="true">

        <div id="grid-handle"></div>

        <div id="grid-header">
            <h2>Meet Our Dogs</h2>
            <p>Find your new best friend</p>
        </div>

        <div id="grid-items"></div>

    </section>

    <section id="dog-overlay" aria-hidden="true">

        <button
            class="close-button"
            id="close-dog"
            aria-label="Close"
        >×</button>

        <div id="dog-detail-content"></div>

    </section>

    <section id="photo-overlay" aria-hidden="true">

        <button
            class="close-button"
            id="close-photo"
            aria-label="Close"
        >×</button>

        <button id="photo-prev" class="photo-nav">‹</button>

        <img id="full-photo" alt="">

        <button id="photo-next" class="photo-nav">›</button>

    </section>

</div>

<script>
window.FFR_DOGS = ${data};
</script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script>
<script src="app.js"></script>

</body>
</html>`;
}

// ============================================================
// CSS
// ============================================================

function buildCss() {
    const c = CONFIG.colors;

    return `
:root {
    --sky: ${c.sky};
    --black: ${c.black};
    --brown: ${c.brown};
    --white: ${c.white};
    --slate: ${c.slate};
    --sand: ${c.sand};
    --female: ${c.female};
    --male: ${c.sky};

    --card-width: clamp(280px, 30vw, 420px);
}

* {
    box-sizing: border-box;
    -webkit-tap-highlight-color: transparent;
}

html,
body {
    width: 100%;
    height: 100%;
    margin: 0;
    overflow: hidden;
    background: var(--black);
    color: var(--white);
    font-family: Arial, Helvetica, sans-serif;
    touch-action: pan-y;
}

button {
    font: inherit;
    color: inherit;
    border: 0;
    cursor: pointer;
}

#app {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--black);
}

/* HEADER */

#header {
    position: absolute;
    z-index: 5;
    top: 0;
    left: 0;
    right: 0;
    height: 220px;
    display: grid;
    grid-template-columns: 160px 1fr 160px;
    align-items: center;
    gap: 20px;
    padding: 18px 160px;
    background: var(--black);
}

#logo {
    max-width: 200px;
    max-height: 200px;
    object-fit: contain;
}

#header-title {
    margin: 0;
    color: var(--sky);
    font-size: clamp(42px, 5vw, 72px);
    font-weight: bold;
    text-align: center;
    white-space: nowrap;
}

#homeqr {
    width: max-content;
    height: max-content;
    display: flex;
    align-items: center;
    justify-content: center;
    justify-self: end;
    background: #ffffff;
    padding: 10px;
    transform: translateX(-20px);
}

#homeqr canvas {
    display: block;
}

/* MAIN CAROUSEL */

#main {
    position: absolute;
    inset: 140px 0 0;
    overflow: hidden;
}

#carousel-view {
    position: absolute;
    inset: 0;
    overflow: hidden;
}

#carousel-track {
    display: flex;
    align-items: center;
    height: 100%;
    width: max-content;

    padding-left: calc(
        (100vw - var(--card-width)) / 2
    );

    padding-right: calc(
        (100vw - var(--card-width)) / 2
    );

    will-change: transform;
    touch-action: pan-y;
    user-select: none;
    cursor: grab;
}

#carousel-track.dragging {
    cursor: grabbing;
}

.carousel-item,
.promo-tile {
    position: relative;
    flex: 0 0 var(--card-width);
    height: min(84%, calc(var(--card-width) * 1.667));
    padding: 12px;
    overflow: hidden;
}

.dog-card {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    border: 5px solid var(--slate);
    border-radius: 16px;
    background: var(--slate);
}

.dog-card.female {
    border-color: var(--female);
}

.dog-card.male {
    border-color: var(--male);
}

.dog-card img {
    width: 100%;
    height: 100%;
    display: block;
    object-fit: cover;
    pointer-events: none;
}

.dog-card .dog-name {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    padding: 36px 16px 22px;
    background: linear-gradient(
        transparent,
        rgba(0,0,0,.9)
    );
    font-size: clamp(24px, 3vw, 40px);
    font-weight: bold;
    text-align: center;
    pointer-events: none;

    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    overflow-wrap: anywhere;
}

.promo-placeholder {
    width: 100%;
    height: 100%;
    border: 3px dashed var(--brown);
    border-radius: 16px;
    background: var(--slate);
}

/* GRID TOGGLE */

#grid-toggle {
    position: absolute;
    z-index: 10;
    left: 50%;
    bottom: 12px;
    transform: translateX(-50%);
    width: 72px;
    height: 42px;
    border-radius: 24px;
    background: rgba(3,6,7,.9);
    border: 2px solid var(--sky);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
}

#grid-toggle span {
    display: block;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--sky);
}

/* GRID BACKDROP */

#grid-backdrop {
    position: absolute;
    z-index: 19;
    inset: 0;
    display: none;
    background: rgba(0,0,0,.58);
}

#grid-backdrop.open {
    display: block;
}

/* GRID DRAWER */

#grid-panel {
    position: absolute;
    z-index: 20;
    left: 0;
    right: 0;
    bottom: 0;
    height: 88%;
    padding: 12px 24px 24px;
    background: var(--black);
    border-top: 3px solid var(--sky);
    border-radius: 20px 20px 0 0;
    transform: translateY(105%);
    transition: transform .32s ease;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    will-change: transform;
}

#grid-panel.open {
    transform: translateY(0);
}

/* These are the drawer's grab areas. */
#grid-handle,
#grid-header {
    touch-action: none;
    user-select: none;
    cursor: grab;
}

#grid-handle {
    width: 52px;
    height: 5px;
    border-radius: 5px;
    background: var(--sand);
    opacity: .7;
    margin: 0 auto 12px;
    flex: 0 0 auto;
}

#grid-header {
    flex: 0 0 auto;
    text-align: center;
    padding: 4px 0 16px;
}

#grid-header h2 {
    margin: 0;
    color: var(--sky);
    font-size: 26px;
}

#grid-header p {
    color: var(--sand);
    margin: 6px 0 0;
}

#grid-items {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    display: grid;
    grid-template-columns: repeat(
        auto-fill,
        minmax(220px, 1fr)
    );
    gap: 16px;
    align-content: start;
    padding-bottom: 18px;
    touch-action: pan-y;
}

.grid-dog {
    position: relative;
    aspect-ratio: 1 / 1;
    overflow: hidden;
    border: 4px solid var(--slate);
    border-radius: 10px;
    background: var(--slate);
    padding: 0;
}

.grid-dog.female {
    border-color: var(--female);
}

.grid-dog.male {
    border-color: var(--male);
}

.grid-dog img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    pointer-events: none;
}

.grid-dog .grid-name {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    padding: 24px 6px 8px;
    background: linear-gradient(
        transparent,
        rgba(0,0,0,.9)
    );
    font-size: 18px;
    font-weight: bold;
    text-align: center;
}

/* DOG PROFILE */

#dog-overlay {
    position: absolute;
    inset: 0;
    z-index: 30;
    display: none;
    overflow: hidden;
    background: var(--black);
}

#dog-overlay.open {
    display: block;
}

#dog-detail-content {
    position: absolute;
    inset: 0;
    overflow: hidden;
    padding: 76px 4vw 20px;
}

.detail-layout {
    width: 100%;
    max-width: 1700px;
    height: 100%;
    min-height: 0;
    margin: auto;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 32px;
    align-items: stretch;
}

.detail-photos {
    position: relative;
    min-width: 0;
    min-height: 0;
    display: flex;
    align-items: center;
    justify-content: center;
}

.detail-photo-frame {
    position: relative;
    width: 100%;
    aspect-ratio: 1 / 1;
    height: auto;
    min-height: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    border-radius: 16px;
    background: var(--slate);
}

.detail-hero {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
    cursor: pointer;
}

.detail-photo-nav {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    width: 58px;
    height: 76px;
    border-radius: 12px;
    background: rgba(3, 6, 7, .75);
    color: white;
    font-size: 48px;
    display: flex;
    align-items: center;
    justify-content: center;
}

.detail-photo-prev {
    left: 10px;
}

.detail-photo-next {
    right: 10px;
}

.detail-photo-empty {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--sand);
    background: var(--slate);
    border-radius: 16px;
    font-size: 20px;
}

.detail-info {
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    padding: 8px 4px;
}

.detail-heading {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 8px;
}

.detail-name {
    color: var(--sky);
    font-size: 60px;
    margin: 0;
    white-space: nowrap;
    max-width: 100%;
    min-width: 0;
}

.detail-section.detail-about h2 {
    font-size: 36px;
}

.status-tag {
    display: inline-block;
    flex: 0 0 auto;
    padding: 6px 14px;
    border: 2px solid var(--brown);
    border-radius: 999px;
    background: var(--sand);
    color: var(--black);
    font-size: clamp(12px, 1.1vw, 17px);
    font-weight: bold;
    text-transform: uppercase;
}

.detail-meta {
    color: var(--sand);
    font-size: clamp(16px, 1.6vw, 22px);
    line-height: 1.4;
    margin-bottom: 12px;
}

.detail-weight-row {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 12px;
}

.detail-weight-label {
    color: var(--sky);
    font-size: 20px;
    font-weight: bold;
}

.detail-weights {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
}

.weight-tag {
    color: var(--white);
    font-size: 21px;
    font-weight: normal;
}

.detail-copy {
    flex: 1 1 auto;
    min-height: 0;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    font-size: 50px;
}

.detail-section {
    margin: 10px 0 0;
}

.detail-about {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
}

.detail-section h2,
.detail-needs-section h2 {
    color: var(--sky);
    font-size: 1.05em;
    margin: 0 0 6px;
}

.detail-description {
    flex: 1 1 auto;
    min-height: 0;
    overflow: hidden;
    white-space: pre-wrap;
    line-height: 1.35;
}

.detail-needs-section {
    flex: 0 0 auto;
    max-height: 18%;
    overflow: hidden;
    margin-top: 10px;
    font-size: clamp(14px, 1.35vw, 20px);
}

.detail-needs {
    color: var(--sand);
    font-size: 1em;
    line-height: 1.35;
    white-space: pre-wrap;
    overflow: hidden;
}

.detail-qr-row {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    gap: 14px;
    margin-top: 12px;
}

.detail-qr {
    display: inline-flex;
    padding: 8px;
    background: white;
    border-radius: 8px;
}

.detail-qr canvas,
.detail-qr img {
    display: block;
}

.detail-qr-label {
    color: var(--sand);
    font-size: 16px;
    line-height: 1.4;
}

/* CLOSE BUTTONS AND PHOTO VIEWER */

.close-button {
    position: absolute;
    z-index: 50;
    top: 12px;
    right: 16px;
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: var(--slate);
    color: var(--white);
    font-size: 34px;
    line-height: 1;
}

#photo-overlay {
    position: absolute;
    inset: 0;
    z-index: 40;
    display: none;
    align-items: center;
    justify-content: center;
    background: var(--black);
}

#photo-overlay.open {
    display: flex;
}

#full-photo {
    display: block;
    width: 90vw;
    height: 90vh;
    max-width: 90vw;
    max-height: 90vh;
    object-fit: contain;
}

.photo-nav {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    width: 52px;
    height: 70px;
    border-radius: 12px;
    background: rgba(44,58,60,.85);
    font-size: 48px;
}

#photo-prev {
    left: 8px;
}

#photo-next {
    right: 8px;
}

/* SMALLER SCREENS */

@media (max-width: 800px) {
    :root {
        --card-width: 78vw;
    }
    
	.detail-needs-section {
        font-size: clamp(12px, 1.5vw, 16px);
        max-height: 20%;
    }
	
    #header {
        height: 76px;
        grid-template-columns: 70px 1fr 70px;
        gap: 8px;
        padding: 6px 12px;
    }

    #logo {
        max-width: 70px;
        max-height: 64px;
    }

    #header-title {
        font-size: clamp(20px, 5vw, 34px);
    }

    #homeqr {
        width: 64px;
        height: 64px;
        padding: 5px;
    }

    #main {
        top: 76px;
    }

    #grid-items {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    #dog-detail-content {
        padding: 68px 12px 12px;
    }

    .detail-layout {
        grid-template-columns: minmax(0, .9fr) minmax(0, 1.1fr);
        gap: 12px;
    }

    .detail-info {
        padding: 4px 0;
    }

    .detail-heading {
        gap: 6px;
        margin-bottom: 5px;
    }

    .detail-name {
        font-size: clamp(24px, 4vw, 40px);
    }

    .detail-meta {
        font-size: clamp(13px, 1.8vw, 18px);
        margin-bottom: 8px;
    }

    .detail-weight-row {
        gap: 6px;
        margin-bottom: 8px;
    }

    .detail-weight-label {
        font-size: 15px;
    }

    .weight-tag {
        font-size: 16px;
        padding: 5px 10px;
    }

    .detail-copy {
        font-size: clamp(12px, 1.5vw, 16px);
    }

    .detail-photo-nav {
        width: 38px;
        height: 54px;
        font-size: 34px;
    }
}
`;
}

// ============================================================
// APPLICATION JAVASCRIPT
// ============================================================

function buildAppJs() {
    return `
"use strict";

(() => {

    const dogs = window.FFR_DOGS || [];
	
    const track = document.getElementById("carousel-track");
    const gridPanel = document.getElementById("grid-panel");
    const gridBackdrop = document.getElementById("grid-backdrop");
    const gridItems = document.getElementById("grid-items");
    const gridHandle = document.getElementById("grid-handle");
    const gridHeader = document.getElementById("grid-header");

    const dogOverlay = document.getElementById("dog-overlay");
    const photoOverlay = document.getElementById("photo-overlay");
    const detailContent = document.getElementById("dog-detail-content");
    const fullPhoto = document.getElementById("full-photo");
    const homeQr = document.getElementById("homeqr");

    const gridToggle = document.getElementById("grid-toggle");
    const main = document.getElementById("main");

    const closeDogButton = document.getElementById("close-dog");
    const closePhotoButton = document.getElementById("close-photo");
    const photoPrev = document.getElementById("photo-prev");
    const photoNext = document.getElementById("photo-next");

    if (homeQr && typeof QRCode !== "undefined") {
        new QRCode(homeQr, {
            text: "https://www.fishysfriendsrescue.com",
            width: 120,
            height: 120,
            colorDark: "#030607",
            colorLight: "#ffffff",
            correctLevel: QRCode.CorrectLevel.M
        });
    }

    // --------------------------------------------------------
    // TIMING
    // --------------------------------------------------------

    const HOME_IDLE_DELAY = 30000;
    const AUTOSCROLL_INTERVAL = 5000;

    const PAGE_IDLE_TIMEOUT = 60000;
    const GRID_IDLE_TIMEOUT = 15000;

	const PROMO_EVERY = 5;
    // --------------------------------------------------------
    // STATE
    // --------------------------------------------------------

    let carouselItems = [];
    let activeIndex = 0;
    let carouselOffset = 0;

    let carouselDragging = false;
    let carouselMoved = false;
    let suppressClick = false;
    let activePointerId = null;

    let dragStartX = 0;
    let dragStartY = 0;
    let dragStartOffset = 0;

    let pointerSamples = [];
    let inertiaFrame = null;

    let gridOpen = false;
    let gridIdleTimer = null;

    let gridPanelDragging = false;
    let gridPanelPointerId = null;
    let gridPanelStartY = 0;
    let gridPanelCurrentY = 0;

    let mainStartX = 0;
    let mainStartY = 0;
    let mainTracking = false;

    let currentDog = null;
    let currentPhotoIndex = 0;

    let inactivityTimer = null;
    let autoScrollTimer = null;

    // --------------------------------------------------------
    // HELPERS
    // --------------------------------------------------------

    function escapeHtml(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    function escapeAttribute(value) {
        return escapeHtml(value);
    }

    function getItemWidth() {
        const item = track.firstElementChild;

        return item
            ? item.getBoundingClientRect().width
            : 1;
    }

    function getTargetOffset(index) {
        return -index * getItemWidth();
    }

    function setCarouselOffset(offset, animate = false) {
        carouselOffset = offset;

        track.style.transition = animate
            ? "transform .38s cubic-bezier(.22,.75,.25,1)"
            : "none";

        track.style.transform =
            "translate3d(" + offset + "px,0,0)";
    }

    // --------------------------------------------------------
    // CAROUSEL CONTENT
    // --------------------------------------------------------

    function makeCarouselItems() {
        const items = [];

        dogs.forEach(dog => {
            items.push({
                type: "dog",
                dog
            });

            // Promotional tiles intentionally disabled for now.
            // When graphics are ready, they can be restored here.
			/*
			if ((index + 1) % PROMO_EVERY === 0) {
                items.push({
                    type: "promo"
                });
            }
			*/
        });

        return items;
    }

    function renderCarousel() {
        carouselItems = makeCarouselItems();

        if (!carouselItems.length) {
            track.innerHTML = "";
            return;
        }

        const copies = Array.from(
            { length: 5 },
            () => carouselItems
        ).flat();

        track.innerHTML = copies.map(item => {

            if (item.type === "promo") {
                return (
                    '<div class="promo-tile">' +
                        '<div class="promo-placeholder"></div>' +
                    '</div>'
                );
            }

            const dog = item.dog;
            const photo = dog.primaryPhoto || "";

            return (
                '<div class="carousel-item">' +
                    '<div class="dog-card ' +
                        escapeAttribute(dog.genderClass) +
                        '" data-dog-id="' +
                        escapeAttribute(dog.id) +
                    '">' +

                        (photo
                            ? '<img src="' +
                                escapeAttribute(photo) +
                                '" alt="">'
                            : '') +

                        '<div class="dog-name">' +
                            escapeHtml(dog.name) +
                        '</div>' +

                    '</div>' +
                '</div>'
            );

        }).join("");

        activeIndex = carouselItems.length * 2;

        setCarouselOffset(
            getTargetOffset(activeIndex)
        );
    }

    // --------------------------------------------------------
    // INFINITE LOOP NORMALIZATION
    // --------------------------------------------------------

    function normalizeCarouselPosition() {
        const count = carouselItems.length;

        if (!count) return;

        let changed = false;

        while (activeIndex < count) {
            activeIndex += count;
            carouselOffset = getTargetOffset(activeIndex);
            changed = true;
        }

        while (activeIndex >= count * 4) {
            activeIndex -= count;
            carouselOffset = getTargetOffset(activeIndex);
            changed = true;
        }

        if (changed) {
            setCarouselOffset(carouselOffset, false);
        }
    }


    track.addEventListener("transitionend", event => {
        if (event.propertyName === "transform") {
            normalizeCarouselPosition();
        }
    });

    // --------------------------------------------------------
    // CAROUSEL MOVEMENT
    // --------------------------------------------------------

    function snapToNearest() {
        const width = getItemWidth();

        if (!width) return;

        activeIndex = Math.round(
            -carouselOffset / width
        );

        setCarouselOffset(
            getTargetOffset(activeIndex),
            true
        );
    }

    function moveCarousel(index) {
        activeIndex = index;

        setCarouselOffset(
            getTargetOffset(activeIndex),
            true
        );
    }

    function nextSlide() {
        if (!carouselItems.length) return;
        moveCarousel(activeIndex + 1);
    }

    function previousSlide() {
        if (!carouselItems.length) return;
        moveCarousel(activeIndex - 1);
    }

    // --------------------------------------------------------
    // AUTOMATIC CAROUSEL
    // --------------------------------------------------------

    function nextDogIndex() {
        const count = carouselItems.length;

        if (!count) return activeIndex;

        let candidate = activeIndex + 1;

        for (let i = 0; i < count; i++) {
            const itemIndex =
                ((candidate % count) + count) % count;

            if (carouselItems[itemIndex].type === "dog") {
                return candidate;
            }

            candidate++;
        }

        return activeIndex;
    }

    function autoAdvanceCarousel() {
        if (
            !carouselItems.length ||
            gridOpen ||
            dogOverlay.classList.contains("open") ||
            photoOverlay.classList.contains("open") ||
            carouselDragging
        ) {
            return;
        }

        moveCarousel(nextDogIndex());
    }

    // --------------------------------------------------------
    // POINTER VELOCITY
    // --------------------------------------------------------

    function recordPointerSample(x, time) {
        pointerSamples.push({ x, time });

        // Keep a short history so velocity is averaged over
        // the recent swipe instead of relying on one tiny gap.
        while (
            pointerSamples.length > 2 &&
            time - pointerSamples[0].time > 140
        ) {
            pointerSamples.shift();
        }
    }

    function getPointerVelocity() {
        if (pointerSamples.length < 2) return 0;

        const first = pointerSamples[0];
        const last = pointerSamples[pointerSamples.length - 1];

        const elapsed = last.time - first.time;

        if (elapsed <= 0) return 0;

        return (last.x - first.x) / elapsed;
    }

    // --------------------------------------------------------
    // CAROUSEL DRAG
    // --------------------------------------------------------

    function startCarouselDrag(event) {
        if (
            event.pointerType === "mouse" &&
            event.button !== 0
        ) {
            return;
        }

        if (
            gridOpen ||
            dogOverlay.classList.contains("open") ||
            photoOverlay.classList.contains("open")
        ) {
            return;
        }

        if (inertiaFrame) {
            cancelAnimationFrame(inertiaFrame);
            inertiaFrame = null;
        }

        carouselDragging = true;
        carouselMoved = false;
        activePointerId = event.pointerId;

        dragStartX = event.clientX;
        dragStartY = event.clientY;
        dragStartOffset = carouselOffset;

        pointerSamples = [];

        recordPointerSample(
            event.clientX,
            performance.now()
        );

        track.classList.add("dragging");
        track.style.transition = "none";
    }

    function moveCarouselDrag(event) {
        if (
            !carouselDragging ||
            event.pointerId !== activePointerId
        ) {
            return;
        }

        const dx = event.clientX - dragStartX;
        const dy = event.clientY - dragStartY;

        if (
            Math.abs(dx) > 8 &&
            Math.abs(dx) > Math.abs(dy)
        ) {
            carouselMoved = true;
        }

        if (!carouselMoved) return;

        setCarouselOffset(
            dragStartOffset + dx
        );

        recordPointerSample(
            event.clientX,
            performance.now()
        );
    }

    function finishCarouselDrag(event) {
        if (!carouselDragging) return;

        if (
            event &&
            activePointerId !== null &&
            event.pointerId !== activePointerId
        ) {
            return;
        }

        carouselDragging = false;
        activePointerId = null;

        track.classList.remove("dragging");

        if (!carouselMoved) {
            snapToNearest();
            return;
        }

        suppressClick = true;

        let velocity = getPointerVelocity();

        velocity = Math.max(
            -2.5,
            Math.min(2.5, velocity)
        );

        startCarouselInertia(velocity);

        setTimeout(() => {
            suppressClick = false;
        }, 250);
    }

    track.addEventListener("pointerdown", startCarouselDrag);
    window.addEventListener("pointermove", moveCarouselDrag);
    window.addEventListener("pointerup", finishCarouselDrag);
    window.addEventListener("pointercancel", finishCarouselDrag);

    // --------------------------------------------------------
    // INERTIA
    // --------------------------------------------------------

    function startCarouselInertia(velocity) {
        let lastTime = performance.now();
        let elapsedTotal = 0;

        function frame(now) {
            const delta = Math.min(
                32,
                now - lastTime
            );

            lastTime = now;
            elapsedTotal += delta;

            carouselOffset += velocity * delta;

            // Slightly longer glide while still slowing naturally.
            velocity *= Math.exp(-delta / 420);

            setCarouselOffset(carouselOffset);

            if (
                Math.abs(velocity) > 0.025 &&
                elapsedTotal < 1900
            ) {
                inertiaFrame =
                    requestAnimationFrame(frame);
            } else {
                inertiaFrame = null;
                snapToNearest();
            }
        }

        if (Math.abs(velocity) < 0.08) {
            snapToNearest();
            return;
        }

        inertiaFrame =
            requestAnimationFrame(frame);
    }

    // --------------------------------------------------------
    // CAROUSEL CLICK
    // --------------------------------------------------------

    track.addEventListener("click", event => {
        if (suppressClick) return;

        const card = event.target.closest(
            "[data-dog-id]"
        );

        if (!card) return;

        openDog(card.dataset.dogId);
    });

    // --------------------------------------------------------
    // QUICK GRID
    // --------------------------------------------------------

    function renderGrid() {
        gridItems.innerHTML = dogs.map(dog => {

            return (
                '<button class="grid-dog ' +
                    escapeAttribute(dog.genderClass) +
                    '" data-dog-id="' +
                    escapeAttribute(dog.id) +
                '">' +

                    (dog.primaryPhoto
                        ? '<img src="' +
                            escapeAttribute(dog.primaryPhoto) +
                            '" alt="">'
                        : '') +

                    '<span class="grid-name">' +
                        escapeHtml(dog.name) +
                    '</span>' +

                '</button>'
            );

        }).join("");
    }

    function resetGridIdleTimer() {
        clearTimeout(gridIdleTimer);

        if (!gridOpen) return;

        gridIdleTimer = setTimeout(() => {
            closeGrid();
        }, GRID_IDLE_TIMEOUT);
    }

    function openGrid() {
        if (gridOpen) return;

        gridOpen = true;

        gridPanel.classList.add("open");
        gridBackdrop.classList.add("open");

        gridPanel.setAttribute("aria-hidden", "false");
        gridBackdrop.setAttribute("aria-hidden", "false");

        resetGridIdleTimer();
    }

    function closeGrid() {
        if (!gridOpen) return;

        gridOpen = false;

        clearTimeout(gridIdleTimer);
        gridIdleTimer = null;

        // Clear any temporary drag styling.
        gridPanel.style.transition = "";
        gridPanel.style.transform = "";

        gridPanel.classList.remove("open");
        gridBackdrop.classList.remove("open");

        gridPanel.setAttribute("aria-hidden", "true");
        gridBackdrop.setAttribute("aria-hidden", "true");

        gridPanelDragging = false;
        gridPanelPointerId = null;
    }

    gridToggle.addEventListener("click", openGrid);

    // Tapping the dimmed area outside the drawer closes it.
    gridBackdrop.addEventListener("click", closeGrid);

    gridItems.addEventListener("click", event => {
        const card = event.target.closest(
            "[data-dog-id]"
        );

        if (!card) return;

        openDog(card.dataset.dogId);
    });

    // Activity inside the drawer resets its 15-second timer.
    [
        "pointerdown",
        "pointerup",
        "click",
        "wheel",
        "scroll"
    ].forEach(type => {
        gridPanel.addEventListener(type, resetGridIdleTimer, {
            passive: true
        });
    });

    // --------------------------------------------------------
    // DRAWER DRAG TO CLOSE
    // --------------------------------------------------------

    function startGridPanelDrag(event) {
        if (!gridOpen) return;

        if (
            event.pointerType === "mouse" &&
            event.button !== 0
        ) {
            return;
        }

        if (
            !event.target.closest("#grid-handle, #grid-header")
        ) {
            return;
        }

        gridPanelDragging = true;
        gridPanelPointerId = event.pointerId;

        gridPanelStartY = event.clientY;
        gridPanelCurrentY = 0;

        gridPanel.style.transition = "none";

        // Capture the pointer so releasing outside the drawer
        // still completes the drag.
        event.currentTarget.setPointerCapture(event.pointerId);

        resetGridIdleTimer();
    }

    function moveGridPanelDrag(event) {
        if (
            !gridPanelDragging ||
            event.pointerId !== gridPanelPointerId
        ) {
            return;
        }

        const dy = Math.max(
            0,
            event.clientY - gridPanelStartY
        );

        gridPanelCurrentY = dy;

        gridPanel.style.transform =
            "translateY(" + dy + "px)";
    }

    function finishGridPanelDrag(event) {
        if (
            !gridPanelDragging ||
            (
                event &&
                event.pointerId !== gridPanelPointerId
            )
        ) {
            return;
        }

        const dy = gridPanelCurrentY;

        gridPanelDragging = false;
        gridPanelPointerId = null;

        if (dy > 100) {
            closeGrid();
            return;
        }

        // Not enough movement to close: return drawer to its
        // fully open position.
        gridPanel.style.transition = "transform .22s ease";
        gridPanel.style.transform = "translateY(0)";

        const clearDragStyles = event => {
            if (event.propertyName !== "transform") return;

            gridPanel.style.transition = "";
            gridPanel.style.transform = "";

            gridPanel.removeEventListener(
                "transitionend",
                clearDragStyles
            );
        };

        gridPanel.addEventListener(
            "transitionend",
            clearDragStyles
        );

        resetGridIdleTimer();
    }

    [gridHandle, gridHeader].forEach(element => {
        element.addEventListener(
            "pointerdown",
            startGridPanelDrag
        );

        element.addEventListener(
            "pointermove",
            moveGridPanelDrag
        );

        element.addEventListener(
            "pointerup",
            finishGridPanelDrag
        );

        element.addEventListener(
            "pointercancel",
            finishGridPanelDrag
        );
    });

    // --------------------------------------------------------
    // SWIPE UP ON MAIN TO OPEN GRID
    // --------------------------------------------------------

    main.addEventListener("pointerdown", event => {
        if (
            gridOpen ||
            dogOverlay.classList.contains("open") ||
            photoOverlay.classList.contains("open")
        ) {
            return;
        }

        mainTracking = true;
        mainStartX = event.clientX;
        mainStartY = event.clientY;
    });

    window.addEventListener("pointerup", event => {
        if (!mainTracking) return;

        mainTracking = false;

        const dx = event.clientX - mainStartX;
        const dy = event.clientY - mainStartY;

        if (Math.abs(dy) < 65) return;
        if (Math.abs(dy) < Math.abs(dx)) return;

        if (dy < 0) {
            openGrid();
        }
    });

    window.addEventListener("pointercancel", () => {
        mainTracking = false;
    });

    // --------------------------------------------------------
    // DOG DETAILS
    // --------------------------------------------------------

    function renderDogDetails(dog) {
        const photos = dog.photos || [];

        currentPhotoIndex = 0;

        const hero = photos.length
            ? (
                '<div class="detail-photo-frame">' +

                    '<img id="detail-hero" class="detail-hero" ' +
                        'src="' + escapeAttribute(photos[0]) + '" ' +
                        'alt="">' +

                    (photos.length > 1
                        ? (
                            '<button class="detail-photo-nav detail-photo-prev" ' +
                                'data-photo-step="-1">‹</button>' +

                            '<button class="detail-photo-nav detail-photo-next" ' +
                                'data-photo-step="1">›</button>'
                        )
                        : '') +

                '</div>'
            )
            : '<div class="detail-photo-empty">No photos available</div>';

        const latestWeight = Array.isArray(dog.weights)
            ? dog.weights[0]
            : null;

        const weightText =
			latestWeight && latestWeight.weight != null
				? String(latestWeight.weight) +
					(latestWeight.unit ? " " + latestWeight.unit : "")
				: null;

        const meta = [
            dog.gender,
            dog.age,
            dog.breed,
            weightText
        ].filter(Boolean).map(escapeHtml).join(" · ");

        const status = String(dog.status || "").trim();

        const statusTag = status &&
            status.toLowerCase() !== "available"
                ? '<span class="status-tag">' +
                    escapeHtml(status) +
                  '</span>'
                : "";

        detailContent.innerHTML =
            '<div class="detail-layout">' +

                '<div class="detail-photos">' +
                    hero +
                '</div>' +

                '<div class="detail-info">' +

                    '<div class="detail-heading">' +

                        '<h1 class="detail-name">' +
                            escapeHtml(dog.name) +
                        '</h1>' +

                        statusTag +

                    '</div>' +

                    '<div class="detail-meta">' +
                        meta +
                    '</div>' +

                    '<div class="detail-copy">' +

                        (dog.description
                            ? (
                                '<section class="detail-section detail-about">' +
									'<h2>About ' +
										escapeHtml(dog.name.split(' ')[0]) +
									'</h2>' +
                                    '<div id="detail-description" class="detail-description">' +
                                        escapeHtml(dog.description) +
                                    '</div>' +
                                '</section>'
                            )
                            : '') +

                    '</div>' +

                    (dog.needs
                        ? (
                            '<section class="detail-needs-section">' +
                                '<h2>Notes</h2>' +
                                '<div class="detail-needs">' +
                                    escapeHtml(dog.needs) +
                                '</div>' +
                            '</section>'
                        )
                        : '') +
                    '<div class="detail-qr-row">' +
                        '<div id="detail-qr" class="detail-qr"></div>' +
                        '<div class="detail-qr-label">' +
                            'Scan to view ' +
                            escapeHtml(dog.name) +
                            '’s profile and adoption information' +
                        '</div>' +
                    '</div>' +

                '</div>' +

            '</div>';
			
        // ----------------------------------------------------
        // AUTOMATIC FONT SIZING
        // ----------------------------------------------------
		function fitDogName() {
			const elements = [
				document.querySelector(".detail-name"),
			];

			elements.forEach(element => {
				if (!element) return;

				const maxFontSize = 60;
				const minFontSize = 18;

				element.style.whiteSpace = "nowrap";
				element.style.fontSize = maxFontSize + "px";

				let fontSize = maxFontSize;

				while (
					element.scrollWidth > element.clientWidth &&
					fontSize > minFontSize
				) {
					fontSize -= 1;
					element.style.fontSize = fontSize + "px";
				}
			});
		}
        function fitBioText() {
			const description = document.getElementById("detail-description");
			if (!description) return;

			const maxFontSize = 50;
			const minFontSize = 14;
			let fontSize = minFontSize;

			description.style.fontSize = fontSize + "px";

			while (fontSize < maxFontSize) {
				const nextSize = fontSize + 0.5;
				description.style.fontSize = nextSize + "px";

				if (
					description.scrollHeight > description.clientHeight + 1 ||
					description.scrollWidth > description.clientWidth + 1
				) {
					description.style.fontSize = fontSize + "px";
					break;
				}

				fontSize = nextSize;
			}
		}

		requestAnimationFrame(() => {
			requestAnimationFrame(() => {
				fitDogName();
				fitBioText();
			});
		});
        const qrElement = document.getElementById("detail-qr");

        if (
            qrElement &&
            dog.adoptionUrl &&
            typeof QRCode !== "undefined"
        ) {
            new QRCode(qrElement, {
                text: dog.adoptionUrl,
                width: 104,
                height: 104,
                colorDark: "#030607",
                colorLight: "#ffffff",
                correctLevel: QRCode.CorrectLevel.M
            });
        }
    }

    function openDog(id) {
        const dog = dogs.find(
            item => String(item.id) === String(id)
        );

        if (!dog) return;

        // Selecting a dog from the grid closes the grid.
        // The carousel position itself is not changed.
        closeGrid();

        currentDog = dog;

        renderDogDetails(dog);

        dogOverlay.classList.add("open");

        dogOverlay.setAttribute(
            "aria-hidden",
            "false"
        );
    }

    function closeDog() {
        dogOverlay.classList.remove("open");

        dogOverlay.setAttribute(
            "aria-hidden",
            "true"
        );

        currentDog = null;

        // Return to the carousel, not to the grid.
        closeGrid();
    }

    closeDogButton.addEventListener(
        "click",
        closeDog
    );

    // --------------------------------------------------------
    // PHOTO VIEWER
    // --------------------------------------------------------

    detailContent.addEventListener("click", event => {
        if (!currentDog) return;

        const nav = event.target.closest("[data-photo-step]");

        if (nav) {
            changePhoto(Number(nav.dataset.photoStep));
            return;
        }

        if (event.target.closest("#detail-hero")) {
            openPhoto(currentPhotoIndex);
        }
    });

    function openPhoto(index) {
        if (
            !currentDog ||
            !currentDog.photos.length
        ) {
            return;
        }

        currentPhotoIndex = index;

        showPhoto();

        photoOverlay.classList.add("open");

        photoOverlay.setAttribute(
            "aria-hidden",
            "false"
        );
    }

    function showPhoto() {
        const photos = currentDog.photos || [];

        if (!photos.length) return;

        currentPhotoIndex =
            (
                (currentPhotoIndex % photos.length) +
                photos.length
            ) % photos.length;

        fullPhoto.src =
            photos[currentPhotoIndex];

        const detailHero =
            detailContent.querySelector("#detail-hero");

        if (detailHero) {
            detailHero.src = photos[currentPhotoIndex];
        }
    }

    function closePhoto() {
        photoOverlay.classList.remove("open");

        photoOverlay.setAttribute(
            "aria-hidden",
            "true"
        );
    }

    function changePhoto(direction) {
        currentPhotoIndex += direction;
        showPhoto();
    }

    closePhotoButton.addEventListener(
        "click",
        closePhoto
    );

    photoPrev.addEventListener(
        "click",
        () => changePhoto(-1)
    );

    photoNext.addEventListener(
        "click",
        () => changePhoto(1)
    );

    // --------------------------------------------------------
    // INACTIVITY AND AUTOSCROLL
    // --------------------------------------------------------

    function isHomePage() {
        return (
            !gridOpen &&
            !dogOverlay.classList.contains("open") &&
            !photoOverlay.classList.contains("open")
        );
    }

    function stopAutoScroll() {
        if (autoScrollTimer !== null) {
            clearInterval(autoScrollTimer);
            autoScrollTimer = null;
        }
    }

    function resetInactivityTimer() {
        clearTimeout(inactivityTimer);

        stopAutoScroll();

        if (isHomePage()) {

            // Home: wait 30 seconds before starting autoscroll.
            inactivityTimer = setTimeout(() => {

                if (!isHomePage()) return;

                autoAdvanceCarousel();

                autoScrollTimer = setInterval(() => {

                    if (!isHomePage()) {
                        stopAutoScroll();
                        resetInactivityTimer();
                        return;
                    }

                    autoAdvanceCarousel();

                }, AUTOSCROLL_INTERVAL);

            }, HOME_IDLE_DELAY);

        } else {

            // Any non-home page returns home after 60 seconds.
            inactivityTimer = setTimeout(() => {

                closePhoto();
                closeDog();
                closeGrid();

                resetInactivityTimer();

            }, PAGE_IDLE_TIMEOUT);
        }
    }

    // Any user activity resets the appropriate timer.
    [
        "pointerdown",
        "pointerup",
        "pointermove",
        "click",
        "keydown",
        "wheel",
        "scroll"
    ].forEach(type => {

        document.addEventListener(
            type,
            resetInactivityTimer,
            { passive: true }
        );

    });

    // --------------------------------------------------------
    // KEYBOARD TESTING
    // --------------------------------------------------------

    document.addEventListener("keydown", event => {

        if (photoOverlay.classList.contains("open")) {
            if (event.key === "Escape") closePhoto();
            if (event.key === "ArrowLeft") changePhoto(-1);
            if (event.key === "ArrowRight") changePhoto(1);
            return;
        }

        if (dogOverlay.classList.contains("open")) {
            if (event.key === "Escape") closeDog();
            return;
        }

        if (event.key === "ArrowLeft") {
            previousSlide();
        }

        if (event.key === "ArrowRight") {
            nextSlide();
        }

        if (
            event.key === "Escape" &&
            gridOpen
        ) {
            closeGrid();
        }
    });

    // --------------------------------------------------------
    // HIDDEN KIOSK EXIT — 7 TAPS IN TOP-LEFT CORNER
    // --------------------------------------------------------

    const EXIT_TAP_COUNT = 7;
    const EXIT_TAP_TIMEOUT = 2000;
    const EXIT_CORNER_SIZE = 100;

    let exitTapCount = 0;
    let exitTapTimer = null;

    document.addEventListener("click", event => {

        if (
            event.clientX > EXIT_CORNER_SIZE ||
            event.clientY > EXIT_CORNER_SIZE
        ) {
            return;
        }

        exitTapCount++;

        clearTimeout(exitTapTimer);

        if (exitTapCount >= EXIT_TAP_COUNT) {
            exitTapCount = 0;

            window.close();

            return;
        }

        exitTapTimer = setTimeout(() => {
            exitTapCount = 0;
        }, EXIT_TAP_TIMEOUT);

    });

    // --------------------------------------------------------
    // RESIZE
    // --------------------------------------------------------

    window.addEventListener("resize", () => {
        setCarouselOffset(
            getTargetOffset(activeIndex),
            false
        );
    });

    // --------------------------------------------------------
    // START
    // --------------------------------------------------------

    renderCarousel();
    renderGrid();

    resetInactivityTimer();

})();
`;
}

// ============================================================
// MAIN GENERATION
// ============================================================

async function main() {
    console.log("");
    console.log("================================");
    console.log("   Fishy's Friends Rescue Kiosk");
    console.log("================================");
    console.log("");

    await checkInternet();

    log("Preparing output directory...");
    resetOutput();

    log("Downloading rescue logo...");

    try {
        await download(
            CONFIG.logoUrl,
            path.join(ASSETS_DIR, "logo.png")
        );
    } catch (error) {
        log(`Logo download failed: ${error.message}`);
    }

    log("Requesting available dogs...");

    const listUrl =
        `https://adopt.animalsfirst.com/get-animals/${CONFIG.shelterId}?&species=dog`;

    const listResponse = await axios.post(
        listUrl,
        {
            filters: {},
            search: "",
            display: "grid",
            status: ""
        },
        {
            timeout: CONFIG.requestTimeout
        }
    );

    const listData = listResponse.data?.data || [];

    if (!Array.isArray(listData)) {
        throw new Error(
            "Unexpected AnimalsFirst list response."
        );
    }

    log(`Found ${listData.length} dogs.`);

    const dogs = [];

    for (
        let index = 0;
        index < listData.length;
        index++
    ) {
        const animal = listData[index];

        const id = String(
            animal._id?.$oid ||
            animal._id ||
            animal.id ||
            ""
        );

        if (!id) {
            log(
                `Skipping record ${index + 1}: no animal ID.`
            );
            continue;
        }

        try {
			const detailResponse = await axios.get(
				`https://adopt.animalsfirst.com/app/animal/${CONFIG.shelterId}/${id}`,
				{
					timeout: CONFIG.requestTimeout
				}
			);

			const dog = normalizeDog(
				animal,
				detailResponse.data
			);

			if (!dog.id) {
				log(
					`Skipping ${animal.animal_name || id}: ` +
					"invalid detail record."
				);
				continue;
			}

			const completedDog = await buildDog(dog, (current, total) => {
				process.stdout.write(
					`\r[FFR] Loading ${dog.name}... (Photos ${current} of ${total})`
				);
			});

			process.stdout.write("\n");

			dogs.push(completedDog);

        } catch (error) {
            log(
                `Failed to process ${animal.animal_name || id}: ` +
                error.message
            );
        }
    }

    log(
        `Successfully processed ${dogs.length} dogs.`
    );

    writeData(dogs);

    log("Writing kiosk application files...");

    fs.writeFileSync(
        path.join(OUTPUT, "index.html"),
        buildHtml(dogs),
        "utf8"
    );

    fs.writeFileSync(
        path.join(OUTPUT, "style.css"),
        buildCss(),
        "utf8"
    );

    fs.writeFileSync(
        path.join(OUTPUT, "app.js"),
        buildAppJs(),
        "utf8"
    );

    log("Generation complete.");

    log(`Output directory: ${OUTPUT}`);

    log("Open index.html to test the kiosk application.");
}

main().catch(error => {
    console.error("");
    console.error("GENERATION FAILED:");
    console.error(error);

    process.exitCode = 1;
});
