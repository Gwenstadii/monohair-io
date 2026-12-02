import argparse
import gzip
import struct
import sys
from pathlib import Path

import numpy as np


def export(root, output):
    sys.path.insert(0, str(root))
    from hair_ops import io
    from hair_ops.preview import _display_curves

    asset = root / 'assets' / 'big_wavy1'
    source, offsets = io.read_hair(asset / 'connected_strands.hair')
    head, triangles = io.read_obj(asset / 'bust_long_tsfm.obj')
    ids = np.flatnonzero(np.diff(offsets) >= 2)
    points, starts = _display_curves(source, offsets, ids, None)
    head = io.working(head).astype('<f4')
    center = (points.min(0) + points.max(0)) / 2
    points -= center
    head -= center
    origin = points.min(0)
    step = np.maximum(points.max(0) - origin, 1e-8) / 65535
    counts = np.diff(starts)
    assert counts.max() <= 65535
    packed = np.clip(np.rint((points - origin) / step), 0, 65535).astype('<u2')
    with output.open('wb') as file:
        with gzip.GzipFile(filename='', fileobj=file, mode='wb', compresslevel=6, mtime=0) as stream:
            stream.write(struct.pack('<4s4I6f', b'MHP1', len(ids), len(points), len(head), triangles.size, *origin, *step))
            stream.write(counts.astype('<u2').tobytes())
            stream.write(packed.tobytes())
            stream.write(head.tobytes())
            stream.write(triangles.astype('<u4').tobytes())
    print(f'{len(ids):,} strands; {len(points):,} vertices; {output.stat().st_size:,} bytes')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('repro_root', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    export(args.repro_root.resolve(), args.output)
