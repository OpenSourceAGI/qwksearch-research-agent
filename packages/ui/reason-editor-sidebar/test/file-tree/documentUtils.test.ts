/**
 * @fileoverview Unit tests for document tree helpers.
 */
import { describe, expect, it } from 'vitest';
import type { Document } from '../../src/documents/DocumentTree';
import {
  addDocument,
  buildDocumentTree,
  cloneDocument,
  createDocument,
  deleteDocument,
  findDocumentById,
  findParentDocument,
  flattenDocuments,
  generateDocumentId,
  getSiblings,
  isAncestor,
  moveDocument,
  updateDocument,
} from '../../src/file-tree/documentUtils';

function doc(
  id: string,
  extra: Partial<Document> = {},
): Document {
  return {
    id,
    title: id,
    content: '',
    parentId: null,
    isFolder: false,
    isExpanded: false,
    isArchived: false,
    isDeleted: false,
    tags: [],
    children: [],
    ...extra,
  };
}

const tree: Document[] = [
  doc('root', {
    isFolder: true,
    children: [
      doc('child-a', { parentId: 'root' }),
      doc('child-b', {
        parentId: 'root',
        children: [doc('grand', { parentId: 'child-b' })],
      }),
    ],
  }),
  doc('sibling'),
];

describe('generateDocumentId / createDocument / cloneDocument', () => {
  it('creates ids and default documents', () => {
    expect(generateDocumentId()).toMatch(/^doc-/);
    const folder = createDocument(null, true);
    expect(folder.title).toBe('New Folder');
    expect(folder.isFolder).toBe(true);
    const note = createDocument('root', false);
    expect(note.title).toBe('Untitled');
    expect(note.parentId).toBe('root');
  });

  it('clones a document with a new id and title suffix', () => {
    const cloned = cloneDocument(tree[0], null);
    expect(cloned.id).not.toBe('root');
    expect(cloned.title).toBe('root (Copy)');
    expect(cloned.children?.[0].id).not.toBe('child-a');
  });
});

describe('find / siblings / flatten / build', () => {
  it('finds documents and parents', () => {
    expect(findDocumentById(tree, 'grand')?.id).toBe('grand');
    expect(findDocumentById(tree, 'missing')).toBeNull();
    expect(findParentDocument(tree, 'grand')?.id).toBe('child-b');
    expect(getSiblings(tree, 'child-a').map((d) => d.id)).toEqual([
      'child-a',
      'child-b',
    ]);
    expect(getSiblings(tree, 'sibling').map((d) => d.id)).toContain('sibling');
  });

  it('flattens and rebuilds trees', () => {
    const flat = flattenDocuments(tree);
    expect(flat.map((d) => d.id)).toEqual([
      'root',
      'child-a',
      'child-b',
      'grand',
      'sibling',
    ]);
    const rebuilt = buildDocumentTree(
      flat.map(({ children: _c, ...rest }) => ({ ...rest, children: [] })),
    );
    expect(findDocumentById(rebuilt, 'grand')?.parentId).toBe('child-b');
  });
});

describe('update / delete / add / move / isAncestor', () => {
  it('updates and deletes nested documents', () => {
    const updated = updateDocument(tree, 'grand', { title: 'Grand Renamed' });
    expect(findDocumentById(updated, 'grand')?.title).toBe('Grand Renamed');
    const deleted = deleteDocument(tree, 'child-b');
    expect(findDocumentById(deleted, 'grand')).toBeNull();
  });

  it('adds at root and as a child', () => {
    const withRoot = addDocument(tree, doc('new-root'), null);
    expect(withRoot.some((d) => d.id === 'new-root')).toBe(true);
    const withChild = addDocument(tree, doc('new-child', { parentId: 'root' }), 'root');
    expect(
      findDocumentById(withChild, 'root')?.children?.some((c) => c.id === 'new-child'),
    ).toBe(true);
  });

  it('moves documents before/after/as child and detects ancestry', () => {
    expect(isAncestor(tree, 'root', 'grand')).toBe(true);
    expect(isAncestor(tree, 'sibling', 'grand')).toBe(false);

    const asChild = moveDocument(tree, 'sibling', 'root', 'child');
    expect(findParentDocument(asChild, 'sibling')?.id).toBe('root');

    const before = moveDocument(tree, 'child-b', 'child-a', 'before');
    const rootChildren = findDocumentById(before, 'root')?.children?.map((c) => c.id);
    expect(rootChildren?.[0]).toBe('child-b');
  });
});
