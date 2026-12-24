// Whether a stretch of catalogue text is English. Open Library mixes in descriptions written for translations
// (Spanish, German, French and so on), and the app should only show English ones.

const EN = new Set('the and of to a in is that it was for with as his her he she they you on at by this from are be have not but an which their who one has had or what when into its were them out there been more all would about'.split(' '));
const OTHER = new Set(
  [
    // Spanish and Portuguese
    'el la los las del que y en un una por con para es se lo su sus al como más pero muy o uma um os não com para mais seu sua ao das dos é',
    // French
    'le les des et est une du dans pour qui que pas sur au aux avec ce cette il elle ses son sont mais ou très à',
    // German
    'der die das und ist ein eine nicht mit sich des dem den auf für von zu auch im wie aus bei nach er sie es wird',
    // Italian and Dutch
    'il di che è per non una della delle gli con del alla sono het een van en dat niet zijn voor met op ook maar',
  ]
    .join(' ')
    .split(' ')
    .filter((w) => !EN.has(w)),
);

/**
 * True when the text reads as English. Text too short to tell passes, unless `strict` and it has another
 * language's little words and no English ones.
 */
export function looksEnglish(text: string, strict = false): boolean {
  const s = String(text || '');
  const letters = s.match(/\p{L}/gu) || [];
  if (letters.length < 40 && !strict) return true;
  // Mostly another script (Cyrillic, Greek, CJK, Arabic, Hebrew...): not English.
  const latin = letters.filter((ch) => /\p{Script=Latin}/u.test(ch)).length;
  if (latin / letters.length < 0.8) return false;
  const words = s.toLowerCase().match(/\p{L}+/gu) || [];
  let en = 0;
  let other = 0;
  for (const w of words) {
    if (EN.has(w)) en++;
    else if (OTHER.has(w)) other++;
  }
  return letters.length < 40 ? !(other > 0 && en === 0) : en >= other;
}

/**
 * The English part of a description. Open Library's often mix languages: a Spanish blurb, a "----" line, then
 * the English one; or English, then an Italian paragraph. Paragraphs in other languages are dropped, and the
 * first block (blocks are split at "----" lines) that has English prose left is the one kept. '' when none has.
 */
export function englishPart(text: string): string {
  let short = '';
  for (const block of String(text || '').split(/\n\s*-{4,}[^\n]*/)) {
    // A paragraph that is only a bracketed source note, like "(Wikipedia)", says nothing on its own.
    const kept = block.split(/\n\s*\n/).filter((p) => p.trim() && !/^\s*[([][^)\]]*[)\]]\s*$/.test(p) && looksEnglish(p, true));
    const prose = kept.join('\n\n').trim();
    if ((prose.match(/\p{L}/gu) || []).length >= 40) return prose;
    short ||= prose;
  }
  // Only short text: the first that reads as English.
  return short;
}
