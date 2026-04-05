import { decoder, OmWriteError, encoder } from "./common.js";

/**
 * Utility class for parsing values from an ArrayBuffer.
 */
export class ReadStream {
	private readonly view: DataView;
	private readonly uint8Array: Uint8Array;
	public offset: number;

	public constructor(buffer: ArrayBuffer) {
		this.view = new DataView(buffer);
		this.uint8Array = new Uint8Array(buffer);
		this.offset = 0;
	}

	public readInt8() { const value = this.view.getInt8(this.offset); this.offset += 1; return value; }
	public readUint8() { const value = this.view.getUint8(this.offset); this.offset += 1; return value; }
	public readInt16() { const value = this.view.getInt16(this.offset, true); this.offset += 2; return value; }
	public readUint16() { const value = this.view.getUint16(this.offset, true); this.offset += 2; return value; }
	public readInt32() { const value = this.view.getInt32(this.offset, true); this.offset += 4; return value; }
	public readUint32() { const value = this.view.getUint32(this.offset, true); this.offset += 4; return value; }
	public readBigInt64() { const value = this.view.getBigInt64(this.offset, true); this.offset += 8; return value; }
	public readBigUint64() { const value = this.view.getBigUint64(this.offset, true); this.offset += 8; return value; }

	public readString(length?: number) {
		length = length === void 0 ? this.readUint8() : length;
		const strArray = this.uint8Array.subarray(this.offset, this.offset + length);
		this.offset += length;
		return decoder.decode(strArray);
	}
}

/**
 * Utility class for writing values to an ArrayBuffer.
 */
export class WriteStream {
	public readonly buffer: ArrayBuffer;
	private readonly view: DataView;
	private readonly uint8Array: Uint8Array;
	public offset: number;

	public constructor() {
		this.buffer = new ArrayBuffer(0, { maxByteLength: 16 * 1024 * 1024 });
		this.view = new DataView(this.buffer);
		this.uint8Array = new Uint8Array(this.buffer);
		this.offset = 0;
	}

	private grow(size: number) {
		this.buffer.resize(this.buffer.byteLength + size);
	}

	public writeInt8(value: number) { this.grow(1); this.view.setInt8(this.offset, value); this.offset += 1; return value; }
	public writeUint8(value: number) { this.grow(1); this.view.setUint8(this.offset, value); this.offset += 1; return value; }
	public writeInt16(value: number) { this.grow(2); this.view.setInt16(this.offset, value, true); this.offset += 2; return value; }
	public writeUint16(value: number) { this.grow(2); this.view.setUint16(this.offset, value, true); this.offset += 2; return value; }
	public writeInt32(value: number) { this.grow(4); this.view.setInt32(this.offset, value, true); this.offset += 4; return value; }
	public writeUint32(value: number) { this.grow(4); this.view.setUint32(this.offset, value, true); this.offset += 4; return value; }
	public writeBigInt64(value: bigint) { this.grow(8); this.view.setBigInt64(this.offset, value, true); this.offset += 8; return value; }
	public writeBigUint64(value: bigint) { this.grow(8); this.view.setBigUint64(this.offset, value, true); this.offset += 8; return value; }

	public writeString(value: string, length?: number) {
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
