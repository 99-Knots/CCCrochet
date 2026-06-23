import './style.css'
import { GraphRenderer } from './rendering/render3D.ts';
import { PatternCard } from './ui/patternCard.ts';
import { hideOverlay, showOverlay, setupTutorial } from './ui/overlay.ts';
import * as random from './random.ts';
import { ForceSim } from './rendering/forceSim.ts';
import { createPDF } from './fileExport.ts';
import { GeneticAlgo } from './evolution.ts';


const overlay = document.getElementById("overlay");
const canvas = document.getElementById("canvas")!;
const contBtn = document.getElementById("cont-btn") as HTMLButtonElement;
const handToggle = document.getElementById("handToggle") as HTMLInputElement;

const renderer = createRenderer(canvas);
const coralPalettes = ["#ea7070", "#7ae7c7", "#4dbedf", "#e59572", "#fbe050", "#8a75c6"];
const genetic = new GeneticAlgo();

let isRighthanded = handToggle.checked;
let cards: PatternCard[] = [];

async function createNewCards() {
    const individuals = await genetic.nextGeneration();
    if (overlay?.getAttribute("shownTutorial"))
        hideOverlay(overlay);
    else
        contBtn.disabled = false;
    contBtn.innerText = "Let's go!";

    individuals.forEach( (indiv, idx) => {
        const forceSim = new ForceSim(indiv.pattern);
        const layout2D = forceSim.force2D();
        const layout3D = forceSim.force3D()
        const color = coralPalettes[idx % coralPalettes.length];
        const card = new PatternCard(
            {
                positions2D: layout2D.positions, 
                positions3D: layout3D.positions, 
                edges2D: layout2D.edges,
                edges3D: layout3D.edges
            }, 
            color, 
            (svg: SVGSVGElement) => { createPDF(svg, indiv.pattern, isRighthanded)},
            (value: boolean) => {indiv.selected = value}
        )
        card.addToView(canvas, renderer);
        cards.push(card)
    });
}

async function doGeneration() {
    const renderCanv = canvas.getElementsByTagName("canvas")[0];
    canvas.replaceChildren(renderCanv);
    cards = [];

    contBtn.disabled = true;
    if(overlay)
        showOverlay(overlay);

    // wait for a moment to let browser catch up
    await new Promise(resolve => setTimeout(resolve, 0));
    await createNewCards()
    window.scrollTo(0, 0);
}

function adjustChartsToHandedness() {
    for(const card of cards) {
        if(isRighthanded)
            card.svg.setAttribute("transform", "scale(-1, 1)")
        else
            card.svg.setAttribute("transform", "scale(1, 1)")
    }
}


function createRenderer(canvas: HTMLElement) {
    const renderer = new GraphRenderer(canvas);
    return renderer;
}

window.addEventListener("resize", () => {
    setupTutorial();
})

document.getElementById("seed-btn")?.addEventListener("click", (async () => {
    random.setSeed("hook");
    genetic.resetGeneration();
    await doGeneration();
    adjustChartsToHandedness();
}));


document.getElementById("gen-btn")?.addEventListener("click", (async () => {
    await doGeneration();
    adjustChartsToHandedness();
}));

contBtn?.addEventListener("click", () => {if(overlay) hideOverlay(overlay);});
handToggle.addEventListener("change", () => {
    isRighthanded = handToggle.checked;
    adjustChartsToHandedness();
})

window.addEventListener("load", async () => {  
    console.log("loading")
    setupTutorial();
    console.log("start gen")
    doGeneration().then( () => {
            console.log("generated")
            adjustChartsToHandedness();
        }
    );
});
