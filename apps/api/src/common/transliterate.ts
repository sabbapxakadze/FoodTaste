// Georgian to Latin, the national system without apostrophes, for addresses and search.
const LETTERS: Record<string, string> = {
  ა: 'a', ბ: 'b', გ: 'g', დ: 'd', ე: 'e', ვ: 'v', ზ: 'z', თ: 't', ი: 'i', კ: 'k', ლ: 'l',
  მ: 'm', ნ: 'n', ო: 'o', პ: 'p', ჟ: 'zh', რ: 'r', ს: 's', ტ: 't', უ: 'u', ფ: 'p', ქ: 'k',
  ღ: 'gh', ყ: 'q', შ: 'sh', ჩ: 'ch', ც: 'ts', ძ: 'dz', წ: 'ts', ჭ: 'ch', ხ: 'kh', ჯ: 'j', ჰ: 'h',
};

/** Lowercases too, so capital (Mtavruli) Georgian letters work. */
export const toLatin = (text: string) =>
  [...text.toLowerCase()].map((letter) => LETTERS[letter] ?? letter).join('');

/** The part of an address: "შემოქმედი Café №1" -> "shemokmedi-cafe-1". Empty if nothing is left. */
export const slugify = (text: string) =>
  toLatin(text.normalize('NFKD'))
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 80)
    .replace(/^-+|-+$/g, '');
