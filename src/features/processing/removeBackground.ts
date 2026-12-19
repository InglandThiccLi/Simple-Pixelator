import type { PixelBuffer } from "@/types/image";
import type { RgbColor } from "@/types/palette";
import { BackgroundRemovalMode } from "@/types/settings";

/** Remove the background from an image using flood fill with tolerance */
export function removeBackground(image: PixelBuffer, mode: BackgroundRemovalMode): PixelBuffer {
    const { width, height, data } = image;
    const out = new Uint8ClampedArray(data);
    const tolerance = 10;

    // Find the most common color in the image to use as the background color
    const colorCount: Record<string, number> = {};
    for (let i = 0; i < data.length; i += 4) {
        const key = `${data[i]},${data[i + 1]},${data[i + 2]}`;
        colorCount[key] = (colorCount[key] || 0) + 1;
    }
    const backgroundColorKey = Object.keys(colorCount).reduce((a, b) => (colorCount[a] > colorCount[b] ? a : b));
    const [r, g, b] = backgroundColorKey.split(",").map(Number);
    const backgroundColor: RgbColor = { r, g, b };

    // If the background color is already transparent, return the original image
    if (backgroundColor.r === 0 && backgroundColor.g === 0 && backgroundColor.b === 0) {
        return image;
    }

    // For connected background removal, we will use a flood fill algorithm to find all connected pixels of the background color and make them transparent. For non-connected background removal, we will simply make all pixels of the background color transparent.
    if (mode === "connected") {
        // Find the first pixel that is the background color to start the flood fill
        let startX = -1;
        let startY = -1;
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const i = (y * width + x) * 4;
                if (
                    Math.abs(data[i] - backgroundColor.r) <= tolerance &&
                    Math.abs(data[i + 1] - backgroundColor.g) <= tolerance &&
                    Math.abs(data[i + 2] - backgroundColor.b) <= tolerance
                ) {
                    startX = x;
                    startY = y;
                    break;
                }
            }
            if (startX !== -1) break;
        }

        if (startX === -1 || startY === -1) {
            // No background color found, return the original image
            return image;
        }

        // Flood fill to find all connected pixels that match the background color.
        const stack: [number, number][] = [[startX, startY]];
        const visited = new Set<number>();
        while (stack.length > 0) {
            const [x, y] = stack.pop()!;
            const index = y * width + x;
            if (visited.has(index)) continue;
            visited.add(index);

            const i = index * 4;
            if (
                Math.abs(data[i] - backgroundColor.r) <= tolerance &&
                Math.abs(data[i + 1] - backgroundColor.g) <= tolerance &&
                Math.abs(data[i + 2] - backgroundColor.b) <= tolerance
            ) {
                // Mark this pixel as transparent in the output image.
                out[i] = data[i];
                out[i + 1] = data[i + 1];
                out[i + 2] = data[i + 2];
                out[i + 3] = 0; // Set alpha to 0

                // Add neighboring pixels to the stack.
                if (x > 0) stack.push([x - 1, y]);
                if (x < width - 1) stack.push([x + 1, y]);
                if (y > 0) stack.push([x, y - 1]);
                if (y < height - 1) stack.push([x, y + 1]);
            } else {
                // Copy non-background pixels to the output image.
                out[i] = data[i];
                out[i + 1] = data[i + 1];
                out[i + 2] = data[i + 2];
                out[i + 3] = data[i + 3];
            }
        }

        return { width: width, height: height, data: out };
    } else {
        // Implementation for non-connected background removal
        for (let i = 0; i < data.length; i += 4) {
            if (
                Math.abs(data[i] - backgroundColor.r) <= tolerance &&
                Math.abs(data[i + 1] - backgroundColor.g) <= tolerance &&
                Math.abs(data[i + 2] - backgroundColor.b) <= tolerance
            ) {
                // Mark this pixel as transparent in the output image.
                out[i] = data[i];
                out[i + 1] = data[i + 1];
                out[i + 2] = data[i + 2];
                out[i + 3] = 0; // Set alpha to 0
            } else {
                // Copy non-background pixels to the output image.
                out[i] = data[i];
                out[i + 1] = data[i + 1];
                out[i + 2] = data[i + 2];
                out[i + 3] = data[i + 3];
            }
        }

        return { width: width, height: height, data: out };
    }
}