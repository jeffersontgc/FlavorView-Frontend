// Downloads a served model and reads what AR viewers depend on: content type, size, the USDZ layout

export type ServedFile = { status: number; contentType: string; bytes: Buffer };

export const fetchServedFile = async (url: string): Promise<ServedFile> => {
  const response = await fetch(url);
  return {
    status: response.status,
    contentType: response.headers.get('content-type') ?? '',
    bytes: Buffer.from(await response.arrayBuffer()),
  };
};

const ZIP_LOCAL_HEADER_SIGNATURE = 0x04034b50;
const ZIP_NAME_LENGTH_OFFSET = 26;
const ZIP_EXTRA_LENGTH_OFFSET = 28;
const ZIP_NAME_OFFSET = 30;
const GLB_MAGIC = 'glTF';

// Name of the first entry of a zip archive (its first local file header)
export const readFirstZipEntryName = (zip: Buffer): string => {
  if (zip.readUInt32LE(0) !== ZIP_LOCAL_HEADER_SIGNATURE) throw new Error('Not a zip archive');
  const nameLength = zip.readUInt16LE(ZIP_NAME_LENGTH_OFFSET);
  return zip.subarray(ZIP_NAME_OFFSET, ZIP_NAME_OFFSET + nameLength).toString('utf8');
};

// USDZ also requires every file's data to start on a 64-byte boundary
export const readFirstZipEntryDataOffset = (zip: Buffer): number =>
  ZIP_NAME_OFFSET + zip.readUInt16LE(ZIP_NAME_LENGTH_OFFSET) + zip.readUInt16LE(ZIP_EXTRA_LENGTH_OFFSET);

export const isGlb = (bytes: Buffer): boolean => bytes.subarray(0, 4).toString('latin1') === GLB_MAGIC;
