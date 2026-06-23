import chartIcon from '../assets/fpdc.svg?raw';
import dnldIcon from '../assets/dnld.svg?raw';

import { GraphRenderer } from '../rendering/render3D.ts';
import { drawToSVG, createSVG } from '../rendering/renderPattern.ts';
import type { PositionLayout } from '../rendering/positionings.ts';


export class PatternCard {
    private layout: PositionLayout;
    readonly svg: SVGSVGElement;
    readonly container: HTMLElement;
    readonly color: string | null;
    readonly scene: HTMLElement;
    private isRighthanded: boolean;

    private readonly onDownload: (svg: SVGSVGElement) => void;
    private readonly onSelectToggle: (value: boolean) => void;

    constructor(
        patternLayout: PositionLayout, 
        color: string|null,
        isRighthanded: boolean,
        onDownload: (svg: SVGSVGElement) => void,
        onSelectToggle: (value: boolean) => void
    ) {
        this.layout = patternLayout;
        this.svg = createSVG();
        drawToSVG(this.svg, this.layout.positions2D, this.layout.edges2D);
        this.onDownload = onDownload;
        this.onSelectToggle = onSelectToggle;
        this.color = color;
        this.isRighthanded = isRighthanded;
        this.adjustToHandedness();

        this.container = document.createElement("div");
        this.container.classList.add("card-border");
        this.container.style.setProperty("--coral-color", this.color);

        // pattern rendering
        const card = document.createElement("div");
        card.classList.add("pattern-card");
        this.container.appendChild(card);

        this.scene = document.createElement("div");
        this.scene.classList.add("scene");
        card.appendChild(this.scene);

        
        const chart = document.createElement("div");
        chart.classList.add("chart");
        chart.classList.add("hidden");
        chart.appendChild(this.svg);
        card.appendChild(chart);

        // control bar 
        const controlsElem = document.createElement("div");
        controlsElem.classList.add("card-controls");

        const toggleBtn = document.createElement("button");
        toggleBtn.innerHTML = `${chartIcon}`;
        toggleBtn.setAttribute("data-i18n", "toggleChart");
        toggleBtn.addEventListener("click", () => {
            chart.classList.toggle("hidden");
        });

        const dlBtn = document.createElement("button");
        dlBtn.innerHTML = `${dnldIcon}`;
        dlBtn.addEventListener("click", () => {
            this.adjustToHandedness();
            this.onDownload(this.svg);
        });
        dlBtn.setAttribute("data-i18n", "download");


        const selectBtn = document.createElement("button");
        selectBtn.innerText ="✓";
        selectBtn.classList.add("select-btn");
        selectBtn.addEventListener("click", () => {
            selectBtn.classList.toggle("selected");
            this.onSelectToggle(selectBtn.classList.contains("selected"));
        });

        const spacer = document.createElement("div");
        spacer.classList.add("spacer");

        controlsElem.appendChild(toggleBtn);
        controlsElem.appendChild(dlBtn);
        controlsElem.appendChild(spacer);
        controlsElem.appendChild(selectBtn);
        card.appendChild(controlsElem);
    }

    setHandedness(isRighthanded: boolean) {
        this.isRighthanded = isRighthanded;
        this.adjustToHandedness();
    }

    private adjustToHandedness() {
        if(this.isRighthanded)
            this.svg.setAttribute("transform", "scale(-1, 1)")
        else
            this.svg.setAttribute("transform", "scale(1, 1)")
    }

    addToView(canvas: HTMLElement, renderer: GraphRenderer) {
        canvas.appendChild(this.container)
        const scene = renderer.addScene(this.scene);
        if(this.color)
            scene.renderYarnColor = this.color;
        scene.modelGraph({nodes: this.layout.positions3D, edges: this.layout.edges3D});
    }
}