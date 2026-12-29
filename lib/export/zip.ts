import { crc32, deflateRawSync } from "node:zlib";
export type Files = Record<string, string | Buffer>;

// Classic ZIP, UTF-8 names. Archives are bounded by the download service.
export function* zip(files: Files) {
  const directory: Buffer[] = [];
  let offset = 0;
  for (const [path, value] of Object.entries(files)) {
    if (!/^[a-zA-Z0-9_@.[\]\/()-]+$/.test(path) || path.split("/").some(p => !p || p === "." || p === "..")) throw Error("Invalid archive path");
    const name = Buffer.from(path);
    const raw = Buffer.isBuffer(value) ? value : Buffer.from(value);
    const data = Buffer.isBuffer(value) ? raw : deflateRawSync(raw);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50);
    header.writeUInt16LE(20,4);
    header.writeUInt16LE(0x800,6);
    header.writeUInt16LE(data === raw ? 0 : 8,8);
    header.writeUInt16LE(33,12);
    header.writeUInt32LE(crc32(raw),14);
    header.writeUInt32LE(data.length,18);
    header.writeUInt32LE(raw.length,22);
    header.writeUInt16LE(name.length,26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50);
    central.writeUInt16LE(20,4);
    header.copy(central,6,4);
    central.writeUInt32LE(offset,42);
    directory.push(Buffer.concat([central,name]));
    offset += header.length + name.length + data.length;
    yield header; yield name; yield data;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(directory.length,8);
  end.writeUInt16LE(directory.length,10);
  end.writeUInt32LE(directory.reduce((n,b)=>n+b.length,0),12);
  end.writeUInt32LE(offset,16);
  yield* directory;
  yield end;
}
