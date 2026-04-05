import { Vec2i, doubleMap, OmReadError } from './common.js';
import { ReadStream, WriteStream } from './stream.js';

export type Stats = { [key: number]: number };

export type Solution = {
	puzzleName: string;
	solutionName: string;
	stats: Stats;
	pieces: Piece[];
};

export type Piece =
	| { type: 'arm', value: Arm }
	| { type: 'track', value: Track }
	| { type: 'glyph', value: Glyph };

export type ArmType = typeof _armTypesArray[number];
const _armTypesArray = ['arm1', 'arm2', 'arm3', 'arm6', 'piston', 'ravari', 'baron'] as const;

export type Arm = {
	type: ArmType;
	isPresent: boolean;
	position: Vec2i;
	length: number;
	rotation: number;
	unknown0: number;
	tape: Instruction[];
	index: number;
};

export type Instruction = keyof typeof _instructionsEnumToInternalObj;
const _instructionsEnumToInternalObj = {
	pivotCcw: 'p',
	extend: 'E',
	pivotCw: 'P',
	drop: 'g',
	movePos: 'a',
	rotateCcw: 'r',
	retract: 'e',
	rotateCw: 'R',
	grab: 'G',
	moveNeg: 'A',
	override: 'O',
	reset: 'X',
	repeat: 'C',
	halt: 'B',
};

export type Track = {
	isPresent: boolean;
	position: Vec2i;
	unknown0: [number, number, number, number];
	deltas: Vec2i[];
	unknown1: number;
};

export type GlyphType = typeof _glyphTypes[number];
const _glyphTypes = [
	'bonder',
	'bonderSpeed',
	'unbonder',
	'bonderPrisma',
	'glyphDuplication',
	'glyphProjection',
	'glyphPurification',
	'glyphRejection',
	'glyphDivision',
	'glyphProliferation',
	'glyphLifeAndDeath',
	'glyphUnification',
	'glyphDispersion',
	'glyphMarker',
	'glyphCalcification',
	'glyphDisposal',
	'outStd',
	'outRep',
	'input',
] as const;

export type Glyph = {
	type: GlyphType;
	isPresent: boolean;
	position: Vec2i;
	unknown0: number;
	rotation: number;
	unknown1: number;
	unknown2: number;
	unknown3: number;
};

const armTypes = new Set(_armTypesArray as readonly string[]);
console.log(armTypes);

const [glyphTypesEnumToInternal, glyphTypesInternalToEnum] = doubleMap(
	_glyphTypes
		.map(enum_ => [enum_, enum_.replace(/[A-Z]/g, '-$&').toLowerCase()])
);

const [instructionsEnumToInternal, instructionsInternalToEnum] = doubleMap(
	Object.entries(_instructionsEnumToInternalObj)
);

function readVec2i(s: ReadStream): Vec2i {
	return { x: s.readInt32(), y: s.readInt32() };
}

function writeVec2i(s: WriteStream, value: Vec2i) {
	s.writeInt32(value.x);
	s.writeInt32(value.y);
}

export function decodeSolution(buffer: ArrayBuffer) {
	const stream = new ReadStream(buffer);
	return readSolution(stream);
}

function readSolution(s: ReadStream): Solution {
	const magic = s.readUint32();
	if (magic !== 7) {
		throw new OmReadError(s.offset, `invalid magic number for solution: ${magic} (expected 7)`);
	}

	return {
		puzzleName: s.readString(),
		solutionName: s.readString(),
		stats: readStats(s),
		pieces: readPieces(s),
	};
}

export function encodeSolution(solution: Solution) {
	const stream = new WriteStream();
	writeSolution(stream, solution);
	return stream.buffer;
}

function writeSolution(s: WriteStream, value: Solution) {
	s.writeUint32(7); // magic number

	s.writeString(value.puzzleName);
	s.writeString(value.solutionName);
	writeStats(s, value.stats);
	writePieces(s, value.pieces);
}

function readStats(s: ReadStream): Stats {
	const stats: Stats = {};
	const length = s.readUint32();
	for (let i = 0; i < length; i++) {
		const key = s.readUint32();
		stats[key] = s.readUint32();
	}
	return stats;
}

function writeStats(s: WriteStream, value: Stats) {
	const entries = Object.entries(value);
	s.writeUint32(entries.length);
	for (const [key, value_] of entries) {
		s.writeUint32(+key);
		s.writeUint32(value_);
	}
}

function readPieces(s: ReadStream): Piece[] {
	const pieces: Piece[] = [];
	const length = s.readUint32();
	for (let i = 0; i < length; i++) {
		let piece: Piece;
		const rawType = s.readString();
		if (armTypes.has(rawType)) {
			piece = { type: 'arm', value: readArm(s, rawType as ArmType) };
		}
		else if (glyphTypesInternalToEnum.has(rawType)) {
			piece = { type: 'glyph', value: readGlyph(s, glyphTypesInternalToEnum.get(rawType) as GlyphType) };
		}
		else if (rawType === 'track') {
			piece = { type: 'track', value: readTrack(s) };
		}
		else {
			throw new OmReadError(s.offset, `unknown piece type ${JSON.stringify(rawType)}`);
		}
		pieces.push(piece);
	}
	return pieces;
}

function writePieces(s: WriteStream, pieces: Piece[]) {
	s.writeUint32(pieces.length);
	for (const piece of pieces) {
		switch (piece.type) {
			case 'arm': writeArm(s, piece.value); break;
			case 'glyph': writeGlyph(s, piece.value); break;
			case 'track': writeTrack(s, piece.value); break;
		}
	}
}

function readArm(s: ReadStream, type: ArmType): Arm {
	return {
		type,
		isPresent: !!s.readUint8(),
		position: readVec2i(s),
		length: s.readInt32(),
		rotation: s.readInt32(),
		unknown0: s.readUint32(),
		tape: readTape(s),
		index: s.readUint32(),
	};
}

function writeArm(s: WriteStream, arm: Arm) {
	s.writeString(arm.type);
	s.writeUint8(+arm.isPresent);
	writeVec2i(s, arm.position);
	s.writeInt32(arm.length);
	s.writeInt32(arm.rotation);
	s.writeUint32(arm.unknown0);
	writeTape(s, arm.tape);
	s.writeUint32(arm.index);
}

function readTape(s: ReadStream) {
	const tape: Instruction[] = [];
	const length = s.readUint32();
	for (let i = 0; i < length; i++) {
		const index = s.readUint32();
		const internal = s.readString(1);

		const instruction = instructionsInternalToEnum.get(internal);
		if (instruction === void 0) {
			throw new OmReadError(s.offset, `unknown instruction ${JSON.stringify(internal)}`)
		}
		tape[index] = instruction as Instruction;
	}
	return tape;
}

function writeTape(s: WriteStream, tape: Instruction[]) {
	s.writeUint32(Object.keys(tape).length); // number of non-empty items
	for (const [index, instruction] of tape.entries()) {
		if (instruction === void 0) { continue; }
		const internal = instructionsEnumToInternal.get(instruction)!;
		s.writeUint32(index);
		s.writeString(internal, 1);
	}
}

function readGlyph(s: ReadStream, type: GlyphType): Glyph {
	return {
		type,
		isPresent: !!s.readUint8(),
		position: readVec2i(s),
		unknown0: s.readUint32(),
		rotation: s.readInt32(),
		unknown1: s.readUint32(),
		unknown2: s.readUint32(),
		unknown3: s.readUint32(),
	};
}

function writeGlyph(s: WriteStream, glyph: Glyph) {
	s.writeString(glyphTypesEnumToInternal.get(glyph.type)!);
	s.writeUint8(+glyph.isPresent);
	writeVec2i(s, glyph.position);
	s.writeUint32(glyph.unknown0);
	s.writeInt32(glyph.rotation);
	s.writeUint32(glyph.unknown1);
	s.writeUint32(glyph.unknown2);
	s.writeUint32(glyph.unknown3);
}

function readTrack(s: ReadStream): Track {
	const isPresent = !!s.readUint8();
	const position = readVec2i(s);

	const unknown0: number[] = [];
	for (let i = 0; i < 4; i++) {
		unknown0.push(s.readUint32());
	}

	const deltas = [];
	const length = s.readUint32();
	for (let i = 0; i < length; i++) {
		deltas.push(readVec2i(s));
	}
	
	const unknown1 = s.readUint32();
	
	return { isPresent, position, unknown0: unknown0 as any, deltas, unknown1 };
}

function writeTrack(s: WriteStream, track: Track) {
	s.writeString('track');
	s.writeUint8(+track.isPresent);
	writeVec2i(s, track.position);

	for (const value of track.unknown0) {
		s.writeUint32(value);
	}

	s.writeUint32(track.deltas.length);
	for (const delta of track.deltas) {
		writeVec2i(s, delta);
	}

	s.writeUint32(track.unknown1);
}