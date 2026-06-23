export function showOverlay(overlay: HTMLElement) {
    overlay.classList.remove("hidden");
    document.body.classList.add("no-scroll");
}

export function hideOverlay(overlay: HTMLElement) {
    overlay.classList.add("hidden");
    document.body.classList.remove("no-scroll");
    overlay.setAttribute("shownTutorial", "true");
    if(overlay)
        overlay.innerHTML = "Generating...";
}

export function setupTutorial() {
    const wrap = document.getElementById("overlay");
    if (!wrap) return;
    const wrapRect = wrap.getBoundingClientRect();

    const tutLbls = document.getElementsByClassName("tut-text");
    for(const tut of tutLbls) {
        const elem = (tut as HTMLElement)
        const target = elem.dataset.target;
        const targetElem = document.getElementById(target??"");
        if (!targetElem) 
            continue;
        const targetRect = targetElem.getBoundingClientRect();
        const selfRect = elem.getBoundingClientRect();
        let offsetX = 0;
        let offsetY = 0;
        if(elem.classList.contains("left-top")) {
            offsetX = -wrapRect.left + targetRect.left - selfRect.width/4;
            offsetY = wrapRect.bottom - targetRect.top;
            
            elem.style.setProperty("--left", `calc(${offsetX}px - 1em)`);
            elem.style.setProperty("--top", `calc(${offsetY}px + 1.8em)`);
        }
        if(elem.classList.contains("right-top")) {
            offsetX = -wrapRect.left + targetRect.left -selfRect.width*0.75 + targetRect.width;
            offsetY = wrapRect.bottom - targetRect.top;
            
            elem.style.setProperty("--left", `calc(${offsetX}px + 1.5em)`);
            elem.style.setProperty("--top", `calc(${offsetY}px + 0.4em)`);
        }
        if(elem.classList.contains("right-bot")) {
            offsetX = -wrapRect.left + targetRect.left - selfRect.width/2;
            offsetY = -wrapRect.top + targetRect.top + targetRect.height;
            
            elem.style.setProperty("--left", `calc(${offsetX}px + 3em)`);
            elem.style.setProperty("--top", `calc(${offsetY}px + 1.1em)`);
        }
    }
}