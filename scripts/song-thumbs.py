#!/usr/bin/env python3
"""Make the little thumbnails for the home page's top 5 songs.

Fetches each video's thumbnail from YouTube and redraws it in two tones, white dots on the
songs track's orange, like the covers and the project screenshots. Saves public/songs/<id>.png.

    python3 scripts/song-thumbs.py shs0rAiwsGQ sSYoz0JmnZo ...

The ids are the v= part of each song's link in src/data/site.ts. Needs macOS (it uses sips to
open and shrink the picture); everything else is plain Python.
"""

import struct
import subprocess
import sys
import tempfile
import urllib.request
import zlib
from pathlib import Path

COLOR = (0xFF, 0x8A, 0x3D)  # the songs track's color in src/data/site.ts
WHITE = (0xFF, 0xFF, 0xFF)
DOTS = (160, 90)  # one dot per 2 pixels of the saved 320x180 picture
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
OUT = Path(__file__).resolve().parent.parent / "public" / "songs"


def read_png(path):
    """Decode an 8-bit RGB or RGBA PNG into rows of (r, g, b)."""
    data = Path(path).read_bytes()
    i, idat = 8, b""
    while i < len(data):
        n, kind = struct.unpack(">I4s", data[i : i + 8])
        chunk = data[i + 8 : i + 8 + n]
        if kind == b"IHDR":
            width, height, depth, color_type = struct.unpack(">IIBB", chunk[:10])
        if kind == b"IDAT":
            idat += chunk
        i += 12 + n
    assert depth == 8 and color_type in (2, 6), (depth, color_type)
    bpp = 3 if color_type == 2 else 4
    stride = width * bpp
    raw = zlib.decompress(idat)
    rows, prev, p = [], bytearray(stride), 0
    for _ in range(height):
        kind, line = raw[p], bytearray(raw[p + 1 : p + 1 + stride])
        p += 1 + stride
        for x in range(stride):
            a = line[x - bpp] if x >= bpp else 0
            up = prev[x]
            c = prev[x - bpp] if x >= bpp else 0
            if kind == 1:
                line[x] = (line[x] + a) & 255
            elif kind == 2:
                line[x] = (line[x] + up) & 255
            elif kind == 3:
                line[x] = (line[x] + (a + up) // 2) & 255
            elif kind == 4:
                pa, pb, pc = abs(up - c), abs(a - c), abs(a + up - 2 * c)
                line[x] = (line[x] + (a if pa <= pb and pa <= pc else up if pb <= pc else c)) & 255
        rows.append([tuple(line[x : x + 3]) for x in range(0, stride, bpp)])
        prev = line
    return rows


def write_two_tone(path, rows):
    """Save rows of True (white) / False (color) as a 1-bit PNG."""
    out = bytearray()
    for row in rows:
        out.append(0)
        for x in range(0, len(row), 8):
            byte = 0
            for bit, white in enumerate(row[x : x + 8]):
                byte |= int(white) << (7 - bit)
            out.append(byte)

    def chunk(kind, body):
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body) & 0xFFFFFFFF)

    header = struct.pack(">IIBBBBB", len(rows[0]), len(rows), 1, 3, 0, 0, 0)
    Path(path).write_bytes(
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + chunk(b"PLTE", bytes(COLOR + WHITE))
        + chunk(b"IDAT", zlib.compress(bytes(out), 9))
        + chunk(b"IEND", b"")
    )


def thumb(video, folder):
    jpg, png = folder / f"{video}.jpg", folder / f"{video}.png"
    # mqdefault is 320x180 with no black bars
    urllib.request.urlretrieve(f"https://i.ytimg.com/vi/{video}/mqdefault.jpg", jpg)
    subprocess.run(
        ["sips", "-s", "format", "png", "-z", str(DOTS[1]), str(DOTS[0]), str(jpg), "--out", str(png)],
        check=True,
        capture_output=True,
    )
    light = [[0.2126 * r + 0.7152 * g + 0.0722 * b for r, g, b in row] for row in read_png(png)]
    # stretch each picture's own range, so dark and bright ones both keep some detail
    values = sorted(v for row in light for v in row)
    low, high = values[len(values) // 50], values[-len(values) // 50]
    span = max(1, high - low)
    dots = [
        [(v - low) / span > (BAYER[y % 4][x % 4] + 0.5) / 16 for x, v in enumerate(row)]
        for y, row in enumerate(light)
    ]
    # each dot two pixels across, for sharp dots on high-density screens
    big = [[white for white in row for _ in (0, 1)] for row in dots for _ in (0, 1)]
    OUT.mkdir(parents=True, exist_ok=True)
    write_two_tone(OUT / f"{video}.png", big)
    return OUT / f"{video}.png"


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    with tempfile.TemporaryDirectory() as folder:
        for video in sys.argv[1:]:
            print(thumb(video, Path(folder)))
