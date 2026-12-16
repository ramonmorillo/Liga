import { flagUrl } from '../../data/nations.js';

export const flag = (code, size = 22) => `<img class="flag" src="${flagUrl(code)}" alt="" width="${size}" height="${Math.round(size * 0.7)}" loading="lazy">`;
