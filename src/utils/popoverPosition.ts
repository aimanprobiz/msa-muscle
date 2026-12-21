export interface PopoverRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface PopoverTargetRect extends PopoverRect {
  bottom: number;
}

export interface PopoverPlacement {
  top: number;
  left: number;
  placement: 'above' | 'below';
}

export function computePopoverPlacement(
  container: PopoverRect,
  target: PopoverTargetRect,
  options?: {
    minHorizontalMargin?: number;
    flipThresholdPx?: number;
    gapPx?: number;
  }
): PopoverPlacement {
  const minMargin = options?.minHorizontalMargin ?? 56;
  const flipThreshold = options?.flipThresholdPx ?? 64;
  const gap = options?.gapPx ?? 8;

  const rawCenterX = target.left - container.left + target.width / 2;
  const clampedLeft = Math.max(
    minMargin,
    Math.min(rawCenterX, Math.max(minMargin, container.width - minMargin))
  );

  const relativeTop = target.top - container.top;
  const relativeBottom = target.bottom - container.top;

  if (relativeTop < flipThreshold) {
    return {
      top: Math.max(8, relativeBottom + gap),
      left: clampedLeft,
      placement: 'below',
    };
  }

  return {
    top: Math.max(8, relativeTop - gap),
    left: clampedLeft,
    placement: 'above',
  };
}
