import { OmReadError, Vec2i, doubleMap } from './common.js';
import { ReadStream, WriteStream } from './stream.js';

export type Puzzle = {
	name: string;
	steamId: bigint;
	allowedPieces: Set<PieceType>;
	unknown0: number;

	reagents: Molecule[];
	products: Molecule[];
	productMultiplier: number; // ?
	cabinet: Cabinet | null;
};

export type Cabinet = {
	shrinkLeft: boolean;
	shrinkRight: boolean;
	isolate: boolean;

	areas: CabinetArea[];
	pipes: CabinetPipe[];
	decors: CabinetDecor[];
};

export type CabinetArea = {
	type: CabinetAreaType;
	position: Vec2i;
};

export type CabinetPipe = {
	position0: Vec2i;
	position1: Vec2i;
	shape: Vec2i[];
};

export type CabinetDecor = {
	position: Vec2i;
	unknown0: number;
	unknown1: number;
}

export type CabinetAreaType = keyof typeof _cabinetAreaTypes;
const _cabinetAreaTypes = ['small', 'smallWide', 'smallWider', 'medium', 'mediumWide', 'large'] as const;

export type PieceType = keyof typeof _pieceTypesEnumToInternalObj;
const _pieceTypesEnumToInternalObj = {
	arm: 0,
	multiarm: 1,
	piston: 2,
	track: 3,
	bonding: 8,
	unbonding: 9,
	multibonding: 10,
	triplex: 11,
	calcification: 12,
	duplication: 13,
	projection: 14,
	purification: 15,
	animismus: 16,
	disposal: 17,
	quintessence: 18,
	rejection: 19,
	division: 20,
	proliferation: 21,
	grabturn: 22,
	drop: 23,
	turnback: 24,
	repeat: 25,
	pivot: 26,
	berlo: 28,
	ravari: 29,
};

export type Molecule = {
	atoms: Atom[];
	bonds: Bond[];
};

export type Atom = {
	type: AtomType;
	position: Vec2i;
};

export type Bond =
	& (
		| { type: 'single' }
		| {
			type: 'triplex';
			components: [boolean, boolean, boolean]
		}
	)
	& {
		position0: Vec2i;
		position1: Vec2i;
	};

export type AtomType = keyof typeof _atomTypesEnumToInternalObj;
const _atomTypesEnumToInternalObj = {
	salt: 1,
	air: 2,
	earth: 3,
	fire: 4,
	water: 5,
	quicksilver: 6,
	gold: 7,
	silver: 8,
	copper: 9,
	iron: 10,
	tin: 11,
	lead: 12,
	vitae: 13,
	mors: 14,
	repMarker: 15,
	quintessence: 16,
};

const cabinetAreaTypes = new Set(_cabinetAreaTypes as readonly string[]);

const [atomTypesEnumToInternal, atomTypesInternalToEnum] = doubleMap(
	Object.entries(_atomTypesEnumToInternalObj)
);

const [pieceTypesEnumToInternal, pieceTypesInternalToEnum] = doubleMap(
	Object.entries(_pieceTypesEnumToInternalObj)
);

function readVec2i(s: ReadStream): Vec2i {
	return { x: s.readInt8(), y: s.readInt8() };
}

function writeVec2i(s: WriteStream, vec: Vec2i) {
	s.writeInt8(vec.x);
	s.writeInt8(vec.y);
}

export function decodePuzzle(buffer: ArrayBuffer) {
	const stream = new ReadStream(buffer);
	return readPuzzle(stream);
}

function readPuzzle(s: ReadStream): Puzzle {
	const magic = s.readUint32();
	if (magic !== 3) {
		throw new OmReadError(s.offset, `invalid magic number for puzzle: ${magic} (expected 3)`);
	}

	return {
		name: s.readString(),
		steamId: s.readBigUint64(),
		allowedPieces: readAllowedPieces(s),
		unknown0: s.readUint32(),

		reagents: readMolecules(s),
		products: readMolecules(s),
		productMultiplier: s.readUint32(),
		cabinet: readCabinet(s),
	};
}

export function encodePuzzle(puzzle: Puzzle) {
	const stream = new WriteStream();
	writePuzzle(stream, puzzle);
	return stream.buffer;
}

function writePuzzle(s: WriteStream, puzzle: Puzzle) {
	s.writeUint32(3); // magic number

	s.writeString(puzzle.name);
	s.writeBigUint64(puzzle.steamId);
	writeAllowedPieces(s, puzzle.allowedPieces);
	s.writeUint32(puzzle.unknown0);

	writeMolecules(s, puzzle.reagents);
	writeMolecules(s, puzzle.products);
	s.writeUint32(puzzle.productMultiplier);
	writeCabinet(s, puzzle.cabinet);
}

function readAllowedPieces(s: ReadStream) {
	const allowedPieces: Set<PieceType> = new Set();
	let bitfield = s.readUint32();
	for (let i = 0; i < 32; i++) {
		if (bitfield & 1) {
			const type = pieceTypesInternalToEnum.get(i);
			if (type === void 0) {
				throw new OmReadError(s.offset, `unknown allowed pieces flag ${i}`);
			}
			allowedPieces.add(type as PieceType);
		}
		bitfield >>= 1;
	}
	return allowedPieces;
}

function writeAllowedPieces(s: WriteStream, allowedPieces: Set<PieceType>) {
	let bitfield = 0;
	for (const piece of allowedPieces) {
		bitfield |= 1 << pieceTypesEnumToInternal.get(piece)!;
	}
	s.writeUint32(bitfield);
}

function readMolecules(s: ReadStream) {
	const molecules: Molecule[] = [];
	const length = s.readUint32();
	for (let i = 0; i < length; i++) {
		molecules.push({
			atoms: readAtoms(s),
			bonds: readBonds(s)
		});
	}
	return molecules;
}

function writeMolecules(s: WriteStream, molecules: Molecule[]) {
	s.writeUint32(molecules.length);
	for (const molecule of molecules) {
		writeAtoms(s, molecule.atoms);
		writeBonds(s, molecule.bonds);
	}
}

function readAtoms(s: ReadStream) {
	const atoms: Atom[] = [];
	const length = s.readUint32();
	for (let i = 0; i < length; i++) {
		const internal = s.readUint8();
		const type = atomTypesInternalToEnum.get(internal);
		if (type === void 0) {
			throw new OmReadError(s.offset, `unknown atom type ${internal}`);
		}

		atoms.push({ type: type as AtomType, position: readVec2i(s) });
	}
	return atoms;
}

function writeAtoms(s: WriteStream, atoms: Atom[]) {
	s.writeUint32(atoms.length);
	for (const atom of atoms) {
		s.writeUint8(atomTypesEnumToInternal.get(atom.type)!);
		writeVec2i(s, atom.position);
	}
}

function readBonds(s: ReadStream) {
	const bonds: Bond[] = [];
	const length = s.readUint32();
	for (let i = 0; i < length; i++) {
		const bitfield = s.readUint8();
		const position0 = readVec2i(s);
		const position1 = readVec2i(s);

		let bond: Bond;

		if (bitfield & 1) {
			if (bitfield !== 1) {
				throw new OmReadError(s.offset, 'invalid bond type bitfield');
			}
			bond = { type: 'single', position0, position1 };
		}
		else {
			bond = {
				type: 'triplex',
				components: [
					!!(bitfield >> 1 & 1),
					!!(bitfield >> 2 & 1),
					!!(bitfield >> 3 & 1),
				],
				position0, position1,
			};
		}

		bonds.push(bond);
	}
	return bonds;
}

function writeBonds(s: WriteStream, bonds: Bond[]) {
	s.writeUint32(bonds.length);
	for (const bond of bonds) {
		let bitfield: number;
		if (bond.type === 'single') {
			bitfield = 1;
		}
		else {
			bitfield = (
				(+bond.components[0] << 1) +
				(+bond.components[1] << 2) +
				(+bond.components[2] << 3)
			);
		}

		s.writeUint8(bitfield);
		writeVec2i(s, bond.position0);
		writeVec2i(s, bond.position1);
	}
}

function readCabinet(s: ReadStream): Cabinet | null {
	if (!s.readUint8()) { return null; }

	return {
		shrinkLeft: !!s.readUint8(),
		shrinkRight: !!s.readUint8(),
		isolate: !!s.readUint8(),
	
		areas: readCabinetAreas(s),
		pipes: readCabinetPipes(s),
		decors: readCabinetDecors(s),
	}
}

function writeCabinet(s: WriteStream, cabinet: Cabinet | null) {
	if (cabinet === null) {
		s.writeUint8(0);
		return;
	}
	s.writeUint8(1);

	s.writeUint8(+cabinet.shrinkLeft);
	s.writeUint8(+cabinet.shrinkRight);
	s.writeUint8(+cabinet.isolate);

	writeCabinetAreas(s, cabinet.areas);
	writeCabinetPipes(s, cabinet.pipes);
	writeCabinetDecors(s, cabinet.decors);
}

function readCabinetAreas(s: ReadStream) {
	const areas: CabinetArea[] = [];
	const length = s.readUint32();
	for (let i = 0; i < length; i++) {
		const position = readVec2i(s);

		const internal = s.readString();
		const type = (internal[0] || '').toLowerCase() + internal.slice(1);
		if (!cabinetAreaTypes.has(type)) {
			throw new OmReadError(s.offset, `unknown cabinet area type ${JSON.stringify(internal)}`);
		}

		areas.push({ type: type as CabinetAreaType, position });
	}
	return areas;
}

function writeCabinetAreas(s: WriteStream, areas: CabinetArea[]) {
	s.writeUint32(areas.length);
	for (const area of areas) {
		writeVec2i(s, area.position);

		const type = area.type as string; // why is this needed?
		s.writeString(type[0].toUpperCase() + type.slice(1));
	}
}

function readCabinetPipes(s: ReadStream) {
	const pipes: CabinetPipe[] = [];
	const length = s.readUint32();
	for (let i = 0; i < length; i++) {
		const position0 = readVec2i(s);
		const position1 = readVec2i(s);

		const shape: Vec2i[] = [];
		const length = s.readUint32();
		for (let i = 0; i < length; i++) {
			shape.push(readVec2i(s));
		}

		pipes.push({ position0, position1, shape });
	}
	return pipes;
}

function writeCabinetPipes(s: WriteStream, pipes: CabinetPipe[]) {
	s.writeUint32(pipes.length);
	for (const pipe of pipes) {
		writeVec2i(s, pipe.position0);
		writeVec2i(s, pipe.position1);

		s.writeUint32(pipe.shape.length);
		for (const pos of pipe.shape) {
			writeVec2i(s, pos);
		}
	}
}

function readCabinetDecors(s: ReadStream) {
	const decors: CabinetDecor[] = [];
	const length = s.readUint32();
	for (let i = 0; i < length; i++) {
		decors.push({
			position: readVec2i(s),
			unknown0: s.readUint8(),
			unknown1: s.readUint32(),
		});
	}
	return decors;
}

function writeCabinetDecors(s: WriteStream, decors: CabinetDecor[]) {
	s.writeUint32(decors.length);
	for (const decor of decors) {
		writeVec2i(s, decor.position);
		s.writeUint8(decor.unknown0);
		s.writeUint32(decor.unknown1);
	}
}