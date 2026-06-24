import { Support, Hole } from "../domain/Stitches"
import type { PositionedVertex, PositionedEdge } from "./positionings";


export function forceCollinearSupport(edges: PositionedEdge[]) {
    let supportLinks: { support: PositionedVertex; v1: PositionedVertex; v2: PositionedVertex; diff: number }[] = [];

    function force(alpha: number) {

        for (const { support, v1, v2, diff } of supportLinks) {

            // direct comparison with undefined because coordinates could be 0
            if (support.x === undefined || support.y === undefined || 
                v1.x === undefined || v1.y === undefined || 
                v2.x === undefined || v2.y === undefined
            ) 
                continue;

            const targetX = v1.x * (1 - diff) + v2.x * diff;
            const targetY = v1.y * (1 - diff) + v2.y * diff;
            const targetZ = (v1.z !== undefined && v2.z !== undefined) ? v1.z * (1 - diff) + v2.z * diff : undefined;

            const dx = support.x - targetX;
            const dy = support.y - targetY;
            const dz = (targetZ !== undefined && support.z !== undefined) ? support.z - targetZ : 0;

            const k = 0.5 * alpha;

            // apply force on support to base vertices instead
            v1.vx = (v1.vx || 0) + dx * (1 - diff) * k;
            v1.vy = (v1.vy || 0) + dy * (1 - diff) * k;
            if (v1.vz !== undefined) 
                v1.vz += dz * (1 - diff) * k;

            v2.vx = (v2.vx || 0) + dx * diff * k;
            v2.vy = (v2.vy || 0) + dy * diff * k;
            if (v2.vz !== undefined) 
                v2.vz += dz * diff * k;


            // hard constraint for degenerate triangles
            support.x = targetX;
            support.y = targetY;
            if (targetZ !== undefined) 
                support.z = targetZ;

            support.vx = 0;
            support.vy = 0;
            if (support.vz !== undefined) 
                support.vz = 0;
        }
    }


    force.initialize = function (nodes: PositionedVertex[]) {
        supportLinks = [];

        const supports = nodes.filter(n => n.data instanceof Support);

        for (const sp of supports) {
            const spEdges = edges.filter(e => e.source === sp && e.data.type === "support");

            if (spEdges.length === 2) {  // assumed that we only ever create support vertices with two base vertices
                supportLinks.push({
                    support: sp,
                    v1: spEdges[0].target,
                    v2: spEdges[1].target,
                    diff: (sp.data as Support).interpolationDiff ?? 0.5,
                });
            }
        }
    };

    return force;
}

// NOTE: sometimes degenerte cases still occur, maybe just fix first real stitch layer in positions?
// test: green, yellow -> blue -> green broken
export function forceAngularOrder(center: {x: number, y: number, z?: number}, prevMap: Map<PositionedVertex, PositionedVertex>, nextMap: Map<PositionedVertex, PositionedVertex>, strength: number = 0.3) {

    // list of vertices in prev-next order per layer
    let layerVertices = new Map<number, PositionedVertex[]>();
    let cx = center.x;
    let cy = center.y;
    let cz = center.z ?? 0;

    force.initialize = function(nodes: PositionedVertex[]) {
        layerVertices = new Map();
        for (const v of nodes) {
            if (v.data instanceof Hole || v.data instanceof Support) continue;
            const list = layerVertices.get(v.data.layer) ?? [];
            list.push(v);
            layerVertices.set(v.data.layer, list);
        }
    };

    function force(alpha: number) {

        for (const [v, next] of nextMap) {
            if (v.data instanceof Hole || v.data instanceof Support) continue;
            const prev = prevMap.get(v);
            if (!prev || !next) continue;  // row-end stitches, skip
            if (v.x === undefined || v.y === undefined) continue;
            if (prev.x === undefined || prev.y === undefined) continue;
            if (next.x === undefined || next.y === undefined) continue;

            const anglePrev = Math.atan2(prev.y - cy, prev.x - cx);
            const angleNext = Math.atan2(next.y - cy, next.x - cx);
            const angleSelf = Math.atan2(v.y - cy, v.x - cx);

            let neighbourSpan = normaliseAngle(angleNext - anglePrev);
            let currentSpan = normaliseAngle(angleSelf - anglePrev);

            // If the neighbours have crossed, push middle slightly towards positive to help untangle
            if (neighbourSpan < 0.01) neighbourSpan = 0.01;

            const targetAngle = normaliseAngle(anglePrev + neighbourSpan * 0.5);

            // if not already in-between the neighbours push towards their middle
            if (currentSpan < 0 || currentSpan > neighbourSpan) {
                const r = Math.sqrt((v.x - cx) ** 2 + (v.y - cy) ** 2) || 1;
                const targetX = cx + r * Math.cos(targetAngle);
                const targetY = cy + r * Math.sin(targetAngle);
                
                v.vx = (v.vx ?? 0) + (targetX - v.x) * strength * alpha;
                v.vy = (v.vy ?? 0) + (targetY - v.y) * strength * alpha;

            }
        }
    }

    return force;
}


// very small impact, but does work, except when parent is a chain
// 3tog just do not give nice results most of the time in general, everything else seems to work
// test: green -> red, yellow -> purple -> green broken
export function forceParentDist(
    center: PositionedVertex, 
    parentMap: Map<PositionedVertex, {parent: PositionedVertex, edge: PositionedEdge}[]>, 
    stretchFactor: number,
    strength: number = 0.3) {

    // list of vertices in prev-next order per layer
    let layerVertices = new Map<number, PositionedVertex[]>();
    let cx = center.x ?? 0;
    let cy = center.y ?? 0;
    let cz = center.z ?? 0;


    force.initialize = function(nodes: PositionedVertex[]) {
        layerVertices = new Map();
        for (const v of nodes) {
            if (v.data instanceof Hole || v.data instanceof Support) continue;
            const list = layerVertices.get(v.data.layer) ?? [];
            list.push(v);
            layerVertices.set(v.data.layer, list);
        }
    };
    let adjustmentCount = 0;
    function force(alpha: number) {
        adjustmentCount = 0;
        for (const v of parentMap.keys()) {
            if (v.data instanceof Hole || v.data instanceof Support) continue;
            if (v.x === undefined || v.y === undefined) continue;
            const connections = parentMap.get(v)!;
            let distParentMax = 0;
            let edgeLength = 0;
            for(const con of connections) {
                const {parent, edge} = con;
                if(parent.x === undefined || parent.y === undefined) continue;
                const distParent = (parent.x??0 - cx)*(parent.x??0 - cx) + (parent.y??0 - cy)*(parent.y??0 - cy);
                if (distParent > distParentMax) {
                    distParentMax = distParent;
                    edgeLength = edge.data.length;
                }
            }

            if (distParentMax == 0)
                continue;

            const angleSelf = Math.atan2(v.y - cy, v.x - cx);
            const distSelf = (v.x - cx)*(v.x - cx) + (v.y - cy)*(v.y - cy);


            //if(v.data.id == "AAAAAA01321304050")
                //console.log(Math.sqrt(distSelf) - Math.sqrt(distParentMin), edgeLength, v)

            if (distSelf < distParentMax) {
                adjustmentCount++
                console.log(Math.sqrt(distSelf) - Math.sqrt(distParentMax), edgeLength, v)

                const targetDist = Math.sqrt(distParentMax) + edgeLength * stretchFactor;
                const targetX = cx + targetDist * Math.cos(angleSelf);
                const targetY = cy + targetDist * Math.sin(angleSelf);

                v.vx = (v.vx ?? 0) + (targetX - v.x) * strength * alpha;
                v.vy = (v.vy ?? 0) + (targetY - v.y) * strength * alpha;

            }
        }
        if (adjustmentCount > 0) console.log(`parentDist: adjusted ${adjustmentCount} vertices, alpha=${alpha}, strength=${strength}`);
    }

    return force;
}


// Normalise an angle to [-PI, PI]
function normaliseAngle(a: number): number {
    while (a > Math.PI)  a -= 2 * Math.PI;
    while (a < -Math.PI) a += 2 * Math.PI;
    return a;
}