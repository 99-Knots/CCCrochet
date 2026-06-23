import './style.css'
import { GraphRenderer } from './rendering/render3D.ts';
import { PatternCard } from './ui/patternCard.ts';
import { hideOverlay, showOverlay, setupTutorial } from './ui/overlay.ts';
import * as random from './random.ts';
import { ForceSim } from './rendering/forceSim.ts';
import { createPDF } from './fileExport.ts';
import { GeneticAlgo, Individual } from './evolution.ts';
import type { PositionLayout } from './rendering/positionings.ts';
import type { StitchMap } from './domain/Stitches.ts';


const overlay = document.getElementById("overlay");
const canvas = document.getElementById("canvas")!;
const contBtn = document.getElementById("cont-btn") as HTMLButtonElement;
const handToggle = document.getElementById("handToggle") as HTMLInputElement;

const renderer = new GraphRenderer(canvas);
const coralPalettes = ["#ea7070", "#7ae7c7", "#4dbedf", "#e59572", "#fbe050", "#8a75c6"];

let isRighthanded = handToggle.checked;
let cards: PatternCard[] = [];

const generationWorker = new Worker(new URL("worker.ts", import.meta.url), { type: "module" });

generationWorker.addEventListener("message", (e) => {
    if(e.data.length > 0)
        createNewCards(e.data);
});

async function createNewCards(patternInfo: { layout: PositionLayout, usedStitches: StitchMap }[]) {

    if (overlay?.getAttribute("shownTutorial"))
        hideOverlay(overlay);
    else {
        contBtn.disabled = false;
        contBtn.innerText = "Let's go!";
    }

    patternInfo.forEach((elem, idx) => {
        const { layout, usedStitches } = elem;
        const color = coralPalettes[idx % coralPalettes.length];
        const card = new PatternCard(layout,
            color,
            isRighthanded,
            (svg: SVGSVGElement) => { createPDF(svg, usedStitches, isRighthanded) },
            (value: boolean) => { generationWorker.postMessage({action: "select", payload: {index: idx, value}}) }
        )
        card.addToView(canvas, renderer);
        cards.push(card)
    });
    window.scrollTo(0, 0);
}

function resetView() {
    const renderCanv = canvas.getElementsByTagName("canvas")[0];
    canvas.replaceChildren(renderCanv);
    cards = [];

    contBtn.disabled = true;
    if(overlay)
        showOverlay(overlay);
}

window.addEventListener("resize", () => {
    setupTutorial();
})

document.getElementById("seed-btn")?.addEventListener("click", (async () => {
    random.setSeed("hook");
    generationWorker.postMessage({action: "reset", payload: {}});
    resetView();
    //adjustChartsToHandedness();
}));


document.getElementById("gen-btn")?.addEventListener("click", (async () => {
    resetView();
    generationWorker.postMessage({action: "next", payload: {}});
    //adjustChartsToHandedness();
}));

contBtn?.addEventListener("click", () => {if(overlay) hideOverlay(overlay);});
handToggle.addEventListener("change", () => {
    isRighthanded = handToggle.checked;
    //adjustChartsToHandedness();
    for (const card of cards) {
        card.setHandedness(isRighthanded);
    }
})

window.addEventListener("load", async () => {
    setupTutorial();
    resetView();
    generationWorker.postMessage({action: "next", payload: {}});
    //adjustChartsToHandedness();
});
