import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import * as Dialog from "@radix-ui/react-dialog";

import { useAppStore } from "@/stores/useAppStore";
import { getInputBlob, getOutputBlob } from "@/features/images/imageStorage";
import { useDownloads } from "@/features/images/useDownloads";
import { useBlobUrl } from "./../tray/useBlobUrl";

const MAX_ZOOM = 100;
const ZOOM_STEP = 1.25;
const PAN_KEY_STEP = 48;
const IMAGE_PADDING = 16;

type Point = {
  x: number;
  y: number;
};

type ImageSize = {
  width: number;
  height: number;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

/**
 * Constrain image movement so it cannot be moved
 * completely outside the viewer.
 */
function clampPan(
  position: Point,
  zoom: number,
  imageSize: ImageSize,
  viewportSize: ImageSize,
): Point {
  const maxX = Math.max(
    0,
    (imageSize.width * zoom - viewportSize.width) / 2,
  );

  const maxY = Math.max(
    0,
    (imageSize.height * zoom - viewportSize.height) / 2,
  );

  return {
    x: clamp(position.x, -maxX, maxX),
    y: clamp(position.y, -maxY, maxY),
  };
}

/** Full-size image viewer with zoom and pan controls. */
export function GalleryModal() {
  const selectedImageId = useAppStore((state) => state.selectedImageId);
  const selectedImageKind = useAppStore((state) => state.selectedImageKind);
  const inputImages = useAppStore((state) => state.inputImages);
  const outputImages = useAppStore((state) => state.outputImages);
  const openGallery = useAppStore((state) => state.openGallery);
  const closeGallery = useAppStore((state) => state.closeGallery);

  const { downloadOne } = useDownloads();

  const viewportRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);

  // Track active touch pointers.
  const touchPointersRef = useRef<Map<number, Point>>(new Map());

  // Store the initial state of a pinch gesture.
  const pinchRef = useRef<{
    pointerIds: [number, number];
    startDistance: number;
    startZoomFactor: number;
    startPan: Point;
    startMidpoint: Point;
  } | null>(null);

  // User's zoom relative to the automatically calculated fit scale.
  const [zoomFactor, setZoomFactor] = useState(1);

  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });

  const [imageSize, setImageSize] = useState<ImageSize>({
    width: 0,
    height: 0,
  });

  const [viewportSize, setViewportSize] = useState<ImageSize>({
    width: 0,
    height: 0,
  });

  const [isDragging, setIsDragging] = useState(false);

  const images = selectedImageKind === "output" ? outputImages : inputImages;

  const index = images.findIndex((image) => image.id === selectedImageId);
  const current = index >= 0 ? images[index] : null;
  const isOpen = Boolean(current);

  const url = useBlobUrl(
    () =>
      selectedImageKind === "output"
        ? getOutputBlob(selectedImageId ?? "")
        : getInputBlob(selectedImageId ?? ""),
    `${selectedImageKind}:${selectedImageId}`,
  );

  /**
   * Calculate the initial zoom needed to fit the image
   * inside the available viewer dimensions.
   *
   * Unlike the previous implementation, this can also
   * enlarge small images beyond their original dimensions.
   */
  const fitScale = useMemo(() => {
    if (
      imageSize.width <= 0 ||
      imageSize.height <= 0 ||
      viewportSize.width <= 0 ||
      viewportSize.height <= 0
    ) {
      return 1;
    }

    const availableWidth = Math.max(
      1,
      viewportSize.width - IMAGE_PADDING,
    );

    const availableHeight = Math.max(
      1,
      viewportSize.height - IMAGE_PADDING,
    );

    return Math.min(
      MAX_ZOOM,
      availableWidth / imageSize.width,
      availableHeight / imageSize.height,
    );
  }, [imageSize, viewportSize]);

  // Actual zoom relative to the original image dimensions.
  const zoom = fitScale * zoomFactor;

  // Maximum relative zoom factor while keeping actual zoom <= 800x.
  const maxZoomFactor = MAX_ZOOM / fitScale;

  /**
   * Constrain the image position using the current
   * image dimensions, viewport dimensions and zoom.
   */
  const constrainPan = useCallback(
    (position: Point, scale: number) => {
      return clampPan(position, scale, imageSize, viewportSize);
    },
    [imageSize, viewportSize],
  );

  /**
   * Change zoom while keeping the selected anchor point
   * at the same screen position.
   *
   * anchor is measured relative to the viewer's centre.
   * An anchor of { x: 0, y: 0 } means zoom towards the centre.
   */
  const zoomToFactor = useCallback(
    (nextFactor: number, anchor: Point = { x: 0, y: 0 }) => {
      const newFactor = clamp(nextFactor, 1, maxZoomFactor);

      const oldZoom = zoom;
      const newZoom = fitScale * newFactor;

      // Calculate the zoom ratio.
      const ratio = oldZoom > 0 ? newZoom / oldZoom : 1;

      setPan((currentPan) => {
        /**
         * Cursor-anchored zoom calculation:
         *
         * Keep the image coordinate currently underneath
         * the anchor at the same screen position.
         */
        const nextPosition = {
          x: anchor.x - (anchor.x - currentPan.x) * ratio,
          y: anchor.y - (anchor.y - currentPan.y) * ratio,
        };

        // Prevent the image from disappearing outside the viewer.
        return constrainPan(nextPosition, newZoom);
      });

      setZoomFactor(newFactor);
    },
    [constrainPan, fitScale, maxZoomFactor, zoom],
  );

  /** Zoom in or out by a multiplier. */
  const zoomBy = useCallback(
    (factor: number, anchor: Point = { x: 0, y: 0 }) => {
      zoomToFactor(zoomFactor * factor, anchor);
    },
    [zoomFactor, zoomToFactor],
  );

  /** Move the image by a specified number of screen pixels. */
  const panBy = useCallback(
    (dx: number, dy: number) => {
      setPan((position) =>
        constrainPan(
          {
            x: position.x + dx,
            y: position.y + dy,
          },
          zoom,
        ),
      );
    },
    [constrainPan, zoom],
  );

  /** Reset to fit-to-modal zoom and the original position. */
  const resetView = useCallback(() => {
    setZoomFactor(1);
    setPan({ x: 0, y: 0 });
  }, []);

  /** Navigate between images in the current tray. */
  const step = useCallback(
    (delta: number) => {
      if (!current || images.length < 2 || !selectedImageKind) return;

      const next = (index + delta + images.length) % images.length;

      openGallery(images[next].id, selectedImageKind);
    },
    [current, images, index, openGallery, selectedImageKind],
  );

  /**
   * Measure original image dimensions and
   * available viewer dimensions.
   */
  const measureImage = useCallback(() => {
    const image = imageRef.current;
    const viewport = viewportRef.current;

    if (image && image.naturalWidth > 0 && image.naturalHeight > 0) {
      setImageSize({
        width: image.naturalWidth,
        height: image.naturalHeight,
      });
    }

    if (viewport) {
      setViewportSize({
        width: viewport.clientWidth,
        height: viewport.clientHeight,
      });
    }
  }, []);

  /**
   * Reset zoom and position whenever another image is selected
   * or the gallery is opened.
   */
  useEffect(() => {
    if (!isOpen) return;

    setZoomFactor(1);
    setPan({ x: 0, y: 0 });
    setImageSize({ width: 0, height: 0 });

    dragRef.current = null;
    setIsDragging(false);
  }, [isOpen, selectedImageId, selectedImageKind]);

  /**
   * Observe viewer resizing and recalculate fit scale.
   */
  useEffect(() => {
    const viewport = viewportRef.current;

    if (!isOpen || !viewport) return;

    if (typeof ResizeObserver === "undefined") {
      measureImage();
      return;
    }

    const observer = new ResizeObserver(measureImage);

    observer.observe(viewport);
    measureImage();

    return () => observer.disconnect();
  }, [isOpen, url, measureImage]);

  /**
   * Keep the image within the viewer after zooming,
   * changing fit scale or resizing the modal.
   */
  useEffect(() => {
    setPan((position) => constrainPan(position, zoom));
  }, [constrainPan, zoom]);

  /**
   * Zoom using the mouse wheel.
   *
   * The cursor position is converted into coordinates
   * relative to the centre of the image viewer.
   */
  const handleWheel = useCallback(
    (event: ReactWheelEvent<HTMLDivElement>) => {
      //event.preventDefault();

      if (event.deltaY === 0) return;

      const rect = event.currentTarget.getBoundingClientRect();

      const anchor = {
        x: event.clientX - rect.left - rect.width / 2,
        y: event.clientY - rect.top - rect.height / 2,
      };

      const factor = Math.pow(1.15, -event.deltaY / 100);

      zoomBy(factor, anchor);
    },
    [zoomBy],
  );

  /** Start dragging or pinching the image. */
  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      // Ignore clicks on navigation buttons.
      if (
        event.target instanceof Element &&
        event.target.closest("button")
      ) {
        return;
      }

      // Touch interaction.
      if (event.pointerType === "touch") {
        event.currentTarget.setPointerCapture(event.pointerId);

        touchPointersRef.current.set(event.pointerId, {
          x: event.clientX,
          y: event.clientY,
        });

        const pointers = Array.from(
          touchPointersRef.current.entries(),
        ).slice(0, 2);

        // Two fingers detected: start pinch gesture.
        if (pointers.length === 2) {
          const [[id1, p1], [id2, p2]] = pointers;

          const rect = event.currentTarget.getBoundingClientRect();

          const midpoint = {
            x: (p1.x + p2.x) / 2 - rect.left - rect.width / 2,
            y: (p1.y + p2.y) / 2 - rect.top - rect.height / 2,
          };

          const distance = Math.hypot(
            p2.x - p1.x,
            p2.y - p1.y,
          );

          pinchRef.current = {
            pointerIds: [id1, id2],
            startDistance: Math.max(distance, 1),
            startZoomFactor: zoomFactor,
            startPan: { ...pan },
            startMidpoint: midpoint,
          };

          // Stop any existing single-finger dragging.
          dragRef.current = null;
          setIsDragging(true);

          return;
        }

        // One-finger dragging is only allowed when zoomed in.
        if (zoomFactor > 1) {
          dragRef.current = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            startPanX: pan.x,
            startPanY: pan.y,
          };

          setIsDragging(true);
        }

        return;
      }

      // Mouse / pen dragging.
      if (zoomFactor <= 1 || event.button !== 0) return;

      event.currentTarget.setPointerCapture(event.pointerId);

      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
      };

      setIsDragging(true);
    },
    [pan, zoomFactor],
  );

  /** Update image position while dragging or pinching. */
  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      // Handle pinch gestures.
      if (pinchRef.current) {
        const pinch = pinchRef.current;

        if (!pinch.pointerIds.includes(event.pointerId)) return;

        touchPointersRef.current.set(event.pointerId, {
          x: event.clientX,
          y: event.clientY,
        });

        const p1 = touchPointersRef.current.get(
          pinch.pointerIds[0],
        );

        const p2 = touchPointersRef.current.get(
          pinch.pointerIds[1],
        );

        if (!p1 || !p2) return;

        const rect = event.currentTarget.getBoundingClientRect();

        // Current distance between fingers.
        const distance = Math.hypot(
          p2.x - p1.x,
          p2.y - p1.y,
        );

        // Current midpoint relative to the viewer centre.
        const midpoint = {
          x: (p1.x + p2.x) / 2 - rect.left - rect.width / 2,
          y: (p1.y + p2.y) / 2 - rect.top - rect.height / 2,
        };

        // Calculate new zoom factor.
        const newZoomFactor = clamp(
          pinch.startZoomFactor *
          (distance / pinch.startDistance),
          1,
          maxZoomFactor,
        );

        const newZoom = fitScale * newZoomFactor;

        // Preserve the image point underneath the pinch midpoint.
        const ratio =
          pinch.startZoomFactor > 0
            ? newZoomFactor / pinch.startZoomFactor
            : 1;

        const nextPan = {
          x:
            midpoint.x -
            (pinch.startMidpoint.x - pinch.startPan.x) * ratio,

          y:
            midpoint.y -
            (pinch.startMidpoint.y - pinch.startPan.y) * ratio,
        };

        setZoomFactor(newZoomFactor);
        setPan(constrainPan(nextPan, newZoom));

        return;
      }

      // Handle normal single-pointer dragging.
      const drag = dragRef.current;

      if (!drag || drag.pointerId !== event.pointerId) return;

      const nextPosition = {
        x: drag.startPanX + event.clientX - drag.startX,
        y: drag.startPanY + event.clientY - drag.startY,
      };

      setPan(constrainPan(nextPosition, zoom));
    },
    [constrainPan, fitScale, maxZoomFactor, zoom],
  );

  /** Finish dragging or pinching. */
  const finishDragging = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      // Remove the released touch pointer.
      if (event.pointerType === "touch") {
        touchPointersRef.current.delete(event.pointerId);
      }

      // A finger involved in the pinch has been released.
      if (
        pinchRef.current?.pointerIds.includes(event.pointerId)
      ) {
        pinchRef.current = null;

        // Continue with single-finger dragging if another finger
        // remains on the screen and the image is zoomed in.
        const remainingPointer = Array.from(
          touchPointersRef.current.entries(),
        )[0];

        if (remainingPointer && zoomFactor > 1) {
          const [pointerId, position] = remainingPointer;

          dragRef.current = {
            pointerId,
            startX: position.x,
            startY: position.y,
            startPanX: pan.x,
            startPanY: pan.y,
          };

          setIsDragging(true);
        } else {
          dragRef.current = null;
          setIsDragging(false);
        }
      } else if (dragRef.current?.pointerId === event.pointerId) {
        dragRef.current = null;
        setIsDragging(false);
      }

      // Release pointer capture.
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    },
    [pan, zoomFactor],
  );

  /** Keyboard shortcuts. */
  useEffect(() => {
    if (!current) return;

    const handler = (event: KeyboardEvent) => {
      // Do not intercept shortcuts while typing in an input.
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName))
      ) {
        return;
      }

      if (event.altKey || event.ctrlKey || event.metaKey) return;

      const key = event.key.toLowerCase();

      // Previous / next image.
      if (key === "arrowleft") {
        event.preventDefault();
        step(-1);
        return;
      }

      if (key === "arrowright") {
        event.preventDefault();
        step(1);
        return;
      }

      // Move the image using WASD.
      switch (key) {
        case "w":
          event.preventDefault();
          panBy(0, -PAN_KEY_STEP);
          return;

        case "a":
          event.preventDefault();
          panBy(-PAN_KEY_STEP, 0);
          return;

        case "s":
          event.preventDefault();
          panBy(0, PAN_KEY_STEP);
          return;

        case "d":
          event.preventDefault();
          panBy(PAN_KEY_STEP, 0);
          return;
      }

      // Zoom in.
      if (
        event.key === "+" ||
        event.key === "=" ||
        event.code === "NumpadAdd"
      ) {
        event.preventDefault();
        zoomBy(ZOOM_STEP);
        return;
      }

      // Zoom out.
      if (
        event.key === "-" ||
        event.key === "_" ||
        event.code === "NumpadSubtract"
      ) {
        event.preventDefault();
        zoomBy(1 / ZOOM_STEP);
      }
    };

    window.addEventListener("keydown", handler);

    return () => window.removeEventListener("keydown", handler);
  }, [current, panBy, step, zoomBy]);

  const isOutput = selectedImageKind === "output";

  const subtitle = current
    ? isOutput && "pixelWidth" in current
      ? `${current.pixelWidth}×${current.pixelHeight} pixels → ${current.width}×${current.height} px`
      : `${current.width}×${current.height} px`
    : "";

  const zoomLabel =
    zoom >= 100
      ? zoom.toFixed(0)
      : zoom >= 10
        ? zoom.toFixed(1)
        : zoom.toFixed(2);

  const canZoomOut = zoomFactor > 1.001;
  const canZoomIn = zoom < MAX_ZOOM - 0.001;

  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(open) => !open && closeGallery()}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm" />

        <Dialog.Content className="fixed inset-2 z-50 flex flex-col rounded-xl border border-white/10 bg-surface-raised p-3 sm:inset-6 sm:p-4">

          {/* Modal header */}
          <div className="flex items-center justify-between gap-3 pb-3">
            <div className="min-w-0">
              <Dialog.Title className="text-sm font-semibold">
                {current?.fileName ?? ""}
              </Dialog.Title>

              <Dialog.Description className="text-xs text-ink-faint">
                {subtitle}
                {images.length > 1 && ` · ${index + 1} of ${images.length}`}
              </Dialog.Description>
            </div>

            <div className="flex shrink-0 items-center gap-2 flex-col min-[475px]:flex-row">
              {/* Zoom controls */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Zoom out"
                  title="Zoom out (-)"
                  className="btn-secondary px-2.5 py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-40"
                  onClick={() => zoomBy(1 / ZOOM_STEP)}
                  disabled={!canZoomOut}
                >
                  −
                </button>

                <span
                  className="min-w-[2rem] text-center text-xs tabular-nums text-ink-faint"
                  aria-live="polite"
                >
                  {zoomLabel}×
                </span>

                <button
                  type="button"
                  aria-label="Zoom in"
                  title="Zoom in (+)"
                  className="btn-secondary px-2.5 py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-40"
                  onClick={() => zoomBy(ZOOM_STEP)}
                  disabled={!canZoomIn}
                >
                  +
                </button>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Reset zoom and position"
                  title="Reset to fit-to-modal"
                  className="btn-secondary px-3 py-1.5 text-xs"
                  onClick={resetView}
                  disabled={zoomFactor === 1 && pan.x === 0 && pan.y === 0}
                >
                  Reset
                </button>
                {isOutput && current && (
                  <button
                    type="button"
                    className="btn-secondary px-3 py-1.5 text-xs"
                    onClick={() => void downloadOne(current.id)}
                  >
                    ⬇️
                  </button>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Dialog.Close
                className="btn-ghost p-2"
                aria-label="Close gallery"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden
                >
                  <path
                    d="M4 4L12 12M12 4L4 12"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              </Dialog.Close>
            </div>
          </div>

          {/* Image viewer */}
          <div
            ref={viewportRef}
            className={`checkerboard relative min-h-0 flex-1 overflow-hidden rounded-lg touch-none ${zoomFactor > 1
              ? isDragging
                ? "cursor-grabbing"
                : "cursor-grab"
              : ""
              }`}
            onWheel={handleWheel}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDragging}
            onPointerCancel={finishDragging}
            onLostPointerCapture={() => {
              dragRef.current = null;
              pinchRef.current = null;
              touchPointersRef.current.clear();
              setIsDragging(false);
            }}
          >
            {url && (
              <img
                ref={imageRef}
                src={url}
                alt={current?.fileName ?? ""}
                draggable={false}
                onLoad={measureImage}
                className={`pointer-events-none absolute left-1/2 top-1/2 select-none ${isOutput ? "pixelated" : ""
                  }`}
                style={{
                  width: imageSize.width || undefined,
                  height: imageSize.height || undefined,
                  maxWidth: "none",
                  maxHeight: "none",
                  visibility:
                    imageSize.width > 0 && viewportSize.width > 0
                      ? "visible"
                      : "hidden",
                  transform: `translate(-50%, -50%) translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: "center center",
                }}
              />
            )}

            {/* Previous / next buttons */}
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous image"
                  className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/60 p-2.5 text-white hover:bg-black/80"
                  onClick={() => step(-1)}
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden
                  >
                    <path
                      d="M10 3L5 8L10 13"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>

                <button
                  type="button"
                  aria-label="Next image"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/60 p-2.5 text-white hover:bg-black/80"
                  onClick={() => step(1)}
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden
                  >
                    <path
                      d="M6 3L11 8L6 13"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}