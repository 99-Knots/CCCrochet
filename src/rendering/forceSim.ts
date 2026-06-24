import { forceSimulation, forceLink, forceManyBody, forceCollide, forceRadial, type SimulationNodeDatum3D, type SimulationLinkDatum3D } from "d3-force-3d";

import { Edge, Vertex, Hole, StitchTypes, StitchType } from "../domain/Stitches";
import { Pattern } from '../domain/CrochetGraph.ts'
import { forceCollinearSupport, forceAngularOrder, forceParentDist } from "./forces";
import type { PositionedVertex, PositionedEdge } from "./positionings";


export class ForceSim {
    private vertices: Vertex[];
    private edges: Edge[];
    private layers: Vertex[][];

    constructor(pattern: Pattern) {
        this.vertices = Array.from(pattern.vertices.values());   // shallow copy to keep vertices but be able to reorder
        this.edges = Array.from(pattern.edges);

        this.layers = pattern.sortedLayers;
    }

    private createPositioningGraph() {
        const vertexToNodeMap = new Map<Vertex, PositionedVertex>();

        for (const v of this.vertices) {
            vertexToNodeMap.set(v, { data: v });
        };

        const positionedLayers = this.layers.map(layer => layer.map(vertex => {
            return vertexToNodeMap.get(vertex)!;
        }));


        const links: PositionedEdge[] = this.edges.flatMap(edge => {
            const sourceNode = vertexToNodeMap.get(edge.source);
            const targetNode = vertexToNodeMap.get(edge.target);

            if (sourceNode && targetNode)
                return [{ data: edge, source: sourceNode, target: targetNode }];
            else
                return []
        });

        
        const prevMap = new Map<PositionedVertex, PositionedVertex>();    // mapping stitch to previous one
        const nextMap = new Map<PositionedVertex, PositionedVertex>();    // mapping stitch to following one
        const parentMap = new Map<PositionedVertex, {parent: PositionedVertex, edge: PositionedEdge}[]>();

        links.filter(l => l.data.type === "prev").forEach(l => {
            prevMap.set(l.source, l.target);
            nextMap.set(l.target, l.source);
        });

        links.filter( e => e.data.type === "insert" || e.data.type === "simInsert").forEach( e => { 
            const oldParentMap = parentMap.get(e.source); 
            if (oldParentMap)
                oldParentMap.push({parent: e.target, edge: e});
            else
                parentMap.set(e.source, [{parent: e.target, edge: e}]);
        });
        
        return { 
            layers: positionedLayers, 
            links: links, 
            vertices: Array.from(vertexToNodeMap.values()),
            prevMap: prevMap,
            nextMap: nextMap,
            parentMap: parentMap
        };
    }

    force3D() {
        const stretchFactor = 8;
        const { layers, links, vertices, prevMap, nextMap } = this.createPositioningGraph();
        

        // initiate with radial layout with ruffles to reduce twists and crossings
        for (const layer of layers) {
            arrangeRadially(layer, stretchFactor * layer[0].data.layer)
            const angle = 2 * Math.PI / layer.length;
            for (const v of layer) {
                v.z = (Math.random() - 0.5) * stretchFactor * 0.5; // random ruffle for the outer layers
            };
        }

        const cell = layers[0]?.[0];
        if (cell) {
            cell.fx = 0;
            cell.fy = 0;
            cell.fz = 0;
            cell.x = 0;
            cell.y = 0;
            cell.z = 0;
        }


        const simulation = forceSimulation(vertices, 3) // adjust strength based on edge type  
            .force("supports", forceCollinearSupport(links))
            .force("link", forceLink<PositionedVertex, PositionedEdge>(links)
                .distance((e: PositionedEdge) => e.data.length)
                .strength((e: PositionedEdge) => {
                    switch (e.data.type) {
                        case "support":
                            return 0.0;
                        case "insert":
                        case "simInsert":
                            return e.data.target instanceof Hole ? 0.0 : 2.0;
                        case "surround":
                            return 0.5; // Allow the hole center to be flexible
                        case "prev":
                            return 2.0;
                        default:
                            return 0.1;
                    }
                })
                .iterations(10))
            .force("charge", forceManyBody<PositionedVertex>().strength((v: PositionedVertex) => (v.data.type == StitchTypes.SP) ? 20 : (v.data.type == StitchTypes.CH) ? -40 : -80))
            .force("collide", forceCollide<PositionedVertex>((v: PositionedVertex) => (v.data.type == StitchTypes.SP || v.data.type == StitchTypes.HL) ? 0 : (v.data.type == StitchTypes.CH) ? 1 : 10))
            .stop();

        simulation.alpha(0.2);
        const MAX_TICKS = 500;
        for (let i = 0; i < MAX_TICKS; i++) {
            simulation.tick();

            if (simulation.alpha() < simulation.alphaMin())
                break;
        }
        return { positions: vertices, edges: links };
    }

    force2D() {
        const stretchFactor = 8;
        const { layers, links, vertices, prevMap, nextMap, parentMap } = this.createPositioningGraph();

        const firstVertex = layers[0]?.[0];
        if (firstVertex) {
            firstVertex.fx = 0;
            firstVertex.fy = 0;
        }

        // initiate with radial layout to reduce twists and crossings
        for (const l of layers) {
            arrangeRadially(l, stretchFactor * 2 * l[0].data.layer)
        }

        const simulation = forceSimulation(vertices, 2)
            .force("link", forceLink<PositionedVertex, PositionedEdge>(links).distance((e: PositionedEdge) => e.data.length * stretchFactor).strength((e: PositionedEdge) => {
                switch (e.data.type) {
                    case "simInsert":
                    case "insert": return 1.0;
                    case "surround": return 0.3;
                    case "prev": return 0.2;
                    case "support": return 0.0;
                    default: return 0.1;
                }
            }).iterations(8))
            .force("charge", forceManyBody().strength(-10))
            .force("collide", forceCollide().radius(1))
            .force("radial", forceRadial<PositionedVertex>(v => v.data.layer * stretchFactor * 3, 0, 0).strength(0.5))
            .force("supports", forceCollinearSupport(links))
            .force("parentDist", forceParentDist(firstVertex, parentMap, stretchFactor, 1))
            .force("angularOrder", forceAngularOrder({x: firstVertex.fx??0, y: firstVertex.fy??0}, prevMap, nextMap, 0.4))
            .stop();

        simulation.alpha(0.5);
        const MAX_TICKS = 500;
        for (let i = 0; i < MAX_TICKS; i++) {
            simulation.tick();

            if (simulation.alpha() < simulation.alphaMin())
                break;
        }
        return { positions: vertices, edges: links };
    }
}



function arrangeRadially(vertices: PositionedVertex[], radius: number, fix?: boolean) {
    const angle = 2 * Math.PI / vertices.length;
    vertices.forEach((v, index) => {
        if (fix) {
            v.fx = radius * Math.cos(index * angle);
            v.fy = radius * Math.sin(index * angle);
            v.fz = 0;
        }
        else {
            v.x = radius * Math.cos(index * angle);
            v.y = radius * Math.sin(index * angle);
            v.z = 0;
        }
    });
}
