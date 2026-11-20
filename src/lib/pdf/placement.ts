export type PlacementBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type PagePlacement = {
  /** Draw anchor passed to pdf-lib. */
  x: number;
  y: number;
  /** Draw size before rotation. */
  width: number;
  height: number;
  rotation: 0 | 90 | 180 | 270;
  /** Visible bounding box after rotation. */
  box: PlacementBox;
};

export type PlacementMode = 'fit' | 'stretch';

export function normalizeRotation(value: number): 0 | 90 | 180 | 270 {
  const normalized = ((Math.round(value / 90) * 90) % 360 + 360) % 360;
  return normalized as 0 | 90 | 180 | 270;
}

/**
 * Places a source page inside a box and returns the anchor pdf-lib needs when
 * the page has a non-zero rotation. Rotating with pdf-lib happens around the
 * draw anchor, so the anchor shifts to keep the visible box inside the target.
 *
 * `fit` preserves the source aspect ratio. `stretch` fills the box exactly,
 * which can distort content but matches fixed-size form layouts.
 */
export function placePageInBox({
  box,
  sourceWidth,
  sourceHeight,
  rotation = 0,
  padding = 0,
  mode = 'fit',
}: {
  box: PlacementBox;
  sourceWidth: number;
  sourceHeight: number;
  rotation?: number;
  padding?: number;
  mode?: PlacementMode;
}): PagePlacement {
  const angle = normalizeRotation(rotation);
  const swapped = angle === 90 || angle === 270;
  const displayWidth = Math.max(1, swapped ? sourceHeight : sourceWidth);
  const displayHeight = Math.max(1, swapped ? sourceWidth : sourceHeight);
  const availableWidth = Math.max(1, box.width - padding * 2);
  const availableHeight = Math.max(1, box.height - padding * 2);

  const fitScale = Math.min(availableWidth / displayWidth, availableHeight / displayHeight);
  const boxWidth = mode === 'fit' ? displayWidth * fitScale : availableWidth;
  const boxHeight = mode === 'fit' ? displayHeight * fitScale : availableHeight;
  const offsetX = box.x + (box.width - boxWidth) / 2;
  const offsetY = box.y + (box.height - boxHeight) / 2;
  const visible = { x: offsetX, y: offsetY, width: boxWidth, height: boxHeight };

  switch (angle) {
    case 90:
      return {
        x: offsetX + boxWidth,
        y: offsetY,
        width: boxHeight,
        height: boxWidth,
        rotation: 90,
        box: visible,
      };
    case 180:
      return {
        x: offsetX + boxWidth,
        y: offsetY + boxHeight,
        width: boxWidth,
        height: boxHeight,
        rotation: 180,
        box: visible,
      };
    case 270:
      return {
        x: offsetX,
        y: offsetY + boxHeight,
        width: boxHeight,
        height: boxWidth,
        rotation: 270,
        box: visible,
      };
    default:
      return {
        x: offsetX,
        y: offsetY,
        width: boxWidth,
        height: boxHeight,
        rotation: 0,
        box: visible,
      };
  }
}
