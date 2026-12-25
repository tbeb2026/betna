export function canSubmitOwnerProperty(status: string) {
  return status === "DRAFT";
}

export function ownerPropertySubmitPath(propertyId: string) {
  return `/owner/properties/${encodeURIComponent(propertyId)}/submit`;
}
