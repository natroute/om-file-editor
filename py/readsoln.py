import struct
import sys
import traceback

def bufread(buf, fmt):
	traceback.print_stack()
	size = struct.calcsize(fmt)
	bts = buf.read(size)
	return struct.unpack(fmt, bts)

def bufwrite(buf, fmt, *dat):
	return buf.write(struct.pack(fmt, *dat))

def bufreadstr(buf):
	ln, = bufread(buf, "<b")
	# print(ln)
	return bufread(buf, "<"+str(ln)+"s")

def bufwritestr(buf, dat):
	bufwrite(buf, "<b", len(dat))
	# print(ln)
	return bufwrite(buf, "<"+str(len(dat))+"s", dat)

class A: pass

class Pos:
	DIR_W: Pos
	DIR_E: Pos
	DIR_NE: Pos
	DIR_SW: Pos
	DIR_NW: Pos
	DIR_SE: Pos

	def __init__(self, x, y):
		self.x = x
		self.y = y

	def __add__(self, other):
		return Pos(self.x+other.x, self.y+other.y)

	def __sub__(self, other):
		return Pos(self.x-other.x, self.y-other.y)

	def __mul__(self, other):
		if isinstance(other, int):
			return Pos(self.x*other, self.y*other)
		raise TypeError

	def __str__(self):
		return f"Pos({self.x}, {self.y})"

	@staticmethod
	def read(buf):
		x, y = bufread(buf, "<ii")
		return Pos(x, y)

	def write(self, buf):
		bufwrite(buf, "<ii", self.x, self.y)

Pos.DIR_W = Pos(-1,0)
Pos.DIR_E = Pos(1,0)
Pos.DIR_NE = Pos(0,1)
Pos.DIR_SW = Pos(0,-1)
Pos.DIR_NW = Pos.DIR_NE+Pos.DIR_W
Pos.DIR_SE = Pos.DIR_SW+Pos.DIR_E

class Tape:
	def __init__(self, syms):
		self.syms = syms #sparse array

	@staticmethod
	def read(buf):
		l, = bufread(buf, "<i")

		syms = {}

		for j in range(l):
			idx, typ = bufread(buf, "<Ic")
			syms[idx] = typ

		return Tape(syms)

	def write(self, buf):
		bufwrite(buf, "<i", len(self.syms.keys()))
		for k,v in self.syms.items():
			bufwrite(buf, "<Ic", k, v)

	def __str__(self):
		return f"Tape({self.syms})"
			
class Arm:
	def __init__(self, type, pos, length, rotation, tape, idx, presentQ=1):
		self.type = type
		self.pos = pos
		self.length = length
		self.rotation = rotation
		self.tape = tape
		self.idx = idx

		self.presentQ = presentQ
		self.p = 0

	@staticmethod
	def read(type, buf):
		presentQ, = bufread(buf, "<b")
		pos = Pos.read(buf)
		l,r,p = bufread(buf, "<iii")
		tape = Tape.read(buf)

		idx, = bufread(buf, "<I")

		arm = Arm(type, pos, l, r, tape, idx, presentQ=presentQ)
		arm.p = p

		return arm

	def write(self, buf):
		bufwritestr(buf, self.type)
		bufwrite(buf, "<b", self.presentQ)
		self.pos.write(buf)
		bufwrite(buf, "<iii", self.length, self.rotation, self.p)
		self.tape.write(buf)
		bufwrite(buf, "<I", self.idx)

	def __str__(self):
		return f"Arm({self.type}, {self.pos}, {self.length}, {self.rotation}, {self.tape}, {self.idx})"

class Track:
	def __init__(self, type, pos, deltas, presentQ=1):
		self.type = type
		self.pos = pos
		self.deltas = deltas

		self.presentQ = presentQ
		self.s = 0
		self.j = b"\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00"

	@staticmethod
	def read(piecetype, buf):
		presentQ, = bufread(buf, "<b")
		pos = Pos.read(buf)

		j, = bufread(buf, "<16s")

		l, = bufread(buf, "<I")
		deltas = []

		for _ in range(l): deltas.append(Pos.read(buf))

		s, = bufread(buf, "<I")

		trk = Track(piecetype, pos, deltas, presentQ=presentQ)

		trk.j = j
		trk.s = s

		return trk

	def write(self, buf):
		bufwritestr(buf, self.type)
		bufwrite(buf, "<b", self.presentQ)
		self.pos.write(buf)
		bufwrite(buf, "<16s", self.j)
		bufwrite(buf, "<I", len(self.deltas))
		for d in self.deltas: d.write(buf)
		bufwrite(buf, "<I", self.s)

	def __str__(self):
		return f"Track({self.type}, {self.j}, {self.pos}, ["+", ".join(str(p) for p in self.deltas)+"])"

class Glyph:
	def __init__(self, type, pos, rotation, presentQ=1, q=1):
		self.type = type
		self.pos = pos
		self.rotation = rotation

		self.presentQ = presentQ
		self.q = q
		self.s = 0
		self.t = 0
		self.u = 0

	def __str__(self):
		return f"Glyph({self.type}, {self.pos}, {self.rotation})"

	@staticmethod
	def read(type, buf):
		presentQ, = bufread(buf, "<b")
		pos = Pos.read(buf)

		q,r,s,t,u, = bufread(buf, "<5i")

		gly = Glyph(type, pos, r, presentQ=presentQ, q=q)

		gly.s = s
		gly.t = t
		gly.u = u

		# print(b, pos, gly.b)

		return gly

	def write(self, buf):
		bufwritestr(buf, self.type)
		bufwrite(buf, "<b", self.presentQ)
		self.pos.write(buf)
		bufwrite(buf, "<5i", self.q, self.rotation, self.s, self.t, self.u)

class Header:
	def __init__(self, magic, puzzlename, solnname=None, steamid=None, dict=None, allowed=None, puzQ=None):
		self.magic = magic
		self.puzzlename = puzzlename
		self.solnname = solnname
		self.steamid = steamid
		self.dict = dict
		self.allowed = allowed
		self.puzQ = puzQ

	def __str__(self):
		if self.magic == 7:
			return f"Header({self.magic}, {self.puzzlename}, solnname={self.solnname}, dict={self.dict})"
		if self.magic == 3:
			return f"Header({self.magic}, {self.puzzlename}, steamid={self.steamid}, allowed={self.allowed}, puzQ={self.puzQ})"
		raise ValueError('magic must be either 3 or 7')

	@staticmethod
	def read(buf):
		magic, = bufread(buf, "<I")
		puzzlename, = bufreadstr(buf)
		if magic == 7:
			solnname, = bufreadstr(buf)
			count, = bufread(buf, "<I")
			
			dt = {}
			for j in range(count):

				tag, val, = bufread(buf, "<II")
				dt[tag] = val

			return Header(magic, puzzlename, solnname=solnname, dict=dt)
		else:
			steamid, = bufread(buf, "<8s")
			
			allowed, = bufread(buf, "<4s")
			# print("Allowed piece flags:", allowed)

			puzQ, = bufread(buf, "<4s")
			# print("Q", puzQ)


			return Header(magic, puzzlename, steamid=steamid, allowed=allowed, puzQ=puzQ)

	def write(self, buf):
		bufwrite(buf, "<I", self.magic)
		bufwritestr(buf, self.puzzlename)

		if self.magic == 7:
			assert self.dict is not None
			bufwritestr(buf, self.solnname)
			bufwrite(buf, "<I", len(self.dict.keys()))
			for k,v in self.dict.items():
				bufwrite(buf, "<II", k, v)

		else:
			bufwrite(buf, self.steamid, "<8s")
			bufwrite(buf, self.allowed, "<4s")
			bufwrite(buf, self.puzQ, "<4s")


class SolutionBody:
	def __init__(self, pieces):
		self.pieces = pieces

	@staticmethod
	def read(buf):
		piecect, = bufread(buf, "<I")

		pieces = []

		for i in range(piecect):
			piecetype, = bufreadstr(solnbuffer)

			if piecetype in [b'arm1', b'arm2', b'arm3', b'arm6', b'piston', b'ravari', b'baron']:
				pieces.append(Arm.read(piecetype, solnbuffer))

			if piecetype == b'track':
				pieces.append(Track.read(piecetype, solnbuffer))

			if piecetype in [	b'bonder',
								b'bonder-speed',
								b'unbonder',
								b'bonder-prisma',
								b'glyph-duplication',
								b'glyph-projection',
								b'glyph-purification',
								b'glyph-rejection',
								b'glyph-division',
								b'glyph-proliferation',
								b'glyph-life-and-death',
								b'glyph-unification',
								b'glyph-dispersion',
								b'glyph-marker',
								b'glyph-calcification',
								b'glyph-disposal',
							    b'out-std',
								b'input'
							]:
				
				pieces.append(Glyph.read(piecetype, solnbuffer))

			if piecetype in [b'pipe']:
				pieces.append(bufread(solnbuffer, "<36s")) #THIS BREAKS THINGS

		return SolutionBody(pieces)

	def write(self, buf):
		bufwrite(buf, "<I", len(self.pieces))
		for p in self.pieces: p.write(buf)

	def __str__(self):
		return "SolutionBody([\n\t"+", \n\t".join(str(p) for p in self.pieces)+"\n])"


path = sys.argv[1]

solnbuffer = open(path, "rb")

print(Header.read(solnbuffer))
print(SolutionBody.read(solnbuffer))

solnbuffer.close()

# solnbuffer = open(path, "wb+")

# Header(7, b'c970295841859855', solnname=b'NEW SOLUTION b=q=0', dict={0: 21, 1: 40, 2: 7, 3: 3}).write(solnbuffer)
# SolutionBody([
# 	Glyph(b'glyph-calcification', Pos(1, 0), 0, b=0, q=0),
# 	Glyph(b'out-std', Pos(1, -1), 0, b=0, q=0),
# 	Arm(b'arm1', Pos(0, 0), 3, 0, Tape({0: b'G', 1: b'R', 2: b'g'}), 0, b=0),
# 	Glyph(b'input', Pos(0, -3), 0, b=0, q=0)
# ]).write(solnbuffer)

# solnbuffer.close()