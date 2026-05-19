/**
 * Persistent contacts + opt-out flag for the dialler.
 *
 * Persisted to MMKV under namespace `guardian.contacts`. Read once on app boot;
 * Settings screen mutates via the actions and persists immediately.
 */

import { MMKV } from 'react-native-mmkv';
import { create } from 'zustand';

const storage = new MMKV({ id: 'guardian.contacts' });

export type Contact = {
  readonly id: string;
  readonly label: string;
  readonly number: string;
};

const KEY_CONTACTS = 'contacts';
const KEY_OPTOUT = 'optOut';

function load(): { contacts: Contact[]; optOut: boolean } {
  const rawContacts = storage.getString(KEY_CONTACTS);
  const optOut = storage.getBoolean(KEY_OPTOUT) ?? false;
  let contacts: Contact[] = [];
  if (rawContacts) {
    try {
      contacts = JSON.parse(rawContacts) as Contact[];
    } catch {
      contacts = [];
    }
  }
  return { contacts, optOut };
}

export type ContactsState = {
  readonly contacts: ReadonlyArray<Contact>;
  readonly optOut: boolean;
  readonly addContact: (c: Omit<Contact, 'id'>) => void;
  readonly removeContact: (id: string) => void;
  readonly moveUp: (id: string) => void;
  readonly moveDown: (id: string) => void;
  readonly setOptOut: (v: boolean) => void;
};

export const useContactsStore = create<ContactsState>((set, get) => {
  const initial = load();
  return {
    contacts: initial.contacts,
    optOut: initial.optOut,
    addContact: (c) => {
      const next: Contact = { id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, ...c };
      const contacts = [...get().contacts, next];
      storage.set(KEY_CONTACTS, JSON.stringify(contacts));
      set({ contacts });
    },
    removeContact: (id) => {
      const contacts = get().contacts.filter((c) => c.id !== id);
      storage.set(KEY_CONTACTS, JSON.stringify(contacts));
      set({ contacts });
    },
    moveUp: (id) => set((s) => {
      const i = s.contacts.findIndex((c) => c.id === id);
      if (i <= 0) return s;
      const next = [...s.contacts];
      [next[i - 1], next[i]] = [next[i]!, next[i - 1]!];
      storage.set(KEY_CONTACTS, JSON.stringify(next));
      return { contacts: next };
    }),
    moveDown: (id) => set((s) => {
      const i = s.contacts.findIndex((c) => c.id === id);
      if (i < 0 || i >= s.contacts.length - 1) return s;
      const next = [...s.contacts];
      [next[i + 1], next[i]] = [next[i]!, next[i + 1]!];
      storage.set(KEY_CONTACTS, JSON.stringify(next));
      return { contacts: next };
    }),
    setOptOut: (v) => {
      storage.set(KEY_OPTOUT, v);
      set({ optOut: v });
    },
  };
});
