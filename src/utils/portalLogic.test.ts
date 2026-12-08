import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_PIN,
  buildSafeStoragePath,
  detectFileFormat,
  extractStoragePathFromPublicUrl,
  filterAndSortMaterials,
  generateBatchStudentCodes,
  parseTitleFromFilename,
  suggestMaterialCode,
  verifyAdminPin,
} from './portalLogic';
import { MaterialItem } from '../types/portal';

test('detectFileFormat recognizes document, media, image, and external links', () => {
  assert.deepEqual(detectFileFormat('part1-drill.html'), { format: 'html', extension: 'html' });
  assert.deepEqual(detectFileFormat('ETS_Test_01.pdf'), { format: 'pdf', extension: 'pdf' });
  assert.deepEqual(detectFileFormat('Lesson_02.docx'), { format: 'document', extension: 'docx' });
  assert.deepEqual(detectFileFormat('Vocab_Sheet.xlsx'), { format: 'document', extension: 'xlsx' });
  assert.deepEqual(detectFileFormat('Grammar_Bank.tex'), { format: 'document', extension: 'tex' });
  assert.deepEqual(detectFileFormat('track01.mp3'), { format: 'audio', extension: 'mp3' });
  assert.deepEqual(detectFileFormat('guide.mp4'), { format: 'video', extension: 'mp4' });
  assert.deepEqual(detectFileFormat('diagram.png'), { format: 'image', extension: 'png' });
  assert.deepEqual(
    detectFileFormat('external-link.url', 'https://toeic1012.github.io/test'),
    { format: 'link', extension: 'url' },
  );
});

test('parseTitleFromFilename strips extension and normalizes separators', () => {
  assert.equal(
    parseTitleFromFilename('SL_01-Smart_Listening_Part1.html'),
    'SL 01 Smart Listening Part1',
  );
});

test('buildSafeStoragePath and extractStoragePathFromPublicUrl round-trip cleanly', () => {
  const path = buildSafeStoragePath('Bài tập Part 1 (2026).pdf', 1700000000000);
  assert.equal(path, '1700000000000_bai_tap_part_1_2026.pdf');

  const url = `https://abcxyz.supabase.co/storage/v1/object/public/documents/${path}`;
  assert.equal(extractStoragePathFromPublicUrl(url, 'documents', 'fallback.pdf'), path);
  assert.equal(
    extractStoragePathFromPublicUrl('https://example.com/other.pdf', 'documents', 'fallback.pdf'),
    'fallback.pdf',
  );
});

test('suggestMaterialCode and generateBatchStudentCodes create unique identifiers', () => {
  assert.equal(suggestMaterialCode('Smart Listening', ['SL_01', 'SL_02']), 'SL_03');

  const batch = generateBatchStudentCodes(5, 'HV1012', ['HV1012-AAAA']);
  assert.equal(batch.length, 5);
  assert.equal(new Set(batch).size, 5);
  assert.ok(batch.every((code) => code.startsWith('HV1012-')));
});

test('filterAndSortMaterials supports Vietnamese search, folder/format filters, and sorting', () => {
  const items: MaterialItem[] = [
    {
      id: 1,
      title: 'Luyện nghe Part 1 tranh tả người',
      category: 'Smart Listening',
      folder: 'Smart Listening',
      code: 'SL_01',
      format: 'html',
      extension: 'html',
      fileSize: 2800,
      description: 'Bài tập buổi 1',
      accessCategory: 'Bản học viên',
      sourceType: 'supabase',
      file_url: 'https://abc.supabase.co/storage/v1/object/public/documents/1_sl.html',
      file_name: 'sl_01.html',
      created_at: '2026-12-01T08:00:00.000Z',
    },
    {
      id: 2,
      title: 'Đọc hiểu Part 7 đoạn kép',
      category: 'Master Reading',
      folder: 'Master Reading',
      code: 'MR_01',
      format: 'pdf',
      extension: 'pdf',
      fileSize: 904,
      description: 'Kỹ thuật đọc nhanh',
      accessCategory: 'Bản học viên',
      sourceType: 'supabase',
      file_url: 'https://abc.supabase.co/storage/v1/object/public/documents/2_mr.pdf',
      file_name: 'mr_05.pdf',
      created_at: '2026-12-05T08:00:00.000Z',
    },
  ];

  const bySearch = filterAndSortMaterials(items, {
    folder: 'all',
    format: 'all',
    searchQuery: 'SL_01',
    sortBy: 'newest',
  });
  assert.equal(bySearch.length, 1);
  assert.equal(bySearch[0].id, 1);

  const sortedNewest = filterAndSortMaterials(items, {
    folder: 'all',
    format: 'all',
    searchQuery: '',
    sortBy: 'newest',
  });
  assert.deepEqual(
    sortedNewest.map((x) => x.id),
    [2, 1],
  );

  const byFolderAndFormat = filterAndSortMaterials(items, {
    folder: 'Master Reading',
    format: 'pdf',
    searchQuery: '',
    sortBy: 'newest',
  });
  assert.equal(byFolderAndFormat.length, 1);
  assert.equal(byFolderAndFormat[0].id, 2);
});

test('verifyAdminPin validates PIN 10121406 strictly', () => {
  assert.equal(ADMIN_PIN, '10121406');
  assert.equal(verifyAdminPin('10121406'), true);
  assert.equal(verifyAdminPin(' 10121406 '), true);
  assert.equal(verifyAdminPin('1012'), false);
  assert.equal(verifyAdminPin(''), false);
});
