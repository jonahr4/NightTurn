import { describe, expect, test } from '@jest/globals';
import { readBarcode, to13, valid10, valid13 } from '../lib/isbn';
import { putScanned, takeScanned } from '../lib/scanned';

describe('valid13', () => {
  test('accepts a real ISBN-13', () => {
    expect(valid13('9780345339683')).toBe(true);
    expect(valid13('9791090636071')).toBe(true);
  });
  test('rejects a wrong check digit', () => {
    expect(valid13('9780345339684')).toBe(false);
  });
  test('ignores hyphens and spaces', () => {
    expect(valid13('978-0-345-33968-3')).toBe(true);
    expect(valid13(' 978 0345339683 ')).toBe(true);
  });
  test('rejects wrong lengths, letters and empty input', () => {
    expect(valid13('978034533968')).toBe(false);
    expect(valid13('97803453396833')).toBe(false);
    expect(valid13('978034533968X')).toBe(false);
    expect(valid13('')).toBe(false);
    expect(valid13(undefined as unknown as string)).toBe(false);
  });
  test('a check digit of zero (sum already a multiple of ten)', () => {
    expect(valid13('9780001000070')).toBe(true);
    expect(valid13('9780001000071')).toBe(false);
  });
});

describe('valid10', () => {
  test('accepts a real ISBN-10', () => {
    expect(valid10('0345339681')).toBe(true);
  });
  test('accepts X as the check digit, either case', () => {
    expect(valid10('080442957X')).toBe(true);
    expect(valid10('080442957x')).toBe(true);
  });
  test('rejects a wrong check digit', () => {
    expect(valid10('0345339682')).toBe(false);
  });
  test('rejects X anywhere but the end, wrong lengths and empty input', () => {
    expect(valid10('X804429570')).toBe(false);
    expect(valid10('034533968')).toBe(false);
    expect(valid10('03453396811')).toBe(false);
    expect(valid10('')).toBe(false);
  });
  test('ignores hyphens', () => {
    expect(valid10('0-345-33968-1')).toBe(true);
  });
});

describe('to13', () => {
  test('converts ISBN-10 to ISBN-13', () => {
    expect(to13('0345339681')).toBe('9780345339683');
  });
  test('an X check digit converts too', () => {
    expect(to13('080442957X')).toBe('9780804429573');
  });
  test('hyphenated input converts', () => {
    expect(to13('0-345-33968-1')).toBe('9780345339683');
  });
  test('invalid input gives null', () => {
    expect(to13('123')).toBeNull();
    expect(to13('0345339682')).toBeNull();
    expect(to13('9780345339683')).toBeNull();
    expect(to13('')).toBeNull();
  });
});

describe('readBarcode', () => {
  test('a book barcode gives its ISBN', () => {
    expect(readBarcode('9780345339683')).toEqual({ isbn: '9780345339683' });
    expect(readBarcode('979-10-90636-07-1')).toEqual({ isbn: '9791090636071' });
  });
  test('an ISBN-10 reading comes back as ISBN-13', () => {
    expect(readBarcode('0345339681')).toEqual({ isbn: '9780345339683' });
  });
  test('a misread book barcode asks to try again', () => {
    expect(readBarcode('9780345339684')).toMatchObject({ problem: expect.stringContaining('did not read cleanly') });
  });
  test('price add-ons and UPC store codes point to the right barcode', () => {
    expect(readBarcode('51299')).toMatchObject({ problem: expect.stringContaining('price or store code') });
    expect(readBarcode('036000291452')).toMatchObject({ problem: expect.stringContaining('price or store code') });
  });
  test('other EAN-13s and junk are not book barcodes', () => {
    expect(readBarcode('4006381333931')).toMatchObject({ problem: expect.stringContaining('not a book barcode') });
    expect(readBarcode('052100029')).toMatchObject({ problem: expect.stringContaining('not a book barcode') });
    expect(readBarcode('')).toMatchObject({ problem: expect.stringContaining('not a book barcode') });
    expect(readBarcode('https://example.com')).toMatchObject({ problem: expect.stringContaining('not a book barcode') });
  });
});

describe('scanned handoff', () => {
  test('hands one ISBN back to the Add sheet', () => {
    putScanned('9780345339683');
    expect(takeScanned()).toBe('9780345339683');
  });
  test('taking clears it, so coming back again does not search twice', () => {
    putScanned('9780345339683');
    takeScanned();
    expect(takeScanned()).toBeNull();
  });
  test('nothing scanned gives null', () => {
    expect(takeScanned()).toBeNull();
  });
  test('the latest scan wins', () => {
    putScanned('9780345339683');
    putScanned('9791090636071');
    expect(takeScanned()).toBe('9791090636071');
  });
});
