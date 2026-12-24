/**
 * Independently calculated A1 digest oracles. Values were generated with
 * Python hashlib.sha256 over the contract-specified ASCII canonical preimages,
 * not with modifier-assets production code. Keep this fixture inert.
 */
export const independentDigestVectors = {
  unicodeEmptyNotes: {
    content: { content_version: 1, label: "A\u0001é😀\ud800", notes: [], outputs_by_direction: { "1": { raw_x: 0, raw_y: 255 }, "5": { raw_x: 90, raw_y: 150 } }, symmetry_mode: "MIRROR_HORIZONTAL" } as const,
    content_sha256: "40271700d9e9cdee9564fc82eb0b7c5866c2026850ab6711a9a2edb8ea84ed63",
    raw_projection_sha256: "667438384777181b1306b878e2d42626cd569172bfe57c66970baa9b87a7d0f6"
  },
  absentNotes: {
    content: { content_version: 1, label: "A", outputs_by_direction: {}, symmetry_mode: "NONE" } as const,
    content_sha256: "6d7ce47e766ff999834969c0c5f444d9019f6021a079ea627971ba6fe8c7a23b",
    raw_projection_sha256: "4ac7334b27e91f88699627d4c4294b8a4a98ec1760263b843661846ca89c1606"
  },
  emptyNotes: {
    content: { content_version: 1, label: "A", notes: [], outputs_by_direction: {}, symmetry_mode: "NONE" } as const,
    content_sha256: "9d71fdea8ea448a84422f4cbd6ad2aa5eabeb5da39682208d0108fded7951c47",
    raw_projection_sha256: "4ac7334b27e91f88699627d4c4294b8a4a98ec1760263b843661846ca89c1606"
  }
} as const;
