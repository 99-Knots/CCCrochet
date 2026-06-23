import { Edge, Vertex } from "../domain/Stitches"


export type PositionedVertex = {
    data: Vertex;
    x?: number;
    y?: number;
    z?: number;
    vx?: number;
    vy?: number;
    vz?: number;
    fx?: number;
    fy?: number;
    fz?: number;
}

export type PositionedEdge = {
    data: Edge,
    source: PositionedVertex,
    target: PositionedVertex
}

export type PositionLayout = {
    positions2D: PositionedVertex[];
    positions3D: PositionedVertex[];
    edges2D: PositionedEdge[];
    edges3D: PositionedEdge[];
}