(function () {
    'use strict';

    const puzzle0 = [3, 0, 0, 0, 17, 66, 76, 65, 90, 69, 68, 32, 38, 32, 67, 79, 78, 70, 85, 83, 69, 68, 135, 0, 177, 17, 1, 0, 16, 1, 15, 127, 216, 23, 0, 0, 0, 0, 1, 0, 0, 0, 3, 0, 0, 0, 10, 0, 0, 2, 255, 1, 5, 1, 255, 2, 0, 0, 0, 1, 255, 1, 0, 0, 1, 0, 0, 1, 255, 1, 0, 0, 0, 5, 0, 0, 0, 4, 255, 1, 4, 0, 1, 12, 0, 0, 6, 0, 255, 6, 1, 255, 5, 0, 0, 0, 14, 255, 1, 0, 1, 1, 0, 0, 0, 255, 1, 0, 0, 1, 255, 1, 0, 1, 0, 0, 1, 255, 1, 0, 0, 1, 0, 0, 0, 1, 1, 1, 1, 3, 0, 0, 0, 0, 0, 5, 76, 97, 114, 103, 101, 249, 2, 9, 83, 109, 97, 108, 108, 87, 105, 100, 101, 251, 254, 9, 83, 109, 97, 108, 108, 87, 105, 100, 101, 2, 0, 0, 0, 251, 2, 253, 3, 1, 0, 0, 0, 0, 0, 253, 253, 0, 253, 1, 0, 0, 0, 0, 0, 2, 0, 0, 0, 2, 3, 1, 1, 0, 0, 0, 5, 253, 0, 1, 0, 0, 0];

    /**
     * @param entries Iterable of key-value pairs.
     * @returns A tuple containing:
     *  - A `Map<K, V>` constructed from the entries.
     *  - A `Map<V, K>` where keys and values are inverted.
     *
     * If multiple entries share the same value, later keys will overwrite earlier ones in the inverted map.
     */
    function doubleMap(entries) {
        const normal = new Map(entries);
        const inverted = new Map();
        for (const [key, value] of entries) {
            inverted.set(value, key);
        }
        return [normal, inverted];
    }
    class OmReadError extends Error {
        offset;
        constructor(offset, ...params) {
            super(...params);
            if (Error.captureStackTrace) {
                Error.captureStackTrace(this, OmReadError);
            }
            this.offset = offset;
            this.name = 'OmReadError';
        }
    }
    class OmWriteError extends Error {
        offset;
        constructor(offset, ...params) {
            super(...params);
            if (Error.captureStackTrace) {
                Error.captureStackTrace(this, OmReadError);
            }
            this.offset = offset;
            this.name = 'OmWriteError';
        }
    }
    const decoder = new TextDecoder('utf-8');
    const encoder = new TextEncoder();

    /**
     * Utility class for parsing values from an ArrayBuffer.
     */
    class ReadStream {
        view;
        uint8Array;
        offset;
        constructor(buffer) {
            this.view = new DataView(buffer);
            this.uint8Array = new Uint8Array(buffer);
            this.offset = 0;
        }
        readInt8() { const value = this.view.getInt8(this.offset); this.offset += 1; return value; }
        readUint8() { const value = this.view.getUint8(this.offset); this.offset += 1; return value; }
        readInt16() { const value = this.view.getInt16(this.offset, true); this.offset += 2; return value; }
        readUint16() { const value = this.view.getUint16(this.offset, true); this.offset += 2; return value; }
        readInt32() { const value = this.view.getInt32(this.offset, true); this.offset += 4; return value; }
        readUint32() { const value = this.view.getUint32(this.offset, true); this.offset += 4; return value; }
        readBigInt64() { const value = this.view.getBigInt64(this.offset, true); this.offset += 8; return value; }
        readBigUint64() { const value = this.view.getBigUint64(this.offset, true); this.offset += 8; return value; }
        readString(length) {
            length = length === void 0 ? this.readUint8() : length;
            const strArray = this.uint8Array.subarray(this.offset, this.offset + length);
            this.offset += length;
            return decoder.decode(strArray);
        }
    }
    /**
     * Utility class for writing values to an ArrayBuffer.
     */
    class WriteStream {
        buffer;
        view;
        uint8Array;
        offset;
        constructor() {
            this.buffer = new ArrayBuffer(0, { maxByteLength: 16 * 1024 * 1024 });
            this.view = new DataView(this.buffer);
            this.uint8Array = new Uint8Array(this.buffer);
            this.offset = 0;
        }
        grow(size) {
            this.buffer.resize(this.buffer.byteLength + size);
        }
        writeInt8(value) { this.grow(1); this.view.setInt8(this.offset, value); this.offset += 1; return value; }
        writeUint8(value) { this.grow(1); this.view.setUint8(this.offset, value); this.offset += 1; return value; }
        writeInt16(value) { this.grow(2); this.view.setInt16(this.offset, value, true); this.offset += 2; return value; }
        writeUint16(value) { this.grow(2); this.view.setUint16(this.offset, value, true); this.offset += 2; return value; }
        writeInt32(value) { this.grow(4); this.view.setInt32(this.offset, value, true); this.offset += 4; return value; }
        writeUint32(value) { this.grow(4); this.view.setUint32(this.offset, value, true); this.offset += 4; return value; }
        writeBigInt64(value) { this.grow(8); this.view.setBigInt64(this.offset, value, true); this.offset += 8; return value; }
        writeBigUint64(value) { this.grow(8); this.view.setBigUint64(this.offset, value, true); this.offset += 8; return value; }
        writeString(value, length) {
            if (length === void 0) {
                length = value.length;
                this.writeUint8(value.length);
            }
            else if (value.length !== length) {
                throw new OmWriteError(this.offset, `attempted to encode string of length ${value.length} with fixed length ${length}`);
            }
            if (length > 255) {
                throw new OmWriteError(this.offset, `string is too large (${length} > 255)`);
            }
            this.grow(length);
            this.uint8Array.set(encoder.encode(value), this.offset);
            this.offset += length;
        }
    }

    const _cabinetAreaTypes = ['small', 'smallWide', 'smallWider', 'medium', 'mediumWide', 'large'];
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
    const cabinetAreaTypes = new Set(_cabinetAreaTypes);
    const [atomTypesEnumToInternal, atomTypesInternalToEnum] = doubleMap(Object.entries(_atomTypesEnumToInternalObj));
    const [pieceTypesEnumToInternal, pieceTypesInternalToEnum] = doubleMap(Object.entries(_pieceTypesEnumToInternalObj));
    function readVec2i(s) {
        return { x: s.readInt8(), y: s.readInt8() };
    }
    function writeVec2i(s, vec) {
        s.writeInt8(vec.x);
        s.writeInt8(vec.y);
    }
    function decodePuzzle(buffer) {
        const stream = new ReadStream(buffer);
        return readPuzzle(stream);
    }
    function readPuzzle(s) {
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
    function encodePuzzle(puzzle) {
        const stream = new WriteStream();
        writePuzzle(stream, puzzle);
        return stream.buffer;
    }
    function writePuzzle(s, puzzle) {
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
    function readAllowedPieces(s) {
        const allowedPieces = new Set();
        let bitfield = s.readUint32();
        for (let i = 0; i < 32; i++) {
            if (bitfield & 1) {
                const type = pieceTypesInternalToEnum.get(i);
                if (type === void 0) {
                    throw new OmReadError(s.offset, `unknown allowed pieces flag ${i}`);
                }
                allowedPieces.add(type);
            }
            bitfield >>= 1;
        }
        return allowedPieces;
    }
    function writeAllowedPieces(s, allowedPieces) {
        let bitfield = 0;
        for (const piece of allowedPieces) {
            bitfield |= 1 << pieceTypesEnumToInternal.get(piece);
        }
        s.writeUint32(bitfield);
    }
    function readMolecules(s) {
        const molecules = [];
        const length = s.readUint32();
        for (let i = 0; i < length; i++) {
            molecules.push({
                atoms: readAtoms(s),
                bonds: readBonds(s)
            });
        }
        return molecules;
    }
    function writeMolecules(s, molecules) {
        s.writeUint32(molecules.length);
        for (const molecule of molecules) {
            writeAtoms(s, molecule.atoms);
            writeBonds(s, molecule.bonds);
        }
    }
    function readAtoms(s) {
        const atoms = [];
        const length = s.readUint32();
        for (let i = 0; i < length; i++) {
            const internal = s.readUint8();
            const type = atomTypesInternalToEnum.get(internal);
            if (type === void 0) {
                throw new OmReadError(s.offset, `unknown atom type ${internal}`);
            }
            atoms.push({ type: type, position: readVec2i(s) });
        }
        return atoms;
    }
    function writeAtoms(s, atoms) {
        s.writeUint32(atoms.length);
        for (const atom of atoms) {
            s.writeUint8(atomTypesEnumToInternal.get(atom.type));
            writeVec2i(s, atom.position);
        }
    }
    function readBonds(s) {
        const bonds = [];
        const length = s.readUint32();
        for (let i = 0; i < length; i++) {
            const bitfield = s.readUint8();
            const position0 = readVec2i(s);
            const position1 = readVec2i(s);
            let bond;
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
    function writeBonds(s, bonds) {
        s.writeUint32(bonds.length);
        for (const bond of bonds) {
            let bitfield;
            if (bond.type === 'single') {
                bitfield = 1;
            }
            else {
                bitfield = ((+bond.components[0] << 1) +
                    (+bond.components[1] << 2) +
                    (+bond.components[2] << 3));
            }
            s.writeUint8(bitfield);
            writeVec2i(s, bond.position0);
            writeVec2i(s, bond.position1);
        }
    }
    function readCabinet(s) {
        if (!s.readUint8()) {
            return null;
        }
        return {
            shrinkLeft: !!s.readUint8(),
            shrinkRight: !!s.readUint8(),
            isolate: !!s.readUint8(),
            areas: readCabinetAreas(s),
            pipes: readCabinetPipes(s),
            decors: readCabinetDecors(s),
        };
    }
    function writeCabinet(s, cabinet) {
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
    function readCabinetAreas(s) {
        const areas = [];
        const length = s.readUint32();
        for (let i = 0; i < length; i++) {
            const position = readVec2i(s);
            const internal = s.readString();
            const type = (internal[0] || '').toLowerCase() + internal.slice(1);
            if (!cabinetAreaTypes.has(type)) {
                throw new OmReadError(s.offset, `unknown cabinet area type ${JSON.stringify(internal)}`);
            }
            areas.push({ type: type, position });
        }
        return areas;
    }
    function writeCabinetAreas(s, areas) {
        s.writeUint32(areas.length);
        for (const area of areas) {
            writeVec2i(s, area.position);
            const type = area.type; // why is this needed?
            s.writeString(type[0].toUpperCase() + type.slice(1));
        }
    }
    function readCabinetPipes(s) {
        const pipes = [];
        const length = s.readUint32();
        for (let i = 0; i < length; i++) {
            const position0 = readVec2i(s);
            const position1 = readVec2i(s);
            const shape = [];
            const length = s.readUint32();
            for (let i = 0; i < length; i++) {
                shape.push(readVec2i(s));
            }
            pipes.push({ position0, position1, shape });
        }
        return pipes;
    }
    function writeCabinetPipes(s, pipes) {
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
    function readCabinetDecors(s) {
        const decors = [];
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
    function writeCabinetDecors(s, decors) {
        s.writeUint32(decors.length);
        for (const decor of decors) {
            writeVec2i(s, decor.position);
            s.writeUint8(decor.unknown0);
            s.writeUint32(decor.unknown1);
        }
    }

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

})();
//# sourceMappingURL=bundle.js.map
