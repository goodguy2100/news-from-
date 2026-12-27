import fs from 'node:fs';
import path from 'node:path';

// Where the forum keeps its files: a folder on a normal computer, or Cloudflare storage when online (see worker.ts).
export interface Disk {
  read(name: string): string | null;
  write(name: string, text: string): void;
}

const folder = () => path.resolve(process.cwd(), 'data');

let disk: Disk = {
  read(name) {
    const file = path.join(folder(), name);
    return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  },
  write(name, text) {
    fs.mkdirSync(folder(), { recursive: true });
    const file = path.join(folder(), name);
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, text, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, file);
  },
};

export function useDisk(next: Disk): void {
  disk = next;
}

export const readFile = (name: string) => disk.read(name);
export const writeFile = (name: string, text: string) => disk.write(name, text);
