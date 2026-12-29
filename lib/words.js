// Hindi and Telugu letters can be typed in two ways, so both sides are normalised.
// An English word must start at a word boundary: "road" must not match "abroad".
export const words = (latin, local) => {
  const parts = [latin && `(?<![a-z])(?:${latin})`, local].filter(Boolean);
  return new RegExp(parts.join('|').normalize('NFC'), 'i');
};

