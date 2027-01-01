"use client";

import { useEffect } from "react";

/**
 * Renders a floating "VIEW" cursor that fades in whenever the pointer is
 * over an element with the `.project-link` class. Mount once near the
 * root of the desktop layout.
 */
export function ViewCursor() {
  useEffect(() => {
    const style = document.createElement("style");
    style.id = "view-cursor-style";
    style.textContent = `
      #view-cursor {
        position: fixed; top: 0; left: 0;
        width: 90px; height: 90px;
        border-radius: 50%;
        pointer-events: none;
        z-index: 9997;
        transform: translate(-50%, -50%);
        display: flex; align-items: center; justify-content: center;
        background: var(--cursor-bg);
        backdrop-filter: blur(4px);
        border: 1.5px solid var(--cursor-border-color);
        opacity: 0;
        transition: opacity 0.3s ease;
      }
      #view-cursor span { font-size: 9px; font-weight: 700; letter-spacing: 0.2em; text-transform: uppercase; color: var(--cursor-text-color); }
    `;
    document.head.appendChild(style);
    const cursor = document.createElement("div");
    cursor.id = "view-cursor";
    cursor.innerHTML = "<span>VIEW</span>";
    document.body.appendChild(cursor);

    let mouseX = 0,
      mouseY = 0,
      curX = -300,
      curY = -300,
      rafId: number,
      initialized = false;

    const onMove = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (!initialized) {
        curX = mouseX - 80;
        curY = mouseY + 60;
        initialized = true;
      }
      cursor.style.opacity = !!(e.target as Element).closest(".project-link") ? "1" : "0";
    };

    const animate = () => {
      curX += (mouseX - curX) * 0.03;
      curY += (mouseY - curY) * 0.03;
      cursor.style.left = curX + "px";
      cursor.style.top = curY + "px";
      rafId = requestAnimationFrame(animate);
    };

    document.addEventListener("mousemove", onMove);
    rafId = requestAnimationFrame(animate);

    return () => {
      document.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(rafId);
      cursor.remove();
      style.remove();
    };
  }, []);

  return null;
}