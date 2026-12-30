"""Independent ZIP/Parquet verification; run with uv run python (PyArrow required)."""
from datetime import datetime
from io import BytesIO
from pathlib import Path
import hashlib
import json
import os
import sys
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED
import pyarrow as pa
import pyarrow.parquet as pq

path = Path(sys.argv[1] if len(sys.argv) > 1 else 'docs/fixtures/example-v6.coffeeos')
output = Path(os.environ.get('TEST_BACKUP_DIR', '.cache/backups'))
with ZipFile(path) as archive:
    assert sorted(archive.namelist()) == ['beans.parquet', 'brew_sessions.parquet', 'manifest.json']
    assert all(info.compress_type == ZIP_STORED for info in archive.infolist())
    entries = {name: archive.read(name) for name in archive.namelist()}
manifest = json.loads(entries['manifest.json'])
tables = {}
for spec in manifest['tables']:
    raw = entries[spec['path']]
    assert len(raw) == spec['byte_length']
    assert hashlib.sha256(raw).hexdigest() == spec['sha256']
    file = pq.ParquetFile(BytesIO(raw))
    table = file.read()
    assert table.num_rows == spec['row_count']
    print(spec['name'], file.schema)
    tables[spec['name']] = {row['id']: row for row in table.to_pylist()}
    for field in table.schema:
        assert field.nullable
        if field.name in ['created_at', 'brewed_at', 'archived_at', 'updated_at']:
            assert field.type == pa.timestamp('us')
        elif field.name.endswith('_date'):
            assert field.type == pa.date32()
        elif field.name in ['dose_g', 'water_g', 'temp_c', 'grind_um', 'yield_g', 'tds_pct', 'extraction_pct']:
            assert field.type == pa.float64()
        else:
            assert field.type == pa.string()
beans, sessions = tables['beans'], tables['brew_sessions']
assert len(beans) == 3 and len(sessions) == 2
assert beans['portable']['created_at'] == datetime(2026, 10, 25, 10, 20, 30, 123456)
assert beans['no-sessions']['created_at'] == datetime(2026, 9, 1, 0, 0, 0, 1)
assert beans['portable']['name'] == '咖啡 ☕'
assert beans['portable']['photo_jpeg'] is None
photo = next(b['photo_webp'] for b in beans.values() if b['name'] == 'Photo')
assert photo.startswith('data:image/webp;base64,')
if manifest['format_version'] >= 5:
    # Schema 3 appends archived_at; the example archives only its bean without sessions.
    assert manifest['data_schema_version'] == manifest['format_version'] - 2 and manifest['photo_encoding'] == 'jpeg-webp-v1'
    # Copy the lists: the archives generated below reuse this manifest.
    columns = {t['name']: list(t['columns']) for t in manifest['tables']}
    if manifest['format_version'] == 6:
        # Schema 4 appends updated_at to both tables. Imported records have no known edit time.
        for table in tables:
            assert columns[table].pop() == {'name': 'updated_at', 'logical_type': 'timestamp_us_utc', 'nullable': True}
        assert {b['id'] for b in beans.values() if b['updated_at'] is None} == {'portable'}
        assert all(isinstance(b['updated_at'], datetime) for b in beans.values() if b['id'] != 'portable')
        assert all(s['updated_at'] is None for s in sessions.values())
    assert columns['beans'][-1] == {'name': 'archived_at', 'logical_type': 'timestamp_us_utc', 'nullable': True}
    assert isinstance(beans['no-sessions']['archived_at'], datetime)
    assert all(b['archived_at'] is None for b in beans.values() if b['id'] != 'no-sessions')
else:
    assert manifest['format_version'] == 4 and manifest['data_schema_version'] == 2
    assert all('archived_at' not in b for b in beans.values())
import base64
image = base64.b64decode(photo.split(',')[1], validate=True)
assert len(image) <= 100_000 and image[:4] == b'RIFF' and image[8:12] == b'WEBP'
precise = sessions['precise']
assert precise['brewed_at'] == datetime(2026, 10, 25, 10, 21, 30, 654321)
assert precise['dose_g'] == 18.123456789012345
assert precise['tds_pct'] == 1.4300000000000002
assert precise['extraction_pct'] == 19.999999999999996
assert precise['water_g'] == 0 and precise['temp_c'] is None
assert precise['time_str'] == '' and sessions['sparse']['time_str'] is None
assert precise['comment'] == 'Line 1\n行 2 ☕' and sessions['sparse']['comment'] == ''
output.mkdir(parents=True, exist_ok=True)
with ZipFile(output / 'python-deflate.zip', 'w', compression=ZIP_DEFLATED) as archive:
    for name, raw in entries.items():
        archive.writestr(name, raw)
print('PASS independent Python ZIP/PyArrow counts, SHA256, physical/logical schemas, microseconds, binary64, Unicode, nulls, and photos; wrote DEFLATE repack')
roundtrip_path = output / 'roundtrip.coffeeos'
if roundtrip_path.exists():
    import struct
    with ZipFile(roundtrip_path) as restored:
        for name in ['beans', 'brew_sessions']:
            rows = pq.read_table(BytesIO(restored.read(name + '.parquet'))).to_pylist()
            original = tables[name]
            assert set(original) == {row['id'] for row in rows}
            for row in rows:
                for field, value in row.items():
                    expected = original[row['id']][field]
                    if isinstance(value, float):
                        assert struct.pack('>d', value) == struct.pack('>d', expected), (name, row['id'], field)
                    else:
                        assert value == expected, (name, row['id'], field, value, expected)
    print('PASS independent exact restored archive comparison for every field, microsecond timestamp and binary64 bit pattern')


# Valid ZIP, manifest and checksums around one Parquet defect each exercise staging. The
# browser first unpacks every archive, then expects the message named here. "control" goes
# through the same rewriting without a defect and must be accepted.
from copy import deepcopy
invalid_dir = output / 'invalid'
invalid_dir.mkdir(parents=True, exist_ok=True)
VALUES = '{table} file contains invalid values or duplicate IDs'
SCHEMA = '{table} Parquet schema does not match'
reasons = {}
def invalid_archive(label, table_name, mutate, reason):
    reasons[label] = reason and reason.format(table=table_name)
    files = dict(entries)
    table = pq.read_table(BytesIO(files[table_name + '.parquet']))
    table = mutate(table)
    output = BytesIO()
    pq.write_table(table, output)
    raw = output.getvalue()
    files[table_name + '.parquet'] = raw
    info = deepcopy(manifest)
    spec = next(t for t in info['tables'] if t['name'] == table_name)
    spec.update(byte_length=len(raw), row_count=table.num_rows, sha256=hashlib.sha256(raw).hexdigest())
    files['manifest.json'] = json.dumps(info, ensure_ascii=False).encode('utf-8')
    with ZipFile(invalid_dir / (label + '.coffeeos'), 'w', compression=ZIP_STORED) as z:
        for name, data in files.items():
            z.writestr(name, data)
def replace_first(table, name, value):
    values = table[name].to_pylist()
    values[0] = value
    return table.set_column(table.schema.get_field_index(name), table.schema.field(name), pa.array(values, type=table.schema.field(name).type))
invalid_archive('control', 'beans', lambda t: t, None)
invalid_archive('orphan', 'brew_sessions', lambda t: replace_first(t, 'bean_id', 'missing'), 'sessions refer to missing beans')
invalid_archive('null-id', 'beans', lambda t: replace_first(t, 'id', None), VALUES)
invalid_archive('blank-id', 'beans', lambda t: replace_first(t, 'id', '  '), VALUES)
invalid_archive('blank-name', 'beans', lambda t: replace_first(t, 'name', '\t '), 'cannot contain only whitespace')
invalid_archive('duplicate-id', 'beans', lambda t: pa.concat_tables([t, t.slice(0, 1)]), VALUES)
invalid_archive('null-time', 'brew_sessions', lambda t: replace_first(t, 'brewed_at', None), VALUES)
invalid_archive('nan', 'brew_sessions', lambda t: replace_first(t, 'dose_g', float('nan')), VALUES)
invalid_archive('infinity', 'brew_sessions', lambda t: replace_first(t, 'water_g', float('inf')), VALUES)
invalid_archive('bad-photo', 'beans', lambda t: replace_first(t, 'photo_jpeg', 'data:image/jpeg;base64,/9j/aaaa'), 'invalid JPEG photo')
invalid_archive('bad-webp', 'beans', lambda t: replace_first(t, 'photo_webp', 'data:image/webp;base64,AAAA'), 'invalid WebP photo')
invalid_archive('wrong-actual-type', 'brew_sessions', lambda t: t.set_column(t.schema.get_field_index('dose_g'), 'dose_g', t['dose_g'].cast(pa.float32())), SCHEMA)
invalid_archive('year-10000', 'brew_sessions', lambda t: t.set_column(t.schema.get_field_index('brewed_at'), 'brewed_at', pa.array([253402300800000000] + [0] * (t.num_rows - 1), type=pa.timestamp('us'))), VALUES)
if manifest['format_version'] >= 5:
    invalid_archive('archived-year-10000', 'beans', lambda t: t.set_column(t.schema.get_field_index('archived_at'), 'archived_at', pa.array([253402300800000000] + [None] * (t.num_rows - 1), type=pa.timestamp('us'))), VALUES)
if manifest['format_version'] == 6:
    for name in tables:
        invalid_archive('edited-year-10000-' + name, name, lambda t: t.set_column(t.schema.get_field_index('updated_at'), 'updated_at', pa.array([253402300800000000] + [None] * (t.num_rows - 1), type=pa.timestamp('us'))), VALUES)
        # Both tables belong to one schema: dropping the column from one is not format 5.
        invalid_archive('mixed-schema-' + name, name, lambda t: t.drop_columns(['updated_at']), 'different backup versions')
(invalid_dir / 'reasons.json').write_text(json.dumps(reasons))
print('Generated independently written invalid Parquet archives for browser staging checks')

