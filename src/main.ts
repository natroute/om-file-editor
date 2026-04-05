import { ReadStream, WriteStream } from './stream.js';
import { solution0, puzzle0 } from './samples.js';
import { OmReadError } from './common.js';
import { decodePuzzle, encodePuzzle } from './puzzle.js';

console.log(new Uint8Array(puzzle0).buffer);

try {
	const puzzle = decodePuzzle(new Uint8Array(puzzle0).buffer);
	console.log(puzzle);
	console.log(encodePuzzle(puzzle));
}
catch (e) {
	if (e instanceof OmReadError) {
		console.error(e.offset);
	}
	throw e;
}