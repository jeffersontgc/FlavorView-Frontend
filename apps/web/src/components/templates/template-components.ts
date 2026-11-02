import type { MenuTemplateKey } from '../../lib/menu/templates/template-registry';
import ClasicaTemplate from './clasica/ClasicaTemplate.astro';
import CristalTemplate from './cristal/CristalTemplate.astro';
import FeedTemplate from './feed/FeedTemplate.astro';
import FrescaTemplate from './fresca/FrescaTemplate.astro';
import GaleriaTemplate from './galeria/GaleriaTemplate.astro';
import ImpactoTemplate from './impacto/ImpactoTemplate.astro';
import LateralTemplate from './lateral/LateralTemplate.astro';
import MercadoTemplate from './mercado/MercadoTemplate.astro';
import MosaicoTemplate from './mosaico/MosaicoTemplate.astro';
import RetroTemplate from './retro/RetroTemplate.astro';

type TemplateComponent = typeof ClasicaTemplate;

// A key without a component yet renders Clásica (each template task adds its own entry)
const TEMPLATE_COMPONENTS: Partial<Record<MenuTemplateKey, TemplateComponent>> = {
  CLASICA: ClasicaTemplate,
  IMPACTO: ImpactoTemplate,
  GALERIA: GaleriaTemplate,
  RETRO: RetroTemplate,
  FRESCA: FrescaTemplate,
  MOSAICO: MosaicoTemplate,
  FEED: FeedTemplate,
  CRISTAL: CristalTemplate,
  MERCADO: MercadoTemplate,
  LATERAL: LateralTemplate,
};

export const getTemplateComponent = (key: MenuTemplateKey): TemplateComponent => TEMPLATE_COMPONENTS[key] ?? ClasicaTemplate;
