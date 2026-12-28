import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';

// The default of one second is short when all files run at once.
configure({ asyncUtilTimeout: 3000 });

// Every test starts on a device that has kept nothing.
beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});
