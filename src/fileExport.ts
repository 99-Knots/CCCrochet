import { svgNamespace, drawSingleSymbol } from './rendering/renderPattern.ts';
import * as CG from './domain/CrochetGraph.ts'

import { jsPDF } from 'jspdf';
import 'svg2pdf.js';


export function copySVG(svg: SVGSVGElement) {
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svg);
    navigator.clipboard.writeText(svgString)
    .catch(err => {
        console.error('Error copying text: ', err);
    });
}

export function downloadSVG(svg: SVGSVGElement) {
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svg);

    const blob = new Blob([svgString], {type: "text/plain"});
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "Coral-Pattern.svg";
    link.click();
    URL.revokeObjectURL(link.href);
}

export async function createPDF(svg: SVGSVGElement, pattern: CG.Pattern, isRighthanded: boolean) {
    const doc = new jsPDF("portrait", "mm", "a4");
    const margin = 20;
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const svgWidth = svg.viewBox.baseVal.width;
    const svgHeight = svg.viewBox.baseVal.height;
    const scale = (pageWidth- 2*margin) / svgWidth;
    doc.setFontSize(40);
    doc.text("Coral pattern", margin, margin);

    const svgClone = svg.cloneNode(true) as SVGSVGElement;
    const g = svgClone.querySelector("g");
    if(g)
        g.removeAttribute("transform");
    const flipOffset = isRighthanded ? svgWidth*scale : 0;
    await doc.svg(svgClone, {x: margin + flipOffset, y: 20, width: svgWidth*scale, height: svgHeight*scale});

    let y = 20 + svgHeight*scale;
    
    doc.setFontSize(10);
    const symbolSize = 8;
    const symbols = Array.from(pattern.usedStitches.values());
    for(const symbol of symbols) {
        const svgElem = drawSingleSymbol(symbol.stitch, symbol.modifier);
        const symWidth = svgElem.viewBox.baseVal.width;
        const symHeight = svgElem.viewBox.baseVal.height;
        const symScale = symbolSize/symHeight;
        svgElem.setAttribute("preserveAspectRatio", "none");
        await doc.svg(svgElem, {x: 20, y: y-symbolSize/2, width: symWidth*symScale, height: symHeight*symScale});
        const name = symbol.stitch.symbol?.name.en;
        if(name)
            doc.text(": " + symbol.modifier.symbol.name.en + " " + name, 20+10, y);
        y += symbolSize;
        if(y + margin > pageHeight) {
            doc.addPage();
            y = margin;
        }
    }
    doc.text("Stitches may appear stretched in the chart!\nThe blue line indicates the flow of the stitches.", 20, y);

    doc.save("coralPattern.pdf");
}


export function createSVG() {
    const svgElem = document.createElementNS(svgNamespace, "svg");
    svgElem.setAttribute("viewBox", "-50 -50 100 100");
    svgElem.setAttribute("fill", "none");
    //svgElem.setAttribute("stroke", "black");
    svgElem.setAttribute("stroke-width", "2");
    return svgElem;
}