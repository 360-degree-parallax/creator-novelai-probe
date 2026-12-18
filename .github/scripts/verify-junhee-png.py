"""Validate one bounded, opaque/private provider result without dependencies or logging image data."""
import base64
import binascii
import pathlib
import struct
import sys
import zlib

MAX_PNG = 8_388_608
MAX_B64 = 4 * ((MAX_PNG + 2) // 3)
SIGNATURE = b'\x89PNG\r\n\x1a\n'

def clean_png(encoded):
    if not 64 <= len(encoded) <= MAX_B64:
        raise ValueError('invalid input size')
    try:
        raw = base64.b64decode(encoded, validate=True)
    except binascii.Error:
        raise ValueError('invalid encoding') from None
    if len(raw) > MAX_PNG or not raw.startswith(SIGNATURE):
        raise ValueError('not PNG')
    exact = 0
    chunks = []
    filtered = []
    pos = 8
    mode = 0  # expect IHDR, then optional metadata, then IDAT(s), then IEND
    image_data_closed = False
    while pos + 12 <= len(raw):
        size = struct.unpack_from('>I', raw, pos)[0]
        kind = raw[pos+4:pos+8]
        end = pos + size + 12
        if end > len(raw) or not kind.isalpha() or kind[2] & 32:
            raise ValueError('invalid PNG chunk')
        data = raw[pos+8:end-4]
        if zlib.crc32(kind+data) != struct.unpack_from('>I', raw, end-4)[0]:
            raise ValueError('PNG checksum')
        if kind == b'IHDR':
            if mode or size != 13:
                raise ValueError('invalid PNG IHDR')
            width, height, depth, color, compression, filtering, interlace = struct.unpack('>IIBBBBB', data)
            if (width,height,depth,compression,filtering,interlace) != (1024,1024,8,0,0,0) or color not in (2,6):
                raise ValueError('unsupported PNG profile')
            row_stride = width * (3 if color == 2 else 4) + 1
            exact = row_stride * height
            mode = 1
            chunks.append(raw[pos:end])
        elif not mode:
            raise ValueError('IHDR required first')
        elif kind == b'IDAT':
            if image_data_closed:
                raise ValueError('discontinuous PNG data')
            mode = 2
            filtered.append(data)
            chunks.append(raw[pos:end])
        elif kind == b'IEND':
            if mode != 2 or size or end != len(raw):
                raise ValueError('invalid PNG end')
            chunks.append(raw[pos:end])
            mode = 3
            break
        else:
            image_data_closed |= mode == 2
            if kind in (b'acTL',b'fcTL',b'fdAT'):
                raise ValueError('animated PNG')
            if kind == b'tRNS':
                if mode != 1 or color != 2 or size != 6 or any(v > 255 for v in struct.unpack('>HHH',data)):
                    raise ValueError('invalid transparent color')
                if any(c[4:8] == kind for c in chunks):
                    raise ValueError('duplicate color marker')
                chunks.append(raw[pos:end])
            elif kind == b'PLTE':
                if mode != 1 or not 3 <= size <= 768 or size % 3:
                    raise ValueError('malformed pixel palette')
            elif kind in (b'sRGB',b'gAMA',b'cHRM'):
                allowed_sizes = {b'sRGB':1,b'gAMA':4,b'cHRM':32}
                if mode != 1 or size != allowed_sizes[kind] or any(c[4:8] == kind for c in chunks):
                    raise ValueError('malformed color marker')
                if (kind == b'sRGB' and data[0] > 3) or (kind == b'gAMA' and int.from_bytes(data,'big') == 0):
                    raise ValueError('malformed color marker')
                chunks.append(raw[pos:end])
            elif not (kind[0] & 32):
                raise ValueError('unrecognized critical PNG chunk')
            # Other ancillary chunks (including complete prompt/comment metadata) are stripped.
        pos = end
    if mode != 3:
        raise ValueError('PNG incomplete')
    z = zlib.decompressobj()
    image = z.decompress(b''.join(filtered), exact + 1)
    if len(image) != exact or not z.eof or z.unused_data or z.unconsumed_tail:
        raise ValueError('invalid full PNG stream')
    if any(v>4 for v in image[::row_stride]):
        raise ValueError('invalid PNG row filter')
    return SIGNATURE + b''.join(chunks)


def main():
    source, destination = map(pathlib.Path, sys.argv[1:3])
    with source.open('rb') as stream:
        raw = stream.read(MAX_B64 + 1)
    cleaned = clean_png(raw)
    with destination.open('xb') as output:
        output.write(cleaned)


if __name__ == '__main__':
    try:
        main()
    except (OSError,ValueError,zlib.error):
        print('PNG not delivered; do not repeat generation.', file=sys.stderr)
        sys.exit(1)
