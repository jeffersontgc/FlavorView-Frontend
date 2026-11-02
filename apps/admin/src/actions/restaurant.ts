import { defineAction } from 'astro:actions';
import { readFormText, toValidationFailure } from '@flavorview/utils/form-errors';
import { POSTED_IMAGE_FAILED_MESSAGE } from '@flavorview/utils/image-upload';
import {
  buildOwnerBrandSchema,
  buildOwnerRestaurantDetailsSchema,
  ownerSlugSchema,
} from '@flavorview/utils/schemas/restaurant.schema';
import { ownerWifiSchema } from '@flavorview/utils/schemas/restaurant-wifi.schema';
import { FLAVORVIEW_FILES_URL } from 'astro:env/server';
import {
  MyRestaurantDocument,
  UpdateMyMenuTemplateDocument,
  UpdateMyRestaurantDocument,
} from '../../graphql/generated/graphql';
import { apiRequest } from '../lib/api';
import { requireOwner } from '../lib/auth/require-owner';
import { readWifiFormValues, toWifiUpdateArgs, WIFI_REMOVE_ARGS } from '../lib/qr/wifi-form';
import { setFlash } from '../lib/flash';
import { BACKGROUND_FIELD_NAME, isMenuTemplate, MENU_TEMPLATE_FIELD_NAME, toMenuTemplateFlashKey } from '../lib/restaurant/menu-templates';
import { RESTAURANT_ERROR_MESSAGES, restaurantErrors } from '../lib/restaurant/restaurant-errors';
import {
  buildBrandCandidate,
  buildDetailsCandidate,
  readBrandFormValues,
  readDetailsFormValues,
  readSlugChange,
  readSlugFormValues,
  toBrandUpdateArgs,
  toDetailsUpdateArgs,
} from '../lib/restaurant/restaurant-form';
import type { RestaurantActionResult } from '../lib/restaurant/restaurant-outcome';
import { uploadPostedImages } from '../lib/uploads/posted-images';

const updateDetails = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<RestaurantActionResult> => {
    await requireOwner(context);
    const imageFailure = await uploadPostedImages(formData, [{ urlFieldName: 'coverImageUrl', kind: 'cover' }], context);
    if (imageFailure) return { ok: false, fieldErrors: { coverImageUrl: POSTED_IMAGE_FAILED_MESSAGE } };
    // Uploaded covers live in our storage (http on localhost in development)
    const parsed = buildOwnerRestaurantDetailsSchema(FLAVORVIEW_FILES_URL).safeParse(buildDetailsCandidate(readDetailsFormValues(formData)));
    if (!parsed.success) return toValidationFailure(parsed.error.issues);
    try {
      await apiRequest(UpdateMyRestaurantDocument, { args: toDetailsUpdateArgs(parsed.data) }, context);
      setFlash(context.cookies, 'restaurantSaved');
      return { ok: true };
    } catch (error) {
      return restaurantErrors.toApiFailure(error);
    }
  },
});

const saveBrand = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<RestaurantActionResult> => {
    await requireOwner(context);
    const imageFailure = await uploadPostedImages(formData, [{ urlFieldName: 'logoUrl', kind: 'logo' }], context);
    if (imageFailure) return { ok: false, fieldErrors: { logoUrl: POSTED_IMAGE_FAILED_MESSAGE } };
    const parsed = buildOwnerBrandSchema(FLAVORVIEW_FILES_URL).safeParse(buildBrandCandidate(readBrandFormValues(formData)));
    if (!parsed.success) return toValidationFailure(parsed.error.issues);
    try {
      await apiRequest(UpdateMyRestaurantDocument, { args: toBrandUpdateArgs(parsed.data) }, context);
      setFlash(context.cookies, 'brandSaved');
      return { ok: true };
    } catch (error) {
      return restaurantErrors.toApiFailure(error);
    }
  },
});

// Back to the default color; the logo is left as it is
const resetBrandColor = defineAction({
  accept: 'form',
  handler: async (_formData, context): Promise<RestaurantActionResult> => {
    await requireOwner(context);
    try {
      await apiRequest(UpdateMyRestaurantDocument, { args: { brandColor: null } }, context);
      setFlash(context.cookies, 'brandReset');
      return { ok: true };
    } catch (error) {
      return restaurantErrors.toApiFailure(error);
    }
  },
});

// Changing the slug breaks the printed QR codes: the owner has to confirm it (the page asks with a dialog;
// without JS, with a checkbox), and the server does not trust the page to have asked
const updateSlug = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<RestaurantActionResult> => {
    await requireOwner(context);
    const parsed = ownerSlugSchema.safeParse(readSlugFormValues(formData));
    if (!parsed.success) return toValidationFailure(parsed.error.issues);
    try {
      const savedSlug = (await apiRequest(MyRestaurantDocument, {}, context)).data.myRestaurant.slug;
      const { hasChanged, isConfirmed } = readSlugChange(formData, parsed.data.slug, savedSlug);
      if (hasChanged && !isConfirmed) {
        return { ok: false, fieldErrors: { slug: RESTAURANT_ERROR_MESSAGES.SLUG_NEEDS_CONFIRMATION } };
      }
      if (hasChanged) await apiRequest(UpdateMyRestaurantDocument, { args: { slug: parsed.data.slug } }, context);
      setFlash(context.cookies, hasChanged ? 'slugSaved' : 'restaurantSaved');
      return { ok: true };
    } catch (error) {
      return restaurantErrors.toApiFailure(error);
    }
  },
});

// The guests' Wi-Fi printed on the table card, saved whole
const saveWifi = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<RestaurantActionResult> => {
    await requireOwner(context);
    const parsed = ownerWifiSchema.safeParse(readWifiFormValues(formData));
    if (!parsed.success) return toValidationFailure(parsed.error.issues);
    try {
      await apiRequest(UpdateMyRestaurantDocument, { args: toWifiUpdateArgs(parsed.data) }, context);
      setFlash(context.cookies, 'wifiSaved');
      return { ok: true };
    } catch (error) {
      return restaurantErrors.toApiFailure(error);
    }
  },
});

const removeWifi = defineAction({
  accept: 'form',
  handler: async (_formData, context): Promise<RestaurantActionResult> => {
    await requireOwner(context);
    try {
      await apiRequest(UpdateMyRestaurantDocument, { args: WIFI_REMOVE_ARGS }, context);
      setFlash(context.cookies, 'wifiRemoved');
      return { ok: true };
    } catch (error) {
      return restaurantErrors.toApiFailure(error);
    }
  },
});

// The template of the public menu. The page posts it in the background; without JS, as a normal form
const saveMenuTemplate = defineAction({
  accept: 'form',
  handler: async (formData, context): Promise<RestaurantActionResult> => {
    await requireOwner(context);
    const template = readFormText(formData, MENU_TEMPLATE_FIELD_NAME);
    // Only a tampered post sends something else: the radios list the ten templates
    if (!isMenuTemplate(template)) return { ok: false, fieldErrors: {}, message: RESTAURANT_ERROR_MESSAGES.INVALID_REQUEST };
    try {
      await apiRequest(UpdateMyMenuTemplateDocument, { template }, context);
      // The background post shows its own toast; only the no-JS form post leaves the flash for the next page
      if (!formData.has(BACKGROUND_FIELD_NAME)) setFlash(context.cookies, toMenuTemplateFlashKey(template));
      return { ok: true };
    } catch (error) {
      return restaurantErrors.toApiFailure(error);
    }
  },
});

export const restaurant = { updateDetails, saveBrand, resetBrandColor, updateSlug, saveWifi, removeWifi, saveMenuTemplate };
