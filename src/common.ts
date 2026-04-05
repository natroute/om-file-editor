export type Vec2i = { x: number, y: number };

/**
 * @param entries Iterable of key-value pairs.
 * @returns A tuple containing:
 *  - A `Map<K, V>` constructed from the entries.
 *  - A `Map<V, K>` where keys and values are inverted.
 *
 * If multiple entries share the same value, later keys will overwrite earlier ones in the inverted map.
 */
export function doubleMap<K, V>(entries: Iterable<readonly [K, V]>) {
	const normal = new Map<K, V>(entries);
	const inverted = new Map<V, K>();
	for (const [key, value] of entries) {
		inverted.set(value, key);
	}
	return [normal, inverted] as const;
}

export class OmReadError extends Error {
	offset: number;

	constructor(offset: number, ...params: Parameters<typeof Error>) {
		super(...params);

		if ((Error as any).captureStackTrace) {
			(Error as any).captureStackTrace(this, OmReadError);
		}

		this.offset = offset;
		this.name = 'OmReadError';
	}
}

export class OmWriteError extends Error {
	offset: number;

	constructor(offset: number, ...params: Parameters<typeof Error>) {
		super(...params);

		if ((Error as any).captureStackTrace) {
			(Error as any).captureStackTrace(this, OmReadError);
		}

		this.offset = offset;
		this.name = 'OmWriteError';
	}
}

export const decoder = new TextDecoder('utf-8');
export const encoder = new TextEncoder();

