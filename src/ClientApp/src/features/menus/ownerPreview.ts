export interface OwnerPreview {
  preview?: true | undefined;
}

export function ownerPreview(search: Record<string, unknown>): OwnerPreview {
  return search["preview"] === true ? { preview: true } : {};
}

export function previewSearch(preview: boolean): OwnerPreview {
  return preview ? { preview: true } : {};
}
