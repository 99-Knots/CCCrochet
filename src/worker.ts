
import { ForceSim } from './rendering/forceSim.ts';
import { GeneticAlgo, Individual } from './evolution.ts';
import type { PositionLayout } from './rendering/positionings.ts';
import type { StitchMap } from './domain/Stitches.ts';


type PatternInfo = { layout: PositionLayout, usedStitches: StitchMap}

const genetic = new GeneticAlgo();
let individuals: Individual[] = [];
 
function generateNew() {
    const result: PatternInfo[] = [];
    for (const indiv of individuals) {
        const forceSim = new ForceSim(indiv.pattern);
        const layout2D = forceSim.force2D();
        const layout3D = forceSim.force3D();
        const layout: PositionLayout = {
                positions2D: layout2D.positions, 
                positions3D: layout3D.positions, 
                edges2D: layout2D.edges,
                edges3D: layout3D.edges
        };
        result.push({layout: layout, usedStitches: indiv.pattern.usedStitches});
    }
    return result;
}

self.addEventListener("message", (e: MessageEvent) => {
    const {action, payload} = e.data;
    let result: PatternInfo[] = [];
    console.log("received msg ", action);
    switch (action) {
        case "reset":
            genetic.resetGeneration();
            individuals = genetic.nextGeneration();
            result = generateNew();
            break;
        case "next":
            individuals = genetic.nextGeneration();
            result = generateNew();
            break;
        case "select":
            individuals[payload.index].selected = payload.value;
            break;
        default:
            break;
    }
    
    postMessage(result);
    console.log("posted msg");
});