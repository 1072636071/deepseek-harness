/**
 * Compaction threshold settings row, node half. The empty apply exists so the
 * package holds a Loader row the client module system serves the browser half
 * for; it is discovered through exports["./client"] and the package.json
 * dsh.client declaration. The `compaction-threshold` namespace the row edits is
 * registered by the Host threshold policy service, so this package registers no
 * namespace of its own.
 */

/** Host plugin body — no host-side behavior for this surface plugin. */
export function apply(): void {}
