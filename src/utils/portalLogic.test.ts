import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_PIN,
  buildSafeStoragePath,
  canDownloadMaterial,
  detectFileFormat,
  extractStoragePathFromPublicUrl,
  filterAndSortMaterials,
  formatUploadErrorMessage,
  generateBatchStudentCodes,
  isChunkedManifestUrl,
  parseTitleFromFilename,
  runWithConcurrency,
  suggestMaterialCode,
  verifyAdminPin,
  verifyStudentAccessCode,
} from './portalLogic';
import { MaterialItem, StudentAccessCode } from '../types/portal';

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
      allowDownload: false,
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
      allowDownload: true,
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

test('canDownloadMaterial blocks student downloads unless teacher permits the exercise or unlocks globally', () => {
  assert.equal(
    canDownloadMaterial({ isAdmin: false, lockDownloads: true, allowDownload: false }),
    false,
  );
  assert.equal(
    canDownloadMaterial({ isAdmin: false, lockDownloads: true, allowDownload: undefined }),
    false,
  );
  assert.equal(
    canDownloadMaterial({ isAdmin: false, lockDownloads: true, allowDownload: true }),
    true,
  );
  assert.equal(
    canDownloadMaterial({ isAdmin: true, lockDownloads: true, allowDownload: false }),
    true,
  );
  assert.equal(
    canDownloadMaterial({ isAdmin: false, lockDownloads: false, allowDownload: false }),
    true,
  );
});

test('verifyStudentAccessCode matches only active codes case-insensitively', () => {
  const codes: StudentAccessCode[] = [
    {
      id: '1',
      code: 'HV1012-A1B2',
      label: 'Lớp Sáng',
      createdAt: '2026-12-01T00:00:00.000Z',
      active: true,
    },
    {
      id: '2',
      code: 'HV1012-LOCK',
      label: 'Lớp Tối',
      createdAt: '2026-12-01T00:00:00.000Z',
      active: false,
    },
  ];

  assert.equal(verifyStudentAccessCode(' hv1012-a1b2 ', codes)?.id, '1');
  assert.equal(verifyStudentAccessCode('HV1012-LOCK', codes), null);
  assert.equal(verifyStudentAccessCode('WRONG', codes), null);
  assert.equal(verifyStudentAccessCode('', codes), null);
});

import {
  createDefaultCoursePromoConfig,
  generateRegistrationsCsv,
  sanitizeImportedPromoConfig,
  validateCourseRegistrationInput,
} from './coursePromoLogic';

test('validateCourseRegistrationInput validates required fields, phone digits, and optional email', () => {
  assert.equal(
    validateCourseRegistrationInput({
      fullName: 'A',
      phoneZalo: '0901234567',
      email: '',
      currentDifficulty: 'Bí ý tưởng',
      registrationType: 'Đăng ký giữ chỗ',
    }).valid,
    false,
  );
  assert.equal(
    validateCourseRegistrationInput({
      fullName: 'Nguyễn Minh Anh',
      phoneZalo: '123',
      email: '',
      currentDifficulty: 'Bí ý tưởng',
      registrationType: 'Đăng ký giữ chỗ',
    }).valid,
    false,
  );
  assert.equal(
    validateCourseRegistrationInput({
      fullName: 'Nguyễn Minh Anh',
      phoneZalo: '0901234567',
      email: 'not-an-email',
      currentDifficulty: 'Bí ý tưởng',
      registrationType: 'Đăng ký giữ chỗ',
    }).valid,
    false,
  );
  assert.equal(
    validateCourseRegistrationInput({
      fullName: 'Nguyễn Minh Anh',
      phoneZalo: '0901234567',
      email: 'anh@gmail.com',
      currentDifficulty: 'Bí ý tưởng',
      registrationType: 'Đăng ký giữ chỗ',
    }).valid,
    true,
  );
});

test('sanitizeImportedPromoConfig and generateRegistrationsCsv handle JSON import and CSV export safely', () => {
  assert.equal(sanitizeImportedPromoConfig('invalid'), null);
  const defaults = createDefaultCoursePromoConfig();
  const parsed = sanitizeImportedPromoConfig({
    ...defaults,
    badgeText: 'ƯU ĐÃI TẾT',
    zaloQrUrl: 'https://example.com/qr.png',
    isVisible: false,
  });
  assert.equal(parsed?.badgeText, 'ƯU ĐÃI TẾT');
  assert.equal(parsed?.zaloQrUrl, 'https://example.com/qr.png');
  assert.equal(parsed?.isVisible, false);

  const csv = generateRegistrationsCsv([
    {
      id: 'reg_1',
      fullName: 'Trần Văn Bình',
      phoneZalo: '0912345678',
      email: 'binh@example.com',
      writingGoals: ['Part 1', 'Part 2'],
      currentDifficulty: 'Hay sai ngữ pháp',
      registrationType: 'Đăng ký giữ chỗ',
      notes: '=SUM(A1)',
      createdAt: '2026-12-08T10:00:00.000Z',
    },
  ]);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('Trần Văn Bình'));
  assert.ok(csv.includes("'=SUM(A1)"));
});

test('runWithConcurrency bounds concurrent workers, preserves order, and supports abort signals', async () => {
  let active = 0;
  let maxActive = 0;
  const inputs = [1, 2, 3, 4, 5, 6];

  const results = await runWithConcurrency(inputs, 2, async (n) => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise((r) => setTimeout(r, (7 - n) * 4));
    active -= 1;
    return n * 10;
  });

  assert.equal(maxActive, 2);
  assert.deepEqual(results, [10, 20, 30, 40, 50, 60]);

  const suffixPath = buildSafeStoragePath('listening.mp3', 1700000000000, 'batch2');
  assert.equal(suffixPath, '1700000000000_batch2_listening.mp3');

  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    runWithConcurrency([1, 2], 2, async (x) => x, controller.signal),
    /Đã hủy quá trình tải lên/,
  );

  assert.equal(
    isChunkedManifestUrl(
      'https://abc.supabase.co/storage/v1/object/public/documents/chunks/1700_unit0.pdf.toeicparts.json',
    ),
    true,
  );
  assert.equal(
    isChunkedManifestUrl(
      'https://abc.supabase.co/storage/v1/object/public/documents/unit0.pdf',
    ),
    false,
  );
  assert.deepEqual(
    detectFileFormat(
      'smart-listeining UNIT 0.pdf',
      'https://abc.supabase.co/storage/v1/object/public/documents/chunks/1700_unit0.pdf.toeicparts.json',
    ),
    { format: 'pdf', extension: 'pdf' },
  );
  const msg413 = formatUploadErrorMessage('The object exceeded the maximum allowed size', 'documents');
  assert.ok(msg413.includes('50 MB'));
});
