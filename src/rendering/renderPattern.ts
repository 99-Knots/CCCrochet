import stitchSymbols from "../assets/stitchSymbols.json"
import { Modifier, StitchType, type Stitch } from "../domain/Stitches";
import { select } from 'd3-selection';
import { zoom, zoomIdentity } from 'd3-zoom';
import type { PositionedVertex, PositionedEdge } from "./positionings";


export const svgNamespace = "http://www.w3.org/2000/svg";
const initialTransform = zoomIdentity.translate(0, -30);


export function setupZoom(svgElement: SVGSVGElement, contentGroup: SVGGElement) {
    const zoomBehavior = zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.1, 10])
        .on('zoom', (event) => {
            contentGroup.setAttribute('transform', event.transform.toString());
        });
    select(svgElement).call(zoomBehavior);
    select(svgElement).call(zoomBehavior.transform, initialTransform);
}

function drawSymbol(
    vertex: PositionedVertex,
    connection: {parent: PositionedVertex, edge: PositionedEdge}
) {
    const path = document.createElementNS(svgNamespace, "path");
    const symbol = connection.edge.data.type == "slst" ? stitchSymbols.ss : vertex.data.type.symbol;
    if(symbol) {
        path.setAttribute("d", symbol.symbol + connection.edge.data.mod.symbol.symbol);
        const dx = (connection.parent.x  ?? 0) - (vertex.x ?? 0);
        const dy = (connection.parent.y ?? 0) - (vertex.y ?? 0);
        const distance = Math.sqrt(dx * dx + dy * dy);
        const angle = Math.atan2(dy, dx) * (180 / Math.PI) - 90;
        //console.log(vertex.type)
        path.setAttribute("fill", symbol.fill ? "#000" : "none");
        path.setAttribute("stroke", (vertex.data.layer % 2 == 1) ? "#000": "#666");
        path.setAttribute("vector-effect", "non-scaling-stroke");
        
        const scale = distance / 100;

        const transform = `translate(${(vertex.x ?? 0)}, ${vertex.y ?? 0}) rotate(${angle}) scale(0.05, ${scale}) translate(-50, -5)`;
        path.setAttribute("transform", transform);
        return {path: path, scale: scale, angle: angle }
    }
}

export function drawSingleSymbol(stitch: StitchType, modifier: Modifier) {
    const svg = document.createElementNS(svgNamespace, "svg");
    svg.setAttribute("fill", "none");
    svg.setAttribute("viewBox", "0 0 100 150");
    svg.setAttribute("width", "100");
    svg.setAttribute("height", "100");
    const path = document.createElementNS(svgNamespace, "path");
    const symbol = stitch.symbol;
    if(symbol) {
        path.setAttribute("d", symbol.symbol + modifier.symbol.symbol);
        path.setAttribute("fill", symbol.fill ? "#000" : "none");
        path.setAttribute("stroke", "#000");
        path.setAttribute("vector-effect", "non-scaling-stroke");
        if (stitch.symbol?.bar) {
                const bar = document.createElementNS(svgNamespace, "path");
                bar.setAttribute("d", stitchSymbols["bar"].symbol);
                bar.setAttribute("stroke", "#000");
                bar.setAttribute("vector-effect", "non-scaling-stroke");
                svg.appendChild(bar);
            }
        svg.appendChild(path);
    }
    return svg;
}



export function createSVG() {
    const svgElem = document.createElementNS(svgNamespace, "svg");
    svgElem.setAttribute("viewBox", "-50 -50 100 100");
    svgElem.setAttribute("fill", "none");
    //svgElem.setAttribute("stroke", "black");
    svgElem.setAttribute("stroke-width", "2");
    return svgElem;
}


export function drawToSVG(svg: SVGSVGElement, vertices: PositionedVertex[], edges: PositionedEdge[]) {
    // TODO: does this actually save time?
    const prevMap = new Map<PositionedVertex, PositionedVertex>();
    const prevMapInv = new Map<PositionedVertex, PositionedVertex>();
    edges.filter( e => e.data.type === "prev").forEach( e => { prevMap.set(e.source, e.target); prevMapInv.set(e.target, e.source); });

    const parentMap = new Map<PositionedVertex, {parent: PositionedVertex, edge: PositionedEdge}[]>();  // all stitches a given stitch has been inserted into
    edges.filter( e => (e.data.type === "insert" || e.data.type === "simInsert") && e.data.doRender).forEach( e => { 
        const oldMap = parentMap.get(e.source); 
        if (oldMap)
            oldMap.push({parent: e.target, edge: e});
        else
            parentMap.set(e.source, [{parent: e.target, edge: e}]);
    });

    const g = document.createElementNS(svgNamespace, "g");
    g.classList.add("viewport");

    const stitches = document.createElementNS(svgNamespace, "g");
    stitches.classList.add("stitches")
    const layerLines = document.createElementNS(svgNamespace, "g");
    layerLines.classList.add("layer-lines");
    
    g.appendChild(layerLines);
    g.appendChild(stitches);

    svg.appendChild(g);

    for(const v of vertices) {            
        const inserts = parentMap.get(v);
        let angleAvg = 0;
        let scaleAvg = 0;
        //console.log("inserts", inserts);
        if(inserts) {
            // draw connection between stitch and parent(s)
            for (const ve of inserts) {
                const symbol = drawSymbol(v, ve)
                if (symbol){
                    stitches.appendChild(symbol.path);
                    angleAvg += symbol.angle;
                    scaleAvg += symbol.scale;
                }
            };

            // draw bar over (connected) stitches
            if (v.data.type.symbol?.bar) {
                const bar = document.createElementNS(svgNamespace, "path");
                bar.setAttribute("d", stitchSymbols["bar"].symbol);
                scaleAvg /= (inserts.length??1);
                angleAvg /= (inserts.length??1);
                const transform = `translate(${(v.x ?? 0)}, ${v.y ?? 0}) rotate(${angleAvg}) scale(0.05, ${scaleAvg}) translate(-50, -5)`;
                bar.setAttribute("transform", transform);
                bar.setAttribute("stroke", (v.data.layer % 2 == 1) ? "#000": "#666");
                bar.setAttribute("vector-effect", "non-scaling-stroke");
                stitches.appendChild(bar);
            }
        }
        else {  // chains
            const path = document.createElementNS(svgNamespace, "path");
            if(v.data.type.symbol) {
                path.setAttribute("d", v.data.type.symbol!.symbol);
                
                // except for starting chains there is always prev and next
                let prev = prevMap.get(v);
                let next = prevMapInv.get(v)!;
                if (!prev)
                     prev =prevMapInv.get(v);
                if(!prev)
                    console.log(v);
                const dx = (prev?.x ?? 0) - (next.x ??0);
                const dy = (prev?.y ?? 0) - (next.y ??0);
                //const distance = Math.sqrt(dx * dx + dy * dy);
                const angle = Math.atan2(dy, dx) * (180 / Math.PI);
                
                //const scale = distance / 100;
                
                const transform = `translate(${(v.x ?? 0)}, ${v.y ?? 0}) rotate(${angle}) scale(${1/10})  translate(-50, -50)`;
                path.setAttribute("transform", transform);
                path.setAttribute("stroke", (v.data.layer % 2 == 1) ? "#000": "#666");
                path.setAttribute("vector-effect", "non-scaling-stroke");
                stitches.appendChild(path)
            }
        }

        edges.filter( e => (e.data.type === "slst" && e.source === v) && e.data.doRender).forEach( e => { 
            const symbol = drawSymbol(v, {parent: e.target, edge: e})
            if (symbol){
                stitches.appendChild(symbol.path);
                // draw slsts
                const path = document.createElementNS(svgNamespace, "line");
                path.setAttribute("x1", `${e.source.x ?? 0}`);
                path.setAttribute("y1", `${e.source.y ?? 0}`);
                path.setAttribute("x2", `${e.target.x ?? 0}`);
                path.setAttribute("y2", `${e.target.y ?? 0}`);
                path.setAttribute("stroke-width", "1");
                path.setAttribute("stroke", "blue");
                path.setAttribute("vector-effect", "non-scaling-stroke");
                layerLines.appendChild(path)
            }
        });

        // draw line along layer outline
        const prev = edges.find( e => e.data.type == "prev" && e.source === v);
        if(prev) {
            const path = document.createElementNS(svgNamespace, "line");
            path.setAttribute("x1", `${prev.source.x ?? 0}`);
            path.setAttribute("y1", `${prev.source.y ?? 0}`);
            path.setAttribute("x2", `${prev.target.x ?? 0}`);
            path.setAttribute("y2", `${prev.target.y ?? 0}`);
            path.setAttribute("stroke-width", "1");
            path.setAttribute("stroke", "blue");
            path.setAttribute("vector-effect", "non-scaling-stroke");
            layerLines.appendChild(path)
        }
    };

    let minX = Infinity
    let maxX = -Infinity;
    let minY = Infinity
    let maxY = -Infinity;

    for (const v of vertices) {
        const x = v.x ?? 0;
        const y = v.y ?? 0;
        if (x < minX) 
            minX = x;
        if (x > maxX) 
            maxX = x;
        if (y < minY) 
            minY = y;
        if (y > maxY) 
            maxY = y;
    };

    if (minX === Infinity) {
        minX = 0; maxX = 100; minY = 0; maxY = 100;
    }

    const width = maxX - minX;
    const height = maxY - minY;
    const padding = 20;

    svg.setAttribute("viewBox", `${minX - padding} ${minY - padding} ${width + padding*2} ${height + padding*2}`)
    setupZoom(svg, g);
}
        