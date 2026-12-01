import { get, set, del, createStore } from "idb-keyval";

/**
 * IndexedDB storage for image blobs. Zustand keeps only metadata;
 * blobs are referenced by unique id.
 */

const imageStore = createStore("simple-pixelator-images", "blobs");

const inputKey = (id: string) => `input:${id}`;
const outputKey = (id: string) => `output:${id}`;

export function saveInputBlob(id: string, blob: Blob): Promise<void> {
  return set(inputKey(id), blob, imageStore);
}

export function getInputBlob(id: string): Promise<Blob | undefined> {
  return get<Blob>(inputKey(id), imageStore);
}

export function deleteInputBlob(id: string): Promise<void> {
  return del(inputKey(id), imageStore);
}

export function saveOutputBlob(id: string, blob: Blob): Promise<void> {
  return set(outputKey(id), blob, imageStore);
}

export function getOutputBlob(id: string): Promise<Blob | undefined> {
  return get<Blob>(outputKey(id), imageStore);
}

export function deleteOutputBlob(id: string): Promise<void> {
  return del(outputKey(id), imageStore);
}