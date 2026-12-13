import { empty, type Garden } from './model';
export interface GardenRepository {
  load(): Garden;
  save(garden: Garden): void;
}
export class BrowserGardenRepository implements GardenRepository {
  constructor(
    private storage: Pick<Storage, 'getItem' | 'setItem'>,
    private key = 'vaatika',
  ) {}
  load(): Garden {
    const raw = this.storage.getItem(this.key);
    if (!raw) return structuredClone(empty);
    const value = JSON.parse(raw);
    for (const key of Object.keys(empty))
      if (!Array.isArray(value?.[key])) throw Error('Invalid garden data: ' + key);
    return value as Garden;
  }
  save(garden: Garden) {
    this.storage.setItem(this.key, JSON.stringify(garden));
  }
}
