import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(scriptDirectory, '..');
const assetDirectory = path.join(repositoryRoot, 'client/public/assets/relay-v3');
const registryPath = path.join(repositoryRoot, 'ASSET_REGISTRY_V3.json');

const USAGE = {
  archive: 'Storage cabinet skin on the east wall.',
  breaker: 'Breaker cabinet shell, switches, and indicator lamps.',
  bridge: 'Illuminated exterior service bridge.',
  bulkhead: 'Emergency bulkhead housing and lens; hidden when the sconce skin is installed.',
  bulletin: 'Wall-mounted bulletin board in the communications room.',
  chair: 'Chair beside the communications desk.',
  crt: 'CRT workstation display cabinet and replaceable screen plane.',
  desk: 'Communications workstation desktop.',
  door: 'Airlock frame and animated shutter leaf.',
  duct: 'Overhead ventilation duct sections.',
  exterior: 'Exterior beacon, mast, terrain, and distant station shell.',
  flashlight: 'Player-carried flashlight body, emitter, slider, cap, and cells.',
  fixture: 'Tripo industrial fluorescent ceiling fixture with independent tube and diffuser controls.',
  fusebox: 'Replacement breaker cover skin with dynamic reset-order label.',
  internals: 'Tripo breaker interior insert mounted to the inner cover; passive components remain fused.',
  hatch: 'Replacement airlock hatch skin.',
  keyboard: 'Workstation keyboard housing and individually named keys.',
  keycase: 'Replacement keyboard keycap skin.',
  lamp: 'Desk lamp; hidden when the tasklamp skin is installed.',
  ledger: 'Replacement operator logbook skin.',
  locker: 'Equipment locker on the west wall.',
  logbook: 'Operator logbook binding and pages; hidden when the ledger skin is installed.',
  mic: 'Push-to-talk microphone.',
  outpost: 'Distant exterior relay outpost.',
  plate: 'Modular floor plates.',
  porthole: 'Replacement frosted window skin.',
  radio: 'Five-channel HF radio transceiver and replaceable frequency display.',
  ridge: 'Distant exterior terrain ridges.',
  sconce: 'Replacement emergency wall sconce skin.',
  tasklamp: 'Replacement industrial desk lamp skin.',
  torch: 'Replacement handheld flashlight skin.',
  tower: 'Distant exterior communications tower.',
  wall: 'Modular interior wall sections.',
  window: 'Window frame, glass, and rime skin.',
};

function parseGlb(buffer) {
  if (buffer.length < 20) throw new Error('GLB is shorter than its header.');
  if (buffer.readUInt32LE(0) !== 0x46546c67) throw new Error('Invalid GLB magic.');
  if (buffer.readUInt32LE(4) !== 2) throw new Error('Only GLB version 2 is supported.');
  if (buffer.readUInt32LE(8) !== buffer.length) throw new Error('GLB header length does not match file size.');

  let offset = 12;
  let json = null;
  const binaryChunks = [];
  while (offset < buffer.length) {
    if (offset + 8 > buffer.length) throw new Error('Truncated GLB chunk header.');
    const chunkLength = buffer.readUInt32LE(offset);
    const chunkType = buffer.readUInt32LE(offset + 4);
    const dataStart = offset + 8;
    const dataEnd = dataStart + chunkLength;
    if (dataEnd > buffer.length) throw new Error('GLB chunk exceeds file size.');
    if (chunkType === 0x4e4f534a) {
      if (json !== null) throw new Error('GLB contains multiple JSON chunks.');
      json = JSON.parse(buffer.subarray(dataStart, dataEnd).toString('utf8').trim());
    } else if (chunkType === 0x004e4942) {
      binaryChunks.push(buffer.subarray(dataStart, dataEnd));
    }
    offset = dataEnd;
  }
  if (json === null) throw new Error('GLB has no JSON chunk.');
  return { json, binaryChunks };
}

function bufferViewBytes(glb, bufferViewIndex) {
  const view = glb.json.bufferViews?.[bufferViewIndex];
  if (!view) return null;
  const bufferIndex = view.buffer ?? 0;
  if (glb.json.buffers?.[bufferIndex]?.uri) return null;
  const chunk = glb.binaryChunks[bufferIndex];
  if (!chunk) return null;
  const start = view.byteOffset ?? 0;
  const end = start + view.byteLength;
  if (end > chunk.length) throw new Error(`Buffer view ${bufferViewIndex} exceeds its BIN chunk.`);
  return chunk.subarray(start, end);
}

function jpegDimensions(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const startOfFrameMarkers = new Set([
    0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7,
    0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
  ]);
  let offset = 2;
  while (offset < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    while (bytes[offset] === 0xff) offset += 1;
    const marker = bytes[offset++];
    if (marker === 0xd9 || marker === 0xda) return null;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > bytes.length) return null;
    const segmentLength = bytes.readUInt16BE(offset);
    if (segmentLength < 2 || offset + segmentLength > bytes.length) return null;
    if (startOfFrameMarkers.has(marker)) {
      if (segmentLength < 7) return null;
      return { height: bytes.readUInt16BE(offset + 3), width: bytes.readUInt16BE(offset + 5) };
    }
    offset += segmentLength;
  }
  return null;
}

function imageMetadata(bytes, declaredMimeType) {
  const isPng = bytes.length >= 24
    && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    && bytes.toString('ascii', 12, 16) === 'IHDR';
  if (isPng) {
    return {
      mimeType: 'image/png',
      width: bytes.readUInt32BE(16),
      height: bytes.readUInt32BE(20),
    };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    return { mimeType: 'image/jpeg', width: null, height: null, ...jpegDimensions(bytes) };
  }
  return { mimeType: declaredMimeType ?? null, width: null, height: null };
}

function embeddedImages(glb) {
  const images = [];
  for (const [index, image] of (glb.json.images ?? []).entries()) {
    let bytes = null;
    let sourceType = null;
    if (image.bufferView !== undefined) {
      bytes = bufferViewBytes(glb, image.bufferView);
      sourceType = 'bufferView';
    } else if (typeof image.uri === 'string' && image.uri.startsWith('data:')) {
      const match = /^data:([^;,]+);base64,([\s\S]+)$/.exec(image.uri);
      if (match) {
        bytes = Buffer.from(match[2], 'base64');
        sourceType = 'data-uri';
      }
    }
    if (!bytes) continue;
    images.push({
      index,
      name: image.name ?? null,
      sourceType,
      byteLength: bytes.length,
      ...imageMetadata(bytes, image.mimeType),
    });
  }
  return images;
}

function triangleCount(gltf) {
  let triangles = 0;
  for (const mesh of gltf.meshes ?? []) {
    for (const primitive of mesh.primitives ?? []) {
      const mode = primitive.mode ?? 4;
      if (mode !== 4 && mode !== 5 && mode !== 6) continue;
      const accessorIndex = primitive.indices
        ?? primitive.attributes?.POSITION
        ?? Object.values(primitive.attributes ?? {})[0];
      const count = gltf.accessors?.[accessorIndex]?.count;
      if (!Number.isInteger(count)) throw new Error(`Mesh "${mesh.name ?? ''}" references a missing accessor.`);
      if (mode === 4 && count % 3 !== 0) throw new Error('Triangle-list accessor count is not divisible by three.');
      triangles += mode === 4 ? count / 3 : Math.max(0, count - 2);
    }
  }
  return triangles;
}

function assetBasename(filename) {
  return path.parse(filename).name.replace(/^Relay04-/i, '').toLowerCase();
}

const provenance = JSON.parse(readFileSync(path.join(assetDirectory, 'provenance.json'), 'utf8'));
const filenames = readdirSync(assetDirectory, { withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith('.glb'))
  .map((entry) => entry.name)
  .sort();

if (filenames.length === 0) throw new Error(`No GLB files found in ${assetDirectory}.`);

const assets = filenames.map((filename) => {
  const filePath = path.join(assetDirectory, filename);
  const bytes = readFileSync(filePath);
  const glb = parseGlb(bytes);
  const basename = assetBasename(filename);
  const provenanceKey = basename === 'plate' ? 'deck' : basename;
  const namedNodes = (glb.json.nodes ?? [])
    .map((node, index) => ({ index, name: node.name }))
    .filter((node) => typeof node.name === 'string' && node.name.length > 0);
  return {
    filename,
    byteSize: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    counts: {
      nodes: glb.json.nodes?.length ?? 0,
      meshes: glb.json.meshes?.length ?? 0,
      materials: glb.json.materials?.length ?? 0,
    },
    triangles: triangleCount(glb.json),
    images: embeddedImages(glb),
    namedNodes,
    provenanceModelId: provenance[provenanceKey] ?? null,
    usage: USAGE[basename] ?? `Relay V3 asset ${filename}; usage has not been documented.`,
  };
});

const registry = {
  schemaVersion: 1,
  project: 'DEAD AIR Relay V3',
  assetDirectory: 'client/public/assets/relay-v3',
  provenanceFile: 'client/public/assets/relay-v3/provenance.json',
  units: 'meters',
  generatedBy: 'scripts/generate-v3-asset-registry.mjs',
  assetCount: assets.length,
  totals: {
    byteSize: assets.reduce((sum, asset) => sum + asset.byteSize, 0),
    triangles: assets.reduce((sum, asset) => sum + asset.triangles, 0),
    embeddedImages: assets.reduce((sum, asset) => sum + asset.images.length, 0),
  },
  assets,
};

writeFileSync(registryPath, `${JSON.stringify(registry, null, 2)}\n`);
console.log(`Wrote ${path.relative(repositoryRoot, registryPath)} (${assets.length} assets).`);
