import { expect, type Locator } from "@playwright/test";

/** Le navigateur reçoit de vrais PointerEvents synthétiques : le drag de
 * Motion et le drag natif de Griotte parcourent leur logique habituelle.
 * Ce n'est pas une simulation matérielle du pincement d'un iPhone. */
export async function dragLeft(surface: Locator, end: "pointerup" | "pointercancel" | "second-touch") {
  await expect(surface).toHaveCSS("touch-action", "pan-y pinch-zoom");
  await surface.scrollIntoViewIfNeeded();
  // La carte peut terminer son entrée CSS : mesurer sa position finale.
  await expect.poll(() => surface.evaluate(element => element.getAnimations().every(animation =>
    animation.playState !== "running" || !Number.isFinite(Number(animation.effect?.getComputedTiming().endTime)),
  ))).toBe(true);
  const box = (await surface.boundingBox())!;
  const point = {
    bubbles: true,
    pointerType: "touch",
    pointerId: 31,
    isPrimary: true,
    button: 0,
    buttons: 1,
    clientX: Math.round(box.x + box.width * 0.8),
    clientY: Math.round(box.y + Math.min(box.height / 2, 60)),
  };
  const moved = { ...point, clientX: point.clientX - 160, button: -1 };
  await surface.dispatchEvent("pointerdown", point);
  await surface.dispatchEvent("pointermove", moved);
  // Motion lit le déplacement à la prochaine animation frame : ne pas
  // envoyer la fin avant d'avoir observé la carte effectivement déplacée.
  await expect.poll(async () => (await surface.boundingBox())!.x).toBeLessThan(box.x - 20);
  if (end === "second-touch") {
    const other = { ...point, pointerId: 32, isPrimary: false, clientX: point.clientX + 30 };
    await surface.dispatchEvent("pointerdown", other);
    // La première pression se termine mais un autre doigt a participé.
    await surface.dispatchEvent("pointerup", { ...moved, button: 0, buttons: 0 });
    await surface.dispatchEvent("pointerup", { ...other, buttons: 0 });
  } else {
    await surface.dispatchEvent(end, { ...moved, button: 0, buttons: 0 });
  }
  if (end !== "pointerup") {
    await expect.poll(async () => Math.abs((await surface.boundingBox())!.x - box.x)).toBeLessThan(3);
  }
}
