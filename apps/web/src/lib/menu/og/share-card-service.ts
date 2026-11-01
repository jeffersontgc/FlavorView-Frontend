import { loadPublicMenu } from '../load-public-menu';
import { createShareCardResponder } from './share-card-endpoint';
import { getShareCardFonts } from './share-card-fonts';
import { prepareCardPhoto } from './share-card-photos';
import { renderShareCard, renderSolidCard } from './share-card-render';

// The share card responder the og routes use: the real API, photo fetch, fonts and renderer, one cache per process
export const respondWithShareCard = createShareCardResponder({
  loadMenu: loadPublicMenu,
  preparePhoto: (src, size, format) => prepareCardPhoto(src, size, format),
  getFonts: getShareCardFonts,
  render: renderShareCard,
  renderSolid: renderSolidCard,
});
