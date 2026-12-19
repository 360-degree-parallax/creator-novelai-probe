"""Synthetic-PNG tests for verify-png.py (stdlib only, no network)."""
import base64
import importlib.util
import json
import pathlib
import struct
import subprocess
import sys
import tempfile
import unittest
import zipfile
import zlib
import io

HERE = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location('verify_png', HERE / 'verify-png.py')
vp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(vp)


def chunk(kind, data=b''):
    return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))


def make_png(w=64, h=64, color=2, extra=()):
    bpp = 3 if color == 2 else 4
    rows = b''.join(b'\x00' + bytes(w * bpp) for _ in range(h))
    ihdr = struct.pack('>IIBBBBB', w, h, 8, color, 0, 0, 0)
    out = vp.SIGNATURE + chunk(b'IHDR', ihdr)
    for c in extra:
        out += c
    return out + chunk(b'IDAT', zlib.compress(rows)) + chunk(b'IEND')


class CleanPng(unittest.TestCase):
    def test_accepts_expected_size_and_strips_metadata(self):
        meta = chunk(b'tEXt', b'prompt\x00secret prompt text')
        raw = make_png(64, 96, extra=[meta])
        out = vp.clean_png(raw, 64, 96)
        self.assertNotIn(b'secret', out)
        self.assertNotIn(b'tEXt', out)
        self.assertTrue(out.startswith(vp.SIGNATURE))

    def test_rgba_ok(self):
        vp.clean_png(make_png(64, 64, color=6), 64, 64)

    def test_wrong_dimensions_rejected(self):
        with self.assertRaises(ValueError):
            vp.clean_png(make_png(64, 96), 96, 64)

    def test_bad_crc_rejected(self):
        raw = bytearray(make_png())
        raw[20] ^= 0xFF
        with self.assertRaises(ValueError):
            vp.clean_png(bytes(raw), 64, 64)

    def test_truncated_rejected(self):
        with self.assertRaises(ValueError):
            vp.clean_png(make_png()[:-12], 64, 64)

    def test_not_png_rejected(self):
        with self.assertRaises(ValueError):
            vp.clean_png(b'GIF89a' + bytes(100), 64, 64)

    def test_animated_rejected(self):
        raw = make_png(extra=[chunk(b'acTL', bytes(8))])
        with self.assertRaises(ValueError):
            vp.clean_png(raw, 64, 64)

    def test_size_bound(self):
        with self.assertRaises(ValueError):
            vp.clean_png(vp.SIGNATURE + bytes(vp.MAX_PNG), 64, 64)


class ExtractReply(unittest.TestCase):
    def test_raw_png(self):
        png = make_png()
        self.assertEqual(vp.extract_reply(png), png)

    def test_zip_single_member(self):
        png = make_png()
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as z:
            z.writestr('image_0.png', png)
        self.assertEqual(vp.extract_reply(buf.getvalue()), png)

    def test_zip_two_members_rejected(self):
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, 'w') as z:
            z.writestr('a.png', make_png())
            z.writestr('b.png', make_png())
        with self.assertRaises(ValueError):
            vp.extract_reply(buf.getvalue())

    def test_zip_bad_member_name_rejected(self):
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, 'w') as z:
            z.writestr('../a.png', make_png())
        with self.assertRaises(ValueError):
            vp.extract_reply(buf.getvalue())

    def test_json_envelope(self):
        b64 = base64.b64encode(make_png()).decode()
        self.assertEqual(vp.extract_reply(json.dumps({'images': [b64]}).encode()), make_png())

    def test_json_two_images_rejected(self):
        b64 = base64.b64encode(make_png()).decode()
        with self.assertRaises(ValueError):
            vp.extract_reply(json.dumps({'images': [b64, b64]}).encode())

    def test_tiny_reply_rejected(self):
        with self.assertRaises(ValueError):
            vp.extract_reply(b'x')


class Cli(unittest.TestCase):
    def run_cli(self, data, w, h):
        with tempfile.TemporaryDirectory() as d:
            src, dst = pathlib.Path(d, 'in'), pathlib.Path(d, 'out.png')
            src.write_bytes(data)
            p = subprocess.run([sys.executable, '-I', str(HERE / 'verify-png.py'), str(src), str(dst), str(w), str(h)],
                               capture_output=True, text=True)
            return p, dst.exists()

    def test_ok(self):
        p, exists = self.run_cli(make_png(64, 96), 64, 96)
        self.assertEqual(p.returncode, 0)
        self.assertTrue(exists)

    def test_mismatch_fails_without_output(self):
        p, exists = self.run_cli(make_png(64, 96), 64, 64)
        self.assertEqual(p.returncode, 1)
        self.assertFalse(exists)
        self.assertIn('do not repeat', p.stderr)

    def test_bad_dimension_arg(self):
        p, exists = self.run_cli(make_png(), 'abc', 64)
        self.assertEqual(p.returncode, 1)
        self.assertFalse(exists)


if __name__ == '__main__':
    unittest.main()
